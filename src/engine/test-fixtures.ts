/**
 * Test-only catalog for engine tests. Values are rough approximations chosen to
 * exercise the planner (cheap and dear proteins, shared ingredients, unit
 * rounding). They are NOT content: real data lives in content/ph with sources.
 */
import { buildCatalog } from './catalog.ts';
import type { ShoppingCategory } from './categories.ts';
import type { DietTag } from './exclusions.ts';
import { effectivePrices } from './prices.ts';
import type { BodyProfile, Catalog, CatalogIngredient, PriceTable, ReferencePriceInput } from './types.ts';

type Row = [
  id: string,
  category: ShoppingCategory,
  tags: DietTag[],
  per100g: [kcal: number, protein: number, carbs: number, fat: number],
  units: [id: string, grams: number, pesos: number, pieces?: number][],
];

const ROWS: Row[] = [
  [
    'rice',
    'rice-grains',
    [],
    [360, 7, 79, 0.7],
    [
      ['rice-kg', 1000, 50],
      ['rice-5kg', 5000, 240],
    ],
  ],
  [
    'egg',
    'eggs-dairy',
    [],
    [143, 12.6, 0.7, 9.5],
    [
      ['egg-piece', 50, 8, 1],
      ['egg-tray-30', 1500, 230, 30],
    ],
  ],
  [
    'chicken',
    'meat-seafood',
    ['meat'],
    [215, 18.6, 0, 15],
    [
      ['chicken-kg', 1000, 200],
      ['chicken-half-kg', 500, 105],
    ],
  ],
  [
    'pork',
    'meat-seafood',
    ['pork'],
    [250, 17, 0, 20],
    [
      ['pork-kg', 1000, 340],
      ['pork-quarter-kg', 250, 90],
    ],
  ],
  [
    'beef',
    'meat-seafood',
    ['beef'],
    [250, 26, 0, 15],
    [
      ['beef-kg', 1000, 420],
      ['beef-quarter-kg', 250, 110],
    ],
  ],
  ['tilapia', 'meat-seafood', ['seafood'], [96, 20, 0, 1.7], [['tilapia-kg', 1000, 150]]],
  ['galunggong', 'meat-seafood', ['seafood'], [110, 20, 0, 3], [['galunggong-kg', 1000, 220]]],
  ['sardines', 'pantry', ['seafood'], [208, 24.6, 0, 11.5], [['sardines-can', 155, 25]]],
  ['tofu', 'produce', [], [76, 8, 1.9, 4.8], [['tofu-block', 300, 30]]],
  ['monggo', 'rice-grains', [], [347, 23.9, 62.6, 1.2], [['monggo-half-kg', 500, 60]]],
  ['kangkong', 'produce', [], [19, 2.6, 3.1, 0.2], [['kangkong-bundle', 250, 20]]],
  ['malunggay', 'produce', [], [64, 9.4, 8.3, 1.4], [['malunggay-bundle', 100, 15]]],
  ['cabbage', 'produce', [], [25, 1.3, 5.8, 0.1], [['cabbage-head', 1000, 60]]],
  ['squash', 'produce', [], [26, 1, 6.5, 0.1], [['squash-kg', 1000, 50]]],
  ['eggplant', 'produce', [], [25, 1, 5.9, 0.2], [['eggplant-kg', 1000, 90]]],
  ['tomato', 'produce', [], [18, 0.9, 3.9, 0.2], [['tomato-kg', 1000, 80]]],
  [
    'onion',
    'produce',
    [],
    [40, 1.1, 9.3, 0.1],
    [
      ['onion-kg', 1000, 120],
      ['onion-quarter-kg', 250, 35],
    ],
  ],
  ['garlic', 'produce', [], [149, 6.4, 33, 0.5], [['garlic-head', 40, 10]]],
  ['soy-sauce', 'condiments', [], [53, 8, 4.9, 0.6], [['soy-sauce-bottle', 385, 25]]],
  ['vinegar', 'condiments', [], [18, 0, 0.9, 0], [['vinegar-bottle', 385, 20]]],
  ['oil', 'condiments', [], [884, 0, 0, 100], [['oil-bottle', 460, 70]]],
];

