import { test, expect, type Page, type Route } from '@playwright/test';
import { FAKE_MEDIA, type LiveSocketEntry } from './live-fake-media';
import { h265StreamKey } from '../src/api/h265-support';

// H265-FIRST-2640 evidence (mocked backend AND mocked device capabilities - no camera, no NVR, no go2rtc): Settings › Video and media
//   - "H.265 במכשיר הזה": what this device decodes per transport, from the player's own probe (RTCRtpReceiver.getCapabilities,
//     MediaCapabilities.decodingInfo and MediaSource.isTypeSupported replaced before the page loads), in plain Hebrew;
//   - review F1: streams remembered as not decoded (localStorage `sw.live.h265_failed`, format 3: per camera and stream shape)
//     are counted, the whole transport reads "לא מפענח" only after two cameras failed for sure, and "איפוס" forgets it;
//   - "המרות במקביל" reads 4 by default and "האצת חומרה בהמרה" off (review F2: opt-in).
// and the live player on an H.265 camera (tests/live-fake-media.ts `hevc`: an H.265 answer whose frames arrive and never decode):
//   - a device that said it decodes H.265 over WebRTC and did not: this camera's stream remembered (7 days), then the server's
//     H.264 safety net (h265=0), and "נסה H.265" beside the fallback tag forgets it and tries the stream as it is again - on a
//     compact wall tile as a small key (re-review L1);
//   - H.265+ (the registry's smart codec): no verdict inside the long grace, and the plain-Hebrew line while it opens;
//   - a device that decodes no H.265: h265=0 from the first socket.
// What a REAL device decodes is NOT_RUN here (docs/changes/H265-FIRST-2640.md). One worker is enough:
//   npx playwright test tests/evidence-h265-first-2640.spec.ts --project=desktop --workers=1
const D = 'sw-app system-diagnostics';
const ADMIN = ['video.live', 'video.playback', 'map.read', 'events.read', 'devices.read', 'system.configure', 'rbac.assign', 'backup.manage'];
const CHECKED = '2026-12-12T08:00:00Z';

interface Device {
  /** getCapabilities lists video/H265 */
  rtc: boolean;
  /** MediaCapabilities' answer for `webrtc` / `media-source` */
  mcWebrtc: boolean;
  mcMse: boolean;
  /** remembered WebRTC failures (an hour ago, this browser): 'one' = one stream shape on one camera, 'wide' = two cameras for sure */
  failedWebrtc?: 'one' | 'wide';
  /** or exactly these (stream shape, camera) WebRTC failures */
  failedOn?: [string, string][];
}

async function mockDevice(page: Page, dev: Device) {
  await page.addInitScript((d: Device) => {
    const w = window as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const caps = { codecs: [{ mimeType: 'video/VP8' }, { mimeType: 'video/H264' }, ...(d.rtc ? [{ mimeType: 'video/H265' }] : [])] };
    if (w.RTCRtpReceiver) w.RTCRtpReceiver.getCapabilities = (kind: string) => (kind === 'video' ? caps : null);
    if (w.MediaSource) w.MediaSource.isTypeSupported = (t: string) => (/hvc1|hev1/.test(t) ? d.mcMse : true);
    const mc = navigator.mediaCapabilities as unknown as { decodingInfo: (c: { type: string }) => Promise<unknown> };
    if (mc) mc.decodingInfo = async (c) => ({ supported: c.type === 'webrtc' ? d.mcWebrtc : d.mcMse, smooth: true, powerEfficient: true });
    try {
      if ((d.failedWebrtc || d.failedOn) && !sessionStorage.getItem('h265-seeded')) {
        // format 3: per transport, stream shape and camera
        const list: [string, string][] = d.failedOn ?? (d.failedWebrtc === 'wide' ? [['hvc1.1.6.L153.B0@2560x1440@25', 'c1'], ['hvc1.1.6.L153.B0@3840x2160@25', 'c2']] : [['hvc1.1.6.L153.B0@2560x1440@25', 'c1']]);
        const webrtc: Record<string, { cams: Record<string, { at: number; sure: boolean; busy: boolean }> }> = {};
        for (const [key, cam] of list) (webrtc[key] ??= { cams: {} }).cams[cam] = { at: Date.now() - 3_600_000, sure: true, busy: false };
        localStorage.setItem('sw.live.h265_failed', JSON.stringify({ v: 3, ua: navigator.userAgent, failed: { webrtc }, worked: {}, tok: {} }));
        sessionStorage.setItem('h265-seeded', '1');
      }
    } catch {
      /* about:blank has no storage */
    }
  }, dev);
}

