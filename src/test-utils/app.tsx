/**
 * Test helpers for screens: the real app routes in a memory router, with i18n,
 * toasts and a seeded data layer. Test-only; not part of the app bundle.
 */
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/routes';
import { getPriceOverrides, saveProfile, setMeta, type PlanRecord } from '@/data';
import { resetDataLayer } from '@/data/test-helpers';
import { addDays } from '@/engine';
import { loadCatalog } from '@/features/meal-plan/catalog';
import { createPlan } from '@/features/meal-plan/generate';
import { todayIso } from '@/features/meal-plan/today';
import { initI18n, loadNamespaces } from '@/lib/i18n';
import type { Language } from '@/lib/preferences';
import type { Profile } from '@/lib/profile';
import { ToastProvider } from '@/ui';

export const PROFILE: Profile = {
  goal: 'maintain',
  sex: 'male',
  ageYears: 35,
  heightCm: 168,
  weightKg: 68,
  activity: 'moderate',
  budgetPhp: 2500,
  householdSize: 1,
  exclusions: [],
  eligibility: 'eligible',
  completedAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
};

/** A fresh data layer with the welcome screen already completed. */
export async function freshApp(language: Language = 'en'): Promise<void> {
  await resetDataLayer();
  await initI18n(language);
  await loadNamespaces(['plan', 'reasons']);
  await setMeta('welcomeCompletedAt', '2026-12-01T09:00:00.000Z');
}

/** Saves a profile and a plan made from the real catalog, starting `daysAgo` days before today. */
export async function seedPlan(
  profile: Partial<Profile> = {},
  options: { daysAgo?: number; seed?: number } = {},
): Promise<{ profile: Profile; record: PlanRecord }> {
  const saved = await saveProfile({ ...PROFILE, ...profile });
  const record = await createPlan({
    profile: saved,
    module: await loadCatalog(),
    overrides: await getPriceOverrides(),
    startDate: addDays(todayIso(), -(options.daysAgo ?? 0)),
    seed: options.seed ?? 42,
  });
  return { profile: saved, record };
}

export function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <ToastProvider announceLabel="Notification" regionLabel="Notifications" closeLabel="Close">
      <RouterProvider router={router} />
    </ToastProvider>,
  );
  return { router, ...view };
}
