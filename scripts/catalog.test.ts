// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogPlugin, compileCatalog, ContentError, VIRTUAL_ID } from './catalog.ts';

let root: string;
let dir: string;

const macros = { kcal: 150, protein: 15, carbs: 5, fat: 8 };
const nutritionSource = { name: 'USDA FoodData Central, SR Legacy', retrieved: '2026-12-21' };

function ingredient(id: string, tags: string[] = []) {
  return {
    id,
    name: { en: `${id} (en)`, fil: `${id} (fil)` },
    per100g: macros,
    category: 'produce',
    tags,
    units: [{ id: `${id}-kg`, name: { en: 'kilogram', fil: 'kilo' }, grams: 1000 }],
    nutritionSource,
  };
}

function recipe(id: string, slot: 'breakfast' | 'main', main: string) {
  return {
    id,
    name: { en: id, fil: id },
    slot,
    servings: 2,
    ingredients: [
      { ingredient: main, grams: 300 },
      { ingredient: 'garlic', grams: 10 },
    ],
    steps: { en: ['Cook.'], fil: ['Lutuin.'] },
    credit: 'Test',
  };
}

function writeCollection(edit: (files: Record<string, unknown>) => void = () => {}) {
  const ingredients = [
    ingredient('rice'),
    ingredient('garlic'),
    ingredient('egg'),
    ingredient('tofu'),
    ingredient('chicken', ['meat']),
    ingredient('pork', ['pork']),
    ingredient('fish', ['seafood']),
    ingredient('beef', ['beef']),
  ];
  const files: Record<string, unknown> = {
    'manifest.json': {
      id: 'ph',
      country: 'PH',
      locales: ['en', 'fil'],
      currency: 'PHP',
      license: 'CC-BY-SA-4.0',
      sources: [{ id: 'test', name: 'Test source', retrieved: '2026-12-21' }],
      lastUpdated: '2026-12-21',
      rice: { ingredient: 'rice', dryGramsPerCup: 60 },
    },
    'ingredients.json': { ingredients },
    'recipes.json': {
      recipes: [
        ...Array.from({ length: 8 }, (_, i) => recipe(`breakfast-${i}`, 'breakfast', 'egg')),
        ...Array.from({ length: 6 }, (_, i) => recipe(`tofu-${i}`, 'main', 'tofu')),
        ...['chicken', 'pork', 'fish', 'beef'].flatMap((m) =>
          Array.from({ length: 4 }, (_, i) => recipe(`${m}-${i}`, 'main', m)),
        ),
      ],
    },
    'prices.json': {
      prices: ingredients.map((i) => ({
        unit: `${i.id}-kg`,
        php: 99.5,
        observed: '2026-12-20',
        source: 'test',
      })),
    },
  };
  edit(files);
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), JSON.stringify(body));
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'hinay-catalog-'));
  dir = join(root, 'ph');
  mkdirSync(dir);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('compileCatalog', () => {
  it('compiles names, prices in centavos, credits and a catalog with derived tags and nutrition', () => {
    writeCollection();
    const module = compileCatalog(dir);
    expect(module.catalog.recipes).toHaveLength(30);
    expect(module.catalog.rice).toEqual({ ingredient: 'rice', dryGramsPerCup: 60 });
    const pork = module.catalog.recipes.find((r) => r.id === 'pork-0')!;
    expect(pork.tags).toEqual(['pork']);
    // (300 g + 10 g) x 150 kcal / 100 g / 2 servings
    expect(pork.perServing.kcal).toBe(233);
    expect(module.referencePrices[0]).toEqual({ unit: 'rice-kg', centavos: 9950, observed: '2026-12-20' });
    expect(module.ingredients.egg!.name).toEqual({ en: 'egg (en)', fil: 'egg (fil)' });
    expect(module.ingredients.egg!.units['egg-kg']).toEqual({ en: 'kilogram', fil: 'kilo' });
    expect(module.recipes['tofu-0']!.steps.fil).toEqual(['Lutuin.']);
    expect(module.sources).toEqual([{ id: 'test', name: 'Test source', retrieved: '2026-12-21' }]);
    expect(module.catalog.contentVersion).toBe(module.contentVersion);
    expect(module.contentVersion).toMatch(/^[0-9a-f]{12}$/);
  });

  it('changes the content version when any value changes, but not when only formatting does', () => {
    writeCollection();
    const first = compileCatalog(dir).contentVersion;

    const pretty = (name: string) =>
      writeFileSync(
        join(dir, name),
        JSON.stringify(JSON.parse(readFileSync(join(dir, name), 'utf8')), null, 2),
      );
    for (const name of ['manifest.json', 'ingredients.json', 'recipes.json', 'prices.json']) pretty(name);
    expect(compileCatalog(dir).contentVersion).toBe(first);

    writeCollection((files) => {
      (files['prices.json'] as { prices: { php: number }[] }).prices[0]!.php = 100;
    });
    expect(compileCatalog(dir).contentVersion).not.toBe(first);

    writeCollection((files) => {
      (files['recipes.json'] as { recipes: { steps: { en: string[] } }[] }).recipes[0]!.steps.en = [
        'Cook well.',
      ];
    });
    expect(compileCatalog(dir).contentVersion).not.toBe(first);
  });

  it('fails with every problem listed when the content is invalid', () => {
    writeCollection((files) => {
      (
        files['recipes.json'] as { recipes: { ingredients: { ingredient: string }[] }[] }
      ).recipes[0]!.ingredients[0]!.ingredient = 'duck';
    });
    expect(() => compileCatalog(dir)).toThrow(ContentError);
    expect(() => compileCatalog(dir)).toThrow(/unknown ingredient "duck"/);
  });

  it('fails when the collection is not populated', () => {
    writeFileSync(
      join(dir, 'manifest.json'),
      JSON.stringify({
        id: 'ph',
        country: 'PH',
        locales: ['en'],
        currency: 'PHP',
        license: 'CC-BY-SA-4.0',
        sources: [{ id: 't', name: 'Test', retrieved: '2026-12-21' }],
        lastUpdated: '2026-12-21',
      }),
    );
    expect(() => compileCatalog(dir)).toThrow(/missing or not valid JSON/);
  });
});

describe('catalogPlugin', () => {
  it('resolves and loads virtual:catalog as an ES module', () => {
    writeCollection();
    const plugin = catalogPlugin(dir);
    const resolveId = plugin.resolveId as (id: string) => string | undefined;
    const load = plugin.load as (
      this: { addWatchFile: (f: string) => void },
      id: string,
    ) => string | undefined;
    const resolved = resolveId(VIRTUAL_ID)!;
    expect(resolveId('other')).toBeUndefined();
    const watched: string[] = [];
    const code = load.call({ addWatchFile: (f) => watched.push(f) }, resolved)!;
    expect(code.startsWith('export default {')).toBe(true);
    expect(watched).toHaveLength(4);
  });
});
