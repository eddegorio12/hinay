/**
 * Weekly meal planning (meal-planning spec; design.md, decision 4).
 *
 * 1. Greedy pass: for each day and slot, score every eligible recipe and
 *    portion on fit to what the day still needs (protein, energy) and on the
 *    marginal grocery cost (unit-rounded, so reusing what is already bought is
 *    cheap), plus a seeded jitter so a new seed gives a different plan. Dinners
 *    may be cooked double so the next lunch is leftovers.
 * 2. Rice: per day, choose each meal's rice portion so daily energy lands
 *    closest to the target.
 * 3. Repair: while the week costs more than the budget, make the change (a
 *    cheaper recipe, or a smaller portion) that saves the most money for the
 *    least protein lost.
 * 4. If the budget still is not met, fall back to the cheapest plan the
 *    collection allows. If the aims are not met, estimate the budget that would.
 */
import { createCostModel, type CostModel } from './basket.ts';
import { nutritionFor } from './catalog.ts';
import { addDays } from './dates.ts';
import { allowedUnder } from './exclusions.ts';
import { aggregateNeeds, mealIngredientGrams } from './grocery.ts';
import { createRandom, type Random } from './random.ts';
import type { Reason } from './reasons.ts';
import type {
  CatalogRecipe,
  MealSlot,
  Nutrition,
  Plan,
  PlanAims,
  PlanDay,
  PlanInput,
  PlannedMeal,
  RecipeSlot,
} from './types.ts';
import { ENGINE_VERSION } from './version.ts';

export const PLAN_DAYS = 7;
export const MEAL_SLOTS: readonly MealSlot[] = ['breakfast', 'lunch', 'dinner'];
export const MAX_DAYS_PER_RECIPE = 2;
/** Daily energy must be within this fraction of the target, protein at least (1 - this). */
export const AIM_TOLERANCE = 0.1;
/** Rice portions offered per meal, in cups of cooked rice per person. */
export const RICE_CHOICES: Record<MealSlot, readonly number[]> = {
  breakfast: [0, 0.5, 1, 1.5],
  lunch: [0, 0.5, 1, 1.5, 2, 2.5],
  dinner: [0, 0.5, 1, 1.5, 2, 2.5],
};
/** Smallest and largest base portion (servings per person), and the step between portions. */
const PORTION_MIN = 1;
const PORTION_MAX = 2;
const PORTION_STEP = 0.5;

/** Rice assumed while scoring recipes, before portions are fitted. */
const TYPICAL_RICE: Record<MealSlot, number> = { breakfast: 0.5, lunch: 1, dinner: 1 };
const BUDGET_STEP_CENTAVOS = 5000; // Estimated budgets are rounded up to PHP 50.
const MAX_REPAIR_STEPS = 150;

interface Weights {
  protein: number;
  energy: number;
  cost: number;
  leftovers: number;
  repeat: number;
  /** Penalty for the same recipe in the same day and slot as the plan being regenerated. */
  avoid: number;
  jitter: number;
}

const BALANCED: Weights = {
  protein: 1.2,
  energy: 0.6,
  cost: 1,
  leftovers: 0.1,
  repeat: 0.3,
  avoid: 0.6,
  jitter: 0.15,
};
const CHEAPEST: Weights = {
  protein: 0,
  energy: 0,
  cost: 1,
  leftovers: 0,
  repeat: 0,
  avoid: 0.05,
  jitter: 0.01,
};

interface Draft {
  day: number;
  slot: MealSlot;
  recipe: CatalogRecipe;
  leftovers: boolean;
  cookDouble: boolean;
  portion: number;
  riceCups: number;
  reasons: Reason[];
}

interface Context {
  input: PlanInput;
  budget: number;
  pools: Record<RecipeSlot, CatalogRecipe[]>;
  cost: CostModel;
  ricePerCup: Nutrition;
  basePortion: number;
  portions: number[];
  /** "day:slot:recipeId" keys from the plan being regenerated. */
  avoid: Set<string>;
}

const avoidKey = (day: number, slot: MealSlot, recipeId: string) => `${day}:${slot}:${recipeId}`;

export class PlanError extends Error {
  override readonly name = 'PlanError';
  constructor(
    readonly code: 'no-recipes' | 'invalid-input',
    message: string,
  ) {
    super(message);
  }
}

