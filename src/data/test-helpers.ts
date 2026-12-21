/**
 * Shared helpers for data-layer tests only. Not exported from '@/data'.
 */
import Dexie from 'dexie';
import { deleteAllData } from './backup';
import { DB_NAME } from './db';
import { clearDiagnostics } from './diagnostics';

/** Closes the connection, deletes the database and clears diagnostics. */
export async function resetDataLayer(): Promise<void> {
  await deleteAllData();
  clearDiagnostics();
}

/**
 * Writes a database directly with plain Dexie at the given schema version,
 * bypassing the app's repositories (fixtures for migration and update tests).
 */
export async function seedRawDatabase(
  version: number,
  stores: Record<string, string>,
  rows: Record<string, object[]>,
): Promise<void> {
  const db = new Dexie(DB_NAME);
  db.version(version).stores(stores);
  await db.open();
  for (const [name, records] of Object.entries(rows)) await db.table(name).bulkPut(records);
  db.close();
}

export const V1_STORES = { meta: 'key', settings: 'id' };

export const V1_FIXTURE = {
  meta: [
    { key: 'appSchemaVersion', value: 1 },
    { key: 'createdAt', value: '2026-01-02T03:04:05.000Z' },
    { key: 'welcomeCompletedAt', value: '2026-01-02T03:05:00.000Z' },
  ],
  settings: [
    {
      id: 'settings',
      language: 'fil',
      theme: 'light',
      accent: 'mint',
      units: 'metric',
      currency: 'PHP',
      installPromptDismissedAt: null,
    },
  ],
};
