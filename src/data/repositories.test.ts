import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/lib/preferences';
import { closeDatabase, getActiveDexie, openDatabase } from './db';
import { getDiagnostics } from './diagnostics';
import { InvalidDataError, getMeta, getSettings, setMeta, updateSettings } from './repositories';
import { resetDataLayer } from './test-helpers';

beforeEach(resetDataLayer);

describe('database creation (task 4.1)', () => {
  it('creates `hinay` at the current schema version with every table', async () => {
    expect(await openDatabase()).toEqual({ status: 'ready', storedVersion: 2 });
    const db = getActiveDexie();
    expect(db?.name).toBe('hinay');
    expect(db?.verno).toBe(2);
    expect(db?.tables.map((table) => table.name).sort()).toEqual([
      'groceryChecks',
      'meta',
      'plans',
      'priceOverrides',
      'profile',
      'settings',
    ]);
    expect(await getMeta('appSchemaVersion')).toBe(2);
    expect(await getMeta('createdAt')).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('returns defaults before anything is saved', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(await getMeta('lastBackupAt')).toBeUndefined();
  });
});

describe('settings repository', () => {
  it('persists settings across closing and reopening the database', async () => {
    await updateSettings({ theme: 'light', accent: 'apricot' });
    await closeDatabase();
    expect(getActiveDexie()).toBeNull();

    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: 'light', accent: 'apricot' });
    expect(getActiveDexie()?.isOpen()).toBe(true);
  });

  it('merges patches and keeps earlier changes', async () => {
    await updateSettings({ language: 'fil' });
    const result = await updateSettings({ units: 'imperial' });
    expect(result).toEqual({ ...DEFAULT_SETTINGS, language: 'fil', units: 'imperial' });
  });

  it('rejects an invalid update and writes nothing', async () => {
    await updateSettings({ theme: 'dark' });
    // @ts-expect-error deliberately invalid value
    await expect(updateSettings({ theme: 'neon' })).rejects.toBeInstanceOf(InvalidDataError);
    await expect(updateSettings({ currency: 'pesos' })).rejects.toBeInstanceOf(InvalidDataError);
    expect((await getSettings()).theme).toBe('dark');
  });

  it('falls back to defaults for a malformed settings row, keeps meta and records a diagnostic', async () => {
    await setMeta('welcomeCompletedAt', '2026-12-01T10:00:00.000Z');
    await updateSettings({ theme: 'light' });
    await getActiveDexie()?.table('settings').put({ id: 'settings', theme: 'neon', accent: 42 });

    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(await getMeta('welcomeCompletedAt')).toBe('2026-12-01T10:00:00.000Z');
    expect(getDiagnostics()).toEqual([
      expect.objectContaining({ code: 'invalid-settings', message: expect.stringContaining('theme') }),
    ]);
    // The diagnostic never contains the stored values.
    expect(JSON.stringify(getDiagnostics())).not.toContain('neon');
    // The malformed row is reported, not deleted.
    expect(await getActiveDexie()?.table('settings').get('settings')).toMatchObject({ theme: 'neon' });
  });

  it('repairs a malformed row on the next valid update', async () => {
    await openDatabase();
    await getActiveDexie()?.table('settings').put({ id: 'settings', theme: 'neon' });
    await updateSettings({ accent: 'lavender' });
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, accent: 'lavender' });
  });
});

describe('meta repository', () => {
  it('stores and reads typed values', async () => {
    await setMeta('lastBackupAt', '2026-12-20T08:00:00.000Z');
    await setMeta('storagePersistence', 'granted');
    expect(await getMeta('lastBackupAt')).toBe('2026-12-20T08:00:00.000Z');
    expect(await getMeta('storagePersistence')).toBe('granted');
  });

  it('rejects invalid values', async () => {
    await expect(setMeta('lastBackupAt', 'yesterday')).rejects.toBeInstanceOf(InvalidDataError);
    // @ts-expect-error deliberately invalid value
    await expect(setMeta('storagePersistence', 'maybe')).rejects.toBeInstanceOf(InvalidDataError);
    expect(await getMeta('lastBackupAt')).toBeUndefined();
  });

  it('treats a malformed meta value as absent and keeps other data', async () => {
    await updateSettings({ theme: 'dark' });
    await setMeta('lastBackupAt', '2026-12-20T08:00:00.000Z');
    await getActiveDexie()?.table('meta').put({ key: 'lastBackupAt', value: 12345 });

    expect(await getMeta('lastBackupAt')).toBeUndefined();
    expect((await getSettings()).theme).toBe('dark');
    expect(getDiagnostics()).toEqual([expect.objectContaining({ code: 'invalid-meta' })]);
  });
});
