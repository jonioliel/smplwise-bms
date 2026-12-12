import { test, expect, type Page } from '@playwright/test';
import { FAKE_MEDIA, type LiveSocketEntry, type RtcMode } from './live-fake-media';

// NMC-VIDEO-2632 (field case 12.12, private diagnosis nmc_webrtc_diag_2026-12-12): go2rtc answers a WebRTC offer only after it started
// the camera's stream (2.4 s median, max 7.2 s at NMC), and the player's 5 s ICE bound ran from before the offer - 90 needless MSE
// fallbacks in a day. Checked here on the mocked backend (the built app; tests/live-fake-media.ts fakes the relay socket, go2rtc's
// answer delay and the peer connection):
//   - a slow answer (4.5 s) followed by a slow ICE (1.5 s) still plays over WebRTC: the ICE bound starts at the answer;
//   - go2rtc that never answers: MSE once the answer bound (the setting `media.webrtc_answer_s`, 3 s here) passed, the MSE socket says
//     `answer_timeout`, and the tab does NOT remember WebRTC as unreachable (the network was never tested);
//   - the settings screen offers the answer bound with 10 s recommended.
// What it does not prove: real go2rtc / ICE timing (NOT_RUN here - no NMC access in this task).

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const ENCODING = { main: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 }, sub: { codec: 'H.264', webrtc: 'ok', gov_length: 50, fps: 25 } };

interface Setup {
  rtc: Record<string, RtcMode>;
  answerDelay: number;
  iceDelay?: number;
  answerS?: number;
  canEdit?: boolean;
}

async function setup(page: Page, o: Setup) {
  await page.addInitScript(
    (x) => {
      const w = window as unknown as Record<string, unknown>;
      w.__rtc = x.rtc;
      w.__answerDelay = x.answerDelay;
      if (x.iceDelay != null) w.__iceDelay = x.iceDelay;
      localStorage.removeItem('sw.transport');
      localStorage.removeItem('sw.live.works');
      sessionStorage.removeItem('sw.live.webrtc_down');
    },
    { rtc: o.rtc, answerDelay: o.answerDelay, iceDelay: o.iceDelay ?? null },
  );
  await page.addInitScript(FAKE_MEDIA);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = o.canEdit ? ['video.live', 'system.configure'] : ['video.live'];
      return json({
        user: { id: 'u', username: 'owner', display_name: 'Owner', source: 'ingress' },
        channel: 'local',
        remote: null,
        bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done',
      });
    }
    if (p === 'cameras') {
      const cams = [{ id: 'c2', recorder_id: 'r', channel: 2, name: 'Street', name_source: 'nvr', alias: null, enabled: true, sort_order: 0, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'online', last_seen_at: null, can_view_live: true, encoding: ENCODING }];
      return json({ cameras: cams, recorder: null, can_sync: false, media: {} });
    }
    if (p === 'settings') {
      const settings: Record<string, unknown> = { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'media.video_notices': 'false', 'snapshots.max_age_s': 60 };
      if (o.answerS != null) settings['media.webrtc_answer_s'] = o.answerS;
      return json({ settings, can_edit: !!o.canEdit });
    }
    if (p === 'media/streams') return json({ go2rtc: {}, streams: [], foreign_streams: 0 });
    if (p === 'media/sessions') return json({ sessions: [], max_live_sessions: 16 });
    if (p === 'health' || p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-12T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

const entries = (page: Page) => page.evaluate(() => (window as unknown as { __liveSockets: LiveSocketEntry[] }).__liveSockets.map((e) => ({ ...e })));
const described = async (page: Page) => (await entries(page)).map((e) => `${e.profile}:${e.kind}:${e.fallback}`).join(', ');
const tabMemory = (page: Page) => page.evaluate(() => sessionStorage.getItem('sw.live.webrtc_down'));
const playerState = (page: Page) => page.locator('live-camera sw-live-player').evaluate((p) => ({ status: (p as unknown as { status: string }).status, transport: (p as unknown as { transport: string }).transport }));

const cameraPage = async (page: Page) => {
  await page.goto('/?design=a#/live/cameras/c2');
  await page.waitForSelector('sw-app');
  await expect(page.locator('live-camera sw-live-player')).toHaveCount(1, { timeout: 15000 });
};

test.describe('NMC-VIDEO-2632: the WebRTC connect clock starts at the answer', () => {
  test.beforeEach(async ({}, testInfo) => {
    testInfo.skip(testInfo.project.name !== 'desktop', 'layout-independent player logic');
  });

  test('a slow answer (4.5 s) and a slow ICE (1.5 s): WebRTC plays, no MSE socket, no tab memory', async ({ page }) => {
    await setup(page, { rtc: { main: 'ok', sub: 'ok' }, answerDelay: 4500, iceDelay: 1500 });
    await cameraPage(page);
    await expect.poll(() => playerState(page).then((s) => s.status), { timeout: 20000 }).toBe('playing');
    expect((await playerState(page)).transport).toBe('webrtc');
    const all = await entries(page);
    expect(all.filter((e) => e.kind === 'mse'), `sockets: ${await described(page)}`).toHaveLength(0);
    expect(all.filter((e) => e.kind === 'webrtc')).toHaveLength(1);
    expect(await tabMemory(page)).toBeNull();
  });

  test('go2rtc never answers: MSE after the answer bound (3 s set), named `answer_timeout`, and the tab does not remember WebRTC as down', async ({ page }) => {
    await setup(page, { rtc: { main: 'ok', sub: 'ok' }, answerDelay: -1, answerS: 3 });
    await cameraPage(page);
    await expect.poll(async () => (await entries(page)).some((e) => e.kind === 'mse'), { timeout: 9000 }).toBe(true);
    const all = await entries(page);
    const rtc = all.find((e) => e.kind === 'webrtc');
    const mse = all.find((e) => e.kind === 'mse');
    expect(rtc && mse, `sockets: ${await described(page)}`).toBeTruthy();
    const waited = mse!.at - rtc!.negotiatedAt;
    expect(waited, `the player waited ${Math.round(waited)} ms for the answer`).toBeGreaterThanOrEqual(2900);
    expect(waited).toBeLessThan(4900); // the 5 s ICE bound never ran: the answer bound decided
    expect(mse!.fallback).toBe('answer_timeout');
    expect(all.filter((e) => e.kind === 'webrtc')).toHaveLength(1);
    await expect(page.locator('live-camera sw-live-player [data-player-error]')).toHaveCount(0);
    expect(await tabMemory(page)).toBeNull();
  });

  test('the settings screen offers the answer bound, 10 s recommended', async ({ page }) => {
    await setup(page, { rtc: { main: 'ok', sub: 'ok' }, answerDelay: 20, canEdit: true });
    await page.goto('/?design=a#/system/diagnostics?tab=media');
    const select = page.locator('system-diagnostics [data-set-webrtc-answer]');
    await expect(select).toBeVisible({ timeout: 20000 });
    await expect(select).toHaveValue('10');
    const options = await select.locator('option').allTextContents();
    expect(options.map((t) => t.trim())).toEqual(['5 שניות', '8 שניות', '10 שניות (מומלץ)', '15 שניות', '20 שניות', '30 שניות']);
  });
});
