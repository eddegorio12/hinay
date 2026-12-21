import { z } from 'zod';
import { contentId, isoDate, note } from './common.ts';

/** Whole centavos: a peso amount with at most two decimal places. */
const pesos = z
  .number()
  .positive()
  .refine((php) => Math.abs(Math.round(php * 100) - php * 100) < 1e-6, {
    message: 'Use at most two decimal places',
  });

/** Reference price of one purchasable unit, in PHP. */
export const referencePrice = z.strictObject({
  /** Id of a purchasable unit in ingredients.json. */
  unit: contentId,
  php: pesos,
  /** Date the price was observed (for weekly averages, the week's last day). */
  observed: isoDate,
  /** Id of a source in manifest.json. */
  source: contentId,
  /** How the figure was derived, for example a per-kilogram price converted to a bundle. */
  note,
});

export const pricesFile = z
  .strictObject({
    prices: z.array(referencePrice),
  })
  .refine((f) => new Set(f.prices.map((p) => p.unit)).size === f.prices.length, {
    message: 'Each purchasable unit can have only one reference price',
    path: ['prices'],
  });

export type ReferencePrice = z.infer<typeof referencePrice>;
export type PricesFile = z.infer<typeof pricesFile>;
