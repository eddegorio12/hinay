/**
 * Turning grams into things a shopper can buy (grocery-list spec): the
 * cheapest combination of purchasable units that covers the need.
 */
import type { Catalog, CatalogUnit, PriceTable } from './types.ts';

export interface UnitPurchase {
  buy: { unitId: string; count: number }[];
  centavos: number;
  boughtGrams: number;
  /** At least one unit bought is priced by the user. */
  userPriced: boolean;
}

const EMPTY: UnitPurchase = { buy: [], centavos: 0, boughtGrams: 0, userPriced: false };
/** Tolerance so 1,000 g needed from a 1,000 g unit never rounds up to two units. */
const EPSILON_G = 1e-6;

/**
 * Cheapest combination of units covering `needGrams`. Ties go to the least
 * leftover, then the fewest units. Units without a price are not considered.
 */
export function cheapestUnits(
  needGrams: number,
  units: readonly CatalogUnit[],
  prices: PriceTable,
): UnitPurchase {
  if (needGrams <= EPSILON_G) return EMPTY;
  const priced = units.filter((u) => prices[u.id] !== undefined);
  if (priced.length === 0) {
    throw new Error(`No priced unit among ${units.map((u) => u.id).join(', ') || '(none)'}`);
  }

  let best: { counts: number[]; centavos: number; grams: number; pieces: number } | undefined;
  const counts = new Array<number>(priced.length).fill(0);

  const consider = (centavos: number, grams: number) => {
    const pieces = counts.reduce((sum, n) => sum + n, 0);
    const better =
      !best ||
      centavos < best.centavos ||
      (centavos === best.centavos &&
        (grams < best.grams - EPSILON_G ||
          (Math.abs(grams - best.grams) <= EPSILON_G && pieces < best.pieces)));
    if (better) best = { counts: [...counts], centavos, grams, pieces };
  };

  const search = (index: number, remaining: number, centavos: number, grams: number) => {
    const unit = priced[index]!;
    const price = prices[unit.id]!.centavos;
    const needed = Math.max(0, Math.ceil((remaining - EPSILON_G) / unit.grams));
    if (index === priced.length - 1) {
      counts[index] = needed;
      consider(centavos + needed * price, grams + needed * unit.grams);
      counts[index] = 0;
      return;
    }
    for (let n = 0; n <= needed; n++) {
      counts[index] = n;
      search(index + 1, remaining - n * unit.grams, centavos + n * price, grams + n * unit.grams);
    }
    counts[index] = 0;
  };
  search(0, needGrams, 0, 0);

  const chosen = best!;
  const buy = priced.flatMap((unit, i) =>
    chosen.counts[i]! > 0 ? [{ unitId: unit.id, count: chosen.counts[i]! }] : [],
  );
  return {
    buy,
    centavos: chosen.centavos,
    boughtGrams: chosen.grams,
    userPriced: buy.some((b) => prices[b.unitId]!.userSet),
  };
}

/**
 * Memoized cost of buying `grams` of an ingredient, for scoring many candidate
 * plans quickly. Grams are rounded up to whole grams for the cache key.
 */
export function createCostModel(catalog: Catalog, prices: PriceTable) {
  const cache = new Map<string, UnitPurchase>();
  return function purchase(ingredientId: string, grams: number): UnitPurchase {
    const whole = Math.ceil(grams - EPSILON_G);
    const key = `${ingredientId}:${whole}`;
    let result = cache.get(key);
    if (!result) {
      const ingredient = catalog.ingredients[ingredientId];
      if (!ingredient) throw new Error(`Unknown ingredient: ${ingredientId}`);
      result = cheapestUnits(whole, ingredient.units, prices);
      cache.set(key, result);
    }
    return result;
  };
}

export type CostModel = ReturnType<typeof createCostModel>;
