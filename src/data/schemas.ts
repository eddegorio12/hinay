/**
 * Zod Mini schemas for every stored record. Every read from storage and every
 * restored backup record is validated against these before use.
 */
import * as z from 'zod/mini';
import { DIET_TAGS, EXCLUSIONS, SHOPPING_CATEGORIES, type Catalog, type Plan, type Targets } from '@/engine';
import { ACCENTS, LANGUAGES, THEME_PREFERENCES, UNIT_SYSTEMS, type Settings } from '@/lib/preferences';
import {
  ACTIVITIES,
  ELIGIBILITY,
  GOALS,
  PROFILE_LIMITS,
  SEXES,
  type PlanningProfile,
  type Profile,
} from '@/lib/profile';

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

// ---------------------------------------------------------------------------
// Profile, plans, grocery checks and price overrides (schema version 2)
// ---------------------------------------------------------------------------

/** Primary key of the single profile row. */
export const PROFILE_ROW_ID = 'profile';

const isoDate = z.iso.date();
const nonNegative = z.number().check(z.minimum(0));
const positive = z.number().check(z.positive());
const between = (limits: { min: number; max: number }) =>
  z.number().check(z.minimum(limits.min), z.maximum(limits.max));
const wholeBetween = (limits: { min: number; max: number }) =>
  z.int().check(z.minimum(limits.min), z.maximum(limits.max));

const planningProfileShape = {
  goal: z.enum(GOALS),
  sex: z.enum(SEXES),
  ageYears: wholeBetween(PROFILE_LIMITS.ageYears),
  heightCm: between(PROFILE_LIMITS.heightCm),
  weightKg: between(PROFILE_LIMITS.weightKg),
  activity: z.enum(ACTIVITIES),
  budgetPhp: wholeBetween(PROFILE_LIMITS.budgetPhp),
  householdSize: wholeBetween(PROFILE_LIMITS.householdSize),
  exclusions: z.array(z.enum(EXCLUSIONS)),
};

export const planningProfileSchema = z.object(planningProfileShape);

