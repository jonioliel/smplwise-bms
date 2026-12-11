import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { openWallMenu } from './helpers/wall-menu';

// CAMWALL-REDESIGN-2630 (owner approved the round-2 mockup on 10.12; private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md):
//  - one toolbar row under the title: the area, the density keys 12 / 20 / 30 / 42 / "all", the pager, the search, the focus key,
//    tiles / list, "עוד" and the full wall; nothing scrolls the page at 1920, 1440, a laptop, a tablet or a phone;
//  - 42 cameras a page by default on a large screen (1600 px and up), 30 on a laptop or a tablet, 12 on a phone;
//  - the area tree as a side panel from 1600 px, a dropdown below it;
//  - the focus mode ("מוקד": one large camera, the rest around it, the events panel beside it), the floors mode (a band a floor), the list;
//  - the fresh event marks on the tiles (an orange ring and a small tag);
//  - "עוד" holds the mode, quality, columns, the tile fill, the kiosk, the saved views and the technical line - never "הוסף מצלמה".
// Mocked API (page.route): 63 offline cameras on two recorders and three floors (no stream is opened), two fresh events.
//   npx playwright test tests/evidence-camwall-redesign-2630.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }, { id: 'f3', name: 'חניון' }];

interface Opts {
  cams?: number;
  count?: string;
  mode?: string;
  view?: string;
  perms?: string[];
  extra?: Record<string, unknown>;
  hash?: string;
}

async function openWall(page: Page, o: Opts = {}) {
  const n = o.cams ?? 63;
  await page.addInitScript((x) => {
    for (const k of ['sw.wall.count', 'sw.wall.cols', 'sw.wall.recorder', 'sw.wall.area', 'sw.wall.mode', 'sw.wall.view', 'sw.wall.tree', 'sw.wall.focus_n', 'sw.wall.floors', 'sw.wall.events', 'sw.wall.fill']) localStorage.removeItem(k);
    if (x.count) localStorage.setItem('sw.wall.count', x.count);
    if (x.mode) localStorage.setItem('sw.wall.mode', x.mode);
    if (x.view) localStorage.setItem('sw.wall.view', x.view);
    sessionStorage.removeItem('sw.wall.origin');
  }, { count: o.count ?? '', mode: o.mode ?? '', view: o.view ?? '' });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = o.perms ?? ['video.live', 'events.read'];
      return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (p === 'cameras') {
      const cameras = Array.from({ length: n }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: `r${(i % 2) + 1}`, channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: [FLOORS[i % 3].id],
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }, { id: 'r2', name: 'מקליט חניון' }], floors: FLOORS, can_sync: false, media: {} });
    }
    if (p === 'events') {
      const now = Date.now();
      const ev = (id: string, cam: string, type: string, minAgo: number) => ({
        id, raw_type: type, camera_id: cam, channel: 1, occurred_at: new Date(now - minAgo * 60_000).toISOString(), ended_at: null, received_at: null, count: 1, details: {}, acked_at: null, acked_by_username: null,
        source: 'alertstream', type, state: 'none', severity: 'alert', confidence: 'measured', camera_name: `מצלמה ${cam.slice(1)}`,
      });
      return json({ events: [ev('e1', 'c3', 'motion', 2), ev('e2', 'c10', 'line', 5), ev('e3', 'c20', 'person', 90)], types: [], ingest: {}, next_cursor: null });
    }
    if (p === 'settings') {
      return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60, ...(o.extra ?? {}) }, can_edit: false });
    }
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    if (/^events\/[^/]+\/thumbnail/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto(`/?design=a#/live/wall${o.hash ?? ''}`);
  await expect(page.locator('live-wall sw-camera-tile[data-cam], live-wall [data-wall-list-row]').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await stable(page);
}

/** the header fit, the shell's chips and the wall's own measure run after the first frames: wait until nothing moves */
async function stable(page: Page) {
  await settle(page);
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify([await page.locator('live-wall [data-wall-room]').boundingBox(), await page.locator('live-wall sw-page').getAttribute('data-actions')]);
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 15_000, intervals: [400, 400, 400, 600, 800, 1000] })
    .toBe(true);
}

