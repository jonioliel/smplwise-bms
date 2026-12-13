import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';

// ALARM-PROCEDURE-2660 evidence: the REAL build against the wire contract of routers/incident_procedures.py and the close rules of
// routers/incidents.py (fake data only, no backend). The generator mock layer serves the session (me = u1 "דנה"); the incident and the
// procedure routes are layered on top. Ready / loading / empty / error / closed, desktop and phone, Hebrew (RTL) and English.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-alarm-procedure-2660.spec.ts --project=desktop --project=mobile
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/alarm-procedure-2660');
const AT = (s: number) => new Date(Date.now() - s * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
// The server renders the procedure in the reader's language (backend test test_english_reader_sees_the_builtins_in_english); for the
// English evidence the fake answers carry English words too (longest phrase first).
const EN: [string, string][] = [
  ['לבדוק במצלמות את האזור ולהבין מה קרה', 'Check the area on the cameras and understand what happened'],
  ['לשלוח שומר או אחראי לבדוק במקום', 'Send a guard or the person in charge to check on site'],
  ['להתקשר למשטרה אם יש חשד לפריצה', 'Call the police if a break-in is suspected'],
  ['לעדכן את מנהל האבטחה', 'Update the security manager'], ['לכתוב בהערה מה נמצא ומה נעשה', 'Write in the note what was found and what was done'],
  ['אזעקת פריצה · חניון', 'Burglary alarm · Car park'], ['פריצה · חניון מזרח', 'Intrusion · East car park'], ['אזעקת פריצה', 'Burglary alarm'],
  ['חניון מזרח', 'East car park'], ['שער כניסה', 'Entrance gate'], ['דלת חניון', 'Car park door'], ['אותו חדר', 'Same room'], ['בקרבת מקום', 'Nearby'],
  ['בניין א', 'Building A'], ['קומה -1', 'Floor -1'], ['חניון', 'Car park'], ['פריצה', 'Intrusion'], ['משטרה', 'Police'], ['המערכת', 'System'],
  ['דנה', 'Dana'], ['יוסי', 'Yossi'], ['מיכל', 'Michal'],
];
let english = false;
const words = (text: string) => (english ? EN.reduce((t, [he, en]) => t.split(he).join(en), text) : text);
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: words(JSON.stringify(body)) });
const err = (route: Route, status: number, code: string, details: Record<string, unknown> = {}, message = 'הפעולה לא הצליחה.') =>
  json(route, { code, user_message: message, retryable: status >= 500, correlation_id: 'mock', details }, status);

const SETTINGS = {
  'incident.enabled': true, 'incident.auto_open.alarm': false, 'incident.merge_window_s': 300, 'incident.max_live': 4, 'incident.max_live_phone': 1,
  'incident.snapshot_refresh_s': 10, 'incident.refresh_s': 60, 'incident.hidden_stop_s': 30, 'incident.door_window_s': 600, 'incident.near_radius_pct': 20,
  'incident.red_dot': 'active', 'incident.header_clock': true, 'incidents.retention_days': 365, 'incident.procedures.enabled': true,
};

type Step = { id: string; kind: 'check' | 'call'; required: boolean; text: string; hint: string; contact: { name: string; phone: string } | null; done: boolean; done_at: string | null; done_by: string | null };
const STEPS = (): Step[] => [
  { id: 'look', kind: 'check', required: true, text: 'לבדוק במצלמות את האזור ולהבין מה קרה', hint: '', contact: null, done: true, done_at: AT(180), done_by: 'דנה' },
  { id: 'send', kind: 'check', required: true, text: 'לשלוח שומר או אחראי לבדוק במקום', hint: '', contact: null, done: false, done_at: null, done_by: null },
  { id: 'police', kind: 'call', required: false, text: 'להתקשר למשטרה אם יש חשד לפריצה', hint: '', contact: { name: 'משטרה', phone: '100' }, done: false, done_at: null, done_by: null },
  { id: 'manager', kind: 'check', required: false, text: 'לעדכן את מנהל האבטחה', hint: '', contact: null, done: false, done_at: null, done_by: null },
  { id: 'note', kind: 'check', required: true, text: 'לכתוב בהערה מה נמצא ומה נעשה', hint: '', contact: null, done: false, done_at: null, done_by: null },
];

