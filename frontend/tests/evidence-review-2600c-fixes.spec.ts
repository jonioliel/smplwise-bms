import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// XBROWSER-FIX-2620 (cross-browser run H1): the app's service worker answers requests past page.route in WebKit and Firefox (every
// mocked API answer was bypassed there); these specs mock the API, so the worker is kept out (Chromium passes either way).
test.use({ serviceWorkers: 'block' });

// REVIEW-2600C-FIXES (docs/changes/REVIEW-2600C-FIXES.md; review private/planning/review_2600c.md) in the browser, on the preview build:
// - M4: the wall toolbar's full-wall key, kiosk key and pager arrows keep their 38 px drawn key but are 44 px hit boxes (the product's touch
//   rule; before: 38 x 38 buttons); the title row is not moved by it (the negative margin keeps the layout footprint at 38).
// - M3: a notification detail whose chunk cannot load (an add-on update under an open tab: the old hashed chunk is gone) shows a visible
//   failed state with "רענן את הדף", not an empty pane; no uncaught error.
// The "איך מגדירים?" failure (M2) is in evidence-recorder-push-help-2600.spec.ts.
//   npx playwright test tests/evidence-review-2600c-fixes.spec.ts --workers=1

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

async function openWall(page: Page, count: string, cams = 16) {
  await page.addInitScript((c) => {
    localStorage.setItem('sw.wall.count', c);
    localStorage.removeItem('sw.wall.cols');
    localStorage.removeItem('sw.wall.recorder');
  }, count);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = ['video.live'];
      return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (p === 'cameras') {
      const cameras = Array.from({ length: cams }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: `r${(i % 2) + 1}`, channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true,
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מלונית' }, { id: 'r2', name: 'לובי' }], can_sync: false, media: {} });
    }
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 32, 'media.wall_profile': 'main', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-09T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/wall');
  await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

// CAMWALL-REDESIGN-2630: the kiosk key moved into "עוד"; the "עוד" key (beside the full-wall key) is measured in its place
const KEYS = ['[data-wall-full-open]', '[data-wall-more]', '[data-wall-pager][data-place="toolbar"] [data-wall-page-prev]', '[data-wall-pager][data-place="toolbar"] [data-wall-page-next]'];

/** Each key: its hit box (the button), its drawn key (::before), and whether a point inside the hit box but outside the drawn key hits it. */
async function keyBoxes(page: Page) {
  const out: { sel: string; w: number; h: number; drawnW: number; drawnH: number; edgeHit: boolean; misses: string[] }[] = [];
  for (const sel of KEYS) {
    const el = page.locator(`live-wall ${sel}`).first();
    await expect(el, sel).toBeVisible();
    out.push({
      sel,
      ...(await el.evaluate((b) => {
        const r = b.getBoundingClientRect();
        const before = getComputedStyle(b, '::before');
        // 1 px inside the hit box's top edge and its end edge (the middle of each): outside the 38 px drawn key, still the button
        const root = b.getRootNode() as Document | ShadowRoot;
        const misses: string[] = [];
        for (const [x, y] of [[r.left + r.width / 2, r.top + 1], [r.right - 1, r.top + r.height / 2], [r.left + 1, r.top + r.height / 2]]) {
          const at = root.elementFromPoint(x, y);
          if (at !== b && !b.contains(at)) misses.push(`${Math.round(x)},${Math.round(y)}: ${at ? `${at.tagName.toLowerCase()}.${at.className}` : 'nothing'}`);
        }
        return { w: r.width, h: r.height, drawnW: parseFloat(before.width), drawnH: parseFloat(before.height), edgeHit: misses.length === 0, misses };
      })),
    });
  }
  return out;
}

for (const coarse of [false, true]) {
  test.describe(`M4: the wall keys are 44 px hit boxes around a 38 px key${coarse ? ' (a touch tablet)' : ''}`, () => {
    if (coarse) test.use({ hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 } });
    test(`the full-wall, "עוד" and pager keys${coarse ? ', coarse pointer' : ''}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own sizes');
      if (!coarse) await page.setViewportSize({ width: 1440, height: 900 });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await openWall(page, '12', 48); // CAMWALL-REDESIGN-2630: 12 is a density key (an older 4 shows 12)
      await expect(page.locator('live-wall [data-wall-pager][data-place="toolbar"] [data-wall-page]')).toHaveText(coarse ? '1 / 4' : 'עמוד 1 מתוך 4'); // CAMWALL-REDESIGN-2630: below 1280 px the toolbar's pager is short
      if (coarse) expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'the coarse pointer is emulated').toBe(true);
      const ks = await keyBoxes(page);
      for (const k of ks) {
        expect(k.w, `${k.sel} hit width ${JSON.stringify(k)}`).toBeGreaterThanOrEqual(44);
        expect(k.h, `${k.sel} hit height`).toBeGreaterThanOrEqual(44);
        expect(Math.abs(k.drawnW - 38), `${k.sel} drawn width`).toBeLessThanOrEqual(0.5);
        expect(Math.abs(k.drawnH - 38), `${k.sel} drawn height`).toBeLessThanOrEqual(0.5);
        expect(k.edgeHit, `${k.sel}: the ring between the drawn key and the hit box is the button's ${k.misses.join(' | ')}`).toBe(true);
      }
      // the drawn key keeps its look: the full-wall key has its frame on the ::before, the button itself draws nothing
      const look = await page.locator('live-wall [data-wall-full-open]').evaluate((b) => {
        const s = getComputedStyle(b);
        const p = getComputedStyle(b, '::before');
        return { bg: s.backgroundColor, border: s.borderTopWidth, pBorder: p.borderTopWidth, pBg: p.backgroundColor };
      });
      expect(look.bg).toBe('rgba(0, 0, 0, 0)');
      expect(look.border).toBe('0px');
      expect(parseFloat(look.pBorder)).toBeGreaterThan(0);
      expect(look.pBg).not.toBe('rgba(0, 0, 0, 0)');
      // two neighbouring keys' hit boxes do not overlap (the "עוד" key precedes the full-wall key)
      const [full, kiosk] = await Promise.all(['[data-wall-full-open]', '[data-wall-more]'].map((s) => page.locator(`live-wall ${s}`).first().boundingBox()));
      const [a, b] = [full!, kiosk!].sort((x, y) => x.x - y.x);
      expect(b.x, 'no overlap').toBeGreaterThanOrEqual(a.x + a.width - 0.5);
      // the pager still turns the page with a press
      await page.locator('live-wall [data-wall-pager][data-place="toolbar"] [data-wall-page-next]').click();
      await expect(page.locator('live-wall [data-wall-pager][data-place="toolbar"] [data-wall-page]')).toHaveText(coarse ? '2 / 4' : 'עמוד 2 מתוך 4'); // CAMWALL-REDESIGN-2630: below 1280 px the toolbar's pager is short
      // the keyboard ring sits on the drawn key
      await page.locator('live-wall [data-wall-full-open]').focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      const ring = await page.locator('live-wall [data-wall-full-open]').evaluate((b) => ({ own: getComputedStyle(b).outlineStyle, drawn: getComputedStyle(b, '::before').outlineStyle, fv: b.matches(':focus-visible') }));
      if (ring.fv) expect(ring).toEqual({ own: 'none', drawn: 'solid', fv: true });
      await settle(page);
      expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight), 'no page scroll').toBeLessThanOrEqual(1);
      expect(errors).toEqual([]);
    });
  });
}

