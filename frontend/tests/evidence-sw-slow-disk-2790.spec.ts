import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { installStats } from './alarm-stats-mocks';

// FLAKY-LOAD-2790: the service worker keeps a copy of every file it fetches (pwa/sw.ts), and the page must not wait for the copy. On a busy
// disk the page got its file only once the copy was written, so a screen whose file was still being stored stayed empty for seconds (the
// 2.77 gate: `layout-alarm-stats-2670` at its second page load, the first one the worker controls); and a copy that could not be written
// at all (no room left) failed the file itself. The REAL build and its real worker, whose Cache.put is made slow, or to fail, from here.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-sw-slow-disk-2790.spec.ts --project=desktop
const LIST = '/?design=a&skin=classic&scheme=light#/devices/building';
const STATS = '/?design=a&skin=classic&scheme=light#/investigate/incidents?view=stats';

async function controlledPage(page: Page, context: BrowserContext) {
  await page.clock.setFixedTime(new Date('2027-01-18T10:00:00Z'));
  await installStats(page);
  await page.goto(LIST); // another page: the statistics' own file is not in the worker's cache yet
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 15_000 });
  const worker = context.serviceWorkers()[0];
  expect(worker, 'the worker runs').toBeTruthy();
  return worker;
}

test.describe('the service worker\'s copies never hold the page', () => {
  test.beforeEach(({}, info) => {
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
    test.skip(info.project.name !== 'desktop', 'nothing here depends on the size');
  });

  for (const [what, how] of [['a disk that never finishes the copy', 'never'], ['no room for the copy', 'refused']] as const) {
    test(`${what}: the next screen opens`, async ({ page, context }) => {
      const worker = await controlledPage(page, context);
      await worker.evaluate((mode) => {
        const g = globalThis as unknown as { __puts: number };
        g.__puts = 0;
        Cache.prototype.put = function () {
          g.__puts += 1;
          return mode === 'never' ? new Promise<void>(() => undefined) : Promise.reject(new DOMException('no room', 'QuotaExceededError'));
        };
      }, how);
      await page.goto('about:blank');
      await page.goto(STATS);
      await expect(page.locator('sw-app investigate-incidents incident-stats').locator('[data-stats-advice]')).toBeVisible();
      expect(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the page came through the worker').toBe(true);
      expect(await worker.evaluate(() => (globalThis as unknown as { __puts: number }).__puts), 'the worker did try to keep copies').toBeGreaterThan(0);
    });
  }
});
