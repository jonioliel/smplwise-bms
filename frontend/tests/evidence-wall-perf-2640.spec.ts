import { test, expect, type Page } from '@playwright/test';
import { openWallMenu } from './helpers/wall-menu';

// WALL-PERF-2640 (measured 12-13.12 at a real site, private note wall_perf_rootcause_2026-12-13): a viewing PC that cannot decode its
// wall showed every WebRTC tile as a burst of a few pictures every 2-4 s - all frames received, 3 a second decoded, 3-4 key frame
// requests a second, nothing lost - while one tile alone played all 25. The wall now makes room: when enough live tiles report that
// signature it first draws plain tiles (no rounded clip, no shadow), and when that is not enough keeps two thirds of them live and shows the rest as refreshing stills, step by step, and says so in "עוד".
// Here on the built app with a mocked API and a fake media stack whose decoding CAPACITY is a number: while more peer connections play
// than the capacity, every one of them reports the starved counters (the browser's behaviour: all tiles suffer alike); at or below it
// they report a healthy stream. What it does not prove: a real browser's decoder (measured on the real wall, not here).

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

const FAKE_MEDIA = (o: { capacity: number; lossy: boolean }) => {
  const w = window as unknown as Record<string, unknown>;
  const RealWS = window.WebSocket;
  class FakeLive {
    readyState = 0;
    binaryType = 'blob';
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onclose: ((e: CloseEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    constructor() {
      setTimeout(() => {
        if (this.readyState === 3) return;
        this.readyState = 1;
        this.onopen?.(new Event('open'));
      }, 20);
    }
    send(data: string) {
      const msg = JSON.parse(data) as { type: string };
      if (msg.type === 'webrtc/offer') setTimeout(() => this.readyState === 1 && this.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ type: 'webrtc/answer', value: 'v=0 fake-answer' }) })), 20);
    }
    close() {
      this.readyState = 3;
    }
  }
  const Patched = function (this: unknown, url: string | URL, protocols?: string | string[]) {
    const u = String(url);
    if (u.includes('/media/live/')) return new FakeLive();
    return new RealWS(u, protocols);
  } as unknown as typeof WebSocket;
  Object.assign(Patched, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3, prototype: RealWS.prototype });
  window.WebSocket = Patched;

  const playing = new Set<unknown>();
  w.__playing = () => playing.size;
  class FakePC {
    connectionState = 'new';
    ontrack: ((e: { streams: MediaStream[]; track: MediaStreamTrack }) => void) | null = null;
    onicecandidate: ((e: { candidate: null }) => void) | null = null;
    onconnectionstatechange: (() => void) | null = null;
    private timers: number[] = [];
    private bytes = 0;
    private received = 0;
    private frames = 0;
    private pli = 0;
    private lost = 0;
    addTransceiver() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0 fake-offer' };
    }
    async setLocalDescription() {}
    async addIceCandidate() {}
    async getStats() {
      return new Map([['v', { type: 'inbound-rtp', kind: 'video', bytesReceived: this.bytes, framesReceived: Math.floor(this.received), framesDecoded: Math.floor(this.frames), pliCount: Math.floor(this.pli), packetsLost: Math.floor(this.lost) }]]);
    }
    private later(ms: number, fn: () => void) {
      this.timers.push(window.setTimeout(() => this.connectionState !== 'closed' && fn(), ms));
    }
    async setRemoteDescription() {
      this.later(60, () => {
        this.connectionState = 'connected';
        this.onconnectionstatechange?.();
      });
      this.later(80, () => {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 48;
        const ctx = c.getContext('2d')!;
        playing.add(this);
        this.timers.push(
          window.setInterval(() => {
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(0, 0, 64, 48);
            const over = playing.size > o.capacity;
            this.bytes += 4000;
            this.received += 2.5; // 25 frames a second arrive whatever the device does with them
            this.frames += over ? 0.3 : 2.5; // the measured wall: about 3 of 25 decoded
            this.pli += over ? 0.35 : 0;
            if (over && o.lossy) this.lost += 1;
          }, 100),
        );
        const stream = c.captureStream(5);
        this.ontrack?.({ streams: [stream], track: stream.getVideoTracks()[0] });
      });
    }
    close() {
      playing.delete(this);
      this.timers.forEach((t) => {
        window.clearTimeout(t);
        window.clearInterval(t);
      });
      this.connectionState = 'closed';
    }
  }
  (window as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = FakePC;
};

async function openWall(page: Page, cams: number, capacity: number, lossy = false) {
  await page.addInitScript(FAKE_MEDIA, { capacity, lossy });
  await page.addInitScript(() => localStorage.setItem('sw.wall.count', '32'));
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === 'me') {
      return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: ['video.live'], permissions_any: ['video.live'], has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (path === 'cameras') {
      const cameras = Array.from({ length: cams }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: 'r', channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2,
        status: 'online', last_seen_at: null, can_view_live: true, encoding: { main: { codec: 'H.264', webrtc: 'ok' }, sub: { codec: 'H.264', webrtc: 'ok' } },
      }));
      return json({ cameras, recorder: null, can_sync: false, media: {} });
    }
    if (path === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 32, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 5 }, can_edit: false });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(path)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/wall');
  await page.waitForSelector('live-wall');
}

