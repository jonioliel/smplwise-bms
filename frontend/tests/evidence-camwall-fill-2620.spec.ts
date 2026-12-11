import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { openWallMenu } from './helpers/wall-menu';

// CAMWALL-FILL-2620 (owner 10.12, "כל המצלמות" with 63 cameras on a ~2000 px desktop, 2.61.0): three problems.
//  1. The controls' row under the title hugged the far side with a large empty space at its start: in the stack mode the header kept the
//     start reserve of the dropdown placement 4 (--sw-lead-reserve) for the actions' row too. Now the actions' row starts at the start edge
//     (RTL: the right, LTR: the left) in every placement.
//  2. "אי אפשר לבחור ביותר מ־48 מצלמות במסך": pages of 56 and 64 while the live budget ("מכסת זרמים") covers them.
//  3. "המון שטח מבוזבז בצדדים": "מילוי המסך באריחים" (ui.wall_fill_screen, on by default) - every tile takes its whole grid cell (4:3 to
//     21:9), so the wall leaves no empty sides; the column count is the one with the largest tile.
// Mocked API (page.route), offline cameras on two recorders (no stream is opened; the tiles lay out with their "disconnected" field - the
// tallest overlay), the installation's live cap 64 (the owner's footer).
//   npx playwright test tests/evidence-camwall-fill-2620.spec.ts --project=desktop --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

interface Opts {
  cams: number;
  perPage?: string;
  dir?: 'rtl' | 'ltr';
  place?: '1' | '2' | '3' | '4';
  fill?: 'true' | 'false';
  liveCap?: number;
}

