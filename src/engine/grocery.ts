/**
 * Grocery list (grocery-list spec): the week's ingredients combined, rounded
 * up to purchasable units, priced and grouped by shopping category.
 *
 * The same aggregation prices plans during planning, so a plan's estimated
 * cost and its grocery list total always agree at the same prices.
 */
import { cheapestUnits } from './basket.ts';
import { SHOPPING_CATEGORIES } from './categories.ts';
import type { Catalog, CatalogRecipe, GroceryLine, GroceryList, PlannedMeal, PriceTable } from './types.ts';

/** What aggregation needs from a meal. */
export type MealQuantities = Pick<
  PlannedMeal,
  'recipeId' | 'leftovers' | 'cookDouble' | 'portion' | 'riceCups'
>;

/** Raw grams of each ingredient one cooking of a recipe needs for the household, at `portion` servings per person. */
export function mealIngredientGrams(
  recipe: CatalogRecipe,
  householdSize: number,
  cookDouble: boolean,
  portion = 1,
): { ingredient: string; grams: number }[] {
  const factor = (householdSize * portion * (cookDouble ? 2 : 1)) / recipe.servings;
  return recipe.ingredients.map((i) => ({ ingredient: i.ingredient, grams: i.grams * factor }));
}

export function recipeIndex(catalog: Catalog): Map<string, CatalogRecipe> {
  return new Map(catalog.recipes.map((r) => [r.id, r]));
}

/**
 * Total raw grams per ingredient for a set of meals. Leftover meals add no
 * recipe ingredients (the dinner before was cooked double), but every meal's
 * rice is cooked fresh.
 */
export function aggregateNeeds(
  meals: readonly MealQuantities[],
  catalog: Catalog,
  householdSize: number,
): Map<string, number> {
  const recipes = recipeIndex(catalog);
  const needs = new Map<string, number>();
  const add = (id: string, grams: number) => {
    if (grams > 0) needs.set(id, (needs.get(id) ?? 0) + grams);
  };
  for (const meal of meals) {
    if (!meal.leftovers) {
      const recipe = recipes.get(meal.recipeId);
      if (!recipe) throw new Error(`Unknown recipe: ${meal.recipeId}`);
      for (const { ingredient, grams } of mealIngredientGrams(
        recipe,
        householdSize,
        meal.cookDouble,
        meal.portion,
      )) {
        add(ingredient, grams);
      }
    }
    add(catalog.rice.ingredient, meal.riceCups * catalog.rice.dryGramsPerCup * householdSize);
  }
  return needs;
}

export function buildGroceryList(
  plan: { meals: readonly MealQuantities[]; householdSize: number },
  catalog: Catalog,
  prices: PriceTable,
): GroceryList {
  const needs = aggregateNeeds(plan.meals, catalog, plan.householdSize);
  const lines: GroceryLine[] = [];
  let oldest: string | undefined;

  for (const [ingredientId, needGrams] of needs) {
    const ingredient = catalog.ingredients[ingredientId];
    if (!ingredient) throw new Error(`Unknown ingredient: ${ingredientId}`);
    const purchase = cheapestUnits(Math.ceil(needGrams - 1e-6), ingredient.units, prices);
    for (const { unitId } of purchase.buy) {
      const price = prices[unitId]!;
      if (!price.userSet && price.observed && (!oldest || price.observed < oldest)) oldest = price.observed;
    }
    lines.push({
      ingredientId,
      category: ingredient.category,
      needGrams: Math.round(needGrams),
      buy: purchase.buy,
      boughtGrams: Math.round(purchase.boughtGrams),
      leftoverGrams: Math.max(0, Math.round(purchase.boughtGrams - needGrams)),
      centavos: purchase.centavos,
      userPriced: purchase.userPriced,
    });
  }

  lines.sort(
    (a, b) =>
      SHOPPING_CATEGORIES.indexOf(a.category) - SHOPPING_CATEGORIES.indexOf(b.category) ||
      (a.ingredientId < b.ingredientId ? -1 : a.ingredientId > b.ingredientId ? 1 : 0),
  );

  return {
    lines,
    totalCentavos: lines.reduce((sum, line) => sum + line.centavos, 0),
    oldestReferenceDate: oldest,
    userPricedLines: lines.filter((l) => l.userPriced).length,
  };
}