interface World { steps: Step[]; assignee: { user_id: string; name: string; at: string; is_me: boolean } | null; status: 'open' | 'closed'; classification: string | null; override: string | null; calls: string[] }

function procedure(w: World) {
  const done = w.steps.filter((s) => s.done).length;
  return { id: 'builtin:intrusion', name: 'פריצה', builtin: true, note: '', steps: w.steps, done, total: w.steps.length, required_open: w.steps.filter((s) => s.required && !s.done).length };
}

function detail(w: World, over: Record<string, unknown> = {}) {
  return {
    id: 'i1', status: w.status, source: 'alarm', source_ref: 'alarm_control_panel.demo', source_label: 'אזעקת פריצה', title: 'פריצה · חניון מזרח', building_id: 'b1', building_name: 'בניין א',
    floor_id: 'f1', floor_name: 'קומה -1', anchor_id: null, x: 0.3, y: 0.3, zone: 'חניון', opened_at: AT(260), opened_by: 'system', opened_by_name: 'המערכת', acked_at: AT(200),
    acked_by: 'דנה', closed_at: w.status === 'closed' ? AT(5) : null, closed_by: w.status === 'closed' ? 'דנה' : null, close_note: w.status === 'closed' ? 'הרוח הזיזה את השער' : null, event_label: 'אזעקת פריצה',
    incident_type: 'intrusion', type_label: 'פריצה', assignee: w.assignee, classification: w.classification, override_reason: w.override,
    steps: [
      { at: AT(262), kind: 'opened', actor: null, actor_kind: 'system', ref_type: 'alarm', ref_id: null, text: 'אזעקת פריצה · חניון' },
      { at: AT(200), kind: 'acked', actor: 'דנה', actor_kind: 'user', ref_type: null, ref_id: null, text: 'first' },
      { at: AT(195), kind: 'assigned', actor: 'דנה', actor_kind: 'user', ref_type: 'user', ref_id: 'u1', text: 'דנה' },
      { at: AT(180), kind: 'step_done', actor: 'דנה', actor_kind: 'user', ref_type: 'procedure', ref_id: 'look', text: 'לבדוק במצלמות את האזור ולהבין מה קרה' },
      ...(w.status === 'closed' ? [{ at: AT(5), kind: 'closed', actor: 'דנה', actor_kind: 'user', ref_type: null, ref_id: null, text: 'הרוח הזיזה את השער', classification: w.classification }] : []),
    ],
    pending: [], can_ack: true, can_case: false, can_audit: true, can_configure: true, settings: SETTINGS, policy: 'x', procedures_on: true, procedure: procedure(w), ...over,
  };
}

const handling = (w: World, changed = true) => ({ id: 'i1', status: w.status, incident_type: 'intrusion', type_label: 'פריצה', procedure: procedure(w), assignee: w.assignee, changed });

interface Opts { lang?: 'he' | 'en'; procedureNone?: boolean; detailMode?: 'ok' | 'slow' | 'error' }

