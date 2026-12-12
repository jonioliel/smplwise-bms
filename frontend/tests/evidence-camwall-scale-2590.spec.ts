import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { openWallMenu, pickWallArea } from './helpers/wall-menu';

// CAMWALL-SCALE-2590 (owner 08.12, a medical center with 62 cameras on three recorders, growing to 120+): the camera wall and the kiosk
// page through any number of cameras, one slim toolbar row, a full-wall mode, the picture fills the tile, and a wall tile moves from
// WebRTC to MSE when WebRTC gives nothing. No backend: the API is answered by page.route, the browser's media stack by an init script
// (a fake relay socket that records each socket's camera / profile / transport, and a fake RTCPeerConnection that either plays or - for
// a site whose WebRTC port is not reachable - never connects). What it does not prove: the real relay, go2rtc and a real decoder.
//   npx playwright test tests/evidence-camwall-scale-2590.spec.ts --workers=2

interface Sock {
  camera: string;
  profile: string;
  kind: string;
  closed: boolean;
}

interface Opts {
  cams: number;
  channel: 'local' | 'remote';
  mediaCap: number;
  transport: 'auto' | 'webrtc' | 'mse';
  webrtcDead: boolean;
  count: string; // sw.wall.count of this browser
  fallback: 'true' | 'false';
  fit: 'cover' | 'contain' | null;
  /** part 2: extra installation settings, the saved views the server lists, and whether the cameras are placed on two floors */
  extra: Record<string, unknown>;
  views: { id: string; name: string; cameras: string[]; cols: number; rows: number }[];
  floors: boolean;
}

// CAMWALL-REDESIGN-2630: the stored counts are density keys (12 / 20 / 30 / 42 / all); an older 16 / 48 shows the key above it
const BASE: Opts = { cams: 120, channel: 'local', mediaCap: 32, transport: 'auto', webrtcDead: false, count: '20', fallback: 'true', fit: null, extra: {}, views: [], floors: false };

