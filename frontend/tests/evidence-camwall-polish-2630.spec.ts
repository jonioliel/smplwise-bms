import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// CAMWALL-REDESIGN-2630 step 4 (the polish pass):
//  - the single-camera screen: previous / next by the keyboard (the arrows by the page's direction, Page Down / Page Up) - never while a
//    field, a choice, a menu or the settings drawer has the keys - and by a sideways swipe on the picture (touch);
//  - the wall's stills (the plan's performance item): a page of 100 cameras whose recorder answers "busy" (503 snapshot_busy with
//    Retry-After, routers/cameras.py) - every tile asks again by itself after the server's wait and gets its picture; a real refusal
//    (404) is asked once more and then left alone;
//  - SW_SHOTS=<dir>: the design-pass pictures of the wall and the camera screen at 1920 / 1440 / 1366 / 1024 / a tablet / a phone, light
//    and dark (not assertions; the pass itself is in docs/changes/CAMWALL-REDESIGN-2630.md).
// Mocked API (page.route).
//   npx playwright test tests/evidence-camwall-polish-2630.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }, { id: 'f3', name: 'חניון' }];
const PERMS = ['video.live', 'events.read', 'playback.view', 'sources.configure'];

interface Opts {
  cams?: number;
  online?: boolean;
  /** the answer of GET cameras/<id>/snapshot.jpg; default: a picture */
  snapshot?: (id: string, nth: number) => { status: number; headers?: Record<string, string>; body?: Buffer | string; contentType?: string } | null;
  settings?: Record<string, unknown>;
  storage?: Record<string, string>;
}

interface Seen {
  /** when each snapshot request of a camera arrived (ms) */
  snaps: Map<string, number[]>;
}

async function mock(page: Page, o: Opts = {}): Promise<Seen> {
  const seen: Seen = { snaps: new Map() };
  const n = o.cams ?? 63;
  await page.addInitScript((storage) => {
    for (const k of ['sw.wall.count', 'sw.wall.cols', 'sw.wall.recorder', 'sw.wall.area', 'sw.wall.mode', 'sw.wall.view', 'sw.wall.tree', 'sw.wall.focus_n', 'sw.wall.floors', 'sw.wall.events', 'sw.wall.fill']) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
    if (!sessionStorage.getItem('sw.test.keep')) sessionStorage.removeItem('sw.wall.origin');
    sessionStorage.setItem('sw.test.keep', '1');
  }, o.storage ?? {});
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, bootstrap: false });
    if (p === 'cameras') {
      const cameras = Array.from({ length: n }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: `r${(i % 2) + 1}`, recorder_name: i % 2 ? 'מקליט חניון' : 'מקליט ראשי', channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: o.online ? (i % 9 === 8 ? 'offline' : 'online') : 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: [FLOORS[i % 3].id], area_id: i < 12 ? 'gate' : null,
        stream: { codec: 'H.264', resolution: '2560x1440', fps: 25, bitrate_kbps: 4096 },
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }, { id: 'r2', name: 'מקליט חניון' }], floors: FLOORS, can_sync: false, media: {} });
    }
    const day = /^cameras\/([^/]+)\/(events|recordings)$/.exec(p);
    if (day) {
      const date = url.searchParams.get('date') ?? '2026-12-10';
      const at = (min: number) => new Date(Date.parse(`${date}T00:00:00Z`) - 2 * 3_600_000 + min * 60_000).toISOString();
      if (day[2] === 'recordings') return json({ segments: [{ start_at: at(0), end_at: at(420), kind: 'continuous', track_id: 1 }, { start_at: at(200), end_at: at(214), kind: 'motion', track_id: 1 }], coverage: 'complete', matches: 2, pages: 1, searched_at: at(421), timezone: 'Asia/Jerusalem' });
      const events = Array.from({ length: 9 }, (_, i) => ({
        id: `ev${i + 1}`, raw_type: 'x', camera_id: day[1], channel: 1, occurred_at: at(35 + i * 41), ended_at: null, received_at: null, count: 1, details: {}, acked_at: null, acked_by_username: null,
        source: 'alertstream', type: i % 3 === 0 ? 'person' : 'motion', state: 'none', severity: 'alert', confidence: 'measured',
      }));
      return json({ camera_id: day[1], date, timezone: 'Asia/Jerusalem', events });
    }
    if (/^cameras\/[^/]+\/capabilities$/.test(p)) return json({ camera_id: p.split('/')[1], ptz: { state: 'unsupported', preset_count: null, reason: null }, audio: { state: 'unsupported', codec: null, reason: null }, video: null, channel: 1, source: 'nvr', read_only: true, writes: { ptz_move: 'not_offered', preset_recall: 'not_offered', talk: 'not_offered', reason: '' }, digital_zoom: 'browser_only', fetched_at: '2026-12-10T00:00:00Z', cached: false });
    if (p === 'events') {
      const now = Date.now();
      const ev = (id: string, cam: string, type: string, minAgo: number) => ({
        id, raw_type: type, camera_id: cam, channel: 1, occurred_at: new Date(now - minAgo * 60_000).toISOString(), ended_at: null, received_at: null, count: 1, details: {}, acked_at: null, acked_by_username: null,
        source: 'alertstream', type, state: 'none', severity: 'alert', confidence: 'measured', camera_name: `מצלמה ${cam.slice(1)}`,
      });
      return json({ events: [ev('e1', 'c3', 'motion', 2), ev('e2', 'c10', 'line', 5), ev('e3', 'c20', 'person', 90)], types: [], ingest: {}, next_cursor: null });
    }
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60, ...(o.settings ?? {}) }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    const snap = /^cameras\/([^/]+)\/snapshot\.jpg$/.exec(p);
    if (snap) {
      const list = seen.snaps.get(snap[1]) ?? [];
      list.push(Date.now());
      seen.snaps.set(snap[1], list);
      const a = o.snapshot?.(snap[1], list.length);
      if (a) return route.fulfill({ status: a.status, headers: a.headers, contentType: a.contentType ?? 'application/json', body: a.body ?? JSON.stringify({ code: a.status === 503 ? 'snapshot_busy' : 'not_found', user_message: 'x', retryable: a.status === 503, correlation_id: '', details: {} }) });
      return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    }
    if (/^events\/[^/]+\/thumbnail/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return seen;
}