const kindOf = (slot: MealSlot): RecipeSlot => (slot === 'breakfast' ? 'breakfast' : 'main');
const round1 = (n: number) => Math.round(n * 10) / 10;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Base servings per person: larger for higher energy targets, so a day of
 * typical recipes plus typical rice lands near the target.
 */
function basePortionFor(targetKcal: number, recipes: CatalogRecipe[], riceKcalPerCup: number): number {
  const typicalRice = (TYPICAL_RICE.breakfast + TYPICAL_RICE.lunch + TYPICAL_RICE.dinner) * riceKcalPerCup;
  const typicalServing = Math.max(median(recipes.map((r) => r.perServing.kcal)), 50);
  const raw = (targetKcal - typicalRice) / (3 * typicalServing);
  const stepped = Math.round(raw / PORTION_STEP) * PORTION_STEP;
  return Math.min(PORTION_MAX, Math.max(PORTION_MIN, stepped));
}

function createContext(input: PlanInput, budget: number): Context {
  const eligible = input.catalog.recipes.filter((r) => allowedUnder(r.tags, input.exclusions));
  const pools = {
    breakfast: eligible.filter((r) => r.slot === 'breakfast'),
    main: eligible.filter((r) => r.slot === 'main'),
  };
  for (const kind of ['breakfast', 'main'] as const) {
    if (pools[kind].length === 0) {
      throw new PlanError(
        'no-recipes',
        `No ${kind} recipes are allowed under ${input.exclusions.join(', ')}`,
      );
    }
  }
  const rice = input.catalog.ingredients[input.catalog.rice.ingredient]!;
  const ricePerCup = nutritionFor(rice.per100g, input.catalog.rice.dryGramsPerCup);
  const basePortion = basePortionFor(input.targets.kcal, eligible, ricePerCup.kcal);
  return {
    input,
    budget,
    pools,
    cost: createCostModel(input.catalog, input.prices),
    ricePerCup,
    basePortion,
    portions: [basePortion, basePortion + PORTION_STEP],
    avoid: new Set((input.avoid ?? []).map((m) => avoidKey(m.day, m.slot, m.recipeId))),
  };
}

function daysUsing(
  drafts: readonly Draft[],
  recipeId: string,
  ignore: ReadonlySet<Draft> = new Set(),
): Set<number> {
  const days = new Set<number>();
  for (const d of drafts) if (d.recipe.id === recipeId && !ignore.has(d)) days.add(d.day);
  return days;
}

/** Change in grocery cost from adding (or, with negative grams, removing) ingredient amounts. */
function costDelta(
  ctx: Context,
  needs: ReadonlyMap<string, number>,
  changes: ReadonlyMap<string, number>,
): { delta: number; shared?: string } {
  let delta = 0;
  let shared: string | undefined;
  for (const [id, change] of changes) {
    const before = needs.get(id) ?? 0;
    const after = Math.max(0, before + change);
    const c0 = before > 0 ? ctx.cost(id, before).centavos : 0;
    const c1 = after > 0 ? ctx.cost(id, after).centavos : 0;
    delta += c1 - c0;
    if (change > 0 && before > 0 && c1 === c0 && shared === undefined) shared = id;
  }
  return { delta, shared };
}

function gramsMap(
  entries: { ingredient: string; grams: number }[],
  sign = 1,
  into = new Map<string, number>(),
): Map<string, number> {
  for (const { ingredient, grams } of entries)
    into.set(ingredient, (into.get(ingredient) ?? 0) + sign * grams);
  return into;
}

function addTo(needs: Map<string, number>, changes: ReadonlyMap<string, number>) {
  for (const [id, change] of changes) needs.set(id, Math.max(0, (needs.get(id) ?? 0) + change));
}

const draftGrams = (ctx: Context, d: Pick<Draft, 'recipe' | 'cookDouble' | 'portion'>) =>
  mealIngredientGrams(d.recipe, ctx.input.householdSize, d.cookDouble, d.portion);

// ---------------------------------------------------------------------------
// 1. Greedy pass
// ---------------------------------------------------------------------------

interface Option {
  recipe: CatalogRecipe;
  cookDouble: boolean;
  portion: number;
  score: number;
  reasons: Reason[];
}

interface DayNeed {
  kcal: number;
  protein: number;
  slotsLeft: number;
}

