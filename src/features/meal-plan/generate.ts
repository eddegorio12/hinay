/**
 * Making a plan from the profile: targets, the engine's plan, and a
 * self-contained snapshot of the recipes, names and prices it uses
 * (design.md, decision 5), saved through the data layer.
 */
import { savePlan, type PlanRecord, type PriceOverrideRecord } from '@/data';
import {
  computeTargets,
  effectivePrices,
  planWeek,
  type Catalog,
  type PlannedMeal,
  type PriceTable,
} from '@/engine';
import type { CatalogModule } from '@/lib/catalog-types';
import { planningProfileOf, type Profile } from '@/lib/profile';

export interface PlanRequest {
  profile: Profile;
  module: CatalogModule;
  overrides: readonly PriceOverrideRecord[];
  /** First day of the plan (ISO date). */
  startDate: string;
  /** Meals of the plan being regenerated, so the new one differs where it can. */
  avoid?: readonly Pick<PlannedMeal, 'day' | 'slot' | 'recipeId'>[];
  seed?: number;
  id?: string;
  createdAt?: string;
}

/** A random 32-bit seed. Randomness lives here, outside the deterministic engine. */
export function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

export function priceTableFor(module: CatalogModule, overrides: readonly PriceOverrideRecord[]): PriceTable {
  return effectivePrices(module.referencePrices, overrides);
}

export function buildPlanRecord(request: PlanRequest): PlanRecord {
  const { profile, module } = request;
  if (profile.eligibility !== 'eligible') throw new Error('Plans are only made for eligible profiles.');
  const targets = computeTargets(profile);
  const prices = priceTableFor(module, request.overrides);
  const plan = planWeek({
    targets,
    householdSize: profile.householdSize,
    exclusions: profile.exclusions,
    budgetCentavos: profile.budgetPhp * 100,
    catalog: module.catalog,
    prices,
    startDate: request.startDate,
    seed: request.seed ?? newSeed(),
    avoid: request.avoid,
  });

  // Snapshot only what the plan uses: its recipes, their ingredients and rice.
  const recipeIds = new Set(plan.meals.map((m) => m.recipeId));
  const recipes = module.catalog.recipes.filter((r) => recipeIds.has(r.id));
  const ingredientIds = new Set([
    module.catalog.rice.ingredient,
    ...recipes.flatMap((r) => r.ingredients.map((i) => i.ingredient)),
  ]);
  const ingredients = Object.fromEntries(
    [...ingredientIds].map((id) => [id, module.catalog.ingredients[id]!]),
  ) as Catalog['ingredients'];
  const unitIds = Object.values(ingredients).flatMap((i) => i.units.map((u) => u.id));

  return {
    id: request.id ?? crypto.randomUUID(),
    createdAt: request.createdAt ?? new Date().toISOString(),
    plan,
    targets,
    profileSnapshot: planningProfileOf(profile),
    catalog: { contentVersion: module.contentVersion, ingredients, recipes, rice: module.catalog.rice },
    text: {
      recipes: Object.fromEntries([...recipeIds].map((id) => [id, module.recipes[id]!])),
      ingredients: Object.fromEntries([...ingredientIds].map((id) => [id, module.ingredients[id]!])),
    },
    prices: Object.fromEntries(unitIds.filter((u) => prices[u]).map((u) => [u, prices[u]!])),
  };
}

export async function createPlan(request: PlanRequest): Promise<PlanRecord> {
  return savePlan(buildPlanRecord(request));
}
