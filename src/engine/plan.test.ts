import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import { allowedUnder, type Exclusion } from './exclusions.ts';
import { aggregateNeeds, buildGroceryList, mealIngredientGrams, recipeIndex } from './grocery.ts';
import { MAX_DAYS_PER_RECIPE, planWeek, PlanError, RICE_CHOICES } from './plan.ts';
import { computeTargets } from './targets.ts';
import { fixtureCatalog, fixturePrices, PROFILES } from './test-fixtures.ts';
import type { Plan, PlanInput } from './types.ts';

const catalog = fixtureCatalog();
const prices = fixturePrices();
const recipes = recipeIndex(catalog);

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    targets: computeTargets(PROFILES.activeMaintainer),
    householdSize: 1,
    exclusions: [],
    budgetCentavos: 250_000,
    catalog,
    prices,
    startDate: '2026-12-23',
    seed: 7,
    ...overrides,
  };
}

function recipeDays(plan: Plan): Map<string, Set<number>> {
  const days = new Map<string, Set<number>>();
  for (const meal of plan.meals) {
    if (!days.has(meal.recipeId)) days.set(meal.recipeId, new Set());
    days.get(meal.recipeId)!.add(meal.day);
  }
  return days;
}

describe('planWeek: plan structure', () => {
  it('New plan: 7 consecutive days from the start date, 3 meals each, with rice portions', () => {
    const plan = planWeek(input({ householdSize: 3 }));
    expect(plan.meals).toHaveLength(21);
    expect(plan.days.map((d) => d.date)).toEqual(
      Array.from({ length: 7 }, (_, i) => addDays('2026-12-23', i)),
    );
    for (const [i, meal] of plan.meals.entries()) {
      expect(meal.day).toBe(Math.floor(i / 3));
      expect(meal.slot).toBe(['breakfast', 'lunch', 'dinner'][i % 3]);
      expect(RICE_CHOICES[meal.slot]).toContain(meal.riceCups);
      expect(recipes.get(meal.recipeId)!.slot).toBe(meal.slot === 'breakfast' ? 'breakfast' : 'main');
    }
    expect(plan.householdSize).toBe(3);
    expect(plan.engineVersion).toBe(1);
    expect(plan.contentVersion).toBe('fixture-1');
  });

  it('scales ingredient quantities to the household and the portion', () => {
    const recipe = recipes.get('m-chicken-adobo')!; // 4 servings, 500 g chicken
    const chicken = (household: number, double: boolean, portion: number) =>
      mealIngredientGrams(recipe, household, double, portion).find((i) => i.ingredient === 'chicken')!.grams;
    expect(chicken(3, false, 1)).toBe(375);
    expect(chicken(3, true, 1)).toBe(750);
    expect(chicken(2, false, 1.5)).toBe(375);
  });
});

describe('planWeek: exclusions and variety', () => {
  it.each<Exclusion[]>([
    ['no-pork'],
    ['no-beef'],
    ['no-seafood'],
    ['vegetarian-leaning'],
    ['no-pork', 'no-seafood'],
  ])('No pork (and other exclusions): never plans an excluded recipe (%s)', (...exclusions) => {
    const plan = planWeek(input({ exclusions }));
    for (const meal of plan.meals)
      expect(allowedUnder(recipes.get(meal.recipeId)!.tags, exclusions)).toBe(true);
  });

  it('plans no recipe on more than 2 days', () => {
    for (const seed of [1, 2, 3]) {
      const plan = planWeek(input({ seed }));
      expect(plan.lowVariety).toBe(false);
      for (const days of recipeDays(plan).values())
        expect(days.size).toBeLessThanOrEqual(MAX_DAYS_PER_RECIPE);
    }
  });

  it('Too few recipes after exclusions: still plans, repeats recipes and flags low variety', () => {
    const sparse = fixtureCatalog(
      (id) => !['m-torta', 'm-ginataang-kalabasa', 'm-tofu-tomato', 'm-egg-cabbage'].includes(id),
    );
    const plan = planWeek(input({ catalog: sparse, exclusions: ['vegetarian-leaning'] }));
    expect(plan.meals).toHaveLength(21);
    expect(plan.lowVariety).toBe(true);
    expect(plan.meals.some((m) => m.reasons.some((r) => r.code === 'limited-variety'))).toBe(true);
  });

  it('fails clearly when no recipe at all fits a slot', () => {
    const noVegBreakfast = fixtureCatalog((id) => !id.startsWith('b-') || id === 'b-longganisa');
    expect(() => planWeek(input({ catalog: noVegBreakfast, exclusions: ['no-pork'] }))).toThrow(PlanError);
  });
});

