import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * AREA-CAMS-PAGING-2600 (owner 09.12: up to 128 camera cards in one area of the devices / areas screen) against the REAL backend
 * behind tests/fixtures/devices_fake_ha.py (SW_DEVICES_FIXTURE=1): the real layout store and its validation, the real camera
 * catalogue, resolve and picker routes - only Home Assistant's side is fake, and the browser's media stack (a fake relay socket and
 * RTCPeerConnection, as tests/evidence-camera-card.spec.ts uses). The area screen works against the server only (no demo data), so
 * this is a fixture-backend spec, not a demo-mode one. The server's camera cap must be 128 (AREA-CAMS-128-2590); until that is
 * merged, run the fixture through a wrapper that sets routers.device_layouts.MAX_CAMERA_CARDS = 128 (docs/changes/AREA-CAMS-PAGING-2600.md).
 *
 *   (frontend/) npm run build; SW_LIVE=1 SW_DEVICES_FIXTURE=1 SW_API_PORT=8348 SW_BASE_URL=http://127.0.0.1:4823/ \
 *     npx playwright test tests/evidence-area-cams-paging-2600.spec.ts --workers=1
 *
 * What it proves: the editor adds 128 cameras in one go (the multi picker, "select all"), shows them as light previews (no player,
 * no request), and saves; the area view then pages - nothing scrolls, at most one page of camera cards is mounted and at most the
 * live cap streams; a page turn mounts the next cameras. Desktop (1440 x 900, the band pages) and phone (390 x 844, the slot pages).
 * SW_SHOTS=<dir> saves screenshots there.
 */
const SHOTS = process.env.SW_SHOTS ?? '';
const CONTROL = `http://127.0.0.1:${process.env.SW_FAKE_HA_CONTROL_PORT ?? String(Number(process.env.SW_API_PORT ?? '8099') + 1)}`;
const AREA = 'acp_hall';
const CAMS = 128;
/** The most camera cards one page may mount (area-cam-pages.ts CAM_PAGE_MAX; a desktop band of w 3 x h 24 cards holds 12). */
const PAGE_MAX = 24;

const FLOORS = [{ floor_id: 'acp_ground', name: 'קרקע', level: 0 }];
const AREAS = [{ area_id: AREA, name: 'לובי מצלמות', floor_id: 'acp_ground' }];
const ENTITIES = [{ entity_id: 'light.acp_l1', area_id: AREA }];
const STATES = [{ entity_id: 'light.acp_l1', state: 'on', attributes: { friendly_name: 'תאורת לובי', brightness: 150 } }];

