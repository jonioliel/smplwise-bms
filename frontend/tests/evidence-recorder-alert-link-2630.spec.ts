import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// RECORDER-ALERT-LINK-2630 (owner): the alert "no events from the recorder" gets "איך מגדירים?" that opens the push-setup steps
// (recorder-push-help) of ITS recorder:
// - the bell: the notification centre's `system.health` row `nvr_push` (the server names the recorder in `push_help`) opens the steps
//   in place, over the centre - for the system administrator (the values on a press, one audited read of THAT recorder) and for a
//   reader who is not one (the steps, no read, "פנה למנהל המערכת"); Escape closes the steps and leaves the centre open; the warning
//   stays a normal notice; another health row has no such button;
// - the health summary: the item's link `#/system/diagnostics?tab=health&push_help=<id>` opens the steps of that recorder on arrival
//   (the overview's attention item and the notification's own link use it), the parameter leaves the address, and the alarm-channel
//   card's "איך מגדירים?" opens the steps of the recorder the server names; no top banner for the warning.
// Against a MOCKED backend (page.route on api/v1; `npm run build` first, the preview serves dist/). Every value is fake (192.0.2.0/24
// is a documentation range). ALERT_LINK_SHOTS=<dir> writes screenshots there.
const SHOTS = process.env.ALERT_LINK_SHOTS || '';
const TOKEN = 'f'.repeat(32);
const PERMS = ['video.live', 'video.playback', 'map.read', 'events.read', 'devices.read', 'system.configure'];
const ADMIN_BINDING = { id: 'b-admin', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' };
const DELEGATED_BINDING = { id: 'b-del', role_id: 'installer', role_name: 'מתקין', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' };
const me = (admin: boolean) => ({
  channel: 'local', remote: null, user: { id: admin ? 'u-admin' : 'u-installer', username: admin ? 'u-admin' : 'u-installer', display_name: admin ? 'מנהל' : 'מתקין', source: 'ingress' },
  active: true, bindings: [admin ? ADMIN_BINDING : DELEGATED_BINDING], permissions_installation: PERMS, permissions_any: PERMS, has_access: true,
  permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
});

const NOW = '2026-12-11T08:00:00Z';
const NO_EVENTS = 'לא מתקבלים אירועים מהמקליט';
const row = (id: string, subject: string, body: string, extra: Record<string, unknown> = {}) => ({
  id, source: 'system.health', category: 'system', severity: 'info', title: 'תקלת מערכת', body, place_name: null,
  subject: { kind: 'system', id: subject, area_id: null }, link: '#/system/diagnostics', count: 1, first_at: NOW, last_at: NOW, state: 'open',
  acked_at: null, acked_by_display: null, resolved_at: null, me: { read_at: null, snoozed_until: null }, can_ack: true, has_snapshot: false, door: null,
  timeline: [{ at: NOW, kind: 'created' }], my_deliveries: [], ...extra,
});
const ROWS = [
  row('ntf-push', 'nvr_push', NO_EVENTS, { link: '#/system/diagnostics?tab=health&push_help=nvr-2', push_help: { recorder_id: 'nvr-2', name: 'מקליט חניון' } }),
  row('ntf-video', 'video_service', 'שירות הווידאו לא זמין'),
];

const PUSH_SETUP = (rid: string) => ({
  recorder_id: rid, event_mode: 'push', push_only: true, host: '192.0.2.40', host_source: 'supervisor', host_fits: true, host_max: 15,
  port: 18091, port_source: 'mapping', port_fits: true, path: `/${TOKEN}/SendAlarmStatus`, path_length: 49, path_fits: true, path_max: 60,
  auth: 'token', heartbeat_s: 30, listen_port: 18091, port_mapping: 'mapped', mapped_port: 18091, listening: true,
  received: { messages: 0, invalid: 0, unknown: 0, unknown_paths: 0, timeouts: 0, last_message_age_s: null },
  writes_enabled: false, auto_configure: { ready: false, reason: 'writes_off', reasons: ['writes_off'] },
});

const SUMMARY = { status: 'warn', level: 'warning', mode: 'full', checked_at: NOW, version: 'test', banner_warnings: false,
  items: [{ id: 'nvr_push', status: 'warn', level: 'warning', label: `${NO_EVENTS}; בדקו את הגדרת שרת ההתראות במקליט ואת מיפוי הפורט`, recorder_id: 'nvr-1', recorder_name: 'מקליט Provision' }] };
const REPORT = { status: 'warn', level: 'warning', mode: 'full', version: 'test', uptime_s: 7200, checked_at: NOW, probe_ttl_s: 20, checks: [
  { id: 'db', label: 'מסד נתונים', status: 'ok', level: 'ok', detail: 'תקין', meta: {} },
  { id: 'events_ingest', label: 'NVR (alertStream)', status: 'warn', level: 'warning', detail: 'לא בשימוש – אירועים בדחיפה · לא מתקבלים אירועים מהמקליט; ראו איך מגדירים את הדחיפה',
    meta: { events: 'push', push_help: true, recorder_id: 'nvr-1', recorder_name: 'מקליט Provision', connected: false } },
] };

/** The whole mocked backend: who is signed in, the health answers, the inbox, and GET /recorders/{id}/push-setup (counted per recorder). */
async function mockAll(page: Page, admin: boolean, reads: Record<string, number>) {
  await page.route('**/api/v1/**', async (route: Route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const setup = /^recorders\/([^/]+)\/push-setup$/.exec(p);
    if (setup) {
      reads[setup[1]] = (reads[setup[1]] ?? 0) + 1;
      if (!admin) return json({ code: 'not_system_admin', user_message: 'רק מנהל מערכת יכול לצפות ביעד דחיפת ההתראות של המקליט.', retryable: false, correlation_id: '', details: {} }, 403);
      return json(PUSH_SETUP(setup[1]));
    }
    if (p === 'me') return json(me(admin));
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'time.zone': 'Asia/Jerusalem', 'ui.design': 'a' }, can_edit: true, nvr_channels: 16, warnings: [] });
    if (p === 'health/summary') return json(SUMMARY);
    if (p === 'health') return json({ status: 'ok', version: 'test', mode: 'full' });
    if (p.startsWith('health/report')) return json(REPORT);
    if (p === 'recorder-health') return json({ recorders: [], interval_s: 60, can_manage: true });
    if (p === 'notifications') return json({ notifications: ROWS, next_before: null });
    if (p === 'notifications/summary') return json({ unread: ROWS.length, open_critical: 0, by_category: { system: ROWS.length } });
    const one = /^notifications\/([^/]+)\/read$/.exec(p);
    if (one) return json({ ...(ROWS.find((r) => r.id === one[1]) ?? ROWS[0]), me: { read_at: NOW, snoozed_until: null } });
    if (p.startsWith('rules/alerts')) return json({ alerts: [], unacked: 0 });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}-${test.info().project.name}.png`), fullPage: false });
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

const CENTER = 'sw-app notify-center';
const HELP = 'recorder-push-help sw-dialog[open][data-push-help]';

async function openCenter(page: Page) {
  // the phone opens the user menu from the bottom bar's "me" (evidence-notifications.spec.ts does the same)
  await page.locator(test.info().project.name === 'mobile' ? 'sw-app [data-nav-me]' : 'sw-app [data-profile-menu]').click();
  await page.locator('sw-app sw-user-menu [data-menu-alerts]').click();
  await expect(page.locator(CENTER)).toHaveAttribute('open', '');
  await expect(page.locator(`${CENTER} [data-center-state="ready"]`)).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(350);
}

for (const admin of [true, false]) {
  const who = admin ? 'system administrator' : 'delegated configure holder (not an administrator)';

  test(`the bell: "איך מגדירים?" on the no-events row opens the steps of its recorder in place - ${who}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const reads: Record<string, number> = {};
    await mockAll(page, admin, reads);
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/diagnostics?tab=health');
    await expect(page.locator('sw-app system-diagnostics [data-health-card="events_ingest"]')).toBeVisible({ timeout: 20000 });
    await openCenter(page);
    // another health row: no button
    await page.locator(`${CENTER} notify-row [data-notify-row="ntf-video"] [data-row-open]`).click();
    await expect(page.locator(`${CENTER} notify-detail [data-notify-detail]`)).toHaveAttribute('data-notify-detail', 'ntf-video');
    await expect(page.locator(`${CENTER} notify-detail [data-detail-act="push_help"]`)).toHaveCount(0);
    await page.locator(`${CENTER} [data-detail-back]`).click();
    // the no-events row: a normal notice (info), with the button
    await page.locator(`${CENTER} notify-row [data-notify-row="ntf-push"] [data-row-open]`).click();
    const detail = page.locator(`${CENTER} notify-detail`);
    await expect(detail.locator('[data-notify-detail]')).toHaveAttribute('data-notify-detail', 'ntf-push');
    await expect(detail.locator('[data-detail-severity]')).toHaveAttribute('data-detail-severity', 'info');
    const key = detail.locator('[data-detail-act="push_help"]');
    await expect(key).toHaveText('איך מגדירים?');
    await expect(key).toHaveAttribute('aria-haspopup', 'dialog');
    await shot(page, `bell-detail-${admin ? 'admin' : 'nonadmin'}`);
    await key.click();
    const host = page.locator(`${CENTER} recorder-push-help[data-center-push-help="nvr-2"]`);
    await expect(host).toHaveAttribute('recorder-id', 'nvr-2');
    const help = page.locator(`${CENTER} ${HELP}`);
    await expect(help).toHaveAttribute('subheading', 'מקליט חניון');
    await expect(help.locator('[data-push-help-step]')).toHaveCount(3);
    expect(Object.values(reads).reduce((a, b) => a + b, 0), 'nothing is read on open (every read is audited)').toBe(0);
    if (admin) {
      await help.locator('[data-push-help-show]').click();
      await expect(help.locator('[data-push-help-value="host"]')).toContainText('192.0.2.40');
      await expect(help.locator('[data-push-help-value="path"]')).not.toContainText(TOKEN);
      expect(reads, 'one read, of THAT recorder').toEqual({ 'nvr-2': 1 });
    } else {
      await expect(help.locator('[data-push-help-show]')).toHaveCount(0);
      await expect(help.locator('[data-push-help-ask-admin]')).toContainText('פנה למנהל המערכת');
      expect(reads).toEqual({});
    }
    await shot(page, `bell-help-${admin ? 'admin' : 'nonadmin'}`);
    // Escape closes the steps only: the centre and the row's detail stay
    await page.keyboard.press('Escape');
    await expect(page.locator(`${CENTER} recorder-push-help`)).toHaveCount(0);
    await expect(page.locator(CENTER)).toHaveAttribute('open', '');
    await expect(detail.locator('[data-notify-detail]')).toHaveAttribute('data-notify-detail', 'ntf-push');
    await noOverflow(page);
    expect(errors).toEqual([]);
  });
}