export const profileRecordSchema = z.object({
  id: z.literal(PROFILE_ROW_ID),
  ...planningProfileShape,
  eligibility: z.enum(ELIGIBILITY),
  completedAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

export type ProfileRecord = Profile & { id: typeof PROFILE_ROW_ID };

const nutritionSchema = z.object({
  kcal: nonNegative,
  protein: nonNegative,
  carbs: nonNegative,
  fat: nonNegative,
});
const reasonSchema = z.object({ code: z.string(), params: z.record(z.string(), z.unknown()) });

const targetsSchema = z.object({
  kcal: positive,
  protein: positive,
  kcalReasons: z.array(reasonSchema),
  proteinReasons: z.array(reasonSchema),
});

const mealSlot = z.enum(['breakfast', 'lunch', 'dinner']);

const planSchema = z.object({
  engineVersion: z.int().check(z.minimum(1)),
  contentVersion: z.string().check(z.minLength(1)),
  startDate: isoDate,
  seed: z.int().check(z.minimum(0)),
  householdSize: wholeBetween(PROFILE_LIMITS.householdSize),
  budgetCentavos: z.int().check(z.positive()),
  meals: z.array(
    z.object({
      day: z.int().check(z.minimum(0), z.maximum(6)),
      date: isoDate,
      slot: mealSlot,
      recipeId: z.string(),
      leftovers: z.boolean(),
      cookDouble: z.boolean(),
      portion: positive,
      riceCups: nonNegative,
      perPerson: nutritionSchema,
      reasons: z.array(reasonSchema),
    }),
  ),
  days: z.array(
    z.object({ day: z.int(), date: isoDate, perPerson: nutritionSchema, meetsAims: z.boolean() }),
  ),
  costCentavos: z.int().check(z.minimum(0)),
  aims: z.object({ met: z.boolean(), energyPct: z.number(), proteinPct: z.number() }),
  budgetStatus: z.enum(['within-budget', 'below-cheapest']),
  cheapestCostCentavos: z.optional(z.int()),
  estimatedBudgetCentavos: z.optional(z.int()),
  lowVariety: z.boolean(),
});

const catalogSchema = z.object({
  contentVersion: z.string(),
  ingredients: z.record(
    z.string(),
    z.object({
      id: z.string(),
      category: z.enum(SHOPPING_CATEGORIES),
      tags: z.array(z.enum(DIET_TAGS)),
      per100g: nutritionSchema,
      units: z.array(z.object({ id: z.string(), grams: positive, pieces: z.optional(z.int()) })),
    }),
  ),
  recipes: z.array(
    z.object({
      id: z.string(),
      slot: z.enum(['breakfast', 'main']),
      servings: z.int().check(z.positive()),
      ingredients: z.array(z.object({ ingredient: z.string(), grams: positive })),
      tags: z.array(z.enum(DIET_TAGS)),
      perServing: nutritionSchema,
    }),
  ),
  rice: z.object({ ingredient: z.string(), dryGramsPerCup: positive }),
});

export const planRecordSchema = z.object({
  id: z.string().check(z.minLength(1)),
  createdAt: isoTimestamp,
  plan: planSchema,
  targets: targetsSchema,
  /** The planning profile the plan was made from, to detect later changes. */
  profileSnapshot: planningProfileSchema,
  /** The recipes and ingredients the plan uses, so content updates never change it. */
  catalog: catalogSchema,
});

export interface PlanRecord {
  id: string;
  createdAt: string;
  plan: Plan;
  targets: Targets;
  profileSnapshot: PlanningProfile;
  catalog: Catalog;
}

export const groceryCheckRecordSchema = z.object({
  /** `${planId}:${ingredientId}` */
  id: z.string(),
  planId: z.string(),
  ingredientId: z.string(),
  checked: z.boolean(),
  updatedAt: isoTimestamp,
});

export type GroceryCheckRecord = z.infer<typeof groceryCheckRecordSchema>;

export const groceryCheckId = (planId: string, ingredientId: string) => `${planId}:${ingredientId}`;

export const priceOverrideRecordSchema = z.object({
  /** Purchasable unit id from the content collection. */
  unit: z.string().check(z.minLength(1)),
  centavos: z.int().check(z.positive()),
  updatedAt: isoTimestamp,
});

export type PriceOverrideRecord = z.infer<typeof priceOverrideRecordSchema>;

function validateWith<T>(schema: z.ZodMiniType, input: unknown): ValidationResult<T> {
  const result = schema.safeParse(input);
  return result.success
    ? { ok: true, value: result.data as T }
    : { ok: false, problem: describeIssues(result.error) };
}

export const validateProfileRecord = (input: unknown) =>
  validateWith<ProfileRecord>(profileRecordSchema, input);
/** Plans are validated for shape; reason params are checked loosely and cast to the engine's types. */
export const validatePlanRecord = (input: unknown) => validateWith<PlanRecord>(planRecordSchema, input);
export const validateGroceryCheckRecord = (input: unknown) =>
  validateWith<GroceryCheckRecord>(groceryCheckRecordSchema, input);
export const validatePriceOverrideRecord = (input: unknown) =>
  validateWith<PriceOverrideRecord>(priceOverrideRecordSchema, input);

/** Validators for every table, keyed by table name. Used by reads and by restore. */
export const recordValidators = {
  meta: validateMetaRecord,
  settings: validateSettingsRecord,
  profile: validateProfileRecord,
  plans: validatePlanRecord,
  groceryChecks: validateGroceryCheckRecord,
  priceOverrides: validatePriceOverrideRecord,
} as const satisfies Record<string, (input: unknown) => ValidationResult<unknown>>;

export type TableName = keyof typeof recordValidators;
export const TABLE_NAMES = Object.keys(recordValidators) as TableName[];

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
