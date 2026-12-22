import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// CAMWALL-REDESIGN-2630 step 2 (owner approved the round-2 mockup on 10.12; private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md,
// decisions 1 and 12-18): the single-camera screen and "הוסף מצלמה".
//  - one toolbar row under the title: live / recordings, previous / next ("מצלמה 5 מתוך 63") in the order of the wall the camera was
//    opened from, the settings key and "עוד"; the back button returns to that wall (the same page);
//  - the picture as large as the room allows with its keys on it, the day timeline under it (a press opens the recording of that hour),
//    the camera's events and its neighbours beside it on a large screen (B), a neighbours strip on a laptop (A), the phone form;
//  - the settings in a side drawer: the picture moves aside and stays in sight; a sheet on a phone;
//  - the place kept for moving a camera, only on a camera that can move;
//  - "הוסף מצלמה" in the user menu on every screen, only for a user holding sources.configure AND system.configure;
//  - nothing scrolls at 1920, 1440, a laptop, a tablet or a phone.
// Mocked API (page.route): 63 cameras on two recorders and three floors; c1-c12 share an area. The cameras are offline unless a test
// says otherwise (no stream is opened).
//   npx playwright test tests/evidence-camera-screen-2630.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }, { id: 'f3', name: 'חניון' }];
const BASE_PERMS = ['video.live', 'events.read', 'playback.view'];

interface Opts {
  perms?: string[];
  ptz?: boolean;
  events?: number;
  record?: boolean;
}

interface Seen {
  day: string[];
  standalone: number;
}

async function mock(page: Page, o: Opts = {}): Promise<Seen> {
  const seen: Seen = { day: [], standalone: 0 };
  await page.addInitScript(() => {
    for (const k of ['sw.wall.count', 'sw.wall.cols', 'sw.wall.recorder', 'sw.wall.area', 'sw.wall.mode', 'sw.wall.view', 'sw.wall.tree', 'sw.wall.focus_n', 'sw.wall.floors', 'sw.wall.events', 'sw.wall.fill']) localStorage.removeItem(k);
    if (!sessionStorage.getItem('sw.test.keep')) sessionStorage.removeItem('sw.wall.origin');
    sessionStorage.setItem('sw.test.keep', '1');
  });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const perms = o.perms ?? BASE_PERMS;
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') {
      const cameras = Array.from({ length: 63 }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: `r${(i % 2) + 1}`, recorder_name: i % 2 ? 'מקליט חניון' : 'מקליט ראשי', channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: [FLOORS[i % 3].id], area_id: i < 12 ? 'gate' : null,
        stream: { codec: 'H.264', resolution: '2560x1440', fps: 25, bitrate_kbps: 4096 },
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }, { id: 'r2', name: 'מקליט חניון' }], floors: FLOORS, can_sync: perms.includes('sources.configure'), media: {} });
    }
    const day = /^cameras\/([^/]+)\/(events|recordings)$/.exec(p);
    if (day) {
      seen.day.push(`${day[2]}:${day[1]}:${url.searchParams.get('date')}`);
      const date = url.searchParams.get('date') ?? '2026-12-10';
      // the day in Asia/Jerusalem (UTC+2 in December): local 00:00 = the previous day 22:00Z
      const at = (min: number) => new Date(Date.parse(`${date}T00:00:00Z`) - 2 * 3_600_000 + min * 60_000).toISOString();
      if (day[2] === 'recordings') {
        return json({ segments: [{ start_at: at(0), end_at: at(60), kind: 'continuous', track_id: 1 }, { start_at: at(20), end_at: at(24), kind: 'motion', track_id: 1 }], coverage: 'complete', matches: 2, pages: 1, searched_at: at(61), timezone: 'Asia/Jerusalem', note: '', camera_id: day[1], from: at(0), to: at(1440), track_id: 1 });
      }
      const n = o.events ?? 9;
      const events = Array.from({ length: n }, (_, i) => ({
        id: `ev${i + 1}`, raw_type: 'x', camera_id: day[1], channel: 1, occurred_at: at(5 + i * 5), ended_at: null, received_at: null, count: 1, details: {}, acked_at: null, acked_by_username: null,
        source: 'alertstream', type: i % 3 === 0 ? 'person' : 'motion', state: 'none', severity: 'alert', confidence: 'measured',
      }));
      return json({ camera_id: day[1], date, timezone: 'Asia/Jerusalem', events });
    }
    if (/^cameras\/[^/]+\/capabilities$/.test(p)) {
      return json({ camera_id: p.split('/')[1], ptz: { state: o.ptz ? 'supported' : 'unsupported', preset_count: o.ptz ? 4 : null, reason: null }, audio: { state: 'unsupported', codec: null, reason: null }, video: null, channel: 1, source: 'nvr', read_only: true, writes: { ptz_move: 'not_offered', preset_recall: 'not_offered', talk: 'not_offered', reason: '' }, digital_zoom: 'browser_only', fetched_at: '2026-12-10T00:00:00Z', cached: false });
    }
    if (/^cameras\/[^/]+\/record$/.test(p) && o.record) return json({ camera_id: p.split('/')[1], can_write: true, track_id: 1, active: null });
    if (p === 'cameras/standalone' && route.request().method() === 'POST') {
      seen.standalone += 1;
      return json({ id: 'c1', standalone: true, area_id: null, name: 'שער אחורי' });
    }
    if (p === 'events') return json({ events: [], types: [], ingest: {}, next_cursor: null });
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    if (/^events\/[^/]+\/thumbnail/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return seen;
}

