/**
 * Effective prices (food-prices spec): the user's own price for a unit wins
 * over the reference price; clearing it brings the reference price back.
 */
import type { PriceOverrideInput, PriceTable, ReferencePriceInput } from './types.ts';

export function effectivePrices(
  reference: readonly ReferencePriceInput[],
  overrides: readonly PriceOverrideInput[],
): PriceTable {
  const table: PriceTable = {};
  for (const price of reference) {
    table[price.unit] = { centavos: price.centavos, observed: price.observed, userSet: false };
  }
  for (const override of overrides) {
    table[override.unit] = { centavos: override.centavos, userSet: true };
  }
  return table;
}

/** Whole pesos or pesos with centavos, as stored in content files, to integer centavos. */
export function pesosToCentavos(php: number): number {
  return Math.round(php * 100);
}
