import { test, expect, type Page } from '@playwright/test';
import { allPlaying, asked, fakeDecodeMedia, pass, probe, setCapacity, setDead, setFlaky, until, type Probe } from './helpers/decode-media';

// KIOSK-WALL-2641: the screens nobody operates - the kiosk wall (#/kiosk/all) and the wall display (sw-wall, a wall user's tablet or
// monitor) - answer a device that cannot decode its page with the camera wall's own mechanism (WALL-PERF-2640; screens/wall-shortage.ts).
// On the built app with a mocked API and the fake media of helpers/decode-media.ts, in the page's own clock: hours pass in seconds. What
// it does not prove: a real decoder, a real relay, a real display (docs/changes/KIOSK-WALL-2641.md, NOT_RUN).
//   npx playwright test tests/evidence-kiosk-wall-2641.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
/** one opaque magenta pixel: a picture nothing on these screens looks like */
const MAGENTA = Buffer.from([...Buffer.from('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 255, 0, 255, 255, 255, 255, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b]);
const START = new Date('2026-12-14T10:00:00+02:00');
const MIN = 60_000;
/** how much of the page's time the "nothing piles up" tests turn pages for (13 s of a real one each; the longer run of the change note: SW_KIOSK_SOAK_MIN=60) */
const SOAK = Number(process.env.SW_KIOSK_SOAK_MIN || 10) * MIN;
const SHOTS = process.env.SW_SHOTS ?? '';
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` });
};

interface Server {
  healthy: boolean;
  cams: number;
  /** the wall display's profile and its alerts */
  wall: { config: Record<string, unknown>; alerts: Record<string, unknown>[] } | null;
  push: ((m: unknown) => void) | null;
  /** the display's own socket closes */
  drop: (() => void) | null;
  snapshots: Map<string, number>;
  /** pictures wait for this before they are answered; null = at once */
  slow: Promise<void> | null;
  /** pictures are refused */
  noPictures: boolean;
  picture: Buffer;
  /** snapshots.max_age_s: how often a still asks again */
  refreshS: number;
  /** cameras whose live stream is refused from the start */
  dead: string[];
  /** cameras the server lists as offline */
  offline: string[];
  /** the video service answers */
  video: boolean;
  /** nothing of the server answers the display */
  down: boolean;
}

const WALL_CFG = {
  cameras: [], scope: 'cameras', layout: 'auto', grid: 'auto', rotate_s: 0, stream: 'sub', strip: ['clock', 'date', 'health'], state_entities: [], show_map: false, theme: 'dark',
  alerts: { enabled: true, categories: ['safety'], min_severity: 'alert', ack_allowed: false, takeover_timeout_s: 120, sound: false },
  frame: { enabled: false, folder: null as string | null, idle_min: 1, interval_s: 5, fit: 'contain', clock: true, motion: 'none' },
  burn_in: { shift: false, dim_after_min: 0, dim_to: 0.6, shuffle_h: 0 },
  schedule: { windows: [] as unknown[], wake_on_alert_severity: 'critical', wake_on_touch: true },
  offline: { show_last_frame_s: 60, then: 'clock' },
};

async function serve(page: Page, o: Partial<Server>, capacity: number): Promise<Server> {
  const st: Server = { healthy: true, cams: 12, wall: null, push: null, drop: null, snapshots: new Map(), slow: null, noPictures: false, picture: GIF, refreshS: 60, dead: [], offline: [], video: true, down: false, ...o };
  await fakeDecodeMedia(page, capacity, START, st.dead);
  await page.routeWebSocket(/\/api\/v1\/wall\/ws/, (ws) => {
    if (st.down) return void ws.close();
    st.drop = () => void ws.close();
    ws.onMessage(() => {});
    ws.send(JSON.stringify({ version: 1, type: 'hello', payload: { version: 1, state: 'ok' } }));
    st.push = (m) => ws.send(JSON.stringify(m));
  });
  await page.routeWebSocket(/\/api\/v1\/(me|ha)\/ws/, () => {});
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (st.down) return json({ code: 'down', user_message: 'x' }, 503);
    const cams = Array.from({ length: st.cams }, (_, i) => ({ id: `c${i + 1}`, name: `מצלמה ${i + 1}` }));
    const still = /^cameras\/([^/]+)\/snapshot\.jpg$/.exec(path);
    if (still) {
      st.snapshots.set(still[1], (st.snapshots.get(still[1]) ?? 0) + 1);
      if (st.noPictures) return json({ code: 'snapshot_failed', user_message: 'x' }, 502);
      if (st.slow) await st.slow;
      return route.fulfill({ status: 200, contentType: 'image/gif', body: st.picture }).catch(() => undefined); // the page may have gone on
    }
    if (path === 'me') {
      return json({
        user: { id: 'u', username: 'lobby', display_name: 'לובי', source: 'ingress' }, channel: 'local', remote: null, active: true, mode: 'full',
        bindings: [{ id: 'b', role_id: 'kiosk', role_name: 'x', scope_type: 'installation', scope_id: '*', scope_name: 'x', effect: 'allow' }],
        permissions_installation: ['video.live'], permissions_any: ['video.live', 'map.read', 'wall.view'], has_access: true, permission_revision: 1, permissions_fingerprint: 'f', permissions_changed: false, bootstrap_state: 'done',
        wall: st.wall ? { enabled: true, profile_version: 1 } : null,
      });
    }
    if (path === 'health/summary') return st.healthy ? json({ status: 'ok', items: [], checked_at: START.toISOString(), version: 'test' }) : json({ code: 'down', user_message: 'x' }, 503);
    if (path === 'health/video') return json({ state: st.video ? 'reachable' : 'unreachable', configured: true, failures: 0 });
    if (path === 'cameras') {
      const codec = { codec: 'H.264', webrtc: 'ok' };
      return json({ cameras: cams.map((c, i) => ({ ...c, recorder_id: 'r', channel: i + 1, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2, status: st.offline.includes(c.id) ? 'offline' : 'online', last_seen_at: null, can_view_live: true, encoding: { main: codec, sub: codec } })), recorder: null, can_sync: false, media: {} });
    }
    if (path === 'settings') return json({ settings: { 'ui.design': 'a', 'media.transport_default': 'auto', 'media.max_live_sessions': 32, 'snapshots.max_age_s': st.refreshS }, can_edit: false });
    if (path === 'wall/config' && st.wall) return json({ title: 'לובי', area_id: null, floor_id: null, version: 1, config: { ...WALL_CFG, ...st.wall.config, cameras: cams.map((c) => c.id) }, cameras: cams, server_time: START.toISOString(), zone: 'Asia/Jerusalem', alerts: st.wall.alerts });
    if (path === 'wall/states') return json({ states: [] });
    if (path === 'wall/announcement') return json({ announcement: null, poll_s: 0 });
    if (path === 'wall/frame/list') return json({ photos: [{ id: 'p1', w: 1, h: 1 }, { id: 'p2', w: 1, h: 1 }] });
    if (/^wall\/frame\//.test(path)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return st;
}

/** the pictures of the next requests wait until the answer is called */
const holdPictures = (st: Server): (() => void) => {
  let go!: () => void;
  st.slow = new Promise<void>((r) => (go = r));
  return () => {
    st.slow = null;
    go();
  };
};

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
};
/** one log line per step: what whoever looks for the reason finds */
const stepsOf = (page: Page, name: string) => {
  const steps: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'warning' && m.text().startsWith(`${name}:`)) steps.push(/plain tiles first|keeping \d+|stalled|.*/.exec(m.text().replace(/^.*live tiles; /, ''))![0]);
  });
  return steps;
};
/** nothing is left behind by turning pages */
const steady = (first: Probe, last: Probe, tiles: number) => {
  expect(last.open).toBeLessThanOrEqual(tiles);
  expect(last.peak).toBeLessThanOrEqual(tiles);
  expect(last.timers).toBeLessThanOrEqual(first.timers + 4);
  expect(last.listeners).toBeLessThanOrEqual(first.listeners + tiles); // a player that is connecting has one more than one that plays
  expect(last.blobs).toBeLessThanOrEqual(first.blobs + 4);
};

test.describe('the kiosk wall', () => {
  const live = (page: Page) => page.locator('kiosk-wall sw-live-player');
  const stills = (page: Page) => page.locator('kiosk-wall [data-kiosk-still]');
  const lean = (page: Page) => page.locator('kiosk-wall sw-camera-tile[lean]');
  const grid = (page: Page) => page.locator('kiosk-wall .grid');
  const count = (page: Page) => page.locator('kiosk-wall [data-kiosk-live-count]');
  const pill = (page: Page) => page.locator('kiosk-wall [data-kiosk-page]');
  const fewer = async (page: Page) => (await grid(page).getAttribute('data-decode')) === 'fewer';
  const open = async (page: Page, query: string) => {
    await page.goto(`/?design=a#/kiosk/all?${query}`);
    await page.waitForSelector('kiosk-wall');
  };

  test('12 tiles on a device that decodes 9: the plain look, then 8 live and 4 stills; the display does not announce it; three quiet minutes give them back', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = errorsOf(page);
    const steps = stepsOf(page, 'kiosk wall');
    const st = await serve(page, { cams: 12 }, 9);
    await open(page, 'cols=4&rows=3&rotate=0');
    await allPlaying(page, 'kiosk-wall', 12);
    // at rest: the owner's look of a live tile (13.12) - where a mouse is used four painted corners instead of a clip, and no soft shadow
    const look = await page.locator('kiosk-wall sw-camera-tile').first().evaluate((el) => ({
      mouse: matchMedia('(hover: hover) and (pointer: fine)').matches,
      caps: [...el.shadowRoot!.querySelectorAll('.cap')].filter((c) => getComputedStyle(c).display !== 'none').length,
      behind: getComputedStyle(el.shadowRoot!.querySelector('.cap')!).backgroundColor,
      host: getComputedStyle((el.getRootNode() as ShadowRoot).host).backgroundColor,
      clip: getComputedStyle(el).overflow,
      radius: getComputedStyle(el).borderTopLeftRadius,
    }));
    expect(look.radius).not.toBe('0px');
    expect([look.caps, look.clip]).toEqual(look.mouse ? [4, 'visible'] : [0, 'hidden']);
    if (look.mouse) expect(look.behind).toBe(look.host); // the corners are the kiosk's own background, not the app's canvas
    await expect(grid(page)).not.toHaveAttribute('data-decode', /./);
    await expect(count(page)).toHaveText('12');
    const words = async () => (await page.locator('kiosk-wall').evaluate((k) => [...k.shadowRoot!.querySelectorAll('header, .stats, .overlay, .gone')].map((e) => (e as HTMLElement).innerText).join('|'))).replace(/\d+/g, '#');
    const before = await words();
    await shot(page, 'kiosk-rest');

    await until(page, MIN, async () => (await lean(page).count()) === 12);
    await expect(live(page)).toHaveCount(12);
    await expect(grid(page)).toHaveAttribute('data-decode', 'plain');
    await shot(page, 'kiosk-plain');
    expect(await page.locator('kiosk-wall sw-camera-tile').first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe('0px');
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-decode-lean'))).toBe(true);

    await until(page, 1.5 * MIN, async () => (await live(page).count()) === 8);
    await expect(stills(page)).toHaveCount(4);
    expect(await fewer(page)).toBe(true);
    await expect(count(page)).toHaveText('8'); // the numbers that say "live" are the real ones
    await expect(page.locator('kiosk-wall header sw-badge')).toHaveAttribute('label', '12 מצלמות · 8 חיות');
    await expect(stills(page).first().locator('[data-snapshot-label]')).toHaveText('צילום'); // a still says so, and promises no press
    for (const id of ['c1', 'c8']) await expect(page.locator(`kiosk-wall sw-camera-tile[data-cam="${id}"] sw-live-player`)).toHaveCount(1);
    await shot(page, 'kiosk-fewer');
    expect(await words()).toBe(before); // the same words on the display, other numbers
    // the stills are asked for again, not frozen
    await page.locator('kiosk-wall sw-camera-tile[data-cam="c12"]').scrollIntoViewIfNeeded();
    const asked = st.snapshots.get('c12') ?? 0;
    await pass(page, 1.5 * MIN);
    await expect.poll(() => st.snapshots.get('c12') ?? 0).toBeGreaterThan(asked);
    await expect(live(page)).toHaveCount(8); // it holds

    // the device is free again: the whole page is back after three quiet minutes; the usual look only hours later
    await setCapacity(page, 32);
    await until(page, 3 * MIN, async () => (await live(page).count()) === 12, 5000);
    await expect(stills(page)).toHaveCount(0);
    await expect(count(page)).toHaveText('12');
    await expect(lean(page)).toHaveCount(12);
    expect(steps).toEqual(['plain tiles first', 'keeping 8']);
    expect(errors).toEqual([]);
  });

  test('a page every 15 s, too short for any tile to say it: the wall learns over the turns, keeps it from page to page, and goes on turning', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = errorsOf(page);
    await serve(page, { cams: 36 }, 9);
    await open(page, 'cols=4&rows=3&rotate=15');
    await allPlaying(page, 'kiosk-wall', 12);
    const shown = async () => Number(/(\d+)\/3/.exec((await pill(page).textContent()) ?? '')?.[1]);
    const seen = new Set<number>();
    await until(page, 4 * MIN, async () => {
      seen.add(await shown());
      return fewer(page);
    });
    expect([...seen].sort()).toEqual([1, 2, 3]); // it kept turning while it learned
    // two full rounds: 8 live on every page, no page starts again with 12
    for (let i = 0; i < 6; i++) {
      const was = await shown();
      await until(page, 16_000, async () => (await shown()) !== was);
      if (i === 0) await probe(page, true);
      await pass(page, 7000, 500); // the streams of a page start one after another
      await expect(live(page)).toHaveCount(8);
      await expect(stills(page)).toHaveCount(4);
    }
    expect((await probe(page)).peak).toBeLessThanOrEqual(8);
    expect(errors).toEqual([]);
  });

  test('a page with a quarter of its cameras online but without video is still weighed when it leaves', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = errorsOf(page);
    // two pages of twelve, three dead streams on each: nine play on a device that decodes five
    await serve(page, { cams: 24, dead: ['c1', 'c2', 'c3', 'c13', 'c14', 'c15'] }, 5);
    await open(page, 'cols=4&rows=3&rotate=15');
    await allPlaying(page, 'kiosk-wall', 9);
    await until(page, 2 * MIN, async () => (await grid(page).getAttribute('data-decode')) !== null);
    await until(page, 2 * MIN, () => fewer(page));
    expect(errors).toEqual([]);
  });

  test('a page turned while the pictures are slow: a still is empty under its new name, never the camera that was there before', async ({ page }) => {
    test.setTimeout(240_000);
    const st = await serve(page, { cams: 24, picture: MAGENTA }, 9);
    await open(page, 'cols=4&rows=3&rotate=60');
    await allPlaying(page, 'kiosk-wall', 12);
    await until(page, 4 * MIN, () => fewer(page));
    await stills(page).last().scrollIntoViewIfNeeded();
    const cams = () => stills(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.cam!));
    /** is the picture painted in the last still? (an <img> whose address changed says "no picture" while it goes on painting the old one) */
    const painted = async () => {
      const png = await page.screenshot({ clip: (await stills(page).last().boundingBox())! });
      const part = await page.evaluate(async (b64) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0);
        const px = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
        let hits = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] > 90 && px[i + 2] > 90 && px[i + 1] < px[i] / 3) hits += 1;
        return hits / (px.length / 4);
      }, png.toString('base64'));
      return part > 0.2 ? 'a picture' : 'empty';
    };
    await expect.poll(painted).toBe('a picture');
    const was = await cams();
    const release = holdPictures(st);
    await until(page, 61_000, async () => { const now = await cams(); return now.length === 4 && now.every((id) => !was.includes(id)); });
    for (let i = 0; i < 5; i++) expect(await painted()).toBe('empty');
    release();
    await expect.poll(painted).toBe('a picture');
  });

  test('a lost server is not quiet time: when it is back the wall is as it was, and only then the three minutes run', async ({ page }) => {
    test.setTimeout(240_000);
    const st = await serve(page, { cams: 12 }, 9);
    await open(page, 'cols=4&rows=3&rotate=0');
    await allPlaying(page, 'kiosk-wall', 12);
    await until(page, 3 * MIN, async () => (await live(page).count()) === 8);
    await pass(page, 30_000);
    await setCapacity(page, 32);
    const lost = page.locator('kiosk-wall [data-kiosk-disconnected]');
    st.healthy = false;
    await until(page, 2 * MIN, async () => (await lost.count()) === 1, 5000);
    await expect(live(page)).toHaveCount(0);
    await pass(page, 20 * MIN, 15_000);
    st.healthy = true;
    await until(page, MIN, async () => (await lost.count()) === 0, 5000);
    await allPlaying(page, 'kiosk-wall', 8);
    await pass(page, MIN, 5000);
    await expect(live(page)).toHaveCount(8);
    await until(page, 3 * MIN, async () => (await live(page).count()) === 12, 5000);
  });

  test('hours of 15 s pages on a short device: connections, timers, listeners and pictures held stay the same; leaving lets go of all of it', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the same code at every size; one project is enough for a long run');
    test.setTimeout(300_000 + SOAK / 2);
    const errors = errorsOf(page);
    await serve(page, { cams: 36 }, 9);
    await open(page, 'cols=4&rows=3&rotate=15');
    await allPlaying(page, 'kiosk-wall', 12);
    await until(page, 4 * MIN, () => fewer(page));
    const look = async () => {
      // in the middle of a page with fewer tiles, when its streams have started (now and then the wall tries all twelve)
      await until(page, 4 * MIN, () => fewer(page));
      const was = await pill(page).textContent();
      await until(page, 20_000, async () => (await pill(page).textContent()) !== was);
      await pass(page, 8000);
      return probe(page, true);
    };
    const first = await look();
    await pass(page, SOAK, 15_000);
    const last = await look();
    console.log(`kiosk wall, ${SOAK / MIN} min of 15 s pages:`, JSON.stringify([first, last]));
    expect(last.made - first.made).toBeGreaterThan((SOAK / 15_000) * 6); // it really turned: 8 to 12 new streams a page
    steady(first, last, 12);
    await page.evaluate(() => {
      const find = (root: ParentNode): Element | null => root.querySelector('kiosk-wall') ?? [...root.querySelectorAll('*')].map((e) => e.shadowRoot && find(e.shadowRoot)).find(Boolean) ?? null;
      find(document)?.remove();
    });
    await pass(page, 2000);
    expect((await probe(page)).open).toBe(0);
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-decode-lean'))).toBe(false);
    expect(errors).toEqual([]);
  });
});