describe('planWeek: leftovers', () => {
  it('Leftovers: a double dinner feeds the next lunch, which is labeled and bought once', () => {
    const plan = planWeek(input({ householdSize: 2 }));
    const doubles = plan.meals.filter((m) => m.cookDouble);
    expect(doubles.length).toBeGreaterThan(0);
    for (const dinner of doubles) {
      expect(dinner.slot).toBe('dinner');
      const lunch = plan.meals.find((m) => m.day === dinner.day + 1 && m.slot === 'lunch')!;
      expect(lunch.leftovers).toBe(true);
      expect(lunch.recipeId).toBe(dinner.recipeId);
      expect(lunch.portion).toBe(dinner.portion);
      expect(lunch.reasons).toContainEqual({ code: 'leftovers', params: { fromDay: dinner.day } });

      const pairNeeds = aggregateNeeds([dinner, { ...lunch, riceCups: 0 }], catalog, 2);
      const single = aggregateNeeds([{ ...dinner, cookDouble: false, riceCups: 0 }], catalog, 2);
      for (const { ingredient } of recipes.get(dinner.recipeId)!.ingredients) {
        expect(pairNeeds.get(ingredient)).toBeCloseTo(2 * single.get(ingredient)!, 6);
      }
    }
  });
});

describe('planWeek: budget', () => {
  it('Comfortable budget: within budget and every day meets the aims', () => {
    const plan = planWeek(input({ budgetCentavos: 250_000 }));
    expect(plan.budgetStatus).toBe('within-budget');
    expect(plan.costCentavos).toBeLessThanOrEqual(250_000);
    expect(plan.aims.met).toBe(true);
    expect(plan.days.every((d) => d.meetsAims)).toBe(true);
    expect(plan.estimatedBudgetCentavos).toBeUndefined();
  });

  it('Budget below the cheapest plan: plans the cheapest week and reports its cost', () => {
    const plan = planWeek(input({ budgetCentavos: 30_000 }));
    expect(plan.budgetStatus).toBe('below-cheapest');
    expect(plan.cheapestCostCentavos).toBe(plan.costCentavos);
    expect(plan.costCentavos).toBeGreaterThan(30_000);
  });

  it('Budget too low for protein: stays within budget, reports the shortfall and a budget that meets it', () => {
    const smallLoser = computeTargets(PROFILES.smallLoser);
    const plan = planWeek(input({ targets: smallLoser, budgetCentavos: 250_000 }));
    expect(plan.budgetStatus).toBe('within-budget');
    expect(plan.costCentavos).toBeLessThanOrEqual(250_000);
    expect(plan.aims.met).toBe(false);
    expect(plan.aims.proteinPct).toBeLessThan(100);
    expect(plan.estimatedBudgetCentavos).toBeGreaterThan(250_000);
    expect(plan.estimatedBudgetCentavos! % 5000).toBe(0);

    // Comfortable budget, by the estimate: at the estimated budget the aims are met.
    const atEstimate = planWeek(
      input({ targets: smallLoser, budgetCentavos: plan.estimatedBudgetCentavos! }),
    );
    expect(atEstimate.aims.met).toBe(true);
    expect(atEstimate.costCentavos).toBeLessThanOrEqual(plan.estimatedBudgetCentavos!);
  });

  it('keeps cost at or below the budget whenever the cheapest plan fits', () => {
    for (const pesos of [1_400, 1_600, 2_000, 3_000]) {
      const plan = planWeek(input({ budgetCentavos: pesos * 100 }));
      if (plan.budgetStatus === 'within-budget') expect(plan.costCentavos).toBeLessThanOrEqual(pesos * 100);
      else expect(plan.cheapestCostCentavos).toBeGreaterThan(pesos * 100);
    }
  });

  it("the plan's cost equals its grocery list total at the same prices", () => {
    const plan = planWeek(input({ householdSize: 4, budgetCentavos: 600_000 }));
    expect(buildGroceryList(plan, catalog, prices).totalCentavos).toBe(plan.costCentavos);
  });
});

describe('planWeek: determinism, regeneration and reasons', () => {
  it('Same inputs: identical plans, including costs and reasons', () => {
    expect(planWeek(input())).toEqual(planWeek(input()));
  });

  it('Regenerate: a new seed, avoiding the current plan, changes at least one meal', () => {
    for (const [targets, exclusions] of [
      [computeTargets(PROFILES.activeMaintainer), []],
      [computeTargets(PROFILES.smallLoser), ['vegetarian-leaning']],
    ] as const) {
      let current = planWeek(input({ targets, exclusions: [...exclusions], seed: 1 }));
      for (const seed of [2, 3, 4]) {
        const next = planWeek(input({ targets, exclusions: [...exclusions], seed, avoid: current.meals }));
        expect(next.meals.map((m) => m.recipeId)).not.toEqual(current.meals.map((m) => m.recipeId));
        current = next;
      }
    }
  });

  it('Asking why: every meal has at least one specific reason', () => {
    for (const exclusions of [[], ['vegetarian-leaning']] as Exclusion[][]) {
      const plan = planWeek(input({ exclusions }));
      for (const meal of plan.meals) expect(meal.reasons.length).toBeGreaterThan(0);
    }
  });

  it('rejects invalid input', () => {
    expect(() => planWeek(input({ householdSize: 0 }))).toThrow(PlanError);
    expect(() => planWeek(input({ budgetCentavos: 0 }))).toThrow(PlanError);
    expect(() => planWeek(input({ seed: -1 }))).toThrow(PlanError);
    expect(() => planWeek(input({ startDate: '2026-13-01' }))).toThrow(PlanError);
  });
});