const FAKE_MEDIA = () => {
  const w = window as unknown as Record<string, unknown>;
  const socks: { camera: string; closed: boolean }[] = [];
  w.__socks = socks;
  const RealWS = window.WebSocket;
  class FakeLive {
    readyState = 0;
    binaryType = 'blob';
    entry: { camera: string; closed: boolean };
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onclose: ((e: CloseEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    constructor(url: string) {
      this.entry = { camera: (/\/media\/live\/([^/]+)\/ws/.exec(new URL(url).pathname) ?? [])[1] ?? '', closed: false };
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
      if (msg.type === 'webrtc/offer') reply({ type: 'webrtc/answer', value: 'v=0 fake-answer' });
      else if (msg.type === 'mse') reply({ type: 'mse', value: 'video/mp4; codecs="avc1.640029"' });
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
    ontrack: unknown = null;
    onicecandidate: unknown = null;
    onconnectionstatechange: (() => void) | null = null;
    addTransceiver() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0 fake-offer' };
    }
    async setLocalDescription() {}
    async setRemoteDescription() {}
    async addIceCandidate() {}
    async getStats() {
      return new Map();
    }
    close() {
      this.connectionState = 'closed';
    }
  }
  (window as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = FakePC;
};

test.describe('AREA-CAMS-PAGING-2600: 128 camera cards in one area', () => {
  test.skip(process.env.SW_LIVE !== '1' || process.env.SW_DEVICES_FIXTURE !== '1', 'needs tests/fixtures/devices_fake_ha.py (SW_LIVE=1 SW_DEVICES_FIXTURE=1)');
  test.describe.configure({ mode: 'serial' });

  async function seed(request: APIRequestContext) {
    expect((await request.post('/api/v1/ha/dev/registry', { data: { entities: ENTITIES, devices: [], areas: AREAS, floors: FLOORS } })).status()).toBe(200);
    expect((await request.post('/api/v1/ha/dev/states', { data: { states: STATES } })).status()).toBe(200);
    const rc = await request.post(`${CONTROL}/seed-cameras`, {
      data: { model: 'DS-96128NI-M16', cameras: Array.from({ length: CAMS }, (_, i) => ({ channel: i + 1, alias: `מצלמה ${i + 1}`, status: 'online' })) },
    });
    expect(rc.status(), 'the fixture backend seeds the NVR catalogue').toBe(200);
    await request.delete(`/api/v1/devices/layouts/area/${AREA}`);
  }

  /** The 128-camera layout the editor saves (the lighting card, then the cameras four to a row), straight through the API. */
  async function putLayout(request: APIRequestContext) {
    const items: Record<string, unknown> = { 'card:lighting': { x: 0, y: 0, w: 12, h: 20 } };
    for (let i = 0; i < CAMS; i++) items[`camera:c${i + 1}`] = { x: (i % 4) * 3, y: 22 + Math.floor(i / 4) * 26, w: 3, h: 24, title: `מצלמה ${i + 1}`, camera: { kind: 'nvr', recorder_id: 'nvr-1', channel: i + 1 } };
    const cur = await (await request.get(`/api/v1/devices/layouts/area/${AREA}`)).json();
    const r = await request.put(`/api/v1/devices/layouts/area/${AREA}`, { data: { variant: 'desktop', revision: cur.desktop?.revision ?? 0, layout: { v: 3, cols: 12, items } } });
    expect(r.status(), await r.text()).toBe(200);
  }

  async function open(page: Page) {
    await page.addInitScript(FAKE_MEDIA);
    await page.goto('about:blank');
    await page.goto(`/?design=a#/devices/areas/${AREA}`);
    await page.waitForSelector('devices-area');
    await expect(page.locator('devices-area [data-lay-key="card:lighting"]').first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1200);
  }

  const area = (page: Page) => page.locator('devices-area');
  const mounted = (page: Page) => area(page).locator('devices-camera-card');
  const shot = async (page: Page, name: string, project: string) => {
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${project}.png`) });
  };

  /** The page's vertical overflow: the document, the shell's main and every page-sized scroller of the screen. */
  const overflow = (page: Page) =>
    page.evaluate(() => {
      const out: number[] = [];
      const se = document.scrollingElement;
      if (se) out.push(se.scrollHeight - se.clientHeight);
      const walk = (root: ParentNode) => {
        for (const el of root.querySelectorAll<HTMLElement>('*')) {
          if (el.shadowRoot) walk(el.shadowRoot);
          if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY)) continue;
          const r = el.getBoundingClientRect();
          if (r.height < innerHeight * 0.5) continue;
          out.push(el.scrollHeight - el.clientHeight);
        }
      };
      walk(document);
      return Math.max(0, ...out);
    });

  /** The players actually open (fake relay sockets not closed). */
  const openSockets = (page: Page) => page.evaluate(() => ((window as unknown as { __socks: { closed: boolean }[] }).__socks ?? []).filter((s) => !s.closed).length);

  test('the editor adds 128 cameras in one go, previews them without players, and saves', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the layout editor on the desktop');
    test.setTimeout(240_000);
    await seed(request);
    await open(page);
    await page.locator('sw-app').getByRole('button', { name: /תפריט המשתמש/ }).click();
    await page.locator('[data-menu-screen-edit="devices-layout"]').click();
    const a = area(page);
    await expect(a.locator('[data-layout-bar]')).toBeVisible();
    await a.locator('[data-layout-add-card]').click();
    await a.locator('[data-layout-library="open"] [data-layout-add="camera"]').click();
    const pick = a.locator('[data-layout-camera-pick="open"] devices-camera-picker');
    await expect(pick.locator('[data-camera-group="nvr-1"] button.opt')).toHaveCount(CAMS, { timeout: 30_000 });
    await pick.locator('[data-camera-mark-all="nvr-1"]').click();
    await expect(pick.locator('[data-camera-chosen]')).toHaveAttribute('data-camera-chosen', String(CAMS));
    await shot(page, 'area-cams-picker', testInfo.project.name);
    const t0 = Date.now();
    await pick.locator('[data-camera-add]').click();
    const cams = a.locator('.lay-item[data-lay-key^="camera:"]');
    await expect(cams).toHaveCount(CAMS);
    testInfo.annotations.push({ type: 'add-128-ms', description: String(Date.now() - t0) });
    // the editor shows light previews: no camera card element, no stream
    await expect(a.locator('[data-camera-parked="preview"]')).toHaveCount(CAMS);
    await expect(mounted(page)).toHaveCount(0);
    expect(await openSockets(page)).toBe(0);
    await shot(page, 'area-cams-editor', testInfo.project.name);
    // the picker does not offer them again
    await a.locator('[data-layout-add-card]').click();
    await a.locator('[data-layout-library="open"] [data-layout-add="camera"]').click();
    await expect(pick.locator('[data-camera-taken]')).toHaveCount(CAMS, { timeout: 30_000 });
    await a.locator('[data-layout-camera-pick-close]').click();
    const saved = page.waitForResponse((r) => r.url().includes(`/devices/layouts/area/${AREA}`) && r.request().method() === 'PUT');
    await a.locator('sw-button[data-layout-save]').click();
    const res = await saved;
    expect(res.status(), await res.text()).toBe(200);
    expect(res.request().postData()!.length, 'the body the editor sends').toBeGreaterThan(20_000);
    await expect(a.locator('[data-layout-bar]')).toHaveCount(0, { timeout: 15_000 });
    const back = await (await request.get(`/api/v1/devices/layouts/area/${AREA}`)).json();
    expect(Object.keys(back.desktop.layout.items).filter((k) => k.startsWith('camera:'))).toHaveLength(CAMS);
  });

  test('the desktop view pages through the bands: no scroll, one band of cards mounted, a page turn mounts the next', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the band pages of a desktop window');
    test.setTimeout(180_000);
    await seed(request);
    await putLayout(request);
    await open(page);
    const a = area(page);
    await expect(a.locator('[data-area-cam-mode="bands"]')).toHaveCount(1);
    await expect(a.locator('sw-pager[data-area-pager]')).toBeVisible();
    await expect.poll(() => mounted(page).count(), { timeout: 15_000 }).toBeGreaterThan(0);
    const n1 = await mounted(page).count();
    expect(n1).toBeLessThanOrEqual(PAGE_MAX);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await expect(a.locator('[data-area-cam-range]')).toBeVisible();
    const first = await a.locator('devices-camera-card').evaluateAll((els) => els.map((e) => (e.parentElement as HTMLElement).dataset.cameraCard));
    await page.waitForTimeout(2500);
    const live = await openSockets(page);
    const cap = Number((await (await request.get('/api/v1/settings')).json())['media.max_live_sessions'] ?? 8);
    expect(live, 'only the live cap streams').toBeLessThanOrEqual(Math.max(cap, 1));
    testInfo.annotations.push({ type: 'page-1', description: `${n1} cards mounted, ${live} streams, range ${await a.locator('[data-area-cam-range]').getAttribute('data-area-cam-range')}` });
    await shot(page, 'area-cams-view-p1', testInfo.project.name);
    // the next page: other cameras mounted, the first ones gone
    await a.locator('sw-pager[data-area-pager]').locator('[data-pager-next]').click();
    await expect.poll(async () => (await a.locator('devices-camera-card').evaluateAll((els) => els.map((e) => (e.parentElement as HTMLElement).dataset.cameraCard))).some((k) => first.includes(k)), { timeout: 10_000 }).toBe(false);
    expect(await mounted(page).count()).toBeLessThanOrEqual(PAGE_MAX);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    // Page Down turns the page too (the wall's keys)
    const range2 = await a.locator('[data-area-cam-range]').getAttribute('data-area-cam-range');
    await page.keyboard.press('PageDown');
    await expect(a.locator('[data-area-cam-range]')).not.toHaveAttribute('data-area-cam-range', range2!);
    await shot(page, 'area-cams-view-p2', testInfo.project.name);
  });

  test('the phone pages the camera slots: the page holds one screen of cameras, at most that many mounted', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'the slot pages of a phone');
    test.setTimeout(180_000);
    await seed(request);
    await putLayout(request);
    await open(page);
    const a = area(page);
    await expect(a.locator('[data-area-cam-mode="slots"]')).toHaveCount(1);
    const pager = a.locator('sw-pager[data-area-cam-pager]');
    await expect(pager).toBeVisible();
    await expect.poll(() => mounted(page).count(), { timeout: 15_000 }).toBeGreaterThan(0);
    // the page holds what fits under the area's header and other cards: nothing scrolls (the slot page shrinks by any overflow)
    await expect.poll(() => overflow(page), { timeout: 15_000, message: 'no scroll on the phone' }).toBeLessThanOrEqual(1);
    const n = await mounted(page).count();
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(PAGE_MAX);
    // the camera slots fit one screen: the cards of the page span no more than the viewport
    const span = await a.locator('devices-camera-card').evaluateAll((els) => {
      const rs = els.map((e) => e.getBoundingClientRect());
      return Math.max(...rs.map((r) => r.bottom)) - Math.min(...rs.map((r) => r.top));
    });
    expect(span).toBeLessThanOrEqual(page.viewportSize()!.height);
    const over = await overflow(page);
    const range = await a.locator('[data-area-cam-range]').getAttribute('data-area-cam-range');
    testInfo.annotations.push({ type: 'phone', description: `${n} cards a page, overflow ${over}px, range ${range}` });
    await shot(page, 'area-cams-phone-p1', testInfo.project.name);
    await pager.locator('[data-pager-next]').click();
    await expect(a.locator('[data-area-cam-range]')).not.toHaveAttribute('data-area-cam-range', range!);
    expect(await mounted(page).count()).toBeLessThanOrEqual(n);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await shot(page, 'area-cams-phone-p2', testInfo.project.name);
  });
});
