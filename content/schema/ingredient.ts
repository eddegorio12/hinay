import { z } from 'zod';
import { SHOPPING_CATEGORIES } from '../../src/engine/categories.ts';
import { DIET_TAGS } from '../../src/engine/exclusions.ts';
import { contentId, isoDate, localizedText, note } from './common.ts';

export { DIET_TAGS, type DietTag } from '../../src/engine/exclusions.ts';
export { SHOPPING_CATEGORIES, type ShoppingCategory } from '../../src/engine/categories.ts';

/** Something a shopper can actually buy: a tray of eggs, a bundle of kangkong, a kilogram of rice. */
export const purchaseUnit = z.strictObject({
  /** Unique across the whole collection; prices refer to it. */
  id: contentId,
  name: localizedText,
  /** Edible grams the unit provides (estimated for produce sold by the bundle or head). */
  grams: z.number().positive(),
  /** Number of pieces in the unit, for count-based items such as eggs. */
  pieces: z.int().positive().optional(),
  note,
});

export const nutritionSource = z.strictObject({
  name: z.string().trim().min(2),
  /** FoodData Central id of the entry used, when the source is FoodData Central. */
  fdcId: z.int().positive().optional(),
  url: z.url({ protocol: /^https$/ }).optional(),
  retrieved: isoDate,
});

/** Energy and macronutrients per 100 g of raw edible portion. */
export const per100g = z
  .strictObject({
    kcal: z.number().min(0).max(900),
    protein: z.number().min(0).max(100),
    carbs: z.number().min(0).max(100),
    fat: z.number().min(0).max(100),
  })
  .refine((n) => n.protein + n.carbs + n.fat <= 100, {
    message: 'protein + carbs + fat cannot exceed 100 g per 100 g',
  });

export const ingredient = z
  .strictObject({
    id: contentId,
    name: localizedText,
    per100g,
    category: z.enum(SHOPPING_CATEGORIES),
    tags: z.array(z.enum(DIET_TAGS)),
    units: z.array(purchaseUnit).min(1, 'At least one purchasable unit is required'),
    nutritionSource,
    note,
  })
  .refine((i) => new Set(i.units.map((u) => u.id)).size === i.units.length, {
    message: 'Purchasable unit ids must be unique',
    path: ['units'],
  })
  .refine((i) => new Set(i.tags).size === i.tags.length, {
    message: 'Diet tags must not repeat',
    path: ['tags'],
  });

export const ingredientsFile = z.strictObject({
  ingredients: z.array(ingredient),
});

export type PurchaseUnit = z.infer<typeof purchaseUnit>;
export type Ingredient = z.infer<typeof ingredient>;
export type IngredientsFile = z.infer<typeof ingredientsFile>;
