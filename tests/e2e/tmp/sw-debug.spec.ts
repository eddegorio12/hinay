import { expect, test } from '@playwright/test';
import { completeWelcome } from '../helpers';
test('debug sw update', async ({ page, context }) => {
  await completeWelcome(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  let routed = 0;
  context.on('request', (r) => {
    if (r.url().includes('sw.js')) console.log('request seen', r.url(), r.serviceWorker() ? 'from-sw' : '');
  });
  await context.route('**/sw.js', async (route) => {
    routed++;
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()) + '\n// next\n' });
  });
  const state = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.update();
    await new Promise((r) => setTimeout(r, 3000));
    return { waiting: Boolean(reg?.waiting), installing: Boolean(reg?.installing) };
  });
  console.log('routed', routed, JSON.stringify(state));
});