async function install(page: Page, o: Opts = {}): Promise<World> {
  english = o.lang === 'en';
  const w: World = { steps: STEPS(), assignee: { user_id: 'u1', name: 'דנה', at: AT(195), is_me: true }, status: 'open', classification: null, override: null, calls: [] };
  await installGeneratorMock(page, { perms: ['events.read', 'events.ack', 'video.live', 'system.configure', 'audit.read'], modules: { tickets: false, incidents: true } as unknown as { tickets: boolean } });
  if (o.lang === 'en') {
    // the interface language as the English evidence of I18N-2520 sets it: the stored choice and the server's prefs
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/incident-procedures**', (route) => json(route, {
    procedures: [
      { id: 'builtin:intrusion', name: 'פריצה', incident_type: 'intrusion', builtin: true, customized: false, active: true, note: '', revision: 0, updated_at: null, updated_by: null,
        steps: STEPS().map(({ done: _d, done_at: _a, done_by: _b, ...s }) => ({ ...s, contact: s.contact ? { ...s.contact, ref: null } : null })) },
      { id: 'builtin:fire', name: 'אש', incident_type: 'fire', builtin: true, customized: true, active: true, note: '', revision: 2, updated_at: AT(86400), updated_by: 'joni',
        steps: [{ id: 'look', kind: 'check', required: true, text: 'לבדוק במצלמות אם רואים עשן או אש', hint: '', contact: null },
          { id: 'call', kind: 'call', required: true, text: 'להתקשר לכבאות', hint: '', contact: { name: 'כבאות והצלה', phone: '102', ref: null } }] },
      { id: 'p-night', name: 'נוהל לילה · חניון', incident_type: null, builtin: false, customized: true, active: true, note: 'רק בין 22:00 ל-06:00', revision: 1, updated_at: AT(3600), updated_by: 'joni',
        steps: [{ id: 's1', kind: 'check', required: true, text: 'לבדוק את מצלמת השער', hint: '', contact: null }] },
    ],
    types: [{ key: 'intrusion', label: 'פריצה' }, { key: 'fire', label: 'אש' }], can_edit: true, enabled: true,
    limits: { max_steps: 8, max_custom: 30, name_max: 60, text_max: 120, hint_max: 200, note_max: 300, contact_name_max: 60, phone_max: 24 },
  }));
  await page.route('**/api/v1/incidents**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.postDataJSON?.() as Record<string, unknown> | null;
    w.calls.push(`${req.method()} ${p} ${body ? JSON.stringify(body) : ''}`.trim());
    if (p === 'incidents/summary') return json(route, { enabled: true, open: w.status === 'open' ? 1 : 0, latest_id: 'i1', latest_title: 'פריצה', red_dot: 'active' });
    if (p === 'incidents/settings') return json(route, { settings: SETTINGS, bounds: {}, can_edit: true });
    if (p === 'incidents') return json(route, { incidents: [detail(w)], retention_days: 365, can_open: true, can_configure: true, settings: SETTINGS });
    if (p === 'incidents/i1') {
      if (o.detailMode === 'error') return err(route, 503, 'unavailable', {}, 'השרת לא ענה. נסו שוב בעוד רגע.');
      if (o.detailMode === 'slow') await new Promise((r) => setTimeout(r, 60_000));
      return json(route, detail(w, o.procedureNone ? { procedure: null } : {}));
    }
    if (p === 'incidents/i1/cameras') return json(route, { cameras: [{ camera_id: 'c1', name: 'חניון מזרח', relation: 'same_zone', relation_label: 'אותו חדר', distance: 0 }, { camera_id: 'c2', name: 'שער כניסה', relation: 'nearby', relation_label: 'בקרבת מקום', distance: 0.2 }], withheld: false, max_live: 4, max_live_phone: 1, snapshot_refresh_s: 10 });
    if (p === 'incidents/i1/doors') return json(route, { doors: [{ entity_id: 'lock.p', name: 'דלת חניון', area_name: 'חניון', domain: 'lock', state: 'unlocked', open: true, since: AT(210), available: true }], state_visible: true, window: { from: AT(800), to: AT(0) }, window_s: 600 });
    const tick = p.match(/^incidents\/i1\/procedure\/steps\/([^/]+)$/);
    if (tick && req.method() === 'POST') {
      const s = w.steps.find((x) => x.id === tick[1]);
      if (!s) return err(route, 404, 'step_not_found');
      const want = !!body?.done;
      const changed = s.done !== want;
      Object.assign(s, want ? { done: true, done_at: AT(0), done_by: 'דנה' } : { done: false, done_at: null, done_by: null });
      return json(route, handling(w, changed));
    }
    if (p === 'incidents/i1/assignees') return json(route, { assignees: [{ user_id: 'u1', name: 'דנה', is_me: true }, { user_id: 'u2', name: 'יוסי', is_me: false }, { user_id: 'u3', name: 'מיכל', is_me: false }], current: w.assignee?.user_id ?? null, can_assign: true });
    if (p === 'incidents/i1/assign' && req.method() === 'POST') {
      const uid = body?.user_id as string | null;
      w.assignee = uid ? { user_id: uid, name: ({ u1: 'דנה', u2: 'יוסי', u3: 'מיכל' } as Record<string, string>)[uid], at: AT(0), is_me: uid === 'u1' } : null;
      return json(route, handling(w));
    }
    if (p === 'incidents/i1/close' && req.method() === 'POST') {
      if (!body?.classification) return err(route, 422, 'validation', { fields: ['classification'] });
      const open = w.steps.filter((s) => s.required && !s.done).map((s) => s.id);
      if (open.length && !body.override_reason) return err(route, 409, 'procedure_incomplete', { open_steps: open });
      w.status = 'closed';
      w.classification = body.classification as string;
      w.override = open.length ? (body.override_reason as string) : null;
      return json(route, detail(w));
    }
    return err(route, 404, 'incident_not_found');
  });
  return w;
}

