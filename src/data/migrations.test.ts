import { beforeEach, describe, expect, it } from 'vitest';
import { readRawDatabase } from './backup';
import { getActiveDexie, openDatabase } from './db';
import { getDiagnostics } from './diagnostics';
import {
  CURRENT_SCHEMA_VERSION,
  SCHEMA_VERSIONS,
  SnapshotVersionError,
  assertVersionList,
  migrateSnapshot,
  type SchemaVersion,
  type TableData,
} from './migrations';
import { getSettings, updateSettings } from './repositories';
import { V1_FIXTURE, V1_STORES, resetDataLayer, seedRawDatabase } from './test-helpers';

beforeEach(resetDataLayer);

const CURRENT_STORES = SCHEMA_VERSIONS.at(-1)!.stores;

/** Test-only next version: adds `weekStartsOn` to settings and a new `journal` table. */
const TEST_NEXT: SchemaVersion = {
  version: CURRENT_SCHEMA_VERSION + 1,
  stores: { ...CURRENT_STORES, journal: 'id' },
  migrate: (tables: TableData) => ({
    ...tables,
    settings: (tables.settings ?? []).map((row) => ({ ...(row as object), weekStartsOn: 'monday' })),
  }),
};

const THROWING_NEXT: SchemaVersion = {
  version: CURRENT_SCHEMA_VERSION + 1,
  stores: { ...CURRENT_STORES, journal: 'id' },
  migrate: () => {
    throw new Error('boom');
  },
};

describe('schema version list', () => {
  it('starts at version 1 with the foundation tables and adds the meal-plan tables in version 2', () => {
    expect(SCHEMA_VERSIONS[0]).toEqual({ version: 1, stores: { meta: 'key', settings: 'id' } });
    expect(SCHEMA_VERSIONS[1]).toEqual({
      version: 2,
      stores: {
        meta: 'key',
        settings: 'id',
        profile: 'id',
        plans: 'id, startDate',
        groceryChecks: 'id, planId',
        priceOverrides: 'unit',
      },
    });
    expect(CURRENT_SCHEMA_VERSION).toBe(2);
    expect(() => assertVersionList(SCHEMA_VERSIONS)).not.toThrow();
  });

  it('rejects lists that are not 1, 2, 3, ...', () => {
    expect(() => assertVersionList([])).toThrow();
    expect(() => assertVersionList([{ version: 2, stores: {} }])).toThrow();
    expect(() =>
      assertVersionList([
        { version: 1, stores: {} },
        { version: 3, stores: {} },
      ]),
    ).toThrow();
  });
});

describe('version 1 to 2: meal-plan tables (budget meal plan task 4.2)', () => {
  it('upgrades a v1 database: settings and meta intact, new tables empty', async () => {
    await seedRawDatabase(1, V1_STORES, V1_FIXTURE);

    expect(await openDatabase()).toEqual({ status: 'ready', storedVersion: 2 });

    const db = getActiveDexie();
    expect(db?.verno).toBe(2);
    expect(await db?.table('settings').toArray()).toEqual(V1_FIXTURE.settings);
    expect(await db?.table('meta').get('welcomeCompletedAt')).toEqual(V1_FIXTURE.meta[2]);
    expect(await db?.table('meta').get('appSchemaVersion')).toEqual({ key: 'appSchemaVersion', value: 2 });
    for (const table of ['profile', 'plans', 'groceryChecks', 'priceOverrides']) {
      expect(await db?.table(table).toArray()).toEqual([]);
    }
    expect((await getSettings()).language).toBe('fil');
  });

  it('migrates a v1 backup snapshot in memory without changing its records', () => {
    const v1 = { appSchemaVersion: 1, tables: structuredClone(V1_FIXTURE) };
    expect(migrateSnapshot(v1)).toEqual({ appSchemaVersion: 2, tables: V1_FIXTURE });
  });
});

