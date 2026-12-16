import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { settlePage } from './pixel-settle';

// SELF-HEAL-2660 (ideas page 12.12, idea 3): "מצלמה שנפלה חוזרת לבד" in Settings › system › health - the card in its four states
// (loading, error, ready with an empty history, ready with what the system tried), the turn-on question (cancel sends nothing; confirm
// sends `confirm: true`), the draft and its checks, a reader without the edit permission, a Provision recorder, the history's "עוד",
// Hebrew RTL and English LTR, desktop and phone, no page overflow and no inner scrolling. Against a MOCKED backend (page.route on api/v1;
// `npm run build` first, the preview serves dist/); every value is fake. SELF_HEAL_SHOTS=<dir> writes screenshots there.
const SHOTS = process.env.SELF_HEAL_SHOTS || '';

async function shot(page: Page, info: TestInfo, name: string, el?: ReturnType<Page['locator']>) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await settlePage(page);
  const file = path.join(SHOTS, `${name}-${info.project.name}.png`);
  // the shell scrolls inside its own container, so a card taller than the screen is shot as the screen with the card's top in view
  if (el) await el.evaluate((n) => n.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: file });
}

const ALL = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'devices.read', 'events.read', 'system.configure', 'nvr.configure', 'nvr.camera.reboot', 'audit.read'];
const NAMES = ['כניסה ראשית', 'חניון תת־קרקעי', 'לובי', 'מעלית 1', 'מחסן', 'גג'];
const T0 = Date.parse('2026-12-13T08:00:00Z');
const at = (min: number) => new Date(T0 - min * 60_000).toISOString();

interface World {
  perms: string[];
  canEdit: boolean;
  vendor: 'hikvision' | 'provision_isr';
  enabled: boolean;
  state: 'ok' | 'error' | 'slow';
  history: 'empty' | 'full';
  puts: Record<string, unknown>[];
  historyCalls: string[];
  en: boolean;
}

function events() {
  const rows = [
    { kind: 'escalated', reason: 'attempts', attempt: 2, detail: 'created', ticket_number: 41, cam: 1, min: 2 },
    { kind: 'not_recovered', attempt: 2, cam: 1, min: 12 },
    { kind: 'reboot', result: 'sent', attempt: 2, cam: 1, min: 22 },
    { kind: 'recovered', attempt: 1, cam: 3, min: 30 },
    { kind: 'not_recovered', attempt: 1, cam: 1, min: 32 },
    { kind: 'reboot', result: 'sent', attempt: 1, cam: 3, min: 40 },
    { kind: 'reboot', result: 'sent', attempt: 1, cam: 1, min: 42 },
    { kind: 'held', reason: 'quiet_hours', attempt: 0, cam: 4, min: 300 },
    { kind: 'reboot', result: 'not_sent', reason: 'recorder_unreachable', attempt: 1, cam: 2, min: 400 },
    { kind: 'held', reason: 'mass_outage', attempt: 0, cam: 5, min: 500 },
    { kind: 'escalated', reason: 'refused', attempt: 1, detail: 'absorbed', ticket_number: 38, cam: 6, min: 600 },
    { kind: 'reboot', result: 'refused', reason: 'nvr_not_supported', attempt: 1, cam: 6, min: 601 },
  ];
  return rows.map((r, i) => ({
    id: `ev-${i + 1}`, at: at(r.min), camera_id: `cam-${r.cam}`, camera_name: NAMES[r.cam - 1], recorder_id: 'nvr-1', kind: r.kind, result: r.result ?? null,
    reason: r.reason ?? null, attempt: r.attempt, ticket_number: r.ticket_number ?? null, detail: r.detail ?? null,
  }));
}

