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

/** Test-only v2: adds `weekStartsOn` to settings and a new `profile` table. */
const TEST_V2: SchemaVersion = {
  version: 2,
  stores: { meta: 'key', settings: 'id', profile: 'id' },
  migrate: (tables: TableData) => ({
    ...tables,
    settings: (tables.settings ?? []).map((row) => ({ ...(row as object), weekStartsOn: 'monday' })),
  }),
};

const THROWING_V2: SchemaVersion = {
  version: 2,
  stores: { meta: 'key', settings: 'id', profile: 'id' },
  migrate: () => {
    throw new Error('boom');
  },
};

describe('schema version list', () => {
  it('starts at version 1 with the foundation tables', () => {
    expect(SCHEMA_VERSIONS[0]).toEqual({ version: 1, stores: { meta: 'key', settings: 'id' } });
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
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

describe('on-disk migration (task 4.2)', () => {
  it('migrates a v1 fixture to v2 and the app opens normally', async () => {
    await seedRawDatabase(1, V1_STORES, V1_FIXTURE);

    const result = await openDatabase({ versions: [...SCHEMA_VERSIONS, TEST_V2] });

    expect(result.status).toBe('ready');
    const db = getActiveDexie();
    expect(db?.verno).toBe(2);
    expect(await db?.table('settings').toArray()).toEqual([
      { ...V1_FIXTURE.settings[0], weekStartsOn: 'monday' },
    ]);
    expect(await db?.table('profile').toArray()).toEqual([]);
    expect(await db?.table('meta').get('appSchemaVersion')).toEqual({ key: 'appSchemaVersion', value: 2 });
    expect(await db?.table('meta').get('welcomeCompletedAt')).toEqual(V1_FIXTURE.meta[2]);
    expect((await getSettings()).theme).toBe('light');
  });

  it('leaves v1 data unchanged and reports migration-failed when a migration throws', async () => {
    await seedRawDatabase(1, V1_STORES, V1_FIXTURE);

    const result = await openDatabase({ versions: [...SCHEMA_VERSIONS, THROWING_V2] });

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
    expect(await indexedDB.databases()).toEqual([{ name: 'forma', version: 10 }]);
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
  const snapshot = { appSchemaVersion: 1, tables: { meta: [], settings: [{ id: 'settings' }] } };

  it('is a no-op at the current version', () => {
    expect(migrateSnapshot(snapshot)).toEqual(snapshot);
  });

  it('applies each later migration in order without mutating the input', () => {
    const TEST_V3: SchemaVersion = {
      version: 3,
      stores: {},
      migrate: (tables) => ({ ...tables, profile: [{ id: 'me', fromV3: true }] }),
    };
    const input = structuredClone(snapshot);
    const out = migrateSnapshot(input, [...SCHEMA_VERSIONS, TEST_V2, TEST_V3]);
    expect(out.appSchemaVersion).toBe(3);
    expect(out.tables).toEqual({
      meta: [],
      settings: [{ id: 'settings', weekStartsOn: 'monday' }],
      profile: [{ id: 'me', fromV3: true }],
    });
    expect(input).toEqual(snapshot);
  });

  it('only applies migrations newer than the snapshot', () => {
    const out = migrateSnapshot({ appSchemaVersion: 2, tables: { settings: [{ id: 'settings' }] } }, [
      ...SCHEMA_VERSIONS,
      TEST_V2,
    ]);
    expect(out.tables.settings).toEqual([{ id: 'settings' }]);
  });

  it('rejects snapshots from a newer app or with an invalid version', () => {
    expect(() => migrateSnapshot({ ...snapshot, appSchemaVersion: 2 })).toThrow(SnapshotVersionError);
    expect(() => migrateSnapshot({ ...snapshot, appSchemaVersion: 0 })).toThrow(SnapshotVersionError);
    expect(() => migrateSnapshot({ ...snapshot, appSchemaVersion: 1.5 })).toThrow(SnapshotVersionError);
  });
});
