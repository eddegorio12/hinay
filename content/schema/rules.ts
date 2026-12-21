/**
 * Collection rules shared by content validation and the planning engine.
 * Plain data only (no zod), so pure code can import it.
 */

export type DietTagName = 'pork' | 'beef' | 'meat' | 'seafood';

/** Dietary exclusions offered in onboarding, and the diet tags each one removes. */
export const EXCLUSION_TAGS = {
  'no-pork': ['pork'],
  'no-beef': ['beef'],
  'no-seafood': ['seafood'],
  /** No meat or seafood; eggs and dairy allowed. */
  'vegetarian-leaning': ['pork', 'beef', 'meat', 'seafood'],
} as const satisfies Record<string, readonly DietTagName[]>;

export type Exclusion = keyof typeof EXCLUSION_TAGS;
export const EXCLUSIONS = Object.keys(EXCLUSION_TAGS) as Exclusion[];

/** Minimum recipes per slot in a collection, and per slot under each single exclusion (food-catalog spec). */
export const COVERAGE = {
  total: { breakfast: 8, main: 22 },
  perExclusion: { breakfast: 3, main: 6 },
} as const;

/** True when a recipe with these diet tags is allowed under every given exclusion. */
export function allowedUnder(tags: Iterable<DietTagName>, exclusions: Iterable<Exclusion>): boolean {
  const blocked = new Set<DietTagName>();
  for (const exclusion of exclusions) for (const tag of EXCLUSION_TAGS[exclusion]) blocked.add(tag);
  for (const tag of tags) if (blocked.has(tag)) return false;
  return true;
}
