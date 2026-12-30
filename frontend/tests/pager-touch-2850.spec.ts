import { expect, test } from '@playwright/test';
import { EL, open } from './electricity-ui';
import { SKINS_UNDER_TEST } from './helpers/frozen-skins';

// PAGER-TOUCH-2850: the keys that turn the pages of a list (sw-pager, one component for every list) are 44 px where a finger is likely, and never under 32 px
// for a mouse, in every skin, and they take no more room than the keys that are drawn. The list of the electricity bills stands for all of them. Needs the Vite DEV server (the electricity harness page).
//   npx playwright test tests/pager-touch-2850.spec.ts --project=desktop

const WINDOWS = [
  { name: 'a mouse, a wide window', least: 32, use: { viewport: { width: 1280, height: 700 } } },
  { name: 'a mouse, a window as narrow as a tablet', least: 44, use: { viewport: { width: 1024, height: 600 } } },
  { name: 'a finger, a tablet', least: 44, use: { viewport: { width: 1024, height: 600 }, hasTouch: true, isMobile: true } },
  { name: 'a finger, a wide screen', least: 44, use: { viewport: { width: 1280, height: 700 }, hasTouch: true, isMobile: true } },
] as const;

for (const w of WINDOWS) {
  test.describe(w.name, () => {
    test.use(w.use);
    test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'its own windows'));
    for (const skin of SKINS_UNDER_TEST) {
      test(`the keys are at least ${w.least} px and turn the page [${skin}]`, async ({ page }) => {
        await open(page, `${EL}/bills`, { skin, scheme: 'light' });
        const pager = page.locator('[data-bill-pager]');
        const next = pager.locator('[data-pager-next]');
        await expect(pager.locator('[data-pager-at]')).toHaveText(/^1 \/ \d+$/);
        for (const key of [next, pager.locator('[data-pager-prev]')]) {
          const b = (await key.boundingBox())!;
          expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(w.least - 0.5);
        }
        // the room of the pager is the room of the keys that are drawn, and not of what is pressed: the row it stands in is not made higher
        const drawn = await pager.locator('.key').first().evaluate((el) => (el as HTMLElement).offsetHeight);
        expect(drawn).toBeLessThanOrEqual(40);
        expect(await pager.evaluate((el) => (el as HTMLElement).offsetHeight)).toBeLessThanOrEqual(drawn + 1);
        // what is pressed does not go below the pager or out at its sides, where a list that ends with it would be cut off, and the two keys do not meet
        const out = await pager.evaluate((el) => {
          const p = el.getBoundingClientRect(), b = [...el.shadowRoot!.querySelectorAll('button')].map((x) => x.getBoundingClientRect());
          const [l, r] = b.sort((x, y) => x.left - y.left) as [DOMRect, DOMRect];
          return [Math.max(l.bottom, r.bottom) - p.bottom, p.left - l.left, r.right - p.right, l.right - r.left].map((n) => Math.round(n * 10) / 10);
        });
        for (const n of out) expect(n).toBeLessThanOrEqual(0.5);
        await next.click();
        await expect(pager.locator('[data-pager-at]')).toHaveText(/^2 \/ \d+$/);
      });
    }
  });
}
