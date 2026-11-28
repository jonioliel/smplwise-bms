import { test, expect, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { FLOOR, installReplayMock } from './replay-3d-mocks';

// PLAYBACK-DST-2580 (follow-up of FIX-VIDEO2-2570 VD2-04) against a MOCKED backend (npm run build first; the preview serves dist/):
//  - the playback screen shows the server's `clock_change_note` when a playback starts inside the hour the autumn change repeats
//    (an honest line, nothing done automatically), and offers both occurrences of that hour - the pick is a seek to that instant;
//  - the history map opened at the FIRST 01:30 of the change day asks the map for that instant (it used to ask an hour later), shows
//    the same choice, and "+1 h" from the first 01:30 is the second 01:30 (real time).
// Asia/Jerusalem 2026-10-25: 02:00 (+03:00) -> 01:00 (+02:00) at 23:00Z, so 01:30 = 22:30Z (first) and 23:30Z (second).
// SW_SHOTS=<dir> also writes the compare-page screenshots (light + dark) there.
const FIRST = '2026-10-24T22:30:00Z';
const SECOND = '2026-10-24T23:30:00Z';
const NOTE_HE = 'הזמן המבוקש נמצא בשעה שחוזרת במעבר לשעון חורף. המקליט מקבל שעון קיר בלבד, ולכן ייתכן שינוגן המופע האחר של השעה הזו.';
const PERMS = ['video.live', 'video.playback', 'events.read', 'map.read'];
const SHOTS = process.env.SW_SHOTS ?? '';
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function scheme(page: Page, dark: boolean) {
  await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
  await page.addInitScript((v) => { try { localStorage.setItem('sw.ui.scheme', v); } catch { /* */ } }, dark ? 'dark' : 'light');
}

async function mockPlayback(page: Page, dark: boolean) {
  const st = { creates: [] as string[], seeks: [] as string[] };
  let gen = 1;
  const inRepeated = (at: string) => at >= '2026-10-24T22:00:00Z' && at < '2026-10-25T00:00:00Z';
  const session = (startAt: string) => ({
    id: 's1', camera_id: 'c1', generation: gen, state: 'playing', requested_at: startAt, actual_start_at: startAt, actual_end_at: null, media_anchor: null,
    time_precision: 'keyframe_limited', media_handle: `api/v1/playback/sessions/s1/ws?generation=${gen}`, expires_at: '2026-10-25T06:00:00Z',
    capabilities: { seek: true, pause: true, frame_step: true, supported_speeds: [1] }, playback_end_at: '2026-10-25T03:00:00Z',
    moved_to_next_segment: false, ...(inRepeated(startAt) ? { clock_change_note: NOTE_HE } : {}),
  });
  await page.routeWebSocket(/playback\/sessions\/.+\/ws/, () => { /* held open, never connected */ });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') {
      return json(route, {
        channel: 'local', remote: null, user: { id: 'u1', username: 'u1', display_name: 'יוני', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'תפקיד', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'ui.scheme': dark ? 'dark' : 'light', 'time.zone': 'Asia/Jerusalem', 'playback.diagnostics': 'hidden', 'playback.helper_line': 'hidden' }, can_edit: false });
    if (p === 'cameras') return json(route, { cameras: [{ id: 'c1', recorder_id: 'r', channel: 1, name: 'כניסה', name_source: 'nvr', alias: null, enabled: true, sort_order: 0, grid_col_span: 1, main_track: 101, sub_track: 102, status: 'online', last_seen_at: null, can_view_live: true }], recorder: null, can_sync: false });
    if (p.startsWith('cameras/c1/recordings')) {
      return json(route, {
        camera_id: 'c1', from: '2026-10-24T21:00:00Z', to: '2026-10-25T21:00:00Z', track_id: 101, coverage: 'partial', matches: 3, pages: 1, searched_at: '2026-10-25T08:00:00Z', timezone: 'Asia/Jerusalem',
        note: 'השעה שחוזרת במעבר לשעון חורף כפולה במקליט: הקלטות בשעה הזו עשויות להופיע במופע הלא נכון שלה, וניגון בתוכה עשוי להציג את המופע האחר.',
        segments: [
          { start_at: '2026-10-24T21:00:00Z', end_at: '2026-10-24T22:40:00Z', kind: 'continuous', track_id: 101, start_raw: '', end_raw: '' },
          { start_at: '2026-10-24T22:40:00Z', end_at: '2026-10-24T23:20:00Z', kind: 'continuous', track_id: 101, start_raw: '', end_raw: '' },
          { start_at: '2026-10-24T23:20:00Z', end_at: '2026-10-25T03:00:00Z', kind: 'continuous', track_id: 101, start_raw: '', end_raw: '' },
        ],
      });
    }
    if (p === 'playback/sessions' && req.method() === 'POST') {
      const body = req.postDataJSON() as { start_at: string };
      st.creates.push(body.start_at);
      return json(route, session(body.start_at), 201);
    }
    if (p === 'playback/sessions/s1/seek') {
      const body = req.postDataJSON() as { start_at: string };
      st.seeks.push(body.start_at);
      gen += 1;
      return json(route, session(body.start_at));
    }
    if (req.method() === 'DELETE' && p.startsWith('playback/')) return json(route, { ok: true });
    if (p.includes('events')) return json(route, { events: [] });
    if (p.startsWith('cases/bookmarks')) return json(route, { bookmarks: [] });
    if (p === 'health/summary') return json(route, { status: 'ok', items: [], checked_at: '2026-10-25T00:00:00Z', version: 'test' });
    if (p.startsWith('rules/alerts')) return json(route, { alerts: [], unacked: 0 });
    if (p.includes('/frame')) return route.fulfill({ status: 404, body: '' });
    return json(route, { code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return st;
}

async function shot(page: Page, name: string, project: string, dark: boolean) {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${name}-${project}-${dark ? 'dark' : 'light'}.png`) });
}

for (const dark of [false, true]) {
  const theme = dark ? 'dark' : 'light';

  test(`playback (${theme}): a start inside the repeated hour shows the clock-change line; the other occurrence is one click`, async ({ page }, info) => {
    await scheme(page, dark);
    const st = await mockPlayback(page, dark);
    await page.goto('about:blank');
    await page.goto(`/?design=a#/investigate/playback?camera=c1&t=${SECOND}`);
    const pb = page.locator('investigate-playback');
    await expect.poll(() => st.creates, { timeout: 20000 }).toEqual([SECOND]);
    await expect(pb.locator('sw-timeline')).toBeVisible({ timeout: 20000 });
    await shot(page, 'playback-start', info.project.name, dark); // the compare page: the same moment before and after the change
    const note = pb.locator('[data-clock-change-note]');
    await expect(note).toContainText('שעון חורף', { timeout: 20000 });
    const pick = pb.locator('[data-repeated-hour]');
    await expect(pick).toHaveAttribute('data-fold-now', '1');
    await expect(pick.locator('sw-chip[data-fold="1"]')).toContainText('GMT+2');
    // the first occurrence: a seek to 22:30Z (the line stays - it is still the repeated hour - and nothing else happens by itself)
    await pick.locator('sw-chip[data-fold="0"]').click();
    await expect.poll(() => st.seeks, { timeout: 10000 }).toEqual([FIRST]);
    await expect(pick).toHaveAttribute('data-fold-now', '0');
    await expect(note).toBeVisible();
    expect(st.creates).toEqual([SECOND]);
  });

  test(`history map (${theme}): opened at the first 01:30 it shows that instant; +1 h is the second 01:30`, async ({ page }, info) => {
    await scheme(page, dark);
    const st = await installReplayMock(page);
    await page.route('**/api/v1/settings', (route) => json(route, {
      settings: { 'ui.design': 'a', 'ui.scheme': dark ? 'dark' : 'light', 'time.zone': 'Asia/Jerusalem', 'plan.quality': '1', 'map.default_view': '2d', 'plan.levels': 'all' },
      can_edit: false, nvr_channels: [], warnings: [],
    }));
    await page.goto(`/?design=a#/investigate/floors/${FLOOR}/history?t=${encodeURIComponent(FIRST)}`);
    const hm = page.locator('investigate-history-map');
    await expect(hm.locator('.tlbar')).toBeVisible({ timeout: 20000 });
    await shot(page, 'history-open', info.project.name, dark); // the compare page: the same moment before and after the change
    await expect.poll(() => st.mapAts[0], { timeout: 20000 }).toBe(FIRST);
    const pick = hm.locator('[data-repeated-hour]');
    await expect(pick).toHaveAttribute('data-fold-now', '0', { timeout: 20000 });
    await expect(pick.locator('sw-chip[data-fold="0"]')).toContainText('GMT+3');
    await hm.locator('sw-chip', { hasText: '+1 שעה' }).click();
    await expect(pick).toHaveAttribute('data-fold-now', '1');
    await expect(hm.locator('.tlbar .time')).toContainText('01:30');
    await shot(page, 'history-second', info.project.name, dark);
    // and back by the choice itself
    await pick.locator('sw-chip[data-fold="0"]').click();
    await expect(pick).toHaveAttribute('data-fold-now', '0');
  });
}
