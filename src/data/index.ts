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
export {
  getSettings,
  updateSettings,
  getMeta,
  setMeta,
  InvalidDataError,
  getProfile,
  saveProfile,
  getCurrentPlan,
  savePlan,
  selectCurrentPlan,
  getGroceryChecks,
  setGroceryCheck,
  getPriceOverrides,
  setPriceOverride,
  clearPriceOverride,
} from './repositories';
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
export type {
  MetaKey,
  MetaValues,
  StoragePersistence,
  PlanRecord,
  PlanText,
  PriceOverrideRecord,
  GroceryCheckRecord,
} from './schemas';
export {
  useSettings,
  useMeta,
  useStorageStatus,
  useProfile,
  useCurrentPlan,
  useGroceryChecks,
  usePriceOverrides,
  type SettingsState,
  type MetaState,
  type LoadedState,
} from './hooks';
