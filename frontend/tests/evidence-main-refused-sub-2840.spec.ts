import { test, expect, type Page } from '@playwright/test';
import { FAKE_MEDIA, type RtcMode } from './live-fake-media';

// MAIN-REFUSED-SUB-2840 (owner 28.12): a recorder gives only so many main streams at once and refuses the rest. The tile whose main stream
// was refused (relay code `recorder_refused`) plays the sub stream on the SAME transport and says so - also when the viewer chose the high
// quality. No backend: the built app, the API answered by page.route, the media by tests/live-fake-media. What it does not prove: a real
// recorder's refusal (its words are covered by tests/test_main_refused_sub_2840.py).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-main-refused-sub-2840.spec.ts --project=desktop --project=tablet --project=mobile

const SAYS = 'המקליט הגיע למגבלת השידורים באיכות גבוהה';
const UNKNOWN = 'איכות גבוהה לא זמינה כרגע, מוצגת איכות רגילה'; // MAIN-UNAVAILABLE-2870
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const ENCODING = { main: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 }, sub: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 } };

interface Setup {
  channel?: 'local' | 'remote';
  transport: 'auto' | 'webrtc' | 'mse';
  rtc: Record<string, RtcMode>;
  quality: '' | 'sub' | 'main';
  /** the wall's cameras (default: one, c8) */
  cams?: string[];
  lang?: 'en';
}

async function setup(page: Page, o: Setup) {
  const channel = o.channel ?? 'local';
  await page.addInitScript(
    (x) => {
      (window as unknown as Record<string, unknown>).__rtc = x.rtc;
      localStorage.setItem('sw.wall.count', x.count);
      if (x.quality) localStorage.setItem('sw.wall.quality', x.quality);
      else localStorage.removeItem('sw.wall.quality');
      localStorage.removeItem('sw.live.works');
      if (x.lang) localStorage.setItem('sw.ui.lang', x.lang);
    },
    { lang: o.lang, rtc: o.rtc, quality: o.quality, count: o.cams ? 'all' : '4' },
  );
  await page.addInitScript(FAKE_MEDIA);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = ['video.live'];
      return json({
        user: { id: 'u', username: 'owner', display_name: 'Owner', source: channel === 'remote' ? 'remote' : 'ingress' },
        channel,
        remote: channel === 'remote' ? { 'remote.policy': 'flag', 'remote.session': 'rolling_90d', 'remote.idle_lock_minutes': 720, 'remote.default_profile': 'main', 'remote.mse_fallback': 'true' } : null,
        bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done',
      });
    }
    if (p === 'media/video-policy') {
      const order = o.transport === 'auto' ? ['webrtc', 'mse'] : [o.transport];
      return json({ choice: o.transport, source: 'installation', explicit: o.transport !== 'auto', installation: o.transport, personal: null, channel, order, remote: channel === 'remote' ? { default_profile: 'main', mse_fallback: true } : null });
    }
    if (p === 'cameras') {
      const cams = (o.cams ?? ['c8']).map((id, i) => ({ id, recorder_id: 'r', channel: i + 1, name: o.cams ? `Camera ${i + 1}` : 'Pano', name_source: 'nvr', alias: null, enabled: true, sort_order: 0, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'online', last_seen_at: null, can_view_live: true, encoding: ENCODING }));
      return json({ cameras: cams, recorder: null, can_sync: false, media: {} });
    }
    if (p === 'settings') {
      return json({ settings: { 'media.transport_default': o.transport, 'media.wall_mse_fallback': 'false', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'media.video_notices': 'false', 'snapshots.max_age_s': 60, 'remote.max_live_streams': 16, 'remote.wall_profile': 'sub', 'remote.mse_fallback': 'true' }, can_edit: false });
    }
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-28T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

interface Entry { profile: string; kind: string; why: string }
const entries = (page: Page) => page.evaluate(() => (window as unknown as { __liveSockets: Entry[] }).__liveSockets.filter((s) => s.kind).map(({ profile, kind, why }) => ({ profile, kind, why })));
const sockets = async (page: Page) => (await entries(page)).map((s) => `${s.profile}:${s.kind}`);
const player = (page: Page) => page.locator('live-wall sw-camera-tile[data-cam="c8"] sw-live-player');
const tag = (page: Page) => player(page).locator('[data-sub-fallback]');
const status = (page: Page) => player(page).evaluate((p) => (p as unknown as { status: string }).status);

async function wall(page: Page) {
  await page.goto('/?design=a#/live/wall');
  await page.waitForSelector('live-wall');
  await expect(player(page)).toHaveCount(1, { timeout: 15000 });
}

test.beforeEach(async ({}, testInfo) => {
  testInfo.setTimeout(60_000);
});

