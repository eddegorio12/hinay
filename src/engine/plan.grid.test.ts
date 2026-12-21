/**
 * Property test over a grid of fixture profiles (design.md, decision 9):
 * goals x sexes x budgets x single exclusions. Asserts the planner's
 * invariants hold everywhere, and records planning time.
 */
import { describe, expect, it } from 'vitest';
import { allowedUnder, EXCLUSIONS, type Exclusion } from './exclusions.ts';
import { buildGroceryList, recipeIndex } from './grocery.ts';
import { MAX_DAYS_PER_RECIPE, planWeek } from './plan.ts';
import { computeTargets } from './targets.ts';
import { fixtureCatalog, fixturePrices } from './test-fixtures.ts';
import type { BodyProfile, Goal, Sex } from './types.ts';

const catalog = fixtureCatalog();
const prices = fixturePrices();
const recipes = recipeIndex(catalog);

const GOALS: Goal[] = ['lose', 'maintain', 'gain'];
const SEXES: Sex[] = ['female', 'male'];
const BUDGETS_PHP = [800, 1_500, 3_000];
const EXCLUSION_SETS: Exclusion[][] = [[], ...EXCLUSIONS.map((e) => [e])];

const cases = GOALS.flatMap((goal) =>
  SEXES.flatMap((sex) =>
    BUDGETS_PHP.flatMap((budget) => EXCLUSION_SETS.map((exclusions) => ({ goal, sex, budget, exclusions }))),
  ),
);

const durations: number[] = [];

describe('planWeek invariants over the fixture grid', () => {
  it.each(cases)('$goal / $sex / PHP $budget / [$exclusions]', ({ goal, sex, budget, exclusions }) => {
    const profile: BodyProfile = {
      goal,
      sex,
      ageYears: 35,
      heightCm: sex === 'male' ? 168 : 156,
      weightKg: sex === 'male' ? 70 : 58,
      activity: 'light',
    };
    const input = {
      targets: computeTargets(profile),
      householdSize: 2,
      exclusions,
      budgetCentavos: budget * 100 * 2,
      catalog,
      prices,
      startDate: '2026-12-23',
      seed: 12345,
    };

    const started = performance.now();
    const plan = planWeek(input);
    durations.push(performance.now() - started);

    // Exclusions are never violated.
    for (const meal of plan.meals)
      expect(allowedUnder(recipes.get(meal.recipeId)!.tags, exclusions)).toBe(true);

    // At most 2 days per recipe, unless the plan says variety was limited.
    if (!plan.lowVariety) {
      const days = new Map<string, Set<number>>();
      for (const meal of plan.meals)
        days.set(meal.recipeId, (days.get(meal.recipeId) ?? new Set()).add(meal.day));
      for (const set of days.values()) expect(set.size).toBeLessThanOrEqual(MAX_DAYS_PER_RECIPE);
    }

    // Cost at or below budget unless below the cheapest plan; cost equals the grocery total.
    if (plan.budgetStatus === 'within-budget')
      expect(plan.costCentavos).toBeLessThanOrEqual(input.budgetCentavos);
    else expect(plan.cheapestCostCentavos).toBeGreaterThan(input.budgetCentavos);
    expect(buildGroceryList(plan, catalog, prices).totalCentavos).toBe(plan.costCentavos);

    // Shortfalls are honest: unmet aims come with numbers, met aims with none.
    if (plan.aims.met) expect(plan.estimatedBudgetCentavos).toBeUndefined();
    if (plan.estimatedBudgetCentavos !== undefined) {
      expect(plan.estimatedBudgetCentavos).toBeGreaterThan(input.budgetCentavos);
    }

    // Every meal explains itself.
    for (const meal of plan.meals) expect(meal.reasons.length).toBeGreaterThan(0);

    // Identical output for an identical seed (checked on a subset to keep the suite fast).
    if (budget === BUDGETS_PHP[1]) expect(planWeek(input)).toEqual(plan);
  });

  it('plans a typical week in well under 100 ms (median, budget search included)', () => {
    const sorted = [...durations].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    console.info(
      `planWeek over ${sorted.length} grid cases: median ${median.toFixed(1)} ms, max ${sorted.at(-1)!.toFixed(1)} ms`,
    );
    expect(sorted.length).toBe(cases.length);
    expect(median).toBeLessThan(100);
  });
});