const FAKE_MEDIA = (o: { webrtcDead: boolean }) => {
  const w = window as unknown as Record<string, unknown>;
  const socks: Sock[] = [];
  w.__socks = socks;
  const RealWS = window.WebSocket;
  class FakeLive {
    url: string;
    readyState = 0;
    binaryType = 'blob';
    entry: Sock;
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onclose: ((e: CloseEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    constructor(url: string) {
      this.url = url;
      const u = new URL(url);
      this.entry = { camera: (/\/media\/live\/([^/]+)\/ws/.exec(u.pathname) ?? [])[1] ?? '', profile: u.searchParams.get('profile') || 'sub', kind: '', closed: false };
      socks.push(this.entry);
      setTimeout(() => {
        if (this.entry.closed) return;
        this.readyState = 1;
        this.onopen?.(new Event('open'));
      }, 20);
    }
    send(data: string) {
      const msg = JSON.parse(data) as { type: string };
      const reply = (body: unknown) => setTimeout(() => this.readyState === 1 && this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(body) })), 20);
      if (msg.type === 'webrtc/offer') {
        this.entry.kind = 'webrtc';
        reply({ type: 'webrtc/answer', value: 'v=0 fake-answer' });
      } else if (msg.type === 'mse') {
        this.entry.kind = 'mse';
        reply({ type: 'mse', value: 'video/mp4; codecs="avc1.640029"' });
      }
    }
    close() {
      this.readyState = 3;
      this.entry.closed = true;
    }
  }
  const Patched = function (this: unknown, url: string | URL, protocols?: string | string[]) {
    const u = String(url);
    if (u.includes('/media/live/')) return new FakeLive(u);
    return new RealWS(u, protocols);
  } as unknown as typeof WebSocket;
  Object.assign(Patched, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3, prototype: RealWS.prototype });
  window.WebSocket = Patched;

  class FakePC {
    connectionState = 'new';
    ontrack: ((e: { streams: MediaStream[]; track: MediaStreamTrack }) => void) | null = null;
    onicecandidate: ((e: { candidate: null }) => void) | null = null;
    onconnectionstatechange: (() => void) | null = null;
    private timers: number[] = [];
    private bytes = 0;
    private frames = 0;
    addTransceiver() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0 fake-offer' };
    }
    async setLocalDescription() {}
    async addIceCandidate() {}
    async getStats() {
      return new Map([['v', { type: 'inbound-rtp', kind: 'video', bytesReceived: this.bytes, framesDecoded: this.frames }]]);
    }
    private later(ms: number, fn: () => void) {
      this.timers.push(window.setTimeout(() => this.connectionState !== 'closed' && fn(), ms));
    }
    async setRemoteDescription() {
      if (o.webrtcDead) return; // the site's WebRTC port is not reachable: ICE stays "checking", no byte ever arrives
      this.later(60, () => {
        this.connectionState = 'connected';
        this.onconnectionstatechange?.();
      });
      this.later(80, () => {
        const c = document.createElement('canvas');
        c.width = 320;
        c.height = 240; // a 4:3 sub stream (the picture the owner saw with bands on both sides)
        const ctx = c.getContext('2d')!;
        this.timers.push(
          window.setInterval(() => {
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(0, 0, 320, 240);
            this.bytes += 4000;
            this.frames += 1;
          }, 100),
        );
        const stream = c.captureStream(10);
        this.ontrack?.({ streams: [stream], track: stream.getVideoTracks()[0] });
      });
    }
    close() {
      this.timers.forEach((t) => {
        window.clearTimeout(t);
        window.clearInterval(t);
      });
      this.connectionState = 'closed';
    }
  }
  (window as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = FakePC;
};

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** 120 (or `cams`) synthetic cameras on three recorders, in channel order. */
async function mockSite(page: Page, over: Partial<Opts> = {}): Promise<Opts> {
  const o: Opts = { ...BASE, ...over };
  await page.addInitScript(FAKE_MEDIA, { webrtcDead: o.webrtcDead });
  await page.addInitScript((count) => {
    if (localStorage.getItem('sw.wall.count') === null) localStorage.setItem('sw.wall.count', count);
  }, o.count);
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === 'me') {
      const perms = ['video.live'];
      return json({
        user: { id: 'u', username: 'dana', display_name: 'Dana', source: o.channel === 'remote' ? 'remote' : 'ingress' },
        channel: o.channel,
        remote: o.channel === 'remote' ? { 'remote.default_profile': 'sub', 'remote.mse_fallback': 'true' } : null,
        bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done',
      });
    }
    if (path === 'cameras') {
      const cameras = Array.from({ length: o.cams }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: `r${(i % 3) + 1}`, channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: 'online', last_seen_at: null, can_view_live: true, recorder_enabled: true,
        encoding: { main: { codec: 'H.264', webrtc: 'ok' }, sub: { codec: 'H.264', webrtc: 'ok' } },
        ...(o.floors ? { floor_ids: [i % 2 ? 'f2' : 'f1'] } : {}),
      }));
      const floors = o.floors ? { floors: [{ id: 'f2', name: 'קומה 2' }, { id: 'f1', name: 'קומת קרקע' }] } : {};
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'NVR 1' }, { id: 'r2', name: 'NVR 2' }, { id: 'r3', name: 'NVR 3' }], ...floors, can_sync: false, media: {} });
    }
    if (path === 'views') {
      return json({ views: o.views.map((v) => ({ ...v, shared: true, kiosk: true, owner_username: 'admin', camera_names: v.cameras, hidden_cameras: 0, can_edit: false, created_at: '', updated_at: '' })), can_share: false, can_manage_all: false });
    }
    if (path === 'settings') {
      return json({
        settings: {
          'media.transport_default': o.transport, 'media.max_live_sessions': o.mediaCap, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60,
          'media.wall_mse_fallback': o.fallback, ...(o.fit ? { 'media.wall_fit': o.fit } : {}),
          'remote.max_live_streams': 64, 'remote.wall_profile': 'sub', 'remote.mse_fallback': 'true', 'remote.default_profile': 'sub', 'ui.kiosk_cols': 4, 'ui.kiosk_rows': 3,
          ...o.extra,
        },
        can_edit: false,
      });
    }
    if (path === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-08T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(path)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return o;
}

