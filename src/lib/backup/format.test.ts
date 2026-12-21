// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  BackupError,
  DEFAULT_PBKDF2_ITERATIONS,
  backupFileName,
  decodeBackup,
  encodeBackup,
  readBackupHeader,
} from './format';

// Low iteration count keeps tests fast; production uses DEFAULT_PBKDF2_ITERATIONS.
const FAST = { iterations: 1_000 };
const PASSPHRASE = 'correct horse battery';
const payload = {
  appSchemaVersion: 1,
  tables: {
    settings: [{ id: 'settings', language: 'fil', theme: 'dark', accent: 'mint', units: 'metric' }],
    meta: [{ key: 'createdAt', value: '2026-12-21T09:00:00.000Z' }],
  },
};

async function expectBackupError(promise: Promise<unknown>, code: BackupError['code']) {
  await expect(promise).rejects.toBeInstanceOf(BackupError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe('backup format', () => {
  it('round-trips a payload, with and without compression', async () => {
    for (const compress of [true, false]) {
      const file = await encodeBackup(payload, PASSPHRASE, { ...FAST, compress });
      expect(await decodeBackup(file, PASSPHRASE)).toEqual(payload);
    }
  });

  it('defaults to 600,000 PBKDF2 iterations', async () => {
    expect(DEFAULT_PBKDF2_ITERATIONS).toBe(600_000);
    const file = await encodeBackup(payload, PASSPHRASE);
    expect(readBackupHeader(file).header.kdf.iterations).toBe(600_000);
  });

  it('identifies itself without revealing user data', async () => {
    const file = await encodeBackup(payload, PASSPHRASE, {
      ...FAST,
      createdAt: new Date('2026-12-21T09:00:00Z'),
    });
    const { header } = readBackupHeader(file);
    expect(header).toMatchObject({
      format: 'hinay-backup',
      version: 1,
      createdAt: '2026-12-21T09:00:00.000Z',
    });
    for (const secret of ['fil', 'mint', 'metric', 'createdAt', 'settings', 'language']) {
      expect(file.split('\n')[1]).not.toContain(secret);
    }
    // The header line holds only format metadata.
    expect(file.split('\n')[0]).not.toMatch(/mint|metric|language/);
  });

  it('uses a fresh salt and IV for every export', async () => {
    const a = readBackupHeader(await encodeBackup(payload, PASSPHRASE, FAST)).header;
    const b = readBackupHeader(await encodeBackup(payload, PASSPHRASE, FAST)).header;
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
  });

  it('rejects a wrong passphrase', async () => {
    const file = await encodeBackup(payload, PASSPHRASE, FAST);
    await expectBackupError(decodeBackup(file, 'wrong passphrase'), 'wrong-passphrase-or-damaged');
  });

  it('detects a tampered header', async () => {
    const file = await encodeBackup(payload, PASSPHRASE, FAST);
    const tampered = file.replace(/"createdAt":"[^"]+"/, '"createdAt":"2000-01-01T00:00:00.000Z"');
    expect(tampered).not.toBe(file);
    await expectBackupError(decodeBackup(tampered, PASSPHRASE), 'wrong-passphrase-or-damaged');
  });

  it('detects a damaged body', async () => {
    const file = await encodeBackup(payload, PASSPHRASE, FAST);
    const [header, body] = file.split('\n');
    const flipped = (body![10] === 'A' ? 'B' : 'A') as string;
    const damaged = `${header}\n${body!.slice(0, 10)}${flipped}${body!.slice(11)}\n`;
    await expectBackupError(decodeBackup(damaged, PASSPHRASE), 'wrong-passphrase-or-damaged');
  });

  it('rejects files that are not Hinay backups', async () => {
    await expectBackupError(decodeBackup('hello world', PASSPHRASE), 'not-hinay-backup');
    await expectBackupError(decodeBackup('{"format":"other"}\nabc', PASSPHRASE), 'not-hinay-backup');
    await expectBackupError(decodeBackup('', PASSPHRASE), 'not-hinay-backup');
  });

  it('rejects backups from a newer format version', async () => {
    const file = await encodeBackup(payload, PASSPHRASE, FAST);
    const newer = file.replace('"version":1', '"version":2');
    await expectBackupError(decodeBackup(newer, PASSPHRASE), 'unsupported-version');
  });

  it('refuses an iteration count that could freeze the device', async () => {
    const file = await encodeBackup(payload, PASSPHRASE, FAST);
    const huge = file.replace('"iterations":1000', '"iterations":999999999999');
    await expectBackupError(decodeBackup(huge, PASSPHRASE), 'wrong-passphrase-or-damaged');
  });

  it('enforces the minimum passphrase length on export', async () => {
    await expectBackupError(encodeBackup(payload, 'short', FAST), 'passphrase-too-short');
  });

  it('matches the documented header in docs/backup-format.md', async () => {
    const { readFileSync } = await import('node:fs');
    const doc = readFileSync('docs/backup-format.md', 'utf8');
    const { header } = readBackupHeader(await encodeBackup(payload, PASSPHRASE, FAST));
    const flatten = (value: object, prefix = ''): string[] =>
      Object.entries(value).flatMap(([key, v]) =>
        typeof v === 'object' && v !== null ? flatten(v as object, `${prefix}${key}.`) : [`${prefix}${key}`],
      );
    const undocumented = flatten(header).filter((key) => !doc.includes(`\`${key}\``));
    expect(undocumented).toEqual([]);
  });

  it('names files by local date', () => {
    expect(backupFileName(new Date(2026, 11, 21))).toBe('hinay-backup-2026-12-21.hinay');
  });
});
