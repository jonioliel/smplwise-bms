import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installMulti } from './multi-nvr-mock';

// RECORDER-PUSH-HELP-2600 (owner 09.12): "איך מגדירים?" next to a push-only recorder's "לא מתקבלים אירועים מהמקליט" (the recorder
// health card, Settings › Diagnostics › Health) and in its settings ("יעד דחיפת התראות" and the "אירועים" field of the connection
// form), for a system administrator (the values on a press, one audited read) and for a delegated `system.configure` holder who is
// not one (the steps, no path, "פנה למנהל המערכת", no read at all). Against a MOCKED backend (page.route on api/v1; `npm run build`
// first, the preview serves dist/). Every value is fake (192.0.2.0/24 is a documentation range). PUSH_HELP_SHOTS=<dir> writes
// screenshots there.
const SHOTS = process.env.PUSH_HELP_SHOTS || '';
const TOKEN = 'f'.repeat(32);
const ADMIN_PERMS = ['video.live', 'video.playback', 'map.read', 'events.read', 'devices.read', 'system.configure'];
const ADMIN_BINDING = { id: 'b-admin', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' };
const DELEGATED_BINDING = { id: 'b-del', role_id: 'installer', role_name: 'מתקין', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' };

const me = (admin: boolean) => ({
  channel: 'local', remote: null, user: { id: admin ? 'u-admin' : 'u-installer', username: admin ? 'u-admin' : 'u-installer', display_name: admin ? 'מנהל' : 'מתקין', source: 'ingress' },
  active: true, bindings: [admin ? ADMIN_BINDING : DELEGATED_BINDING], permissions_installation: ADMIN_PERMS, permissions_any: ADMIN_PERMS, has_access: true,
  permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
});

const PUSH_SETUP = {
  recorder_id: 'nvr-1', event_mode: 'poll', push_only: true, host: '192.0.2.40', host_source: 'supervisor', host_fits: true, host_max: 15,
  port: 18091, port_source: 'default', port_fits: true, path: `/${TOKEN}/SendAlarmStatus`, path_length: 49, path_fits: true, path_max: 60,
  auth: 'token', heartbeat_s: 30, listen_port: 18091, port_mapping: 'not_mapped', mapped_port: null, listening: false,
  received: { messages: 0, invalid: 0, unknown: 0, unknown_paths: 0, timeouts: 0, last_message_age_s: null },
  writes_enabled: false, auto_configure: { ready: false, reason: 'writes_off', reasons: ['writes_off'] },
};

/** GET /recorders/{id}/push-setup the server's way (SEC-2590-FIXES finding 6): the values for a system administrator, 403 otherwise. */
async function pushSetupRoute(page: Page, admin: boolean, reads: { n: number }) {
  await page.route('**/api/v1/recorders/nvr-1/push-setup', (route) => {
    reads.n += 1;
    if (!admin) return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 'not_system_admin', user_message: 'רק מנהל מערכת יכול לצפות ביעד דחיפת ההתראות של המקליט.', retryable: false, correlation_id: '', details: {} }) });
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'private, no-store' }, body: JSON.stringify(PUSH_SETUP) });
  });
}

const SILENT = { id: 'nvr-1', name: 'מקליט Provision', vendor: 'provision_isr', status: 'error', checked_at: '2026-12-09T08:00:00Z', detail_supported: true,
  api: { state: 'ok', latency_ms: 120 }, disks: { state: 'ok', items: [{ ref: '1', state: 'ok', text: 'תקין', total_mb: 953869, free_mb: 847872 }], free_pct: 88.9, full: false, fill_days: null, alarms: [] },
  recording: { state: 'unknown' }, channels: { state: 'ok', total: 8, connected: 8, disconnected: [] }, clock: { state: 'ok', drift_s: 0 }, certificate: null,
  events: { state: 'error', mode: 'push', error: 'push_silent', text: 'לא מתקבלים אירועים מהמקליט; בדקו את הגדרת שרת ההתראות במקליט ואת מיפוי הפורט', last_message_age_s: null, limited: 0 },
  vendor_details: { provision_api: { events: 'push' } } };

