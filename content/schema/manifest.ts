import { z } from 'zod';

/** ISO 8601 calendar date, for example 2026-12-21. */
export const isoDate = z.iso.date();

export const contentSource = z.object({
  /** Human-readable name of the source, for example "USDA FoodData Central". */
  name: z.string().min(2),
  url: z.url({ protocol: /^https$/ }).optional(),
  /** When the data was taken from the source. */
  retrieved: isoDate,
});

/**
 * Manifest describing one community content collection (one per country).
 * Recipes, ingredients, prices and exercises are added by later changes.
 */
export const collectionManifest = z.strictObject({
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
});

export type CollectionManifest = z.infer<typeof collectionManifest>;