type RecipeRow = [id: string, slot: 'breakfast' | 'main', servings: number, ingredients: [string, number][]];

const RECIPES: RecipeRow[] = [
  // Breakfasts (4 allowed when vegetarian-leaning)
  [
    'b-egg-tomato',
    'breakfast',
    2,
    [
      ['egg', 150],
      ['tomato', 100],
      ['oil', 10],
    ],
  ],
  [
    'b-tortang-talong',
    'breakfast',
    2,
    [
      ['egg', 100],
      ['eggplant', 300],
      ['oil', 15],
    ],
  ],
  [
    'b-tofu-scramble',
    'breakfast',
    2,
    [
      ['tofu', 300],
      ['tomato', 100],
      ['onion', 50],
      ['oil', 10],
    ],
  ],
  [
    'b-egg-malunggay',
    'breakfast',
    2,
    [
      ['egg', 150],
      ['malunggay', 50],
      ['oil', 10],
    ],
  ],
  [
    'b-sardines-egg',
    'breakfast',
    2,
    [
      ['sardines', 155],
      ['egg', 100],
      ['onion', 50],
    ],
  ],
  [
    'b-chicken-tocino',
    'breakfast',
    2,
    [
      ['chicken', 250],
      ['soy-sauce', 20],
      ['oil', 10],
    ],
  ],
  [
    'b-longganisa',
    'breakfast',
    2,
    [
      ['pork', 200],
      ['garlic', 10],
    ],
  ],
  [
    'b-tapa',
    'breakfast',
    2,
    [
      ['beef', 200],
      ['soy-sauce', 20],
      ['garlic', 10],
    ],
  ],
  // Mains: chicken
  [
    'm-chicken-adobo',
    'main',
    4,
    [
      ['chicken', 500],
      ['soy-sauce', 40],
      ['vinegar', 40],
      ['garlic', 20],
      ['oil', 10],
    ],
  ],
  [
    'm-tinola',
    'main',
    4,
    [
      ['chicken', 500],
      ['malunggay', 100],
      ['onion', 50],
      ['garlic', 10],
    ],
  ],
  [
    'm-chicken-kangkong',
    'main',
    4,
    [
      ['chicken', 400],
      ['kangkong', 250],
      ['tomato', 100],
    ],
  ],
  [
    'm-chicken-cabbage',
    'main',
    4,
    [
      ['chicken', 250],
      ['cabbage', 500],
      ['onion', 50],
      ['garlic', 10],
      ['oil', 10],
    ],
  ],
  // Mains: pork
  [
    'm-pork-adobo',
    'main',
    4,
    [
      ['pork', 500],
      ['soy-sauce', 40],
      ['vinegar', 40],
      ['garlic', 20],
    ],
  ],
  [
    'm-sinigang-baboy',
    'main',
    4,
    [
      ['pork', 500],
      ['kangkong', 250],
      ['tomato', 150],
      ['onion', 50],
    ],
  ],
  [
    'm-monggo-pork',
    'main',
    4,
    [
      ['monggo', 250],
      ['pork', 150],
      ['malunggay', 50],
      ['garlic', 10],
      ['onion', 50],
    ],
  ],
  [
    'm-pork-giniling',
    'main',
    4,
    [
      ['pork', 400],
      ['tomato', 200],
      ['onion', 50],
      ['garlic', 10],
    ],
  ],
  // Mains: beef
  [
    'm-beef-nilaga',
    'main',
    4,
    [
      ['beef', 500],
      ['cabbage', 400],
      ['onion', 50],
    ],
  ],
  [
    'm-bistek',
    'main',
    4,
    [
      ['beef', 500],
      ['soy-sauce', 50],
      ['onion', 100],
      ['oil', 10],
    ],
  ],
  [
    'm-beef-giniling',
    'main',
    4,
    [
      ['beef', 400],
      ['tomato', 200],
      ['onion', 50],
      ['squash', 200],
    ],
  ],
  // Mains: seafood
  [
    'm-fried-tilapia',
    'main',
    4,
    [
      ['tilapia', 600],
      ['oil', 30],
    ],
  ],
  [
    'm-sinigang-isda',
    'main',
    4,
    [
      ['tilapia', 600],
      ['kangkong', 250],
      ['tomato', 150],
    ],
  ],
  [
    'm-paksiw-galunggong',
    'main',
    4,
    [
      ['galunggong', 500],
      ['vinegar', 60],
      ['garlic', 10],
      ['eggplant', 200],
    ],
  ],
  [
    'm-sardines-cabbage',
    'main',
    4,
    [
      ['sardines', 310],
      ['cabbage', 300],
      ['onion', 50],
    ],
  ],
  // Mains: no meat or seafood (7)
  [
    'm-ginisang-monggo',
    'main',
    4,
    [
      ['monggo', 250],
      ['malunggay', 50],
      ['garlic', 10],
      ['onion', 50],
      ['tomato', 100],
    ],
  ],
  [
    'm-tofu-adobo',
    'main',
    4,
    [
      ['tofu', 600],
      ['soy-sauce', 40],
      ['vinegar', 40],
      ['garlic', 20],
    ],
  ],
  [
    'm-kangkong-tofu',
    'main',
    4,
    [
      ['kangkong', 500],
      ['tofu', 300],
      ['garlic', 10],
      ['oil', 10],
    ],
  ],
  [
    'm-torta',
    'main',
    4,
    [
      ['egg', 200],
      ['eggplant', 500],
      ['oil', 20],
    ],
  ],
  [
    'm-ginataang-kalabasa',
    'main',
    4,
    [
      ['squash', 600],
      ['malunggay', 100],
      ['onion', 50],
    ],
  ],
  [
    'm-tofu-tomato',
    'main',
    4,
    [
      ['tofu', 600],
      ['tomato', 300],
      ['onion', 50],
    ],
  ],
  [
    'm-egg-cabbage',
    'main',
    4,
    [
      ['egg', 200],
      ['cabbage', 600],
      ['garlic', 10],
    ],
  ],
];