test('high quality chosen, WebRTC: the refused main stream becomes the sub stream over WebRTC, and the tile says why', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { main: 'refused', sub: 'ok' }, quality: 'main' });
  await wall(page);
  await expect.poll(() => status(page), { timeout: 20000 }).toBe('playing');
  expect(await entries(page)).toEqual([{ profile: 'main', kind: 'webrtc', why: '' }, { profile: 'sub', kind: 'webrtc', why: 'main_refused' }]);
  await expect(tag(page)).toHaveText(SAYS);
  await expect(tag(page)).toHaveAttribute('data-sub-fallback', 'main_refused');
  await page.screenshot({ path: test.info().outputPath('main-refused-wall.png') });
});

for (const code of ['recorder_refused', 'main_unavailable'] as const)
  test(`LIMIT-TAG-ENDS-2870: ${code}, five minutes after the refusal - the sentence about the limit goes, and the picture is not touched`, async ({ page }) => {
    await setup(page, { transport: 'webrtc', rtc: { main: 'ok', sub: 'ok' }, quality: 'main' });
    await page.addInitScript((c) => sessionStorage.setItem('sw.live.main_refused', JSON.stringify({ c8: { at: Date.now() - 5 * 60_000 + 12_000, code: c } })), code); // 12 seconds are left
    await wall(page);
    await expect.poll(() => status(page), { timeout: 10000 }).toBe('playing');
    await expect(tag(page)).toHaveText(code === 'recorder_refused' ? SAYS : UNKNOWN);
    await page.waitForFunction(() => { const r = JSON.parse(sessionStorage.getItem('sw.live.main_refused') ?? '{}') as Record<string, { at: number }>; return Date.now() > r.c8.at + 5 * 60_000 + 1000; }, undefined, { timeout: 20000 });
    await expect(tag(page)).toHaveCount(code === 'recorder_refused' ? 0 : 1);
    expect(await status(page)).toBe('playing');
    expect(await entries(page), 'no other socket').toEqual([{ profile: 'sub', kind: 'webrtc', why: 'main_remembered' }]);
  });

for (const lang of [undefined, 'en'] as const) {
  test(`${lang ?? 'he'} - a camera whose recorder never said that it has a main stream: the other sentence, also after a reload`, async ({ page }, testInfo) => {
    const words = lang ? 'High quality is not available right now, showing regular quality' : UNKNOWN;
    await setup(page, { transport: 'webrtc', rtc: { main: 'nomain', sub: 'ok' }, quality: 'main', lang });
    await wall(page);
    await expect.poll(() => status(page), { timeout: 20000 }).toBe('playing');
    await expect(tag(page)).toHaveText(words);
    const [box, own] = [await tag(page).boundingBox(), await player(page).boundingBox()];
    expect(box!.x).toBeGreaterThanOrEqual(own!.x);
    expect(box!.x + box!.width).toBeLessThanOrEqual(own!.x + own!.width);
    expect(box!.height, 'one row, or the chip').toBeLessThanOrEqual(24);
    await page.screenshot({ path: `${process.env.SW_SHOTS ?? testInfo.outputDir}/38-${lang ?? 'he'}-${testInfo.project.name}.png` });
    await page.reload();
    await expect.poll(() => entries(page), { timeout: 20000 }).toEqual([{ profile: 'sub', kind: 'webrtc', why: 'main_remembered' }]);
    await expect(tag(page)).toHaveText(words);
  });
}

test('no main stream and a dead sub stream: an ordinary error, nobody says that the regular quality is shown', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { sub: 'hang', main: 'nomain' }, quality: '' });
  await wall(page);
  await expect(player(page).locator('[data-player-error]')).toBeVisible({ timeout: 40000 });
  await expect(player(page)).not.toContainText(UNKNOWN);
});

test('the wall remembers the refusal for the tab: a reload opens the sub stream at once and still says why', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { main: 'refused', sub: 'ok' }, quality: 'main' });
  await wall(page);
  await expect.poll(() => status(page), { timeout: 20000 }).toBe('playing');
  await page.reload();
  await expect.poll(() => entries(page), { timeout: 20000 }).toEqual([{ profile: 'sub', kind: 'webrtc', why: 'main_remembered' }]);
  await expect(tag(page)).toHaveText(SAYS);
});

test('a camera opened on its own asks for the main stream again, whatever the wall remembers', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { main: 'refused', sub: 'ok' }, quality: 'main' });
  await wall(page);
  await expect.poll(() => status(page), { timeout: 20000 }).toBe('playing');
  await page.evaluate(() => {
    const w = window as unknown as { __rtc: Record<string, string>; __liveSockets: unknown[] };
    w.__rtc = { main: 'ok', sub: 'ok' };
    w.__liveSockets.length = 0;
    const el = document.createElement('sw-live-player');
    Object.assign(el, { id: 'alone', cameraId: 'c8', profile: 'main', mode: 'webrtc' });
    document.body.append(el);
  });
  await expect(page.locator('#alone')).toHaveJSProperty('status', 'playing', { timeout: 15000 });
  expect(await sockets(page)).toEqual(['main:webrtc']);
  await expect(page.locator('#alone [data-sub-fallback]')).toHaveCount(0);
});

