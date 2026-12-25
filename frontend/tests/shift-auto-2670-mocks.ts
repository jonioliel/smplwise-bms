import type { Page, Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import { MOVED, sharedSave } from './shared-edit-mock';
import type { DeliveryAnswer, DeliveryRecipient } from '../src/api/insights';
import type { ShiftDeliveryRecipient, ShiftDeliveryView } from '../src/api/shift-handover';

// SHIFT-AUTO-2670: the fake backends of the row's browser specs (evidence-shift-auto-2670, evidence-viewing-auto-2670, pixel-shift-auto-2670),
// on the wire contracts of routers/shift_handover.py (/shift-handovers/delivery) and routers/insights.py (/reports/building/delivery).
// Fake data only: nothing is ever sent.
export const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
export const err = (route: Route, status: number, code: string, msg: string, details: unknown = {}) =>
  json(route, { code, user_message: msg, retryable: false, correlation_id: 'mock', details }, status);

// ---------------------------------------------------------------- the shift summary that sends itself

const NAMES = ['דנה כהן', 'יוסי לוי', 'מיכל אברהמי־רוזנצווייג', 'אבי ביטון', 'Christopher Montgomery', 'נועה שפירא', 'רון מזרחי', 'שירה גולן', 'עומר דיין', 'ליאת פרץ', 'גיא נחום', 'תמר אדלר', 'איתי ברק', 'הדס רביב'];
export const PEOPLE: ShiftDeliveryRecipient[] = NAMES.map((name, i) => ({
  id: `u${i}`, name, roles: [i % 3 ? 'מפעיל' : 'מנהל מערכת'], email_reach: i === 3 ? 'no_address' : 'ok', email_hint: i === 3 ? null : `${'dymalnrs'[i % 8]}***@example.com`,
  reach: i === 5 ? 'no_consent' : i % 4 === 1 ? 'no_address' : 'ok',
}));
export const VIEW: ShiftDeliveryView = {
  config: { enabled: false, when: 'handover', at: '07:00', unattended: false, email_users: [], whatsapp_users: [] }, problems: ['no_recipients'], email_ready: true, recipients: PEOPLE,
  ineligible: 4, zone: 'Asia/Jerusalem', next_send: null, shift_hours: 12, last: null, last_test: null, me: { email: 'd***@example.com', whatsapp: 'ok' },
};
const ROWS: NonNullable<ShiftDeliveryView['last']>['rows'] = [
  { recipient: 'דנה כהן', channel: 'email', status: 'sent', reason: null, at: '2026-10-12T04:01:00Z' },
  { recipient: 'דנה כהן', channel: 'whatsapp', status: 'sent', reason: null, at: '2026-10-12T04:01:00Z' },
  { recipient: 'יוסי לוי', channel: 'email', status: 'failed', reason: 'unknown_outcome', at: '2026-10-12T04:01:00Z' },
  { recipient: 'מיכל אברהמי־רוזנצווייג', channel: 'email', status: 'sent', reason: null, at: '2026-10-12T04:01:00Z' },
  { recipient: 'אבי ביטון', channel: 'email', status: 'skipped', reason: 'no_address', at: '2026-10-12T04:01:00Z' },
  { recipient: 'Christopher Montgomery', channel: 'email', status: 'skipped', reason: 'not_permitted', at: '2026-10-12T04:01:00Z' },
  { recipient: 'רון מזרחי', channel: 'whatsapp', status: 'held', reason: 'send_hours', at: '2026-10-12T04:01:00Z' },
];
export const ON: ShiftDeliveryView = {
  ...VIEW, problems: [], next_send: '2026-10-13T04:00:00Z',
  config: { enabled: true, when: 'morning', at: '07:00', unattended: false, email_users: ['u0', 'u1', 'u2', 'u3', 'u4'], whatsapp_users: ['u0', 'u6'] },
  last: { kind: 'morning', from: '2026-10-11T04:00:00Z', to: '2026-10-12T04:00:00Z', outcome: 'planned', at: '2026-10-12T04:00:30Z', counts: { sent: 3, waiting: 1, failed: 1, skipped: 2 }, rows: ROWS },
  last_test: { status: 'sent', reason: null, channel: 'email', to: 'd***@example.com', at: '2026-10-11T09:20:00Z', by: 'דנה כהן' },
};

export interface ShiftOpts { en?: boolean; view?: ShiftDeliveryView; fail?: 'load' | 'save'; test?: 'sent' | 'failed' | 'limited' }
export type Call = { method: string; path: string; body: unknown };

async function lang(page: Page, en: boolean) {
  await page.addInitScript((e) => {
    if (e) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, en);
  if (en) await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }));
}

