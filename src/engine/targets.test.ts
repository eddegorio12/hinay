import { describe, expect, it } from 'vitest';
import { computeTargets } from './targets.ts';
import type { BodyProfile } from './types.ts';

const base: BodyProfile = {
  goal: 'lose',
  sex: 'female',
  ageYears: 30,
  heightCm: 160,
  weightKg: 60,
  activity: 'sedentary',
};
const codes = (reasons: { code: string }[]) => reasons.map((r) => r.code);

describe('computeTargets (nutrition-targets spec)', () => {
  it('Weight-loss target: female, 30 y, 160 cm, 60 kg, sedentary, lose -> 1,240 kcal', () => {
    expect(computeTargets(base).kcal).toBe(1240);
  });

  it('Maintenance target: male, 40 y, 170 cm, 70 kg, moderately active, maintain -> 2,430 kcal', () => {
    const targets = computeTargets({
      goal: 'maintain',
      sex: 'male',
      ageYears: 40,
      heightCm: 170,
      weightKg: 70,
      activity: 'moderate',
    });
    expect(targets.kcal).toBe(2430);
  });

  it('applies +10% for the gain goal and rounds to the nearest 10 kcal', () => {
    // Resting 1,289 x 1.2 x 1.1 = 1,701.5 -> 1,700.
    expect(computeTargets({ ...base, goal: 'gain' }).kcal).toBe(1700);
  });

  it('Target raised to the floor: female, 65 y, 150 cm, 45 kg, sedentary, lose -> 1,200 kcal with a reason', () => {
    const targets = computeTargets({ ...base, ageYears: 65, heightCm: 150, weightKg: 45 });
    expect(targets.kcal).toBe(1200);
    expect(targets.kcalReasons).toContainEqual({ code: 'raised-to-floor', params: { floorKcal: 1200 } });
  });

  it('uses the male and "prefer not to say" floors', () => {
    const tiny = { ...base, ageYears: 90, heightCm: 140, weightKg: 35 };
    expect(computeTargets({ ...tiny, sex: 'male' }).kcal).toBe(1500);
    expect(computeTargets({ ...tiny, sex: 'unspecified' }).kcal).toBe(1350);
  });

  it('Prefer not to say: uses the midpoint constant and says so', () => {
    const targets = computeTargets({ ...base, sex: 'unspecified', goal: 'maintain' });
    // Resting 600 + 1000 - 150 - 78 = 1,372 x 1.2 = 1,646.4 -> 1,650.
    expect(targets.kcal).toBe(1650);
    expect(codes(targets.kcalReasons)).toContain('midpoint-estimate');
  });

  it('Protein for weight loss: 60 kg, lose -> 96 g; maintain uses 1.2 g/kg', () => {
    expect(computeTargets(base).protein).toBe(96);
    expect(computeTargets({ ...base, goal: 'maintain' }).protein).toBe(72);
    expect(computeTargets({ ...base, goal: 'gain', weightKg: 70.4 }).protein).toBe(113);
  });

  it('Viewing why: names goal, activity and estimate-not-advice', () => {
    const targets = computeTargets(base);
    expect(codes(targets.kcalReasons)).toEqual([
      'energy-estimate',
      'activity-level',
      'goal-adjustment',
      'estimate-not-advice',
    ]);
    expect(targets.kcalReasons[2]).toEqual({
      code: 'goal-adjustment',
      params: { goal: 'lose', percent: -20 },
    });
    expect(codes(targets.proteinReasons)).toContain('estimate-not-advice');
  });

  it('Recomputing: identical input gives an identical result', () => {
    expect(computeTargets({ ...base })).toEqual(computeTargets({ ...base }));
  });
});