const tiles = (page: Page) => page.locator('live-wall sw-camera-tile[data-cam]');
const tileIds = (page: Page) => tiles(page).evaluateAll((ts) => ts.map((t) => t.getAttribute('data-cam') ?? ''));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `c${from + i}`);
const socks = (page: Page) => page.evaluate(() => (window as unknown as { __socks: Sock[] }).__socks.map((s) => ({ ...s })));
const activeSocks = async (page: Page) => (await socks(page)).filter((s) => !s.closed);
const isPhone = (page: Page) => page.viewportSize()!.width < 768;

async function openWall(page: Page, expectTiles: number) {
  await page.goto('/?design=a#/live/wall');
  await page.waitForSelector('live-wall');
  await expect(tiles(page)).toHaveCount(expectTiles, { timeout: 20000 });
}

test.describe('camera wall: 120 / 200 cameras in pages', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop + phone');
  });

  test('120 cameras, 20 a page: 6 pages, the pager, the keys and the wrap reach every camera', async ({ page }) => {
    test.setTimeout(90000);
    await mockSite(page);
    await openWall(page, 20);
    const pager = page.locator('live-wall [data-wall-pager]');
    await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 1 מתוך 6');
    expect(await tileIds(page)).toEqual(range(1, 20));
    await pager.locator('[data-wall-page-next]').click();
    await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 2 מתוך 6');
    expect(await tileIds(page)).toEqual(range(21, 40));
    if (!isPhone(page)) {
      // right-to-left: the arrow pointing left is "forward"; Page Up back; End the last page; forward again wraps to the first
      await page.keyboard.press('ArrowLeft');
      await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 3 מתוך 6');
      await page.keyboard.press('PageUp');
      await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 2 מתוך 6');
      await page.keyboard.press('End');
      await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 6 מתוך 6');
      expect(await tileIds(page)).toEqual(range(101, 120));
      await page.keyboard.press('ArrowLeft');
      await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 1 מתוך 6');
    } else {
      await pager.locator('[data-wall-page-prev]').click();
      await pager.locator('[data-wall-page-prev]').click();
      await expect(pager.locator('[data-wall-page]')).toHaveText('עמוד 6 מתוך 6');
      expect(await tileIds(page)).toEqual(range(101, 120));
    }
    // nothing sideways on any width
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('only the page shown streams: turning the page closes the old page\'s streams at once', async ({ page }) => {
    test.setTimeout(90000);
    await mockSite(page);
    await openWall(page, 20);
    // a desktop shows the whole page, so all 20 stream; a phone streams only the tiles on its screen (the wall's IntersectionObserver,
    // live-cap hotfix) - 20 tiles do not fit a 390 x 844 phone screen, so there it is "some, all of this page"
    const live = async (n: number) => {
      if (!isPhone(page)) return expect.poll(async () => (await activeSocks(page)).length, { timeout: 20000 }).toBe(n);
      await expect.poll(async () => (await activeSocks(page)).length, { timeout: 20000 }).toBeGreaterThan(0);
      await page.waitForTimeout(1500);
    };
    await live(20);
    expect((await activeSocks(page)).every((s) => range(1, 20).includes(s.camera))).toBe(true);
    await page.locator('live-wall [data-wall-page-next]').first().click();
    await expect.poll(async () => (await activeSocks(page)).filter((s) => range(1, 20).includes(s.camera)).length, { timeout: 3000 }).toBe(0);
    await live(20);
    expect((await activeSocks(page)).every((s) => range(21, 40).includes(s.camera))).toBe(true);
    expect((await socks(page)).every((s) => s.profile === 'sub'), 'the wall plays the sub stream').toBe(true);
  });

  test('a 42-tile page over a budget of 16: 16 stream, 26 refreshing stills marked as stills, never an empty tile', async ({ page }) => {
    test.skip(isPhone(page), 'desktop layout');
    test.setTimeout(90000);
    await mockSite(page, { count: '42', mediaCap: 16 });
    await openWall(page, 42);
    await expect(page.locator('live-wall [data-wall-page]').first()).toHaveText('עמוד 1 מתוך 3');
    await expect.poll(async () => (await activeSocks(page)).length, { timeout: 20000 }).toBe(16);
    await expect(page.locator('live-wall sw-camera-tile[snapshotonly]')).toHaveCount(26);
    // CAMWALL-REDESIGN-2630 (owner decision 11): no label on a tile beyond the quota by default - the technical line in "עוד" says it
    await expect(page.locator('live-wall sw-camera-tile[snapshotonly] [data-snapshot-label]')).toHaveCount(0);
    await expect(page.locator('live-wall sw-camera-tile[snapshotonly]').first()).toHaveAttribute('poster', /snapshot\.jpg/);
    await openWallMenu(page); // CAMWALL-REDESIGN-2630: the technical line moved into "עוד"
    await expect(page.locator('live-wall [data-wall-cap-note]')).toContainText('מוצגות 16 מצלמות חיות מתוך 42');
    // every still fills its tile (cover), like the live picture
    const fit = await page.locator('live-wall sw-camera-tile[snapshotonly] img.poster').first().evaluate((img) => getComputedStyle(img).objectFit);
    expect(fit).toBe('cover');
  });

  test('200 cameras at 42 a page: 5 pages, the last one holds 32', async ({ page }) => {
    test.skip(isPhone(page), 'desktop layout');
    test.setTimeout(90000);
    await mockSite(page, { cams: 200, count: '42', mediaCap: 16 });
    await openWall(page, 42);
    await expect(page.locator('live-wall [data-wall-page]').first()).toHaveText('עמוד 1 מתוך 5');
    await page.keyboard.press('End');
    await expect(tiles(page)).toHaveCount(32);
    expect(await tileIds(page)).toEqual(range(169, 200));
  });

  test('the recorder filter re-pages: one recorder of 120 cameras is 40 cameras, 2 pages of 20', async ({ page }) => {
    test.setTimeout(90000);
    await mockSite(page);
    await openWall(page, 20);
    await page.locator('live-wall [data-wall-page-next]').first().click();
    await pickWallArea(page, 'r:r2');
    await expect(page.locator('live-wall [data-wall-page]').first()).toHaveText('עמוד 1 מתוך 2');
    expect((await tileIds(page))[0], 'back to the first page of that recorder').toBe('c2');
  });

  // CAMWALL-REDESIGN-2630: the row holds the density keys, the pager, the search, the focus key, tiles / list, "עוד" and the full wall
  test('one slim toolbar row on a wide screen', async ({ page }) => {
    test.skip(isPhone(page), 'desktop toolbar');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mockSite(page);
    await openWall(page, 20);
    await expect(page.locator('live-wall .layouts')).toHaveCount(0);
    const controls = ['[data-wall-pager]', '[data-wall-density]', '[data-wall-search]', '[data-wall-focus-key]', '[data-wall-view]', '[data-wall-more]', '[data-wall-full-open]'];
    const boxes = [];
    for (const sel of controls) boxes.push({ sel, box: (await page.locator(`live-wall ${sel}`).first().boundingBox())! });
    const tops = boxes.map((b) => b.box.y + b.box.height / 2);
    expect(Math.max(...tops) - Math.min(...tops), JSON.stringify(boxes)).toBeLessThan(16);
    const grid = (await page.locator('live-wall .grid').boundingBox())!;
    const lowest = Math.max(...boxes.map((b) => b.box.y + b.box.height));
    expect(grid.y - lowest, 'the tiles start right under the one toolbar row').toBeLessThan(40);
    // no page scroll on a desktop
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  });

  test('full wall: one click hides the page header and the toolbar, the tiles take the window; Escape brings them back', async ({ page }) => {
    test.skip(isPhone(page), 'desktop toolbar');
    test.setTimeout(60000);
    await mockSite(page);
    await openWall(page, 20);
    await page.locator('live-wall [data-wall-full-open]').click();
    await expect(page.locator('live-wall')).toHaveAttribute('data-full', '');
    await expect(page.locator('live-wall sw-page')).toHaveCount(0);
    await expect(page.locator('live-wall [data-wall-fullbar] [data-wall-page]')).toHaveText('עמוד 1 מתוך 6');
    await settle(page);
    const vp = page.viewportSize()!;
    const grid = (await page.locator('live-wall .grid').boundingBox())!;
    expect(grid.y).toBeLessThanOrEqual(12);
    expect(grid.y + grid.height).toBeLessThanOrEqual(vp.height);
    expect(grid.height, 'the grid has (almost) the whole height').toBeGreaterThan(vp.height * 0.85);
    // the tiles still stream in the full wall (the host is position: fixed - an observer rooted on the page scroller saw no tile, every
    // tile fell back to a still: found on the compare-page capture, 08.12)
    await expect.poll(async () => tiles(page).evaluateAll((ts) => ts.filter((t) => t.hasAttribute('live')).length), { timeout: 10000 }).toBe(20);
    await page.locator('live-wall [data-wall-fullbar] [data-wall-page-next]').click();
    expect(await tileIds(page)).toEqual(range(21, 40));
    await page.keyboard.press('Escape');
    await expect(page.locator('live-wall')).not.toHaveAttribute('data-full', '');
    await expect(page.locator('live-wall sw-page')).toHaveCount(1);
    await expect(page.locator('live-wall [data-wall-page]').first()).toHaveText('עמוד 2 מתוך 6');
  });

  test('the live picture fills the tile by default (cover); the installation may choose the whole picture (contain)', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { count: '12' });
    await openWall(page, 12);
    await expect(page.locator('live-wall sw-live-player').first()).toHaveAttribute('fit', 'cover', { timeout: 15000 });
    expect(await page.locator('live-wall sw-live-player video').first().evaluate((v) => getComputedStyle(v).objectFit)).toBe('cover');
    await page.goto('about:blank');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mockSite(page, { count: '12', fit: 'contain' });
    await openWall(page, 12);
    await expect(page.locator('live-wall sw-live-player').first()).toHaveAttribute('fit', 'contain', { timeout: 15000 });
  });
});

