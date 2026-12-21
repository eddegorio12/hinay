import { describe, expect, it } from 'vitest';
import { cheapestUnits, createCostModel } from './basket.ts';
import { effectivePrices, pesosToCentavos } from './prices.ts';
import type { Catalog, CatalogUnit } from './types.ts';

const eggUnits: CatalogUnit[] = [
  { id: 'egg-piece', grams: 50, pieces: 1 },
  { id: 'egg-tray-30', grams: 1500, pieces: 30 },
];
const reference = [
  { unit: 'egg-piece', centavos: 800, observed: '2026-12-20' },
  { unit: 'egg-tray-30', centavos: 24000, observed: '2026-12-13' },
];

describe('effectivePrices (food-prices spec)', () => {
  it('uses reference prices with their observed dates', () => {
    expect(effectivePrices(reference, [])['egg-tray-30']).toEqual({
      centavos: 24000,
      observed: '2026-12-13',
      userSet: false,
    });
  });

  it('Override applies: the user price wins and is marked', () => {
    const table = effectivePrices(reference, [{ unit: 'egg-tray-30', centavos: 22500 }]);
    expect(table['egg-tray-30']).toEqual({ centavos: 22500, userSet: true });
    expect(table['egg-piece']!.userSet).toBe(false);
  });

  it('Clearing an override: without it the reference price applies again', () => {
    const withOverride = effectivePrices(reference, [{ unit: 'egg-tray-30', centavos: 22500 }]);
    const cleared = effectivePrices(reference, []);
    expect(withOverride['egg-tray-30']!.centavos).toBe(22500);
    expect(cleared['egg-tray-30']!.centavos).toBe(24000);
  });

  it('converts pesos to integer centavos without float drift', () => {
    expect(pesosToCentavos(12.5)).toBe(1250);
    expect(pesosToCentavos(0.1 + 0.2)).toBe(30);
  });
});

describe('cheapestUnits (grocery-list spec)', () => {
  it('Rounding up: 9 eggs are bought by the piece when that is cheaper than a tray', () => {
    const result = cheapestUnits(450, eggUnits, effectivePrices(reference, []));
    expect(result.buy).toEqual([{ unitId: 'egg-piece', count: 9 }]);
    expect(result.centavos).toBe(7200);
  });

  it('Rounding up: a tray is bought when it costs less than 9 pieces', () => {
    const cheapTray = effectivePrices(reference, [{ unit: 'egg-tray-30', centavos: 6500 }]);
    const result = cheapestUnits(450, eggUnits, cheapTray);
    expect(result.buy).toEqual([{ unitId: 'egg-tray-30', count: 1 }]);
    expect(result.userPriced).toBe(true);
  });

  it('mixes units when that is cheapest', () => {
    // 32 eggs: one tray (240) + 2 pieces (16) beats 2 trays (480) and 32 pieces (256).
    const result = cheapestUnits(1600, eggUnits, effectivePrices(reference, []));
    expect(result.buy).toEqual([
      { unitId: 'egg-piece', count: 2 },
      { unitId: 'egg-tray-30', count: 1 },
    ]);
    expect(result.centavos).toBe(25600);
  });

  it('Part of a unit left over: 300 g of cabbage buys one 1 kg head', () => {
    const units = [{ id: 'cabbage-head', grams: 1000 }];
    const result = cheapestUnits(
      300,
      units,
      effectivePrices([{ unit: 'cabbage-head', centavos: 6000, observed: '2026-12-20' }], []),
    );
    expect(result).toEqual({
      buy: [{ unitId: 'cabbage-head', count: 1 }],
      centavos: 6000,
      boughtGrams: 1000,
      userPriced: false,
    });
  });

  it('does not round an exact need up to an extra unit', () => {
    const units = [{ id: 'rice-kg', grams: 1000 }];
    const prices = effectivePrices([{ unit: 'rice-kg', centavos: 5000, observed: '2026-12-20' }], []);
    expect(cheapestUnits(2000, units, prices).buy).toEqual([{ unitId: 'rice-kg', count: 2 }]);
  });

  it('prefers less leftover when costs tie', () => {
    const units = [
      { id: 'big', grams: 1000 },
      { id: 'small', grams: 500 },
    ];
    const prices = effectivePrices(
      [
        { unit: 'big', centavos: 100, observed: '2026-12-20' },
        { unit: 'small', centavos: 100, observed: '2026-12-20' },
      ],
      [],
    );
    expect(cheapestUnits(400, units, prices).buy).toEqual([{ unitId: 'small', count: 1 }]);
  });

  it('buys nothing for no need, and fails loudly when no unit has a price', () => {
    expect(cheapestUnits(0, eggUnits, {}).buy).toEqual([]);
    expect(() => cheapestUnits(100, eggUnits, {})).toThrow(/No priced unit/);
  });
});

describe('createCostModel', () => {
  const catalog = {
    contentVersion: 'test',
    ingredients: {
      egg: {
        id: 'egg',
        category: 'eggs-dairy',
        tags: [],
        per100g: { kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5 },
        units: eggUnits,
      },
    },
    recipes: [],
    rice: { ingredient: 'rice', dryGramsPerCup: 60 },
  } satisfies Catalog;

  it('returns the same purchase for the same need and caches it', () => {
    const cost = createCostModel(catalog, effectivePrices(reference, []));
    const a = cost('egg', 449.5);
    expect(a).toBe(cost('egg', 450));
    expect(a.centavos).toBe(7200);
  });

  it('rejects unknown ingredients', () => {
    expect(() => createCostModel(catalog, {})('duck', 100)).toThrow(/Unknown ingredient/);
  });
});
