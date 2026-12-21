/**
 * Zod Mini schemas for every stored record. Every read from storage and every
 * restored backup record is validated against these before use.
 */
import * as z from 'zod/mini';
import { ACCENTS, LANGUAGES, THEME_PREFERENCES, UNIT_SYSTEMS, type Settings } from '@/lib/preferences';

/** Primary key of the single settings row. */
export const SETTINGS_ROW_ID = 'settings';

const isoTimestamp = z.iso.datetime({ offset: true });

export const settingsSchema = z.object({
  language: z.nullable(z.enum(LANGUAGES)),
  theme: z.enum(THEME_PREFERENCES),
  accent: z.enum(ACCENTS),
  units: z.enum(UNIT_SYSTEMS),
  currency: z.string().check(z.regex(/^[A-Z]{3}$/)),
  installPromptDismissedAt: z.nullable(isoTimestamp),
});

export const settingsRecordSchema = z.object({
  id: z.literal(SETTINGS_ROW_ID),
  ...settingsSchema.shape,
});

export type SettingsRecord = Settings & { id: typeof SETTINGS_ROW_ID };

export const STORAGE_PERSISTENCE_VALUES = ['granted', 'denied', 'unsupported'] as const;
export type StoragePersistence = (typeof STORAGE_PERSISTENCE_VALUES)[number];

/** One schema per meta key; the key set is closed so typos fail type checking. */
export const metaValueSchemas = {
  appSchemaVersion: z.int().check(z.minimum(1)),
  createdAt: isoTimestamp,
  lastBackupAt: isoTimestamp,
  welcomeCompletedAt: isoTimestamp,
  storagePersistence: z.enum(STORAGE_PERSISTENCE_VALUES),
} as const;

export type MetaKey = keyof typeof metaValueSchemas;
export type MetaValues = { [K in MetaKey]: z.infer<(typeof metaValueSchemas)[K]> };
export const META_KEYS = Object.keys(metaValueSchemas) as MetaKey[];

export interface MetaRecord<K extends MetaKey = MetaKey> {
  key: K;
  value: MetaValues[K];
}

export function isMetaKey(key: unknown): key is MetaKey {
  return typeof key === 'string' && Object.hasOwn(metaValueSchemas, key);
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; problem: string };

function describeIssues(error: z.core.$ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.length ? issue.path.join('.') : '(root)'}: ${issue.code}`)
    .join('; ');
}

export function validateSettingsRecord(input: unknown): ValidationResult<SettingsRecord> {
  const result = settingsRecordSchema.safeParse(input);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, problem: describeIssues(result.error) };
}

export function validateMetaRecord(input: unknown): ValidationResult<MetaRecord> {
  if (typeof input !== 'object' || input === null) return { ok: false, problem: '(root): not an object' };
  const { key, value } = input as { key?: unknown; value?: unknown };
  if (!isMetaKey(key)) return { ok: false, problem: 'key: unknown meta key' };
  const result = metaValueSchemas[key].safeParse(value);
  return result.success
    ? { ok: true, value: { key, value: result.data } as MetaRecord }
    : { ok: false, problem: `${key}: ${describeIssues(result.error)}` };
}

/** Validators for every table, keyed by table name. Used by reads and by restore. */
export const recordValidators = {
  meta: validateMetaRecord,
  settings: validateSettingsRecord,
} as const satisfies Record<string, (input: unknown) => ValidationResult<unknown>>;

export type TableName = keyof typeof recordValidators;
export const TABLE_NAMES = Object.keys(recordValidators) as TableName[];

// A type alias (not an interface) so it is assignable to Record<string, unknown[]>.
export type TableRecords = {
  meta: MetaRecord[];
  settings: SettingsRecord[];
};
