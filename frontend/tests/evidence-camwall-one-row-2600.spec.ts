import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// XBROWSER-FIX-2620 (cross-browser run H1): the app's service worker answers requests past page.route in WebKit and Firefox (every
// mocked API answer was bypassed there); these specs mock the API, so the worker is kept out (Chromium passes either way).
test.use({ serviceWorkers: 'block' });

// CAMWALL-ONE-ROW-2600 (owner 09.12, the wall "כל המצלמות" at about 2000 px: "the dropdown bars look bad and waste a lot of space at the
// top - all of them should sit in one row"; and "עמודות אוטו": 16 cameras came out 6 + 6 + 4). Mocked API (page.route), 16 cameras on two
// recorders (so the recorder filter shows) and the name search (from 13 cameras); offline cameras - no stream is opened, the tiles still
// lay out. What it proves: the title and every toolbar control share one row on a desktop (1920, 1440; also with the shell's dropdown
// chips hanging at the far end of that row at 1920), at most two rows otherwise (1440 with those chips, the 1024 tablet), the tiles start
// right under that row, 16 cameras split evenly (no half-empty last row), and the phone's icon row is unchanged.
//   npx playwright test tests/evidence-camwall-one-row-2600.spec.ts --workers=1

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

interface Shell {
  tabs?: 'tabs' | 'dropdown';
  place?: '1' | '2' | '3' | '4';
  style?: string;
}

async function openWall(page: Page, shell: Shell = {}, cams = 16, cols = 0) {
  await page.addInitScript((c) => {
    localStorage.setItem('sw.wall.count', 'all');
    if (c) localStorage.setItem('sw.wall.cols', String(c));
    else localStorage.removeItem('sw.wall.cols');
    localStorage.removeItem('sw.wall.recorder');
  }, cols);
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
    if (p === 'settings') {
      return json({
        settings: {
          'media.transport_default': 'auto', 'media.max_live_sessions': 32, 'media.wall_profile': 'main', 'snapshots.max_age_s': 60,
          ...(shell.tabs ? { 'ui.tabs_mode': shell.tabs } : {}), ...(shell.place ? { 'ui.dd_place': shell.place } : {}), ...(shell.style ? { 'ui.dd_style': shell.style } : {}),
        },
        can_edit: false,
      });
    }
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-09T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/wall');
  await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(cams, { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  // the header fit (sw-page) and the shell's chip fit both measure after the first frames; wait until the layout stops moving
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await page.locator('live-wall .grid').boundingBox());
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 10_000, intervals: [400, 400, 400, 600, 800] })
    .toBe(true);
}

// CAMWALL-REDESIGN-2630 (owner, 10.12): the row is the area (a dropdown when the side tree is folded or below 1600 px), the density keys, the
// search, the focus key, tiles / list, "עוד" and the full wall; quality, columns and the kiosk moved into "עוד", the recorder into the area
const CONTROLS = ['[data-wall-density]', '[data-wall-search]', '[data-wall-focus-key]', '[data-wall-view]', '[data-wall-more]', '[data-wall-full-open]'];

async function boxes(page: Page) {
  const out: { sel: string; x: number; y: number; w: number; h: number; mid: number }[] = [];
  const area = (await page.locator('live-wall sw-dropdown[data-wall-area]').count()) ? ['sw-dropdown[data-wall-area]'] : [];
  for (const sel of ['sw-page h1', ...area, ...CONTROLS]) {
    const b = (await page.locator(`live-wall ${sel}`).first().boundingBox())!;
    expect(b, sel).not.toBeNull();
    out.push({ sel, x: b.x, y: b.y, w: b.width, h: b.height, mid: b.y + b.height / 2 });
  }
  return out;
}

/** The distinct rows the boxes sit on (a box starting within 8 px of a row's top is on that row). */
const rowsOf = (bs: { y: number }[]) => bs.map((b) => b.y).sort((a, b) => a - b).reduce<number[]>((rows, y) => (rows.length && y - rows[rows.length - 1] < 8 ? rows : [...rows, y]), []);