test.describe('M3', () => {
  test.use({ serviceWorkers: 'block' }); // the app's service worker would answer the chunk from its cache, past page.route
  test('M3: a notification detail whose chunk cannot load shows "רענן את הדף", not an empty pane', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // an add-on update under an open tab: the old hashed chunk of the detail is gone
    await page.route(/\/assets\/notify-detail-[\w-]{8}\.js$/, (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' }));
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('sw-notify-mock', JSON.stringify({}));
        localStorage.removeItem('sw.nav.order');
      } catch {
        /* storage unavailable */
      }
    });
    await page.goto('about:blank');
    await page.goto('/?design=a#/devices/building');
    await page.waitForSelector('sw-app');
    await page.locator(phone ? 'sw-app [data-nav-me]' : 'sw-app [data-profile-menu]').click();
    await page.locator('sw-app sw-user-menu [data-menu-alerts]').click();
    const center = page.locator('sw-app notify-center');
    await expect(center).toHaveAttribute('open', '');
    await center.locator('notify-row [data-notify-row="ntf-001"] [data-row-open]').click();
    const failed = center.locator('[data-detail-chunk-failed]');
    await expect(failed).toBeVisible();
    await expect(failed).toHaveAttribute('heading', 'לא ניתן להציג את הפרטים');
    await expect(failed.locator('sw-button')).toHaveText('רענן את הדף');
    // the way back to the list (and its row actions) still works
    await center.locator('[data-detail-back]').click();
    await expect(center.locator('notify-row [data-notify-row="ntf-001"]')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