const cam = (page: Page) => page.locator('sw-app live-camera');

/** the header fit and the screen's own measure run after the first frames: wait until the picture stops moving */
async function stable(page: Page) {
  await settle(page);
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify([await cam(page).locator('[data-camera-picture]').boundingBox(), await cam(page).locator('sw-page').getAttribute('data-actions')]);
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 15_000, intervals: [400, 400, 400, 600, 800, 1000] })
    .toBe(true);
}

async function openCamera(page: Page, id = 'c5') {
  await page.goto(`/?design=a#/live/cameras/${id}`);
  await expect(cam(page).locator('[data-camera-picture]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await stable(page);
}

/** nothing scrolls (the page, the shell's main area, the screen), nothing is wider than the window, and the frame's parts end inside it */
async function expectNoScroll(page: Page) {
  const g = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    const screen = main?.querySelector('live-camera') as HTMLElement | null;
    const over = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
    const root = screen?.shadowRoot;
    const parts = [...(root?.querySelectorAll('[data-camera-picture], [data-camera-timeline], [data-camera-side], [data-camera-strip], [data-camera-bar], [data-camera-beside]') ?? [])].map((e) => {
      const r = e.getBoundingClientRect();
      return { b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height };
    });
    return { y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth, main: over(main), screen: over(screen), h: innerHeight, w: innerWidth, parts };
  });
  expect(g.y, 'no page scroll').toBeLessThanOrEqual(1);
  expect(g.x, 'no sideways scroll').toBeLessThanOrEqual(0);
  expect(Math.max(g.main, g.screen), 'the shell and the screen do not scroll').toBeLessThanOrEqual(1);
  for (const p of g.parts) {
    expect(p.b, 'inside the window (bottom)').toBeLessThanOrEqual(g.h + 0.5);
    expect(p.l, 'inside the window (left)').toBeGreaterThanOrEqual(-0.5);
    expect(p.r, 'inside the window (right)').toBeLessThanOrEqual(g.w + 0.5);
  }
}

