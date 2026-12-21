/**
 * Zod Mini schemas for the meal-plan tables (schema version 2): profile, plans,
 * grocery checks and price overrides. Loaded on first use rather than with the
 * app shell, to keep the first download small; see loadRecordValidators().
 */
import * as z from 'zod/mini';
import { DIET_TAGS, EXCLUSIONS, SHOPPING_CATEGORIES } from '@/engine';
import { ACTIVITIES, ELIGIBILITY, GOALS, PROFILE_LIMITS, SEXES } from '@/lib/profile';
import {
  PROFILE_ROW_ID,
  describeIssues,
  isoTimestamp,
  type GroceryCheckRecord,
  type PlanRecord,
  type PriceOverrideRecord,
  type ProfileRecord,
  type ValidationResult,
} from './schemas';

// ---------------------------------------------------------------------------
// Profile, plans, grocery checks and price overrides (schema version 2)
// ---------------------------------------------------------------------------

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

const localizedText = z.object({ en: z.string(), fil: z.string() });

const textSnapshotSchema = z.object({
  recipes: z.record(
    z.string(),
    z.object({
      name: localizedText,
      steps: z.object({ en: z.array(z.string()), fil: z.array(z.string()) }),
      credit: z.string(),
    }),
  ),
  ingredients: z.record(
    z.string(),
    z.object({ name: localizedText, units: z.record(z.string(), localizedText) }),
  ),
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
  /** Names, steps and credits of those recipes and ingredients, for the same reason. */
  text: textSnapshotSchema,
  /** Prices of those ingredients' units when the plan was made; a fallback for units later removed from content. */
  prices: z.record(
    z.string(),
    z.object({ centavos: z.int().check(z.positive()), observed: z.optional(isoDate), userSet: z.boolean() }),
  ),
});

export const groceryCheckRecordSchema = z.object({
  /** `${planId}:${ingredientId}` */
  id: z.string(),
  planId: z.string(),
  ingredientId: z.string(),
  checked: z.boolean(),
  updatedAt: isoTimestamp,
});

export const priceOverrideRecordSchema = z.object({
  /** Purchasable unit id from the content collection. */
  unit: z.string().check(z.minLength(1)),
  centavos: z.int().check(z.positive()),
  updatedAt: isoTimestamp,
});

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
