import { test, expect, type Page } from '@playwright/test';
import { openWallMenu } from './helpers/wall-menu';
import { settle } from './helpers/settle';

// WALL-PERF-2640 (measured 12-13.12 at a real site, private note wall_perf_rootcause_2026-12-13): a viewing PC that cannot decode its
// wall showed every WebRTC tile as a burst of a few pictures every 2-4 s - all frames received, 3 a second decoded, 3-4 key frame
// requests a second, nothing lost - while one tile alone played all 25. The wall now makes room: when enough live tiles report that
// signature it first draws plain tiles (no rounded clip, no shadow), and when that is not enough keeps two thirds of them live and shows the rest as refreshing stills, step by step, and says so in "עוד".
// Here on the built app with a mocked API and a fake media stack whose decoding CAPACITY is a number: while more peer connections play
// than the capacity, every one of them reports the starved counters (the browser's behaviour: all tiles suffer alike); at or below it
// they report a healthy stream. What it does not prove: a real browser's decoder (measured on the real wall, not here).
// Review 13.12: only a WALL-WIDE shortage moves the page (half of the live tiles), a stream that is starved on its own is marked and
// nothing is taken off, the page finds its way back after a quiet wait, another mode starts fresh, and the look's details (rings
// above the caps, no movement on hover, the focus tile's radius, band tiles, an unknown camera, the glass really solid).

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