const players = (page: Page) => page.locator('live-wall sw-live-player');
const stills = (page: Page) => page.locator('live-wall sw-camera-tile[snapshotonly]');

test.describe('WALL-PERF-2640: the wall makes room on a device that cannot decode its page', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1200, 'a desktop wall: 12 tiles on one page');
  test.setTimeout(200_000);

  test('12 live tiles on a device that decodes 9: two thirds stay live, the rest become refreshing stills, and "עוד" says so; "נסה שוב" asks for all again', async ({ page }) => {
    await openWall(page, 12, 9);
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await expect(stills(page)).toHaveCount(0);
    // the wall's tile: the live picture is not clipped round - the host does not clip and four corner caps keep the look
    const tiles = page.locator('live-wall sw-camera-tile');
    expect(await tiles.first().evaluate((el) => getComputedStyle(el).overflow)).toBe('visible');
    expect(await tiles.first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe('0px');
    expect(await tiles.first().evaluate((el) => [...el.shadowRoot!.querySelectorAll('.cap')].filter((c) => getComputedStyle(c).display !== 'none').length)).toBe(4);
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-decode-lean'))).toBe(false);
    // nothing over the live picture blurs what is behind it
    expect(await page.evaluate(() => {
      let n = 0;
      document.querySelectorAll('live-wall').forEach((w) => w.shadowRoot!.querySelectorAll('sw-camera-tile').forEach((t) => {
        const roots = [t.shadowRoot!, ...[...t.shadowRoot!.querySelectorAll('sw-live-player')].map((p) => p.shadowRoot!)];
        roots.forEach((r) => r.querySelectorAll('*').forEach((e) => { if (getComputedStyle(e).backdropFilter !== 'none') n++; }));
      }));
      return n;
    })).toBe(0);
    // 15 s of the starved signature from every tile: first the plain step (no rounding, no shadow, solid chrome) - every tile stays live
    await expect(page.locator('live-wall sw-camera-tile[lean]')).toHaveCount(12, { timeout: 40000 });
    await expect(players(page)).toHaveCount(12);
    expect(await tiles.first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe('0px');
    expect(await tiles.first().evaluate((el) => [...el.shadowRoot!.querySelectorAll('.cap')].filter((c) => getComputedStyle(c).display !== 'none').length)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-decode-lean'))).toBe(true);
    // still starved after the 20 s settle: one step, 12 -> 8 (within the device's 9)
    await expect(players(page)).toHaveCount(8, { timeout: 60000 });
    await expect(stills(page)).toHaveCount(4);
    // the first tiles of the wall's order keep their streams (no reconnect of what stays)
    for (const id of ['c1', 'c8']) await expect(page.locator(`live-wall sw-camera-tile[data-cam="${id}"] sw-live-player`)).toHaveCount(1);
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c12"] sw-live-player')).toHaveCount(0);
    const menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-shed-note]')).toContainText('המחשב הזה לא עומד בפענוח של כל המצלמות בעמוד: 8 חיות, השאר תמונות מתרעננות');
    // healthy now: it stays at 8 (no further step, no return on its own)
    await page.waitForTimeout(25000);
    await expect(players(page)).toHaveCount(8);
    await menu.locator('[data-wall-shed-retry]').click();
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
  });

  test('a device with room is left alone', async ({ page }) => {
    await openWall(page, 12, 12);
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await page.waitForTimeout(25000);
    await expect(players(page)).toHaveCount(12);
    await expect(stills(page)).toHaveCount(0);
    await expect(page.locator('live-wall sw-camera-tile[lean]')).toHaveCount(0);
    const menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-shed-note]')).toHaveCount(0);
  });

  test('the same counters with packet loss are a network matter: nothing is taken off the wall', async ({ page }) => {
    await openWall(page, 12, 9, true);
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await page.waitForTimeout(25000);
    await expect(players(page)).toHaveCount(12);
    await expect(stills(page)).toHaveCount(0);
  });
});

// The look, for the owner's eye (WALL_PERF_SHOTS = a folder): the wall's tiles as this build draws them, and the same page with the
// previous recipe put back (rounded clip on the tile, blurred pills). Desktop: corner caps; phone: the clip stays (touch).
test.describe('WALL-PERF-2640: the tile look, before and after', () => {
  test.skip(!process.env.WALL_PERF_SHOTS, 'screenshots on request');
  test('screenshots', async ({ page }, info) => {
    await openWall(page, 12, 12);
    await expect(players(page).first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(3000);
    const dir = process.env.WALL_PERF_SHOTS!;
    await page.screenshot({ path: `${dir}/tile_look_after_${info.project.name}.png` });
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('.status,.vbadge,.subtag,.h265tag,.abadge{-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}');
      document.querySelectorAll('live-wall').forEach((w) => w.shadowRoot!.querySelectorAll('sw-camera-tile').forEach((t) => {
        t.removeAttribute('caps');
        [t.shadowRoot!, ...[...t.shadowRoot!.querySelectorAll('sw-live-player')].map((p) => p.shadowRoot!)].forEach((r) => (r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet]));
      }));
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/tile_look_before_${info.project.name}.png` });
  });
});