export async function installShift(page: Page, o: ShiftOpts = {}): Promise<Call[]> {
  const calls: Call[] = [];
  let view = structuredClone(o.view ?? VIEW);
  await installGeneratorMock(page, { perms: ['system.configure', 'reports.shift'], count: 0, modules: { tickets: false, shift: true } as unknown as { tickets: boolean } });
  await lang(page, !!o.en);
  await page.route('**/api/v1/shift-handovers/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.method() === 'GET' ? null : req.postDataJSON();
    if (req.method() !== 'GET') calls.push({ method: req.method(), path: p, body });
    if (p === 'shift-handovers/pending') return json(route, { enabled: true, pending: false, latest_id: null });
    if (p === 'shift-handovers/settings') return json(route, { values: { enabled: true, default_hours: 12, keep_days: 365 }, ranges: { hours: [8, 12, 24], keep_days: { default: 365, min: 30, max: 1095 } } });
    if (p === 'shift-handovers/delivery/test') {
      if (o.test === 'limited') return err(route, 429, 'rate_limited', 'יותר מדי בדיקות. אפשר לנסות שוב מאוחר יותר.');
      const channel = (body as { channel: 'email' | 'whatsapp' }).channel;
      const bad = o.test === 'failed';
      return json(route, { status: bad ? 'failed' : 'sent', reason: bad ? 'connect' : null, channel, to: channel === 'email' ? 'd***@example.com' : null, at: '2026-10-12T09:20:00Z' });
    }
    if (p === 'shift-handovers/delivery') {
      if (req.method() === 'GET') return o.fail === 'load' ? err(route, 500, 'internal', 'שגיאה פנימית') : json(route, view);
      if (o.fail === 'save') return err(route, 422, 'setup_incomplete', 'ההגדרה לא הושלמה.', { fields: ['email_not_configured'] });
      const r = sharedSave({ ...view.config }, body as Parameters<typeof sharedSave>[1], ['email_users', 'whatsapp_users']);
      if (r.refused.length) return json(route, { ...MOVED, details: { fields: r.refused } }, 409);
      view = { ...view, problems: [], config: { ...view.config, ...r.save } };
      return json(route, view);
    }
    return err(route, 404, 'not_found', 'הפריט לא נמצא.');
  });
  return calls;
}

// ---------------------------------------------------------------- the camera viewing report in the monthly delivery card

