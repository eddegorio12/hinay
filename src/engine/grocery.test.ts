import { describe, expect, it } from 'vitest';
import { buildGroceryList } from './grocery.ts';
import { effectivePrices } from './prices.ts';
import { fixtureCatalog, fixtureReferencePrices } from './test-fixtures.ts';
import type { MealQuantities } from './grocery.ts';

const catalog = fixtureCatalog();
const prices = effectivePrices(fixtureReferencePrices, []);
const meal = (recipeId: string, extra: Partial<MealQuantities> = {}): MealQuantities => ({
  recipeId,
  leftovers: false,
  cookDouble: false,
  portion: 1,
  riceCups: 0,
  ...extra,
});

describe('buildGroceryList (grocery-list spec)', () => {
  it('Shared ingredient: three recipes using onions make one onion line', () => {
    const list = buildGroceryList(
      { meals: [meal('m-tinola'), meal('m-sinigang-baboy'), meal('m-beef-nilaga')], householdSize: 4 },
      catalog,
      prices,
    );
    const onions = list.lines.filter((l) => l.ingredientId === 'onion');
    expect(onions).toHaveLength(1);
    expect(onions[0]!.needGrams).toBe(150);
  });

  it('Part of a unit left over: notes the leftover grams', () => {
    // m-chicken-cabbage: 500 g cabbage for 4; household 2 needs 250 g of a 1 kg head.
    const list = buildGroceryList({ meals: [meal('m-chicken-cabbage')], householdSize: 2 }, catalog, prices);
    const cabbage = list.lines.find((l) => l.ingredientId === 'cabbage')!;
    expect(cabbage).toMatchObject({ needGrams: 250, boughtGrams: 1000, leftoverGrams: 750 });
    expect(cabbage.buy).toEqual([{ unitId: 'cabbage-head', count: 1 }]);
  });

  it('counts leftovers once and rice for every meal', () => {
    const list = buildGroceryList(
      {
        meals: [
          meal('m-tofu-adobo', { cookDouble: true, riceCups: 1 }),
          meal('m-tofu-adobo', { leftovers: true, riceCups: 1 }),
        ],
        householdSize: 2,
      },
      catalog,
      prices,
    );
    expect(list.lines.find((l) => l.ingredientId === 'tofu')!.needGrams).toBe(600); // 600 g x 2/4 x 2
    expect(list.lines.find((l) => l.ingredientId === 'rice')!.needGrams).toBe(240); // 2 meals x 1 cup x 60 g x 2
  });

  it('Viewing the total: sums lines, reports the oldest reference date and user-priced lines', () => {
    const meals = [meal('m-chicken-adobo'), meal('b-egg-tomato', { riceCups: 1 })];
    const reference = buildGroceryList({ meals, householdSize: 2 }, catalog, prices);
    expect(reference.totalCentavos).toBe(reference.lines.reduce((s, l) => s + l.centavos, 0));
    expect(reference.oldestReferenceDate).toBe('2026-12-06');
    expect(reference.userPricedLines).toBe(0);

    const withUserPrice = buildGroceryList(
      { meals, householdSize: 2 },
      catalog,
      effectivePrices(fixtureReferencePrices, [{ unit: 'chicken-half-kg', centavos: 9000 }]),
    );
    expect(withUserPrice.userPricedLines).toBe(1);
    expect(withUserPrice.lines.find((l) => l.ingredientId === 'chicken')!.userPriced).toBe(true);
    expect(withUserPrice.totalCentavos).toBeLessThan(reference.totalCentavos);
  });

  it('groups lines by shopping category in shopping order', () => {
    const list = buildGroceryList(
      { meals: [meal('m-chicken-adobo', { riceCups: 1 }), meal('b-egg-tomato')], householdSize: 1 },
      catalog,
      prices,
    );
    const order = ['produce', 'meat-seafood', 'eggs-dairy', 'rice-grains', 'pantry', 'condiments'];
    const indexes = list.lines.map((l) => order.indexOf(l.category));
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
  });
});
