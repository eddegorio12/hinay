/**
 * Storage primitives for backup, restore and delete-all-data (design.md,
 * decisions 6 and 7). Encryption and the file format live in the backup
 * feature; this module only reads and writes plain, validated records.
 */
import Dexie from 'dexie';
import { THEME_MIRROR_KEY } from '@/lib/preferences';
import { DB_NAME, closeDatabase, getStorageStatus, requireBackend } from './db';
import { recordDiagnostic } from './diagnostics';
import { CURRENT_SCHEMA_VERSION, migrateSnapshot, type TableData } from './migrations';
import {
  TABLE_NAMES,
  emptyTables,
  loadRecordValidators,
  validateMetaRecord,
  type MetaRecord,
  type RecordValidators,
  type TableName,
  type TableRecords,
} from './schemas';

/** A plain, structured-clone- and JSON-safe copy of all stored data. */
export interface DataSnapshot {
  appSchemaVersion: number;
  tables: TableRecords;
}

/** A snapshot as read from a backup file, possibly from an older app version. */
export interface UnvalidatedSnapshot {
  appSchemaVersion: number;
  tables: TableData;
}

/** Thrown by replaceAllTables when a record is invalid; nothing has been written. */
export class RestoreValidationError extends Error {
  override readonly name = 'RestoreValidationError';
  constructor(
    readonly table: string,
    readonly index: number | null,
    readonly problem: string,
  ) {
    super(`Invalid backup data in ${table}${index === null ? '' : `[${index}]`}: ${problem}`);
  }
}

/** Meta keys that describe this device rather than the user's data; kept on restore. */
const DEVICE_META_KEYS: ReadonlySet<string> = new Set(['storagePersistence']);

/**
 * Cache Storage names that hold user files (e.g. progress photos, later).
 * Delete-all-data removes them. None exist yet.
 */
export const USER_FILE_CACHE_NAMES: readonly string[] = [];

/**
 * Reads every table into a snapshot for backup export. Records that fail
 * validation are skipped and reported in diagnostics.
 */
export async function readAllTables(): Promise<DataSnapshot> {
  const backend = await requireBackend();
  const validators = await loadRecordValidators();
  const tables = emptyTables() as Record<TableName, unknown[]>;
  for (const name of TABLE_NAMES) {
    const rows = await backend.toArray(name);
    rows.forEach((row, index) => {
      const result = validators[name](row);
      if (result.ok) tables[name].push(result.value);
      else
        recordDiagnostic(
          'invalid-record-skipped',
          `${name}[${index}] skipped in snapshot: ${result.problem}`,
        );
    });
  }
  return { appSchemaVersion: CURRENT_SCHEMA_VERSION, tables: tables as unknown as TableRecords };
}

/**
 * Replaces ALL stored data with the snapshot (restore). The snapshot is first
 * migrated to the current schema in memory, then every record is validated, and
 * only then are all tables cleared and written inside one read-write
 * transaction. Any failure leaves the existing data exactly as it was.
 *
 * Throws SnapshotVersionError (newer or invalid version), RestoreValidationError,
 * StorageBlockedError, or the underlying storage error.
 */
export async function replaceAllTables(input: UnvalidatedSnapshot): Promise<void> {
  const snapshot = migrateSnapshot(input);
  const validated = validateTables(snapshot.tables, await loadRecordValidators());
  const backend = await requireBackend();

  // Keep device-specific meta from this device, and stamp the current version.
  const keptDeviceMeta: MetaRecord[] = [];
  for (const key of DEVICE_META_KEYS) {
    const existing = await backend.get('meta', key);
    const result = validateMetaRecord(existing);
    if (existing !== undefined && result.ok) keptDeviceMeta.push(result.value);
  }
  const meta: MetaRecord[] = [
    ...validated.meta.filter(
      (record) => !DEVICE_META_KEYS.has(record.key) && record.key !== 'appSchemaVersion',
    ),
    ...keptDeviceMeta,
    { key: 'appSchemaVersion', value: CURRENT_SCHEMA_VERSION },
  ];

  // Every table is replaced, so data the backup does not contain (for example
  // plans made on this device after the backup) does not survive the restore.
  await backend.replaceTables({ ...validated, meta });
}

function validateTables(tables: TableData, validators: RecordValidators): TableRecords {
  if (typeof tables !== 'object' || tables === null)
    throw new RestoreValidationError('(tables)', null, 'missing');
  for (const name of Object.keys(tables)) {
    if (!(TABLE_NAMES as readonly string[]).includes(name)) {
      throw new RestoreValidationError(name, null, 'unknown table');
    }
  }
  const out = emptyTables() as Record<TableName, unknown[]>;
  for (const name of TABLE_NAMES) {
    const rows = tables[name] ?? [];
    if (!Array.isArray(rows)) throw new RestoreValidationError(name, null, 'not a list');
    rows.forEach((row, index) => {
      const result = validators[name](row);
      if (!result.ok) throw new RestoreValidationError(name, index, result.problem);
      out[name].push(result.value);
    });
  }
  const metaKeys = (out.meta as MetaRecord[]).map((record) => record.key);
  if (new Set(metaKeys).size !== metaKeys.length)
    throw new RestoreValidationError('meta', null, 'duplicate keys');
  for (const single of ['settings', 'profile'] as const) {
    if (out[single].length > 1) throw new RestoreValidationError(single, null, 'more than one row');
  }
  return out as unknown as TableRecords;
}

/**
 * Permanently deletes all Hinay data on this device: closes the connection,
 * deletes the `hinay` database, removes the localStorage theme mirror and any
 * user-file caches. The caller then reloads to the welcome route.
 */
export async function deleteAllData(): Promise<void> {
  const previousStatus = getStorageStatus();
  await closeDatabase();
  try {
    if (globalThis.indexedDB) await Dexie.delete(DB_NAME);
  } catch (error) {
    // With storage unavailable there is nothing on disk to delete.
    if (previousStatus !== 'unavailable') throw error;
  }
  try {
    globalThis.localStorage?.removeItem(THEME_MIRROR_KEY);
  } catch {
    recordDiagnostic('theme-mirror-not-cleared', 'localStorage is not accessible.');
  }
  if (USER_FILE_CACHE_NAMES.length > 0 && 'caches' in globalThis) {
    await Promise.all(USER_FILE_CACHE_NAMES.map((name) => caches.delete(name)));
  }
}

export interface RawDatabase {
  /** Schema version found on disk. */
  version: number;
  tables: TableData;
}

/**
 * Reads the stored database exactly as it is, without a schema and without
 * upgrading it (Dexie dynamic mode). Used to offer an export of unmigrated
 * data after a failed migration. Resolves to null if no database exists.
 */
export async function readRawDatabase(): Promise<RawDatabase | null> {
  const db = new Dexie(DB_NAME);
  try {
    await db.open();
  } catch (error) {
    if ((error as { name?: unknown }).name === 'NoSuchDatabaseError') return null;
    throw error;
  }
  try {
    const tables: TableData = {};
    for (const table of db.tables) tables[table.name] = await table.toArray();
    return { version: db.verno, tables };
  } finally {
    db.close();
  }
}