test('high quality chosen, MSE only: the sub stream over MSE, never WebRTC', async ({ page }) => {
  await setup(page, { transport: 'mse', rtc: { main: 'refused' }, quality: 'main' });
  await wall(page);
  await expect.poll(() => sockets(page), { timeout: 20000 }).toEqual(['main:mse', 'sub:mse']);
  await expect(tag(page)).toHaveText(SAYS);
});

test('automatic transport: a refusal says nothing about WebRTC, the sub stream plays over it', async ({ page }) => {
  await setup(page, { transport: 'auto', rtc: { main: 'refused', sub: 'ok' }, quality: 'main' });
  await wall(page);
  await expect.poll(() => status(page), { timeout: 20000 }).toBe('playing');
  expect(await sockets(page)).toEqual(['main:webrtc', 'sub:webrtc']);
});

test('remote channel: the same move inside the remote plan', async ({ page }) => {
  await setup(page, { channel: 'remote', transport: 'auto', rtc: { main: 'refused', sub: 'ok' }, quality: 'main' });
  await wall(page);
  await expect.poll(() => status(page), { timeout: 20000 }).toBe('playing');
  expect(await sockets(page)).toEqual(['main:webrtc', 'sub:webrtc']);
  await expect(tag(page)).toHaveText(SAYS);
});

test('automatic quality with a dead sub stream: the refused main stream is an error with the reason, not a move back to it', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { sub: 'hang', main: 'refused' }, quality: '' });
  await wall(page);
  await expect(player(page).locator('[data-player-error]')).toHaveText(SAYS, { timeout: 40000 });
  await expect(tag(page)).toHaveCount(0);
  expect((await entries(page)).map((s) => `${s.profile}:${s.why}`)).toEqual(['sub:', 'main:sub_no_media']);
});

test('the recorder refuses the sub stream too (a camera it does not have): an error, and no hammering of the recorder', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { main: 'refused', sub: 'broken' }, quality: 'main' });
  await wall(page);
  await expect(player(page).locator('[data-player-error]')).toBeVisible({ timeout: 20000 });
  await expect(tag(page)).toHaveCount(0);
  await page.waitForTimeout(12_000); // the first retries (3 s, 6 s) are due in this time
  const all = await sockets(page);
  expect(all.slice(0, 2)).toEqual(['main:webrtc', 'sub:webrtc']);
  expect(all.length, all.join(', ')).toBeLessThanOrEqual(5);
  expect(all.filter((s) => s === 'main:webrtc'), 'the refused main stream is not asked for again on every retry').toHaveLength(1);
});

test('any other failure of the chosen main stream keeps the choice: an error, no sub stream', async ({ page }) => {
  await setup(page, { transport: 'webrtc', rtc: { main: 'broken', sub: 'ok' }, quality: 'main' });
  await wall(page);
  await expect(player(page).locator('[data-player-error]')).toBeVisible({ timeout: 20000 });
  expect((await sockets(page)).every((s) => s === 'main:webrtc')).toBe(true);
});

// twelve cameras of one recorder in high quality, nine accepted; on a phone the tiles are too narrow for the sentence
test('a wall of twelve, three refused: every tile plays, and only the three say why, inside their tile', async ({ page }, testInfo) => {
  const cams = Array.from({ length: 12 }, (_, i) => `w${i + 1}`);
  const refused = ['w10', 'w11', 'w12'];
  await setup(page, { transport: 'webrtc', rtc: { 'w10:main': 'refused', 'w11:main': 'refused', 'w12:main': 'refused' }, quality: 'main', cams });
  await page.goto('/?design=a#/live/wall');
  const tiles = page.locator('live-wall sw-camera-tile[data-cam]');
  await expect(tiles).toHaveCount(12, { timeout: 15000 });
  await tiles.last().scrollIntoViewIfNeeded();
  for (const id of refused) {
    const p = page.locator(`live-wall sw-camera-tile[data-cam="${id}"] sw-live-player`);
    await expect(p).toHaveJSProperty('status', 'playing', { timeout: 20000 });
    const t = p.locator('[data-sub-fallback]');
    await expect(t).toHaveText(SAYS);
    await expect(t).toHaveAttribute('title', SAYS);
    const [box, own] = [await t.boundingBox(), await p.boundingBox()];
    expect(box!.x).toBeGreaterThanOrEqual(own!.x);
    expect(box!.x + box!.width).toBeLessThanOrEqual(own!.x + own!.width);
  }
  await expect(page.locator('live-wall [data-sub-fallback]')).toHaveCount(3);
  await expect(page.locator('live-wall [data-player-error]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath(`wall-12-${testInfo.project.name}.png`) });
});
