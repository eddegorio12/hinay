/**
 * Opening the `hinay` IndexedDB database and tracking the data layer's status.
 *
 * openDatabase() never throws. It resolves to one of:
 * - 'ready': IndexedDB is open at the current schema version.
 * - 'needs-update': the stored data was written by a newer app version. It is
 *   neither read nor written; the UI asks the user to update.
 * - 'migration-failed': upgrading older data threw. Dexie runs upgrades in one
 *   transaction, so the stored data is unchanged; readRawDatabase() can export it.
 * - 'unavailable': IndexedDB is missing or blocked (e.g. some private modes).
 *   Repositories transparently use an in-memory store; the UI shows a banner.
 */
import Dexie from 'dexie';
import { createDexieBackend, createMemoryBackend, type StorageBackend } from './backend';
import { recordDiagnostic } from './diagnostics';
import { SCHEMA_VERSIONS, assertVersionList, latestVersion, type SchemaVersion } from './migrations';

export const DB_NAME = 'hinay';

export type StorageStatus = 'ready' | 'needs-update' | 'migration-failed' | 'unavailable';

export interface OpenResult {
  status: StorageStatus;
  /** Schema version found on disk, when known. */
  storedVersion?: number;
  /** The underlying error for 'migration-failed' and 'unavailable'. */
  error?: unknown;
}

export interface OpenOptions {
  /** Test seam: the schema version list to open with. Defaults to SCHEMA_VERSIONS. */
  versions?: readonly SchemaVersion[];
}

/** Thrown by repositories when the database must not be touched. */
export class StorageBlockedError extends Error {
  override readonly name = 'StorageBlockedError';
  constructor(readonly status: StorageStatus) {
    super(`Storage is not usable (status: ${status}).`);
  }
}

interface ConnectionState {
  promise: Promise<OpenResult> | null;
  result: OpenResult | null;
  dexie: Dexie | null;
  backend: StorageBackend | null;
}

let connection: ConnectionState = { promise: null, result: null, dexie: null, backend: null };

// ---- change notification (status changes and in-memory writes) ----

export interface DataLayerSnapshot {
  /** null until openDatabase() has settled. */
  status: StorageStatus | null;
  /** Increments on every in-memory write, so hooks can re-query the fallback. */
  revision: number;
}

let snapshot: DataLayerSnapshot = { status: null, revision: 0 };
const listeners = new Set<() => void>();

function publish(next: Partial<DataLayerSnapshot>): void {
  snapshot = { ...snapshot, ...next };
  for (const listener of listeners) listener();
}

export function subscribeDataLayer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDataLayerSnapshot(): DataLayerSnapshot {
  return snapshot;
}

// ---- opening ----

export function openDatabase(options: OpenOptions = {}): Promise<OpenResult> {
  connection.promise ??= open(options.versions ?? SCHEMA_VERSIONS).then((outcome) => {
    connection = { ...connection, ...outcome };
    publish({ status: outcome.result.status });
    return outcome.result;
  });
  return connection.promise;
}

/** The status once openDatabase() has settled, otherwise null. */
export function getStorageStatus(): StorageStatus | null {
  return connection.result?.status ?? null;
}

/** Opens the database if needed and returns the backend, or throws StorageBlockedError. */
export async function requireBackend(): Promise<StorageBackend> {
  const result = await openDatabase();
  if (!connection.backend) throw new StorageBlockedError(result.status);
  return connection.backend;
}

/** The backend if the database is already open and usable; used by hooks. */
export function getOpenBackend(): StorageBackend | null {
  return connection.backend;
}

/** Test and maintenance helper: the open Dexie instance, if any. Not part of the public API. */
export function getActiveDexie(): Dexie | null {
  return connection.dexie;
}

/**
 * Closes the connection and forgets the status. The next repository call opens
 * again. Data held by the in-memory fallback is discarded.
 */
export async function closeDatabase(): Promise<void> {
  const pending = connection.promise;
  if (pending) await pending.catch(() => undefined);
  connection.dexie?.close();
  connection = { promise: null, result: null, dexie: null, backend: null };
  publish({ status: null });
}

interface OpenOutcome {
  result: OpenResult;
  dexie: Dexie | null;
  backend: StorageBackend | null;
}

function memoryFallback(error: unknown): OpenOutcome {
  recordDiagnostic('storage-unavailable', `IndexedDB could not be opened: ${errorName(error)}`);
  const backend = createMemoryBackend(() => publish({ revision: snapshot.revision + 1 }));
  return { result: { status: 'unavailable', error }, dexie: null, backend };
}

