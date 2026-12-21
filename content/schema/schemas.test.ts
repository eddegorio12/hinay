// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ingredient, ingredientsFile } from './ingredient.ts';
import { collectionManifest } from './manifest.ts';
import { pricesFile, referencePrice } from './price.ts';
import { recipe } from './recipe.ts';

const egg = {
  id: 'egg',
  name: { en: 'Egg', fil: 'Itlog' },
  per100g: { kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5 },
  category: 'eggs-dairy',
  tags: [],
  units: [
    { id: 'egg-piece', name: { en: 'piece', fil: 'piraso' }, grams: 50, pieces: 1 },
    { id: 'egg-tray-30', name: { en: 'tray of 30', fil: 'isang tray (30)' }, grams: 1500, pieces: 30 },
  ],
  nutritionSource: { name: 'USDA FoodData Central, SR Legacy', retrieved: '2026-12-21' },
};

const tortang = {
  id: 'tortang-talong',
  name: { en: 'Eggplant omelette', fil: 'Tortang talong' },
  slot: 'breakfast',
  servings: 2,
  ingredients: [
    { ingredient: 'egg', grams: 100 },
    { ingredient: 'eggplant', grams: 300 },
  ],
  steps: {
    en: ['Grill the eggplants until soft, then peel.', 'Dip in beaten egg and pan-fry.'],
    fil: ['Ihawin ang talong hanggang lumambot, saka balatan.', 'Isawsaw sa binating itlog at iprito.'],
  },
  credit: 'Hinay contributors',
};

const price = { unit: 'egg-tray-30', php: 240, observed: '2026-12-20', source: 'da-weekly-ncr' };

function messages(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return (result.error?.issues ?? []).map((i) => `${i.path.join('.')}: ${i.message}`);
}

describe('ingredient schema', () => {
  it('accepts a complete ingredient', () => {
    expect(ingredient.safeParse(egg).success).toBe(true);
    expect(ingredientsFile.safeParse({ ingredients: [egg] }).success).toBe(true);
  });

  it('rejects a missing Filipino name and names the field', () => {
    const result = ingredient.safeParse({ ...egg, name: { en: 'Egg' } });
    expect(result.success).toBe(false);
    expect(messages(result).some((m) => m.startsWith('name.fil'))).toBe(true);
  });

  it('rejects a blank Filipino name', () => {
    expect(ingredient.safeParse({ ...egg, name: { en: 'Egg', fil: '  ' } }).success).toBe(false);
  });

  it('rejects macronutrients that add up to more than 100 g', () => {
    const result = ingredient.safeParse({ ...egg, per100g: { kcal: 500, protein: 60, carbs: 30, fat: 20 } });
    expect(result.success).toBe(false);
  });

  it('rejects an ingredient without purchasable units, or with repeated unit ids', () => {
    expect(ingredient.safeParse({ ...egg, units: [] }).success).toBe(false);
    const repeated = { ...egg, units: [egg.units[0], egg.units[0]] };
    expect(messages(ingredient.safeParse(repeated))).toContain('units: Purchasable unit ids must be unique');
  });

  it('rejects unknown diet tags, unknown categories and a missing nutrition source', () => {
    expect(ingredient.safeParse({ ...egg, tags: ['chicken'] }).success).toBe(false);
    expect(ingredient.safeParse({ ...egg, category: 'snacks' }).success).toBe(false);
    const { nutritionSource: _omit, ...noSource } = egg;
    expect(ingredient.safeParse(noSource).success).toBe(false);
  });

  it('rejects ids that are not lowercase hyphenated words', () => {
    expect(ingredient.safeParse({ ...egg, id: 'Egg_Large' }).success).toBe(false);
  });
});

describe('recipe schema', () => {
  it('accepts a complete recipe', () => {
    expect(recipe.safeParse(tortang).success).toBe(true);
  });

  it('rejects steps that differ in count between languages', () => {
    const result = recipe.safeParse({
      ...tortang,
      steps: { ...tortang.steps, fil: ['Isang hakbang lang.'] },
    });
    expect(messages(result)).toContain('steps: English and Filipino must have the same number of steps');
  });

  it('rejects a repeated ingredient and a missing Filipino step list', () => {
    const repeated = { ...tortang, ingredients: [tortang.ingredients[0], tortang.ingredients[0]] };
    expect(recipe.safeParse(repeated).success).toBe(false);
    expect(recipe.safeParse({ ...tortang, steps: { en: tortang.steps.en } }).success).toBe(false);
  });

  it('rejects an unknown slot and out-of-range servings', () => {
    expect(recipe.safeParse({ ...tortang, slot: 'merienda' }).success).toBe(false);
    expect(recipe.safeParse({ ...tortang, servings: 0 }).success).toBe(false);
  });
});

describe('price schema', () => {
  it('accepts a sourced, dated price', () => {
    expect(referencePrice.safeParse(price).success).toBe(true);
  });

  it('rejects a price without a source', () => {
    const { source: _omit, ...noSource } = price;
    const result = referencePrice.safeParse(noSource);
    expect(result.success).toBe(false);
    expect(messages(result).some((m) => m.startsWith('source'))).toBe(true);
  });

  it('rejects fractions of a centavo, zero and malformed dates', () => {
    expect(referencePrice.safeParse({ ...price, php: 12.345 }).success).toBe(false);
    expect(referencePrice.safeParse({ ...price, php: 0 }).success).toBe(false);
    expect(referencePrice.safeParse({ ...price, observed: '20/12/2026' }).success).toBe(false);
    expect(referencePrice.safeParse({ ...price, php: 12.5 }).success).toBe(true);
  });

  it('rejects two reference prices for the same unit', () => {
    expect(pricesFile.safeParse({ prices: [price, { ...price, php: 250 }] }).success).toBe(false);
  });
});

describe('manifest schema', () => {
  const manifest = {
    id: 'ph',
    country: 'PH',
    locales: ['en', 'fil'],
    currency: 'PHP',
    license: 'CC-BY-SA-4.0',
    sources: [{ id: 'usda-fdc', name: 'FoodData Central', retrieved: '2026-12-21' }],
    lastUpdated: '2026-12-21',
  };

  it('requires a source id and unique source ids', () => {
    expect(collectionManifest.safeParse(manifest).success).toBe(true);
    const noId = { ...manifest, sources: [{ name: 'FoodData Central', retrieved: '2026-12-21' }] };
    expect(collectionManifest.safeParse(noId).success).toBe(false);
    const twice = { ...manifest, sources: [manifest.sources[0], manifest.sources[0]] };
    expect(collectionManifest.safeParse(twice).success).toBe(false);
  });
});