const SECS = ['summary', 'tickets', 'energy'];
const SETTINGS = {
  settings: { doors: { before_s: 30, after_s: 10, min_open_s: 2, pairs: [] },
    waste: { empty_after_min: 20, min_waste_min: 30, night_min_min: 60, energy_factor: 1.5, energy_min_kwh: 1, baseline_weeks: 4, baseline_min_coverage: 0.8, domains: ['light'], night_from: '22:00', night_to: '06:00' },
    generator: { min_run_s: 60 }, report: { sections: SECS, generator_runs: 'report_readers' } },
  switches: { 'insights.doors.enabled': false, 'insights.waste.enabled': false, 'reports.building.enabled': true }, can_switch: true, sections: SECS, domains: ['light'],
};
const person = (id: string, name: string, o: Partial<DeliveryRecipient> = {}): DeliveryRecipient => ({ id, name, reach: 'ok', email_reach: 'ok', email_hint: `${id[0]}***@example.com`, roles: ['מנהל מערכת'], ...o });
const READERS = [person('dana', 'דנה כהן'), person('yossi', 'יוסי לוי'), person('avi', 'אבי ביטון', { email_reach: 'no_address', email_hint: null }), person('maya', 'מיכל אברהמי־רוזנצווייג')];
export const viewingBase = (): DeliveryAnswer => ({
  config: { enabled: false, enabled_at: null, dom: 1, at: '08:00', lang: 'he', email: false, whatsapp: false, users: [], email_users: [], attach_pdf: true, attach_certificate: false },
  problems: ['no_channel'], email_ready: true, recipients: [person('dana', 'דנה כהן')], ineligible: 6, held_sections: [], planned_month: null, last: null, log: [], last_test: null, addresses: [], next_send: null,
  can_enable: true, me_email: 'd***@example.com', certificate_available: false, can_certificate: true,
  viewing: { enabled: false, users: [], problems: ['viewing_no_recipients'], recipients: READERS, ineligible: 5, last: null, last_test: null, next_send: null },
});
export const viewingRunning = (): DeliveryAnswer => {
  const v = viewingBase();
  const at = '2026-10-01T05:00:20Z';
  const r = { month: '2026-09', channel: 'email' as const, recipient_kind: 'user' as const, at, late: false, attempts: 1 };
  return { ...v, config: { ...v.config, enabled: true, email_users: ['dana'] }, problems: [], next_send: '2026-11-01T06:00:00Z', last: { month: '2026-09', counts: { sent: 1 }, unknown: 0 },
    viewing: { ...v.viewing!, enabled: true, users: ['dana', 'yossi', 'maya'], problems: [], last: { month: '2026-09', counts: { sent: 2, skipped: 1 }, unknown: 0 }, next_send: '2026-11-01T06:00:00Z',
      last_test: { status: 'sent', reason: null, attached: true, month: '2026-08', to: 'd***@example.com', at: '2026-09-20T09:00:00Z', by: 'דנה כהן' } },
    log: [{ ...r, id: '1', document: 'viewing', recipient: 'דנה כהן', status: 'sent', reason: null, retryable: false }, { ...r, id: '2', document: 'viewing', recipient: 'יוסי לוי', status: 'sent', reason: null, retryable: false },
      { ...r, id: '3', document: 'viewing', recipient: 'מיכל אברהמי־רוזנצווייג', status: 'skipped', reason: 'viewing_not_permitted', retryable: true }, { ...r, id: '4', document: 'building', recipient: 'דנה כהן', status: 'sent', reason: null, retryable: false }] };
};

export interface ViewingOpts { en?: boolean; view?: DeliveryAnswer; refuse?: string }

export async function installViewing(page: Page, o: ViewingOpts = {}): Promise<Call[]> {
  const calls: Call[] = [];
  let view = structuredClone(o.view ?? viewingBase());
  await installGeneratorMock(page, { perms: ['system.configure', 'reports.building', 'insights.read', 'insights.manage', 'audit.read'], count: 0 });
  await lang(page, !!o.en);
  await page.route('**/api/v1/insights/**', (route) => json(route, route.request().url().includes('insights/status') ? { doors: false, waste: false, report: true } : SETTINGS));
  await page.route('**/api/v1/reports/building/delivery**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.method() === 'GET' ? null : req.postDataJSON();
    if (req.method() !== 'GET') calls.push({ method: req.method(), path: p, body });
    if (p.endsWith('/test')) {
      if (o.refuse) return err(route, 422, o.refuse, 'לא');
      const ans = { status: 'sent', reason: null, attached: true, month: '2026-09', to: 'd***@example.com', at: '2026-10-12T09:00:00Z' };
      view = { ...view, viewing: { ...view.viewing!, last_test: { ...ans, by: 'דנה כהן' } } };
      return json(route, ans);
    }
    if (req.method() === 'PATCH') {
      const r = sharedSave({ ...view.config, viewing: view.viewing!.enabled, viewing_users: view.viewing!.users }, body as Parameters<typeof sharedSave>[1], ['users', 'email_users', 'viewing_users']);
      if (r.refused.length) return json(route, { ...MOVED, details: { fields: r.refused } }, 409);
      const { viewing, viewing_users, ...config } = r.save as { viewing?: boolean; viewing_users?: string[] };
      const c = { viewing, viewing_users };
      view = { ...view, config: { ...view.config, ...config } };
      const v = { ...view.viewing! };
      if (c.viewing_users) Object.assign(v, { users: c.viewing_users, problems: c.viewing_users.length ? [] : ['viewing_no_recipients'] });
      if (c.viewing === true && v.problems.length) return err(route, 422, 'setup_incomplete', 'ההגדרה לא הושלמה.', { fields: v.problems });
      if (c.viewing !== undefined) Object.assign(v, { enabled: c.viewing, next_send: c.viewing ? '2026-11-01T06:00:00Z' : null });
      view = { ...view, viewing: v };
    }
    return json(route, view);
  });
  return calls;
}
