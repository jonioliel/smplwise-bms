import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// CAMGEAR-2631 (owner, NMC, 2.63.0): on the single-camera screen of a recorder camera "the gear does not open the settings and the
// quality cannot be changed"; the day timeline stayed on "קורא את היום של המצלמה…". A Provision-ISR recorder answers the day's
// recording search with the device's own clock as its zone (`device:<POSIX TZ>`, services/recorders/provision_playback.py
// `_zone_label`), not an IANA name. The screen took it as the installation's zone: Intl threw "Invalid time zone" in loadDay and then
// in every render of the timeline, so the whole screen stopped rendering after the first answer - the gear, "עוד" (quality) and the
// timeline all stood still. The gate's cameras were offline / without a recorder, or answered an IANA zone.
//
// Mocked API (page.route): 16 cameras on one recorder, the NMC shape (online, `encoding` only, no `stream`, no sub track); the
// recorder's reads answer as a Provision-ISR does (OSD / schedules / zones / capabilities / smart rules: 409 vendor_unsupported).
// On every project (desktop 1440 = laptop form, tablet, phone = a modal sheet) for an administrator and for a viewer with camera
// rights only, plus the large-screen form (1920, the owner's): the day is read, the gear opens the drawer, a dialog inside the drawer
// closes without closing the drawer (the intent of a9ce6df8a), the drawer closes on its own close key, and "עוד" changes the quality.
//   npx playwright test tests/evidence-camgear-2631.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const DEVICE_ZONE = 'device:IST-2IDT,M3.5.5/2,M10.5.0/2';
const VIEWER = ['video.live', 'events.read', 'playback.view'];
const ADMIN = [...VIEWER, 'sources.configure', 'system.configure', 'events.ack'];
const unsupported = (cid: string) => ({ code: 'vendor_unsupported', user_message: 'הפעולה אינה נתמכת עבור סוג ה־NVR הזה.', retryable: false, correlation_id: cid, details: { op: 'isapi', vendor: 'provision_isr' } });

interface Seen {
  day: string[];
}

