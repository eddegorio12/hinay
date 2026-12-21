/**
 * Shape of the `virtual:catalog` module (design.md, decision 1): the engine's
 * catalog plus the names, steps, prices and credits the UI needs. Generated at
 * build time from content/ph by scripts/catalog.ts; types only, so both the
 * build script and the app can import it.
 */
import type { Catalog, ReferencePriceInput } from '@/engine';

export interface LocalizedText {
  en: string;
  fil: string;
}

export interface IngredientText {
  name: LocalizedText;
  /** Name of each purchasable unit, by unit id. */
  units: Record<string, LocalizedText>;
}

export interface RecipeText {
  name: LocalizedText;
  steps: { en: string[]; fil: string[] };
  credit: string;
}

export interface CatalogSource {
  id: string;
  name: string;
  url?: string;
  retrieved: string;
}

export interface CatalogModule {
  /** Short hash of the normalized content files; changes whenever any value changes. */
  contentVersion: string;
  catalog: Catalog;
  referencePrices: ReferencePriceInput[];
  ingredients: Record<string, IngredientText>;
  recipes: Record<string, RecipeText>;
  sources: CatalogSource[];
  lastUpdated: string;
  license: string;
}