const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });

/** Below 1200 px one part of the board is on screen at a time: the handling part (waits for the board first). */
async function handlingPart(page: Page) {
  const btn = page.locator('sw-app investigate-incidents [data-part-btn="chain"]');
  await btn.waitFor({ state: 'attached' });
  if ((page.viewportSize()?.width ?? 1440) < 1200) await btn.click();
}

test.describe('alarm procedure evidence', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('ready: the checklist first, who and when on a ticked step, the handler, the call step dials', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    const list = scr.locator('[data-incident-checklist="builtin:intrusion"]');
    await expect(list).toBeVisible();
    await expect(scr.locator('[data-incident-handling="proc"] h2')).toHaveText('פריצה');
    await expect(scr.locator('[data-incident-required-left="2"]')).toBeVisible();
    await expect(list.locator('[data-step="look"]')).toHaveAttribute('data-done', '');
    await expect(list.locator('[data-step="look"] .t2')).toContainText('דנה');
    await expect(list.locator('[data-step="police"] a[data-call="police"]')).toHaveAttribute('href', 'tel:100');
    await expect(scr.locator('[data-incident-assignee="u1"]')).toContainText('דנה');
    await shot(page, 'ready');
    // tick a required step: the server records who and when
    await list.locator('[data-step="send"] sw-checkbox').click();
    await expect(list.locator('[data-step="send"]')).toHaveAttribute('data-done', '');
    expect(w.calls.some((c) => c.startsWith('POST incidents/i1/procedure/steps/send {"done":true}'))).toBe(true);
    await expect(scr.locator('[data-incident-required-left="1"]')).toBeVisible();
    // the chain view behind the switch
    await scr.locator('[data-incident-view] [data-view="chain"]').click();
    await expect(scr.locator('[data-incident-chain] [data-step="step_done"]').first()).toBeVisible();
    await expect(scr.locator('[data-incident-chain] [data-step="assigned"]')).toContainText('שויך לדנה');
    await shot(page, 'chain-view');
  });

  test('hand over: the eligible people, then back to me', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await scr.locator('[data-assign-other]').click();
    const sheet = scr.locator('[data-incident-assign-sheet]');
    await expect(sheet.locator('[data-assign-option="u2"]')).toBeVisible({ timeout: 15_000 }); // the people are fetched when the sheet opens
    await expect(sheet.locator('[data-assign-option="u1"]')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, 'assign-sheet');
    await sheet.locator('[data-assign-option="u2"]').click();
    await expect(scr.locator('[data-incident-assignee="u2"]')).toContainText('יוסי');
    await scr.locator('[data-assign-me]').click();
    await expect(scr.locator('[data-incident-assignee="u1"]')).toBeVisible();
    expect(w.calls.filter((c) => c.startsWith('POST incidents/i1/assign'))).toEqual(['POST incidents/i1/assign {"user_id":"u2"}', 'POST incidents/i1/assign {"user_id":"u1"}']);
  });

  test('close: a class and a reason are required; open required steps ask why', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await scr.locator('[data-incident-close]').click();
    const sheet = scr.locator('[data-incident-close-sheet]');
    const confirm = sheet.locator('[data-incident-close-confirm]');
    await expect(sheet.locator('[data-incident-classification-pick]')).toBeVisible();
    await expect(confirm).toHaveAttribute('disabled', '');
    await sheet.locator('[data-cls="false_alarm"]').click();
    await sheet.locator('[data-incident-close-note]').fill('הרוח הזיזה את השער');
    await expect(sheet.locator('[data-incident-override]')).toContainText('2');
    await expect(confirm).toHaveAttribute('disabled', '');
    await shot(page, 'close-sheet');
    await sheet.locator('[data-incident-override-text]').fill('השומר בדק בטלפון: אין פריצה');
    await expect(confirm).not.toHaveAttribute('disabled', '');
    await confirm.click();
    await expect(scr.locator('[data-incident-status]')).toContainText('נסגר');
    const sent = w.calls.find((c) => c.startsWith('POST incidents/i1/close'));
    expect(sent).toContain('"classification":"false_alarm"');
    expect(sent).toContain('"override_reason":"השומר בדק בטלפון: אין פריצה"');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-classification="false_alarm"]')).toContainText('אזעקת שווא');
    await expect(scr.locator('[data-incident-checklist] sw-checkbox').first()).toHaveAttribute('disabled', '');
    await shot(page, 'closed');
  });

  test('empty: an incident without a procedure offers to choose one', async ({ page }) => {
    await install(page, { procedureNone: true });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-no-procedure]')).toBeVisible();
    await shot(page, 'empty');
    await scr.locator('[data-incident-change-procedure]').click();
    const sheet = scr.locator('[data-incident-procedure-sheet]');
    await expect(sheet.locator('[data-procedure-option="p-night"]')).toBeVisible({ timeout: 15_000 }); // the list is fetched when the sheet opens
    await shot(page, 'change-sheet');
  });

  test('loading and error', async ({ page }) => {
    await install(page, { detailMode: 'slow' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    await expect(page.locator('sw-app investigate-incidents [data-incidents-loading]')).toBeVisible();
    await shot(page, 'loading');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { detailMode: 'error' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    await expect(page.locator('sw-app investigate-incidents [data-incidents-error]')).toBeVisible();
    await shot(page, 'error');
  });

  test('settings: the switch, this station, and the procedures list with its editor', async ({ page }) => {
    await install(page);
    await page.goto('about:blank');
    await page.goto(url('/system/security/incidents'));
    const form = page.locator('sw-app incident-settings-form');
    await expect(form.locator('[data-setting="incident.procedures.enabled"]')).toBeVisible();
    await expect(form.locator('[data-station-auto-open]')).toBeVisible();
    const ed = page.locator('sw-app incident-procedures-editor');
    await expect(ed.locator('[data-procedure-row="builtin:intrusion"]')).toBeVisible();
    await expect(ed.locator('[data-procedure-row="p-night"]')).toBeVisible();
    await ed.locator('[data-procedure-row="builtin:intrusion"]').scrollIntoViewIfNeeded();
    await shot(page, 'settings');
    await ed.locator('[data-procedure-edit="builtin:fire"]').click();
    await expect(ed.locator('[data-procedure-sheet] [data-step-contact-phone]').first()).toHaveValue('102');
    await shot(page, 'editor');
  });

  test('English: the same page in the English interface (left to right)', async ({ page }) => {
    await install(page, { lang: 'en' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-checklist]')).toBeVisible();
    await expect(scr.locator('[data-incident-view] [data-view="proc"]')).toContainText('Procedure');
    await expect(scr.locator('[data-assign-other]')).toContainText('Hand over');
    await expect(scr.locator('[data-incident-handling="proc"] h2')).toHaveText('Intrusion');
    await shot(page, 'english');
  });
});
