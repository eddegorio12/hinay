import { z } from 'zod';
import { contentId, isoDate } from './common.ts';

export { isoDate } from './common.ts';

export const contentSource = z.strictObject({
  /** Stable id that prices and notes refer to, for example "da-weekly-ncr". */
  id: contentId,
  /** Human-readable name of the source, for example "USDA FoodData Central". */
  name: z.string().min(2),
  url: z.url({ protocol: /^https$/ }).optional(),
  /** When the data was taken from the source. */
  retrieved: isoDate,
});

/**
 * Manifest describing one community content collection (one per country).
 * Ingredients, recipes and prices live next to it in ingredients.json,
 * recipes.json and prices.json.
 */
export const collectionManifest = z
  .strictObject({
    /** Collection id, matching its folder name: lowercase ISO 3166-1 alpha-2 code. */
    id: z.string().regex(/^[a-z]{2}$/, 'Use a lowercase two-letter country code'),
    /** ISO 3166-1 alpha-2 country code. */
    country: z.string().regex(/^[A-Z]{2}$/, 'Use an uppercase two-letter country code'),
    /** BCP 47 language tags the collection provides names and instructions in. */
    locales: z.array(z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)).min(1),
    /** ISO 4217 currency code used for prices. */
    currency: z.string().regex(/^[A-Z]{3}$/),
    license: z.literal('CC-BY-SA-4.0'),
    sources: z.array(contentSource).min(1),
    lastUpdated: isoDate,
    /**
     * Rice served with every meal: the dry-rice ingredient and how many dry grams
     * make one cup of cooked rice. Required once the collection has recipes.
     */
    rice: z
      .strictObject({
        ingredient: contentId,
        dryGramsPerCup: z.number().positive(),
      })
      .optional(),
  })
  .refine((m) => new Set(m.sources.map((s) => s.id)).size === m.sources.length, {
    message: 'Source ids must be unique',
    path: ['sources'],
  });

export type ContentSource = z.infer<typeof contentSource>;
export type CollectionManifest = z.infer<typeof collectionManifest>;