const cam = (page: Page) => page.locator('sw-app live-camera');

async function openCamera(page: Page, id = 'c5', query = 'design=a') {
  await page.goto(`/?${query}#/live/cameras/${id}`);
  await expect(cam(page).locator('[data-camera-picture]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

test.describe('CAMWALL-REDESIGN-2630 step 4: previous / next by the keyboard and by a swipe', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('the arrow keys follow the page direction, Page Down / Page Up step too; a modifier, an open menu and the settings drawer keep the camera', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a keyboard');
    await mock(page);
    await openCamera(page, 'c5');
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 5 מתוך 63');
    // a right-to-left page: the LEFT arrow is the next camera (the way the toolbar's chevron points), the right one the previous
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/#\/live\/cameras\/c6$/);
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 6 מתוך 63');
    await page.keyboard.press('ArrowRight');
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 5 מתוך 63'); // a step is taken from the camera on screen
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/#\/live\/cameras\/c4$/);
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 4 מתוך 63');
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/#\/live\/cameras\/c5$/);
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 5 מתוך 63');
    await page.keyboard.press('PageUp');
    await expect(page).toHaveURL(/#\/live\/cameras\/c4$/);
    await expect(cam(page).locator('[data-camera-count]')).toHaveText('מצלמה 4 מתוך 63');
    // a modifier is the browser's own shortcut (Alt + arrow = history)
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Control+ArrowLeft');
    await expect(page).toHaveURL(/#\/live\/cameras\/c4$/);
    // "עוד" is open: the arrows are the menu's
    await cam(page).locator('[data-camera-more]').click();
    const menu = cam(page).locator('[data-camera-menu] .menu');
    await expect(menu).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/#\/live\/cameras\/c4$/);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    // the focus on the live / recordings choice: the arrows are the choice's
    await cam(page).locator('[data-camera-mode-key="live"]').focus();
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/#\/live\/cameras\/c4$/);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await cam(page).locator('[data-camera-picture]').click({ position: { x: 30, y: 30 } });
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/#\/live\/cameras\/c5$/);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/polish-2630-keyboard.png` });
  });

  test('the settings drawer open: the keys do not change the camera under it', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a keyboard');
    await mock(page);
    await openCamera(page, 'c5');
    await cam(page).locator('[data-camera-settings]').click();
    await expect(cam(page).locator('sw-drawer[data-camera-drawer] [data-camera-settings-body]')).toBeVisible();
    await settle(page); // the drawer's opening animation ends before the fact tile is measured
    // the design pass: a fact tile is one box (the older rows' own fill and 40 px boxes no longer reach its name and value)
    const fact = await cam(page).locator('[data-camera-facts] dd').first().evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, h: el.getBoundingClientRect().height }; });
    expect(fact.bg).toBe('rgba(0, 0, 0, 0)');
    expect(fact.h).toBeLessThan(40);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/#\/live\/cameras\/c5$/);
  });

  test('the last camera steps round to the first, in the wall order', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a keyboard');
    await mock(page);
    await openCamera(page, 'c63');
    await page.keyboard.press('PageDown');
    await expect(page).toHaveURL(/#\/live\/cameras\/c1$/);
  });

  test('touch: a sideways swipe on the picture is the next / previous camera; a vertical drag, a short one and a press on a key are not', async ({ page }, info) => {
    test.skip(info.project.name === 'desktop', 'touch (the tablet and the phone)');
    await mock(page);
    await openCamera(page, 'c5');
    const drag = (dx: number, dy: number, target = '[data-camera-picture]') =>
      cam(page).locator(target).first().evaluate((el, d) => {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 3;
        const ev = (type: string, cx: number, cy: number) => new PointerEvent(type, { bubbles: true, composed: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: cy });
        el.dispatchEvent(ev('pointerdown', x, y));
        el.dispatchEvent(ev('pointerup', x + d.dx, y + d.dy));
      }, { dx, dy });
    // a right-to-left page: the finger moving RIGHT brings the next camera (as the wall's pages turn)
    await drag(120, 6);
    await expect(page).toHaveURL(/#\/live\/cameras\/c6$/);
    await settle(page);
    await drag(-120, -4);
    await expect(page).toHaveURL(/#\/live\/cameras\/c5$/);
    await settle(page);
    await drag(30, 0); // too short
    await drag(20, 160); // a vertical drag
    await drag(100, 120); // not sideways enough
    const nav = cam(page).locator('[data-camera-bar] button').first();
    if (await nav.count()) await drag(140, 0, '[data-camera-bar] button'); // a drag that starts on a key is the key's
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/#\/live\/cameras\/c5$/);
    // nothing scrolls after the gesture
    const over = await page.evaluate(() => {
      const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
      return { y: document.scrollingElement!.scrollHeight - innerHeight, main: main ? main.scrollHeight - main.clientHeight : 0 };
    });
    expect(Math.max(over.y, over.main), 'no scroll was introduced').toBeLessThanOrEqual(1);
  });
});

test.describe('CAMWALL-REDESIGN-2630 step 4: the stills of a page of 100 cameras and a busy recorder', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('100 cameras: a tile answered "busy" asks again by itself after the server\'s wait and gets its picture; a refusal is not hammered', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the large wall');
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1920, height: 1080 });
    const busyOf = (id: string) => Number(id.slice(1)) % 2 === 0; // half the wall has no stored picture when the recorder is busy
    const seen = await mock(page, {
      cams: 100,
      online: true,
      storage: { 'sw.wall.count': 'all' },
      snapshot: (id, nth) => {
        if (id === 'c33') return { status: 404 }; // a real refusal
        if (busyOf(id) && nth <= (id === 'c40' ? 2 : 1)) return { status: 503, headers: { 'Retry-After': '1', 'Cache-Control': 'no-store' } };
        return null;
      },
    });
    await page.goto('/?design=a#/live/wall');
    await expect(page.locator('live-wall sw-camera-tile[data-cam]')).toHaveCount(100, { timeout: 30_000 });
    const tiles = page.locator('live-wall sw-camera-tile[data-cam]');
    const state = () =>
      tiles.evaluateAll((els) =>
        els.map((el) => {
          const img = el.shadowRoot?.querySelector('img.poster') as HTMLImageElement | null;
          return { id: (el as HTMLElement).dataset.cam!, live: el.hasAttribute('live'), offline: el.getAttribute('state') === 'offline', shown: !!img && img.complete && img.naturalWidth > 0 && img.style.visibility !== 'hidden' };
        }),
      );
    await page.waitForTimeout(600);
    const first = await state();
    // every still tile ends with a picture (c33, the refusal, stays empty); 1 s + up to a quarter for the retry, 2 s more for c40's second
    await expect
      .poll(async () => (await state()).filter((t) => !t.live && !t.offline && t.id !== 'c33' && !t.shown).map((t) => t.id), { timeout: 20_000, intervals: [500] })
      .toEqual([]);
    const now = await state();
    // a tile that held one of the 16 live places at any moment is not judged here (its player asks for its own poster)
    const everLive = new Set([...first.filter((t) => t.live), ...now.filter((t) => t.live)].map((t) => t.id));
    const stills = now.filter((t) => !everLive.has(t.id) && !t.offline);
    expect(stills.length, 'the still tiles of the page (100 less the live quota of 16 and the 11 offline cameras)').toBeGreaterThanOrEqual(70);
    expect(now.find((t) => t.id === 'c33')?.shown, 'the refused picture stays empty').toBe(false);
    const counts = (id: string) => seen.snaps.get(id) ?? [];
    for (const t of stills) {
      const times = counts(t.id);
      if (t.id === 'c33') continue;
      if (!busyOf(t.id)) {
        expect(times.length, `${t.id}: a picture that arrived is asked once`).toBe(1);
        continue;
      }
      const want = t.id === 'c40' ? 3 : 2;
      expect(times.length, `${t.id}: busy ${want - 1} time(s), then the picture`).toBe(want);
      expect(times[1] - times[0], `${t.id}: the retry waited for the server's Retry-After`).toBeGreaterThanOrEqual(950);
      if (want === 3) expect(times[2] - times[1], `${t.id}: the second wait is longer (doubled)`).toBeGreaterThanOrEqual(1900);
    }
    // the busy tiles did not ask again in one burst: their retries are spread (a quarter of the wait by the camera)
    const second = stills.filter((t) => busyOf(t.id)).map((t) => counts(t.id)[1] - counts(t.id)[0]);
    expect(Math.max(...second) - Math.min(...second), 'the retries are spread over time').toBeGreaterThanOrEqual(100);
    // the refusal: the picture and one more question, then nothing (not a retry loop)
    await page.waitForTimeout(4000);
    expect(counts('c33').length, 'a refused picture is asked once more, then left alone').toBe(2);
    // the page did not scroll and nothing else was asked meanwhile
    const total = [...seen.snaps.values()].reduce((a, l) => a + l.length, 0);
    console.log(`100-camera wall, busy recorder: ${stills.length} still tiles, ${total} snapshot requests in all (${stills.filter((t) => busyOf(t.id)).length} tiles were answered busy)`);
    expect(total, 'no request storm (measured: 136-152; under two per camera)').toBeLessThanOrEqual(170);
    const over = await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight);
    expect(over, 'no page scroll').toBeLessThanOrEqual(1);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/polish-2630-wall-100-busy.png` });
  });
});

test.describe('CAMWALL-REDESIGN-2630 step 4: what the design pass fixed', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  for (const size of [{ width: 1024, height: 768 }, { width: 1366, height: 768 }, { width: 1440, height: 900 }]) {
    test(`${size.width} x ${size.height}: the focus mode's toolbar (with the events panel key) is still one row`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own size');
      await page.setViewportSize(size);
      await mock(page, { storage: { 'sw.wall.mode': 'focus' } });
      await page.goto('/?design=a#/live/wall');
      await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('live-wall [data-wall-events-key]')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await settle(page);
      await page.waitForTimeout(800);
      const rows = await page.locator('live-wall [slot="actions"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => Math.round(r.top + r.height / 2)));
      expect(rows.length, 'the toolbar keys').toBeGreaterThanOrEqual(7);
      expect(Math.max(...rows) - Math.min(...rows), 'one toolbar row').toBeLessThanOrEqual(6);
      const over = await page.evaluate(() => ({ y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      expect(over.y, 'no page scroll').toBeLessThanOrEqual(1);
      expect(over.x, 'no sideways scroll').toBeLessThanOrEqual(0);
    });
  }

  test('a tablet held upright (820 x 1180): the neighbours are rows under the timeline, the picture takes the width; nothing scrolls', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 820, height: 1180 });
    await mock(page);
    await openCamera(page, 'c5');
    await expect(cam(page).locator('[data-camera-stacked]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-strip]')).toHaveCount(0);
    await page.waitForTimeout(600);
    const g = await cam(page).evaluate((el) => {
      const q = (s: string) => el.shadowRoot!.querySelector(s)!.getBoundingClientRect();
      const fit = q('[data-fit]');
      const pic = q('[data-camera-picture]');
      const tl = q('[data-camera-timeline]');
      const st = q('[data-camera-stacked]');
      const tiles = [...el.shadowRoot!.querySelectorAll('[data-camera-stacked] [data-beside-cam]')].map((t) => t.getBoundingClientRect());
      const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
      return { fitW: fit.width, fitB: fit.bottom, picW: pic.width, picB: pic.bottom, tlT: tl.top, tlB: tl.bottom, stT: st.top, stB: st.bottom, n: tiles.length, minH: Math.min(...tiles.map((t) => t.height)), lastB: Math.max(...tiles.map((t) => t.bottom)),
        y: document.scrollingElement!.scrollHeight - innerHeight, main: main ? main.scrollHeight - main.clientHeight : 0, vh: innerHeight };
    });
    expect(g.picW, 'the picture takes (almost) the whole width').toBeGreaterThanOrEqual(g.fitW * 0.9);
    expect(g.tlT).toBeGreaterThanOrEqual(g.picB);
    expect(g.stT).toBeGreaterThanOrEqual(g.tlB);
    expect(g.n, 'rows of neighbours').toBeGreaterThanOrEqual(6);
    expect(g.minH, 'a neighbour tile is a real picture').toBeGreaterThanOrEqual(90);
    expect(g.lastB, 'inside the window').toBeLessThanOrEqual(g.vh + 0.5);
    expect(g.vh - g.stB, 'no empty band left under the frame').toBeLessThanOrEqual(40);
    expect(Math.max(g.y, g.main), 'nothing scrolls').toBeLessThanOrEqual(1);
    // the settings drawer takes the side: the stacked rows give way while it is open
    await cam(page).locator('[data-camera-settings]').click();
    await expect(cam(page).locator('sw-drawer[data-camera-drawer] [data-camera-settings-body]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-stacked]')).toHaveCount(0);
  });

  test('a laptop keeps the strip beside the picture', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1366, height: 768 });
    await mock(page);
    await openCamera(page, 'c5');
    await expect(cam(page).locator('[data-camera-strip]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-stacked]')).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------------------------------- the design-pass pictures
