/**
 * Zod Mini schemas for every stored record. Every read from storage and every
 * restored backup record is validated against these before use.
 */
import * as z from 'zod/mini';
import type { Catalog, Plan, PriceTable, Targets } from '@/engine';
import type { IngredientText, RecipeText } from '@/lib/catalog-types';
import { ACCENTS, LANGUAGES, THEME_PREFERENCES, UNIT_SYSTEMS, type Settings } from '@/lib/preferences';
import type { PlanningProfile, Profile } from '@/lib/profile';

/** Primary key of the single settings row. */
export const SETTINGS_ROW_ID = 'settings';

export const isoTimestamp = z.iso.datetime({ offset: true });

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

export function describeIssues(error: z.core.$ZodError): string {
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

// ---------------------------------------------------------------------------
// Meal-plan tables (schema version 2). Their schemas live in meal-plan-schemas.ts.
// ---------------------------------------------------------------------------

/** Primary key of the single profile row. */
export const PROFILE_ROW_ID = 'profile';

export type ProfileRecord = Profile & { id: typeof PROFILE_ROW_ID };

export interface PlanRecord {
  id: string;
  createdAt: string;
  plan: Plan;
  targets: Targets;
  /** The planning profile the plan was made from, to detect later changes. */
  profileSnapshot: PlanningProfile;
  /** The recipes and ingredients the plan uses, so content updates never change it. */
  catalog: Catalog;
  /** Names, steps and credits of those recipes and ingredients, for the same reason. */
  text: PlanText;
  /** Prices of those ingredients' units when the plan was made. */
  prices: PriceTable;
}

export interface PlanText {
  recipes: Record<string, RecipeText>;
  ingredients: Record<string, IngredientText>;
}

export interface GroceryCheckRecord {
  /** `${planId}:${ingredientId}` */
  id: string;
  planId: string;
  ingredientId: string;
  checked: boolean;
  updatedAt: string;
}

export const groceryCheckId = (planId: string, ingredientId: string) => `${planId}:${ingredientId}`;

export interface PriceOverrideRecord {
  /** Purchasable unit id from the content collection. */
  unit: string;
  centavos: number;
  updatedAt: string;
}

export const TABLE_NAMES = [
  'meta',
  'settings',
  'profile',
  'plans',
  'groceryChecks',
  'priceOverrides',
] as const;
export type TableName = (typeof TABLE_NAMES)[number];

/** Validators for every table, keyed by table name. Used by reads and by restore. */
export type RecordValidators = {
  [K in TableName]: (input: unknown) => ValidationResult<TableRecords[K][number]>;
};

/** Loads the validators for every table (the meal-plan ones on first use). */
export async function loadRecordValidators(): Promise<RecordValidators> {
  const mealPlan = await import('./meal-plan-schemas');
  return {
    meta: validateMetaRecord,
    settings: validateSettingsRecord,
    profile: mealPlan.validateProfileRecord,
    plans: mealPlan.validatePlanRecord,
    groceryChecks: mealPlan.validateGroceryCheckRecord,
    priceOverrides: mealPlan.validatePriceOverrideRecord,
  };
}

/** Primary-key property of each table (matches the Dexie store definitions). */
export const PRIMARY_KEYS: Record<TableName, string> = {
  meta: 'key',
  settings: 'id',
  profile: 'id',
  plans: 'id',
  groceryChecks: 'id',
  priceOverrides: 'unit',
};

// A type alias (not an interface) so it is assignable to Record<string, unknown[]>.
export type TableRecords = {
  meta: MetaRecord[];
  settings: SettingsRecord[];
  profile: ProfileRecord[];
  plans: PlanRecord[];
  groceryChecks: GroceryCheckRecord[];
  priceOverrides: PriceOverrideRecord[];
};

/** An empty record list for every table. */
export function emptyTables(): TableRecords {
  return { meta: [], settings: [], profile: [], plans: [], groceryChecks: [], priceOverrides: [] };
}