function stateOf(w: World) {
  const prov = w.vendor === 'provision_isr';
  const busy = w.history === 'full' && !prov;
  return {
    values: { enabled: w.enabled, offline_min: 10, verify_min: 10, attempts_per_day: 2, site_per_hour: 4, quiet_enabled: true, quiet_start: '22:00', quiet_end: '06:00',
      excluded: ['cam-6'], ticket_department_id: 'dept-maintenance' },
    ranges: { offline_min: { default: 10, min: 5, max: 240 }, verify_min: { default: 10, min: 5, max: 60 }, attempts_per_day: { default: 2, min: 1, max: 5 },
      site_per_hour: { default: 4, min: 1, max: 20 } },
    enabled_by: w.enabled ? 'joni' : null, enabled_at: w.enabled ? at(60 * 24) : null, can_edit: w.canEdit,
    tickets: { module_on: true, departments: w.canEdit ? [{ id: 'dept-maintenance', name: 'אחזקה' }, { id: 'dept-it', name: 'מחשוב' }] : [], department_ok: true },
    recorders: [{ id: 'nvr-1', name: 'NVR', vendor: w.vendor, supported: !prov, writes_enabled: true }],
    cameras: NAMES.map((name, n) => ({ id: `cam-${n + 1}`, name, recorder_id: 'nvr-1', excluded: n === 5, supported: !prov,
      state: busy && n === 0 ? 'escalated' : busy && n === 1 ? 'rebooting' : busy && n === 3 ? 'offline' : 'none', hold_reason: busy && n === 3 ? 'quiet_hours' : null })),
    summary: busy ? { watching: 1, rebooting: 1, escalated: 1, attempts_24h: 3, recovered_24h: 1, escalated_24h: 1 } : { watching: 0, rebooting: 0, escalated: 0, attempts_24h: 0, recovered_24h: 0, escalated_24h: 0 },
    offline_now: 2,
    engine: { running: true, last_run_at: at(1) },
    limits: { mass_min: 3, mass_share: 0.5, keep_days: 90, gap_s: 300, min_readings: 3, correlation_min: 3, correlation_s: 180, mass_handover_min: 30 },
  };
}