async function mock(page: Page, perms: string[]): Promise<Seen> {
  const seen: Seen = { day: [] };
  await page.addInitScript(() => {
    if (sessionStorage.getItem('sw.test.keep')) return;
    for (const k of ['sw.wall.count', 'sw.wall.area', 'sw.wall.recorder', 'sw.wall.mode', 'sw.wall.view', 'sw.wall.tree', 'sw.wall.tree_folded']) localStorage.removeItem(k);
    sessionStorage.removeItem('sw.wall.origin');
    sessionStorage.setItem('sw.test.keep', '1');
  });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') {
      const enc = (resolution: string) => ({ codec: 'H.264', codec_raw: 'h264', profile: null, profile_setting: 'baseline', b_frames: null, svc: null, smart_codec: false, resolution, fps: 25, gov_length: 50, source: 'provision_isr', webrtc: 'unknown', reason: 'b_frames_unknown' });
      const cameras = Array.from({ length: 16 }, (_, i) => ({
        id: `p${i + 1}`, recorder_id: 'nvr-3', recorder_name: 'מקליט מלונית', channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'DH-340IPBN-28', alias: null, enabled: true, sort_order: i + 1, grid_col_span: 1,
        main_track: 1, sub_track: null, status: 'online', last_seen_at: '2026-12-12T10:58:59Z', stream: null,
        encoding: { main: enc('2560x1440'), sub: enc('704x576'), checked_at: '2026-12-12T10:58:59Z', error: null },
        wall_hidden: false, can_view_live: true, recorder_enabled: true, video_source: 'nvr', standalone: false,
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'nvr-3', name: 'מקליט מלונית' }], can_sync: perms.includes('sources.configure'), media: {} });
    }
    const day = /^cameras\/([^/]+)\/(events|recordings)$/.exec(p);
    if (day) {
      const date = url.searchParams.get('date') ?? '2026-12-12';
      seen.day.push(`${day[2]}:${date}`);
      // the installation's day in Asia/Jerusalem (UTC+2 in December): local 00:00 = the previous day 22:00Z
      const at = (min: number) => new Date(Date.parse(`${date}T00:00:00Z`) - 2 * 3_600_000 + min * 60_000).toISOString();
      if (day[2] === 'recordings') {
        // the Provision-ISR recording search: the zone is the DEVICE's clock, not an IANA name
        return json({ segments: [{ start_at: at(0), end_at: at(120), kind: 'continuous', track_id: 1 }], coverage: 'complete', matches: 1, pages: 1, searched_at: at(121), timezone: DEVICE_ZONE, note: '', camera_id: day[1], from: at(0), to: at(1440), track_id: 1 });
      }
      const events = [0, 1, 2].map((i) => ({
        id: `ev${i}`, source: 'recording', raw_type: 'MOTION', type: 'motion', camera_id: day[1], channel: 1, occurred_at: at(30 + i * 20), ended_at: at(31 + i * 20), received_at: at(33 + i * 20),
        state: 'inactive', count: 1, severity: 'info', confidence: 'inferred', acked_at: null, acked_by: null, acked_by_username: null, details: {},
      }));
      return json({ camera_id: day[1], date, timezone: 'Asia/Jerusalem', events });
    }
    if (/^cameras\/[^/]+\/(osd|schedules|zones|capabilities|smart)$/.test(p)) return json(unsupported('x'), 409);
    if (/^cameras\/[^/]+\/record$/.test(p)) return json({ camera_id: p.split('/')[1], active: null, can_write: perms.includes('sources.configure'), max_minutes: 120, track_id: 1 });
    if (/^cameras\/[^/]+\/reboot$/.test(p)) return json({ camera_id: p.split('/')[1], supported: false, permitted: true, writes_enabled: false, can_reboot: false, reason: 'not_supported', cooldown_s: 0, recorder_id: 'nvr-3' });
    if (/^cameras\/[^/]+\/source$/.test(p)) {
      if (!perms.includes('sources.configure')) return json({ code: 'forbidden', user_message: 'אין הרשאה', retryable: false, correlation_id: 'x', details: {} }, 403);
      return json({ camera_id: p.split('/')[1], mode: 'nvr', origin: null, standalone: false, main: null, sub: null, area_id: null, revision: 0, updated_at: null, probe: {}, health: null, capabilities: { live: true, snapshot: true, recording: true, playback: true, events: true, reboot: true } });
    }
    if (/^cameras\/[^/]+\/room$/.test(p)) {
      if (!perms.includes('sources.configure')) return json({ code: 'forbidden', user_message: 'אין הרשאה', retryable: false, correlation_id: 'x', details: {} }, 403);
      return json({ camera_id: p.split('/')[1], room: null, source: null, automatic: null, manual: false, choices: [{ id: 'lobby', name: 'לובי', floor_name: 'קרקע' }] });
    }
    if (p === 'events') return json({ events: [], types: [], ingest: {}, next_cursor: null });
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-12T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return seen;
}

const cam = (page: Page) => page.locator('sw-app live-camera');
const drawer = (page: Page) => cam(page).locator('sw-drawer[data-camera-drawer]');
const gear = (page: Page) => cam(page).locator('[data-camera-settings]');
const profile = (page: Page) => cam(page).locator('sw-live-player').evaluate((el) => (el as unknown as { profile: string }).profile);