/** Settings › Diagnostics › Health with one silent push-only Provision recorder. */
async function mockHealth(page: Page, admin: boolean) {
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json(me(admin));
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'time.zone': 'Asia/Jerusalem' }, can_edit: true, nvr_channels: 16, warnings: [] });
    if (p === 'health/summary') return json({ status: 'error', items: [{ id: 'nvr_push', status: 'error', label: 'לא מתקבלים אירועים מהמקליט; בדקו את הגדרת שרת ההתראות במקליט ואת מיפוי הפורט' }], checked_at: '2026-12-09T08:00:00Z', version: 'test' });
    if (p === 'health') return json({ status: 'ok', version: 'test', mode: 'full' });
    if (p.startsWith('health/report')) return json({ status: 'error', mode: 'full', version: 'test', uptime_s: 7200, checked_at: '2026-12-09T08:00:00Z', probe_ttl_s: 20, checks: [{ id: 'db', label: 'מסד נתונים', status: 'ok', detail: 'תקין', meta: {} }] });
    if (p === 'recorder-health') return json({ recorders: [SILENT], interval_s: 60, can_manage: true });
    if (p === 'recorder-health/settings') return json({ values: { interval_s: 60, latency_ms: 1500, recording_gap_min: 30, clock_drift_s: 60, disk_fill_days: 0, cert_days: 30, recover_s: 120, continuous_recorders: [], camera_recording: {} }, ranges: {}, cameras: [] });
    if (p.startsWith('rules/alerts')) return json({ alerts: [], unacked: 0 });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

const F = (key: string, label: string, kind: string, required = false, extra: Record<string, unknown> = {}) => ({ key, label, kind, required, secret: kind === 'password', options: [], advanced: false, ...extra });
const PROVISION = { id: 'provision_isr', label: 'Provision-ISR', status: 'available', default_ports: { http_port: 80, rtsp_port: 554 }, fields: [
  F('host', 'כתובת', 'host', true), F('http_port', 'פורט HTTP', 'port', true), F('rtsp_port', 'פורט RTSP', 'port', true), F('username', 'שם משתמש', 'text', true),
  F('password', 'סיסמה', 'password', true),
  F('event_mode', 'אירועים', 'select', false, { options: [['poll', 'דגימה כל 2 שניות'], ['push', 'דחיפה מהמכשיר']] }),
] };

