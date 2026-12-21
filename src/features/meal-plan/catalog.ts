import { useEffect, useState } from 'react';
import type { CatalogModule } from '@/lib/catalog-types';

let pending: Promise<CatalogModule> | null = null;

/**
 * The Philippines content collection, loaded once as its own lazy chunk
 * (design.md, decision 1). The service worker precaches the chunk, so it
 * loads offline after the first visit.
 */
export function loadCatalog(): Promise<CatalogModule> {
  pending ??= import('virtual:catalog').then((module) => module.default);
  return pending;
}

export interface CatalogState {
  catalog: CatalogModule | null;
  error: unknown;
}

export function useCatalog(): CatalogState {
  const [state, setState] = useState<CatalogState>({ catalog: null, error: null });
  useEffect(() => {
    let active = true;
    loadCatalog().then(
      (catalog) => active && setState({ catalog, error: null }),
      (error: unknown) => active && setState({ catalog: null, error }),
    );
    return () => {
      active = false;
    };
  }, []);
  return state;
}