test.describe('camera wall: WebRTC that never connects (no port forward) falls back to MSE', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'transport logic: one width');
  });

  test('"WebRTC only" chosen, the wall fallback on (default): every tile moves to MSE within seconds, the next start on MSE', async ({ page }) => {
    test.setTimeout(90000);
    await mockSite(page, { transport: 'webrtc', webrtcDead: true, count: '12' });
    await openWall(page, 12);
    await expect.poll(async () => new Set((await socks(page)).filter((s) => s.kind === 'mse').map((s) => s.camera)).size, { timeout: 15000, intervals: [500] }).toBe(12);
    expect(await page.evaluate(() => sessionStorage.getItem('sw.live.webrtc_down')), 'this tab remembers WebRTC as unreachable').toBeTruthy();
    // the next page's tiles start on MSE without their own WebRTC wait
    const before = (await socks(page)).length;
    await page.locator('live-wall [data-wall-page-next]').first().click();
    await expect.poll(async () => (await socks(page)).slice(before).filter((s) => s.kind).length, { timeout: 10000 }).toBeGreaterThanOrEqual(4);
    expect((await socks(page)).slice(before).filter((s) => s.kind).every((s) => s.kind === 'mse')).toBe(true);
  });

  test('the wall fallback turned off: "WebRTC only" stays WebRTC (the choice is respected)', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { transport: 'webrtc', webrtcDead: true, count: '12', fallback: 'false' });
    await openWall(page, 12);
    await page.waitForTimeout(8000);
    const kinds = (await socks(page)).map((s) => s.kind).filter(Boolean);
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds.every((k) => k === 'webrtc')).toBe(true);
  });

  test('remote channel, automatic transport: a wall tile does not wait 30 s for WebRTC - MSE within about 8 s', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { channel: 'remote', webrtcDead: true, count: '12' });
    await openWall(page, 12);
    await expect.poll(async () => new Set((await socks(page)).filter((s) => s.kind === 'mse').map((s) => s.camera)).size, { timeout: 14000, intervals: [500] }).toBe(12);
  });
});

