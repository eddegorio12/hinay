/**
 * The user's planning profile (user-profile spec): what onboarding collects
 * and the data layer stores. Shared by onboarding validation, the profile
 * editor and storage schemas. Measurements are metric; budgets are whole pesos.
 */
import { EXCLUSIONS, type Activity, type BodyProfile, type Exclusion, type Goal, type Sex } from '@/engine';

export const GOALS = ['lose', 'maintain', 'gain'] as const satisfies readonly Goal[];
export const SEXES = ['female', 'male', 'unspecified'] as const satisfies readonly Sex[];
export const ACTIVITIES = ['sedentary', 'light', 'moderate', 'very'] as const satisfies readonly Activity[];
export const ELIGIBILITY = ['eligible', 'ineligible'] as const;
export type Eligibility = (typeof ELIGIBILITY)[number];
export { EXCLUSIONS, type Exclusion };

/** Accepted ranges (inclusive) for each numeric profile value. */
export const PROFILE_LIMITS = {
  ageYears: { min: 18, max: 100 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 300 },
  budgetPhp: { min: 1, max: 100_000 },
  householdSize: { min: 1, max: 10 },
} as const;

export type LimitedField = keyof typeof PROFILE_LIMITS;

/** The values that shape targets and plans. */
export interface PlanningProfile extends BodyProfile {
  /** Weekly food budget for the household, in whole pesos. */
  budgetPhp: number;
  householdSize: number;
  exclusions: Exclusion[];
}

export interface Profile extends PlanningProfile {
  /**
   * "ineligible" when the user reported pregnancy, breastfeeding or a medical
   * condition affecting diet: no targets or plans are made.
   */
  eligibility: Eligibility;
  /** ISO timestamp when onboarding was confirmed. */
  completedAt: string;
  /** ISO timestamp of the last edit. */
  updatedAt: string;
}

export function isWithinLimit(field: LimitedField, value: number): boolean {
  const { min, max } = PROFILE_LIMITS[field];
  const whole = field === 'ageYears' || field === 'budgetPhp' || field === 'householdSize';
  return Number.isFinite(value) && value >= min && value <= max && (!whole || Number.isInteger(value));
}

/** The planning-relevant part of a profile, in a stable shape for snapshots and comparisons. */
export function planningProfileOf(profile: PlanningProfile): PlanningProfile {
  return {
    goal: profile.goal,
    sex: profile.sex,
    ageYears: profile.ageYears,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    activity: profile.activity,
    budgetPhp: profile.budgetPhp,
    householdSize: profile.householdSize,
    exclusions: [...profile.exclusions].sort(),
  };
}

/** True when a change between two profiles could change the plan (user-profile spec, "Editing the profile"). */
export function planningProfileChanged(a: PlanningProfile, b: PlanningProfile): boolean {
  return JSON.stringify(planningProfileOf(a)) !== JSON.stringify(planningProfileOf(b));
}