/** no page scroll either way; every tile and the room inside the window */
async function expectNoScroll(page: Page) {
  const g = await page.evaluate(() => ({ y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth, h: innerHeight, w: innerWidth }));
  expect(g.y, 'no page scroll').toBeLessThanOrEqual(1);
  expect(g.x, 'no sideways scroll').toBeLessThanOrEqual(0);
  // the shell's main area and the screen itself do not scroll either (the NOSCROLL-297 probe), and the side cards end inside the window
  const inner = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    const wall = main?.querySelector('live-wall') as HTMLElement | null;
    const over = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
    const sides = [...(wall?.shadowRoot?.querySelectorAll('sw-card.side') ?? [])].map((c) => c.getBoundingClientRect().bottom);
    return { main: over(main), wall: over(wall), side: sides.length ? Math.max(...sides) : 0 };
  });
  expect(Math.max(inner.main, inner.wall), 'the shell and the wall do not scroll').toBeLessThanOrEqual(1);
  expect(inner.side, 'a side card ends inside the window').toBeLessThanOrEqual(g.h + 0.5);
  const tiles = await page.locator('live-wall sw-camera-tile[data-cam]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height })));
  for (const t of tiles) {
    expect(t.b, 'the tile inside the window').toBeLessThanOrEqual(g.h + 0.5);
    expect(t.l).toBeGreaterThanOrEqual(-0.5);
    expect(t.r).toBeLessThanOrEqual(g.w + 0.5);
    expect(t.h, 'a tile is never squashed').toBeGreaterThan(30);
  }
}