test.describe('CAMWALL-ONE-ROW-2600: the wall toolbar on one row', () => {
  for (const size of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }]) {
    test(`${size.width}: every control shares one row (the title's, or its own right under it), the tiles start right under it`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own desktop sizes');
      await page.setViewportSize(size);
      await openWall(page);
      const bs = await boxes(page);
      const title = bs[0];
      // CAMWALL-REDESIGN-2630: the toolbar is one row; beside the title while it fits, or (HEADER-ORDER-2620's actions-stack) under it
      const inRow = (await page.locator('live-wall sw-page').getAttribute('data-actions')) === 'row';
      const lead = inRow ? title : bs[1];
      for (const b of inRow ? bs : bs.slice(1)) expect(Math.abs(b.mid - lead.mid), `${b.sel} centred on one row ${JSON.stringify(bs)}`).toBeLessThanOrEqual(6);
      // nothing overlaps: every control is its own box, side by side
      const xs = bs.slice(1).sort((a, b) => a.x - b.x);
      for (let i = 1; i < xs.length; i++) expect(xs[i].x, `${xs[i].sel} after ${xs[i - 1].sel}`).toBeGreaterThanOrEqual(xs[i - 1].x + xs[i - 1].w - 0.5);
      // compact: the pills are drawn at the small size (38 px; their hit box stays 44), the keys too - not the 46 px pills of before
      for (const b of bs.slice(1)) expect(b.h, b.sel).toBeLessThanOrEqual(44.5); // XBROWSER-FIX-2620 (H3): Firefox lays a 44 px box out at 44.0000038
      // REVIEW-2600C M4: the keys are DRAWN 38 px (their ::before) inside a 44 px hit box (the button), as the small capsules
      for (const k of ['[data-wall-full-open]', '[data-wall-more]']) {
        const key = await page.locator(`live-wall ${k}`).first().evaluate((b) => ({ hit: b.getBoundingClientRect().height, drawn: parseFloat(getComputedStyle(b, '::before').height) }));
        expect(key.drawn, k).toBeLessThanOrEqual(38.5);
        expect(key.hit, k).toBeGreaterThanOrEqual(44);
      }
      const grid = (await page.locator('live-wall .grid').boundingBox())!;
      const rowBottom = Math.max(...bs.map((b) => b.y + b.h));
      expect(grid.y - rowBottom, 'the tiles start right under the one row').toBeLessThanOrEqual(24);
      // the tiles start at the title's 58 px and a gap (with the shell's chips beside the title, before: 106 px - the controls had a row of
      // their own; the fail-before run on origin/release/2600-all). With the shell's tabs on their own row the wall already shared one row
      // here; this case guards it (the 46 px pills and keys are now 38 px)
      expect(grid.y - bs[0].y, 'the tiles gained the freed height').toBeLessThanOrEqual(inRow ? 76 : 130);
      expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight), 'no page scroll').toBeLessThanOrEqual(1);
    });
  }

  test('1920 with the shell\'s dropdown chips at the far end of the title row (the owner\'s setup): still one row', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own desktop size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page, { tabs: 'dropdown', place: '2', style: 'capsule' });
    await expect(page.locator('sw-app')).toHaveAttribute('data-dd-place', '2'); // no collision fallback to the chips' own row
    const bs = await boxes(page);
    // every capsule on the bar is the small one: drawn 38 px (before: 46 px pills, 180 px wide at least)
    const drawn = await page.locator('live-wall sw-page > sw-dropdown, live-wall sw-page > sw-field[capsule]').evaluateAll((els) => els.map((e) => getComputedStyle(e).getPropertyValue('--_ch').trim() || e.getAttribute('dd-size')));
    // CAMWALL-REDESIGN-2630: the capsules left on the bar (the area dropdown below 1600 px / with the tree folded) are the small ones
    for (const d of drawn) expect(['38px', 'sm']).toContain(d);
    for (const b of bs.slice(1)) expect(b.h, b.sel).toBeLessThanOrEqual(44.5); // XBROWSER-FIX-2620 (H3): a half-pixel tolerance, as the other box checks
    const chips = await page.locator('sw-app .tabpair:not(.single) > sw-dropdown, sw-app .tabpair:not(.single) > sw-tabs, sw-app .subnav[data-tabstyle="dropdown"] > sw-tabs').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ y: r.top, h: r.height, x: r.left, r: r.right })));
    expect(chips.length).toBeGreaterThan(0);
    const title = bs[0];
    const inRow = (await page.locator('live-wall sw-page').getAttribute('data-actions')) === 'row';
    const lead = inRow ? title : bs[1];
    for (const b of inRow ? bs : bs.slice(1)) expect(Math.abs(b.mid - lead.mid), `${b.sel} ${JSON.stringify(bs)}`).toBeLessThanOrEqual(6);
    for (const c of chips) {
      expect(Math.abs(c.y + c.h / 2 - title.mid), 'the chips on the row of the title').toBeLessThanOrEqual(8);
      for (const b of bs.slice(1)) {
        const apart = b.x + b.w <= c.x + 0.5 || b.x >= c.r - 0.5 || b.y >= c.y + c.h - 0.5 || b.y + b.h <= c.y + 0.5;
        expect(apart, `${b.sel} clear of a chip`).toBe(true);
      }
    }
    const grid = (await page.locator('live-wall .grid').boundingBox())!;
    expect(grid.y - bs[0].y, 'before: 106 px').toBeLessThanOrEqual(inRow ? 76 : 130);
  });

  test('1440 with those chips: the controls take the full row under the title - two rows, never three', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own desktop size');
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWall(page, { tabs: 'dropdown', place: '2', style: 'capsule' });
    await expect(page.locator('sw-app')).toHaveAttribute('data-dd-place', '2');
    const bs = await boxes(page);
    expect(rowsOf(bs).length, JSON.stringify(bs)).toBeLessThanOrEqual(2);
    const controls = bs.slice(1);
    expect(rowsOf(controls).length, 'every control on one row').toBe(1);
    const grid = (await page.locator('live-wall .grid').boundingBox())!;
    expect(grid.y - bs[0].y, 'three toolbar rows before').toBeLessThanOrEqual(130);
  });

  // FOLLOWUPS-2610 (review 2600c L3): with the dropdown placement 3 ("after the title") the chips hang right after the title. Before the
  // fix the wall's row mode left them no gap: header-fit pushed them past every control, over the recorder pill (1920) or over the brand
  // corner (1680), and nothing fell back (fail-before on origin/release/2610-all at ca1eadedd, PC). Now the row is kept only when the chips
  // fit between the title and the controls (--sw-dd-title-room), else the controls take the full row under the title.
  for (const size of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 2560, height: 1080 }]) {
    test(`placement 3 at ${size.width}: the chips sit right after the title, clear of every control, no fallback`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own desktop sizes');
      await page.setViewportSize(size);
      await openWall(page, { tabs: 'dropdown', place: '3', style: 'capsule' });
      await expect(page.locator('sw-app')).toHaveAttribute('data-dd-fit', '', { timeout: 10_000 });
      await expect(page.locator('sw-app')).toHaveAttribute('data-dd-place', '3'); // no collision fallback to the chips' own row
      const bs = await boxes(page);
      const title = bs[0];
      const chips = await page.locator('sw-app .tabpair:not(.single) > sw-dropdown, sw-app .tabpair:not(.single) > sw-tabs, sw-app .subnav[data-tabstyle="dropdown"] > sw-tabs').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ y: r.top, h: r.height, x: r.left, r: r.right })));
      expect(chips.length).toBeGreaterThan(0);
      for (const c of chips) {
        expect(Math.abs(c.y + c.h / 2 - title.mid), 'the chips on the row of the title').toBeLessThanOrEqual(8);
        expect(c.r, 'RTL: the chips start right after the title').toBeLessThanOrEqual(title.x + 0.5);
        expect(c.x, 'inside the page').toBeGreaterThanOrEqual(0);
        for (const b of bs.slice(1)) {
          const apart = b.x + b.w <= c.x + 0.5 || b.x >= c.r - 0.5 || b.y >= c.y + c.h - 0.5 || b.y + b.h <= c.y + 0.5;
          expect(apart, `${b.sel} clear of a chip ${JSON.stringify({ b, c })}`).toBe(true);
        }
      }
      // the nearest chip sits right after the title (the measured gap), not pushed past the controls
      expect(title.x - Math.max(...chips.map((c) => c.r)), 'right after the title').toBeLessThanOrEqual(40);
      // the controls: one row of their own at most (beside the title when the chips leave room, else the full row under it)
      expect(rowsOf(bs.slice(1)).length, JSON.stringify(bs)).toBe(1);
      expect(rowsOf(bs).length).toBeLessThanOrEqual(2);
      // CAMWALL-REDESIGN-2630 (owner approved the mockup, 10.12): the wall's toolbar is always its own row (sw-page actions-stack)
      await expect(page.locator('live-wall sw-page')).toHaveAttribute('data-actions', 'stack');
      expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight), 'no page scroll').toBeLessThanOrEqual(1);
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camwall-place3-${size.width}.png` });
    });
  }

  test('the tablet: at most two rows - the title and the controls (beside it or under it), the search between its 120 and 180 px', async ({ page }, info) => {
    test.skip(info.project.name !== 'tablet', 'the 1024 px tablet');
    await openWall(page);
    const bs = await boxes(page);
    // a row = the boxes whose vertical spans overlap (the title is taller than a control)
    const lines: { top: number; bottom: number }[] = [];
    for (const b of [...bs].sort((x, y) => x.y - y.y)) {
      const hit = lines.find((l) => b.y < l.bottom - 2 && b.y + b.h > l.top + 2);
      if (hit) hit.bottom = Math.max(hit.bottom, b.y + b.h);
      else lines.push({ top: b.y, bottom: b.y + b.h });
    }
    expect(lines.length, JSON.stringify(bs)).toBeLessThanOrEqual(2);
    const search = bs.find((b) => b.sel === '[data-wall-search]')!;
    expect(search.w).toBeGreaterThanOrEqual(119);
    expect(search.w).toBeLessThanOrEqual(181);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('16 cameras at 1920: an even split - no half-empty last row ("עמודות אוטו")', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own desktop sizes');
    // CAMWALL-FILL-2620 keeps the owner's rule (lead decision 10.12), with the tiles filling their cells (the default) as with 16:9; 2000 x 700 added
    for (const size of [{ width: 1920, height: 1080 }, { width: 1920, height: 760 }, { width: 2000, height: 700 }]) {
      await page.setViewportSize(size);
      await openWall(page);
      const cols = Number(await page.locator('live-wall .grid').getAttribute('data-wall-cols'));
      expect(16 % cols, `${size.width} x ${size.height}: ${cols} columns`).toBe(0);
      const tops = await page.locator('live-wall sw-camera-tile[data-cam]').evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().top)));
      const perRow = [...tops.reduce((m, y) => m.set(y, (m.get(y) ?? 0) + 1), new Map<number, number>()).values()];
      expect(new Set(perRow).size, `rows of ${perRow.join(' + ')}`).toBe(1);
    }
  });

  test('a manual column choice stays exactly as chosen', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop toolbar');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openWall(page, {}, 16, 6);
    await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-cols', '6');
    await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-cols-manual', '');
  });

  test('the phone keeps its icon row, unchanged', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phone');
    await openWall(page);
    await expect(page.locator('live-wall [data-wall-phone-bar][data-mode="icons"]')).toBeVisible();
    await expect(page.locator('live-wall sw-page')).not.toHaveAttribute('actions-inline', '');
    await expect(page.locator('live-wall sw-page')).not.toHaveAttribute('data-actions', /.+/);
    await expect(page.locator('live-wall [data-wall-search]')).toHaveCount(0);
  });
});