function scoreOption(
  ctx: Context,
  weights: Weights,
  rand: Random,
  needs: ReadonlyMap<string, number>,
  dayNeed: DayNeed,
  day: number,
  slot: MealSlot,
  choice: { recipe: CatalogRecipe; cookDouble: boolean; portion: number; repeat: boolean; relaxed: boolean },
): Option {
  const { recipe, cookDouble, portion } = choice;
  const kcal = recipe.perServing.kcal * portion;
  const protein = recipe.perServing.protein * portion;
  const rice = TYPICAL_RICE[slot];

  // What this meal's recipe should supply: an even share of what today still needs, minus typical rice.
  const idealKcal = Math.max(dayNeed.kcal / dayNeed.slotsLeft - rice * ctx.ricePerCup.kcal, 100);
  const energyScore = 1 - Math.min(Math.abs(kcal - idealKcal) / idealKcal, 1);
  const proteinNeed = Math.max(dayNeed.protein / dayNeed.slotsLeft - rice * ctx.ricePerCup.protein, 1);
  const proteinScore = Math.min(protein / proteinNeed, 1);

  const { delta, shared } = costDelta(ctx, needs, gramsMap(draftGrams(ctx, choice)));
  const perMeal = delta / (cookDouble ? 2 : 1);
  const perMealBudget = ctx.budget / (PLAN_DAYS * MEAL_SLOTS.length);
  const costScore = perMeal / perMealBudget;

  const score =
    weights.protein * proteinScore +
    weights.energy * energyScore -
    weights.cost * costScore +
    (cookDouble ? weights.leftovers : 0) -
    (choice.repeat ? weights.repeat : 0) -
    (ctx.avoid.has(avoidKey(day, slot, recipe.id)) ? weights.avoid : 0) +
    weights.jitter * rand();

  const reasons: Reason[] = [];
  if (proteinScore >= 0.8) reasons.push({ code: 'protein-fit', params: { protein: round1(protein) } });
  if (energyScore >= 0.8) reasons.push({ code: 'energy-fit', params: { kcal: Math.round(kcal) } });
  if (costScore <= 0.6)
    reasons.push({ code: 'low-cost', params: { centavos: Math.max(0, Math.round(perMeal)) } });
  if (shared) reasons.push({ code: 'shares-ingredient', params: { ingredientId: shared } });
  if (cookDouble) reasons.push({ code: 'cooked-for-leftovers', params: {} });
  if (choice.relaxed) reasons.push({ code: 'limited-variety', params: {} });
  if (reasons.length === 0) {
    // Always give at least one specific reason: the strongest of the three fits.
    const strongest = Math.max(proteinScore, energyScore, 1 - costScore);
    if (strongest === proteinScore)
      reasons.push({ code: 'protein-fit', params: { protein: round1(protein) } });
    else if (strongest === energyScore)
      reasons.push({ code: 'energy-fit', params: { kcal: Math.round(kcal) } });
    else reasons.push({ code: 'low-cost', params: { centavos: Math.max(0, Math.round(perMeal)) } });
  }
  return { recipe, cookDouble, portion, score, reasons };
}

