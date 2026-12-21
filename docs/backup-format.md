# Hinay backup file format

Hinay backups let people move their data between devices and recover from a cleared browser, with no account and no server. This document specifies the file format so that it can be reviewed, tested and implemented independently. The reference implementation is [`src/lib/backup/format.ts`](../src/lib/backup/format.ts).

## Overview

A backup is a UTF-8 text file named `hinay-backup-YYYY-MM-DD.hinay`, with exactly two lines:

```
{"format":"hinay-backup","version":1,"createdAt":"2026-12-21T09:00:00.000Z","kdf":{...},"cipher":{...},"compression":"gzip"}
<base64 ciphertext>
```

| Line | Content                                                               | Readable without passphrase           |
| ---- | --------------------------------------------------------------------- | ------------------------------------- |
| 1    | JSON header: identification and crypto parameters                     | yes, and it contains **no user data** |
| 2    | Base64 of AES-GCM ciphertext of the (optionally gzipped) JSON payload | no                                    |

## Header (version 1)

| Field                   | Type                     | Meaning                                                                               |
| ----------------------- | ------------------------ | ------------------------------------------------------------------------------------- |
| `format`                | `"hinay-backup"`         | Identifies the file. Anything else is rejected as "not a Hinay backup".               |
| `version`               | `1`                      | Format version. Newer versions are rejected with "made by a newer version of Hinay".  |
| `createdAt`             | ISO 8601 string          | When the backup was made. Shown before restore.                                       |
| `kdf.name` / `kdf.hash` | `"PBKDF2"` / `"SHA-256"` | Key derivation function.                                                              |
| `kdf.iterations`        | integer, 1 to 10,000,000 | 600,000 for new backups. The upper cap stops a crafted file from freezing the device. |
| `kdf.salt`              | base64, 16 bytes         | Random for every backup.                                                              |
| `cipher.name`           | `"AES-GCM"`              | 256-bit key.                                                                          |
| `cipher.iv`             | base64, 12 bytes         | Random for every backup.                                                              |
| `compression`           | `"gzip"` or `"none"`     | gzip is used when the platform supports `CompressionStream`.                          |

The header line is serialized exactly once and used, byte for byte, as AES-GCM **additional authenticated data**. Changing any header field (for example `createdAt` or `iterations`) makes decryption fail.

## Encryption

1. Normalize the passphrase to Unicode NFC and encode it as UTF-8.
2. Derive a 256-bit AES-GCM key with PBKDF2-HMAC-SHA-256, the header's salt and iteration count.
3. Serialize the payload as JSON, encode it as UTF-8, and gzip it if `compression` is `"gzip"`.
4. Encrypt with AES-GCM using the header's IV and the header line as additional data. The output includes the 128-bit authentication tag.
5. Base64-encode the result as line 2.

Only the platform's WebCrypto and Compression Streams APIs are used. No cryptography library is bundled.

**Passphrases** must be at least 8 characters, entered twice. They cannot be recovered: a forgotten passphrase makes the backup unusable. This is by design, because any recovery mechanism would require a server or weaken the encryption.

## Payload (application schema version 1)

```json
{
  "appSchemaVersion": 1,
  "tables": {
    "meta": [{ "key": "createdAt", "value": "2026-12-21T09:00:00.000Z" }],
    "settings": [{ "...": "one row of user settings" }]
  }
}
```

The payload is a full snapshot of the on-device database. Later releases add tables; `appSchemaVersion` tells the restore process which migrations to run.

## Restore

1. Read the header. Reject files that are not Hinay backups or that come from a newer format version, without asking for a passphrase.
2. Ask the user to confirm that restoring **replaces** all current data, then ask for the passphrase.
3. Derive the key, decrypt and decompress. If AES-GCM authentication fails, report "the passphrase is incorrect or the file is damaged". The two cases cannot be told apart.
4. Validate every record, then migrate the snapshot to the current schema in memory.
5. Write all tables in a single database transaction. If anything fails, the transaction is aborted and existing data is left exactly as it was.

## Error codes

| Code                          | When                                                                       | Message to the user                                                           |
| ----------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `not-hinay-backup`            | Header missing, not JSON, or wrong `format`                                | This file is not a Hinay backup.                                              |
| `unsupported-version`         | `version` is newer than supported                                          | This backup was made by a newer version of Hinay. Update Hinay and try again. |
| `wrong-passphrase-or-damaged` | Authentication failed, malformed header fields, or out-of-range iterations | The passphrase is incorrect or the file is damaged.                           |
| `passphrase-too-short`        | Export with fewer than 8 characters                                        | Use at least 8 characters.                                                    |

## Performance

Key derivation is deliberately slow, to make guessing passphrases expensive. Measured on 2026-12-21 with `tests/e2e/backup-kdf-timing.spec.ts`:

| Environment                                      | PBKDF2-SHA-256 × 600,000 |
| ------------------------------------------------ | ------------------------ |
| Desktop Chromium, 4× CPU throttling (three runs) | 341 ms, 424 ms, 525 ms   |
| Node.js on the same machine, unthrottled         | 316 ms                   |

**Caveat:** Chromium's CPU throttling slows JavaScript on the main thread, but WebCrypto runs in native code that the emulation barely affects. Throttled results are therefore close to unthrottled ones, and they **understate** the cost on a budget phone. Single-core performance on 2-4 GB Android phones is typically 3-5 times lower than a desktop, which suggests about 1-2.5 seconds. Confirm this on a real budget device during release testing. The export and restore screens show a progress indicator while the key is derived, and because WebCrypto runs off the main thread the interface stays responsive.

If real-device timings are unacceptable, lower the iteration count for new backups. Old backups stay readable, because the count is stored in each file's header.

## Versioning rules

- Any change to the header fields, the cipher or the encoding increments `version`, and the reader keeps support for all earlier versions.
- Adding tables or fields to the payload does not change the file format version. It is covered by `appSchemaVersion` and the data migrations.