test.describe('kiosk: 120 cameras', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop + phone');
  });

  test('every page reachable by hand: the keys beside the page pill and the arrow keys', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page);
    await page.goto('/?design=a#/kiosk/all?cols=4&rows=3');
    await page.waitForSelector('kiosk-wall');
    const kt = page.locator('kiosk-wall sw-camera-tile[data-kiosk-tile]');
    await expect(kt).toHaveCount(12, { timeout: 20000 });
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toHaveText('עמוד 1/10');
    await page.locator('kiosk-wall [data-kiosk-page-next]').click();
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toHaveText('עמוד 2/10');
    expect(await kt.evaluateAll((ts) => ts.map((t) => t.getAttribute('data-cam')))).toEqual(range(13, 24));
    await page.locator('kiosk-wall [data-kiosk-page-prev]').click();
    await page.locator('kiosk-wall [data-kiosk-page-prev]').click();
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toHaveText('עמוד 10/10');
    if (!isPhone(page)) {
      await page.keyboard.press('ArrowLeft');
      await expect(page.locator('kiosk-wall [data-kiosk-page]')).toHaveText('עמוד 1/10');
    }
  });
});

// ---------- part 2: the page maximum, the filter (search, area, recorder), saved views by id, the stills rule, the kiosk rotation ----------

