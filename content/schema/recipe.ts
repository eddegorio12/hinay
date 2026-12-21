import { z } from 'zod';
import { contentId, localizedText, note } from './common.ts';

/** "main" recipes (ulam) fill lunch and dinner; rice is added by the planner, not listed in recipes. */
export const MEAL_SLOTS = ['breakfast', 'main'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const recipeIngredient = z.strictObject({
  /** Id of an entry in ingredients.json. */
  ingredient: contentId,
  /** Raw edible grams for the whole recipe (all servings). */
  grams: z.number().positive(),
});

const steps = z.array(z.string().trim().min(1)).min(1, 'At least one step is required');

export const recipe = z
  .strictObject({
    id: contentId,
    name: localizedText,
    slot: z.enum(MEAL_SLOTS),
    servings: z.int().min(1).max(12),
    ingredients: z.array(recipeIngredient).min(1, 'At least one ingredient is required'),
    steps: z.strictObject({ en: steps, fil: steps }),
    /** Where the recipe comes from, or who contributed it. */
    credit: z.string().trim().min(2),
    note,
  })
  .refine((r) => r.steps.en.length === r.steps.fil.length, {
    message: 'English and Filipino must have the same number of steps',
    path: ['steps'],
  })
  .refine((r) => new Set(r.ingredients.map((i) => i.ingredient)).size === r.ingredients.length, {
    message: 'List each ingredient once',
    path: ['ingredients'],
  });

export const recipesFile = z.strictObject({
  recipes: z.array(recipe),
});

export type RecipeIngredient = z.infer<typeof recipeIngredient>;
export type Recipe = z.infer<typeof recipe>;
export type RecipesFile = z.infer<typeof recipesFile>;
