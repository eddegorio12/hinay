import { describe, expect, it } from 'vitest';
import { REDUCED_TRANSITION, SECTION_TRANSITION } from './presets';

describe('motion presets', () => {
  it('reduced motion is a fade of 150 ms or less with no movement', () => {
    for (const state of [REDUCED_TRANSITION.initial, REDUCED_TRANSITION.animate, REDUCED_TRANSITION.exit]) {
      expect(Object.keys(state)).toEqual(['opacity']);
    }
    expect(REDUCED_TRANSITION.transition.duration).toBeLessThanOrEqual(0.15);
  });

  it('the section preset moves, so the reduced variant is a real change', () => {
    expect(SECTION_TRANSITION.initial).toHaveProperty('y');
  });
});
