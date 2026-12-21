import { getPriceOverrides, type PlanRecord } from '@/data';
import type { PlannedMeal } from '@/engine';
import type { Profile } from '@/lib/profile';
import { loadCatalog } from './catalog';
import { createPlan } from './generate';
import { todayIso } from './today';

/**
 * Makes and saves a plan starting today for an eligible profile, using the
 * current collection and the user's prices. Pass the current plan's meals as
 * `avoid` when regenerating, so the new week differs where it can.
 */
export async function planForProfile(
  profile: Profile,
  options: { avoid?: readonly Pick<PlannedMeal, 'day' | 'slot' | 'recipeId'>[]; today?: string } = {},
): Promise<PlanRecord> {
  const [module, overrides] = await Promise.all([loadCatalog(), getPriceOverrides()]);
  return createPlan({
    profile,
    module,
    overrides,
    startDate: options.today ?? todayIso(),
    avoid: options.avoid,
  });
}
