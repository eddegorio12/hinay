/**
 * Forma backup file format, version 1 (design.md, decision 6).
 *
 *   line 1: JSON header in plain text. Identifies the file and its crypto
 *           parameters. Contains no user data.
 *   line 2: base64( AES-GCM-256( gzip?( JSON payload ) ) ), with the exact
 *           header line used as additional authenticated data, so any change
 *           to the header makes decryption fail.
 *
 * Key: PBKDF2-SHA-256 over the passphrase with a random 16-byte salt.
 * Only the platform WebCrypto and Compression Streams APIs are used.
 */

export const BACKUP_FORMAT = 'forma-backup';
export const BACKUP_FORMAT_VERSION = 1;
/** Current OWASP guidance for PBKDF2-HMAC-SHA-256. */
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
const MAX_PBKDF2_ITERATIONS = 10_000_000;
export const MIN_PASSPHRASE_LENGTH = 8;
export const BACKUP_FILE_EXTENSION = '.forma';

export interface BackupHeader {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  compression: 'gzip' | 'none';
}

export type BackupErrorCode =
  'not-forma-backup' | 'unsupported-version' | 'wrong-passphrase-or-damaged' | 'passphrase-too-short';

export class BackupError extends Error {
  readonly code: BackupErrorCode;
  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
  }
}

export interface EncodeOptions {
  /** Defaults to DEFAULT_PBKDF2_ITERATIONS. Lower values are for tests only. */
  iterations?: number;
  /** Creation time; defaults to now. */
  createdAt?: Date;
  /** Defaults to gzip when the platform supports CompressionStream. */
  compress?: boolean;
}

export async function encodeBackup(payload: unknown, passphrase: string, options: EncodeOptions = {}) {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new BackupError(
      'passphrase-too-short',
      `Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters`,
    );
  }
  const iterations = options.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
  const compress = options.compress ?? supportsCompression();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const header: BackupHeader = {
    format: BACKUP_FORMAT,
    version: BACKUP_FORMAT_VERSION,
    createdAt: (options.createdAt ?? new Date()).toISOString(),
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    compression: compress ? 'gzip' : 'none',
  };
  const headerLine = JSON.stringify(header);

  let plain = new TextEncoder().encode(JSON.stringify(payload));
  if (compress) plain = await gzip(plain);

  const key = await deriveKey(passphrase, salt, iterations);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(headerLine) },
    key,
    plain,
  );

  return `${headerLine}\n${toBase64(new Uint8Array(ciphertext))}\n`;
}

/** Reads only the plain-text header, without a passphrase. Throws BackupError. */
export function readBackupHeader(fileText: string): {
  header: BackupHeader;
  headerLine: string;
  body: string;
} {
  const newline = fileText.indexOf('\n');
  const headerLine = newline === -1 ? fileText : fileText.slice(0, newline);
  const body = newline === -1 ? '' : fileText.slice(newline + 1).trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(headerLine);
  } catch {
    throw new BackupError('not-forma-backup', 'The file is not a Forma backup');
  }
  if (!isObject(parsed) || parsed.format !== BACKUP_FORMAT) {
    throw new BackupError('not-forma-backup', 'The file is not a Forma backup');
  }
  if (parsed.version !== BACKUP_FORMAT_VERSION) {
    throw new BackupError('unsupported-version', 'This backup was made by a newer version of Forma');
  }
  if (!isValidHeader(parsed) || body.length === 0) {
    throw new BackupError('wrong-passphrase-or-damaged', 'The backup file is damaged');
  }
  return { header: parsed, headerLine, body };
}

export async function decodeBackup(fileText: string, passphrase: string): Promise<unknown> {
  const { header, headerLine, body } = readBackupHeader(fileText);
  const damaged = () =>
    new BackupError('wrong-passphrase-or-damaged', 'The passphrase is incorrect or the file is damaged');

  let ciphertext: Uint8Array<ArrayBuffer>;
  let salt: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  try {
    ciphertext = fromBase64(body);
    salt = fromBase64(header.kdf.salt);
    iv = fromBase64(header.cipher.iv);
  } catch {
    throw damaged();
  }

  let plain: Uint8Array<ArrayBuffer>;
  try {
    const key = await deriveKey(passphrase, salt, header.kdf.iterations);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(headerLine) },
      key,
      ciphertext,
    );
    plain = new Uint8Array(decrypted);
    if (header.compression === 'gzip') plain = await gunzip(plain);
    return JSON.parse(new TextDecoder().decode(plain)) as unknown;
  } catch {
    // AES-GCM authentication cannot tell a wrong passphrase from a damaged file.
    throw damaged();
  }
}

export function backupFileName(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `forma-backup-${y}-${m}-${d}${BACKUP_FILE_EXTENSION}`;
}

// ---------------------------------------------------------------- internals

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function supportsCompression(): boolean {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

async function pipeThrough(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  const buffer = await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(buffer);
}

const gzip = (data: Uint8Array<ArrayBuffer>) => pipeThrough(data, new CompressionStream('gzip'));
const gunzip = (data: Uint8Array<ArrayBuffer>) => pipeThrough(data, new DecompressionStream('gzip'));

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidHeader(value: Record<string, unknown>): value is BackupHeader & Record<string, unknown> {
  const { kdf, cipher, compression, createdAt } = value;
  return (
    typeof createdAt === 'string' &&
    isObject(kdf) &&
    kdf.name === 'PBKDF2' &&
    kdf.hash === 'SHA-256' &&
    typeof kdf.iterations === 'number' &&
    Number.isInteger(kdf.iterations) &&
    kdf.iterations >= 1 &&
    // Cap so a crafted file cannot freeze the device during key derivation.
    kdf.iterations <= MAX_PBKDF2_ITERATIONS &&
    typeof kdf.salt === 'string' &&
    isObject(cipher) &&
    cipher.name === 'AES-GCM' &&
    typeof cipher.iv === 'string' &&
    (compression === 'gzip' || compression === 'none')
  );
}