function greedy(ctx: Context, weights: Weights): { drafts: Draft[]; lowVariety: boolean } {
  const rand = createRandom(ctx.input.seed);
  const { targets } = ctx.input;
  const drafts: Draft[] = [];
  const needs = new Map<string, number>();
  let lowVariety = false;

  for (let day = 0; day < PLAN_DAYS; day++) {
    const dayNeed: DayNeed = { kcal: targets.kcal, protein: targets.protein, slotsLeft: MEAL_SLOTS.length };
    const eat = (draft: Draft) => {
      const rice = TYPICAL_RICE[draft.slot];
      dayNeed.kcal -= draft.recipe.perServing.kcal * draft.portion + rice * ctx.ricePerCup.kcal;
      dayNeed.protein -= draft.recipe.perServing.protein * draft.portion + rice * ctx.ricePerCup.protein;
      dayNeed.slotsLeft -= 1;
    };

    for (const slot of MEAL_SLOTS) {
      const previousDinner = drafts.find((d) => d.day === day - 1 && d.slot === 'dinner' && d.cookDouble);
      if (slot === 'lunch' && previousDinner) {
        const draft: Draft = {
          day,
          slot,
          recipe: previousDinner.recipe,
          leftovers: true,
          cookDouble: false,
          portion: previousDinner.portion,
          riceCups: 0,
          reasons: [{ code: 'leftovers', params: { fromDay: day - 1 } }],
        };
        drafts.push(draft);
        eat(draft);
        continue;
      }

      const pool = ctx.pools[kindOf(slot)];
      let options: Option[] = [];
      const consider = (recipe: CatalogRecipe, cookDouble: boolean, repeat: boolean, relaxed: boolean) => {
        for (const portion of ctx.portions) {
          options.push(
            scoreOption(ctx, weights, rand, needs, dayNeed, day, slot, {
              recipe,
              cookDouble,
              portion,
              repeat,
              relaxed,
            }),
          );
        }
      };
      for (const recipe of pool) {
        const used = daysUsing(drafts, recipe.id);
        if (used.has(day)) continue;
        if (used.size < MAX_DAYS_PER_RECIPE) consider(recipe, false, used.size > 0, false);
        if (slot === 'dinner' && day < PLAN_DAYS - 1 && used.size === 0) consider(recipe, true, false, false);
      }
      if (options.length === 0) {
        // Exclusions left too few recipes: allow repeats beyond the variety limit.
        lowVariety = true;
        const notToday = pool.filter((r) => !daysUsing(drafts, r.id).has(day));
        options = [];
        for (const recipe of notToday.length > 0 ? notToday : pool) consider(recipe, false, true, true);
      }

      let best = options[0]!;
      for (const option of options) if (option.score > best.score) best = option;
      const draft: Draft = {
        day,
        slot,
        recipe: best.recipe,
        leftovers: false,
        cookDouble: best.cookDouble,
        portion: best.portion,
        riceCups: 0,
        reasons: best.reasons,
      };
      addTo(needs, gramsMap(draftGrams(ctx, draft)));
      drafts.push(draft);
      eat(draft);
    }
  }
  return { drafts, lowVariety };
}

// ---------------------------------------------------------------------------
// 2. Rice portions
// ---------------------------------------------------------------------------

function assignRice(ctx: Context, drafts: Draft[]) {
  const target = ctx.input.targets.kcal;
  const riceKcal = ctx.ricePerCup.kcal;
  for (let day = 0; day < PLAN_DAYS; day++) {
    const meals = MEAL_SLOTS.map((slot) => drafts.find((d) => d.day === day && d.slot === slot)!);
    const base = meals.reduce((sum, m) => sum + m.recipe.perServing.kcal * m.portion, 0);
    let best: { cups: number[]; error: number; zeros: number; drift: number } | undefined;
    const choose = (index: number, cups: number[]) => {
      if (index === meals.length) {
        const kcal = base + cups.reduce((sum, c) => sum + c * riceKcal, 0);
        const error = Math.abs(kcal - target);
        const zeros = cups.filter((c) => c === 0).length;
        const drift = cups.reduce((sum, c, i) => sum + Math.abs(c - TYPICAL_RICE[meals[i]!.slot]), 0);
        const better =
          !best ||
          error < best.error - 1e-9 ||
          (Math.abs(error - best.error) <= 1e-9 &&
            (zeros < best.zeros || (zeros === best.zeros && drift < best.drift)));
        if (better) best = { cups: [...cups], error, zeros, drift };
        return;
      }
      for (const c of RICE_CHOICES[meals[index]!.slot]) choose(index + 1, [...cups, c]);
    };
    choose(0, []);
    meals.forEach((meal, i) => (meal.riceCups = best!.cups[i]!));
  }
}

function toQuantities(drafts: readonly Draft[]) {
  return drafts.map((d) => ({
    recipeId: d.recipe.id,
    leftovers: d.leftovers,
    cookDouble: d.cookDouble,
    portion: d.portion,
    riceCups: d.riceCups,
  }));
}

function weekCost(ctx: Context, drafts: readonly Draft[]): { cost: number; needs: Map<string, number> } {
  const needs = aggregateNeeds(toQuantities(drafts), ctx.input.catalog, ctx.input.householdSize);
  let cost = 0;
  for (const [id, grams] of needs) cost += ctx.cost(id, grams).centavos;
  return { cost, needs };
}

// ---------------------------------------------------------------------------
// 3. Repair
// ---------------------------------------------------------------------------

interface Move {
  index: number;
  recipe: CatalogRecipe;
  portion: number;
  ratio: number;
}

