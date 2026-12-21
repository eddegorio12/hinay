import { expect, type Page } from '@playwright/test';

/** Completes the first-launch welcome screen in English and waits for Today. */
export async function completeWelcome(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Hinay' })).toBeVisible();
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Opens settings through the header button. */
export async function openSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
}

/** Names of the IndexedDB databases on the page's origin. */
export async function databaseNames(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name ?? ''));
}

export const SECTIONS = [
  { path: '/', en: 'Today', fil: 'Ngayon' },
  { path: '/train', en: 'Train', fil: 'Ensayo' },
  { path: '/meals', en: 'Meals', fil: 'Pagkain' },
  { path: '/plan', en: 'Plan', fil: 'Plano' },
  { path: '/progress', en: 'Progress', fil: 'Progreso' },
] as const;

/** Completes meal-plan onboarding in English with a typical profile, and waits for today's meals. */
export async function completeOnboarding(page: Page, options: { budget?: string } = {}): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Set up my meal plan' }).click();
  await page.getByRole('radio', { name: 'Keep my weight' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Female' }).click();
  await page.getByLabel('Age (years)').fill('30');
  await page.getByLabel('Height (cm)').fill('157');
  await page.getByLabel('Weight (kg)').fill('55');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /Lightly active/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'No', exact: true }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Weekly food budget (₱)').fill(options.budget ?? '2000');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('checkbox', { name: 'No pork' }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Make my plan' }).click();
  await expect(page.getByRole('heading', { level: 2, name: "Today's meals" })).toBeVisible();
}