/** Settings › connections with the one recorder a Provision-ISR unit (the multi-NVR mock, then the routes this test needs; later routes win). */
async function mockSettings(page: Page, admin: boolean, reads: { n: number }) {
  const st = await installMulti(page, { count: 1 });
  const r = st.recorders[0];
  r.vendor = 'provision_isr';
  r.vendor_label = 'Provision-ISR';
  r.connection.vendor = 'provision_isr';
  r.connection.host = 'provision.fake.test';
  await page.route('**/api/v1/nvr/vendors', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ vendors: [PROVISION, { id: 'none', label: 'ללא NVR', status: 'available', default_ports: {}, fields: [] }] }) }));
  await page.route('**/api/v1/recorders/nvr-1/writes', (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ recorder_id: 'nvr-1', vendor: 'provision_isr', supported: true, enabled: false, explicit: false, default: false, last_change: null, can_change: true }) }));
  await pushSetupRoute(page, admin, reads);
  await page.route('**/api/v1/me', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(me(admin)) }));
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}-${test.info().project.name}.png`), fullPage: false });
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
/** The dialog fits: its body does not scroll (no scrolling on a control screen). */
const fits = async (page: Page) => expect(await page.locator('recorder-push-help sw-dialog').evaluate((d) => {
  const body = d.shadowRoot!.querySelector('.body') as HTMLElement;
  return body.scrollHeight - body.clientHeight;
})).toBeLessThanOrEqual(1);

const HEALTH = 'sw-app system-diagnostics recorder-health-panel';
const HELP = 'recorder-push-help sw-dialog[open][data-push-help]';

for (const admin of [true, false]) {
  const who = admin ? 'system administrator' : 'delegated configure holder (not an administrator)';

  test(`alert + help: the silent push-only recorder's health card opens the steps - ${who}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const reads = { n: 0 };
    await mockHealth(page, admin);
    await pushSetupRoute(page, admin, reads);
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/diagnostics?tab=health');
    const card = page.locator(`${HEALTH} [data-rh-card="nvr-1"]`);
    await expect(card.locator('[data-rh-row="events"]')).toContainText('לא מתקבלים אירועים מהמקליט', { timeout: 20000 });
    const open = card.locator('[data-rh-push-help="nvr-1"]');
    await expect(open).toHaveText('איך מגדירים?');
    await open.scrollIntoViewIfNeeded();
    await shot(page, `health-alert-${admin ? 'admin' : 'nonadmin'}`);
    await open.click();
    const help = page.locator(`${HEALTH} ${HELP}`);
    await expect(help.locator('[data-push-help-step="1"]')).toBeVisible();
    await expect(help.locator('[data-push-help-step]')).toHaveCount(3);
    await expect(help.locator('[data-push-help-step="1"]')).toContainText('הגדרות ‹ תוספים ‹ Arx ‹ תצורה ‹ רשת');
    await expect(help.locator('[data-push-help-step="1"]')).toContainText('רק את Arx');
    await expect(help.locator('[data-push-help-step="2"]')).toContainText('דחיפה מהמכשיר');
    await expect(help.locator('[data-push-help-step="3"]')).toContainText('כל 30 שניות');
    await expect(help).not.toContainText('Home Assistant');
    expect(reads.n, 'nothing is read on open (every read is audited)').toBe(0);
    if (admin) {
      await expect(help.locator('[data-push-help-ask-admin]')).toHaveCount(0);
      await help.locator('[data-push-help-show]').click();
      await expect(help.locator('[data-push-help-value="host"]')).toContainText('192.0.2.40');
      await expect(help.locator('[data-push-help-value="port"]')).toContainText('18091');
      await expect(help.locator('[data-push-help-value="path"]')).toContainText('/••••••/SendAlarmStatus');
      await expect(help.locator('[data-push-help-value="path"]')).not.toContainText(TOKEN);
      await expect(help.locator('[data-push-help-status="port_not_mapped"]')).toContainText('18091');
      await expect(help.locator('[data-push-help-status="not_listening"]')).toBeVisible();
      await expect(help.locator('[data-push-help-status="mode_poll"]')).toBeVisible();
      await expect(help.locator('[data-push-help-status="nothing_received"]')).toBeVisible();
      expect(reads.n, 'one read, on the press').toBe(1);
    } else {
      await expect(help.locator('[data-push-help-show]')).toHaveCount(0);
      await expect(help.locator('[data-push-help-ask-admin]')).toContainText('פנה למנהל המערכת');
      await expect(help.locator('[data-push-help-values]')).toHaveCount(0);
      expect(reads.n, 'a non-administrator never asks for the secret').toBe(0);
    }
    await fits(page);
    await shot(page, `health-help-${admin ? 'admin' : 'nonadmin'}`);
    await help.locator('[data-dialog-close]').click();
    await expect(page.locator(`${HEALTH} recorder-push-help`)).toHaveCount(0);
    await noOverflow(page);
    expect(errors).toEqual([]);
  });

  test(`settings + help: the push target and the events field open the steps - ${who}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const reads = { n: 0 };
    await mockSettings(page, admin, reads);
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/setup');
    const CARD = 'sw-app system-setup nvr-recorders-card';
    const panel = page.locator(`${CARD} nvr-push-setup [data-push-setup]`);
    await expect(panel).toBeVisible({ timeout: 20000 });
    if (admin) {
      await panel.locator('[data-push-show]').click();
      await expect(panel.locator('[data-push-row="host"]')).toContainText('192.0.2.40');
      expect(reads.n).toBe(1);
    }
    await panel.locator('[data-push-help-open]').click();
    const help = page.locator(HELP); // one dialog is open at a time
    await expect(help.locator('[data-push-help-step="1"]')).toBeVisible();
    await expect(help.locator('[data-push-help-step]')).toHaveCount(3);
    if (admin) {
      // the values the panel already read are handed over: no second audited read
      await expect(help.locator('[data-push-help-value="path"]')).toContainText('/••••••/SendAlarmStatus');
      await expect(help.locator('[data-push-help-status="port_not_mapped"]')).toBeVisible();
      expect(reads.n, 'no second read').toBe(1);
    } else {
      await expect(help.locator('[data-push-help-ask-admin]')).toContainText('פנה למנהל המערכת');
      await expect(help.locator('[data-push-help-show]')).toHaveCount(0);
      expect(reads.n).toBe(0);
    }
    await fits(page);
    await shot(page, `settings-target-help-${admin ? 'admin' : 'nonadmin'}`);
    await help.locator('[data-dialog-close]').click();
    await expect(page.locator(`${CARD} nvr-push-setup recorder-push-help`)).toHaveCount(0);

    // the "אירועים" field of the connection form (edit)
    await page.locator(`${CARD} nvr-connection-form [data-conn-edit]`).click();
    const field = page.locator(`${CARD} nvr-connection-form [data-conn-push-help]`);
    await expect(field).toHaveText('איך מגדירים?');
    await field.scrollIntoViewIfNeeded();
    await shot(page, `settings-events-field-${admin ? 'admin' : 'nonadmin'}`);
    await field.click();
    const help2 = page.locator(HELP);
    await expect(help2.locator('[data-push-help-step="1"]')).toBeVisible();
    await expect(help2.locator('[data-push-help-step="2"]')).toContainText('„אירועים” ‹ „דחיפה מהמכשיר”');
    if (admin) await expect(help2.locator('[data-push-help-show]')).toBeVisible();
    else await expect(help2.locator('[data-push-help-ask-admin]')).toBeVisible();
    await fits(page);
    await noOverflow(page);
    expect(errors).toEqual([]);
  });
}

// REVIEW-2600C M2: an add-on update under an open tab (the old hashed chunk of the help is gone) or a brief offline moment. Before, the
// press did nothing and left an "Uncaught (in promise)"; now the card says the help did not load, with "רענן את הדף".
test.describe('the help chunk is gone', () => {
  test.use({ serviceWorkers: 'block' }); // the app's service worker would answer the chunk from its cache, past page.route
  test('a help chunk that cannot load: the card shows "רענן את הדף", no uncaught error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const reads = { n: 0 };
    await mockHealth(page, true);
    await pushSetupRoute(page, true, reads);
    // the help's chunk (an 8-character hash), not the loader's own recorder-push-help-lazy-<hash>.js
    await page.route(/\/assets\/recorder-push-help-[\w-]{8}\.js$/, (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'gone' }));
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/diagnostics?tab=health');
    const card = page.locator(`${HEALTH} [data-rh-card="nvr-1"]`);
    await expect(card.locator('[data-rh-row="events"]')).toContainText('לא מתקבלים אירועים מהמקליט', { timeout: 20000 });
    await card.locator('[data-rh-push-help="nvr-1"]').click();
    const failed = card.locator('[data-push-help-failed]');
    await expect(failed).toBeVisible();
    await expect(failed).toHaveAttribute('heading', 'ההסבר לא נטען');
    await expect(failed.locator('sw-button')).toHaveText('רענן את הדף');
    await expect(page.locator(`${HEALTH} recorder-push-help`)).toHaveCount(0);
    // a second press tries again and fails the same visible way (the old chunk stays gone)
    await card.locator('[data-rh-push-help="nvr-1"]').click();
    await expect(failed).toBeVisible();
    await shot(page, 'health-help-chunk-failed');
    expect(reads.n).toBe(0);
    expect(errors).toEqual([]);
  });
});
