// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateContentDir } from './validate-content.ts';

const valid = {
  id: 'ph',
  country: 'PH',
  locales: ['en', 'fil'],
  currency: 'PHP',
  license: 'CC-BY-SA-4.0',
  sources: [{ id: 'test-source', name: 'Test source', retrieved: '2026-12-21' }],
  lastUpdated: '2026-12-21',
};

let dir: string;
function collection(name: string, manifest: unknown) {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(join(dir, name, 'manifest.json'), JSON.stringify(manifest));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'hinay-content-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('validateContentDir', () => {
  it('accepts the real content folder', () => {
    expect(validateContentDir('content')).toEqual([]);
  });

  it('accepts a valid collection', () => {
    collection('ph', valid);
    expect(validateContentDir(dir)).toEqual([]);
  });

  it('rejects a manifest with a missing source and a bad currency', () => {
    collection('ph', { ...valid, sources: [], currency: 'peso' });
    const messages = validateContentDir(dir).map((p) => p.message);
    expect(messages.some((m) => m.startsWith('sources'))).toBe(true);
    expect(messages.some((m) => m.startsWith('currency'))).toBe(true);
  });

  it('rejects a wrong license, unknown fields and a folder/id mismatch', () => {
    collection('id', { ...valid, id: 'id', license: 'MIT' });
    collection('in', { ...valid, id: 'ph' });
    collection('jp', { ...valid, id: 'jp', extra: true });
    expect(validateContentDir(dir)).toHaveLength(3);
  });

  it('reports invalid JSON and a missing manifest', () => {
    mkdirSync(join(dir, 'vn'));
    mkdirSync(join(dir, 'th'));
    writeFileSync(join(dir, 'th', 'manifest.json'), '{ not json');
    const messages = validateContentDir(dir).map((p) => p.message);
    expect(messages).toContain('Collection is missing manifest.json');
    expect(messages.some((m) => m.startsWith('Invalid JSON'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Populated collections: cross-file checks (task 1.4)
// ---------------------------------------------------------------------------

const source = { name: 'USDA FoodData Central, SR Legacy', retrieved: '2026-12-21' };
const macros = { kcal: 150, protein: 15, carbs: 5, fat: 8 };

function makeIngredient(id: string, tags: string[]) {
  return {
    id,
    name: { en: id, fil: id },
    per100g: macros,
    category: 'meat-seafood',
    tags,
    units: [{ id: `${id}-kg`, name: { en: 'kilogram', fil: 'kilo' }, grams: 1000 }],
    nutritionSource: source,
  };
}

function makeRecipe(id: string, slot: 'breakfast' | 'main', ingredient: string) {
  return {
    id,
    name: { en: id, fil: id },
    slot,
    servings: 2,
    ingredients: [{ ingredient, grams: 300 }],
    steps: { en: ['Cook.'], fil: ['Lutuin.'] },
    credit: 'Test',
  };
}

/** A minimal collection that meets every rule: 8 egg breakfasts, 22 mains (6 tofu, 4 each of chicken, pork, fish, beef). */
function populatedCollection() {
  const ingredients = [
    makeIngredient('egg', []),
    makeIngredient('tofu', []),
    makeIngredient('chicken', ['meat']),
    makeIngredient('pork', ['pork']),
    makeIngredient('fish', ['seafood']),
    makeIngredient('beef', ['beef']),
  ];
  const recipes = [
    ...Array.from({ length: 8 }, (_, i) => makeRecipe(`breakfast-${i}`, 'breakfast', 'egg')),
    ...Array.from({ length: 6 }, (_, i) => makeRecipe(`tofu-${i}`, 'main', 'tofu')),
    ...['chicken', 'pork', 'fish', 'beef'].flatMap((meat) =>
      Array.from({ length: 4 }, (_, i) => makeRecipe(`${meat}-${i}`, 'main', meat)),
    ),
  ];
  const prices = ingredients.map((i) => ({
    unit: `${i.id}-kg`,
    php: 200,
    observed: '2026-12-20',
    source: 'test-source',
  }));
  return { ingredients, recipes, prices };
}

function populate(edit: (c: ReturnType<typeof populatedCollection>) => void = () => {}, skip: string[] = []) {
  collection('ph', { ...valid, rice: { ingredient: 'egg', dryGramsPerCup: 60 } });
  const c = populatedCollection();
  edit(c);
  const files = {
    'ingredients.json': { ingredients: c.ingredients },
    'recipes.json': { recipes: c.recipes },
    'prices.json': { prices: c.prices },
  };
  for (const [name, body] of Object.entries(files)) {
    if (!skip.includes(name)) writeFileSync(join(dir, 'ph', name), JSON.stringify(body));
  }
}

const problemMessages = () => validateContentDir(dir).map((p) => p.message);

describe('validateContentDir with populated collections', () => {
  it('accepts a complete collection that meets coverage', () => {
    populate();
    expect(validateContentDir(dir)).toEqual([]);
  });

  it('requires all three data files once any is present', () => {
    populate(undefined, ['prices.json']);
    expect(problemMessages()).toEqual(['Collection is missing prices.json']);
  });

  it('names the recipe and the missing id for an unknown ingredient reference', () => {
    populate((c) => {
      c.recipes[0]!.ingredients[0]!.ingredient = 'duck';
    });
    expect(problemMessages()).toContain('recipe "breakfast-0": unknown ingredient "duck"');
  });

  it('reports a purchasable unit without a reference price', () => {
    populate((c) => {
      c.prices = c.prices.filter((p) => p.unit !== 'tofu-kg');
    });
    expect(problemMessages()).toEqual(['purchasable unit "tofu-kg" has no reference price']);
  });

  it('reports prices for unknown units and from unlisted sources', () => {
    populate((c) => {
      c.prices.push({ unit: 'duck-kg', php: 300, observed: '2026-12-20', source: 'test-source' });
      c.prices[0]!.source = 'rumor';
    });
    const messages = problemMessages();
    expect(messages).toContain('price for unknown purchasable unit "duck-kg"');
    expect(messages).toContain('price for "egg-kg": source "rumor" is not listed in manifest.json');
  });

  it('reports duplicate ids and a unit shared by two ingredients', () => {
    populate((c) => {
      c.recipes.push(makeRecipe('tofu-0', 'main', 'tofu'));
      c.ingredients[1]!.units[0]!.id = 'egg-kg';
      c.prices = c.prices.filter((p) => p.unit !== 'tofu-kg');
    });
    const messages = problemMessages();
    expect(messages).toContain('recipe "tofu-0" is defined more than once');
    expect(messages).toContain('purchasable unit "egg-kg" is used by more than one ingredient');
  });

  it('reports total coverage shortfalls per slot', () => {
    populate((c) => {
      c.recipes = c.recipes.filter((r) => r.id !== 'breakfast-7');
    });
    expect(problemMessages()).toEqual(['coverage: 7 breakfast recipes, at least 8 needed']);
  });

  it('reports coverage shortfalls under a single exclusion', () => {
    populate((c) => {
      // Replace one tofu main with a chicken one: still 22 mains, but only 5 vegetarian.
      c.recipes = c.recipes.map((r) => (r.id === 'tofu-5' ? makeRecipe('chicken-9', 'main', 'chicken') : r));
    });
    expect(problemMessages()).toEqual([
      'coverage: 5 main recipes allowed under "vegetarian-leaning", at least 6 needed',
    ]);
  });

  it('requires a rice setting that names a known ingredient', () => {
    populate();
    writeFileSync(
      join(dir, 'ph', 'manifest.json'),
      JSON.stringify({ ...valid, rice: { ingredient: 'rice', dryGramsPerCup: 60 } }),
    );
    expect(problemMessages()).toEqual(['rice: unknown ingredient "rice"']);
    writeFileSync(join(dir, 'ph', 'manifest.json'), JSON.stringify(valid));
    expect(problemMessages()).toEqual(['rice: required once the collection has recipes']);
  });

  it('reports schema problems in data files with the file and field', () => {
    populate((c) => {
      (c.ingredients[0]!.name as { fil?: string }).fil = undefined;
    });
    const problems = validateContentDir(dir);
    expect(problems).toHaveLength(1);
    expect(problems[0]!.file.endsWith('ingredients.json')).toBe(true);
    expect(problems[0]!.message.startsWith('ingredients.0.name.fil')).toBe(true);
  });
});
