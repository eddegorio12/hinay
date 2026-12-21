import { describe, expect, it } from 'vitest';
import { allowedUnder, EXCLUSIONS } from './exclusions.ts';

describe('allowedUnder', () => {
  it('blocks only the tags an exclusion names', () => {
    expect(allowedUnder(['meat'], ['no-pork'])).toBe(true);
    expect(allowedUnder(['pork'], ['no-pork'])).toBe(false);
    expect(allowedUnder(['seafood'], ['no-beef'])).toBe(true);
  });

  it('treats vegetarian-leaning as excluding every meat and seafood tag', () => {
    for (const tag of ['pork', 'beef', 'meat', 'seafood'] as const) {
      expect(allowedUnder([tag], ['vegetarian-leaning'])).toBe(false);
    }
    expect(allowedUnder([], ['vegetarian-leaning'])).toBe(true);
  });

  it('combines several exclusions', () => {
    expect(allowedUnder(['seafood'], ['no-pork', 'no-seafood'])).toBe(false);
    expect(allowedUnder([], EXCLUSIONS)).toBe(true);
  });
});
