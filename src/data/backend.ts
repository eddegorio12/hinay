/**
 * Storage backends behind the repositories: IndexedDB (via Dexie) when
 * available, otherwise an in-memory fallback so the app keeps working for the
 * current session (the UI shows a "changes won't be saved" banner).
 */
import type Dexie from 'dexie';
import { PRIMARY_KEYS, TABLE_NAMES, type TableName } from './schemas';

export type TableKey = string;

export interface StorageBackend {
  readonly kind: 'indexeddb' | 'memory';
  get(table: TableName, key: TableKey): Promise<unknown>;
  put(table: TableName, record: object): Promise<void>;
  delete(table: TableName, key: TableKey): Promise<void>;
  toArray(table: TableName): Promise<unknown[]>;
  /** Replaces the contents of the given tables, all or nothing. */
  replaceTables(tables: Partial<Record<TableName, readonly object[]>>): Promise<void>;
}

export function createDexieBackend(db: Dexie): StorageBackend {
  return {
    kind: 'indexeddb',
    // Keep Dexie promises unwrapped so liveQuery can track these reads.
    get: (table, key) => db.table(table).get(key),
    put: async (table, record) => {
      await db.table(table).put(record);
    },
    delete: async (table, key) => {
      await db.table(table).delete(key);
    },
    toArray: (table) => db.table(table).toArray(),
    replaceTables: async (tables) => {
      const names = Object.keys(tables) as TableName[];
      // One read-write transaction: any failure rolls back every table.
      await db.transaction('rw', names, async () => {
        for (const name of names) {
          const table = db.table(name);
          await table.clear();
          await table.bulkPut([...(tables[name] ?? [])]);
        }
      });
    },
  };
}

export interface MemoryBackend extends StorageBackend {
  readonly kind: 'memory';
}

/**
 * In-memory backend. Records are deep-copied on the way in and out so callers
 * can never mutate stored state by accident. `onChange` fires after each write
 * so hooks can re-query (liveQuery cannot observe this backend).
 */
export function createMemoryBackend(onChange: () => void): MemoryBackend {
  const tables = Object.fromEntries(TABLE_NAMES.map((name) => [name, new Map<TableKey, object>()])) as Record<
    TableName,
    Map<TableKey, object>
  >;

  const keyOf = (table: TableName, record: object): TableKey => {
    const key = (record as Record<string, unknown>)[PRIMARY_KEYS[table]];
    if (typeof key !== 'string') throw new TypeError(`Record in ${table} has no string primary key.`);
    return key;
  };

  return {
    kind: 'memory',
    get: async (table, key) => {
      const record = tables[table].get(key);
      return record === undefined ? undefined : structuredClone(record);
    },
    put: async (table, record) => {
      tables[table].set(keyOf(table, record), structuredClone(record));
      onChange();
    },
    delete: async (table, key) => {
      tables[table].delete(key);
      onChange();
    },
    toArray: async (table) => [...tables[table].values()].map((record) => structuredClone(record)),
    replaceTables: async (input) => {
      // Build every new table first so a bad record leaves the old data in place.
      const next = new Map<TableName, Map<TableKey, object>>();
      for (const [name, records] of Object.entries(input) as [TableName, readonly object[]][]) {
        next.set(name, new Map(records.map((record) => [keyOf(name, record), structuredClone(record)])));
      }
      for (const [name, map] of next) tables[name] = map;
      onChange();
    },
  };
}
