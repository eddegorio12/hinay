import { describe, expect, it } from 'vitest';
import { addDays, daysBetween } from './dates.ts';
import { createRandom } from './random.ts';

describe('createRandom', () => {
  it('yields the same sequence for the same seed', () => {
    const a = createRandom(42);
    const b = createRandom(42);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
  });

  it('yields different sequences for different seeds, all within [0, 1)', () => {
    const a = Array.from({ length: 50 }, createRandom(1));
    const b = Array.from({ length: 50 }, createRandom(2));
    expect(a).not.toEqual(b);
    for (const n of [...a, ...b]) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-21', '2026-12-28')).toBe(7);
    expect(daysBetween('2026-12-28', '2026-12-21')).toBe(-7);
  });

  it('rejects malformed and impossible dates', () => {
    expect(() => addDays('21/12/2026', 1)).toThrow(RangeError);
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
  });
});
