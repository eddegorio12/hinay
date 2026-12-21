import { describe, expect, it } from 'vitest';
import {
  EMPTY_DRAFT,
  fromProfile,
  parseNumber,
  toProfile,
  validateAll,
  validateStep,
  type Draft,
} from './draft';

const complete: Draft = {
  ...EMPTY_DRAFT,
  goal: 'lose',
  sex: 'female',
  age: '30',
  heightCm: '160',
  weight: '60',
  activity: 'sedentary',
  eligibility: 'eligible',
  budget: '1,500',
  household: '2',
  exclusions: ['no-pork'],
};

describe('parseNumber', () => {
  it('accepts plain numbers, thousands separators and a decimal comma', () => {
    expect(parseNumber('1500')).toBe(1500);
    expect(parseNumber('1,500')).toBe(1500);
    expect(parseNumber('62.5')).toBe(62.5);
    expect(parseNumber('62,5')).toBe(62.5);
    expect(parseNumber('  ')).toBeUndefined();
    expect(parseNumber('abc')).toBeNaN();
    expect(parseNumber('-3')).toBeNaN();
  });
});

describe('profile validation (user-profile spec)', () => {
  it('Out-of-range age: 16 cannot be completed and says Hinay is for adults', () => {
    expect(validateStep('body', { ...complete, age: '16' }, 'metric').age).toEqual({ key: 'adult' });
    expect(validateStep('body', { ...complete, age: '101' }, 'metric').age).toEqual({
      key: 'range',
      min: 18,
      max: 100,
    });
  });

  it('Out-of-range budget: 0 cannot be completed and states the range', () => {
    expect(validateStep('budget', { ...complete, budget: '0' }, 'metric').budget).toEqual({
      key: 'range',
      min: 1,
      max: 100000,
    });
  });

  it('rejects out-of-range height, weight and household size, and fractional ages', () => {
    const errors = validateAll(
      { ...complete, heightCm: '300', weight: '20', household: '11', age: '30.5' },
      'metric',
    );
    expect(errors.height).toEqual({ key: 'range', min: 120, max: 230 });
    expect(errors.weight).toEqual({ key: 'range', min: 30, max: 300 });
    expect(errors.household).toEqual({ key: 'range', min: 1, max: 10 });
    expect(errors.age).toEqual({ key: 'whole' });
  });

  it('requires every choice', () => {
    expect(Object.keys(validateAll(EMPTY_DRAFT, 'metric')).sort()).toEqual(
      ['activity', 'age', 'budget', 'eligibility', 'goal', 'height', 'sex', 'weight'].sort(),
    );
  });
});

describe('units (user-profile spec, "Imperial entry")', () => {
  it('stores 5 ft 4 in and 150 lb as about 162.6 cm and 68.0 kg, and shows them back', () => {
    const imperial = { ...complete, heightCm: '', heightFeet: '5', heightInches: '4', weight: '150' };
    const profile = toProfile(imperial, 'imperial', '2026-12-21T09:00:00.000Z');
    expect(profile.heightCm).toBe(162.6);
    expect(profile.weightKg).toBeCloseTo(68.0, 1);
    const back = fromProfile(profile, 'imperial');
    expect([back.heightFeet, back.heightInches, back.weight]).toEqual(['5', '4', '150']);
  });
});

describe('toProfile', () => {
  it('builds a profile from a complete draft', () => {
    expect(toProfile(complete, 'metric', '2026-12-21T09:00:00.000Z')).toEqual({
      goal: 'lose',
      sex: 'female',
      ageYears: 30,
      heightCm: 160,
      weightKg: 60,
      activity: 'sedentary',
      budgetPhp: 1500,
      householdSize: 2,
      exclusions: ['no-pork'],
      eligibility: 'eligible',
      completedAt: '2026-12-21T09:00:00.000Z',
      updatedAt: '2026-12-21T09:00:00.000Z',
    });
  });

  it('refuses an invalid draft', () => {
    expect(() => toProfile({ ...complete, age: '16' }, 'metric', '2026-12-21T09:00:00.000Z')).toThrow();
  });
});
