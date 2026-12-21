import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/lib/preferences';
import { readRawDatabase, replaceAllTables } from './backup';
import {
  StorageBlockedError,
  closeDatabase,
  getActiveDexie,
  getDataLayerSnapshot,
  getStorageStatus,
  openDatabase,
} from './db';
import { getDiagnostics } from './diagnostics';
import { getMeta, getSettings, setMeta, updateSettings } from './repositories';
import { SCHEMA_VERSIONS } from './migrations';
import { V1_FIXTURE, resetDataLayer, seedRawDatabase } from './test-helpers';

beforeEach(resetDataLayer);
afterEach(async () => {
  vi.unstubAllGlobals();
  await closeDatabase();
});

describe('newer data, older app (task 4.3)', () => {
  const NEWER_STORES = { meta: 'key', settings: 'id', plans: '++id' };
  const NEWER_ROWS = {
    meta: [{ key: 'appSchemaVersion', value: 5 }],
    settings: [{ ...V1_FIXTURE.settings[0], theme: 'dark', newField: true }],
    plans: [{ name: 'plan' }],
  };

  it('reports needs-update and never reads or writes the newer data', async () => {
    await seedRawDatabase(5, NEWER_STORES, NEWER_ROWS);
    const before = await readRawDatabase();

    const result = await openDatabase();

    expect(result).toEqual({ status: 'needs-update', storedVersion: 5 });
    expect(getStorageStatus()).toBe('needs-update');
    expect(getActiveDexie()).toBeNull();
    await expect(getSettings()).rejects.toBeInstanceOf(StorageBlockedError);
    await expect(updateSettings({ theme: 'light' })).rejects.toMatchObject({ status: 'needs-update' });
    await expect(setMeta('lastBackupAt', '2026-12-21T00:00:00.000Z')).rejects.toBeInstanceOf(
      StorageBlockedError,
    );
    await expect(
      replaceAllTables({ appSchemaVersion: 1, tables: { meta: [], settings: [] } }),
    ).rejects.toBeInstanceOf(StorageBlockedError);

    expect(await readRawDatabase()).toEqual(before);
    expect(await indexedDB.databases()).toEqual([{ name: 'hinay', version: 50 }]);
  });

  it('also handles a VersionError raised by Dexie', async () => {
    vi.spyOn(Dexie.prototype, 'open').mockRejectedValueOnce(
      Object.assign(new Error('newer'), { name: 'VersionError' }),
    );
    expect((await openDatabase()).status).toBe('needs-update');
    await expect(getSettings()).rejects.toBeInstanceOf(StorageBlockedError);
  });

  it('stops writing when another tab upgrades the database', async () => {
    await updateSettings({ theme: 'dark' });
    const newer = new Dexie('hinay');
    newer.version(3).stores({ ...SCHEMA_VERSIONS.at(-1)!.stores, journal: '++id' });
    await newer.open();
    newer.close();

    expect(getStorageStatus()).toBe('needs-update');
    await expect(updateSettings({ theme: 'light' })).rejects.toBeInstanceOf(StorageBlockedError);
    expect((await readRawDatabase())?.tables.settings).toEqual([expect.objectContaining({ theme: 'dark' })]);
  });
});

describe('storage unavailable (task 4.3)', () => {
  async function expectWorkingMemoryFallback(): Promise<void> {
    const result = await openDatabase();
    expect(result.status).toBe('unavailable');
    expect(getDataLayerSnapshot().status).toBe('unavailable');
    expect(getDiagnostics()).toEqual([expect.objectContaining({ code: 'storage-unavailable' })]);

    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    await updateSettings({ theme: 'light' });
    await setMeta('welcomeCompletedAt', '2026-12-21T09:00:00.000Z');
    expect((await getSettings()).theme).toBe('light');
    expect(await getMeta('welcomeCompletedAt')).toBe('2026-12-21T09:00:00.000Z');
    expect(await getMeta('appSchemaVersion')).toBe(2);
  }

  it('falls back to memory when indexedDB is undefined', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expectWorkingMemoryFallback();
  });

  it('falls back to memory when touching indexedDB throws SecurityError', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    try {
      await expectWorkingMemoryFallback();
    } finally {
      if (original) Object.defineProperty(globalThis, 'indexedDB', original);
    }
  });

  it('falls back to memory when opening fails with InvalidStateError', async () => {
    vi.spyOn(Dexie.prototype, 'open').mockRejectedValueOnce(
      Object.assign(new Error('open failed'), {
        name: 'OpenFailedError',
        inner: new DOMException('private mode', 'InvalidStateError'),
      }),
    );
    await expectWorkingMemoryFallback();
    expect(getDiagnostics()[0]?.message).toContain('InvalidStateError');
  });

  it('falls back to memory when the native open request throws', async () => {
    const factory = Dexie.dependencies.indexedDB;
    if (!factory) throw new Error('fake-indexeddb missing');
    vi.spyOn(factory, 'open').mockImplementation(() => {
      throw new DOMException('private mode', 'InvalidStateError');
    });
    await expectWorkingMemoryFallback();
  });

  it('writes nothing to IndexedDB in fallback mode', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await openDatabase();
    await updateSettings({ theme: 'light' });
    vi.unstubAllGlobals();
    expect(await indexedDB.databases()).toEqual([]);
  });
});
