import { useMemo } from 'react';
import {
  useCurrentPlan,
  useGroceryChecks,
  usePriceOverrides,
  useProfile,
  type PlanRecord,
  type PriceOverrideRecord,
} from '@/data';
import type { GroceryList, PriceTable } from '@/engine';
import type { CatalogModule } from '@/lib/catalog-types';
import type { Profile } from '@/lib/profile';
import { useCatalog } from './catalog';
import { todayIso } from './today';
import { groceryFor, planFlags, pricesForPlan, type PlanFlags } from './view';

export type MealPlanView =
  | { status: 'loading' }
  | { status: 'no-profile' }
  | { status: 'ineligible'; profile: Profile }
  | { status: 'no-plan'; profile: Profile }
  | {
      status: 'ready';
      profile: Profile | null;
      record: PlanRecord;
      prices: PriceTable;
      grocery: GroceryList;
      flags: PlanFlags;
      checks: Record<string, boolean>;
      overrides: PriceOverrideRecord[];
      catalog: CatalogModule | null;
      today: string;
    };

/** Everything the Today, Meals, Plan and grocery screens need, kept live. */
export function useMealPlan(today: string = todayIso()): MealPlanView {
  const profile = useProfile();
  const plan = useCurrentPlan(today);
  const overrides = usePriceOverrides();
  const checks = useGroceryChecks(plan.value?.id);
  const { catalog } = useCatalog();

  const derived = useMemo(() => {
    const record = plan.value;
    if (!record) return null;
    const prices = pricesForPlan(record, catalog?.referencePrices ?? null, overrides.value);
    const grocery = groceryFor(record, prices);
    const flags = planFlags(record, grocery, profile.value, catalog?.contentVersion ?? null, today);
    return { record, prices, grocery, flags };
  }, [plan.value, catalog, overrides.value, profile.value, today]);

  if (profile.isLoading || plan.isLoading || overrides.isLoading) return { status: 'loading' };
  if (!profile.value && !derived) return { status: 'no-profile' };
  if (profile.value?.eligibility === 'ineligible') return { status: 'ineligible', profile: profile.value };
  if (!derived) return { status: 'no-plan', profile: profile.value! };
  return {
    status: 'ready',
    profile: profile.value,
    ...derived,
    checks: checks.value,
    overrides: overrides.value,
    catalog,
    today,
  };
}