const SVG = (id: string) => {
  const n = Number(id.slice(1)) || 1;
  const hue = (n * 47) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 28% 34%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 30% 16%)"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><path d="M0 250 L210 190 L430 215 L640 170 L640 360 L0 360 Z" fill="hsl(${hue} 18% 12%)" opacity=".7"/><rect x="${60 + (n % 5) * 40}" y="120" width="90" height="130" fill="hsl(${hue} 20% 46%)" opacity=".55"/></svg>`;
};
const SIZES = [
  { name: '1920', width: 1920, height: 1080 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1366', width: 1366, height: 768 },
  { name: '1024', width: 1024, height: 768 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'phone', width: 390, height: 844 },
];

test.describe('CAMWALL-REDESIGN-2630 step 4: the design-pass pictures (SW_SHOTS)', () => {
  test.skip(!process.env.SW_SHOTS, 'pictures only: set SW_SHOTS=<dir>');
  for (const scheme of ['light', 'dark']) {
    for (const s of SIZES) {
      test(`${s.name} ${scheme}: the wall and the camera screen`, async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'one project takes the pictures');
        test.setTimeout(120_000);
        await page.setViewportSize({ width: s.width, height: s.height });
        await page.emulateMedia({ colorScheme: scheme as 'light' | 'dark' });
        await mock(page, { online: true, snapshot: (id) => ({ status: 200, contentType: 'image/svg+xml', body: SVG(id) }) });
        const q = `design=a&scheme=${scheme}`;
        const dir = process.env.SW_SHOTS!;
        await page.goto(`/?${q}#/live/wall`);
        await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${dir}/dp-wall-${s.name}-${scheme}.png` });
        if (s.width >= 768) {
          await page.locator('live-wall [data-wall-focus-key]').click();
          await settle(page);
          await page.waitForTimeout(600);
          await page.screenshot({ path: `${dir}/dp-wall-focus-${s.name}-${scheme}.png` });
          await page.locator('live-wall [data-wall-focus-key]').click();
        }
        await page.locator('live-wall [data-wall-more]').first().click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${dir}/dp-wall-more-${s.name}-${scheme}.png` });
        await openCamera(page, 'c5', q);
        await expect(cam(page).locator('[data-camera-timeline]')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${dir}/dp-camera-${s.name}-${scheme}.png` });
        await cam(page).locator('[data-camera-more]').click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${dir}/dp-camera-more-${s.name}-${scheme}.png` });
        await page.keyboard.press('Escape');
        if (await cam(page).locator('[data-camera-settings]').count()) {
          await cam(page).locator('[data-camera-settings]').click();
          await page.waitForTimeout(700);
          await page.screenshot({ path: `${dir}/dp-camera-settings-${s.name}-${scheme}.png` });
        }
      });
    }
  }
});
