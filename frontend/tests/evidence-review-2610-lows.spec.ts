import { test, expect, type Page, type Route } from '@playwright/test';
import { ADMIN, installFrigate, newFrigateMock } from './frigate-mocks';

// REVIEW-2610-LOWS (docs/changes/REVIEW-2610-LOWS.md) in the browser, on the preview build:
// - L1: while the settings column's chunk (assets/settings-chrome-*.js) is in flight on the first load, its place holds an empty box of
//   the column's size, so neither the page beside it (wide) nor under it (narrow) moves when <system-nav> lands;
// - L2: the failed state's "נסו שוב" loads the chunk again without a page reload; a move to another הגדרות page asks again by itself,
//   but only until one retry failed (branch review 2620 M2), and a failed automatic retry never changes the button (L1 there); a press
//   that fails offers "רענן את הדף"; while a retry is in flight the failed state stays drawn (L2 there);
// - the bridge-key notice line has a chunk and a failed line of its own (branch review 2620 M1): a failed column does not hide the
//   notice, and a failed notice chunk shows its own line with "נסו שוב" while the column draws normally (mocked backend, a system
//   administrator, an open notice). Demo mode never fetches the notice chunk (L6 there).
//   npx playwright test tests/evidence-review-2610-lows.spec.ts --workers=1

const CHUNK = /\/assets\/settings-chrome-[\w-]{8}\.js(\?.*)?$/; // a retry asks with a fresh query (components/chunk-loader.ts)
const BANNER_CHUNK = /\/assets\/sw-bridge-key-banner-[\w-]{8}\.js(\?.*)?$/;
const FAILED = 'sw-app [data-settings-nav-failed]';
const NOTICE_FAILED = 'sw-app [data-bridge-key-failed]';
const BANNER = 'sw-app sw-bridge-key-banner [data-bridge-key-banner]';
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

/** A mocked local API session of a system administrator, with an open bridge-key notice. */
async function adminWithNotice(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installFrigate(page, newFrigateMock({ perms: ADMIN }));
  await page.route('**/api/v1/system/bridge-key/notice', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ show: true, open: 1, contacts_set: false }) }),
  );
}

test.describe('REVIEW-2610-LOWS', () => {
  test.use({ serviceWorkers: 'block' }); // the app's service worker would answer the chunks from its cache, past page.route

  test('L1: the column\'s place is held while its chunk is in flight - the page does not move when it lands', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const noticeAsks: string[] = [];
    page.on('request', (r) => {
      if (BANNER_CHUNK.test(r.url())) noticeAsks.push(r.url());
    });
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
    // branch review 2620 L6: the notice line is not for a demo session - its chunk is never asked for
    expect(noticeAsks).toEqual([]);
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

  test('L2: a move to another settings page heals by itself; the failed state stays drawn while that retry is in flight', async ({ page }) => {
    let fail = true;
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route(CHUNK, async (route) => {
      if (fail) return gone(route);
      await held;
      return route.continue();
    });
    await page.goto('/?design=a#/system/diagnostics');
    await ready(page);
    const failed = page.locator(FAILED);
    await expect(failed).toBeVisible();
    fail = false;
    await page.evaluate(() => (window.location.hash = '#/system/diagnostics?tab=backup'));
    // the retry is held in flight: the failed state is still there, the first-load box is not (no swap back and forth)
    await expect(page.locator('sw-app')).not.toHaveAttribute('data-shell-ready', '');
    await expect(failed).toBeVisible();
    await expect(page.locator(SLOT)).toHaveCount(0);
    release();
    await expect(page.locator('sw-app system-nav')).toBeVisible({ timeout: 30_000 });
    await expect(failed).toHaveCount(0);
  });

  test('L2: a failed automatic retry keeps "נסו שוב" and stops further automatic ones; a failed press offers "רענן את הדף"', async ({ page }) => {
    let asked = 0;
    await page.route(CHUNK, (route) => {
      asked++;
      return gone(route);
    });
    await page.goto('/?design=a#/system/diagnostics');
    await ready(page);
    const failed = page.locator(FAILED);
    await expect(failed).toBeVisible();
    expect(asked).toBe(1);
    // a move inside הגדרות asks once more; it fails - the button is unchanged (the user never pressed it)
    await page.evaluate(() => (window.location.hash = '#/system/diagnostics?tab=backup'));
    await expect.poll(() => asked, { timeout: 30_000 }).toBe(2);
    await ready(page);
    await expect(failed.locator('sw-button')).toHaveText('נסו שוב');
    await expect(failed).toHaveAttribute('hint', 'ייתכן שהחיבור נקטע לרגע');
    // no more automatic retries after a failed one
    await page.evaluate(() => (window.location.hash = '#/system/diagnostics?tab=support'));
    await ready(page);
    await expect(failed).toBeVisible();
    expect(asked, 'no request on the next navigation').toBe(2);
    // the press still asks; when it fails the action is the reload
    await failed.locator('sw-button').click();
    await expect(failed.locator('sw-button')).toHaveText('רענן את הדף', { timeout: 30_000 });
    await expect(failed).toHaveAttribute('hint', 'רעננו את הדף ונסו שוב');
    expect(asked).toBe(3);
  });

  test('M1: a failed column does not hide the notice; a failed notice chunk shows its own line while the column draws', async ({ page }) => {
    // the column fails, the notice loads: the notice line is there
    await adminWithNotice(page);
    await page.route(CHUNK, gone);
    await page.goto('/?design=a#/system/setup');
    await ready(page);
    await expect(page.locator(FAILED)).toBeVisible();
    await expect(page.locator(BANNER)).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(NOTICE_FAILED)).toHaveCount(0);

    // a second page: the column loads, the notice chunk answers 404 - its own failed line, then "נסו שוב" brings the line
    const p2 = await page.context().newPage(); // routing is per page (and turns the HTTP cache off): its chunks are asked afresh
    await adminWithNotice(p2);
    let noticeFails = true;
    await p2.route(BANNER_CHUNK, (route) => (noticeFails ? gone(route) : route.continue()));
    await p2.goto('/?design=a#/system/setup');
    await expect(p2.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
    await expect(p2.locator('sw-app system-nav')).toBeVisible();
    await expect(p2.locator(FAILED)).toHaveCount(0);
    const line = p2.locator(NOTICE_FAILED);
    await expect(line).toBeVisible();
    await expect(line).toHaveAttribute('heading', 'בדיקת הודעות האבטחה לא נטענה');
    await expect(line).toHaveAttribute('hint', 'ייתכן שיש הודעת אבטחה פתוחה על מפתח הגשר');
    await expect(line.locator('sw-button')).toHaveText('נסו שוב');
    noticeFails = false;
    await line.locator('sw-button').click();
    await expect(p2.locator(BANNER)).toBeVisible({ timeout: 30_000 });
    await expect(line).toHaveCount(0);
    await p2.close();

    // a third page: both fail - two independent failed states
    const p3 = await page.context().newPage();
    await adminWithNotice(p3);
    await p3.route(CHUNK, gone);
    await p3.route(BANNER_CHUNK, gone);
    await p3.goto('/?design=a#/system/setup');
    await expect(p3.locator('sw-app')).toHaveAttribute('data-shell-ready', '', { timeout: 30_000 });
    await expect(p3.locator(FAILED)).toBeVisible();
    await expect(p3.locator(FAILED)).toHaveAttribute('hint', 'ייתכן שהחיבור נקטע לרגע');
    await expect(p3.locator(NOTICE_FAILED)).toBeVisible();
    await expect(p3.locator('sw-app sw-bridge-key-banner')).toHaveCount(0);
    await p3.close();
  });
});