const FAKE_MEDIA = (o: { capacity: number; lossy: boolean; broken: number[] }) => {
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
  let made = 0;
  class FakePC {
    // `broken`: the n-th connection made on the page carries a stream this browser decodes key frames of only, whatever the load
    private broken = o.broken.includes(made++);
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
            const over = this.broken || playing.size > o.capacity;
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

async function openWall(page: Page, cams: number, capacity: number, o: { lossy?: boolean; broken?: number[]; unknown?: number[] } = {}) {
  await page.addInitScript(FAKE_MEDIA, { capacity, lossy: !!o.lossy, broken: o.broken ?? [] });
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
        status: o.unknown?.includes(i + 1) ? 'unknown' : 'online', last_seen_at: null, can_view_live: true, encoding: { main: { codec: 'H.264', webrtc: 'ok' }, sub: { codec: 'H.264', webrtc: 'ok' } },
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

const leanTiles = (page: Page) => page.locator('live-wall sw-camera-tile[lean]');
const shownCaps = (tile: import('@playwright/test').Locator) => tile.evaluate((el) => [...el.shadowRoot!.querySelectorAll('.cap')].filter((c) => getComputedStyle(c).display !== 'none').length);
const htmlLean = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute('data-decode-lean'));

test.describe('WALL-PERF-2640: the wall makes room on a device that cannot decode its page', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1200, 'a desktop wall: 12 tiles on one page');
  test.setTimeout(200_000);

  test('12 live tiles on a device that decodes 9: the plain look, then two thirds stay live; "עוד" says so with the real number; "נסה שוב" clears both', async ({ page }) => {
    await openWall(page, 12, 9);
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await expect(stills(page)).toHaveCount(0);
    // the wall's tile: the live picture is not clipped round - the host does not clip and four corner caps keep the look
    const tiles = page.locator('live-wall sw-camera-tile');
    await expect(page.locator('live-wall sw-camera-tile[data-real="live"]')).toHaveCount(12);
    expect(await tiles.first().evaluate((el) => getComputedStyle(el).overflow)).toBe('visible');
    expect(await tiles.first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe('0px');
    expect(await shownCaps(tiles.first())).toBe(4);
    expect(await htmlLean(page)).toBe(false);
    // nothing over the live picture blurs what is behind it
    const overPicture = await tiles.evaluateAll((els) => {
      let seen = 0;
      let blurred = 0;
      for (const t of els) {
        const roots = [t.shadowRoot!, ...[...t.shadowRoot!.querySelectorAll('sw-live-player')].map((p) => p.shadowRoot!)];
        roots.forEach((r) => r.querySelectorAll('*').forEach((e) => { seen++; if (getComputedStyle(e).backdropFilter !== 'none') blurred++; }));
      }
      return { tiles: els.length, seen: seen > 100, blurred };
    });
    expect(overPicture).toEqual({ tiles: 12, seen: true, blurred: 0 });
    // M1 / M2 (a mouse): a hovered or pressed tile does not move (a transform would unpin the caps' window-placed background), its
    // shadow stays off, and the focus ring is drawn above the caps
    await tiles.nth(5).hover();
    await settle(page); // the resting hover state, not a frame of its transition
    expect(await tiles.nth(5).evaluate((el) => [getComputedStyle(el).transform, getComputedStyle(el).boxShadow])).toEqual(['none', 'none']);
    expect(await tiles.nth(5).evaluate((el) => getComputedStyle(el, '::after').boxShadow)).not.toBe('none'); // the hover hairline
    await page.mouse.move(2, 2);
    await page.keyboard.press('Tab'); // the keyboard is in use: a focused tile shows its ring
    await tiles.nth(2).focus();
    const ring = await tiles.nth(2).evaluate((t) => {
      const after = getComputedStyle(t, '::after');
      return { visible: t.matches(':focus-visible'), ring: after.boxShadow, z: Number(after.zIndex), cap: Number(getComputedStyle(t.shadowRoot!.querySelector('.cap')!).zIndex), host: getComputedStyle(t).boxShadow };
    });
    expect(ring.visible).toBe(true);
    expect(ring.ring).not.toBe('none');
    expect(ring.z).toBeGreaterThan(ring.cap);
    expect(ring.host).toBe('none');
    await tiles.nth(2).evaluate((t) => (t as HTMLElement).blur());
    // every tile shows the starved signature: first the plain step (no rounding, no shadow, solid chrome) - every tile stays live
    await expect(leanTiles(page)).toHaveCount(12, { timeout: 45000 });
    await expect(players(page)).toHaveCount(12);
    expect(await tiles.first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe('0px');
    expect(await shownCaps(tiles.first())).toBe(0);
    expect(await htmlLean(page)).toBe(true);
    // M6: the glass is really solid - every blur token off and the glass fills solid, a custom palette's inline tokens included
    expect(await page.evaluate(() => {
      const root = document.documentElement;
      root.style.setProperty('--sw-glass-blur-nav', 'blur(9px)');
      root.style.setProperty('--sw-glass-blur-sheet', 'blur(9px)');
      const cs = getComputedStyle(root);
      const out = ['--sw-glass-blur', '--sw-glass-blur-nav', '--sw-glass-blur-sheet', '--sw-backdrop-blur', '--sw-perf-blur'].map((k) => cs.getPropertyValue(k).trim());
      const solid = cs.getPropertyValue('--sw-surface-solid').trim();
      out.push(String(cs.getPropertyValue('--sw-nav-glass').trim() === solid && cs.getPropertyValue('--sw-perf-glass-bg').trim() === solid && solid !== ''));
      root.style.removeProperty('--sw-glass-blur-nav');
      root.style.removeProperty('--sw-glass-blur-sheet');
      return out;
    })).toEqual(['none', 'none', 'none', 'none', 'none', 'true']);
    // the plain step says so in "עוד" too, with the way back (H1)
    let menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-shed-note][data-wall-shed="plain"]')).toContainText('המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: האריחים מוצגים במראה פשוט');
    await expect(menu.locator('button[data-wall-shed-retry]')).toHaveText('נסה שוב את כולן');
    await page.keyboard.press('Escape');
    // still starved after the 20 s settle: one step, 12 -> 8 (within the device's 9)
    await expect(players(page)).toHaveCount(8, { timeout: 60000 });
    await expect(stills(page)).toHaveCount(4);
    // the first tiles of the wall's order keep their streams (no reconnect of what stays)
    for (const id of ['c1', 'c8']) await expect(page.locator(`live-wall sw-camera-tile[data-cam="${id}"] sw-live-player`)).toHaveCount(1);
    await expect(page.locator('live-wall sw-camera-tile[data-cam="c12"] sw-live-player')).toHaveCount(0);
    menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-shed-note][data-wall-shed="fewer"]')).toContainText('המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: 8 חיות, השאר תמונות מתרעננות');
    // healthy now: no further step
    await page.waitForTimeout(25000);
    await expect(players(page)).toHaveCount(8);
    // "נסה שוב את כולן": every tile live again AND the usual look back; the menu closes and the focus returns to its key (L4)
    await menu.locator('[data-wall-shed-retry]').click();
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await expect(leanTiles(page)).toHaveCount(0);
    expect(await htmlLean(page)).toBe(false);
    await expect(page.locator('live-wall [data-wall-menu] .menu')).toHaveCount(0);
    expect(await page.evaluate(() => {
      let a: Element | null = document.activeElement;
      while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
      return a?.hasAttribute('data-wall-more') ?? false;
    })).toBe(true);
  });

  test('H1 the way back: 3 quiet minutes after a step and the page takes one step up on its own', async ({ page }) => {
    test.setTimeout(420_000);
    await openWall(page, 12, 9);
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await expect(players(page)).toHaveCount(8, { timeout: 110000 }); // plain, then 12 -> 8
    const shedAt = Date.now();
    // quiet at 8 (the device decodes 9): after the wait the whole budget is back; the plain look stays for its own turn
    await expect(players(page)).toHaveCount(12, { timeout: 215000 });
    expect(Date.now() - shedAt).toBeGreaterThan(170000);
    await expect(leanTiles(page)).toHaveCount(12);
  });

  test('H1: another wall mode starts fresh - the plain look of one page is not carried to the next', async ({ page }) => {
    await openWall(page, 12, 9);
    await expect(leanTiles(page)).toHaveCount(12, { timeout: 60000 });
    const menu = await openWallMenu(page);
    await menu.locator('[data-wall-mode-key="focus"]').click();
    await expect(page.locator('live-wall [data-wall-focus-grid]')).toBeVisible();
    await expect(leanTiles(page)).toHaveCount(0);
    expect(await htmlLean(page)).toBe(false);
    // M8: the focus tile's corner caps follow its own (larger) radius
    await page.keyboard.press('Escape');
    const focus = page.locator('live-wall .focus sw-camera-tile');
    await expect(focus).toHaveAttribute('data-real', 'live');
    await settle(page);
    const r = await focus.evaluate((el) => ({ host: getComputedStyle(el).borderTopLeftRadius, cap: getComputedStyle(el.shadowRoot!.querySelector('.cap')!).width }));
    expect(parseFloat(r.cap)).toBeCloseTo(parseFloat(r.host), 1);
    // re-review N7: no shadow on the frame of a playing focus tile (its caps would cut a notch into it at each corner)
    expect(await page.locator('live-wall .focus').evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none');
    const small = await page.locator('live-wall .cells > sw-camera-tile').first().evaluate((el) => getComputedStyle(el.shadowRoot!.querySelector('.cap')!).width);
    expect(parseFloat(r.cap)).toBeGreaterThan(parseFloat(small));
  });

  test('H2: two streams that are starved on their own (the page is fine) - nothing is taken off, no plain look; their quality chip says so', async ({ page }) => {
    await openWall(page, 12, 12, { broken: [1, 6] });
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    // each is marked after three rounds of saying so (a round = 15 s), weighed every other round
    const wallTiles = page.locator('live-wall sw-camera-tile');
    await expect.poll(() => wallTiles.evaluateAll((els) => els.filter((t) => (t as unknown as { decodeIssue: boolean }).decodeIssue).length), { timeout: 150000, intervals: [3000] }).toBe(2);
    await expect(players(page)).toHaveCount(12);
    await expect(stills(page)).toHaveCount(0);
    await expect(leanTiles(page)).toHaveCount(0);
    expect(await htmlLean(page)).toBe(false);
    // the chip (where the wall shows one): the warning tone and the words
    const chips = await wallTiles.evaluateAll((els) => els.map((t) => t.shadowRoot!.querySelector('sw-live-player')?.shadowRoot?.querySelector('.vbadge.arr')).filter((b) => b?.hasAttribute('data-decode-issue')).map((b) => [b!.getAttribute('data-tone'), b!.getAttribute('title')]));
    const withChip = await wallTiles.first().evaluate((el) => !!(el as unknown as { arrival: string }).arrival);
    if (withChip) expect(chips).toEqual([['warn', 'המצלמה הזו לא מוצגת חלק במכשיר הזה'], ['warn', 'המצלמה הזו לא מוצגת חלק במכשיר הזה']]);
    const menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-shed-note]')).toHaveCount(0);
    // re-review N11: the two cameras are named in "עוד" as well (a chip's tooltip does not exist on a touch screen)
    await expect(menu.locator('[data-wall-own-note]')).toContainText('לא מוצגות חלק במכשיר הזה: ');
    expect(((await menu.locator('[data-wall-own-note]').textContent()) ?? '').split(':')[1].split(',').length).toBe(2);
  });

  test('a device with room is left alone; an unknown camera in the live set keeps its rounded card (M3); band tiles keep the real clip (H4)', async ({ page }) => {
    await openWall(page, 12, 12, { unknown: [3] });
    await expect(players(page)).toHaveCount(11, { timeout: 15000 });
    // M3: the unknown camera draws its card, not a player: clipped round as any card, no caps
    const unknown = page.locator('live-wall sw-camera-tile[data-cam="c3"]');
    await expect(unknown).not.toHaveAttribute('data-real', 'live');
    expect(await unknown.evaluate((el) => [getComputedStyle(el).overflow, el.shadowRoot!.querySelectorAll('.cap').length, getComputedStyle(el).borderTopLeftRadius !== '0px'])).toEqual(['hidden', 0, true]);
    await page.waitForTimeout(25000);
    await expect(players(page)).toHaveCount(11);
    await expect(stills(page)).toHaveCount(0);
    await expect(leanTiles(page)).toHaveCount(0);
    const menu = await openWallMenu(page);
    await expect(menu.locator('[data-wall-shed-note]')).toHaveCount(0);
    // H4: in the floors mode the tiles lie on a band's surface - no corner caps there (they would repaint the canvas colour), the
    // real rounded clip instead, and still no shadow around the playing picture
    await menu.locator('[data-wall-mode-key="floors"]').click();
    await page.keyboard.press('Escape');
    const band = page.locator('live-wall [data-wall-floor] sw-camera-tile[data-real="live"]').first();
    await expect(band).toBeVisible({ timeout: 15000 });
    // The tile fades its card shadow out when it starts to play (the host's 'transition: box-shadow'); `data-real="live"` is set at
    // the START of that fade. Pre-gate 2640p1 read it mid-way (alpha 0.01-0.03, sub-pixel offsets) on the faster runner: wait for rest.
    await page.mouse.move(2, 2);
    await settle(page);
    expect(await band.evaluate((el) => [el.hasAttribute('caps'), el.hasAttribute('flat'), getComputedStyle(el).overflow, getComputedStyle(el).boxShadow, el.shadowRoot!.querySelectorAll('.cap').length])).toEqual([false, true, 'hidden', 'none', 0]);
  });

  test('the same counters with packet loss are a network matter: nothing is taken off the wall', async ({ page }) => {
    await openWall(page, 12, 9, { lossy: true });
    await expect(players(page)).toHaveCount(12, { timeout: 15000 });
    await page.waitForTimeout(30000);
    await expect(players(page)).toHaveCount(12);
    await expect(stills(page)).toHaveCount(0);
    await expect(leanTiles(page)).toHaveCount(0);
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
    // the previous recipe put back on the same page: the rounded clip and the shadow on the tile, blurred pills over the picture
    const changed = await page.locator('live-wall sw-camera-tile').evaluateAll((els) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('.status,.vbadge,.subtag,.h265tag{-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}');
      for (const t of els) {
        t.removeAttribute('caps');
        t.removeAttribute('flat');
        [t.shadowRoot!, ...[...t.shadowRoot!.querySelectorAll('sw-live-player')].map((p) => p.shadowRoot!)].forEach((r) => (r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet]));
      }
      return els.length;
    });
    expect(changed).toBe(12);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/tile_look_before_${info.project.name}.png` });
  });
});