const ingredients: CatalogIngredient[] = ROWS.map(
  ([id, category, tags, [kcal, protein, carbs, fat], units]) => ({
    id,
    category,
    tags,
    per100g: { kcal, protein, carbs, fat },
    units: units.map(([unitId, grams, , pieces]) =>
      pieces ? { id: unitId, grams, pieces } : { id: unitId, grams },
    ),
  }),
);

export const fixtureReferencePrices: ReferencePriceInput[] = ROWS.flatMap(([, , , , units], i) =>
  units.map(([unit, , pesos]) => ({
    unit,
    centavos: pesos * 100,
    // Spread observed dates so "oldest reference date" is meaningful.
    observed: i % 2 === 0 ? '2026-12-13' : '2026-12-06',
  })),
);

export function fixtureCatalog(recipeFilter: (id: string) => boolean = () => true): Catalog {
  return buildCatalog({
    contentVersion: 'fixture-1',
    ingredients,
    recipes: RECIPES.filter(([id]) => recipeFilter(id)).map(([id, slot, servings, rows]) => ({
      id,
      slot,
      servings,
      ingredients: rows.map(([ingredient, grams]) => ({ ingredient, grams })),
    })),
    rice: { ingredient: 'rice', dryGramsPerCup: 60 },
  });
}

export function fixturePrices(): PriceTable {
  return effectivePrices(fixtureReferencePrices, []);
}

export const PROFILES = {
  /** Spec example: 1,240 kcal, 96 g protein. */
  smallLoser: {
    goal: 'lose',
    sex: 'female',
    ageYears: 30,
    heightCm: 160,
    weightKg: 60,
    activity: 'sedentary',
  },
  /** Spec example: 2,430 kcal, 84 g protein. */
  activeMaintainer: {
    goal: 'maintain',
    sex: 'male',
    ageYears: 40,
    heightCm: 170,
    weightKg: 70,
    activity: 'moderate',
  },
  gainer: { goal: 'gain', sex: 'unspecified', ageYears: 25, heightCm: 165, weightKg: 58, activity: 'light' },
} satisfies Record<string, BodyProfile>;
