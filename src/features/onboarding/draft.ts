/**
 * The onboarding draft (user-profile spec): raw text as typed, parsed and
 * validated per step, and turned into a Profile only on confirm. Pure, so the
 * same rules serve onboarding and the profile editor.
 */
import { feetInchesToCm, fromDisplayWeight, cmToFeetInches, toDisplayWeight } from '@/lib/format';
import type { UnitSystem } from '@/lib/preferences';
import {
  PROFILE_LIMITS,
  type Eligibility,
  type Exclusion,
  type LimitedField,
  type Profile,
} from '@/lib/profile';
import type { Activity, Goal, Sex } from '@/engine';

export interface Draft {
  goal: Goal | null;
  sex: Sex | null;
  age: string;
  heightCm: string;
  heightFeet: string;
  heightInches: string;
  weight: string;
  activity: Activity | null;
  eligibility: Eligibility | null;
  budget: string;
  household: string;
  exclusions: Exclusion[];
}

export const EMPTY_DRAFT: Draft = {
  goal: null,
  sex: null,
  age: '',
  heightCm: '',
  heightFeet: '',
  heightInches: '',
  weight: '',
  activity: null,
  eligibility: null,
  budget: '',
  household: '1',
  exclusions: [],
};

export const STEPS = ['goal', 'body', 'activity', 'eligibility', 'budget', 'exclusions', 'review'] as const;
export type Step = (typeof STEPS)[number];

export type FieldName =
  'goal' | 'sex' | 'age' | 'height' | 'weight' | 'activity' | 'eligibility' | 'budget' | 'household';

/** A validation problem: a translation key under onboarding.errors with its parameters. */
export type FieldError =
  { key: 'required' } | { key: 'whole' } | { key: 'adult' } | { key: 'range'; min: number; max: number };

export type Errors = Partial<Record<FieldName, FieldError>>;

/** Parses typed numbers, accepting "1,500" and "62.5" (and "62,5" as a decimal comma). */
export function parseNumber(text: string): number | undefined {
  const trimmed = text.trim().replace(/\s/g, '');
  if (trimmed === '') return undefined;
  const normalized = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(trimmed)
    ? trimmed.replace(/,/g, '')
    : trimmed.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return Number.NaN;
  return Number(normalized);
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

function checkLimited(
  field: LimitedField,
  value: number | undefined,
  whole: boolean,
): FieldError | undefined {
  if (value === undefined) return { key: 'required' };
  const { min, max } = PROFILE_LIMITS[field];
  if (Number.isNaN(value)) return { key: 'range', min, max };
  if (whole && !Number.isInteger(value)) return { key: 'whole' };
  if (field === 'ageYears' && value < min) return { key: 'adult' };
  if (value < min || value > max) return { key: 'range', min, max };
  return undefined;
}

/** Height in cm from the draft, in the user's unit system. */
export function draftHeightCm(draft: Draft, units: UnitSystem): number | undefined {
  if (units === 'metric') return parseNumber(draft.heightCm);
  const feet = parseNumber(draft.heightFeet);
  const inches = parseNumber(draft.heightInches) ?? 0;
  if (feet === undefined) return undefined;
  if (Number.isNaN(feet) || Number.isNaN(inches)) return Number.NaN;
  return round1(feetInchesToCm(feet, inches));
}

/** Weight in kg from the draft, in the user's unit system. */
export function draftWeightKg(draft: Draft, units: UnitSystem): number | undefined {
  const value = parseNumber(draft.weight);
  if (value === undefined || Number.isNaN(value)) return value;
  // Two decimals, so a weight entered in pounds shows back exactly (150 lb -> 68.04 kg -> 150 lb).
  return round2(fromDisplayWeight(value, units));
}

export function validateStep(step: Step, draft: Draft, units: UnitSystem): Errors {
  const errors: Errors = {};
  const set = (field: FieldName, error: FieldError | undefined) => {
    if (error) errors[field] = error;
  };
  switch (step) {
    case 'goal':
      if (!draft.goal) set('goal', { key: 'required' });
      break;
    case 'body': {
      if (!draft.sex) set('sex', { key: 'required' });
      set('age', checkLimited('ageYears', parseNumber(draft.age), true));
      const height = checkLimited('heightCm', draftHeightCm(draft, units), false);
      // Show imperial ranges in the user's units.
      set(
        'height',
        height?.key === 'range' && units === 'imperial' ? { key: 'range', min: 4, max: 7 } : height,
      );
      const weight = checkLimited('weightKg', draftWeightKg(draft, units), false);
      set(
        'weight',
        weight?.key === 'range' && units === 'imperial'
          ? {
              key: 'range',
              min: Math.ceil(toDisplayWeight(PROFILE_LIMITS.weightKg.min, units)),
              max: Math.floor(toDisplayWeight(PROFILE_LIMITS.weightKg.max, units)),
            }
          : weight,
      );
      break;
    }
    case 'activity':
      if (!draft.activity) set('activity', { key: 'required' });
      break;
    case 'eligibility':
      if (!draft.eligibility) set('eligibility', { key: 'required' });
      break;
    case 'budget':
      set('budget', checkLimited('budgetPhp', parseNumber(draft.budget), true));
      set('household', checkLimited('householdSize', parseNumber(draft.household), true));
      break;
    case 'exclusions':
    case 'review':
      break;
  }
  return errors;
}

/** Every step's errors together (for the review step and the profile editor). */
export function validateAll(draft: Draft, units: UnitSystem): Errors {
  return Object.assign({}, ...STEPS.map((step) => validateStep(step, draft, units))) as Errors;
}

/** The profile a complete, valid draft describes. Throws if the draft is invalid. */
export function toProfile(draft: Draft, units: UnitSystem, now: string, completedAt = now): Profile {
  const errors = validateAll(draft, units);
  if (Object.keys(errors).length > 0) throw new Error(`Draft is invalid: ${Object.keys(errors).join(', ')}`);
  return {
    goal: draft.goal!,
    sex: draft.sex!,
    ageYears: parseNumber(draft.age)!,
    heightCm: draftHeightCm(draft, units)!,
    weightKg: draftWeightKg(draft, units)!,
    activity: draft.activity!,
    budgetPhp: parseNumber(draft.budget)!,
    householdSize: parseNumber(draft.household)!,
    exclusions: [...draft.exclusions],
    eligibility: draft.eligibility!,
    completedAt,
    updatedAt: now,
  };
}

/** A draft showing an existing profile, in the user's units (for the profile editor). */
export function fromProfile(profile: Profile, units: UnitSystem): Draft {
  const { feet, inches } = cmToFeetInches(profile.heightCm);
  return {
    goal: profile.goal,
    sex: profile.sex,
    age: String(profile.ageYears),
    heightCm: String(profile.heightCm),
    heightFeet: String(feet),
    heightInches: String(inches),
    weight: String(round1(toDisplayWeight(profile.weightKg, units))),
    activity: profile.activity,
    eligibility: profile.eligibility,
    budget: String(profile.budgetPhp),
    household: String(profile.householdSize),
    exclusions: [...profile.exclusions],
  };
}