const fail = (route: Route, status: number, message: string) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code: 'mock_refused', user_message: message, retryable: false, correlation_id: 'mock', details: {} }) });

async function install(page: Page) {
  const settings: Record<string, unknown> = { 'time.zone': 'Asia/Jerusalem', 'ui.tile_layout': 'auto' }; // nothing stored: the defaults show
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ channel: 'local', remote: null, user: { id: 'u-admin', username: 'u-admin', display_name: 'מנהל', source: 'ingress' }, active: true, bindings: [], permissions_installation: ADMIN, permissions_any: ADMIN, has_access: true, permission_revision: 1, bootstrap_state: 'done', mode: 'full' });
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { ...settings }, can_edit: true, nvr_channels: 16, warnings: [] });
    if (p === 'health') return json({ status: 'ok', version: 'test', mode: 'full' });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: CHECKED, version: 'test' });
    if (p === 'media/streams') return json({ go2rtc: { version: '1.9.9' }, streams: [], foreign_streams: 0 });
    if (p === 'media/sessions') return json({ sessions: [], max_live_sessions: 16 });
    if (p.startsWith('rules/alerts')) return json({ alerts: [], unacked: 0 });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p.startsWith('notifications')) return json({ unread: 0, items: [] });
    return fail(route, 404, 'לא נמצא (בדיקה)');
  });
}

async function open(page: Page) {
  await page.goto('about:blank');
  await page.goto('/?design=a&look=performance:full#/system/diagnostics?tab=media');
  await page.waitForSelector(D, { timeout: 30_000 });
}