/** every uncaught error of the page (an exception in a render stops the whole screen) */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function openCamera(page: Page) {
  await page.goto('/?design=a#/live/cameras/p1');
  await expect(cam(page).locator('[data-camera-picture]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

async function openMore(page: Page) {
  const menu = cam(page).locator('[data-camera-menu] .menu');
  if (!(await menu.isVisible().catch(() => false))) await cam(page).locator('[data-camera-more]').click();
  await expect(menu).toBeVisible();
  return menu;
}

/** the whole flow the owner could not do: the day, the drawer (with a dialog inside it), its close key, and the quality */
async function ownerFlow(page: Page, admin: boolean) {
  const errors = watchErrors(page);
  const seen = await mock(page, admin ? ADMIN : VIEWER);
  await openCamera(page);
  // the day is read and drawn although the recorder names its own clock as the zone
  await expect.poll(() => seen.day.some((d) => d.startsWith('recordings:'))).toBe(true);
  await expect(cam(page).locator('[data-camera-timeline]')).toHaveAttribute('data-ready', 'yes');
  await expect(cam(page).locator('[data-camera-timeline] sw-timeline')).toBeVisible();
  await expect(cam(page).locator('[data-camera-timeline]')).not.toContainText('קורא את היום של המצלמה');

  // the gear opens the settings drawer of this recorder camera
  await gear(page).click();
  await expect(drawer(page).locator('[data-camera-settings-body]')).toBeVisible();
  await expect(gear(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(drawer(page).locator('[data-camera-facts]')).toContainText('מקליט מלונית');
  await settle(page);

  if (admin) {
    // a dialog inside the drawer (rename) closes on its own close key; the drawer stays open (a9ce6df8a)
    await drawer(page).locator('[data-camera-rename]').click();
    const rename = cam(page).locator('sw-dialog[data-rename-dialog]');
    await expect(rename.locator('[data-rename-input]')).toBeVisible();
    await rename.locator('[data-dialog-close]').click();
    await expect(rename).toHaveCount(0);
    await expect(drawer(page).locator('[data-camera-settings-body]')).toBeVisible();
    await expect(gear(page)).toHaveAttribute('aria-expanded', 'true');
  }

  // the drawer closes on its own close key
  await drawer(page).locator('[data-drawer-close]').click();
  await expect(drawer(page).locator('[data-camera-settings-body]')).toHaveCount(0);
  await expect(gear(page)).toHaveAttribute('aria-expanded', 'false');

  // "עוד": the quality changes the player's profile, both ways
  expect(await profile(page)).toBe('main');
  let menu = await openMore(page);
  await menu.locator('[data-quality-key="sub"]').click();
  await expect.poll(() => profile(page)).toBe('sub');
  menu = await openMore(page);
  await menu.locator('[data-quality-key="main"]').click();
  await expect.poll(() => profile(page)).toBe('main');

  expect(errors, 'no uncaught error on the camera screen').toEqual([]);
}

test.describe('CAMGEAR-2631: a recorder camera whose recorder names its own clock as the zone', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('administrator: the day, the settings drawer (a dialog inside, its close key) and the quality', async ({ page }) => {
    await ownerFlow(page, true);
  });

  test('a viewer with camera rights only: the day, the settings drawer and the quality', async ({ page }) => {
    await ownerFlow(page, false);
  });

  test('the large-screen form (1920, the owner\'s): the drawer takes the side panel\'s place and gives it back', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'sets its own size');
    await page.setViewportSize({ width: 1920, height: 1080 });
    const errors = watchErrors(page);
    await mock(page, ADMIN);
    await openCamera(page);
    await expect(cam(page).locator('sw-page')).toHaveAttribute('data-camera-form', 'wide');
    await expect(cam(page).locator('[data-camera-timeline]')).toHaveAttribute('data-ready', 'yes');
    await expect(cam(page).locator('[data-camera-side]')).toBeVisible();
    await gear(page).click();
    await expect(drawer(page).locator('[data-camera-settings-body]')).toBeVisible();
    await expect(cam(page).locator('[data-camera-side]')).toHaveCount(0);
    await drawer(page).locator('[data-drawer-close]').click();
    await expect(drawer(page).locator('[data-camera-settings-body]')).toHaveCount(0);
    await expect(cam(page).locator('[data-camera-side]')).toBeVisible();
    expect(errors, 'no uncaught error on the camera screen').toEqual([]);
  });
});