test.describe('camera wall part 2: filter, page maximum, stills rule', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'the desktop toolbar (the phone keeps its key row; the logic is unit-tested)');
  });

  test('the name search narrows the wall and re-pages; clearing it brings every camera back', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page);
    await openWall(page, 20);
    const search = page.locator('live-wall sw-field[data-wall-search] input');
    await search.fill('מצלמה 11');
    await expect(tiles(page)).toHaveCount(11); // 11 and 110-119
    expect(await tileIds(page)).toEqual(['c11', ...range(110, 119)]);
    await expect(page.locator('live-wall [data-wall-pager]')).toHaveCount(0); // one page: no pager
    await search.fill('אין כזו');
    await expect(page.locator('live-wall [data-wall-filter-empty]')).toBeVisible();
    await search.fill('');
    await expect(tiles(page)).toHaveCount(20);
    await expect(page.locator('live-wall [data-wall-page]')).toHaveText('עמוד 1 מתוך 6');
  });

  test('the area filter (two floors): one floor of 120 cameras is 60, 3 pages of 20, and it is remembered', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { floors: true });
    await openWall(page, 20);
    await pickWallArea(page, 'f:f2');
    await expect(page.locator('live-wall [data-wall-page]')).toHaveText('עמוד 1 מתוך 3');
    expect((await tileIds(page)).every((id) => Number(id.slice(1)) % 2 === 0)).toBe(true); // c2, c4 ... (index 1, 3 ... = f2)
    await page.reload();
    await expect(page.locator('live-wall [data-wall-page]')).toHaveText('עמוד 1 מתוך 3', { timeout: 20000 });
  });

  test('"all cameras" of 120 is pages of the maximum (ui.wall_layout_max 48 here), and no "all" key above it', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { count: 'all', mediaCap: 16, extra: { 'ui.wall_layout_max': 48 } });
    await openWall(page, 48);
    await expect(page.locator('live-wall [data-wall-page]')).toHaveText('עמוד 1 מתוך 3');
    await expect.poll(async () => (await activeSocks(page)).length, { timeout: 15000 }).toBe(16);
  });

  test('a page above media.wall_stills_above shows refreshing stills only - no stream at all', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { count: '64', extra: { 'ui.wall_layout_max': 64, 'media.wall_stills_above': 48 } });
    await openWall(page, 64);
    await page.waitForTimeout(3000);
    expect((await activeSocks(page)).length).toBe(0);
    await openWallMenu(page);
    await expect(page.locator('live-wall [data-wall-cap-note]')).toContainText('צילומים מתרעננים בלבד');
    await expect(tiles(page).first()).toHaveAttribute('poster', /snapshot\.jpg/);
  });

  test('a saved view opens by its id: 60 cameras, its own order, pages of its own 8 x 6; a choice for it is not stored', async ({ page }) => {
    test.setTimeout(60000);
    const cams = range(61, 120);
    await mockSite(page, { views: [{ id: 'v1', name: 'כל הקומה', cameras: cams, cols: 8, rows: 6 }] });
    await page.goto('/?design=a#/live/wall?view=v1');
    // review 08.12: the view's own layout (8 x 6 = 48), not this browser's per-page count (20)
    await expect(tiles(page)).toHaveCount(48, { timeout: 20000 });
    expect(await tileIds(page)).toEqual(range(61, 108));
    await expect(page.locator('live-wall [data-wall-picked]')).toContainText('כל הקומה');
    await expect(page.locator('live-wall [data-wall-page]')).toHaveText('עמוד 1 מתוך 2');
    await page.locator('live-wall [data-wall-density-key="12"]').click();
    await expect(page.locator('live-wall [data-wall-page]')).toHaveText('עמוד 1 מתוך 5');
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.count')), 'the browser count of "all cameras" is left alone').toBe('20');
  });

  test('the kiosk key carries the filter as references, never a list of camera ids', async ({ page, context }) => {
    test.setTimeout(60000);
    await mockSite(page);
    await openWall(page, 20);
    await pickWallArea(page, 'r:r2');
    await openWallMenu(page); // CAMWALL-REDESIGN-2630: the kiosk key moved into "עוד"
    const [popup] = await Promise.all([context.waitForEvent('page'), page.locator('live-wall [data-open-kiosk]').click()]);
    expect(popup.url()).toContain('#/kiosk/all?recorder=r2');
    expect(popup.url()).not.toContain('cameras=');
  });
});

