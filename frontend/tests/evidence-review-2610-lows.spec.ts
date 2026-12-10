import { test, expect, type Page, type Route } from '@playwright/test';
import { ADMIN, installFrigate, newFrigateMock } from './frigate-mocks';

// REVIEW-2610-LOWS (docs/changes/REVIEW-2610-LOWS.md) in the browser, on the preview build:
// - L1: while the settings column's chunk (assets/settings-chrome-*.js) is in flight, its place holds an empty box of the column's size,
//   so neither the page beside it (wide) nor under it (narrow) moves when <system-nav> lands;
// - L2: the failed state's "נסו שוב" loads the chunk again without a page reload; a move to another הגדרות page asks again by itself;
//   a retry that fails again offers "רענן את הדף";
// - L2: the bridge-key notice line has a chunk of its own, so it stays visible when the column did not load (mocked backend, a system
//   administrator, an open notice), and the failed state says so when the notice could not load either.
//   npx playwright test tests/evidence-review-2610-lows.spec.ts --workers=1

const CHUNK = /\/assets\/settings-chrome-[\w-]{8}\.js(\?.*)?$/; // a retry asks with a fresh query (components/chunk-loader.ts)
const BANNER_CHUNK = /\/assets\/sw-bridge-key-banner-[\w-]{8}\.js(\?.*)?$/;
const FAILED = 'sw-app [data-settings-nav-failed]';
const SLOT = 'sw-app main > .screen[data-settings] > [data-settings-nav-slot]';
const PAGE = 'sw-app main > .screen[data-settings] > :not(system-nav):not(.settings-nav-failed):not(.settings-nav-slot)';
const gone = (route: Route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' });

async function ready(page: Page) {
  await expect(page.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
}

/** A box's position and size, rounded; read after two animation frames so the layout settled. */
async function box(page: Page, sel: string) {
  return page.locator(sel).first().evaluate(
    (el) =>
      new Promise<{ x: number; y: number; w: number; h: number }>((res) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const r = el.getBoundingClientRect();
            res({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
          }),
        ),
      ),
  );
}

test.describe('REVIEW-2610-LOWS', () => {
  test.use({ serviceWorkers: 'block' }); // the app's service worker would answer the chunks from its cache, past page.route

  test('L1: the column\'s place is held while its chunk is in flight - the page does not move when it lands', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route(CHUNK, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/?design=a#/system/diagnostics');
    const slot = page.locator(SLOT);
    await expect(slot).toHaveCount(1, { timeout: 30_000 });
    await expect(slot).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator(PAGE).first()).toBeVisible({ timeout: 30_000 });
    // not ready while the column is in flight
    await expect(page.locator('sw-app')).not.toHaveAttribute('data-shell-ready', '');
    const s = await box(page, SLOT);
    const before = await box(page, PAGE);
    release();
    await ready(page);
    await expect(page.locator('sw-app system-nav')).toBeVisible();
    await expect(slot).toHaveCount(0);
    const nav = await box(page, 'sw-app system-nav');
    const after = await box(page, PAGE);
    if (info.project.name === 'desktop') {
      expect(s.w, 'the box has the column width').toBe(236);
      expect(nav.w).toBe(236);
      expect(after.x, 'the page keeps its start').toBe(before.x);
      expect(after.w, 'the page keeps its width').toBe(before.w);
    } else {
      expect(Math.abs(nav.h - s.h), `the box has the search row height (${s.h} vs ${nav.h})`).toBeLessThanOrEqual(1);
      expect(Math.abs(after.y - before.y), `the page keeps its top (${before.y} -> ${after.y})`).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
  });

  test('L2: "נסו שוב" loads the column again without a page reload', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let fail = true;
    await page.route(CHUNK, (route) => (fail ? gone(route) : route.continue()));
    await page.goto('/?design=a#/system/diagnostics');
    await ready(page);
    const failed = page.locator(FAILED);
    await expect(failed).toBeVisible();
    await expect(failed).toHaveAttribute('heading', 'ניווט ההגדרות לא נטען');
    await expect(failed).toHaveAttribute('hint', 'ייתכן שהחיבור נקטע לרגע');
    await expect(failed.locator('sw-button')).toHaveText('נסו שוב');
    await page.evaluate(() => ((window as unknown as { __sameDoc: number }).__sameDoc = 1));
    fail = false;
    await failed.locator('sw-button').click();
    await expect(page.locator('sw-app system-nav')).toBeVisible({ timeout: 30_000 });
    await expect(failed).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __sameDoc?: number }).__sameDoc), 'no page reload').toBe(1);
    expect(errors).toEqual([]);
  });

  test('L2: a retry that fails again offers "רענן את הדף"; a move to another settings page asks again by itself', async ({ page }) => {
    let fail = true;
    let asked = 0;
    await page.route(CHUNK, (route) => {
      asked++;
      return fail ? gone(route) : route.continue();
    });
    await page.goto('/?design=a#/system/diagnostics');
    await ready(page);
    const failed = page.locator(FAILED);
    await failed.locator('sw-button').click();
    await expect(failed.locator('sw-button')).toHaveText('רענן את הדף', { timeout: 30_000 });
    await expect(failed).toHaveAttribute('hint', 'רעננו את הדף ונסו שוב');
    const n = asked;
    expect(n, 'the press asked for the chunk again').toBeGreaterThanOrEqual(2);
    // the network is back: moving to another settings page asks once more, and the column arrives without a press or a reload
    fail = false;
    await page.evaluate(() => (window.location.hash = '#/system/diagnostics?tab=backup'));
    await expect(page.locator('sw-app system-nav')).toBeVisible({ timeout: 30_000 });
    await expect(failed).toHaveCount(0);
    expect(asked).toBeGreaterThan(n);
  });

  test('L2: the bridge-key notice stays visible when the column did not load, and the failed state says when it could not load either', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFrigate(page, newFrigateMock({ perms: ADMIN }));
    await page.route('**/api/v1/system/bridge-key/notice', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ show: true, open: 1, contacts_set: false }) }),
    );
    let bannerFails = false;
    await page.route(CHUNK, gone);
    await page.route(BANNER_CHUNK, (route) => (bannerFails ? gone(route) : route.continue()));
    await page.goto('/?design=a#/system/setup');
    await ready(page);
    const failed = page.locator(FAILED);
    await expect(failed).toBeVisible();
    await expect(page.locator('sw-app sw-bridge-key-banner [data-bridge-key-banner]')).toBeVisible({ timeout: 20_000 });
    await expect(failed).toHaveAttribute('hint', 'ייתכן שהחיבור נקטע לרגע');
    // a second page: both chunks fail - the failed state names the hidden notice
    const p2 = await page.context().newPage(); // routing is per page (and turns the HTTP cache off): its chunks are asked afresh
    await p2.emulateMedia({ reducedMotion: 'reduce' });
    await installFrigate(p2, newFrigateMock({ perms: ADMIN }));
    await p2.route('**/api/v1/system/bridge-key/notice', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ show: true, open: 1, contacts_set: false }) }),
    );
    bannerFails = true;
    await p2.route(CHUNK, gone);
    await p2.route(BANNER_CHUNK, gone);
    await p2.goto('/?design=a#/system/setup');
    await expect(p2.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
    const f2 = p2.locator(FAILED);
    await expect(f2).toBeVisible();
    await expect(f2).toHaveAttribute('hint', 'ייתכן שהחיבור נקטע לרגע. הודעות האבטחה של ההגדרות לא מוצגות עד שהניווט ייטען.');
    await expect(p2.locator('sw-app sw-bridge-key-banner')).toHaveCount(0);
    await p2.close();
  });
});