async function openWall(page: Page, o: Opts) {
  const ltr = o.dir === 'ltr';
  await page.addInitScript(([perPage, en]) => {
    localStorage.setItem('sw.wall.count', perPage);
    localStorage.removeItem('sw.wall.cols');
    localStorage.removeItem('sw.wall.recorder');
    if (en) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, [o.perPage ?? '64', ltr] as const);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = ['video.live'];
      return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (p === 'cameras') {
      const cameras = Array.from({ length: o.cams }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: `r${(i % 2) + 1}`, channel: i + 1, name: `${ltr ? 'Camera' : 'מצלמה'} ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true,
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מלונית' }, { id: 'r2', name: 'לובי' }], can_sync: false, media: {} });
    }
    if (p === 'settings') {
      return json({
        settings: {
          'media.transport_default': 'auto', 'media.max_live_sessions': o.liveCap ?? 64, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60,
          ...(o.fill ? { 'ui.wall_fill_screen': o.fill } : {}),
          ...(o.place ? { 'ui.tabs_mode': 'dropdown', 'ui.dd_place': o.place, 'ui.dd_style': 'capsule' } : {}),
        },
        can_edit: false,
      });
    }
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'], ...(ltr ? { 'ui.lang': 'en' } : {}) }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/wall');
  await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  // the header fit (sw-page), the shell's chip fit and the grid's own measure run after the first frames: wait until nothing moves
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify([await page.locator('live-wall .grid').boundingBox(), await page.locator('live-wall sw-page').getAttribute('data-actions')]);
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 15_000, intervals: [400, 400, 400, 600, 800, 1000] })
    .toBe(true);
  expect(await page.evaluate(() => document.documentElement.dir)).toBe(ltr ? 'ltr' : 'rtl');
}

/** The geometry the checks read: the header's box, the controls, the grid and its tiles. */
async function geometry(page: Page) {
  const header = (await page.locator('live-wall sw-page header').first().boundingBox())!;
  const title = (await page.locator('live-wall sw-page h1').first().boundingBox())!;
  const controls = await page.locator('live-wall sw-page > [slot="actions"]').evaluateAll((els) =>
    els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ x: r.left, r: r.right, y: r.top, h: r.height })),
  );
  const grid = (await page.locator('live-wall .grid').boundingBox())!;
  const tiles = await page.locator('live-wall sw-camera-tile[data-cam]').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const off = e.shadowRoot?.querySelector<HTMLElement>('.off');
      const label = e.shadowRoot?.querySelector<HTMLElement>('.off .label');
      const lb = label?.getBoundingClientRect();
      return {
        x: r.left, r: r.right, y: r.top, b: r.bottom, w: r.width, h: r.height,
        offFits: off ? off.scrollHeight <= off.clientHeight + 1 && off.scrollWidth <= off.clientWidth + 1 : true,
        labelInside: lb ? lb.top >= r.top - 0.5 && lb.bottom <= r.bottom + 0.5 && lb.height > 8 : true,
      };
    }),
  );
  const scroll = await page.evaluate(() => ({ y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  return { header, title, controls, grid, tiles, scroll, mode: await page.locator('live-wall sw-page').getAttribute('data-actions') };
}

type Geo = Awaited<ReturnType<typeof geometry>>;

/** The controls start at the page's start edge: on their own row under the title (stack), or on the title's row (the title at the start). */
function expectControlsAtStart(g: Geo, dir: 'rtl' | 'ltr') {
  expect(g.controls.length).toBeGreaterThan(4);
  const startOf = (b: { x: number; r: number }) => (dir === 'rtl' ? b.r : b.x);
  const headerStart = dir === 'rtl' ? g.header.x + g.header.width : g.header.x;
  const nearest = dir === 'rtl' ? Math.max(...g.controls.map((c) => c.r)) : Math.min(...g.controls.map((c) => c.x));
  if (g.mode === 'stack') {
    // the actions' row: the first control at the start edge of the page (the bug: 440 px in from it with placement 4)
    expect(Math.abs(nearest - headerStart), `${dir} stack: the controls' row starts at the start edge ${JSON.stringify({ headerStart, nearest })}`).toBeLessThanOrEqual(2);
    const top = Math.min(...g.controls.map((c) => c.y));
    expect(top, 'under the title').toBeGreaterThanOrEqual(g.title.y + g.title.height - 4);
  } else {
    expect(g.mode).toBe('row');
    // one row: the title starts the row at the start edge, the controls beside it
    expect(Math.abs(startOf({ x: g.title.x, r: g.title.x + g.title.width }) - headerStart), 'the title at the start edge').toBeLessThanOrEqual(60);
    for (const c of g.controls) expect(Math.abs(c.y + c.h / 2 - (g.title.y + g.title.height / 2)), 'on the title\'s row').toBeLessThanOrEqual(8);
  }
}

/** With "fill the screen" on: the tiles reach both sides of the grid (a few px), unless the 21:9 limit binds - then the tiles are 21:9. */
function expectNoSideGap(g: Geo, info: { annotations: { type: string; description?: string }[] }) {
  const left = Math.min(...g.tiles.map((t) => t.x)) - g.grid.x;
  const right = g.grid.x + g.grid.width - Math.max(...g.tiles.map((t) => t.r));
  const t0 = g.tiles[0];
  const limit = t0.w / t0.h >= 21 / 9 - 0.02;
  const cols = new Set(g.tiles.map((t) => Math.round(t.x))).size;
  info.annotations.push({ type: 'layout', description: `grid ${g.grid.width.toFixed(0)} x ${g.grid.height.toFixed(0)}: ${cols} columns, tile ${t0.w.toFixed(1)} x ${t0.h.toFixed(1)}, sides ${left.toFixed(1)} / ${right.toFixed(1)} px` });
  if (limit) info.annotations.push({ type: 'side gap at the 21:9 limit', description: `${left.toFixed(1)} / ${right.toFixed(1)} px, tile ${t0.w.toFixed(1)} x ${t0.h.toFixed(1)}` });
  else {
    expect(left, 'no empty side (start)').toBeLessThanOrEqual(3);
    expect(right, 'no empty side (end)').toBeLessThanOrEqual(3);
  }
  for (const t of g.tiles) {
    expect(t.w / t.h, 'between 4:3 and 21:9').toBeGreaterThanOrEqual(4 / 3 - 0.02);
    expect(t.w / t.h, 'between 4:3 and 21:9').toBeLessThanOrEqual(21 / 9 + 0.02);
  }
}

function expectReadableAndNoScroll(g: Geo) {
  expect(g.scroll.y, 'no page scroll').toBeLessThanOrEqual(1);
  expect(g.scroll.x, 'no sideways scroll').toBeLessThanOrEqual(0);
  // every tile inside the window, the "disconnected" field (ring, reason, name) inside its tile
  for (const t of g.tiles) expect(t.b, 'the tile inside the window').toBeLessThanOrEqual(g.grid.y + g.grid.height + 1);
  expect(g.tiles.filter((t) => !t.offFits).length, 'the down field fits its tile').toBe(0);
  expect(g.tiles.filter((t) => !t.labelInside).length, 'the name inside its tile').toBe(0);
}

const SIZES = [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 2000, height: 1000 }, { width: 2560, height: 1440 }];

test.describe('CAMWALL-FILL-2620: the controls at the start, pages of 64, tiles that fill the screen', () => {
  for (const size of SIZES) {
    for (const dir of ['rtl', 'ltr'] as const) {
      for (const cams of [48, 63, 64]) {
        test(`${size.width} x ${size.height} ${dir}, ${cams} cameras on a page of 64`, async ({ page }, info) => {
          test.skip(info.project.name !== 'desktop', 'sets its own desktop sizes');
          await page.setViewportSize(size);
          await openWall(page, { cams, dir });
          await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(cams); // one page: 48, 63 or 64 tiles
          await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-fill', '');
          const g = await geometry(page);
          expectControlsAtStart(g, dir);
          expectNoSideGap(g, info);
          expectReadableAndNoScroll(g);
          if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-fill-${size.width}-${dir}-${cams}.png` });
        });
      }
    }
  }

  // the owner's site: the shell's dropdown chips on the title's row. Placement 4 (chips at the START of the title's row) is where the
  // controls' row started under the title, its start side empty (fail-before on v2.61.0); placement 3 is FOLLOWUPS-2610's
  for (const place of ['2', '3', '4'] as const) {
    for (const dir of ['rtl', 'ltr'] as const) {
      for (const width of [1920, 2000]) {
        test(`placement ${place} at ${width} ${dir}: the controls start at the start edge, clear of the chips; no scroll`, async ({ page }, info) => {
          test.skip(info.project.name !== 'desktop', 'sets its own desktop sizes');
          await page.setViewportSize({ width, height: 1000 });
          await openWall(page, { cams: 63, perPage: '48', dir, place });
          if (place === '3') await expect(page.locator('sw-app')).toHaveAttribute('data-dd-fit', '', { timeout: 10_000 });
          await expect(page.locator('sw-app')).toHaveAttribute('data-dd-place', place); // no collision fallback
          const g = await geometry(page);
          expectControlsAtStart(g, dir);
          const chips = await page.locator('sw-app .tabpair:not(.single) > sw-dropdown, sw-app .tabpair:not(.single) > sw-tabs, sw-app .subnav[data-tabstyle="dropdown"] > sw-tabs').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ x: r.left, r: r.right, y: r.top, h: r.height })));
          expect(chips.length).toBeGreaterThan(0);
          for (const c of chips) for (const b of g.controls) {
            const apart = b.r <= c.x + 0.5 || b.x >= c.r - 0.5 || b.y >= c.y + c.h - 0.5 || b.y + b.h <= c.y + 0.5;
            expect(apart, `a control clear of a chip ${JSON.stringify({ b, c })}`).toBe(true);
          }
          expectNoSideGap(g, info);
          expectReadableAndNoScroll(g);
          if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-place${place}-${width}-${dir}.png` });
        });
      }
    }
  }

  // CAMWALL-REDESIGN-2630 (owner decisions 5, 6): the density keys 12 / 20 / 30 / 42 / "all" replaced the 56 / 64 steps; a page of up to 100
  // plays live within the budget and shows refreshing stills beyond it, whatever the budget
  test('the density keys end with "all 63" within a live budget of 64; the technical line in "עוד" says 64', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop toolbar');
    await page.setViewportSize({ width: 2000, height: 1000 });
    await openWall(page, { cams: 63, perPage: '48' });
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(63); // an older stored 48 marks the next key up: all 63
    const ids = await page.locator('live-wall [data-wall-density] [data-wall-density-key]').evaluateAll((els) => els.map((e) => e.getAttribute('data-wall-density-key')));
    expect(ids).toEqual(['12', '20', '30', '42', 'all']);
    const menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-note]')).toContainText('64');
  });

  test('a live budget of 16: "all 63" is still offered - 16 play live, the rest are refreshing stills (a stored 64 is not rewritten)', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop toolbar');
    await page.setViewportSize({ width: 2000, height: 1000 });
    await openWall(page, { cams: 63, perPage: '64', liveCap: 16 });
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(63);
    const ids = await page.locator('live-wall [data-wall-density] [data-wall-density-key]').evaluateAll((els) => els.map((e) => e.getAttribute('data-wall-density-key')));
    expect(ids).toContain('all');
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.count'))).toBe('64');
    const menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-note]')).toContainText('מכסת זרמים 16');
  });

  test('"הצג את כל התמונה" (ui.wall_fill_screen=false): the 16:9 tiles of before, centred', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own desktop size');
    await page.setViewportSize({ width: 2000, height: 1000 });
    await openWall(page, { cams: 63, perPage: '48', fill: 'false' });
    await expect(page.locator('live-wall .grid')).not.toHaveAttribute('data-wall-fill', '');
    const g = await geometry(page);
    for (const t of g.tiles) expect(Math.abs(t.w / t.h - 16 / 9), '16:9').toBeLessThanOrEqual(0.02);
    const left = Math.min(...g.tiles.map((t) => t.x)) - g.grid.x;
    const right = g.grid.x + g.grid.width - Math.max(...g.tiles.map((t) => t.r));
    expect(Math.abs(left - right), 'centred').toBeLessThanOrEqual(2);
    expectReadableAndNoScroll(g);
  });

  // CAMWALL-REDESIGN-2630 (owner: no page scroll on a control screen): the phone's rows share the room's height too (12 a page, 2 columns)
  test('the phone: 12 tiles share the room in two columns, no page scroll', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phone');
    await openWall(page, { cams: 12, perPage: '12' });
    await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-fill', '');
    const xs = await page.locator('live-wall sw-camera-tile[data-cam]').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
    expect(xs, 'two columns').toBe(2);
    const t = (await page.locator('live-wall sw-camera-tile[data-cam]').first().boundingBox())!;
    expect(t.height, 'a readable row').toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  });
});