async function mock(page: Page, w: World) {
  await page.addInitScript((en) => {
    try {
      if (en) localStorage.setItem('sw.ui.lang', 'en');
      else localStorage.removeItem('sw.ui.lang');
    } catch {
      // about:blank has no storage; the app's own page does
    }
  }, w.en);
  await page.route('**/api/v1/**', async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: w.perms, permissions_any: w.perms, has_access: true, permission_revision: 1, permissions_fingerprint: `fp-${w.perms.length}`,
        permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: w.en ? { 'ui.lang': 'en' } : {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices' }, can_edit: w.canEdit, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: at(0), version: 'test', banner_warnings: false });
    if (p === 'health/report') {
      const check = (id: string, label: string, status: string, detail: string) => ({ id, label, status, level: status, detail, meta: {}, checked_at: at(0) });
      return json({ status: 'ok', level: 'ok', version: 'test', uptime_s: 3600, checked_at: at(0), probe_ttl_s: 30, mode: 'full',
        checks: [check('database', 'מסד נתונים', 'ok', 'תקין'), check('self_heal', 'מצלמה שנפלה חוזרת לבד', w.enabled ? 'ok' : 'off', w.enabled ? 'פעיל' : 'כבוי')] });
    }
    if (p === 'self-heal' && req.method() === 'GET') {
      if (w.state === 'error') return json({ code: 'internal_error', user_message: 'תקלה זמנית בשרת (בדיקה)', retryable: true, correlation_id: 'c', details: {} }, 500);
      if (w.state === 'slow') await new Promise((r) => setTimeout(r, 60_000));
      return json(stateOf(w));
    }
    if (p === 'self-heal' && req.method() === 'PUT') {
      const body = req.postDataJSON() as Record<string, unknown>;
      w.puts.push(body);
      if (body.enabled === true) w.enabled = true;
      if (body.enabled === false) w.enabled = false;
      return json(stateOf(w));
    }
    if (p === 'self-heal/history') {
      w.historyCalls.push(url.search);
      if (w.history === 'empty') return json({ items: [], next_before: null });
      const all = events();
      const before = url.searchParams.get('before');
      const start = before ? all.findIndex((e) => `${e.at}|${e.id}` === before) + 1 : 0;
      const limit = Number(url.searchParams.get('limit') ?? 10);
      const items = all.slice(start, start + limit);
      const last = items[items.length - 1];
      return json({ items, next_before: start + limit < all.length && last ? `${last.at}|${last.id}` : null });
    }
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

const world = (over: Partial<World> = {}): World => ({
  perms: ALL, canEdit: true, vendor: 'hikvision', enabled: true, state: 'ok', history: 'full', puts: [], historyCalls: [], en: false, ...over,
});

const CARD = 'system-diagnostics self-heal-panel';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function open(page: Page, w: World) {
  await mock(page, w);
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/diagnostics?tab=health');
  await page.waitForSelector('sw-app');
  const panel = page.locator(CARD);
  await expect(panel).toBeAttached({ timeout: 30_000 });
  return panel;
}

test.describe('self-healing cameras (Settings › health)', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone');
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  });

  test('ready: the switch, the counts, what is happening now, the limits, the ticket, the history and "עוד"', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const w = world();
    const panel = await open(page, w);
    const card = panel.locator('[data-self-heal]');
    await expect(card).toHaveAttribute('data-enabled', 'true');
    await expect(panel.locator('[data-self-heal-status]')).toContainText('פעיל · הופעל על ידי joni');
    await expect(panel.locator('[data-self-heal-summary]')).toHaveText('1 מנותקת במעקב · 1 באתחול · מצלמה אחת הועברה לטיפול · ב־24 שעות: 3 אתחולים · מצלמה אחת חזרה · מצלמה אחת הועברה לטיפול');
    await expect(panel.locator('[data-self-heal-cam]')).toHaveCount(3);
    await expect(panel.locator('[data-self-heal-cam="cam-4"]')).toContainText('שעות שקטות');
    await expect(panel.locator('[data-self-heal-field]')).toHaveCount(4);
    await expect(panel.locator('[data-self-heal-quiet="on"]')).toBeVisible();
    await expect(panel.locator('[data-self-heal-department]')).toHaveValue('dept-maintenance');
    await expect(panel.locator('[data-self-heal-history="ready"] [data-self-heal-event]')).toHaveCount(10);
    const first = panel.locator('[data-self-heal-event]').first();
    await expect(first).toContainText('הועבר לטיפול');
    await expect(first).toContainText('נפתחה קריאת שירות #41');
    await expect(panel).not.toContainText('אותחלה');
    await noOverflow(page);
    await card.scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-ready', card);
    await shot(page, info, 'self-heal-ready-history', panel.locator('#self-heal-history'));
    // "עוד" adds the next page to the list (no inner scrolling)
    await panel.locator('[data-self-heal-more]').click();
    await expect(panel.locator('[data-self-heal-event]')).toHaveCount(12);
    await expect(panel.locator('[data-self-heal-more]')).toHaveCount(0);
    expect(w.historyCalls[1]).toContain('before=');
    const scrollers = await panel.evaluate((host) => [...(host.shadowRoot?.querySelectorAll('*') ?? [])].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY)).length);
    expect(scrollers, 'no inner scrolling').toBe(0);
    // the excluded cameras open on demand
    await panel.locator('[data-self-heal-excluded] summary').click();
    await expect(panel.locator('[data-self-heal-exclude="cam-6"]')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, info, 'self-heal-history-more', card);
    expect(errors).toEqual([]);
  });

  test('turning on asks first: cancel sends nothing, confirm sends confirm: true; off is immediate', async ({ page }, info) => {
    const w = world({ enabled: false, history: 'empty' });
    const panel = await open(page, w);
    await expect(panel.locator('[data-self-heal]')).toHaveAttribute('data-enabled', 'false');
    await expect(panel.locator('[data-self-heal-status]')).toHaveText('כבוי · המערכת לא שולחת פקודות למצלמות');
    await expect(panel.locator('[data-self-heal-history="empty"]')).toBeVisible();
    await panel.locator('[data-self-heal]').scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-off-empty', panel.locator('[data-self-heal]'));
    const toggle = panel.locator('[data-self-heal-toggle]');
    await toggle.click();
    const dlg = page.locator('sw-confirm-dialog');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('2 מצלמות מנותקות כרגע. כל אחת נבדקת לבד');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('כשכמה מצלמות נפלו יחד אין אתחול: אחרי 30 דק׳ נשלחת התראה אחת לבדיקה');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('מנותקת לפחות 10 דק׳, בשלוש בדיקות לפחות');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('עדיין לא נבדק על מקליט אמיתי');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('עד 2 אתחולים למצלמה ב־24 שעות');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('קריאת שירות אחת למצלמה');
    const clipped = await dlg.evaluate((host) => [host, ...(host.shadowRoot?.querySelectorAll('*') ?? [])]
      .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1).length);
    expect(clipped, 'the whole question is visible without scrolling').toBe(0);
    await shot(page, info, 'self-heal-confirm');
    await dlg.locator('[data-confirm-cancel]').click();
    await expect(dlg).toHaveCount(0);
    expect(w.puts, 'cancel sends nothing').toEqual([]);
    await expect(panel.locator('[data-self-heal]')).toHaveAttribute('data-enabled', 'false');
    await toggle.click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect(panel.locator('[data-self-heal]')).toHaveAttribute('data-enabled', 'true');
    expect(w.puts).toEqual([{ enabled: true, confirm: true }]);
    await expect(panel.locator('[data-self-heal-msg="ok"]')).toContainText('פעיל');
    await toggle.click();
    await expect(panel.locator('[data-self-heal]')).toHaveAttribute('data-enabled', 'false');
    expect(w.puts[1]).toEqual({ enabled: false });
  });

  test('the draft: a value out of range is marked and blocks the save; a good change saves only what changed', async ({ page }, info) => {
    const w = world({ history: 'empty' });
    const panel = await open(page, w);
    const field = panel.locator('[data-self-heal-field="offline_min"]');
    await field.fill('3');
    await expect(panel.locator('[data-self-heal-error="offline_min"]')).toHaveText('מספר שלם בין 5 ל־240');
    await expect(panel.locator('[data-self-heal-save]')).toHaveAttribute('disabled', '');
    await panel.locator('[data-self-heal-field="offline_min"]').scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-invalid', panel.locator('[data-self-heal]'));
    await field.fill('15');
    await panel.locator('[data-self-heal-department]').selectOption('dept-it');
    // the opted-out cameras go as what was added and what was removed - never as the whole list
    await panel.locator('[data-self-heal-excluded] summary').click();
    await panel.locator('[data-self-heal-exclude="cam-2"]').click();
    await panel.locator('[data-self-heal-exclude="cam-6"]').click();
    await panel.locator('[data-self-heal-save]').click();
    await expect(panel.locator('[data-self-heal-msg="ok"]')).toHaveText('נשמר');
    expect(w.puts).toEqual([{ offline_min: 15, ticket_department_id: 'dept-it', exclude_add: ['cam-2'], exclude_remove: ['cam-6'] }]);
  });

  test('a reader without the edit permission sees it read-only; a Provision recorder is "not supported"', async ({ page }, info) => {
    const w = world({ canEdit: false, vendor: 'provision_isr', history: 'empty', perms: ALL.filter((p) => p !== 'nvr.camera.reboot' && p !== 'system.configure') });
    const panel = await open(page, w);
    await expect(panel.locator('[data-self-heal-readonly]')).toBeVisible();
    await expect(panel.locator('[data-self-heal-toggle]')).toHaveAttribute('disabled', '');
    await expect(panel.locator('[data-self-heal-save]')).toHaveCount(0);
    await expect(panel.locator('[data-self-heal-recorders]')).toContainText('לא נתמך');
    await panel.locator('[data-self-heal]').scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-readonly-provision', panel.locator('[data-self-heal]'));
  });

  test('loading and error states', async ({ page }, info) => {
    const slow = world({ state: 'slow' });
    let panel = await open(page, slow);
    await expect(panel.locator('[data-self-heal-loading]')).toBeVisible();
    await panel.scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-loading', panel);
    const w = world({ state: 'error' });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    panel = await open(page, w);
    await expect(panel.locator('[data-self-heal-error]')).toBeVisible();
    await expect(panel.locator('[data-self-heal-error]')).toHaveAttribute('hint', /תקלה זמנית בשרת/);
    await panel.scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-error', panel);
  });

  test('English, left to right', async ({ page }, info) => {
    const w = world({ en: true });
    const panel = await open(page, w);
    await expect(panel.locator('[data-self-heal-status]')).toContainText('On · turned on by joni');
    await expect(panel.locator('[data-self-heal]')).toContainText('What the system tried by itself');
    await expect(panel.locator('[data-self-heal-event]').first()).toContainText('Service ticket #41 opened');
    await expect(panel.locator('[data-self-heal-toggle]')).toHaveAttribute('label', 'Automatic restart of a disconnected camera');
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
    await noOverflow(page);
    await panel.locator('[data-self-heal]').scrollIntoViewIfNeeded();
    await shot(page, info, 'self-heal-ready-en', panel.locator('[data-self-heal]'));
  });
});
