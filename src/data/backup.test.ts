import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, THEME_MIRROR_KEY } from '@/lib/preferences';
import { RestoreValidationError, deleteAllData, readAllTables, replaceAllTables } from './backup';
import { closeDatabase, getActiveDexie, getStorageStatus, openDatabase } from './db';
import { SnapshotVersionError } from './migrations';
import { getMeta, getSettings, setMeta, updateSettings } from './repositories';
import { V1_FIXTURE, resetDataLayer } from './test-helpers';

beforeEach(resetDataLayer);
afterEach(async () => {
  vi.unstubAllGlobals();
  await closeDatabase();
  localStorage.clear();
});

async function seedCurrentData(): Promise<void> {
  await updateSettings({ theme: 'light', accent: 'lavender', language: 'en' });
  await setMeta('welcomeCompletedAt', '2026-12-01T10:00:00.000Z');
  await setMeta('lastBackupAt', '2026-12-10T10:00:00.000Z');
}

const BACKUP = {
  appSchemaVersion: 1,
  tables: {
    meta: [
      { key: 'appSchemaVersion', value: 1 },
      { key: 'createdAt', value: '2025-05-05T05:05:05.000Z' },
      { key: 'welcomeCompletedAt', value: '2025-05-05T05:06:00.000Z' },
      { key: 'storagePersistence', value: 'granted' },
    ],
    settings: V1_FIXTURE.settings,
  },
};

describe('readAllTables', () => {
  it('returns a plain, serializable snapshot of every table', async () => {
    await seedCurrentData();
    const snapshot = await readAllTables();

    expect(snapshot.appSchemaVersion).toBe(1);
    expect(snapshot.tables.settings).toEqual([
      { id: 'settings', ...DEFAULT_SETTINGS, theme: 'light', accent: 'lavender', language: 'en' },
    ]);
    expect(snapshot.tables.meta).toEqual(
      expect.arrayContaining([
        { key: 'appSchemaVersion', value: 1 },
        { key: 'welcomeCompletedAt', value: '2026-12-01T10:00:00.000Z' },
        { key: 'lastBackupAt', value: '2026-12-10T10:00:00.000Z' },
      ]),
    );
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(structuredClone(snapshot)).toEqual(snapshot);
  });

  it('skips malformed records', async () => {
    await seedCurrentData();
    await getActiveDexie()?.table('settings').put({ id: 'settings', theme: 'neon' });
    expect((await readAllTables()).tables.settings).toEqual([]);
  });
});

describe('replaceAllTables (restore)', () => {
  it('replaces all data with the snapshot', async () => {
    await seedCurrentData();
    await replaceAllTables(BACKUP);

    expect(await getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      language: 'fil',
      theme: 'light',
      accent: 'mint',
    });
    expect(await getMeta('createdAt')).toBe('2025-05-05T05:05:05.000Z');
    expect(await getMeta('welcomeCompletedAt')).toBe('2025-05-05T05:06:00.000Z');
    // Data absent from the backup is gone: the restore replaces, not merges.
    expect(await getMeta('lastBackupAt')).toBeUndefined();
  });

  it('round-trips readAllTables output', async () => {
    await seedCurrentData();
    const snapshot = await readAllTables();
    await updateSettings({ theme: 'dark' });
    await replaceAllTables(snapshot);
    expect(await readAllTables()).toEqual(snapshot);
  });

  it('keeps this device’s storage-persistence status', async () => {
    await setMeta('storagePersistence', 'denied');
    await replaceAllTables(BACKUP);
    expect(await getMeta('storagePersistence')).toBe('denied');
  });

  it('leaves existing data unchanged when a record mid-snapshot is invalid', async () => {
    await seedCurrentData();
    const before = await readAllTables();
    const broken = structuredClone(BACKUP);
    broken.tables.meta.splice(2, 0, { key: 'lastBackupAt', value: 'not-a-date' });

    const error = await replaceAllTables(broken).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(RestoreValidationError);
    expect(error).toMatchObject({ table: 'meta', index: 2 });
    expect(await readAllTables()).toEqual(before);
  });

  it('rejects unknown tables and duplicate settings rows', async () => {
    await expect(
      replaceAllTables({ appSchemaVersion: 1, tables: { ...BACKUP.tables, secrets: [] } }),
    ).rejects.toBeInstanceOf(RestoreValidationError);
    await expect(
      replaceAllTables({
        appSchemaVersion: 1,
        tables: { meta: [], settings: [...BACKUP.tables.settings, ...BACKUP.tables.settings] },
      }),
    ).rejects.toBeInstanceOf(RestoreValidationError);
  });

  it('rolls back every table when a write fails inside the transaction', async () => {
    await seedCurrentData();
    const before = await readAllTables();
    const settingsTable = getActiveDexie()?.table('settings');
    if (!settingsTable) throw new Error('database not open');
    // meta is cleared and written first; then the settings write fails.
    vi.spyOn(settingsTable, 'bulkPut').mockRejectedValueOnce(new Error('disk full'));

    await expect(replaceAllTables(BACKUP)).rejects.toThrow('disk full');

    expect(await readAllTables()).toEqual(before);
  });

  it('rejects a backup from a newer app version without changing data', async () => {
    await seedCurrentData();
    const before = await readAllTables();
    await expect(replaceAllTables({ ...BACKUP, appSchemaVersion: 2 })).rejects.toBeInstanceOf(
      SnapshotVersionError,
    );
    expect(await readAllTables()).toEqual(before);
  });

  it('works on the in-memory fallback, all or nothing', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await seedCurrentData();
    expect(getStorageStatus()).toBe('unavailable');
    const before = await readAllTables();

    const broken = structuredClone(BACKUP);
    broken.tables.settings = [{ ...BACKUP.tables.settings[0], theme: 'neon' } as never];
    await expect(replaceAllTables(broken)).rejects.toBeInstanceOf(RestoreValidationError);
    expect(await readAllTables()).toEqual(before);

    await replaceAllTables(BACKUP);
    expect((await getSettings()).accent).toBe('mint');
  });
});

describe('deleteAllData', () => {
  it('deletes the forma database and the theme mirror', async () => {
    await seedCurrentData();
    localStorage.setItem(THEME_MIRROR_KEY, JSON.stringify({ theme: 'light', accent: 'lavender' }));
    localStorage.setItem('unrelated', 'kept');
    expect(await indexedDB.databases()).toEqual([{ name: 'forma', version: 10 }]);

    await deleteAllData();

    expect(await indexedDB.databases()).toEqual([]);
    expect(localStorage.getItem(THEME_MIRROR_KEY)).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('kept');
    expect(getActiveDexie()).toBeNull();
    expect(getStorageStatus()).toBeNull();
  });

  it('starts fresh with defaults afterwards', async () => {
    await seedCurrentData();
    await deleteAllData();

    expect((await openDatabase()).status).toBe('ready');
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(await getMeta('welcomeCompletedAt')).toBeUndefined();
    expect(await getMeta('lastBackupAt')).toBeUndefined();
  });

  it('clears the in-memory fallback too', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await seedCurrentData();
    await deleteAllData();
    expect(await getMeta('welcomeCompletedAt')).toBeUndefined();
  });
});