async function open(versions: readonly SchemaVersion[]): Promise<OpenOutcome> {
  assertVersionList(versions);
  const target = latestVersion(versions);

  let idb: IDBFactory | undefined;
  try {
    idb = globalThis.indexedDB;
  } catch (error) {
    // Some browsers throw SecurityError just for touching indexedDB when blocked.
    return withSeededMemory(memoryFallback(error), target);
  }
  if (!idb) return withSeededMemory(memoryFallback(new Error('indexedDB is undefined')), target);

  // Check the on-disk version BEFORE Dexie opens. Dexie 4 opens a database whose
  // version is higher than the declared one, and when this build declares tables
  // the newer database lacks, it adds them by bumping the version: a write to a
  // newer app's data. Reading the native version first means we never touch it.
  let nativeVersion: number | null;
  try {
    nativeVersion = await readNativeVersion(idb);
  } catch (error) {
    return withSeededMemory(memoryFallback(error), target);
  }
  if (nativeVersion !== null && nativeVersion / 10 > target) {
    const storedVersion = nativeVersion / 10;
    recordDiagnostic(
      'needs-update',
      `Stored data is at version ${storedVersion}; this app supports ${target}.`,
    );
    return { result: { status: 'needs-update', storedVersion }, dexie: null, backend: null };
  }

  const failure: { version?: number; error?: unknown } = {};
  const db = createDexie(versions, (version, error) => {
    failure.version = version;
    failure.error = error;
  });

  try {
    await db.open();
  } catch (error) {
    db.close();
    if (failure.version !== undefined) {
      recordDiagnostic(
        'migration-failed',
        `Upgrade to version ${failure.version} failed: ${errorName(failure.error)}`,
      );
      return { result: { status: 'migration-failed', error: failure.error }, dexie: null, backend: null };
    }
    if (errorName(error) === 'VersionError') {
      recordDiagnostic('needs-update', 'Stored data is newer than this app version.');
      return { result: { status: 'needs-update', error }, dexie: null, backend: null };
    }
    return withSeededMemory(memoryFallback(error), target);
  }

  // Dexie 4 opens a database whose on-disk version is HIGHER than the declared
  // one without raising VersionError. Check the native version ourselves and
  // close before anything is read or written.
  const storedVersion = db.backendDB().version / 10;
  if (storedVersion > target) {
    db.close();
    recordDiagnostic(
      'needs-update',
      `Stored data is at version ${storedVersion}; this app supports ${target}.`,
    );
    return { result: { status: 'needs-update', storedVersion }, dexie: null, backend: null };
  }

  db.on('versionchange', (event) => {
    // Another tab is upgrading (newer app) or deleting the database. Dexie
    // closes this connection; reflect that so nothing writes stale data.
    if (event.newVersion === null) {
      void closeDatabase();
    } else {
      connection = { ...connection, backend: null, dexie: null, result: { status: 'needs-update' } };
      publish({ status: 'needs-update' });
    }
  });

  const backend = createDexieBackend(db);
  try {
    await db.transaction('rw', 'meta', () => stampMeta(backend, target));
  } catch (error) {
    recordDiagnostic('meta-stamp-failed', `Could not record schema metadata: ${errorName(error)}`);
  }
  return { result: { status: 'ready', storedVersion: target }, dexie: db, backend };
}

function createDexie(
  versions: readonly SchemaVersion[],
  onUpgradeError: (version: number, error: unknown) => void,
): Dexie {
  const db = new Dexie(DB_NAME);
  for (const entry of versions) {
    const declared = db.version(entry.version).stores(entry.stores);
    const migrate = entry.migrate;
    if (!migrate) continue;
    declared.upgrade(async (tx) => {
      try {
        const names = tx.storeNames;
        const input: Record<string, unknown[]> = {};
        for (const name of names) input[name] = await tx.table(name).toArray();
        const output = migrate(input);
        for (const [name, rows] of Object.entries(output)) {
          if (!names.includes(name)) throw new Error(`Migration wrote unknown table "${name}".`);
          await tx.table(name).clear();
          await tx.table(name).bulkPut(rows);
        }
      } catch (error) {
        onUpgradeError(entry.version, error);
        throw error;
      }
    });
  }
  return db;
}

async function stampMeta(backend: StorageBackend, version: number): Promise<void> {
  const current = (await backend.get('meta', 'appSchemaVersion')) as { value?: unknown } | undefined;
  if (current?.value !== version) await backend.put('meta', { key: 'appSchemaVersion', value: version });
  if ((await backend.get('meta', 'createdAt')) === undefined) {
    await backend.put('meta', { key: 'createdAt', value: new Date().toISOString() });
  }
}

/**
 * The native IndexedDB version of the Hinay database, or null if it does not
 * exist. Never creates or changes the database: if it is missing, the version
 * change the open request would start is aborted.
 */
function readNativeVersion(idb: IDBFactory): Promise<number | null> {
  return new Promise((resolve, reject) => {
    let missing = false;
    const request = idb.open(DB_NAME);
    request.onupgradeneeded = () => {
      missing = true;
      request.transaction?.abort();
    };
    request.onsuccess = () => {
      const version = request.result.version;
      request.result.close();
      resolve(version);
    };
    request.onerror = (event) => {
      if (missing) {
        event.preventDefault();
        resolve(null);
      } else {
        reject(request.error ?? new Error('IndexedDB open failed'));
      }
    };
  });
}

async function withSeededMemory(outcome: OpenOutcome, version: number): Promise<OpenOutcome> {
  if (outcome.backend) await stampMeta(outcome.backend, version);
  return outcome;
}

function errorName(error: unknown): string {
  if (error instanceof Error || (typeof error === 'object' && error !== null && 'name' in error)) {
    const { name, inner } = error as { name: unknown; inner?: { name?: unknown } };
    if (name === 'OpenFailedError' && typeof inner?.name === 'string') return inner.name;
    return typeof name === 'string' ? name : 'UnknownError';
  }
  return 'UnknownError';
}
