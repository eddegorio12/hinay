/**
 * Compiles a content collection into the `virtual:catalog` module
 * (design.md, decision 1), and the Vite plugin that serves it.
 *
 * The files are validated first (the same checks as `pnpm validate:content`);
 * any problem fails the build. Recipe diet tags and per-serving nutrition are
 * derived from the ingredients by the engine's buildCatalog.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { ingredientsFile } from '../content/schema/ingredient.ts';
import { collectionManifest } from '../content/schema/manifest.ts';
import { pricesFile } from '../content/schema/price.ts';
import { recipesFile } from '../content/schema/recipe.ts';
import { buildCatalog } from '../src/engine/catalog.ts';
import { pesosToCentavos } from '../src/engine/prices.ts';
import type { CatalogModule } from '../src/lib/catalog-types.ts';
import { validateContentDir } from './validate-content.ts';

export const VIRTUAL_ID = 'virtual:catalog';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const FILES = ['manifest.json', 'ingredients.json', 'recipes.json', 'prices.json'] as const;

export class ContentError extends Error {
  override readonly name = 'ContentError';
}

/** JSON with object keys sorted, so formatting and key order never change the version. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Validates and compiles one collection folder (for example content/ph).
 * Throws ContentError listing every problem when the content is invalid.
 */
export function compileCatalog(collectionDir: string): CatalogModule {
  const dir = resolve(collectionDir);
  // Validate the whole content folder, but only this collection's problems fail its build.
  const problems = validateContentDir(resolve(dir, '..')).filter((p) => resolve(p.file).startsWith(dir));
  const raw = Object.fromEntries(
    FILES.map((file) => {
      try {
        return [file, JSON.parse(readFileSync(join(dir, file), 'utf8')) as unknown];
      } catch {
        problems.push({ file: join(dir, file), message: 'missing or not valid JSON' });
        return [file, undefined];
      }
    }),
  );
  if (problems.length > 0) {
    throw new ContentError(
      `Content in ${collectionDir} is invalid:\n${problems.map((p) => `  ${p.file}: ${p.message}`).join('\n')}`,
    );
  }

  const manifest = collectionManifest.parse(raw['manifest.json']);
  const { ingredients } = ingredientsFile.parse(raw['ingredients.json']);
  const { recipes } = recipesFile.parse(raw['recipes.json']);
  const { prices } = pricesFile.parse(raw['prices.json']);
  if (!manifest.rice) throw new ContentError(`${collectionDir}: manifest.json needs a rice setting`);

  const contentVersion = createHash('sha256')
    .update(FILES.map((file) => canonical(raw[file])).join('\n'))
    .digest('hex')
    .slice(0, 12);

  return {
    contentVersion,
    catalog: buildCatalog({
      contentVersion,
      ingredients: ingredients.map((i) => ({
        id: i.id,
        category: i.category,
        tags: i.tags,
        per100g: i.per100g,
        units: i.units.map((u) =>
          u.pieces ? { id: u.id, grams: u.grams, pieces: u.pieces } : { id: u.id, grams: u.grams },
        ),
      })),
      recipes: recipes.map((r) => ({
        id: r.id,
        slot: r.slot,
        servings: r.servings,
        ingredients: r.ingredients,
      })),
      rice: manifest.rice,
    }),
    referencePrices: prices.map((p) => ({
      unit: p.unit,
      centavos: pesosToCentavos(p.php),
      observed: p.observed,
    })),
    ingredients: Object.fromEntries(
      ingredients.map((i) => [
        i.id,
        { name: i.name, units: Object.fromEntries(i.units.map((u) => [u.id, u.name])) },
      ]),
    ),
    recipes: Object.fromEntries(
      recipes.map((r) => [r.id, { name: r.name, steps: r.steps, credit: r.credit }]),
    ),
    sources: manifest.sources,
    lastUpdated: manifest.lastUpdated,
    license: manifest.license,
  };
}

/** Serves `virtual:catalog` from a collection folder and rebuilds it when the content changes. */
export function catalogPlugin(collectionDir = 'content/ph'): Plugin {
  const dir = resolve(collectionDir);
  return {
    name: 'hinay:catalog',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      for (const file of FILES) this.addWatchFile(join(dir, file));
      return `export default ${JSON.stringify(compileCatalog(dir))};`;
    },
  };
}