async function oneToolbarRow(page: Page) {
  const ys = await cam(page).locator('[slot="actions"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => r.top + r.height / 2));
  expect(ys.length).toBeGreaterThanOrEqual(2);
  expect(Math.max(...ys) - Math.min(...ys), 'one row of keys').toBeLessThanOrEqual(6);
}

async function openMore(page: Page) {
  const menu = cam(page).locator('[data-camera-menu] .menu');
  if (!(await menu.isVisible().catch(() => false))) await cam(page).locator('[data-camera-more]').click();
  await expect(menu).toBeVisible();
  return menu;
}

/** the user menu's key: on the rail (desktop, tablet) or in the bottom bar (phone) */
const meKey = (page: Page) => page.locator('sw-app [data-profile-menu], sw-app [data-nav-me]').locator('visible=true').first();

async function openUserMenu(page: Page) {
  await meKey(page).click();
  await expect(page.locator('sw-app sw-user-menu [data-menu-level="main"]')).toBeVisible();
}

test.describe('CAMWALL-REDESIGN-2630 step 2: the camera screen', () => {
  const DESKTOPS = [
    { size: { width: 1920, height: 1080 }, form: 'wide' },
    { size: { width: 1440, height: 900 }, form: 'laptop' },
    { size: { width: 1366, height: 768 }, form: 'laptop' },
    { size: { width: 1024, height: 768 }, form: 'laptop' },
  ];
  for (const d of DESKTOPS) {
    test(`${d.size.width} x ${d.size.height}: one toolbar row, the picture with its keys, the day timeline, ${d.form === 'wide' ? 'the events panel and the neighbours' : 'the neighbours strip'}; no scroll`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own sizes');
      await page.setViewportSize(d.size);
      await mock(page);
      await openCamera(page);
      await expect(cam(page).locator('sw-page')).toHaveAttribute('data-camera-form', d.form);
      await oneToolbarRow(page);
      await expectNoScroll(page);
      await expect(page.locator('sw-app')).not.toHaveAttribute('data-dd-fallback', /.*/);
      // the picture is 16:9 (a little taller when a few pixels are left over), its keys are inside it, the timeline right under it
      const pic = (await cam(page).locator('[data-camera-picture]').boundingBox())!;
      expect(pic.width / pic.height).toBeGreaterThan(1.55);
      expect(pic.width / pic.height).toBeLessThan(1.79);
      const bar = (await cam(page).locator('[data-camera-bar]').boundingBox())!;
      expect(bar.y).toBeGreaterThan(pic.y);
      expect(bar.y + bar.height).toBeLessThan(pic.y + pic.height);
      const tl = (await cam(page).locator('[data-camera-timeline]').boundingBox())!;
      expect(tl.y - (pic.y + pic.height)).toBeGreaterThanOrEqual(6);
      expect(tl.y - (pic.y + pic.height)).toBeLessThanOrEqual(12);
      await expect(cam(page).locator('[data-camera-timeline] sw-timeline')).toBeVisible();
      // the neighbours are the same area first (c1-c12 share one): never the camera itself
      const beside = await cam(page).locator('[data-beside-cam]').evaluateAll((els) => els.map((e) => e.getAttribute('data-beside-cam')));
      expect(beside.length).toBeGreaterThanOrEqual(2);
      expect(beside).not.toContain('c5');
      expect(beside[0]).toBe('c1');
      if (d.form === 'wide') {
        await expect(cam(page).locator('[data-camera-side] [data-camera-event]')).toHaveCount(6);
        await expect(cam(page).locator('[data-camera-side] [data-camera-events-all]')).toHaveAttribute('href', '#/investigate/events?camera=c5');
        await expect(cam(page).locator('[data-camera-strip]')).toHaveCount(0);
      } else {
        await expect(cam(page).locator('[data-camera-strip]')).toBeVisible();
        await expect(cam(page).locator('[data-camera-side]')).toHaveCount(0);
      }
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-${d.size.width}.png` });
    });
  }

  test('from the wall: the camera knows its wall - previous / next walk the wall order, back returns to the same page', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the desktop toolbar');
    await page.setViewportSize({ width: 1440, height: 900 });
    await mock(page);
    await page.addInitScript(() => localStorage.setItem('sw.wall.count', '12'));
    await page.goto('/?design=a#/live/wall');
    await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('live-wall [data-wall-pager] .pg').last().click();
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c13"]')).toBeVisible();
    await page.locator('live-wall sw-camera-tile[data-cam="c14"]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c14$/);
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 14 מתוך 63');
    await cam(page).locator('[data-camera-next]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c15$/);
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 15 מתוך 63');
    await cam(page).locator('[data-camera-prev]').click();
    await cam(page).locator('[data-camera-prev]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c13$/);
    await expect(cam(page).locator('sw-page')).toHaveAttribute('heading', 'מצלמה 13');
    // back: the wall, on the page the camera was opened from (page 2: cameras 13-24)
    await cam(page).locator('sw-page [data-page-back], sw-page').first().evaluate((el) => (el.shadowRoot?.querySelector('[data-page-back]') as HTMLElement | null)?.click());
    await expect(page).toHaveURL(/#\/live\/wall$/);
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c13"]')).toBeVisible();
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c1"]')).toHaveCount(0);
  });

  test('opened by its address: the whole list is walked and back is the plain wall', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the desktop toolbar');
    await mock(page);
    await openCamera(page, 'c63');
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 63 מתוך 63');
    await cam(page).locator('[data-camera-next]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c1$/);
    await expect(cam(page).locator('sw-page')).toHaveAttribute('backHref', '/live/wall');
  });

  test('the settings drawer: the picture moves aside and stays whole in sight, the side panel gives way; closing brings it back', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mock(page, { perms: [...BASE_PERMS, 'sources.configure'] });
    await openCamera(page);
    const before = (await cam(page).locator('[data-camera-picture]').boundingBox())!;
    await cam(page).locator('[data-camera-settings]').click();
    const panel = cam(page).locator('sw-drawer[data-camera-drawer]');
    await expect(panel.locator('[data-camera-settings-body]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-settings]')).toHaveAttribute('aria-expanded', 'true');
    await stable(page);
    await expect(cam(page).locator('[data-camera-side]')).toHaveCount(0);
    await settle(page); // stable() settled and polled already; the spec lint asks for the wait right before the measures
    const drawer = await panel.evaluate((el) => { const r = el.shadowRoot!.querySelector('.panel')!.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
    const pic = (await cam(page).locator('[data-camera-picture]').boundingBox())!;
    // Hebrew: the drawer opens from the right; the picture is wholly to its left, still 16:9 and still large
    expect(pic.x + pic.width).toBeLessThanOrEqual(drawer.l + 0.5);
    expect(pic.width).toBeGreaterThan(before.width * 0.6);
    expect(drawer.b).toBeLessThanOrEqual(1080 + 0.5);
    await expectNoScroll(page);
    // the rows the screen had under "הגדרות מצלמה": the facts, the name, the details
    await expect(panel.locator('[data-camera-facts]')).toContainText('קומה 1');
    await expect(panel.locator('[data-camera-rename]')).toBeVisible();
    await panel.locator('[data-acc-details] > summary').click();
    await expect(panel.locator('[data-acc-details] dl')).toContainText('2560x1440');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-drawer-1920.png` });
    await cam(page).locator('[data-camera-settings]').click();
    await expect(panel.locator('[data-camera-settings-body]')).toHaveCount(0);
    await expect(cam(page).locator('[data-camera-side]')).toBeVisible();
  });

  test('"עוד": quality, transport, refresh, show on the map - and never "add camera"', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'the phone has its own test');
    // PAGE-ACCESS-2770: the map is offered to a person who may open it (`map.read`)
    await mock(page, { perms: [...BASE_PERMS, 'map.read', 'sources.configure', 'system.configure'] });
    await openCamera(page);
    const menu = await openMore(page);
    await expect(menu.locator('sw-segmented[data-quality]')).toBeVisible();
    await expect(menu.locator('sw-segmented[data-transport-choice]')).toHaveAttribute('data-transport-choice', 'auto');
    await expect(menu.locator('[data-camera-menu-item="refresh"]')).toBeVisible();
    await expect(menu.locator('[data-camera-menu-item="map"]')).toBeVisible();
    await expect(menu).not.toContainText('הוסף מצלמה');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-more-${info.project.name}.png` });
    await menu.locator('[data-camera-menu-item="map"]').click();
    await expect(page).toHaveURL(/#\/explore\/floors\/f2$/);
  });

  test('"עוד" of a person without the map does not offer it', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'the phone has its own test');
    await mock(page);
    await openCamera(page);
    const menu = await openMore(page);
    await expect(menu.locator('[data-camera-menu-item="refresh"]')).toBeVisible();
    await expect(menu.locator('[data-camera-menu-item="map"]')).toHaveCount(0);
  });

  test('the day timeline reads the camera\'s day once; an event row opens the recording just before it; live / recordings opens the camera\'s recordings', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    const seen = await mock(page);
    await openCamera(page);
    await expect(cam(page).locator('[data-camera-timeline]')).toHaveAttribute('data-ready', 'yes');
    expect(seen.day.filter((x) => x.startsWith('recordings:c5:')).length).toBe(1);
    expect(seen.day.filter((x) => x.startsWith('events:c5:')).length).toBe(1);
    // newest first: ev9 at 00:45
    const first = cam(page).locator('[data-camera-event]').first();
    await expect(first).toHaveAttribute('data-camera-event', 'ev9');
    await expect(first).toContainText('00:45');
    await first.click();
    await expect(page).toHaveURL(/#\/investigate\/playback\?camera=c5&t=\d{4}-\d\d-\d\dT22%3A44%3A45\.000Z$/);
    await page.goBack();
    await expect(cam(page).locator('[data-camera-picture]')).toBeVisible();
    await cam(page).locator('[data-camera-mode-key="rec"]').click();
    await expect(page).toHaveURL(/#\/investigate\/playback\?camera=c5$/);
  });

  test('no events.read: no events request, no events panel - the neighbours take the side panel', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    const seen = await mock(page, { perms: ['video.live'] });
    await openCamera(page);
    await expect(cam(page).locator('[data-camera-timeline]')).toHaveAttribute('data-ready', 'yes');
    expect(seen.day.some((x) => x.startsWith('events:'))).toBe(false);
    await expect(cam(page).locator('[data-camera-side] [data-camera-events]')).toHaveCount(0);
    await expect(cam(page).locator('[data-camera-side] [data-camera-events-all]')).toHaveCount(0);
    expect(await cam(page).locator('[data-camera-side] [data-beside-cam]').count()).toBeGreaterThanOrEqual(8);
    await expectNoScroll(page);
  });

  test('the place for moving the camera: drawn on a camera that can move, with nothing to press; nothing on a fixed camera', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mock(page, { ptz: true });
    await openCamera(page);
    const place = cam(page).locator('[data-camera-side] [data-ptz-place]');
    await expect(place).toBeVisible();
    await expect(place).toContainText('הזזת מצלמה');
    await expect(place.locator('button, a, input')).toHaveCount(0);
    await expectNoScroll(page);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-ptz-place-1920.png` });
  });

  test('a fixed camera has no movement place', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one size is enough');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mock(page);
    await openCamera(page);
    await expect(cam(page).locator('[data-camera-side]')).toBeVisible();
    await expect(cam(page).locator('[data-ptz-place]')).toHaveCount(0);
  });

  test('record on the picture: only for a user who may record, one key', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one size is enough');
    await mock(page, { record: true });
    await openCamera(page);
    await expect(cam(page).locator('[data-camera-bar] [data-record-key]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-bar] [data-record-key]')).toContainText('הקלט');
    await mock(page);
    await openCamera(page, 'c6');
    await expect(cam(page).locator('[data-camera-bar]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-bar] [data-record-key]')).toHaveCount(0);
  });

  test('the phone: the picture, a row of keys under it, previous / next on the picture, the timeline, the neighbours; no scroll; the settings open as a sheet', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phone');
    await mock(page, { perms: [...BASE_PERMS, 'sources.configure'] });
    await openCamera(page);
    await expect(cam(page).locator('sw-page')).toHaveAttribute('data-camera-form', 'phone');
    await expectNoScroll(page);
    const pic = (await cam(page).locator('[data-camera-picture]').boundingBox())!;
    const keys = (await cam(page).locator('[data-camera-bar]').boundingBox())!;
    expect(keys.y).toBeGreaterThanOrEqual(pic.y + pic.height);
    await expect(cam(page).locator('[data-camera-pager]')).toHaveCount(0);
    await expect(cam(page).locator('[data-camera-picture] [data-camera-next]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-timeline]')).toBeVisible();
    expect(await cam(page).locator('[data-beside-cam]').count()).toBeGreaterThanOrEqual(2);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-phone.png` });
    await cam(page).locator('[data-camera-picture] [data-camera-next]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c6$/);
    await stable(page);
    await cam(page).locator('[data-camera-settings]').click();
    const sheet = cam(page).locator('sw-drawer[data-camera-drawer]');
    await expect(sheet.locator('[data-camera-settings-body]')).toBeVisible();
    await settle(page);
    const box = await sheet.evaluate((el) => { const r = el.shadowRoot!.querySelector('.panel')!.getBoundingClientRect(); return { t: r.top, b: r.bottom, w: r.width, vw: innerWidth, vh: innerHeight }; });
    expect(box.w).toBeGreaterThanOrEqual(box.vw - 1);
    expect(Math.round(box.b)).toBe(box.vh);
    expect(box.t, 'a sheet from the bottom: the top of the screen stays in sight').toBeGreaterThan(40);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-phone-settings.png` });
  });
});

