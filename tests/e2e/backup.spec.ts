import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { completeWelcome, openSettings } from './helpers';

const PASSPHRASE = 'correct horse battery';

async function exportBackup(page: Page, passphrase = PASSPHRASE): Promise<string> {
  await page.getByRole('button', { name: 'Create backup' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Passphrase', { exact: true }).fill(passphrase);
  await dialog.getByLabel('Enter the passphrase again').fill(passphrase);
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Create backup' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^hinay-backup-\d{4}-\d{2}-\d{2}\.hinay$/);
  return (await file.path())!;
}

async function chooseRestoreFile(page: Page, path: string) {
  await page.getByTestId('restore-file-input').setInputFiles(path);
}

test.beforeEach(async ({ page }) => {
  await completeWelcome(page);
  await openSettings(page);
});

test('export validates the passphrase', async ({ page }) => {
  await page.getByRole('button', { name: 'Create backup' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText("can't recover this passphrase");

  await dialog.getByLabel('Passphrase', { exact: true }).fill('short');
  await dialog.getByLabel('Enter the passphrase again').fill('short');
  await dialog.getByRole('button', { name: 'Create backup' }).click();
  await expect(dialog.getByRole('alert')).toContainText('at least 8 characters');

  await dialog.getByLabel('Passphrase', { exact: true }).fill('long enough one');
  await dialog.getByLabel('Enter the passphrase again').fill('long enough two');
  await dialog.getByRole('button', { name: 'Create backup' }).click();
  await expect(dialog.getByRole('alert')).toContainText("don't match");
});

test('export saves an encrypted file and records the backup date', async ({ page }) => {
  const path = await exportBackup(page);
  const text = readFileSync(path, 'utf8');
  expect(text.split('\n')[0]).toContain('"format":"hinay-backup"');
  expect(text).not.toContain('lime');
  await expect(page.getByTestId('last-backup')).toContainText('Last backup:');
});

test('restore replaces current data after confirmation', async ({ page }) => {
  const path = await exportBackup(page);
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();

  await chooseRestoreFile(page, path);
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('replaces all Hinay data');
  await confirm.getByRole('button', { name: 'Replace my data' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Enter the passphrase for this backup').fill(PASSPHRASE);
  await dialog.getByRole('button', { name: 'Restore from backup' }).click();
  await expect(page.getByText('Your data has been restored.').first()).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Match device' })).toBeChecked();
});

test('a wrong passphrase leaves data unchanged', async ({ page }) => {
  const path = await exportBackup(page);
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();

  await chooseRestoreFile(page, path);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace my data' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Enter the passphrase for this backup').fill('not the passphrase');
  await dialog.getByRole('button', { name: 'Restore from backup' }).click();
  await expect(dialog.getByRole('alert')).toContainText('passphrase is incorrect');

  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('a file that is not a Hinay backup is rejected without changes', async ({ page }, testInfo) => {
  const path = testInfo.outputPath('notes.hinay');
  writeFileSync(path, 'just some notes');
  await chooseRestoreFile(page, path);
  await expect(page.getByRole('alert')).toContainText("isn't a Hinay backup");
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('delete all data can be cancelled', async ({ page }) => {
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
  await page.getByRole('button', { name: 'Delete all data' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText("can't be undone");
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('delete all data erases everything and returns to welcome', async ({ page }) => {
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Back up first' })).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete everything' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Hinay' })).toBeVisible();
  // The reloaded app opens a fresh, empty database; the old data must be gone.
  // (src/data/backup.test.ts proves the database itself is deleted.)
  const welcomeMarker = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const request = indexedDB.open('hinay');
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('meta')) return resolve(0);
          const count = db.transaction('meta').objectStore('meta').get('welcomeCompletedAt');
          count.onsuccess = () => resolve(count.result ? 1 : 0);
        };
        request.onerror = () => resolve(0);
      }),
  );
  expect(welcomeMarker).toBe(0);
  // The old theme choice is gone; the fresh app writes only the default back.
  expect(await page.evaluate(() => localStorage.getItem('hinay.theme'))).not.toContain('"light"');
});
