/**
 * Plain data types for the planning engine. Everything is serializable: no
 * classes, functions, Maps or Dates, so plans can be stored and backed up as-is.
 *
 * Units: money in integer centavos, food in grams (raw edible portion), energy
 * in kcal, dates as ISO calendar dates ("2026-12-21").
 */
import type { ShoppingCategory } from './categories.ts';
import type { DietTag, Exclusion } from './exclusions.ts';
import type { Reason } from './reasons.ts';

export type Goal = 'lose' | 'maintain' | 'gain';
export type Sex = 'female' | 'male' | 'unspecified';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very';

/** The parts of the user's profile the engine uses. Measurements are metric. */
export interface BodyProfile {
  goal: Goal;
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
}

export interface Nutrition {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Targets {
  /** Daily energy, kcal, rounded to the nearest 10. */
  kcal: number;
  /** Daily protein, grams, rounded to the nearest gram. */
  protein: number;
  kcalReasons: Reason[];
  proteinReasons: Reason[];
}

// ---------------------------------------------------------------------------
// Catalog: the engine's view of a content collection (names live in the UI).
// ---------------------------------------------------------------------------

export interface CatalogUnit {
  id: string;
  grams: number;
  pieces?: number;
}

export interface CatalogIngredient {
  id: string;
  category: ShoppingCategory;
  tags: DietTag[];
  per100g: Nutrition;
  units: CatalogUnit[];
}

export type RecipeSlot = 'breakfast' | 'main';

export interface CatalogRecipe {
  id: string;
  slot: RecipeSlot;
  servings: number;
  /** Raw grams for the whole recipe. */
  ingredients: { ingredient: string; grams: number }[];
  /** Derived: union of the ingredients' diet tags. */
  tags: DietTag[];
  /** Derived: nutrition of one serving. */
  perServing: Nutrition;
}

export interface Catalog {
  contentVersion: string;
  ingredients: Record<string, CatalogIngredient>;
  recipes: CatalogRecipe[];
  /** Rice served with every meal: the dry-rice ingredient and how many dry grams make one cup cooked. */
  rice: { ingredient: string; dryGramsPerCup: number };
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

export interface ReferencePriceInput {
  unit: string;
  centavos: number;
  /** ISO date the price was observed. */
  observed: string;
}

export interface PriceOverrideInput {
  unit: string;
  centavos: number;
}

export interface EffectivePrice {
  centavos: number;
  /** Observed date of the reference price; undefined for a user price with no reference behind it. */
  observed?: string;
  userSet: boolean;
}

/** Price per purchasable unit id. */
export type PriceTable = Record<string, EffectivePrice>;

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';

export interface PlannedMeal {
  /** 0-6, counted from the plan's start date. */
  day: number;
  date: string;
  slot: MealSlot;
  recipeId: string;
  /** This meal eats the previous dinner's leftovers (nothing extra is bought). */
  leftovers: boolean;
  /** This dinner is cooked in double quantity so the next lunch can be leftovers. */
  cookDouble: boolean;
  /** Servings of the recipe per person (1 = one serving as written). */
  portion: number;
  /** Cups of cooked rice per person. */
  riceCups: number;
  /** Nutrition per person, rice included. */
  perPerson: Nutrition;
  reasons: Reason[];
}

export interface PlanDay {
  day: number;
  date: string;
  perPerson: Nutrition;
  meetsAims: boolean;
}

export interface PlanAims {
  /** Every day has energy within 10% of the target and protein at least 90% of it. */
  met: boolean;
  /** Average daily energy as a percentage of the target, rounded. */
  energyPct: number;
  /** Average daily protein as a percentage of the target, rounded. */
  proteinPct: number;
}

export interface PlanInput {
  targets: Pick<Targets, 'kcal' | 'protein'>;
  householdSize: number;
  exclusions: Exclusion[];
  budgetCentavos: number;
  catalog: Catalog;
  prices: PriceTable;
  /** First day of the plan; chosen by the caller (the engine never reads the clock). */
  startDate: string;
  /** 32-bit unsigned seed; the same inputs and seed give the same plan. */
  seed: number;
  /**
   * Meals of the plan being regenerated. The planner avoids putting the same
   * recipe in the same day and slot again, so regeneration changes the week
   * whenever alternatives exist.
   */
  avoid?: readonly Pick<PlannedMeal, 'day' | 'slot' | 'recipeId'>[];
}

export interface Plan {
  engineVersion: number;
  contentVersion: string;
  startDate: string;
  seed: number;
  householdSize: number;
  budgetCentavos: number;
  meals: PlannedMeal[];
  days: PlanDay[];
  /** Estimated grocery cost of the week at the prices used for planning. */
  costCentavos: number;
  aims: PlanAims;
  /**
   * within-budget: cost is at or below the budget.
   * below-cheapest: the budget is lower than the cheapest plan the collection allows; this is that plan.
   */
  budgetStatus: 'within-budget' | 'below-cheapest';
  /** Cost of the cheapest plan the collection allows, when it was computed. */
  cheapestCostCentavos?: number;
  /** Approximate weekly budget at which the aims are met, when they are not met at this budget. */
  estimatedBudgetCentavos?: number;
  /** Exclusions left too few recipes for full variety, so some recipes repeat more often. */
  lowVariety: boolean;
}

// ---------------------------------------------------------------------------
// Grocery list
// ---------------------------------------------------------------------------

export interface GroceryLine {
  ingredientId: string;
  category: ShoppingCategory;
  /** Grams the plan needs. */
  needGrams: number;
  /** Units to buy, cheapest combination covering the need. */
  buy: { unitId: string; count: number }[];
  boughtGrams: number;
  /** Bought minus needed, never negative. */
  leftoverGrams: number;
  centavos: number;
  /** At least one unit bought is priced by the user. */
  userPriced: boolean;
}

export interface GroceryList {
  lines: GroceryLine[];
  totalCentavos: number;
  /** Oldest observed date among the reference prices used, if any. */
  oldestReferenceDate?: string;
  userPricedLines: number;
}