test.describe('CAMWALL-REDESIGN-2630 step 2: "הוסף מצלמה" in the user menu (owner decision 1)', () => {
  const ADMIN = [...BASE_PERMS, 'sources.configure', 'system.configure'];
  const item = (page: Page) => page.locator('sw-app sw-user-menu [data-menu-screen-edit="add-camera"]');

  for (const hash of ['#/live/wall', '#/live/cameras/c5', '#/investigate/events']) {
    test(`a system administrator sees it on ${hash}`, async ({ page }) => {
      await mock(page, { perms: ADMIN });
      await page.goto(`/?design=a${hash}`);
      await expect(meKey(page)).toBeVisible({ timeout: 30_000 });
      await openUserMenu(page);
      await expect(item(page)).toBeVisible();
      await expect(item(page)).toContainText('הוסף מצלמה');
    });
  }

  for (const [name, perms] of [['sources.configure alone', [...BASE_PERMS, 'sources.configure']], ['system.configure alone', [...BASE_PERMS, 'system.configure']], ['a viewer', BASE_PERMS]] as const) {
    test(`not offered to ${name}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'one size is enough');
      await mock(page, { perms: [...perms] });
      await page.goto('/?design=a#/live/wall');
      await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
      await openUserMenu(page);
      await expect(item(page)).toHaveCount(0);
    });
  }

  test('the item opens the add dialog (name, area, addresses, the stream check, the network search link); adding opens the new camera', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one size is enough');
    const seen = await mock(page, { perms: ADMIN });
    await page.goto('/?design=a#/live/wall');
    await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
    // the wall itself never offers it: not in its toolbar, not in "עוד"
    await expect(page.locator('live-wall')).not.toContainText('הוסף מצלמה');
    await openUserMenu(page);
    await item(page).click();
    const dlg = page.locator('sw-app camera-source-dialog[data-add-camera]');
    await expect(dlg.locator('[data-source-name]')).toBeVisible();
    await expect(dlg.locator('[data-source-area]')).toBeVisible();
    await expect(dlg.locator('[data-source-url="main"]')).toBeVisible();
    await expect(dlg.locator('[data-source-url="sub"]')).toBeVisible();
    await expect(dlg.locator('[data-source-test]')).toBeVisible();
    await expect(dlg.locator('[data-source-find]')).toHaveAttribute('href', '#/system/security/nvr');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/camera-2630-add-camera.png` });
    await dlg.locator('[data-source-name]').fill('שער אחורי');
    await dlg.locator('[data-source-url="main"]').fill('rtsp://camera.example/stream1');
    await dlg.locator('[data-source-save]').click();
    await expect(page).toHaveURL(/#\/live\/cameras\/c1$/);
    expect(seen.standalone).toBe(1);
  });
});
