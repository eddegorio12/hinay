/**
 * Repository functions: the only way the rest of the app reads or writes stored
 * data. Every read is validated. Malformed settings fall back to defaults and a
 * malformed meta value is treated as absent; either way the problem is recorded
 * in the in-memory diagnostics and all other data is left untouched.
 */
import { DEFAULT_SETTINGS, type Settings } from '@/lib/preferences';
import type { StorageBackend } from './backend';
import { requireBackend } from './db';
import { recordDiagnostic } from './diagnostics';
import {
  SETTINGS_ROW_ID,
  metaValueSchemas,
  settingsSchema,
  validateMetaRecord,
  validateSettingsRecord,
  type MetaKey,
  type MetaValues,
} from './schemas';

export class InvalidDataError extends Error {
  override readonly name = 'InvalidDataError';
}

// ---- backend-level readers (also used by the hooks inside liveQuery) ----

export async function readSettingsFrom(backend: StorageBackend): Promise<Settings> {
  const raw = await backend.get('settings', SETTINGS_ROW_ID);
  if (raw === undefined) return { ...DEFAULT_SETTINGS };
  const result = validateSettingsRecord(raw);
  if (!result.ok) {
    recordDiagnostic(
      'invalid-settings',
      `Stored settings are malformed (${result.problem}); using defaults.`,
    );
    return { ...DEFAULT_SETTINGS };
  }
  const { id: _id, ...settings } = result.value;
  return settings;
}

export async function readMetaFrom<K extends MetaKey>(
  backend: StorageBackend,
  key: K,
): Promise<MetaValues[K] | undefined> {
  const raw = await backend.get('meta', key);
  if (raw === undefined) return undefined;
  const result = validateMetaRecord(raw);
  if (!result.ok || result.value.key !== key) {
    recordDiagnostic(
      'invalid-meta',
      `Stored meta "${key}" is malformed (${result.ok ? 'key mismatch' : result.problem}); ignoring it.`,
    );
    return undefined;
  }
  return result.value.value as MetaValues[K];
}

// ---- public repository API ----

export async function getSettings(): Promise<Settings> {
  return readSettingsFrom(await requireBackend());
}

/**
 * Merges `patch` into the current settings and saves the result.
 * Throws InvalidDataError (and writes nothing) if the result would be invalid.
 */
export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const backend = await requireBackend();
  const next = { ...(await readSettingsFrom(backend)), ...patch };
  const result = settingsSchema.safeParse(next);
  if (!result.success) throw new InvalidDataError('Settings update is invalid.');
  await backend.put('settings', { id: SETTINGS_ROW_ID, ...result.data });
  return result.data;
}

export async function getMeta<K extends MetaKey>(key: K): Promise<MetaValues[K] | undefined> {
  return readMetaFrom(await requireBackend(), key);
}

/** Saves a meta value. Throws InvalidDataError (and writes nothing) if it is invalid. */
export async function setMeta<K extends MetaKey>(key: K, value: MetaValues[K]): Promise<void> {
  const result = metaValueSchemas[key].safeParse(value);
  if (!result.success) throw new InvalidDataError(`Meta value for "${key}" is invalid.`);
  const backend = await requireBackend();
  await backend.put('meta', { key, value: result.data });
}
