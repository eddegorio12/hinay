/**
 * Reasons are codes with parameters, never sentences: the engine cannot depend
 * on i18n. The UI turns each code into a translated message (locales/<lang>/reasons.json)
 * and resolves ids to names from the catalog. See design.md, decision 3.
 */

export type Reason =
  // Targets
  | { code: 'energy-estimate'; params: { restingKcal: number } }
  | { code: 'activity-level'; params: { activity: string; factor: number } }
  | { code: 'goal-adjustment'; params: { goal: string; percent: number } }
  | { code: 'midpoint-estimate'; params: Record<string, never> }
  | { code: 'raised-to-floor'; params: { floorKcal: number } }
  | { code: 'protein-per-kg'; params: { gramsPerKg: number; weightKg: number } }
  | { code: 'estimate-not-advice'; params: Record<string, never> }
  // Meals
  | { code: 'protein-fit'; params: { protein: number } }
  | { code: 'energy-fit'; params: { kcal: number } }
  | { code: 'low-cost'; params: { centavos: number } }
  | { code: 'shares-ingredient'; params: { ingredientId: string } }
  | { code: 'cooked-for-leftovers'; params: Record<string, never> }
  | { code: 'leftovers'; params: { fromDay: number } }
  | { code: 'limited-variety'; params: Record<string, never> }
  | { code: 'budget-swap'; params: Record<string, never> };

export type ReasonCode = Reason['code'];

/** Every reason code, for translation-coverage checks. */
export const REASON_CODES: readonly ReasonCode[] = [
  'energy-estimate',
  'activity-level',
  'goal-adjustment',
  'midpoint-estimate',
  'raised-to-floor',
  'protein-per-kg',
  'estimate-not-advice',
  'protein-fit',
  'energy-fit',
  'low-cost',
  'shares-ingredient',
  'cooked-for-leftovers',
  'leftovers',
  'limited-variety',
  'budget-swap',
];
