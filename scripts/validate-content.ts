/**
 * Validates every community content collection under content/.
 * Usage: pnpm validate:content [contentDir]
 *
 * Each collection folder holds manifest.json and, once populated, all of
 * ingredients.json, recipes.json and prices.json. Files are checked against
 * their schemas first, then against each other (references, prices, coverage).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { z } from 'zod';
import { ingredientsFile, type IngredientsFile } from '../content/schema/ingredient.ts';
import { collectionManifest, type CollectionManifest } from '../content/schema/manifest.ts';
import { pricesFile, type PricesFile } from '../content/schema/price.ts';
import { recipesFile, type RecipesFile } from '../content/schema/recipe.ts';
import { allowedUnder, COVERAGE, EXCLUSIONS, type DietTagName } from '../content/schema/rules.ts';

export interface ValidationProblem {
  file: string;
  message: string;
}

const DATA_FILES = ['ingredients.json', 'recipes.json', 'prices.json'] as const;

export interface CollectionFiles {
  manifest: CollectionManifest;
  ingredients: IngredientsFile;
  recipes: RecipesFile;
  prices: PricesFile;
}

/** Reads and schema-checks one JSON file; returns undefined (with problems recorded) when invalid. */
function readFile<T>(file: string, schema: z.ZodType<T>, problems: ValidationProblem[]): T | undefined {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    problems.push({ file, message: `Invalid JSON: ${(error as Error).message}` });
    return undefined;
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    for (const issue of result.error.issues) {
      problems.push({ file, message: `${issue.path.join('.') || '(root)'}: ${issue.message}` });
    }
    return undefined;
  }
  return result.data;
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) (seen.has(value) ? repeated : seen).add(value);
  return [...repeated];
}

/** Checks between files: unique ids, references, prices and coverage. */
export function crossCheck(dir: string, files: CollectionFiles): ValidationProblem[] {
  const problems: ValidationProblem[] = [];
  const at = (name: string) => join(dir, name);
  const { manifest, ingredients, recipes, prices } = files;

  const ingredientById = new Map(ingredients.ingredients.map((i) => [i.id, i]));
  const unitIds = ingredients.ingredients.flatMap((i) => i.units.map((u) => u.id));
  const units = new Set(unitIds);
  const sourceIds = new Set(manifest.sources.map((s) => s.id));

  for (const id of duplicates(ingredients.ingredients.map((i) => i.id))) {
    problems.push({ file: at('ingredients.json'), message: `ingredient "${id}" is defined more than once` });
  }
  for (const id of duplicates(unitIds)) {
    problems.push({
      file: at('ingredients.json'),
      message: `purchasable unit "${id}" is used by more than one ingredient`,
    });
  }
  for (const id of duplicates(recipes.recipes.map((r) => r.id))) {
    problems.push({ file: at('recipes.json'), message: `recipe "${id}" is defined more than once` });
  }

  for (const recipe of recipes.recipes) {
    for (const { ingredient } of recipe.ingredients) {
      if (!ingredientById.has(ingredient)) {
        problems.push({
          file: at('recipes.json'),
          message: `recipe "${recipe.id}": unknown ingredient "${ingredient}"`,
        });
      }
    }
  }

  const priced = new Set<string>();
  for (const price of prices.prices) {
    priced.add(price.unit);
    if (!units.has(price.unit)) {
      problems.push({
        file: at('prices.json'),
        message: `price for unknown purchasable unit "${price.unit}"`,
      });
    }
    if (!sourceIds.has(price.source)) {
      problems.push({
        file: at('prices.json'),
        message: `price for "${price.unit}": source "${price.source}" is not listed in manifest.json`,
      });
    }
  }
  for (const unit of units) {
    if (!priced.has(unit)) {
      problems.push({
        file: at('prices.json'),
        message: `purchasable unit "${unit}" has no reference price`,
      });
    }
  }

  if (!manifest.rice) {
    problems.push({ file: at('manifest.json'), message: 'rice: required once the collection has recipes' });
  } else if (!ingredientById.has(manifest.rice.ingredient)) {
    problems.push({
      file: at('manifest.json'),
      message: `rice: unknown ingredient "${manifest.rice.ingredient}"`,
    });
  }

  problems.push(...checkCoverage(at('recipes.json'), recipes, ingredientById));
  return problems;
}

function checkCoverage(
  file: string,
  recipes: RecipesFile,
  ingredientById: Map<string, IngredientsFile['ingredients'][number]>,
): ValidationProblem[] {
  const problems: ValidationProblem[] = [];
  const tagged = recipes.recipes.map((recipe) => ({
    slot: recipe.slot,
    tags: new Set<DietTagName>(
      recipe.ingredients.flatMap((i) => ingredientById.get(i.ingredient)?.tags ?? []),
    ),
  }));

  for (const slot of ['breakfast', 'main'] as const) {
    const total = tagged.filter((r) => r.slot === slot).length;
    if (total < COVERAGE.total[slot]) {
      problems.push({
        file,
        message: `coverage: ${total} ${slot} recipes, at least ${COVERAGE.total[slot]} needed`,
      });
    }
    for (const exclusion of EXCLUSIONS) {
      const count = tagged.filter((r) => r.slot === slot && allowedUnder(r.tags, [exclusion])).length;
      if (count < COVERAGE.perExclusion[slot]) {
        problems.push({
          file,
          message: `coverage: ${count} ${slot} recipes allowed under "${exclusion}", at least ${COVERAGE.perExclusion[slot]} needed`,
        });
      }
    }
  }
  return problems;
}

export function validateContentDir(contentDir: string): ValidationProblem[] {
  const problems: ValidationProblem[] = [];
  const collections = readdirSync(contentDir, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory() && entry.name !== 'schema',
  );

  for (const collection of collections) {
    const dir = join(contentDir, collection.name);
    const manifestFile = join(dir, 'manifest.json');
    if (!existsSync(manifestFile)) {
      problems.push({ file: manifestFile, message: 'Collection is missing manifest.json' });
      continue;
    }

    const manifest = readFile(manifestFile, collectionManifest, problems);
    if (manifest && manifest.id !== collection.name) {
      problems.push({
        file: manifestFile,
        message: `id "${manifest.id}" must match folder name "${collection.name}"`,
      });
    }

    const present = DATA_FILES.filter((name) => existsSync(join(dir, name)));
    if (present.length === 0) continue; // A collection that has not been populated yet.
    for (const name of DATA_FILES) {
      if (!present.includes(name)) {
        problems.push({ file: join(dir, name), message: `Collection is missing ${name}` });
      }
    }
    if (present.length !== DATA_FILES.length) continue;

    const ingredients = readFile(join(dir, 'ingredients.json'), ingredientsFile, problems);
    const recipes = readFile(join(dir, 'recipes.json'), recipesFile, problems);
    const prices = readFile(join(dir, 'prices.json'), pricesFile, problems);
    if (manifest && ingredients && recipes && prices) {
      problems.push(...crossCheck(dir, { manifest, ingredients, recipes, prices }));
    }
  }

  return problems;
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const dir = resolve(process.argv[2] ?? 'content');
  const problems = validateContentDir(dir);
  if (problems.length > 0) {
    for (const p of problems) console.error(`✗ ${p.file}\n    ${p.message}`);
    console.error(`\n${problems.length} content problem(s) found.`);
    process.exit(1);
  }
  console.log('✓ All content collections are valid.');
}
