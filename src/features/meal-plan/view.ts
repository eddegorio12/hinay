/**
 * What the meal-plan screens show, derived from stored data (pure, testable).
 */
import type { PlanRecord, PriceOverrideRecord } from '@/data';
import {
  addDays,
  buildGroceryList,
  daysBetween,
  effectivePrices,
  ENGINE_VERSION,
  type GroceryList,
  type PlannedMeal,
  type PriceTable,
  type ReferencePriceInput,
} from '@/engine';
import { planningProfileChanged, type Profile } from '@/lib/profile';

/** Reference prices older than this many days are flagged (food-prices spec). */
export const STALE_PRICE_DAYS = 180;

/**
 * Prices for a stored plan's grocery list: the prices saved with the plan,
 * replaced by the current reference prices where the collection still has
 * them, and by the user's own prices above all.
 */
export function pricesForPlan(
  record: PlanRecord,
  reference: readonly ReferencePriceInput[] | null,
  overrides: readonly PriceOverrideRecord[],
): PriceTable {
  const units = new Set(Object.keys(record.prices));
  const current = effectivePrices(
    (reference ?? []).filter((p) => units.has(p.unit)),
    overrides,
  );
  return { ...record.prices, ...current };
}

export interface PlanFlags {
  /** Day index (0-6) of today within the plan, or null when today is outside it. */
  dayIndex: number | null;
  /** Today is after the plan's last day. */
  ended: boolean;
  /** The profile changed in a way that affects the plan since it was made. */
  earlierSettings: boolean;
  /** Made with an older collection or engine than the app now has. */
  olderData: boolean;
  /** The current grocery estimate is over the budget. */
  overBudget: boolean;
  /** The oldest reference price in the estimate is older than STALE_PRICE_DAYS. */
  stalePrices: boolean;
}

export function planFlags(
  record: PlanRecord,
  grocery: GroceryList,
  profile: Profile | null,
  contentVersion: string | null,
  today: string,
): PlanFlags {
  const offset = daysBetween(record.plan.startDate, today);
  return {
    dayIndex: offset >= 0 && offset <= 6 ? offset : null,
    ended: today > addDays(record.plan.startDate, 6),
    earlierSettings: profile ? planningProfileChanged(profile, record.profileSnapshot) : false,
    olderData:
      record.plan.engineVersion !== ENGINE_VERSION ||
      (contentVersion !== null && record.plan.contentVersion !== contentVersion),
    overBudget: grocery.totalCentavos > record.plan.budgetCentavos,
    stalePrices:
      grocery.oldestReferenceDate !== undefined &&
      daysBetween(grocery.oldestReferenceDate, today) > STALE_PRICE_DAYS,
  };
}

export function groceryFor(record: PlanRecord, prices: PriceTable): GroceryList {
  return buildGroceryList(record.plan, record.catalog, prices);
}

export function mealsOn(record: PlanRecord, day: number): PlannedMeal[] {
  return record.plan.meals.filter((m) => m.day === day);
}

/** Unique recipe ids in the order they first appear in the week. */
export function weekRecipes(record: PlanRecord): { recipeId: string; days: number }[] {
  const days = new Map<string, Set<number>>();
  for (const meal of record.plan.meals) {
    if (!days.has(meal.recipeId)) days.set(meal.recipeId, new Set());
    days.get(meal.recipeId)!.add(meal.day);
  }
  return [...days].map(([recipeId, set]) => ({ recipeId, days: set.size }));
}