/** the desktop toolbar is one row: every control's middle on one line */
async function expectOneRow(page: Page) {
  const boxes = await page.locator('live-wall sw-page > [slot="actions"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ mid: r.top + r.height / 2, l: r.left, r: r.right })));
  expect(boxes.length).toBeGreaterThan(3);
  const mids = boxes.map((b) => b.mid);
  expect(Math.max(...mids) - Math.min(...mids), `one row ${JSON.stringify(boxes)}`).toBeLessThanOrEqual(6);
  const sorted = [...boxes].sort((a, b) => a.l - b.l);
  for (let i = 1; i < sorted.length; i++) expect(sorted[i].l, 'no two controls overlap').toBeGreaterThanOrEqual(sorted[i - 1].r - 0.5);
}

const DESK = [
  { name: '1920', size: { width: 1920, height: 1080 }, tiles: 42, tree: true },
  { name: '1440', size: { width: 1440, height: 900 }, tiles: 30, tree: false },
  { name: 'laptop 1366', size: { width: 1366, height: 768 }, tiles: 30, tree: false },
  { name: 'tablet 1024', size: { width: 1024, height: 768 }, tiles: 30, tree: false },
];

test.describe('CAMWALL-REDESIGN-2630: the wall', () => {
  for (const d of DESK) {
    test(`${d.name}: one toolbar row, ${d.tiles} a page by default, the tree ${d.tree ? 'beside the wall' : 'as a dropdown'}, no scroll`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own sizes');
      await page.setViewportSize(d.size);
      await openWall(page);
      await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(d.tiles);
      const pages = Math.ceil(63 / d.tiles);
      // below 1280 px the toolbar's pager is short ("1 / 3"); the full words are its title
      await expect(page.locator('live-wall [data-wall-page]')).toHaveText(d.size.width < 1280 ? `1 / ${pages}` : `עמוד 1 מתוך ${pages}`);
      if (d.tree) {
        await expect(page.locator('live-wall [data-wall-tree]')).toBeVisible();
        await expect(page.locator('live-wall sw-dropdown[data-wall-area]')).toHaveCount(0);
      } else {
        await expect(page.locator('live-wall [data-wall-tree]')).toHaveCount(0);
        await expect(page.locator('live-wall sw-dropdown[data-wall-area]')).toBeVisible();
      }
      await expectOneRow(page);
      await expectNoScroll(page);
      // the density keys: 12 / 20 / 30 / 42 / "all 63"
      const keys = await page.locator('live-wall [data-wall-density] [data-wall-density-key]').evaluateAll((els) => els.map((e) => e.getAttribute('data-wall-density-key')));
      expect(keys).toEqual(['12', '20', '30', '42', 'all']);
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-2630-grid-${d.size.width}.png` });
    });
  }

  test('a density key changes the page and is remembered on this device', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop toolbar');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page);
    await page.locator('live-wall [data-wall-density-key="20"]').click();
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(20);
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.count'))).toBe('20');
    await page.locator('live-wall [data-wall-density-key="all"]').click();
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(63);
    await expect(page.locator('live-wall [data-wall-pager]')).toHaveCount(0);
    await stable(page);
    await expectNoScroll(page);
  });

  test('100 cameras on one page: live within the quota of 16, the rest refreshing stills; no scroll at 1920', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page, { cams: 100, count: 'all' });
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(100);
    await expectNoScroll(page);
    await openWallMenu(page);
    await expect(page.locator('live-wall [data-wall-note]')).toContainText('מכסת זרמים 16');
  });

  test('the event marks: a fresh event rings its tile and tags it; an old one does not', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop');
    await openWall(page);
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c3"]')).toHaveAttribute('data-ev', '');
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c3"] [data-tile-mark]')).toContainText('תנועה');
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c10"]')).toHaveAttribute('data-ev', '');
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c20"]')).not.toHaveAttribute('data-ev', '');
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c1"] [data-tile-mark]')).toHaveCount(0);
  });

  test('no events.read: no marks, no events request refused twice, the wall unchanged', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop');
    const asked: string[] = [];
    page.on('request', (r) => { if (/\/api\/v1\/events\?/.test(r.url())) asked.push(r.url()); });
    await openWall(page, { perms: ['video.live'] });
    await expect(page.locator('live-wall sw-camera-tile[data-ev]')).toHaveCount(0);
    await expect(page.locator('live-wall [data-wall-focus-key]')).toBeVisible();
    expect(asked).toEqual([]);
  });

  test('the focus mode: one large camera (the latest event), 28 around it at 1920, the events panel; a row puts its camera in focus', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page);
    await page.locator('live-wall [data-wall-focus-key]').click();
    await expect(page.locator('live-wall [data-wall-focus]')).toHaveAttribute('data-wall-focus', 'c3');
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(29);
    await expect(page.locator('live-wall [data-wall-events]')).toBeVisible();
    await expect(page.locator('live-wall [data-wall-event]')).toHaveCount(3);
    await page.locator('live-wall [data-wall-event="e2"]').click();
    await expect(page.locator('live-wall [data-wall-focus]')).toHaveAttribute('data-wall-focus', 'c10');
    // a small tile puts its camera in focus (it does not leave the wall)
    await page.locator('live-wall [data-wall-focus-grid] > sw-camera-tile[data-cam]').first().click();
    await expect(page).toHaveURL(/#\/live\/wall/);
    await stable(page);
    await expectOneRow(page);
    await expectNoScroll(page);
    await settle(page); // stable() settles too; named here for the spec-wait lint
    const big = (await page.locator('live-wall [data-wall-focus]').boundingBox())!;
    const small = (await page.locator('live-wall [data-wall-focus-grid] > sw-camera-tile[data-cam]').first().boundingBox())!;
    expect(big.width * big.height, 'the focus is the large one').toBeGreaterThan(small.width * small.height * 6);
    // the bell folds the events panel; the wall takes the room
    await page.locator('live-wall [data-wall-events-key]').click();
    await expect(page.locator('live-wall [data-wall-events]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.mode'))).toBe('focus');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-2630-focus-1920.png` });
  });

  test('the focus mode at 1440: 18 around it, no scroll', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop size');
    await openWall(page, { mode: 'focus' });
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(19);
    await expectOneRow(page);
    await expectNoScroll(page);
  });

  test('the floors mode from "עוד": a band a floor with its name and count, no scroll; the "?mode=" address opens it too', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page);
    await openWallMenu(page);
    await page.locator('live-wall [data-wall-mode-key="floors"]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('live-wall [data-wall-floor]')).toHaveCount(3);
    await expect(page.locator('live-wall [data-wall-floor="f1"] .bh')).toContainText('21 מצלמות');
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(63);
    await stable(page);
    await expectNoScroll(page);
    await settle(page); // stable() settles too; named here for the spec-wait lint
    for (const f of ['f1', 'f2', 'f3']) {
      const band = (await page.locator(`live-wall [data-wall-floor="${f}"]`).boundingBox())!;
      const tiles = await page.locator(`live-wall [data-wall-floor="${f}"] sw-camera-tile`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ t: r.top, b: r.bottom })));
      for (const t of tiles) expect(t.b, `${f}: its tiles inside its band`).toBeLessThanOrEqual(band.y + band.height + 0.5);
    }
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-2630-floors-1920.png` });
  });

  test('the list: rows that fit the room, no scroll; a row opens its camera and the camera screen knows the way back', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'the desktop / tablet list');
    await openWall(page);
    await page.locator('live-wall [data-wall-view-key="list"]').click();
    await expect(page.locator('live-wall [data-wall-list-row]').first()).toBeVisible();
    await stable(page);
    await expectNoScroll(page);
    const rows = await page.locator('live-wall [data-wall-list-row]').count();
    expect(rows).toBeGreaterThanOrEqual(5);
    await expect(page.locator('live-wall [data-wall-pager]').first()).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.view'))).toBe('list');
    await page.locator('live-wall [data-wall-list-row="c2"]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c2/);
    const origin = await page.evaluate(() => JSON.parse(sessionStorage.getItem('sw.wall.origin') ?? 'null'));
    expect(origin.href).toBe('#/live/wall');
    expect(origin.ids).toHaveLength(63);
  });

  test('"עוד": the mode, quality, columns, the tile fill, the kiosk, the saved views and the technical line - never "add camera"', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'the phone has its own test');
    await openWall(page);
    await openWallMenu(page);
    const menu = page.locator('live-wall [data-wall-menu] .menu');
    await expect(menu.locator('[data-wall-mode]')).toBeVisible();
    await expect(menu.locator('[data-wall-quality]')).toBeVisible();
    await expect(menu.locator('[data-wall-cols-select]')).toBeVisible();
    await expect(menu.locator('[data-wall-fill-toggle]')).toBeVisible();
    await expect(menu.locator('[data-open-kiosk]')).toBeVisible();
    await expect(menu.locator('[data-wall-menu-item="views"]')).toBeVisible();
    await expect(menu.locator('[data-wall-note]')).toContainText('מכסת זרמים 16');
    await expect(menu).not.toContainText('הוסף מצלמה');
    await expect(page.locator('live-wall')).not.toContainText('הוסף מצלמה');
    // the tile fill is this device's switch
    await menu.locator('[data-wall-fill-toggle]').click();
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.fill'))).toBe('off');
    await expect(page.locator('live-wall .grid')).not.toHaveAttribute('data-wall-fill', '');
  });

  test('the area: a floor narrows the wall (the tree at 1920, the dropdown at 1440); the tree folds and stays folded', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop sizes');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page);
    await page.locator('live-wall [data-wall-place-tree] [data-place-pick="f2"]').click();
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(21);
    await page.locator('live-wall [data-wall-recorder-chip="r1"]').click();
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(10); // the second floor's cameras on the first recorder
    await page.locator('live-wall [data-wall-tree-fold]').click();
    await expect(page.locator('live-wall [data-wall-tree]')).toHaveCount(0);
    await expect(page.locator('live-wall [data-wall-tree-open]')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.tree'))).toBe('closed');
    await stable(page);
    await expectOneRow(page);
    await expectNoScroll(page);
  });

  // HEADER-ORDER-2620 merged (placement 4 by default): the chips at the start edge, the title right after them on ONE row; the wall's toolbar
  // (sw-page actions-stack) always its own row right under it, flush at the start edge. The mockup agent saw the shell's header fit read a
  // toolbar touching the chips as a collision and fall back to placement 1 (data-dd-fallback) - the header's row gap keeps them apart.
  for (const width of [1920, 1440, 1280]) {
    test(`${width}: the chips and the title on one row, the toolbar right under it at the start edge - no placement fallback`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own sizes');
      await page.setViewportSize({ width, height: width >= 1920 ? 1080 : 800 });
      await openWall(page, { extra: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule' } });
      await expect(page.locator('sw-app')).toHaveAttribute('data-dd-fit', '', { timeout: 15_000 });
      // past the collision wait (DD_COLLIDE_MS): a fallback would have happened by now
      await page.waitForTimeout(1500);
      await stable(page);
      await expect(page.locator('sw-app')).toHaveAttribute('data-dd-place', '4');
      await expect(page.locator('sw-app')).not.toHaveAttribute('data-dd-fallback', /.*/);
      await expect(page.locator('live-wall sw-page')).toHaveAttribute('data-actions', 'stack');
      const chips = await page.locator('sw-app .tabpair:not(.single) > sw-dropdown, sw-app .tabpair:not(.single) > sw-tabs, sw-app .subnav[data-tabstyle="dropdown"] > sw-tabs').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ t: r.top, b: r.bottom, l: r.left, r: r.right })));
      expect(chips.length, 'the dropdown chips').toBeGreaterThan(0);
      const title = (await page.locator('live-wall sw-page h1').boundingBox())!;
      const header = (await page.locator('live-wall sw-page header').boundingBox())!;
      const controls = await page.locator('live-wall sw-page > [slot="actions"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ t: r.top, b: r.bottom, l: r.left, r: r.right })));
      const rowBottom = Math.max(title.y + title.height, ...chips.map((c) => c.b));
      const chipTop = Math.min(...chips.map((c) => c.t));
      expect(chipTop < title.y + title.height && Math.max(...chips.map((c) => c.b)) > title.y, 'the chips on the title\'s row').toBe(true);
      const top = Math.min(...controls.map((c) => c.t));
      expect(top - rowBottom, `the toolbar right under the chips + title row (${top} - ${rowBottom})`).toBeGreaterThanOrEqual(2);
      expect(top - rowBottom, 'no dead band').toBeLessThanOrEqual(16);
      const start = Math.max(...controls.map((c) => c.r)); // RTL: the start edge is the right
      expect(Math.abs(header.x + header.width - start), 'the toolbar starts at the start edge').toBeLessThanOrEqual(4);
      for (const c of chips) for (const b of controls) expect(b.t >= c.b - 0.5 || b.b <= c.t + 0.5 || b.r <= c.l + 0.5 || b.l >= c.r - 0.5, 'a control clear of a chip').toBe(true);
      await expectOneRow(page);
      await expectNoScroll(page);
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-2630-header-${width}.png` });
    });
  }

  test('the phone: 12 a page in two columns, one row of keys, the pager under the tiles, no scroll; "עוד" opens as a sheet', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phone');
    await openWall(page);
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(12);
    await expect(page.locator('live-wall [data-wall-phone-bar]')).toBeVisible();
    await expect(page.locator('live-wall [data-wall-pager][data-place="below"]')).toBeVisible();
    await stable(page);
    await expectNoScroll(page);
    const keys = await page.locator('live-wall [data-wall-phone-bar] > *').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => r.top + r.height / 2));
    expect(Math.max(...keys) - Math.min(...keys), 'one row of keys').toBeLessThanOrEqual(6);
    await openWallMenu(page);
    await expect(page.locator('live-wall [data-wall-menu] .menu [data-wall-quality]')).toBeVisible();
    await expect(page.locator('live-wall [data-wall-menu] .menu')).not.toContainText('הוסף מצלמה');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-2630-phone.png` });
  });

  test('the phone list: no scroll', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phone');
    await openWall(page, { view: 'list' });
    await expect(page.locator('live-wall [data-wall-list-row]').first()).toBeVisible();
    await stable(page);
    await expectNoScroll(page);
  });
});
