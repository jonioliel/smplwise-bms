import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installMulti } from './multi-nvr-mock';

// NVR-PUSH-AUTOCONF-2620 (owner 10.12): "הגדר את המקליט אוטומטית" in "יעד דחיפת התראות" (Settings › connection to the NVR) and in the "איך
// מגדירים?" dialog: disabled with the reason while the recorder's writes switch is off (and the way to the switch), enabled once it is
// turned on beside it, an inline confirmation, then "המקליט הוגדר. ממתין להודעה ראשונה…" and the messages after "בדוק שוב"; a read-back that
// differs and a server refusal are said in plain words. Against a MOCKED backend (page.route on api/v1; `npm run build` first, the preview
// serves dist/). Every value is fake (192.0.2.0/24 is a documentation range). PUSH_APPLY_SHOTS=<dir> writes screenshots there.
const SHOTS = process.env.PUSH_APPLY_SHOTS || '';
const TOKEN = 'f'.repeat(32);
const ADMIN_PERMS = ['video.live', 'video.playback', 'map.read', 'events.read', 'devices.read', 'system.configure', 'nvr.configure'];
const ADMIN_BINDING = { id: 'b-admin', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' };
const ME = {
  channel: 'local', remote: null, user: { id: 'u-admin', username: 'u-admin', display_name: 'מנהל', source: 'ingress' },
  active: true, bindings: [ADMIN_BINDING], permissions_installation: ADMIN_PERMS, permissions_any: ADMIN_PERMS, has_access: true,
  permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};
const RECEIVED = (messages: number) => ({ messages, invalid: 0, unknown: 0, unknown_paths: 0, timeouts: 0, last_message_age_s: messages ? 4 : null });

interface World { writes: boolean; reads: number; applies: number; received: number; answer: 'ok' | 'mismatch' | 'refused' }

const setup = (w: World) => ({
  recorder_id: 'nvr-1', event_mode: 'push', push_only: true, host: '192.0.2.40', host_source: 'supervisor', host_fits: true, host_max: 15,
  port: 28091, port_source: 'mapping', port_fits: true, path: `/${TOKEN}/SendAlarmStatus`, path_length: 49, path_fits: true, path_max: 60,
  auth: 'token', heartbeat_s: 30, listen_port: 18091, port_mapping: 'mapped', mapped_port: 28091, listening: true, received: RECEIVED(w.received),
  writes_enabled: w.writes, auto_configure: w.writes ? { ready: true, reason: null, reasons: [] } : { ready: false, reason: 'writes_off', reasons: ['writes_off'] },
});

const applied = (w: World, ok: boolean) => ({
  recorder_id: 'nvr-1', applied: ok, reason: ok ? null : 'readback_mismatch',
  readback: { address_configured: true, address_matches: ok, port: 28091, port_matches: true, heartbeat_enabled: true, heartbeat_s: 30, enabled: true, path_supported: true, path_matches: ok },
  previous: { configured: false, port: null }, heartbeat_s: 30, auth: 'token', advertise_source: 'supervisor', port_source: 'mapping',
  event_mode: 'push', event_mode_action: 'none', listening: true, received: RECEIVED(w.received),
});

const F = (key: string, label: string, kind: string, required = false, extra: Record<string, unknown> = {}) => ({ key, label, kind, required, secret: kind === 'password', options: [], advanced: false, ...extra });
const PROVISION = { id: 'provision_isr', label: 'Provision-ISR', status: 'available', default_ports: { http_port: 80, rtsp_port: 554 }, fields: [
  F('host', 'כתובת', 'host', true), F('http_port', 'פורט HTTP', 'port', true), F('rtsp_port', 'פורט RTSP', 'port', true), F('username', 'שם משתמש', 'text', true),
  F('password', 'סיסמה', 'password', true),
  F('event_mode', 'אירועים', 'select', false, { options: [['poll', 'דגימה כל 2 שניות'], ['push', 'דחיפה מהמכשיר']] }),
] };

/** Settings › connections with one Provision-ISR recorder, its writes switch, the push target and the apply route the server's way. */
async function mock(page: Page, w: World) {
  const st = await installMulti(page, { count: 1 });
  const r = st.recorders[0];
  r.vendor = 'provision_isr';
  r.vendor_label = 'Provision-ISR';
  r.connection.vendor = 'provision_isr';
  r.connection.host = 'provision.fake.test';
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', headers: { 'cache-control': 'private, no-store' }, body: JSON.stringify(body) });
  const writes = () => ({ recorder_id: 'nvr-1', vendor: 'provision_isr', supported: true, enabled: w.writes, explicit: w.writes, default: false, last_change: null, can_change: true });
  await page.route('**/api/v1/nvr/vendors', (route) => route.fulfill(json({ vendors: [PROVISION, { id: 'none', label: 'ללא NVR', status: 'available', default_ports: {}, fields: [] }] })));
  await page.route('**/api/v1/recorders/nvr-1/writes', async (route) => {
    if (route.request().method() === 'PATCH') w.writes = (route.request().postDataJSON() as { enabled: boolean }).enabled;
    return route.fulfill(json(writes()));
  });
  await page.route('**/api/v1/recorders/nvr-1/push-setup', (route) => {
    w.reads += 1;
    return route.fulfill(json(setup(w)));
  });
  await page.route('**/api/v1/recorders/nvr-1/push-setup/apply', (route) => {
    w.applies += 1;
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ confirm: true });
    if (!w.writes) return route.fulfill(json({ code: 'nvr_writes_off', user_message: 'שינויי הגדרות ב־NVR כבויים עבור המקליט הזה. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.', retryable: false, correlation_id: '', details: { reason: 'writes_off' } }, 409));
    if (w.answer === 'refused') return route.fulfill(json({ code: 'nvr_not_supported', user_message: 'ה־NVR הזה אינו מקבל הגדרת שרת התראות דרך ה־API. נשארים בדגימה.', retryable: false, correlation_id: '', details: { op: 'push_config', reason: 'v1_nvr_ipc_only' } }, 409));
    return route.fulfill(json(applied(w, w.answer === 'ok')));
  });
  await page.route('**/api/v1/me', (route) => route.fulfill(json(ME)));
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}-${test.info().project.name}.png`), fullPage: false });
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const fits = async (page: Page) => expect(await page.locator('recorder-push-help sw-dialog').evaluate((d) => {
  const body = d.shadowRoot!.querySelector('.body') as HTMLElement;
  return body.scrollHeight - body.clientHeight;
})).toBeLessThanOrEqual(1);

const CARD = 'sw-app system-setup nvr-recorders-card';
const HELP = 'recorder-push-help sw-dialog[open][data-push-help]';

async function openPanel(page: Page, w: World) {
  await mock(page, w);
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/setup');
  const panel = page.locator(`${CARD} nvr-push-setup [data-push-setup]`);
  await expect(panel).toBeVisible({ timeout: 20000 });
  await panel.locator('[data-push-show]').click();
  await expect(panel.locator('[data-push-row="host"]')).toContainText('192.0.2.40');
  return panel;
}

test('writes off: the button is disabled with the reason; turning the switch on beside it enables it; confirm, applied, check again', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const w: World = { writes: false, reads: 0, applies: 0, received: 0, answer: 'ok' };
  const panel = await openPanel(page, w);
  const apply = panel.locator('recorder-push-apply [data-push-apply]');
  await expect(apply).toHaveAttribute('data-push-apply', 'blocked');
  const run = apply.locator('[data-push-apply-run]');
  await expect(run).toContainText('הגדר את המקליט אוטומטית');
  await expect(run).toHaveAttribute('disabled', '');
  await expect(apply.locator('[data-push-apply-why="writes_off"]')).toContainText('אפשר שינויי הגדרות ב־NVR');
  await expect(apply.locator('[data-push-apply-writes]')).toHaveText('למתג');
  await shot(page, 'blocked-writes-off');
  await apply.locator('[data-push-apply-writes]').click(); // the switch is on this page: scrolled to, no navigation
  expect(new URL(page.url()).hash).toBe('#/system/setup');

  // the switch beside it, turned on (its own confirmation dialog)
  await page.locator(`${CARD} nvr-writes-switch [data-nvr-writes-toggle]`).click();
  await page.locator(`${CARD} nvr-writes-switch [data-nvr-writes-confirm]`).click();
  await expect(apply).toHaveAttribute('data-push-apply', 'ready');
  await expect(run).not.toHaveAttribute('disabled', '');
  expect(w.applies).toBe(0);

  // inline confirmation (no second dialog), then the run
  await run.click();
  const confirm = apply.locator('[data-push-apply-confirm]');
  await expect(confirm).toContainText('פעימת חיים כל 30 שניות');
  await expect(confirm).toContainText('נרשמת ביומן');
  await shot(page, 'confirm');
  await confirm.locator('[data-push-apply-no]').click();
  await expect(confirm).toHaveCount(0);
  expect(w.applies, 'cancel sends nothing').toBe(0);
  await run.click();
  await apply.locator('[data-push-apply-yes]').click();
  await expect(apply).toHaveAttribute('data-push-apply', 'applied');
  await expect(apply.locator('[data-push-apply-line="applied"]')).toHaveText('המקליט הוגדר. ממתין להודעה ראשונה…');
  await expect(apply.locator('[data-push-apply-line="waiting"]')).toContainText('עוד לא התקבלה הודעה');
  await expect(apply.locator('[data-push-apply-run]')).toHaveCount(0);
  expect(w.applies).toBe(1);
  await expect(panel).not.toContainText(TOKEN);
  await shot(page, 'applied-waiting');

  // the first message arrives: "בדוק שוב" reads the values once more (one audited read per press)
  w.received = 2;
  const readsBefore = w.reads;
  await apply.locator('[data-push-apply-recheck]').click();
  await expect(apply.locator('[data-push-apply-line="received"]')).toContainText('התקבלו 2 הודעות מהמקליט');
  expect(w.reads).toBe(readsBefore + 1);
  await shot(page, 'applied-received');
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('a read-back that differs and a refused firmware are said in plain words; the button stays', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const w: World = { writes: true, reads: 0, applies: 0, received: 0, answer: 'mismatch' };
  const panel = await openPanel(page, w);
  const apply = panel.locator('recorder-push-apply [data-push-apply]');
  await apply.locator('[data-push-apply-run]').click();
  await apply.locator('[data-push-apply-yes]').click();
  await expect(apply).toHaveAttribute('data-push-apply', 'mismatch');
  await expect(apply.locator('[data-push-apply-line="mismatch"]')).toContainText('הערכים שנקראו ממנו בחזרה שונים');
  await expect(apply.locator('[data-push-apply-run]')).toBeVisible();
  await shot(page, 'mismatch');
  w.answer = 'refused';
  await apply.locator('[data-push-apply-run]').click();
  await apply.locator('[data-push-apply-yes]').click();
  await expect(apply.locator('[data-push-apply-error]')).toContainText('אינו מקבל הגדרת שרת התראות');
  await shot(page, 'refused');
  expect(w.applies).toBe(2);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('the "איך מגדירים?" dialog carries the same button, and it still fits without scrolling', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const w: World = { writes: true, reads: 0, applies: 0, received: 0, answer: 'ok' };
  const panel = await openPanel(page, w);
  await panel.locator('[data-push-help-open]').click();
  const help = page.locator(HELP);
  const apply = help.locator('recorder-push-apply [data-push-apply]');
  await expect(apply).toHaveAttribute('data-push-apply', 'ready');
  await fits(page);
  await apply.locator('[data-push-apply-run]').click();
  await apply.locator('[data-push-apply-yes]').click();
  await expect(apply.locator('[data-push-apply-line="applied"]')).toBeVisible();
  await fits(page);
  await shot(page, 'help-applied');
  expect(w.reads, 'the panel\'s values were handed over: no second read').toBe(1);
  expect(w.applies).toBe(1);
  expect(errors).toEqual([]);
});

test('in English the button, the reason and the result are English', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const w: World = { writes: false, reads: 0, applies: 0, received: 0, answer: 'ok' };
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await mock(page, w);
  await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }) }));
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/setup');
  const panel = page.locator(`${CARD} nvr-push-setup [data-push-setup]`);
  await expect(panel).toBeVisible({ timeout: 20000 });
  await panel.locator('[data-push-show]').click();
  const apply = panel.locator('recorder-push-apply [data-push-apply]');
  await expect(apply.locator('[data-push-apply-run]')).toContainText('Configure the recorder automatically');
  await expect(apply.locator('[data-push-apply-why="writes_off"]')).toContainText('Allow setting changes on the NVR');
  await expect(apply.locator('[data-push-apply-writes]')).toHaveText('Go to the switch');
  w.writes = true; // the switch turned on elsewhere: the next read says ready
  await panel.locator('recorder-push-apply').evaluate((el) => el.dispatchEvent(new CustomEvent('push-recheck')));
  await expect(apply).toHaveAttribute('data-push-apply', 'ready');
  await apply.locator('[data-push-apply-run]').click();
  await apply.locator('[data-push-apply-yes]').click();
  await expect(apply.locator('[data-push-apply-line="applied"]')).toHaveText('The recorder is configured. Waiting for the first message…');
  await shot(page, 'applied-en');
  expect(errors).toEqual([]);
});
