/**
 * Daily energy and protein targets (nutrition-targets spec).
 *
 * Energy: Mifflin-St Jeor resting estimate x activity factor, adjusted for the
 * goal, rounded to the nearest 10 kcal and never below the safety floor.
 * Protein: grams per kg of body weight by goal.
 */
import type { Reason } from './reasons.ts';
import type { Activity, BodyProfile, Goal, Sex, Targets } from './types.ts';

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
};

/** Goal adjustment applied to maintenance energy, in percent. */
export const GOAL_ADJUSTMENT_PCT: Record<Goal, number> = { lose: -20, maintain: 0, gain: 10 };

/** Sex constant of the Mifflin-St Jeor equation; "unspecified" uses the midpoint. */
const SEX_CONSTANT: Record<Sex, number> = { male: 5, female: -161, unspecified: (5 - 161) / 2 };

/** The lowest daily energy Hinay will plan for. */
export const ENERGY_FLOOR_KCAL: Record<Sex, number> = { female: 1200, male: 1500, unspecified: 1350 };

export const PROTEIN_G_PER_KG: Record<Goal, number> = { lose: 1.6, maintain: 1.2, gain: 1.6 };

export function restingEnergy(
  profile: Pick<BodyProfile, 'sex' | 'ageYears' | 'heightCm' | 'weightKg'>,
): number {
  return 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.ageYears + SEX_CONSTANT[profile.sex];
}

export function computeTargets(profile: BodyProfile): Targets {
  const resting = restingEnergy(profile);
  const factor = ACTIVITY_FACTORS[profile.activity];
  const adjustment = GOAL_ADJUSTMENT_PCT[profile.goal];
  const estimated = Math.round((resting * factor * (1 + adjustment / 100)) / 10) * 10;
  const floor = ENERGY_FLOOR_KCAL[profile.sex];

  const kcalReasons: Reason[] = [
    { code: 'energy-estimate', params: { restingKcal: Math.round(resting) } },
    { code: 'activity-level', params: { activity: profile.activity, factor } },
    { code: 'goal-adjustment', params: { goal: profile.goal, percent: adjustment } },
  ];
  if (profile.sex === 'unspecified') kcalReasons.push({ code: 'midpoint-estimate', params: {} });
  if (estimated < floor) kcalReasons.push({ code: 'raised-to-floor', params: { floorKcal: floor } });
  kcalReasons.push({ code: 'estimate-not-advice', params: {} });

  const gramsPerKg = PROTEIN_G_PER_KG[profile.goal];
  return {
    kcal: Math.max(estimated, floor),
    protein: Math.round(gramsPerKg * profile.weightKg),
    kcalReasons,
    proteinReasons: [
      { code: 'protein-per-kg', params: { gramsPerKg, weightKg: profile.weightKg } },
      { code: 'estimate-not-advice', params: {} },
    ],
  };
}