test.describe('kiosk part 2: views by id, references, 8 x 6, rotation', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'a wall display');
  });
  const kt = (page: Page) => page.locator('kiosk-wall sw-camera-tile[data-kiosk-tile]');

  test('view=<id>: the saved view of 60 cameras at 8 x 6 - 48 tiles, 2 pages, its name in the header, 16 live', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { mediaCap: 64, views: [{ id: 'v1', name: 'קיר אבטחה', cameras: range(61, 120), cols: 8, rows: 6 }], extra: { 'media.wall_live_per_page': 16 } });
    await page.goto('/?design=a#/kiosk/all?view=v1');
    await expect(kt(page)).toHaveCount(48, { timeout: 20000 });
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toHaveText('עמוד 1/2');
    await expect(page.locator('kiosk-wall [data-kiosk-title]')).toHaveText('קיר אבטחה');
    expect(await kt(page).evaluateAll((ts) => ts.map((t) => t.getAttribute('data-cam')))).toEqual(range(61, 108));
    await expect.poll(async () => (await activeSocks(page)).length, { timeout: 30000 }).toBe(16); // media.wall_live_per_page 16 (the default 0 follows the installation cap, 64 here)
  });

  test('view=<id> that does not exist: a clear notice, no tiles', async ({ page }) => {
    await mockSite(page);
    await page.goto('/?design=a#/kiosk/all?view=nope');
    await expect(page.locator('kiosk-wall [data-kiosk-view-missing]')).toBeVisible({ timeout: 20000 });
    await expect(kt(page)).toHaveCount(0);
  });

  test('recorder=r2: one recorder by reference, 40 cameras, 4 x 3 = 4 pages', async ({ page }) => {
    await mockSite(page);
    await page.goto('/?design=a#/kiosk/all?recorder=r2&cols=4&rows=3');
    await expect(kt(page)).toHaveCount(12, { timeout: 20000 });
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toHaveText('עמוד 1/4');
    expect(await kt(page).first().getAttribute('data-cam')).toBe('c2');
  });

  test('the installation rotation (ui.kiosk_rotate_s) turns the page when the address has no rotate; a stored 2 s reads as 15 s', async ({ page }) => {
    test.setTimeout(60000);
    await mockSite(page, { extra: { 'ui.kiosk_rotate_s': 2 } });
    await page.goto('/?design=a#/kiosk/all?cols=4&rows=3');
    await expect(kt(page)).toHaveCount(12, { timeout: 20000 });
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toContainText('כל 15 שנ׳');
    await expect(page.locator('kiosk-wall [data-kiosk-page]')).toContainText('עמוד 2/10', { timeout: 20000 });
  });
});