function repair(ctx: Context, drafts: Draft[], lowVariety: boolean): number {
  const { targets } = ctx.input;
  for (let step = 0; ; step++) {
    assignRice(ctx, drafts);
    const { cost, needs } = weekCost(ctx, drafts);
    if (cost <= ctx.budget || step >= MAX_REPAIR_STEPS) return cost;

    let best: Move | undefined;
    drafts.forEach((draft, index) => {
      if (draft.leftovers) return;
      const pair = draft.cookDouble
        ? drafts.find((d) => d.day === draft.day + 1 && d.slot === 'lunch')
        : undefined;
      const ignore = new Set<Draft>(pair ? [draft, pair] : [draft]);
      const oldGrams = gramsMap(draftGrams(ctx, draft), -1);
      const meals = draft.cookDouble ? 2 : 1;
      const proteinNeed = targets.protein / MEAL_SLOTS.length;
      const oldProtein = draft.recipe.perServing.protein * draft.portion;

      const tryMove = (recipe: CatalogRecipe, portion: number) => {
        const changes = gramsMap(
          draftGrams(ctx, { recipe, cookDouble: draft.cookDouble, portion }),
          1,
          new Map(oldGrams),
        );
        const saved = -costDelta(ctx, needs, changes).delta;
        if (saved <= 0) return;
        const proteinLost = Math.max(0, oldProtein - recipe.perServing.protein * portion) * meals;
        const ratio = saved / (1 + (2 * proteinLost) / proteinNeed);
        if (!best || ratio > best.ratio) best = { index, recipe, portion, ratio };
      };

      if (draft.portion > ctx.basePortion) tryMove(draft.recipe, ctx.basePortion);
      for (const recipe of ctx.pools[kindOf(draft.slot)]) {
        if (recipe.id === draft.recipe.id) continue;
        const used = daysUsing(drafts, recipe.id, ignore);
        if (used.has(draft.day) || (pair && used.has(pair.day))) continue;
        if (!lowVariety && used.size > MAX_DAYS_PER_RECIPE - meals) continue;
        tryMove(recipe, draft.portion);
      }
    });
    if (!best) return cost;

    const move: Move = best;
    const draft = drafts[move.index]!;
    const pair = draft.cookDouble
      ? drafts.find((d) => d.day === draft.day + 1 && d.slot === 'lunch')
      : undefined;
    const swapped = move.recipe.id !== draft.recipe.id;
    draft.recipe = move.recipe;
    draft.portion = move.portion;
    if (swapped) {
      draft.reasons = [
        { code: 'budget-swap', params: {} },
        ...(draft.cookDouble ? [{ code: 'cooked-for-leftovers', params: {} } as const] : []),
      ];
    }
    if (pair) {
      pair.recipe = move.recipe;
      pair.portion = move.portion;
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Assembly, aims, fallback and budget estimate
// ---------------------------------------------------------------------------

interface Built {
  drafts: Draft[];
  cost: number;
  lowVariety: boolean;
  ricePerCup: Nutrition;
}

function build(input: PlanInput, budget: number, weights: Weights): Built {
  const ctx = createContext(input, budget);
  const { drafts, lowVariety } = greedy(ctx, weights);
  const cost = repair(ctx, drafts, lowVariety);
  return { drafts, cost, lowVariety, ricePerCup: ctx.ricePerCup };
}

function mealNutrition(draft: Draft, ricePerCup: Nutrition): Nutrition {
  const n = draft.recipe.perServing;
  const p = draft.portion;
  const r = draft.riceCups;
  return {
    kcal: Math.round(n.kcal * p + r * ricePerCup.kcal),
    protein: round1(n.protein * p + r * ricePerCup.protein),
    carbs: round1(n.carbs * p + r * ricePerCup.carbs),
    fat: round1(n.fat * p + r * ricePerCup.fat),
  };
}

function evaluate(input: PlanInput, built: Built): { meals: PlannedMeal[]; days: PlanDay[]; aims: PlanAims } {
  const meals: PlannedMeal[] = built.drafts.map((d) => ({
    day: d.day,
    date: addDays(input.startDate, d.day),
    slot: d.slot,
    recipeId: d.recipe.id,
    leftovers: d.leftovers,
    cookDouble: d.cookDouble,
    portion: d.portion,
    riceCups: d.riceCups,
    perPerson: mealNutrition(d, built.ricePerCup),
    reasons: d.reasons,
  }));

  const { kcal, protein } = input.targets;
  const days: PlanDay[] = [];
  for (let day = 0; day < PLAN_DAYS; day++) {
    const total: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    for (const meal of meals.filter((m) => m.day === day)) {
      total.kcal += meal.perPerson.kcal;
      total.protein += meal.perPerson.protein;
      total.carbs += meal.perPerson.carbs;
      total.fat += meal.perPerson.fat;
    }
    const perPerson = {
      kcal: Math.round(total.kcal),
      protein: round1(total.protein),
      carbs: round1(total.carbs),
      fat: round1(total.fat),
    };
    days.push({
      day,
      date: addDays(input.startDate, day),
      perPerson,
      meetsAims:
        Math.abs(perPerson.kcal - kcal) <= kcal * AIM_TOLERANCE &&
        perPerson.protein >= protein * (1 - AIM_TOLERANCE),
    });
  }
  const avg = (pick: (d: PlanDay) => number) => days.reduce((s, d) => s + pick(d), 0) / days.length;
  return {
    meals,
    days,
    aims: {
      met: days.every((d) => d.meetsAims),
      energyPct: Math.round((avg((d) => d.perPerson.kcal) / kcal) * 100),
      proteinPct: Math.round((avg((d) => d.perPerson.protein) / protein) * 100),
    },
  };
}

interface Outcome {
  built: Built;
  status: Plan['budgetStatus'];
  cheapestCost?: number;
  evaluated: ReturnType<typeof evaluate>;
}

function planAtBudget(input: PlanInput, budget: number): Outcome {
  let built = build(input, budget, BALANCED);
  let status: Plan['budgetStatus'] = 'within-budget';
  let cheapestCost: number | undefined;
  if (built.cost > budget) {
    const cheapest = build(input, budget, CHEAPEST);
    cheapestCost = cheapest.cost;
    built = cheapest;
    if (cheapest.cost > budget) status = 'below-cheapest';
  }
  return { built, status, cheapestCost, evaluated: evaluate(input, built) };
}

/** Smallest budget (rounded up to PHP 50) at which the plan meets the aims, if one exists up to 5x the budget. */
function estimateBudget(input: PlanInput, from: number): number | undefined {
  const meets = (budget: number) => planAtBudget(input, budget).evaluated.aims.met;
  const high0 = Math.max(from * 5, BUDGET_STEP_CENTAVOS);
  if (!meets(high0)) return undefined;
  let high = high0;
  let low = from;
  for (let i = 0; i < 12 && high - low > BUDGET_STEP_CENTAVOS; i++) {
    const mid = Math.floor((low + high) / 2);
    if (meets(mid)) high = mid;
    else low = mid;
  }
  let rounded = Math.ceil(high / BUDGET_STEP_CENTAVOS) * BUDGET_STEP_CENTAVOS;
  for (let i = 0; i < 10; i++, rounded += BUDGET_STEP_CENTAVOS) if (meets(rounded)) return rounded;
  return high;
}

function validate(input: PlanInput) {
  const problems: string[] = [];
  if (!Number.isInteger(input.householdSize) || input.householdSize < 1 || input.householdSize > 10) {
    problems.push('householdSize must be an integer from 1 to 10');
  }
  if (!Number.isInteger(input.budgetCentavos) || input.budgetCentavos <= 0) {
    problems.push('budgetCentavos must be a positive integer');
  }
  if (!(input.targets.kcal > 0 && input.targets.protein > 0)) problems.push('targets must be positive');
  if (!Number.isInteger(input.seed) || input.seed < 0 || input.seed > 0xffffffff) {
    problems.push('seed must be a 32-bit unsigned integer');
  }
  try {
    addDays(input.startDate, 0);
  } catch {
    problems.push('startDate must be an ISO date');
  }
  if (problems.length > 0) throw new PlanError('invalid-input', problems.join('; '));
}

export function planWeek(input: PlanInput): Plan {
  validate(input);
  const outcome = planAtBudget(input, input.budgetCentavos);
  const { meals, days, aims } = outcome.evaluated;
  return {
    engineVersion: ENGINE_VERSION,
    contentVersion: input.catalog.contentVersion,
    startDate: input.startDate,
    seed: input.seed,
    householdSize: input.householdSize,
    budgetCentavos: input.budgetCentavos,
    meals,
    days,
    costCentavos: outcome.built.cost,
    aims,
    budgetStatus: outcome.status,
    cheapestCostCentavos: outcome.cheapestCost,
    estimatedBudgetCentavos: aims.met ? undefined : estimateBudget(input, input.budgetCentavos),
    lowVariety: outcome.built.lowVariety,
  };
}
