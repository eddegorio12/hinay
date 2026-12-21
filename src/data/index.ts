/**
 * Public API of the local data layer. Import from '@/data' only; the files
 * behind it are implementation details.
 */
export {
  DB_NAME,
  StorageBlockedError,
  closeDatabase,
  getStorageStatus,
  openDatabase,
  type OpenResult,
  type StorageStatus,
} from './db';
export { getSettings, updateSettings, getMeta, setMeta, InvalidDataError } from './repositories';
export { requestPersistentStorage, getStoragePersistence } from './persistence';
export {
  RestoreValidationError,
  deleteAllData,
  readAllTables,
  readRawDatabase,
  replaceAllTables,
  type DataSnapshot,
  type RawDatabase,
  type UnvalidatedSnapshot,
} from './backup';
export {
  CURRENT_SCHEMA_VERSION,
  SnapshotVersionError,
  migrateSnapshot,
  type SchemaVersion,
  type TableData,
} from './migrations';
export { getDiagnostics, clearDiagnostics, type DataDiagnostic } from './diagnostics';
export type { MetaKey, MetaValues, StoragePersistence } from './schemas';
export { useSettings, useMeta, useStorageStatus, type SettingsState, type MetaState } from './hooks';
