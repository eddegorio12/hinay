import { expect, type Page } from '@playwright/test';

/** Completes the first-launch welcome screen in English and waits for Today. */
export async function completeWelcome(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Forma' })).toBeVisible();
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