test.describe('the wall display', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'the device is emulated by the spec itself; one project is enough');
  });
  const wall = (page: Page) => page.locator('sw-wall');
  const players = (page: Page) => wall(page).locator('sw-live-player');
  const tiles = (page: Page) => wall(page).locator('[data-wall-tile]');
  const stills = (page: Page) => wall(page).locator('[data-wall-still]');
  const base = (page: Page) => wall(page).locator('[data-wall-state="base"]');
  const level = (page: Page) => base(page).getAttribute('data-decode');
  const alertOf = (id: string, severity: string, cam: string) => ({ id, source: 's', category: 'safety', severity, title: 'דלת פתוחה', place: 'מחסן', body: '', count: 1, first_at: START.toISOString(), last_at: START.toISOString(), camera_id: cam });

  const start = async (page: Page, o: { cams?: number; config?: Record<string, unknown>; capacity: number; size?: readonly [number, number]; dead?: string[]; offline?: string[]; video?: boolean; refreshS?: number }) => {
    const st = await serve(page, { cams: o.cams ?? 6, dead: o.dead ?? [], offline: o.offline ?? [], video: o.video ?? true, refreshS: o.refreshS ?? 60, wall: { config: o.config ?? {}, alerts: [] } }, o.capacity);
    const [w, h] = o.size ?? [1280, 800];
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript((d) => {
      Object.defineProperty(window.screen, 'width', { get: () => d.w });
      Object.defineProperty(window.screen, 'height', { get: () => d.h });
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
      Object.defineProperty(navigator, 'userAgentData', { get: () => ({ mobile: false }) });
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q: string) => (/pointer:\s*coarse|hover:\s*none/.test(q) ? ({ ...mm('all'), matches: true, media: q } as MediaQueryList) : mm(q));
    }, { w, h });
    await page.goto('/?design=a#/');
    await page.waitForSelector('sw-wall');
    return st;
  };
  /** the installer panel (a long press on the clock): its line about decoding */
  const panel = async (page: Page) => {
    const box = (await wall(page).locator('[data-wall-clock]').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await pass(page, 1400, 200);
    await page.mouse.up();
    return wall(page).locator('[data-wall-decode]');
  };

  test('six tiles on a device that decodes four: square tiles, then four live and two stills that are no fault; the installer panel says so, the wall does not', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = errorsOf(page);
    const steps = stepsOf(page, 'wall display');
    await start(page, { capacity: 4 });
    await expect(tiles(page)).toHaveCount(6);
    await allPlaying(page, 'sw-wall', 6);
    const radius = () => tiles(page).first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
    expect(await radius()).not.toBe('0px');
    await expect(await panel(page)).toHaveText('תקין');
    await until(page, MIN, async () => (await level(page)) === 'plain');
    expect(await radius()).toBe('0px');
    await expect(players(page)).toHaveCount(6);
    await until(page, 1.5 * MIN, async () => (await level(page)) === 'fewer');
    await expect(players(page)).toHaveCount(4);
    await expect(stills(page)).toHaveCount(2);
    await expect(wall(page).locator('[data-wall-decode]')).toHaveCount(0); // the panel closed by itself after ten seconds
    // two minutes on: a still is not "no video", nothing retries it, the page holds its four
    const { made } = await probe(page);
    await pass(page, 2 * MIN, 5000);
    await expect(wall(page).locator('[data-wall-badge], [data-wall-lost]')).toHaveCount(0);
    expect((await probe(page)).made).toBe(made);
    const line = await panel(page);
    await expect(line).toHaveAttribute('data-wall-decode', 'fewer');
    await expect(line).toHaveText('4 מתוך 6 חיות · השאר תמונות');
    await shot(page, 'display-fewer-panel');
    expect(steps).toEqual(['plain tiles first', 'keeping 4']);
    expect(errors).toEqual([]);
  });

  test('an alert while the wall is short: its camera plays at once, in the tile and in the takeover, and the page gives the room', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = errorsOf(page);
    const st = await start(page, { capacity: 4 });
    await allPlaying(page, 'sw-wall', 6);
    await until(page, 3 * MIN, async () => (await level(page)) === 'fewer');
    await expect(wall(page).locator('[data-wall-tile="c6"][data-wall-still]')).toHaveCount(1); // camera 6 is a still; its alert plays it
    const alerts = (...list: unknown[]) => st.push!({ version: 1, type: 'alerts', payload: { alerts: list } });
    alerts(alertOf('a1', 'alert', 'c6'));
    await until(page, 10_000, async () => (await wall(page).locator('[data-wall-alert-tile="a1"] sw-live-player').count()) === 1, 400);
    await allPlaying(page, 'sw-wall', 4);
    await expect(players(page)).toHaveCount(4);
    await shot(page, 'display-fewer-alert');
    alerts(alertOf('a1', 'alert', 'c6'), alertOf('a2', 'critical', 'c5'));
    await until(page, 10_000, async () => (await wall(page).locator('[data-wall-takeover="a2"] sw-live-player').count()) === 1, 400);
    await allPlaying(page, 'sw-wall', 4);
    await expect(players(page)).toHaveCount(4);
    alerts();
    await until(page, 10_000, async () => (await wall(page).locator('[data-wall-alert-tile], [data-wall-takeover]').count()) === 0, 400);
    await allPlaying(page, 'sw-wall', 4);
    await expect(tiles(page)).toHaveCount(6);
    expect(errors).toEqual([]);
  });

  test('the picture frame comes and goes as it does: shedding is no activity, the frame plays nothing, and a touch finds the wall as it was', async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, { capacity: 4, config: { frame: { ...WALL_CFG.frame, enabled: true, folder: 's', idle_min: 4 } } });
    await allPlaying(page, 'sw-wall', 6);
    let waited = await until(page, 3 * MIN, async () => (await level(page)) === 'fewer');
    waited += await until(page, 4 * MIN, async () => (await wall(page).locator('[data-wall-state="frame"]').count()) === 1);
    expect(waited).toBeGreaterThan(3 * MIN);
    expect(waited).toBeLessThan(4.2 * MIN); // four minutes after the display opened, whatever the wall did meanwhile
    await expect(players(page)).toHaveCount(0);
    const photo = () => wall(page).locator('[data-wall-photo]').getAttribute('data-wall-photo');
    const p = await photo();
    await pass(page, 5000);
    expect(await photo()).not.toBe(p);
    await setCapacity(page, 32);
    await pass(page, 30 * MIN, 15_000); // half an hour of photos says nothing about decoding
    await page.mouse.click(640, 400);
    await until(page, 10_000, async () => (await base(page).count()) === 1, 400);
    await allPlaying(page, 'sw-wall', 4);
    await expect(stills(page)).toHaveCount(2);
    await until(page, 3.6 * MIN, async () => (await players(page).count()) === 6, 5000); // three quiet minutes of playing, before the frame is due again
  });

  // The three tests of the still pictures end before the wall tries the whole page again (three quiet minutes after a step): the stills stay
  // the same tiles throughout.
  const pictures = (page: Page) => stills(page).evaluateAll((els) => els.map((e) => ({ camera: (e as HTMLElement).dataset.wallTile ?? '', src: e.querySelector('sw-camera-tile')!.shadowRoot!.querySelector('img.poster')?.getAttribute('src') ?? '' })));
  const turned = async (page: Page, was: string[]) => {
    const now = await pictures(page);
    return now.length === 2 && now.every((t) => !was.includes(t.camera));
  };

  test('a still never shows another camera: the cell of a still that was refreshed starts over when the page turns', async ({ page }) => {
    test.setTimeout(300_000);
    await start(page, { cams: 12, capacity: 4, refreshS: 10, config: { rotate_s: 60 } });
    await allPlaying(page, 'sw-wall', 6);
    await until(page, 2 * MIN, async () => (await level(page)) === 'fewer');
    // a refreshed still is a picture held in the page (blob:)
    await until(page, 30_000, async () => (await pictures(page)).every((t) => t.src.startsWith('blob:')));
    const was = (await pictures(page)).map((t) => t.camera);
    await until(page, 61_000, () => turned(page, was), 200);
    for (const t of await pictures(page)) expect(t.src).toContain(`cameras/${t.camera}/snapshot.jpg`);
  });

  test('nor a picture that was still on its way when the page turned', async ({ page }) => {
    test.setTimeout(300_000);
    const st = await start(page, { cams: 12, capacity: 4, refreshS: 40, config: { rotate_s: 60 } });
    await allPlaying(page, 'sw-wall', 6);
    await until(page, 2 * MIN, async () => (await level(page)) === 'fewer');
    const first = (await pictures(page)).map((t) => t.camera);
    await until(page, 61_000, () => turned(page, first));
    const was = (await pictures(page)).map((t) => t.camera);
    await pass(page, 30_000); // the page's own pictures are here; the refresh is due at 40 s
    await expect.poll(() => was.every((id) => (st.snapshots.get(id) ?? 0) > 0)).toBe(true);
    const asked = was.map((id) => st.snapshots.get(id) ?? 0);
    const release = holdPictures(st);
    await until(page, 15_000, async () => was.every((id, i) => (st.snapshots.get(id) ?? 0) > asked[i]));
    await until(page, 30_000, () => turned(page, was));
    const answered = Promise.all(was.map((id) => page.waitForResponse((res) => res.url().includes(`cameras/${id}/snapshot.jpg`)).then((res) => res.finished())));
    release();
    await answered;
    for (let i = 0; i < 10; i++) {
      await pass(page, 200, 100); // the page has its moment to take the answer in
      for (const t of await pictures(page)) expect(t.src).toContain(`cameras/${t.camera}/snapshot.jpg`);
    }
  });

  test('pictures that come and fail in turn: none is kept', async ({ page }) => {
    test.setTimeout(240_000);
    const st = await start(page, { capacity: 4, refreshS: 10 });
    await allPlaying(page, 'sw-wall', 6);
    await until(page, 2 * MIN, async () => (await level(page)) === 'fewer');
    const held = async () => (await pictures(page)).filter((t) => t.src.startsWith('blob:')).length;
    for (let i = 0; i < 6; i++) {
      st.noPictures = false;
      await pass(page, 12_000);
      await expect.poll(held).toBe(2);
      st.noPictures = true;
      await pass(page, 12_000);
      await expect.poll(held).toBe(0);
    }
    await expect(stills(page)).toHaveCount(2);
    expect((await probe(page)).blobs).toBeLessThanOrEqual(2); // the picture of a tile's own retry (still-retry.ts), one a tile at most
  });

  test('who keeps its stream: a camera with an open alert that has no tile of its own comes before the page order', async ({ page }) => {
    test.setTimeout(240_000);
    const st = await start(page, { capacity: 4, config: { alerts: { ...WALL_CFG.alerts, takeover_timeout_s: 30 } } });
    await allPlaying(page, 'sw-wall', 6);
    await until(page, 3 * MIN, async () => (await level(page)) === 'fewer');
    for (const id of ['c5', 'c6']) await expect(wall(page).locator(`[data-wall-tile="${id}"][data-wall-still]`)).toHaveCount(1);
    const at = (s: number) => new Date(START.getTime() + s * 1000).toISOString();
    st.push!({ version: 1, type: 'alerts', payload: { alerts: [{ ...alertOf('a1', 'alert', 'c6'), last_at: at(2) }, { ...alertOf('a2', 'alert', 'c5'), last_at: at(1) }] } });
    const tile = wall(page).locator('[data-wall-alert-tile="a1"]');
    await until(page, 10_000, async () => (await tile.count()) === 1, 400);
    await expect(tile.locator('[data-wall-alert-more]')).toHaveText('+1');
    const plays = (id: string) => wall(page).locator(`[data-wall-tile="${id}"] sw-live-player`);
    await expect(plays('c5')).toHaveCount(1); // the one behind "+1"
    await expect(players(page)).toHaveCount(4);
    // both folded into the chip: still first
    await until(page, 40_000, async () => (await tile.count()) === 0);
    for (const id of ['c5', 'c6']) await expect(plays(id)).toHaveCount(1);
    await expect(players(page)).toHaveCount(4);
    st.push!({ version: 1, type: 'alerts', payload: { alerts: [] } });
    await until(page, 10_000, async () => (await plays('c6').count()) === 0, 400);
    for (const id of ['c1', 'c4']) await expect(plays(id)).toHaveCount(1);
  });

  const lostOf = (page: Page, id: string) => wall(page).locator(`[data-wall-tile="${id}"] [data-wall-lost]`);
  const isLost = async (page: Page, id: string) => (await lostOf(page, id).count()) === 1;

  test('a camera without video holds no place: another plays instead of it, it says so, and it is back when its video is', async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, { capacity: 4, dead: ['c2'] });
    await allPlaying(page, 'sw-wall', 5);
    await until(page, 4 * MIN, async () => (await level(page)) === 'fewer');
    const tile = (id: string) => wall(page).locator(`[data-wall-tile="${id}"]`);
    await until(page, 2 * MIN, () => isLost(page, 'c2'), 5000);
    await allPlaying(page, 'sw-wall', 4);
    for (const id of ['c1', 'c3', 'c4', 'c5']) await expect(tile(id)).not.toHaveAttribute('data-wall-still', /.*/);
    await expect(tile('c6')).toHaveAttribute('data-wall-still', '');
    await pass(page, MIN, 5000);
    await expect(lostOf(page, 'c2')).toHaveCount(1); // it goes on saying so, not a still of long ago
    await setDead(page, []);
    // its video is back: a picture at once, and its own place on the page when it has played for half a minute in all - it plays while the
    // wall tries all six again (after 3 quiet minutes, then after 6), less than half a minute at a time on this device
    await until(page, 5 * MIN, async () => !(await isLost(page, 'c2')));
    const took = await until(page, 20 * MIN, async () => (await level(page)) === 'fewer' && (await tile('c5').getAttribute('data-wall-still')) === '', 5000);
    console.log('wall display, a short device: a camera that is back has its place after', took / 1000, 's');
    await expect(tile('c2')).not.toHaveAttribute('data-wall-still', /.*/);
    await expect(tile('c2')).toHaveAttribute('data-health', 'live');
    await allPlaying(page, 'sw-wall', 4);
  });

  test('a camera that plays for a moment and drops, again and again, takes no healthy camera off the wall', async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, { capacity: 4, dead: ['c2'] });
    await allPlaying(page, 'sw-wall', 5);
    await until(page, 4 * MIN, async () => (await level(page)) === 'fewer' && (await isLost(page, 'c2')));
    await setFlaky(page, ['c2']); // from now on it plays for five seconds whenever it is asked
    await setDead(page, []);
    const seen = new Set<string>();
    let plays = 0;
    for (let t = 0; t < 10 * MIN; t += 2000) {
      await pass(page, 2000);
      if ((await level(page)) !== 'fewer') continue; // the wall tries all six again
      const off = await stills(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.wallTile ?? ''));
      for (const id of off) seen.add(id);
      plays += 1;
    }
    expect(plays).toBeGreaterThan(100);
    expect([...seen].filter((id) => ['c1', 'c3', 'c4', 'c5'].includes(id))).toEqual([]);
    expect(await asked(page, 'c2')).toBeGreaterThan(0);
  });

  test('a camera that was away for ten minutes comes back by itself, in five minutes at the latest (no shortage)', async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, { capacity: 32, dead: ['c2'] });
    await allPlaying(page, 'sw-wall', 5);
    await until(page, 2 * MIN, () => isLost(page, 'c2'), 5000);
    await pass(page, 10 * MIN, 5000);
    await expect(lostOf(page, 'c2')).toHaveCount(1);
    const before = await probe(page);
    await setDead(page, []);
    await until(page, 5 * MIN + 2000, async () => !(await isLost(page, 'c2')));
    await allPlaying(page, 'sw-wall', 6);
    expect(before.open).toBeLessThanOrEqual(6);
  });

  test('a camera that stays away is asked for less and less, and at once when the server lists it as online again', async ({ page }) => {
    test.setTimeout(300_000);
    const st = await start(page, { capacity: 32, dead: ['c2'], offline: ['c2'] });
    await allPlaying(page, 'sw-wall', 5);
    await until(page, 2 * MIN, () => isLost(page, 'c2'), 5000);
    await pass(page, 20 * MIN, 5000);
    const before = await asked(page, 'c2');
    await pass(page, 60 * MIN, 5000);
    const hour = (await asked(page, 'c2')) - before;
    console.log('wall display, a dead camera: live sockets in an hour:', hour);
    expect(hour).toBeLessThanOrEqual(30);
    expect(hour).toBeGreaterThan(0);
    await setDead(page, []);
    st.offline = [];
    await until(page, 70_000, async () => !(await isLost(page, 'c2')));
    await allPlaying(page, 'sw-wall', 6);
  });

  test('after an outage of the video service, and of the server, the lost cameras are not left to the long wait', async ({ page }) => {
    test.setTimeout(300_000);
    const all = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
    const st = await start(page, { capacity: 32, dead: all, video: false });
    await until(page, 3 * MIN, async () => (await lostOf(page, 'c1').count()) === 1 && (await wall(page).locator('[data-wall-lost]').count()) === 6, 5000);
    await pass(page, 20 * MIN, 5000);
    await setDead(page, ['c2']);
    st.video = true;
    await until(page, 70_000, async () => (await wall(page).locator('[data-wall-lost]').count()) === 1); // the shared watch asks every minute
    await allPlaying(page, 'sw-wall', 5);
    // the server itself: c2 is away long enough for the longest wait, then both are back
    await pass(page, 20 * MIN, 5000);
    st.down = true;
    st.drop!();
    await until(page, 4 * MIN, async () => (await wall(page).locator('[data-wall-state="server-offline-clock"]').count()) === 1, 5000);
    st.down = false;
    await setDead(page, []);
    await until(page, 30_000, async () => (await tiles(page).count()) === 6 && !(await isLost(page, 'c2')));
    await allPlaying(page, 'sw-wall', 6);
  });

  test('pages of 15 s and the night after them: learned over the turns, kept, and nothing piles up', async ({ page }) => {
    test.setTimeout(300_000 + SOAK / 2);
    const errors = errorsOf(page);
    const asleepAt = new Date(START.getTime() + SOAK + 20 * MIN).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' });
    await start(page, { cams: 18, capacity: 4, config: { rotate_s: 15, schedule: { ...WALL_CFG.schedule, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], from: '07:00', to: asleepAt }] } } });
    await allPlaying(page, 'sw-wall', 6);
    const dot = () => wall(page).locator('[data-wall-dots] i').evaluateAll((els) => els.findIndex((e) => e.hasAttribute('data-on')));
    const seen = new Set<number>();
    await until(page, 5 * MIN, async () => {
      seen.add(await dot());
      return (await level(page)) === 'fewer';
    });
    expect(seen.size).toBe(3);
    const look = async () => {
      await until(page, 4 * MIN, async () => (await level(page)) === 'fewer');
      const was = await dot();
      await until(page, 20_000, async () => (await dot()) !== was);
      await pass(page, 4000, 500);
      return probe(page, true);
    };
    const first = await look();
    await pass(page, SOAK, 15_000);
    const last = await look();
    console.log(`wall display, ${SOAK / MIN} min of 15 s pages:`, JSON.stringify([first, last]));
    expect(last.made - first.made).toBeGreaterThan((SOAK / 15_000) * 3);
    steady(first, last, 6);
    await until(page, 30 * MIN, async () => (await wall(page).locator('[data-wall-state="sleep"]').count()) === 1, 15_000);
    expect((await probe(page)).open).toBe(0);
    expect(errors).toEqual([]);
  });
});