test('the health summary link opens the steps of its recorder on arrival, once; the card names its recorder; no banner', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const reads: Record<string, number> = {};
  await mockAll(page, true, reads);
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/diagnostics?tab=health&push_help=nvr-1');
  const diag = page.locator('sw-app system-diagnostics');
  const host = diag.locator('recorder-push-help[data-health-push-help-for="nvr-1"]');
  await expect(host).toHaveAttribute('recorder-id', 'nvr-1', { timeout: 20000 });
  const help = diag.locator(HELP);
  await expect(help.locator('[data-push-help-step]')).toHaveCount(3);
  await expect(help).toHaveAttribute('subheading', 'מקליט Provision'); // the card's recorder name (the link names only the id)
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/system/diagnostics?tab=health');
  expect(reads).toEqual({});
  await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0); // a warning raises no top banner
  await shot(page, 'health-link-help');
  await help.locator('[data-dialog-close]').click();
  await expect(diag.locator('recorder-push-help')).toHaveCount(0);
  // the card's own key opens the steps of the recorder the server names
  const card = diag.locator('[data-health-card="events_ingest"]');
  await card.locator('[data-health-push-help]').click();
  await expect(diag.locator('recorder-push-help[data-health-push-help-for="nvr-1"]')).toHaveAttribute('recorder-id', 'nvr-1');
  await expect(diag.locator(HELP)).toHaveAttribute('subheading', 'מקליט Provision');
  await diag.locator(`${HELP} [data-dialog-close]`).click();
  // a reload of the cleaned address does not open the steps again
  await page.reload();
  await expect(diag.locator('[data-health-card="events_ingest"]')).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(500);
  await expect(diag.locator('recorder-push-help')).toHaveCount(0);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('a hand-edited push_help value that is not a recorder id opens nothing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mockAll(page, true, {});
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/diagnostics?tab=health&push_help=..%2F..%2Fsettings');
  await expect(page.locator('sw-app system-diagnostics [data-health-card="events_ingest"]')).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(500);
  await expect(page.locator('sw-app system-diagnostics recorder-push-help')).toHaveCount(0);
  expect(errors).toEqual([]);
});