describe('on-disk migration to a future version', () => {
  it('migrates to the next version and the app opens normally', async () => {
    await seedRawDatabase(1, V1_STORES, V1_FIXTURE);

    const result = await openDatabase({ versions: [...SCHEMA_VERSIONS, TEST_NEXT] });

    expect(result.status).toBe('ready');
    const db = getActiveDexie();
    expect(db?.verno).toBe(3);
    expect(await db?.table('settings').toArray()).toEqual([
      { ...V1_FIXTURE.settings[0], weekStartsOn: 'monday' },
    ]);
    expect(await db?.table('journal').toArray()).toEqual([]);
    expect(await db?.table('meta').get('appSchemaVersion')).toEqual({ key: 'appSchemaVersion', value: 3 });
    expect(await db?.table('meta').get('welcomeCompletedAt')).toEqual(V1_FIXTURE.meta[2]);
    expect((await getSettings()).theme).toBe('light');
  });

  it('leaves v1 data unchanged and reports migration-failed when a migration throws', async () => {
    await seedRawDatabase(1, V1_STORES, V1_FIXTURE);

    const result = await openDatabase({ versions: [...SCHEMA_VERSIONS, THROWING_NEXT] });

    expect(result.status).toBe('migration-failed');
    expect((result.error as Error).message).toBe('boom');
    expect(getDiagnostics()).toEqual([expect.objectContaining({ code: 'migration-failed' })]);
    await expect(updateSettings({ theme: 'dark' })).rejects.toMatchObject({
      name: 'StorageBlockedError',
      status: 'migration-failed',
    });

    // The unmigrated data can still be read (for the recovery export), untouched.
    const raw = await readRawDatabase();
    expect(raw).toEqual({ version: 1, tables: V1_FIXTURE });
    expect(await indexedDB.databases()).toEqual([{ name: 'hinay', version: 10 }]);
  });
});

describe('readRawDatabase', () => {
  it('returns null when no database exists and does not create one', async () => {
    expect(await readRawDatabase()).toBeNull();
    expect(await indexedDB.databases()).toEqual([]);
  });

  it('reads every table without a schema', async () => {
    await seedRawDatabase(3, { meta: 'key', settings: 'id', logs: '++id' }, { logs: [{ text: 'x' }] });
    expect(await readRawDatabase()).toEqual({
      version: 3,
      tables: { meta: [], settings: [], logs: [{ id: 1, text: 'x' }] },
    });
  });
});

describe('migrateSnapshot (in-memory, for restores)', () => {
  const current = { appSchemaVersion: 2, tables: { meta: [], settings: [{ id: 'settings' }] } };

  it('is a no-op at the current version', () => {
    expect(migrateSnapshot(current)).toEqual(current);
  });

  it('applies each later migration in order without mutating the input', () => {
    const TEST_AFTER: SchemaVersion = {
      version: 4,
      stores: {},
      migrate: (tables) => ({ ...tables, journal: [{ id: 'me', fromV4: true }] }),
    };
    const input = { appSchemaVersion: 1, tables: { meta: [], settings: [{ id: 'settings' }] } };
    const copy = structuredClone(input);
    const out = migrateSnapshot(input, [...SCHEMA_VERSIONS, TEST_NEXT, TEST_AFTER]);
    expect(out.appSchemaVersion).toBe(4);
    expect(out.tables).toEqual({
      meta: [],
      settings: [{ id: 'settings', weekStartsOn: 'monday' }],
      journal: [{ id: 'me', fromV4: true }],
    });
    expect(input).toEqual(copy);
  });

  it('only applies migrations newer than the snapshot', () => {
    const out = migrateSnapshot({ appSchemaVersion: 3, tables: { settings: [{ id: 'settings' }] } }, [
      ...SCHEMA_VERSIONS,
      TEST_NEXT,
    ]);
    expect(out.tables.settings).toEqual([{ id: 'settings' }]);
  });

  it('rejects snapshots from a newer app or with an invalid version', () => {
    expect(() => migrateSnapshot({ ...current, appSchemaVersion: 3 })).toThrow(SnapshotVersionError);
    expect(() => migrateSnapshot({ ...current, appSchemaVersion: 0 })).toThrow(SnapshotVersionError);
    expect(() => migrateSnapshot({ ...current, appSchemaVersion: 1.5 })).toThrow(SnapshotVersionError);
  });
});