test.describe('H265-FIRST-2640: H.265 on this device (mocked capabilities)', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('Edge-like device: MSE decodes, WebRTC does not; no browser name in the line (review F5)', async ({ page }) => {
    await mockDevice(page, { rtc: false, mcWebrtc: true, mcMse: true });
    await install(page);
    await open(page);
    const row = page.locator(`${D} [data-h265-device]`);
    await expect(row).toBeVisible({ timeout: 20_000 });
    await expect(row).toHaveAttribute('data-h265-webrtc', 'no');
    await expect(row).toHaveAttribute('data-h265-mse', 'yes');
    await expect(row).toHaveAttribute('data-h265-via', 'mediacapabilities,mediacapabilities');
    await expect(row.locator('[data-h265-device-line]')).toContainText('WebRTC: לא מפענח · MSE: מפענח');
    // review F5: no browser names here (the per-device status above is the answer)
    await expect(row.locator('[data-h265-device-line]')).toContainText('מה שהמכשיר לא מפענח מוצג אוטומטית בזרם חלופי');
    await expect(row.locator('[data-h265-device-line]')).not.toContainText('Chrome');
    await expect(row.locator('[data-h265-reset]')).toHaveCount(0); // nothing remembered: nothing to reset
    // the defaults of the two transcoding settings (nothing stored)
    await expect(page.locator(`${D} select[data-set-h265-transcodes]`)).toHaveValue('4');
    await expect(page.locator(`${D} select[data-set-h265-hw]`)).toHaveValue('off'); // review F2: opt-in
  });

  test('one stream remembered: the transport still decodes, the stream is counted, "איפוס" forgets it', async ({ page }) => {
    await mockDevice(page, { rtc: true, mcWebrtc: true, mcMse: true, failedWebrtc: 'one' });
    await install(page);
    await open(page);
    const row = page.locator(`${D} [data-h265-device]`);
    await expect(row.locator('[data-h265-reset]')).toBeVisible({ timeout: 20_000 });
    await expect(row).toHaveAttribute('data-h265-webrtc', 'yes');
    await expect(row.locator('[data-h265-device-line]')).toContainText('מפענח; זרמים שלא פוענחו כאן: 1');
    await row.locator('[data-h265-reset]').click();
    await expect(row.locator('[data-h265-reset]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('sw.live.h265_failed'))).toBeNull();
  });

  test('two cameras failed for sure: the whole transport reads "לא מפענח" and "איפוס" forgets it', async ({ page }) => {
    await mockDevice(page, { rtc: true, mcWebrtc: true, mcMse: true, failedWebrtc: 'wide' });
    await install(page);
    await open(page);
    const row = page.locator(`${D} [data-h265-device]`);
    await expect(row).toHaveAttribute('data-h265-webrtc', 'no', { timeout: 20_000 });
    await expect(row.locator('[data-h265-device-line]')).toContainText('נכשל כאן בכמה מצלמות');
    await row.locator('[data-h265-reset]').click();
    await expect(row).toHaveAttribute('data-h265-webrtc', 'yes');
    await expect(row.locator('[data-h265-reset]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('sw.live.h265_failed'))).toBeNull();
  });

  test('a device that decodes nothing: the alternative stream', async ({ page }) => {
    await mockDevice(page, { rtc: false, mcWebrtc: false, mcMse: false });
    await install(page);
    await open(page);
    const row = page.locator(`${D} [data-h265-device]`);
    await expect(row).toHaveAttribute('data-h265-mse', 'no', { timeout: 20_000 });
    await expect(row).toHaveAttribute('data-h265-webrtc', 'no');
    await expect(row).toContainText('זרם חלופי');
  });
});

// ------------------------------------------------------------------------------------------------ the live player

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

async function livePage(page: Page, main: Record<string, unknown>, dev: Device) {
  await mockDevice(page, dev);
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__rtc = { main: 'hevc', sub: 'ok' };
    localStorage.removeItem('sw.live.works');
    localStorage.removeItem('sw.transport');
    sessionStorage.removeItem('sw.live.webrtc_down');
  });
  await page.addInitScript(FAKE_MEDIA);
  const encoding = { main: { webrtc: 'unknown', fps: 25, ...main }, sub: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 } };
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ user: { id: 'u', username: 'owner', display_name: 'Owner', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: ['video.live'], permissions_any: ['video.live'], has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') return json({ cameras: [{ id: 'c2', recorder_id: 'r', channel: 2, name: 'Street', name_source: 'nvr', alias: null, enabled: true, sort_order: 0, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'online', last_seen_at: null, can_view_live: true, encoding }], recorder: null, can_sync: false, media: {} });
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'media.video_notices': 'false', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'media/streams') return json({ go2rtc: {}, streams: [], foreign_streams: 0 });
    if (p === 'media/sessions') return json({ sessions: [], max_live_sessions: 16 });
    if (p === 'health' || p === 'health/summary') return json({ status: 'ok', items: [], checked_at: CHECKED, version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/cameras/c2');
  await page.waitForSelector('sw-app');
  await expect(page.locator('live-camera sw-live-player')).toHaveCount(1, { timeout: 15_000 });
}

const liveSockets = (page: Page) => page.evaluate(() => (window as unknown as { __liveSockets: LiveSocketEntry[] }).__liveSockets.map((e) => `${e.profile}:${e.kind}:h265=${e.h265}`));
/** the remembered failures as `transport|shape|camera|sure` (the stored memory, format 3) */
const failures = (page: Page) =>
  page.evaluate(() => {
    const m = JSON.parse(localStorage.getItem('sw.live.h265_failed') ?? '{}') as { failed?: Record<string, Record<string, { cams: Record<string, { sure: boolean }> }>> };
    return Object.entries(m.failed ?? {}).flatMap(([t, shapes]) => Object.entries(shapes).flatMap(([key, s]) => Object.entries(s.cams).map(([cam, c]) => `${t}|${key}|${cam}|${c.sure}`)));
  });
/** the camera's main in these pages: a size, so the stream has a shape of its own (the generic key is never remembered, re-review M2) */
const MAIN = { codec: 'H.265', resolution: '2560x1440', gov_length: 50 };
const MAIN_KEY = h265StreamKey({ ...MAIN, fps: 25 });
const status = (page: Page) => page.locator('live-camera sw-live-player').evaluate((p) => (p as unknown as { status: string }).status);

test.describe('H265-FIRST-2640: the live player on an H.265 camera (fake media)', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  test.beforeEach(async ({}, testInfo) => {
    testInfo.skip(testInfo.project.name !== 'desktop', 'layout-independent player logic');
  });

  test('said yes over WebRTC, frames arrive, none decodes: this stream remembered, then the H.264 safety net - no loop', async ({ page }) => {
    test.setTimeout(90_000);
    // the single-camera view on the LAN hands the player no key-frame interval (`playerPlan` has a GOP only under a remote plan;
    // the wall tiles fall back to the registry's): the unknown-interval grace, 20 s
    await livePage(page, MAIN, { rtc: true, mcWebrtc: true, mcMse: false });
    await expect.poll(() => liveSockets(page), { timeout: 10_000 }).toContain('main:webrtc:h265=1');
    await page.waitForTimeout(6_000);
    expect(await failures(page)).toEqual([]); // inside the grace: frames arrive, no verdict yet
    await expect.poll(() => liveSockets(page), { timeout: 30_000 }).toContain('main:webrtc:h265=0');
    // remembered for this camera and stream shape - the interval was unknown, so the failure is not "sure" (a key frame further
    // away than the grace is possible): it never rules the shape out for other cameras on its own
    expect(await failures(page)).toEqual([`webrtc|${MAIN_KEY}|c2|false`]);
    await expect.poll(() => status(page), { timeout: 15_000 }).toBe('playing');
    const all = await liveSockets(page);
    expect(all.filter((s) => s.endsWith('h265=1')), all.join(', ')).toHaveLength(1); // one H.265 attempt, never repeated
    await page.waitForTimeout(3_000);
    expect(await liveSockets(page)).toEqual(all); // playing: no further socket
  });

  test('"נסה H.265" beside the fallback tag forgets the camera\'s stream and tries it as it is again (every viewer)', async ({ page }) => {
    test.setTimeout(90_000);
    await livePage(page, MAIN, { rtc: true, mcWebrtc: true, mcMse: false });
    await expect.poll(() => liveSockets(page), { timeout: 30_000 }).toContain('main:webrtc:h265=0');
    await expect.poll(() => status(page), { timeout: 15_000 }).toBe('playing');
    const player = page.locator('live-camera sw-live-player');
    const retry = player.locator('[data-h265-retry]');
    await expect(retry).toBeVisible({ timeout: 10_000 }); // a viewer with video.live only
    await expect(retry).toHaveText('נסה H.265');
    await expect(player.locator('[data-h265-fallback]')).toBeVisible();
    const before = (await liveSockets(page)).length;
    await retry.click();
    expect(await failures(page)).toEqual([]);
    await expect.poll(async () => (await liveSockets(page)).slice(before), { timeout: 10_000 }).toContain('main:webrtc:h265=1');
    await expect(retry).toHaveCount(0);
  });

  test('H.265+ (smart codec): no verdict inside the long grace, and the plain-Hebrew line while it opens', async ({ page }) => {
    test.setTimeout(60_000);
    await livePage(page, { codec: 'H.265', smart_codec: true, gov_length: 50 }, { rtc: true, mcWebrtc: true, mcMse: false });
    await expect(page.locator('live-camera sw-live-player [data-smart-codec-wait]')).toHaveText('המצלמה משדרת H.265+ - פתיחה עשויה לקחת כמה שניות', { timeout: 10_000 });
    await expect.poll(() => liveSockets(page), { timeout: 10_000 }).toContain('main:webrtc:h265=1');
    await page.waitForTimeout(15_000); // past the 10 s a plain 2 s GOP would get
    expect(await failures(page)).toEqual([]);
    expect((await liveSockets(page)).filter((s) => s.startsWith('main:'))).toEqual(['main:webrtc:h265=1']);
    expect(await status(page)).toBe('connecting');
  });

  test('a device that decodes no H.265: h265=0 from the first socket, and it plays', async ({ page }) => {
    await livePage(page, MAIN, { rtc: false, mcWebrtc: false, mcMse: false });
    await expect.poll(() => status(page), { timeout: 15_000 }).toBe('playing');
    expect((await liveSockets(page))[0]).toBe('main:webrtc:h265=0');
    expect(await failures(page)).toEqual([]);
  });

  test('re-review L1: a compact wall tile whose stream only this browser remembers offers the small "נסה H.265" key', async ({ page }) => {
    test.setTimeout(90_000);
    const sub = { codec: 'H.265', resolution: '704x576', fps: 25, gov_length: 50 };
    const subKey = h265StreamKey(sub);
    await mockDevice(page, { rtc: true, mcWebrtc: true, mcMse: false, failedOn: [[subKey, 'c2']] });
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__rtc = { main: 'ok', sub: 'hevc' };
      localStorage.setItem('sw.wall.count', '4');
      localStorage.removeItem('sw.wall.quality');
      localStorage.removeItem('sw.live.works');
      localStorage.removeItem('sw.transport');
    });
    await page.addInitScript(FAKE_MEDIA);
    const encoding = { main: { codec: 'H.264', webrtc: 'ok', fps: 25 }, sub: { ...sub, webrtc: 'unknown' } };
    await page.route('**/api/v1/**', async (route) => {
      const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
      const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (p === 'me') return json({ user: { id: 'u', username: 'owner', display_name: 'Owner', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: ['video.live'], permissions_any: ['video.live'], has_access: true, permission_revision: 1, bootstrap_state: 'done' });
      if (p === 'media/video-policy') return json({ choice: 'webrtc', source: 'installation', explicit: true, installation: 'webrtc', personal: null, channel: 'local', order: ['webrtc'], remote: null });
      if (p === 'cameras') return json({ cameras: [{ id: 'c2', recorder_id: 'r', channel: 2, name: 'Street', name_source: 'nvr', alias: null, enabled: true, sort_order: 0, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'online', last_seen_at: null, can_view_live: true, encoding }], recorder: null, can_sync: false, media: {} });
      if (p === 'settings') return json({ settings: { 'media.transport_default': 'webrtc', 'media.wall_mse_fallback': 'false', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'media.video_notices': 'false', 'snapshots.max_age_s': 60 }, can_edit: false });
      if (p === 'health' || p === 'health/summary') return json({ status: 'ok', items: [], checked_at: CHECKED, version: 'test' });
      if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
      return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
    });
    await page.goto('/?design=a#/live/wall');
    const player = page.locator('live-wall sw-camera-tile[data-cam="c2"] sw-live-player');
    await expect(player).toHaveCount(1, { timeout: 15_000 });
    await expect.poll(() => liveSockets(page), { timeout: 20_000 }).toContain('sub:webrtc:h265=0'); // remembered: the fallback at once
    await expect(player.locator('[data-h265-fallback]')).toBeVisible({ timeout: 10_000 });
    const key = player.locator('[data-h265-retry]');
    await expect(key).toBeVisible();
    await expect(key).toHaveAttribute('aria-label', /H\.265/);
    await expect(key).toHaveText(''); // an icon key on the compact tile, not the words
    const box = await key.boundingBox();
    expect(box && box.width <= 26 && box.height <= 26).toBe(true);
    const before = (await liveSockets(page)).length;
    await key.click();
    expect(await failures(page)).toEqual([]);
    await expect.poll(async () => (await liveSockets(page)).slice(before), { timeout: 10_000 }).toContain('sub:webrtc:h265=1');
    await expect(page).toHaveURL(/#\/live\/wall$/); // the click did not open the camera
  });
});
