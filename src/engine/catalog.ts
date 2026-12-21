/**
 * Builds the engine's catalog from content entries: derives each recipe's
 * diet tags and per-serving nutrition from its ingredients, so they can never
 * disagree with the ingredient data.
 */
import { DIET_TAGS, type DietTag } from './exclusions.ts';
import type { Catalog, CatalogIngredient, CatalogRecipe, Nutrition } from './types.ts';

export interface CatalogInput {
  contentVersion: string;
  ingredients: readonly CatalogIngredient[];
  recipes: readonly Omit<CatalogRecipe, 'tags' | 'perServing'>[];
  rice: Catalog['rice'];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function nutritionFor(per100g: Nutrition, grams: number): Nutrition {
  const f = grams / 100;
  return {
    kcal: per100g.kcal * f,
    protein: per100g.protein * f,
    carbs: per100g.carbs * f,
    fat: per100g.fat * f,
  };
}

export function buildCatalog(input: CatalogInput): Catalog {
  const ingredients: Record<string, CatalogIngredient> = {};
  for (const ingredient of input.ingredients) ingredients[ingredient.id] = ingredient;
  if (!ingredients[input.rice.ingredient]) {
    throw new Error(`Rice ingredient "${input.rice.ingredient}" is not in the catalog`);
  }

  const recipes = input.recipes.map((recipe): CatalogRecipe => {
    const tags = new Set<DietTag>();
    const total: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    for (const { ingredient: id, grams } of recipe.ingredients) {
      const ingredient = ingredients[id];
      if (!ingredient) throw new Error(`Recipe "${recipe.id}" uses unknown ingredient "${id}"`);
      for (const tag of ingredient.tags) tags.add(tag);
      const n = nutritionFor(ingredient.per100g, grams);
      total.kcal += n.kcal;
      total.protein += n.protein;
      total.carbs += n.carbs;
      total.fat += n.fat;
    }
    return {
      ...recipe,
      tags: DIET_TAGS.filter((t) => tags.has(t)),
      perServing: {
        kcal: Math.round(total.kcal / recipe.servings),
        protein: round1(total.protein / recipe.servings),
        carbs: round1(total.carbs / recipe.servings),
        fat: round1(total.fat / recipe.servings),
      },
    };
  });

  return {
    contentVersion: input.contentVersion,
    ingredients,
    recipes: [...recipes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    rice: input.rice,
  };
}
