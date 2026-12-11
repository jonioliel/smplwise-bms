import { test, expect } from '@playwright/test';

// ENTRY-DIET-2610 (docs/changes/ENTRY-DIET-2610.md) in the browser, on the preview build (demo mode, no backend):
// - the settings navigation column (screens/system-nav.ts) is no longer in the entry chunk: a הגדרות page fetches its chunk
//   (assets/settings-chrome-*.js) and draws the column once it landed; the home screen never fetches it;
// - when that chunk cannot load (an add-on update under an open tab: the old hashed chunk is gone) the column's place shows a visible
//   failed state ("נסו שוב", then "רענן את הדף" - REVIEW-2610-LOWS), the settings page itself still renders, and nothing throws.
//   npx playwright test tests/evidence-entry-diet-2610.spec.ts --workers=1

const CHUNK = /\/assets\/settings-chrome-[\w-]{8}\.js$/;

test.describe('ENTRY-DIET-2610', () => {
  test.use({ serviceWorkers: 'block' }); // the app's service worker would answer the chunk from its cache, past page.route

  test('the home screen does not fetch the settings chrome; a settings page draws the column from its chunk', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const fetched: string[] = [];
    page.on('request', (r) => {
      if (CHUNK.test(new URL(r.url()).pathname)) fetched.push(r.url());
    });
    await page.goto('/?design=a#/devices/building');
    await expect(page.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
    expect(fetched, 'the home screen never asks for the settings chrome').toEqual([]);
    await page.goto('/?design=a#/system/diagnostics');
    await expect(page.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
    const nav = page.locator('sw-app system-nav');
    await expect(nav).toBeVisible();
    expect(fetched.length, 'the settings page fetched the chunk').toBeGreaterThanOrEqual(1);
    expect(await nav.evaluate((n) => !!customElements.get('system-nav') && n.shadowRoot !== null), 'upgraded').toBe(true);
    // a wide screen draws the column with its groups; up to 1100 px it is the search row above the page
    if (info.project.name === 'desktop') await expect(page.locator('sw-app system-nav [data-settings-group-toggle]').first()).toBeVisible();
    await expect(page.locator('sw-app [data-settings-nav-failed]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a settings chrome chunk that cannot load shows its failed state in the column\'s place; the page still renders', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(CHUNK, (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' }));
    await page.goto('/?design=a#/system/diagnostics');
    await expect(page.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
    const failed = page.locator('sw-app [data-settings-nav-failed]');
    await expect(failed).toBeVisible();
    await expect(failed).toHaveAttribute('heading', 'ניווט ההגדרות לא נטען');
    // REVIEW-2610-LOWS: the first action retries the chunk without a reload; "רענן את הדף" follows a failed retry (evidence-review-2610-lows)
    await expect(failed.locator('sw-button')).toHaveText('נסו שוב');
    await expect(page.locator('sw-app system-nav')).toHaveCount(0);
    // the page itself is there, beside (wide) or under (narrow) the failed column
    const screen = page.locator('sw-app main > .screen[data-settings] > :not(.settings-nav-failed)').first();
    await expect(screen).toBeVisible();
    const [f, s] = await Promise.all([failed.boundingBox(), screen.boundingBox()]);
    if (info.project.name === 'desktop') {
      expect(Math.round(f!.width), 'the failed state keeps the column width').toBe(236);
      expect(s!.width, 'the page keeps the rest of the row').toBeGreaterThan(600);
    } else expect(s!.y, 'narrow: the page is under the failed line').toBeGreaterThanOrEqual(f!.y + f!.height - 1);
    await page.screenshot({ path: info.outputPath(`settings-nav-failed-${info.project.name}.png`) });
    expect(errors).toEqual([]);
  });
});
