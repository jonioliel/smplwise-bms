import { test, expect, type Page, type Route } from '@playwright/test';
import { groupDoc } from './shared-rows-mock';
import { MOVED, sharedSave } from './shared-edit-mock';

// CR-INSIGHT215 evidence + layout: סקירה ודוחות (the building report, doors, waste) and Settings › תשתיות › תובנות ודוחות from the REAL build against a
// mocked backend (fake, deterministic data only; the wire contract of routers/insights.py).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-insights.spec.ts --project=desktop
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string, msg: string, details: Record<string, unknown> = {}) =>
  json(route, { code, user_message: msg, retryable: false, correlation_id: 'mock', details }, status);
/** LOST-EDITS-REST-2830: what the delivery card saved - only what was changed, each with the value it had. */
const deliverySaves = (m: { calls: { method: string; path: string; body: unknown }[] }) => m.calls.filter((c) => c.method === 'PATCH' && c.path === 'reports/building/delivery').map((c) => c.body);
const url = (hash: string, scheme: 'light' | 'dark' = 'light') => `/?design=a&skin=classic&scheme=${scheme}#${hash}`;

const ALL = ['reports.building', 'insights.read', 'insights.manage', 'system.configure', 'energy.view', 'devices.read', 'generator.view', 'events.read'];
const NOW = Date.parse('2026-10-23T10:00:00Z');
const at = (minAgo: number) => new Date(NOW - minAgo * 60_000).toISOString();

const SECS = ['summary', 'tickets', 'costs', 'energy', 'water', 'elevators', 'generator', 'temperature', 'doors', 'incidents', 'cameras', 'uptime', 'recording', 'waste'];
const model = (o: { lang?: string; month?: string; omitted?: { section: string; reason: string }[]; empty?: boolean; recording?: Record<string, unknown>; uptime?: Record<string, unknown>;
  cameras?: Record<string, unknown> } = {}) => {
  const omitted = o.omitted ?? [{ section: 'elevators', reason: 'module_off' }, { section: 'cameras', reason: 'not_permitted' }];
  const off = new Set(omitted.map((x) => x.section));
  const data: Record<string, unknown> = {
    summary: [{ section: 'tickets', title: 'בקשות שירות', text: '42 נפתחו' }],
    tickets: { opened: o.empty ? 0 : 42, closed: o.empty ? 0 : 38, open_end: o.empty ? 0 : 6, overdue: 2, median_close_h: 43.2, by_department: o.empty ? [] : [{ name: 'אחזקה', opened: 21, closed: 19 }, { name: 'חשמל', opened: 9, closed: 9 }], oldest_open: [{ number: 118, department: 'אחזקה', age_days: 12 }], truncated: false },
    energy: o.empty ? { available: false, meters: [] } : { available: true, meters: [{ name: 'מונה ראשי', kwh: 18420, prev_kwh: 19600, last_year_kwh: 17100, coverage: 1 }], total_kwh: 18420, prev_total_kwh: 19600, change_pct: -6 },
    elevators: { items: [], down_min: 0 },
    generator: { alerts: true, devices: [{ name: 'גנרטור ראשי', critical: 0, alert: 2, info: 1, total: 3, top: [] }], total: 3, critical: 0,
      runs: { devices: [{ name: 'גנרטור ראשי', runs: 4, hours: 6.5, longest_min: 140, meter_hours: 6.4 }], runs: 4, hours: 6.5, min_run_s: 60 } },
    temperature: { units: [{ name: 'חדר שרתים', alarms: 3, warnings: 1, out_min: 160, offline: 0 }], alarms: 3, out_min: 160 },
    doors: { configured: true, total: { openings: 412, explained: 406, unexplained: 4, unverifiable: 2 }, ranking: [], doors: [{ name: 'דלת אחורית', openings: 64, unexplained: 3, unverifiable: 0 }, { name: 'יציאה לגג', openings: 38, unexplained: 0, unverifiable: 2 }] },
    cameras: { events: 1284, minutes: 90, top: [{ name: 'לובי', count: 311, minutes: 40 }] },
    // MONTHLY-REPORT-EMAIL-2650: the 2.64.0 sections
    costs: { totals: [{ currency: 'ILS', approved_minor: 1840000, pending_minor: 245000, claims: 14, tickets: 11, labor_minor: 920000, parts_minor: 610000, travel_minor: 120000, other_minor: 190000 }],
      departments: [{ name: 'אחזקה', currency: 'ILS', approved_minor: 1210000, pending_minor: 245000, claims: 9 }, { name: 'חשמל', currency: 'ILS', approved_minor: 630000, pending_minor: 0, claims: 5 }], claims: 14 },
    water: { available: true, meters: [{ name: 'מונה ראשי', m3: 412.6, prev_m3: 398.1, last_year_m3: 455.2, coverage: 100 }], total_m3: 412.6, prev_total_m3: 398.1, change_pct: 3.6,
      daily: Array.from({ length: 30 }, (_, i) => ({ date: `2026-09-${String(i + 1).padStart(2, '0')}`, m3: 12 + ((i * 7) % 9) })), alerts: 2, alarms: 1, alert_kinds: [{ kind: 'night_flow', count: 1 }, { kind: 'burst', count: 1 }] },
    incidents: { opened: 7, closed: 6, open_end: 1, median_ack_min: 4, median_close_min: 52, by_source: [{ source: 'alarm', count: 4 }, { source: 'event', count: 3 }], by_floor: [{ name: 'קומת קרקע', count: 4 }, { name: null, count: 3 }] },
    uptime: { cameras: 24, full: 21, avg_pct: 99.86, outages: 5, down_min: 610, lowest: [{ name: 'חניון מזרח', pct: 98.7, outages: 3, down_min: 560 }, { name: 'יציאה לגג', pct: 99.88, outages: 1, down_min: 50 }],
      recorders: [{ name: 'מקליט ראשי', pct: 100, outages: 0, down_min: 0 }], wait_min: { camera: 2, recorder: 7 } },
    // REPORTS-FLAKES-2641: the recording proof (recording_proof.month_summary)
    recording: { month: '2026-09', timezone: 'Asia/Jerusalem', first_day: '2026-09-01', last_day: '2026-09-30', required_days: 14, gap_min: 30,
      cameras: [
        { id: 'c1', name: 'חניון מזרח', days_checked: 30, days_ok: 28, days_gap: 2, days_unknown: 0, recorded_s: 2_541_600, gap_s: 27_000, gaps: 3, longest_gap_s: 14_400, days_kept_min: 16.2, days_kept_last: 17, target_days: 14, below_days: 0, events_days: 0 },
        { id: 'c2', name: 'יציאה לגג', days_checked: 29, days_ok: 29, days_gap: 0, days_unknown: 0, recorded_s: 2_505_600, gap_s: 0, gaps: 0, longest_gap_s: 0, days_kept_min: 11.5, days_kept_last: 12.8, target_days: 14, below_days: 6, events_days: 0 },
        { id: 'c3', name: 'לובי', days_checked: 30, days_ok: 30, days_gap: 0, days_unknown: 0, recorded_s: 2_592_000, gap_s: 0, gaps: 0, longest_gap_s: 0, days_kept_min: 18, days_kept_last: 18.4, target_days: 14, below_days: 0, events_days: 0 }],
      totals: { cameras: 3, days: 30, gaps: 3, gap_s: 27_000, below: 1, unknown_days: 1, clean: false, events_days: 0, filling: 0 } },
    waste: { minutes: { empty_room: 1110, after_hours: 850 }, top: [{ key: 'a', kind: 'empty_room', name: 'מזגן', area: 'חדר ישיבות', floor: 'קומה 2', domain: 'climate', minutes: 165, segments: 1, longest_min: 165, first_at: at(900), last_at: at(735) }], anomalies: 1, anomaly_top: [{ key: 'n', kind: 'energy', name: 'מונה ראשי', night: '2026-10-20', from: at(3000), to: at(2600), kwh: 14.2, baseline_kwh: 8.1, ratio: 1.75, baseline_nights: 4 }] },
  };
  if (o.uptime) (data as Record<string, unknown>).uptime = o.uptime;
  if (o.cameras) (data as Record<string, unknown>).cameras = o.cameras;
  if (o.recording) {
    const rec = data.recording as { totals: object; cameras: { gaps: number; events_days: number }[] };
    Object.assign(rec.totals, o.recording);
    rec.cameras[0].gaps = 0;
    rec.cameras[0].events_days = Number(o.recording.events_days ?? 0);
  }
  const shown = SECS.filter((s) => !off.has(s));
  for (const s of off) delete data[s];
  if (o.empty) return { v: 1, lang: o.lang ?? 'he', month: o.month ?? '2026-09', zone: 'Asia/Jerusalem', from: 0, to: 1, generated: Math.floor(NOW / 1000), sections: [], omitted: [], data: {}, digest: 'e', filename: 'f.pdf' };
  return { v: 1, lang: o.lang ?? 'he', month: o.month ?? '2026-09', zone: 'Asia/Jerusalem', from: 0, to: 1, generated: Math.floor(NOW / 1000), sections: shown, omitted, data, digest: 'abc', filename: `building-report-${o.month ?? '2026-09'}.pdf` };
};

const door = (name: string, floor: string | null, area: string | null, o: Partial<Record<string, unknown>> = {}) => ({
  key: name, name, area, floor, openings: 100, explained: 98, unexplained: 1, unverifiable: 1, judgeable: true, items_more: 0,
  by_reason: { lock: 90, unlocked: 0, command: 5, rex: 3, window: 0 },
  items: [{ at: at(120), duration_s: 48, open_at_end: false, verdict: 'unexplained', why: null }, { at: at(900), duration_s: 62, open_at_end: false, verdict: 'unverifiable', why: 'lock_unknown' }], ...o,
});
const DOORS = {
  from: at(10000), to: at(0), window: { before_s: 30, after_s: 10 }, configured: true,
  doors: [door('דלת אחורית', 'קומת קרקע', 'אחורי'), door('יציאה לגג', 'גג', 'גג', { items: [] , unexplained: 0, unverifiable: 0 })],
  total: { openings: 200, explained: 196, unexplained: 2, unverifiable: 2 }, ranking: [],
};
const WASTE = {
  from: at(10000), to: at(0), zone: 'Asia/Jerusalem', night: { from: '22:00', to: '06:00' },
  devices: { items: [
    { key: 'a', kind: 'empty_room', name: 'מזגן', area: 'חדר ישיבות', floor: 'קומה 2', domain: 'climate', minutes: 165, segments: 1, longest_min: 165, first_at: at(900), last_at: at(735) },
    { key: 'b', kind: 'after_hours', name: 'תאורה', area: 'משרדים', floor: 'קומה 1', domain: 'light', minutes: 460, segments: 1, longest_min: 460, first_at: at(1800), last_at: at(1340) },
  ], items_more: 0, judged: 9, truncated: false, minutes: { empty_room: 165, after_hours: 460 } },
  energy: { available: true, meters: 1, items: [{ key: 'n', kind: 'energy', name: 'מונה ראשי', night: '2026-10-20', from: at(3000), to: at(2600), kwh: 14.2, baseline_kwh: 8.1, ratio: 1.75, baseline_nights: 4 }, { key: 'm', kind: 'energy', name: 'מונה ראשי', night: '2026-10-21', from: at(1500), to: at(1100), kwh: 9.1, baseline_kwh: 8.4, ratio: 1.1, baseline_nights: 4 }] },
};
const SETTINGS = {
  settings: { doors: { before_s: 30, after_s: 10, min_open_s: 2, pairs: [{ sensor_entity_id: 'binary_sensor.back', lock_entity_id: 'lock.back', rex_entity_ids: ['binary_sensor.back_exit'], invert: false }] },
    waste: { empty_after_min: 20, min_waste_min: 30, night_min_min: 60, energy_factor: 1.5, energy_min_kwh: 1, baseline_weeks: 4, baseline_min_coverage: 0.8, domains: ['light', 'climate'], night_from: '22:00', night_to: '06:00' },
    generator: { min_run_s: 60 },
    report: { sections: SECS, generator_runs: 'report_readers' } },
  switches: { 'insights.doors.enabled': true, 'insights.waste.enabled': false, 'reports.building.enabled': true }, can_switch: true, sections: SECS, domains: ['light', 'climate', 'fan', 'switch'],
};
const ent = (entity_id: string, name: string, domain: string, extra: Record<string, unknown> = {}) => ({ entity_id, name, original_name: name, domain, device_class: null, area_name: null, ...extra });
const ENTITIES = [ent('binary_sensor.back', 'דלת אחורית', 'binary_sensor', { device_class: 'door' }), ent('lock.back', 'מנעול אחורי', 'lock'), ent('binary_sensor.back_exit', 'לחצן אחורי', 'binary_sensor')];

interface Mock { calls: { method: string; path: string; body: unknown }[]; }
interface MockOpts { canEnable?: boolean; emailReady?: boolean; status?: Record<string, boolean>; report?: 'ok' | 'empty' | 'error' | 'off' | 'slow'; doors?: 'ok' | 'empty' | 'off'; saveError?: boolean; pdf?: number; perms?: string[];
  enabled?: boolean; log?: boolean | 'more'; testAnswer?: 'sent' | 'text' | 'failed' | 'rate'; held?: boolean; unknown?: number; omitted?: { section: string; reason: string }[];
  /** PROOF-FIX-2641: other totals of the recording section */
  recording?: Record<string, unknown>;
  /** REPORT-UPTIME-2650: another availability section */
  uptime?: Record<string, unknown>;
  /** REPORT-MORE-2670: another camera and recording health section */
  cameras?: Record<string, unknown>;
  /** re-review M3: the build has the recording certificate; the caller may turn its switch on (reports.building) */
  cert?: boolean; canCert?: boolean }

async function install(page: Page, o: MockOpts = {}): Promise<Mock> {
  const mock: Mock = { calls: [] };
  const perms = o.perms ?? ALL;
  // NIGHTLY-2331: the page clock is the fixtures' instant (23.10.2026). The report opens on the PREVIOUS month of the page clock, so with
  // a real clock the month-picker expectations (2026-09 -> 2026-08) held only during October and broke on 1.11. Timers still run.
  await page.clock.setFixedTime(NOW);
  // the scheduled delivery: a small stateful fake of routers/insights.py (setup is complete once a channel is chosen and, for WhatsApp, a recipient)
  const del = { enabled: false, enabled_at: null as string | null, dom: 1, at: '08:00', lang: 'he', email: false, whatsapp: false, users: [] as string[],
    email_users: [] as string[], attach_pdf: true, attach_certificate: false };
  if (o.enabled) Object.assign(del, { enabled: true, enabled_at: '2026-09-15T08:00:00Z', email: true, dom: 5, at: '09:30', email_users: ['u1'] });
  // MONTHLY-REPORT-EMAIL-2650: the delivery log (masked addresses, a person by name), the last test, the next send
  const log = o.log ? [
    { id: 'l1', month: '2026-09', channel: 'email', recipient: 'b***@example.com', recipient_kind: 'address', status: 'sent', reason: null, attempts: 1, at: '2026-10-01T05:00:12Z', retryable: false, late: false },
    { id: 'l2', month: '2026-09', channel: 'email', recipient: 'דנה', recipient_kind: 'user', status: 'sent', reason: 'pdf_too_large', attempts: 1, at: '2026-10-01T05:00:14Z', retryable: false, late: false },
    { id: 'l3', month: '2026-09', channel: 'email', recipient: 'm***@example.com', recipient_kind: 'address', status: 'failed', reason: 'auth', attempts: 4, at: '2026-10-01T06:25:40Z', retryable: true, late: false },
    { id: 'l4', month: '2026-09', channel: 'whatsapp', recipient: 'רון', recipient_kind: 'user', status: 'skipped', reason: 'no_consent', attempts: 0, at: '2026-10-01T05:00:15Z', retryable: true, late: false },
    // review 7 / 10: a row being sent this moment, a month sent late, a row that may have arrived
    ...(o.log === 'more' ? [
      { id: 'l5', month: '2026-09', channel: 'email', recipient: 'ש***@example.com', recipient_kind: 'address', status: 'failed', reason: 'claimed', attempts: 0, at: '2026-10-01T05:00:16Z', retryable: false, late: false },
      { id: 'l6', month: '2026-08', channel: 'email', recipient: 'b***@example.com', recipient_kind: 'address', status: 'sent', reason: null, attempts: 1, at: '2026-10-02T05:00:12Z', retryable: false, late: true },
      { id: 'l7', month: '2026-09', channel: 'email', recipient: 'דנה', recipient_kind: 'user', status: 'retry', reason: 'restart_before_send', attempts: 1, at: '2026-10-01T05:20:00Z', retryable: false, late: false },
    ] : []),
  ] : [];
  let held = o.held ? ['costs', 'water', 'incidents', 'uptime'] : [];
  let lastTest: Record<string, unknown> | null = null;
  const delView = () => {
    const problems: string[] = [];
    const mail = del.email || del.email_users.length > 0;
    if (!mail && !del.whatsapp) problems.push('no_channel');
    if (mail && o.emailReady === false) problems.push('email_not_configured');
    if (del.whatsapp && !del.users.length) problems.push('no_recipients');
    return { config: { ...del }, problems, email_ready: o.emailReady !== false, can_enable: o.canEnable !== false, planned_month: null,
      last: o.log ? { month: '2026-09', counts: { sent: 2, failed: 1, skipped: 1 }, unknown: o.unknown ?? 0 } : null,
      // review 6: the server lists only the report readers (and people already chosen); the others are a count
      recipients: [
        { id: 'u1', name: 'דנה', reach: 'ok', email_reach: 'ok', email_hint: 'd***@example.com', roles: ['מנהל אתר'] },
        { id: 'u3', name: 'רון', reach: 'no_consent', email_reach: 'no_address', email_hint: null, roles: ['מנהל אחזקה', 'צופה'] },
      ],
      ineligible: 1, held_sections: [...held],
      log: log.map((r) => ({ ...r })), last_test: lastTest, addresses: [{ key: 'k1', hint: 'b***@example.com' }, { key: 'k2', hint: 'm***@example.com' }],
      next_send: del.enabled ? '2026-11-05T07:30:00Z' : null, me_email: 'd***@example.com', certificate_available: o.cert === true, can_certificate: o.canCert !== false };
  };
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    let body: unknown = null;
    if (method !== 'GET') { try { body = req.postDataJSON(); } catch { body = null; } }
    if (p === 'me') return json(route, { user: { id: 'u1', username: 'sam', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'me/prefs') return json(route, { prefs: { 'nav.order': [] }, stored: [], updated_at: null });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'tickets.enabled': 'true' }, can_edit: false });
    if (p.startsWith('notifications')) return json(route, { unread: 0, items: [] });
    if (p === 'energy/meters') return json(route, { items: [], stale_after_minutes: 60 });
    if (p === 'devices/tree') return json(route, { floors: [], unassigned: { area_id: 'unassigned', name: 'ללא שיוך' }, scoped: false, can_bulk: false });
    if (p.startsWith('ha/entities')) return json(route, { entities: ENTITIES, domains: {}, areas: [], sync: {}, can_control: false });
    if (!p.startsWith('insights/') && !p.startsWith('reports/')) return err(route, 404, 'not_found', 'לא נמצא');
    mock.calls.push({ method, path: p + u.search, body });
    if (p === 'insights/status') return json(route, o.status ?? { doors: true, waste: true, report: true });
    if (p === 'insights/settings') {
      if (method === 'PATCH' && o.saveError) return err(route, 422, 'validation', 'ערך לא תקין.', { fields: ['waste.min_waste_min'] });
      if (method === 'PUT') {
        const b = body as { switches?: Record<string, boolean> };
        return json(route, { ...SETTINGS, switches: { ...SETTINGS.switches, ...(b.switches ?? {}) } });
      }
      if (method === 'PATCH') { // LOST-EDITS-REST-B-2830: only what the page changed, and always the sections
        const { changes } = body as { changes: Record<string, unknown> };
        if ('report.sections' in changes) held = []; // review 2: the choice now covers every section
        return json(route, { ...SETTINGS, settings: groupDoc(SETTINGS.settings, changes) });
      }
      return json(route, SETTINGS);
    }
    if (p === 'reports/building/delivery/test') {
      if (o.testAnswer === 'rate') return err(route, 429, 'rate_limited', 'יותר מדי בדיקות.');
      const b = body as { to?: string };
      const to = b.to === 'k2' ? 'm***@example.com' : b.to === 'k1' ? 'b***@example.com' : 'd***@example.com';
      const ans = { status: o.testAnswer === 'failed' ? 'failed' : 'sent', reason: o.testAnswer === 'failed' ? 'auth' : o.testAnswer === 'text' ? 'pdf_unavailable' : null,
        attached: !o.testAnswer || o.testAnswer === 'sent', month: '2026-09', to, at: '2026-10-23T10:00:00Z' };
      lastTest = { ...ans, by: 'דנה' };
      return json(route, ans);
    }
    if (p === 'reports/building/delivery/retry') {
      if (!del.enabled) return err(route, 409, 'delivery_off', 'השליחה החודשית כבויה.');
      let n = 0;
      for (const r of log) if (r.retryable && r.month === (body as { month: string }).month) { r.status = 'retry'; r.reason = 'manual_retry'; r.attempts = 0; r.retryable = false; n += 1; }
      return json(route, { ...delView(), queued: n });
    }
    if (p === 'reports/building/delivery') {
      if (method === 'PATCH') {
        const r = sharedSave(del, body as Parameters<typeof sharedSave>[1], ['users', 'email_users']);
        if (r.refused.length) return json(route, { ...MOVED, details: { fields: r.refused } }, 409);
        Object.assign(del, r.save);
        del.whatsapp = del.users.length > 0;
      }
      if (method === 'PUT') {
        const b = body as { config?: Partial<typeof del>; enabled?: boolean };
        Object.assign(del, b.config ?? {});
        if (b.enabled === true) {
          const problems = delView().problems;
          if (problems.length) return err(route, 422, 'setup_incomplete', 'ההגדרה לא הושלמה.', { fields: problems });
          del.enabled = true;
          del.enabled_at = '2026-10-23T10:00:00Z';
        } else if (b.enabled === false) del.enabled = false;
      }
      return json(route, delView());
    }
    if (p === 'insights/doors') return o.doors === 'off' ? err(route, 404, 'not_found', 'הפריט לא נמצא.') : json(route, o.doors === 'empty' ? { ...DOORS, doors: DOORS.doors.map((d) => ({ ...d, items: [], unexplained: 0, unverifiable: 0 })), total: { ...DOORS.total, unexplained: 0, unverifiable: 0 } } : DOORS);
    if (p === 'insights/waste') return json(route, WASTE);
    if (p === 'reports/building/preview') {
      if (o.report === 'off') return err(route, 404, 'not_found', 'הפריט לא נמצא.');
      if (o.report === 'error') return err(route, 500, 'internal', 'שגיאה');
      if (o.report === 'slow') await new Promise((r) => setTimeout(r, 1500));
      const lang = u.searchParams.get('lang') ?? 'he';
      return json(route, model({ lang, month: u.searchParams.get('month') ?? '2026-09', empty: o.report === 'empty', omitted: o.omitted, uptime: o.uptime, recording: o.recording, cameras: o.cameras }));
    }
    if (p === 'reports/building.pdf') {
      if (o.pdf) return err(route, o.pdf, 'pdf_render_failed', 'לא ניתן להפיק את הדוח כרגע.');
      return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': 'attachment; filename="building-report-2026-09.pdf"' }, body: '%PDF-1.4 fake' });
    }
    return err(route, 404, 'not_found', 'לא נמצא');
  });
  return mock;
}

test.describe('insights - the building report', () => {
  test('the generator section shows run counts and hours next to the alerts', async ({ page }) => {
    await install(page);
    await page.goto(url('/tickets/reports/building'));
    const runs = page.locator('[data-sec="generator"] [data-gen-runs]');
    await expect(runs).toBeVisible();
    await expect(runs).toContainText('4');
    await expect(runs).toContainText('6.5');
    await expect(page.locator('[data-sec="generator"] [data-gen-alerts]')).toBeVisible();
  });

  test('REPORTS-FLAKES-2641: an English report on a Hebrew page speaks English, and Hebrew again after switching back', async ({ page }) => {
    await install(page);
    await page.goto(url('/tickets/reports/building'));
    const doc = page.locator('[data-report-doc]');
    const heads = page.locator('[data-sec="recording"] th');
    await expect(doc).toHaveAttribute('data-lang', 'he');
    await expect(heads.first()).toHaveText('מצלמה');
    await page.locator('[data-lang="en"]').click();
    await expect(doc).toHaveAttribute('data-lang', 'en');
    await expect(heads.first()).toHaveText('Camera');
    await expect(page.locator('[data-sec="recording"]')).toContainText('Days kept');
    // every section's title and column heads, not only the new one's (the rows carry the building's own names)
    const words = await doc.evaluate((d) => {
      const out: string[] = [];
      const walk = (n: Element | ShadowRoot) => {
        for (const c of Array.from(n.children)) {
          if (c.matches('th, h2, h3, h4')) out.push((c.textContent ?? '').trim());
          if (c.shadowRoot) walk(c.shadowRoot);
          walk(c);
        }
      };
      walk(d);
      return out;
    });
    expect(words.length).toBeGreaterThan(20);
    expect(words.filter((w) => /[\u0590-\u05ff]/.test(w))).toEqual([]);
    // the longer English words stay inside the section too
    const cut = await page.locator('[data-sec="recording"]').evaluate((s) => {
      const o = s.getBoundingClientRect();
      let worst = 0;
      const walk = (n: Element | ShadowRoot) => {
        for (const c of Array.from(n.children)) {
          const r = c.getBoundingClientRect();
          if (r.width) worst = Math.max(worst, r.right - o.right, o.left - r.left);
          if (c.shadowRoot) walk(c.shadowRoot);
          walk(c);
        }
      };
      walk(s);
      return worst;
    });
    expect(cut).toBeLessThanOrEqual(1);
    await page.locator('[data-lang="he"]').click();
    await expect(heads.first()).toHaveText('מצלמה');
  });

  test('preview, picker, omitted list, language and PDF', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/tickets/reports/building'));
    const doc = page.locator('[data-report-doc]');
    await expect(doc).toBeVisible();
    await expect(page.locator('[data-kpis] .kpi')).toHaveCount(4);
    await expect(page.locator('h1[data-insight-title]')).toHaveText('דוחות בניין');
    // sections the server left out are listed with the reason, greyed in the picker, and not drawn
    await expect(page.locator('[data-omitted-row="elevators"]')).toContainText('המודול כבוי');
    await expect(page.locator('[data-omitted-row="cameras"]')).toContainText('אין הרשאה');
    await expect(page.locator('[data-pick-off="elevators"]')).toBeVisible();
    await expect(page.locator('[data-sec="elevators"]')).toHaveCount(0);
    await expect(page.locator('[data-sec="tickets"]')).toBeVisible();
    // unpicking a section hides it without a new request
    const before = m.calls.filter((c) => c.path.startsWith('reports/building/preview')).length;
    await page.locator('[data-pick="tickets"]').click();
    await expect(page.locator('[data-sec="tickets"]')).toHaveCount(0);
    expect(m.calls.filter((c) => c.path.startsWith('reports/building/preview')).length).toBe(before);
    // the previous month and the language reload the model
    await page.locator('[data-prev]').click();
    await expect.poll(() => m.calls.some((c) => c.path.includes('month=2026-08'))).toBe(true);
    await page.locator('[data-lang="en"]').click();
    await expect(doc).toHaveAttribute('dir', 'ltr');
    // the PDF asks for the picked sections only
    const dl = page.waitForEvent('download');
    await page.locator('[data-download]').click();
    expect((await dl).suggestedFilename()).toContain('building-report');
    const pdf = m.calls.find((c) => c.path.startsWith('reports/building.pdf'));
    expect(pdf?.path).toContain('lang=en');
    expect(decodeURIComponent(pdf?.path ?? '')).not.toContain('tickets');
  });

  test('empty, error, switched off', async ({ page }) => {
    await install(page, { report: 'empty' });
    await page.goto(url('/tickets/reports/building'));
    await expect(page.locator('[data-state="empty"]')).toBeVisible();
    await expect(page.locator('[data-download]')).toBeDisabled();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { report: 'error' });
    await page.reload();
    await expect(page.locator('[data-state="error"]')).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { report: 'off', status: { doors: true, waste: true, report: true } });
    await page.reload();
    await expect(page.locator('[data-state="off"]')).toBeVisible();
  });

  test('a failed PDF keeps the report on screen and offers a retry', async ({ page }) => {
    await install(page, { pdf: 503 });
    await page.goto(url('/tickets/reports/building'));
    await expect(page.locator('[data-report-doc]')).toBeVisible();
    await page.locator('[data-download]').click();
    await expect(page.locator('[data-state="pdf-error"]')).toBeVisible();
    await expect(page.locator('[data-report-doc]')).toBeVisible();
    await expect(page.locator('[data-pdf-retry]')).toBeVisible();
  });

  test('loading skeleton', async ({ page }) => {
    await install(page, { report: 'slow' });
    await page.goto(url('/tickets/reports/building'));
    await expect(page.locator('[data-state="loading"]')).toBeVisible();
  });
});

test.describe('insights - doors and waste', () => {
  test('doors: verdict filters, tree, timeline, explained evidence', async ({ page }) => {
    await install(page);
    await page.goto(url('/tickets/reports/doors'));
    await expect(page.locator('[data-kpis] .kpi')).toHaveCount(4);
    await expect(page.locator('[data-door-row="unexplained"]')).toHaveCount(1);
    await expect(page.locator('[data-door-row="unverifiable"]')).toHaveCount(0);
    await page.locator('[data-kpi="all"]').click();
    await expect(page.locator('[data-door-row]')).toHaveCount(2);
    await page.locator('[data-door-row="unexplained"]').click();
    await expect(page.locator('.tl')).toBeVisible();
    await expect(page.locator('.evs .ev')).toHaveCount(4);
    await page.locator('[data-kpi="explained"]').click();
    await expect(page.locator('[data-door-explained]')).toHaveCount(2);
    await expect(page.locator('[data-door-explained]').first()).toContainText('מנעול נפתח');
    // the floors tree narrows the list (below 900px the tree column is hidden by design and the phone picker takes its place)
    await page.locator('[data-kpi="all"]').click();
    await expect(page.locator('[data-door-row]')).toHaveCount(2);
    const roof = page.locator('sw-place-tree [aria-current], sw-place-tree button').filter({ hasText: 'גג' }).first();
    if (await roof.isVisible()) await roof.click();
    else await page.locator('[data-place-select] select').selectOption('floor:גג');
    await expect(page.locator('[data-door-row]')).toHaveCount(0);
    await expect(page.locator('[data-state="empty"]')).toBeVisible();
  });

  test('doors: switched off answers the screen-unavailable state', async ({ page }) => {
    await install(page, { doors: 'off' });
    await page.goto(url('/tickets/reports/doors'));
    await expect(page.locator('[data-state="off"]')).toBeVisible();
  });

  test('waste: rows, kind filter, night chart', async ({ page }) => {
    await install(page);
    await page.goto(url('/tickets/reports/waste'));
    await expect(page.locator('[data-waste-row]')).toHaveCount(2);
    await expect(page.locator('[data-night] .bars .col')).toHaveCount(2);
    await page.locator('[data-kpi="empty_room"]').click();
    await expect(page.locator('[data-waste-row]')).toHaveCount(1);
    await expect(page.locator('[data-waste-row]')).toContainText('חדר ריק');
  });
});

test('MONTHLY-REPORT-EMAIL-2650: the preview draws water, incidents, costs and availability in the shared table', async ({ page }) => {
  await install(page);
  await page.goto(url('/tickets/reports/building'));
  const doc = page.locator('[data-report-doc]');
  await expect(doc).toBeVisible();
  await expect(doc.locator('[data-sec="water"] [data-preview-table="water"]')).toContainText('412.6');
  await expect(doc.locator('[data-sec="water"] [data-preview-table="water-alerts"]')).toContainText('זרימה חריגה פתאומית');
  await expect(doc.locator('[data-sec="incidents"]')).toContainText('מערכת האזעקה');
  await expect(doc.locator('[data-sec="incidents"] [data-preview-table="incident-floors"]')).toContainText('כל האתר');
  await expect(doc.locator('[data-sec="costs"] [data-preview-table="costs"]')).toContainText('₪18,400');
  await expect(doc.locator('[data-sec="uptime"] [data-preview-table="uptime-cameras"]')).toContainText('98.7%');
  // REPORT-UPTIME-2650: the waiting times that are set, as the server sent them
  await expect(doc.locator('[data-sec="uptime"] [data-up-note]')).toContainText('2 דק׳ למצלמה ו־7 דק׳ למקליט');
});

// REPORT-UPTIME-2650: the numbers of tests/test_report_uptime_2650.py (three recorders, one of them down for two days), as the PDF says them
test('REPORT-UPTIME-2650: a recorder that was down takes its cameras along; the note says the waiting times that are set', async ({ page }, info) => {
  const lost = (name: string) => ({ name, pct: 93.33, outages: 1, down_min: 2880 });
  const uptime = { cameras: 12, full: 8, avg_pct: 97.78, outages: 1, down_min: 11520, measured_from: null, lowest: [1, 2, 3, 4].map((i) => lost(`מקליט ב ${i}`)),
    recorders: [lost('מקליט ב'), { name: 'מקליט א', pct: 100, outages: 0, down_min: 0 }, { name: 'מקליט ג', pct: 100, outages: 0, down_min: 0 }], wait_min: { camera: 1.5, recorder: 5 } as { camera: number; recorder: number | null } };
  await install(page, { uptime });
  await page.goto(url('/tickets/reports/building'));
  const sec = page.locator('[data-report-doc] [data-sec="uptime"]');
  for (const [lang, note] of [['he', '(כרגע 1.5 דק׳ למצלמה ו־5 דק׳ למקליט)'], ['en', '(now 1.5 min for a camera and 5 min for a recorder)']] as const) {
    if (lang === 'en') await page.locator('[data-lang="en"]').first().click();
    await expect(page.locator('[data-report-doc]')).toHaveAttribute('data-lang', lang);
    await expect(sec).toContainText('97.78%');
    await expect(sec.locator('[data-preview-table="uptime-cameras"]')).toContainText('93.33%');
    await expect(sec.locator('[data-preview-table="uptime-recorders"]')).toContainText('93.33%');
    await expect(sec.locator('[data-uptime-full]')).toHaveCount(0);
    await expect(sec.locator('[data-up-note]')).toContainText(note);
    await sec.scrollIntoViewIfNeeded();
    expect(await sec.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
    await sec.screenshot({ path: info.outputPath(`uptime-${lang}.png`) });
  }
  // the recorders' alerts are off: no waiting time of theirs, and the cameras' numbers may miss their outages
  uptime.wait_min.recorder = null;
  await page.reload();
  await expect(sec.locator('[data-up-note]')).toContainText(/התראות הניתוק של המקליטים כבויות|The recorder disconnection alerts are off/);
});

// REPORT-UPTIME-2650 (follow-up): the preview said "the whole month" also when the notifications reach back only to its 12th day
test('REPORT-UPTIME-2650: "the whole month" only when the whole month was measured, in the words of the PDF', async ({ page }) => {
  const up = { name: 'מקליט ראשי', pct: 100, outages: 0, down_min: 0 };
  const uptime: Record<string, unknown> = { cameras: 4, full: 4, avg_pct: 100, outages: 0, down_min: 0, measured_from: null, lowest: [], recorders: [up], wait_min: { camera: 2, recorder: 5 } };
  await install(page, { uptime });
  const sec = page.locator('[data-report-doc] [data-sec="uptime"]');
  const langs = [
    ['he', 'כל המצלמות והמקליטים היו זמינים לאורך כל החודש.', 'כל המצלמות והמקליטים היו זמינים מאז תחילת המדידה, 12.09.2026.', 'נמדד מ־12.09.2026'],
    ['en', 'Every camera and recorder was available for the whole month.', 'Every camera and recorder was available since the measurement began, 12.09.2026.', 'Measured from 12.09.2026'],
  ] as const;
  for (const [lang, whole, part, from] of langs) {
    for (const measured of [null, '2026-09-12T05:00:00Z']) {
      uptime.measured_from = measured;
      await page.goto('about:blank');
      await page.goto(url('/tickets/reports/building'));
      if (lang === 'en') await page.locator('[data-lang="en"]').first().click();
      await expect(page.locator('[data-report-doc]')).toHaveAttribute('data-lang', lang);
      await expect(sec.locator('[data-uptime-full]')).toHaveText(measured ? part : whole);
      if (measured) await expect(sec.locator('[data-measured="partial"]')).toHaveText(from);
      else await expect(sec.locator('[data-measured]')).toHaveCount(0);
    }
  }
});

// REPORT-UPTIME-2650 (review R1-2): with the recorders' alerts off nothing measured them, so the line speaks of the cameras (the PDF's words)
test('REPORT-UPTIME-2650: with the recorder alerts off the line of a month without an outage speaks of the cameras only', async ({ page }) => {
  const uptime: Record<string, unknown> = { cameras: 4, full: 4, avg_pct: 100, outages: 0, down_min: 0, measured_from: null, lowest: [], recorders: [], wait_min: { camera: 2, recorder: null } };
  await install(page, { uptime });
  const sec = page.locator('[data-report-doc] [data-sec="uptime"]');
  const langs = [
    ['he', 'כל המצלמות היו זמינות לאורך כל החודש.', 'כל המצלמות היו זמינות מאז תחילת המדידה, 12.09.2026.', 'התראות הניתוק של המקליטים כבויות'],
    ['en', 'Every camera was available for the whole month.', 'Every camera was available since the measurement began, 12.09.2026.', 'The recorder disconnection alerts are off'],
  ] as const;
  for (const [lang, whole, part, off] of langs) {
    for (const measured of [null, '2026-09-12T05:00:00Z']) {
      uptime.measured_from = measured;
      await page.goto('about:blank');
      await page.goto(url('/tickets/reports/building'));
      if (lang === 'en') await page.locator('[data-lang="en"]').first().click();
      await expect(page.locator('[data-report-doc]')).toHaveAttribute('data-lang', lang);
      await expect(sec.locator('[data-uptime-full]')).toHaveText(measured ? part : whole);
      await expect(sec.locator('[data-up-note]')).toContainText(off);
    }
  }
});

// REPORT-UPTIME-2650 (review R1-1): recorder rows of before the update to 2.64.1 were left out for the cameras - one line, only in such a month
test('REPORT-UPTIME-2650: one line says that rows of before the update were left out for the cameras, only when one was', async ({ page }, info) => {
  const up = { name: 'מקליט ראשי', pct: 99.99, outages: 1, down_min: 3 };
  const uptime: Record<string, unknown> = { cameras: 4, full: 4, avg_pct: 100, outages: 1, down_min: 0, measured_from: null, lowest: [], recorders: [up], wait_min: { camera: 2, recorder: 5 },
    spared: 1, upgrade_at: '2026-09-15T10:00:00Z' };
  await install(page, { uptime });
  await page.goto(url('/tickets/reports/building'));
  const sec = page.locator('[data-report-doc] [data-sec="uptime"]');
  const langs = [
    ['he', 'לפני עדכון המערכת ב־15.09.2026, התראות מידע על מקליטים והפסקות מקליט של פחות מ־5 דק׳ נספרו למקליט בלבד, לא למצלמות שלו.'],
    ['en', 'Before the system update on 15.09.2026, information notices about recorders and recorder breaks shorter than 5 minutes were counted for the recorder only, not for its cameras.'],
  ] as const;
  for (const [lang, said] of langs) {
    if (lang === 'en') await page.locator('[data-lang="en"]').first().click();
    await expect(page.locator('[data-report-doc]')).toHaveAttribute('data-lang', lang);
    await expect(sec.locator('[data-up-old]')).toHaveText(said);
    await expect(sec.locator('[data-preview-table="uptime-recorders"]')).toContainText('99.99%');
    await sec.scrollIntoViewIfNeeded();
    expect(await sec.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
    await sec.screenshot({ path: info.outputPath(`uptime-old-${lang}.png`) });
  }
  uptime.spared = 0; // a month without such a row: no line
  await page.reload();
  await expect(sec.locator('[data-up-note]')).toBeVisible();
  await expect(sec.locator('[data-up-old]')).toHaveCount(0);
});

// REPORT-UPTIME-2650 (review F4): two minutes of a month round to 100 %; the line of a month without an outage follows the count of outages
test('REPORT-UPTIME-2650: the line of a month without an outage never stands beside an outage that rounds to 100%', async ({ page }) => {
  const up = { name: 'מקליט ראשי', pct: 100, outages: 1, down_min: 2 };
  const uptime: Record<string, unknown> = { cameras: 4, full: 4, avg_pct: 100, outages: 1, down_min: 0, measured_from: null, lowest: [], recorders: [up], wait_min: { camera: 2, recorder: 5 } };
  await install(page, { uptime });
  const sec = page.locator('[data-report-doc] [data-sec="uptime"]');
  for (const [lang, whole] of [['he', 'כל המצלמות והמקליטים היו זמינים לאורך כל החודש.'], ['en', 'Every camera and recorder was available for the whole month.']] as const) {
    for (const outages of [1, 0]) {
      uptime.outages = outages;
      up.outages = outages;
      await page.goto('about:blank');
      await page.goto(url('/tickets/reports/building'));
      if (lang === 'en') await page.locator('[data-lang="en"]').first().click();
      await expect(page.locator('[data-report-doc]')).toHaveAttribute('data-lang', lang);
      await expect(sec.locator('[data-up-note]')).toBeVisible();
      if (outages) await expect(sec.locator('[data-uptime-full]')).toHaveCount(0);
      else await expect(sec.locator('[data-uptime-full]')).toHaveText(whole);
    }
  }
});

// REPORT-MORE-2670: the server leaves out the cameras a deny takes away from the reader in the camera health and availability sections too
// (tests/test_report_more_2670.py) and counts every total over the cameras shown; the preview says how many, never which, in the PDF's words
const ROOM_FOR_UPTIME = ['energy', 'tickets', 'doors', 'temperature', 'elevators', 'generator', 'water', 'incidents'].map((section) => ({ section, reason: 'no_data' }));
test('REPORT-MORE-2670: cameras not shown are said in the camera health and availability sections and on their figures', async ({ page }, info) => {
  const uptime: Record<string, unknown> = { cameras: 2, full: 2, avg_pct: 100, outages: 0, down_min: 0, measured_from: null, lowest: [], recorders: [], wait_min: { camera: 2, recorder: 5 }, hidden: 1 };
  const cameras = { events: 1, minutes: 60, top: [{ name: 'לובי', count: 1, minutes: 60 }], watched: 2, hidden: 1 };
  await install(page, { omitted: ROOM_FOR_UPTIME, uptime, cameras });
  await page.goto(url('/tickets/reports/building'));
  const doc = page.locator('[data-report-doc]');
  const up = doc.locator('[data-sec="uptime"]');
  const cams = doc.locator('[data-sec="cameras"]');
  const he = 'מצלמות שלא מוצגות כאן (אין הרשאה): 1. כל המספרים בסעיף הם של המצלמות המוצגות בלבד.';
  await expect(up.locator('[data-hidden-note]')).toHaveText(he);
  await expect(cams.locator('[data-hidden-note]')).toHaveText(he);
  await expect(up.locator('[data-uptime-full]')).toHaveText('כל המצלמות המוצגות היו זמינות לאורך כל החודש.');
  await expect(page.locator('[data-kpis] [data-kpi="uptime"]')).toContainText('מצלמות שלא מוצגות: 1');
  await expect(page.locator('[data-kpis] [data-kpi="cameras"]')).toContainText('מצלמות שלא מוצגות: 1');
  for (const sec of [up, cams]) {
    await sec.scrollIntoViewIfNeeded();
    expect(await sec.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
  }
  await up.screenshot({ path: info.outputPath('uptime-hidden-he.png') });
  await page.locator('[data-lang="en"]').first().click();
  await expect(doc).toHaveAttribute('data-lang', 'en');
  const en = 'Cameras not shown here (no permission): 1. Every figure in this section is of the cameras shown only.';
  await expect(up.locator('[data-hidden-note]')).toHaveText(en);
  await expect(cams.locator('[data-hidden-note]')).toHaveText(en);
  await expect(up.locator('[data-uptime-full]')).toHaveText('Every camera shown was available for the whole month.');
  await expect(page.locator('[data-kpis] [data-kpi="uptime"]')).toContainText('cameras not shown: 1');
  await up.screenshot({ path: info.outputPath('uptime-hidden-en.png') });
});

test('REPORT-MORE-2670: a reader without a deny reads both sections as before', async ({ page }) => {
  const uptime: Record<string, unknown> = { cameras: 2, full: 2, avg_pct: 100, outages: 0, down_min: 0, measured_from: null, lowest: [], recorders: [], wait_min: { camera: 2, recorder: 5 }, hidden: 0 };
  await install(page, { omitted: ROOM_FOR_UPTIME, uptime, cameras: { events: 1, minutes: 60, top: [{ name: 'לובי', count: 1, minutes: 60 }], watched: 2, hidden: 0 } });
  await page.goto(url('/tickets/reports/building'));
  const doc = page.locator('[data-report-doc]');
  await expect(doc.locator('[data-sec="uptime"] [data-uptime-full]')).toHaveText('כל המצלמות והמקליטים היו זמינים לאורך כל החודש.');
  await expect(doc.locator('[data-hidden-note]')).toHaveCount(0);
  await expect(page.locator('[data-kpis] [data-kpi="uptime"]')).not.toContainText('מצלמות שלא מוצגות');
});

// REPORT-MORE-2670 (review F5): the days of the notes are the site's local days the server sends (01:30 in Israel is 22:30 UTC the day before);
// (review R1-5): the first recorder's own alert can tell it sooner - the recorders' waiting time is a range, in the PDF's words
test('REPORT-MORE-2670: the notes name the local day and the recorders\' waiting time as a range', async ({ page }) => {
  const up = { name: 'מקליט ראשי', pct: 99.99, outages: 1, down_min: 3 };
  const uptime: Record<string, unknown> = { cameras: 4, full: 4, avg_pct: 100, outages: 1, down_min: 0, lowest: [], recorders: [up],
    measured_from: '2026-09-12T22:30:00Z', measured_from_day: '2026-09-13', wait_min: { camera: 2, recorder: 5, recorder_low: 2 },
    spared: 1, upgrade_at: '2026-09-14T22:30:00Z', upgrade_day: '2026-09-15', hidden: 0 };
  await install(page, { uptime });
  const sec = page.locator('[data-report-doc] [data-sec="uptime"]');
  const langs = [
    ['he', 'נמדד מ־13.09.2026', 'לפני עדכון המערכת ב־15.09.2026,', '(כרגע 2 דק׳ למצלמה ו־2 עד 5 דק׳ למקליט)'],
    ['en', 'Measured from 13.09.2026', 'Before the system update on 15.09.2026,', '(now 2 min for a camera and 2 to 5 min for a recorder)'],
  ] as const;
  for (const [lang, from, old, wait] of langs) {
    await page.goto('about:blank');
    await page.goto(url('/tickets/reports/building'));
    if (lang === 'en') await page.locator('[data-lang="en"]').first().click();
    await expect(page.locator('[data-report-doc]')).toHaveAttribute('data-lang', lang);
    await expect(sec.locator('[data-measured="partial"]')).toHaveText(from);
    await expect(sec.locator('[data-up-old]')).toContainText(old);
    await expect(sec.locator('[data-up-note]')).toContainText(wait);
  }
  // a model stored by an older version (no local day, one number): the day of its UTC text, as before
  delete uptime.measured_from_day;
  delete uptime.upgrade_day;
  uptime.wait_min = { camera: 2, recorder: 5 };
  await page.goto('about:blank');
  await page.goto(url('/tickets/reports/building'));
  await expect(sec.locator('[data-measured="partial"]')).toHaveText('נמדד מ־12.09.2026');
  await expect(sec.locator('[data-up-note]')).toContainText('ו־5 דק׳ למקליט');
});

test('REPORTS-FLAKES-2641: the recording proof is drawn and can be left out of the preview and the PDF', async ({ page }) => {
  const m = await install(page);
  await page.goto(url('/tickets/reports/building'));
  const sec = page.locator('[data-report-doc] [data-sec="recording"]');
  await expect(sec.locator('h2')).toHaveText('הוכחת הקלטה');
  await expect(sec).toContainText('הלילות 01.09.2026 עד 30.09.2026');
  const rows = sec.locator('[data-preview-table="recording"]');
  await expect(rows).toContainText('11.5 / 12.8');
  if ((page.viewportSize()?.width ?? 0) > 600) await expect(rows).toContainText('29/30');
  // the columns that carry the problem marks are in view at every width: nothing in the table is cut off or scrolls sideways
  expect(await rows.evaluate((el) => [...(el.shadowRoot ?? el).querySelectorAll<HTMLElement>('*')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible').map((x) => x.className || x.tagName))).toEqual([]);
  await expect(sec).toContainText('ארוכה מ־30 דקות');
  // the screen asked the server for the section, and the manager's untick keeps it out of the page and the file, also after a reload
  expect(m.calls.some((c) => c.path.startsWith('reports/building/preview') && decodeURIComponent(c.path).includes('recording'))).toBe(true);
  await page.locator('[data-pick="recording"]').click();
  await expect(page.locator('[data-pick="recording"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(sec).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-report-doc] [data-sec="uptime"]')).toBeVisible();
  await expect(sec).toHaveCount(0);
  const dl = page.waitForEvent('download');
  await page.locator('[data-download]').click();
  await dl;
  const pdf = decodeURIComponent(m.calls.find((c) => c.path.startsWith('reports/building.pdf'))?.path ?? '');
  expect(pdf).toContain('uptime');
  expect(pdf).not.toContain('recording');
});

// PROOF-FIX-2641: the preview's words are the PDF's (the two packs are compared by tests/test_recording_proof_review_2641.py)
test('PROOF-FIX-2641: partly checked nights, unknown nights and a recorder still filling are said in the preview too', async ({ page }, info) => {
  await install(page, { recording: { cameras: 3, days: 30, gaps: 0, gap_s: 0, below: 1, unknown_days: 3, clean: false, events_days: 11, filling: 1 } });
  await page.goto(url('/tickets/reports/building'));
  const sec = page.locator('[data-report-doc] [data-sec="recording"]');
  await expect(sec.locator('[data-rec-note="weaker"]')).toHaveText('11 לילות נבדקו חלקית, כהקלטה לפי אירועים: נבדק רק שלא היה יום שלם בלי הקלטה, ולא חורים בתוך היום.');
  await expect(sec.locator('[data-rec-note="filling"]')).toHaveText('מתחת ליעד כי המקליט עדיין מתמלא (הוא חדש, ויש מקום בדיסק): מצלמה אחת.');
  await expect(sec.locator('[data-rec-clean]')).toHaveCount(0);
  // the camera whose nights were partly checked has no "0" in the gaps column, the others keep it
  await expect(sec.locator('[data-preview-table="recording"]')).toContainText('נבדק חלקית');
  await expect(sec).toContainText('לילות לא ידועים');
  await sec.scrollIntoViewIfNeeded();
  expect(await sec.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
  await sec.screenshot({ path: info.outputPath('recording-notes.png') });
});

// REPORTS-SCOPE-2660: the recording proof's figure takes a free place only, after every other figure (insights/model.ts reportFigures, at most
// four): a building whose other sections measured nothing this month, so the summary has room for it. On this screen the summary's figures
// are the KPI row above the report (screens/infra-report.ts kpiRow: [data-kpis] [data-kpi=<id>]), not a section of [data-report-doc]
const recordingFigure = (page: Page) => page.locator('[data-kpis] [data-kpi="recording"]');
const ROOM_FOR_RECORDING = ['energy', 'tickets', 'doors', 'temperature', 'elevators', 'generator', 'cameras', 'water', 'incidents', 'uptime', 'costs']
  .map((section) => ({ section, reason: 'no_data' }));

// REPORTS-SCOPE-2660: the server leaves out the cameras a deny takes away from the reader and counts every total over the cameras shown
// (tests/test_reports_scope_2660.py); the preview says how many are not shown, never which, in the PDF's words
test('REPORTS-SCOPE-2660: cameras not shown are said in one sentence and on the figure, and "clean" is of the cameras shown', async ({ page }, info) => {
  await install(page, { omitted: ROOM_FOR_RECORDING, recording: { cameras: 3, hidden: 2, gaps: 0, gap_s: 0, below: 0, unknown_days: 0, clean: true } });
  await page.goto(url('/tickets/reports/building'));
  const doc = page.locator('[data-report-doc]');
  const sec = doc.locator('[data-sec="recording"]');
  const fig = recordingFigure(page);
  await expect(sec.locator('[data-rec-note="hidden"]')).toHaveText('מצלמות שלא מוצגות כאן (אין הרשאה): 2. כל המספרים בסעיף הם של המצלמות המוצגות בלבד.');
  await expect(sec.locator('[data-rec-clean]')).toHaveText('כל המצלמות המוצגות הוקלטו בלי חורים ונשמרו לפי היעד בכל לילות החודש.');
  await expect(fig).toBeVisible();
  await expect(fig).toContainText('מצלמות 3 · מצלמות שלא מוצגות: 2');
  await sec.scrollIntoViewIfNeeded();
  expect(await sec.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
  await sec.screenshot({ path: info.outputPath('recording-hidden.png') });
  await page.locator('[data-lang="en"]').click();
  await expect(doc).toHaveAttribute('data-lang', 'en');
  await expect(sec.locator('[data-rec-note="hidden"]')).toHaveText('Cameras not shown here (no permission): 2. Every figure in this section is of the cameras shown only.');
  await expect(sec.locator('[data-rec-clean]')).toHaveText('Every camera shown recorded without gaps and kept the target on every night of the month.');
  await expect(fig).toContainText('Cameras 3 · cameras not shown: 2');
});

test('REPORTS-SCOPE-2660: a reader without a deny reads the section as before', async ({ page }) => {
  await install(page, { omitted: ROOM_FOR_RECORDING, recording: { cameras: 3, hidden: 0, gaps: 0, gap_s: 0, below: 0, unknown_days: 0, clean: true } });
  await page.goto(url('/tickets/reports/building'));
  const doc = page.locator('[data-report-doc]');
  const sec = doc.locator('[data-sec="recording"]');
  await expect(sec.locator('[data-rec-clean]')).toHaveText('כל המצלמות הוקלטו בלי חורים ונשמרו לפי היעד בכל לילות החודש.');
  await expect(sec.locator('[data-rec-note="hidden"]')).toHaveCount(0);
  const fig = recordingFigure(page);
  await expect(fig).toBeVisible();
  await expect(fig).toContainText('מצלמות 3');
  await expect(fig).not.toContainText('מצלמות שלא מוצגות');
});

test('PROOF-FIX-2641: the proof is on and no night was checked - one sentence, never "nothing to report"', async ({ page }) => {
  await install(page, { omitted: [{ section: 'recording', reason: 'no_night' }] });
  await page.goto(url('/tickets/reports/building'));
  await expect(page.locator('[data-report-doc] [data-sec="uptime"]')).toBeVisible();
  await expect(page.locator('[data-sec="recording"]')).toHaveCount(0);
  await expect(page.locator('[data-omitted-row="recording"]')).toContainText('לא נבדק אף לילה בחודש הזה');
  await expect(page.locator('[data-nothing]')).toHaveCount(0);
});

test('REPORTS-FLAKES-2641: the proof switched off - an empty section like the others: no row, no box, one name in the closing line', async ({ page }) => {
  await install(page, { omitted: [{ section: 'recording', reason: 'no_data' }] });
  await page.goto(url('/tickets/reports/building'));
  await expect(page.locator('[data-report-doc] [data-sec="uptime"]')).toBeVisible();
  await expect(page.locator('[data-sec="recording"], [data-omitted-row="recording"], [data-omitted]')).toHaveCount(0);
  await expect(page.locator('[data-nothing]')).toHaveText('אין מה לדווח החודש: הוכחת הקלטה');
  await expect(page.locator('[data-pick-off="recording"]')).toBeVisible();
});

test.describe('insights - settings', () => {
  test('REPORTS-FLAKES-2641: the recording section can be left out of the monthly report by default', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    const box = page.locator('[data-default-sections] [data-section="recording"]');
    await expect(box).toBeChecked();
    await expect(page.locator('[data-default-sections]')).toContainText('הוכחת הקלטה');
    await box.uncheck();
    await page.locator('[data-save]').click();
    await expect.poll(() => m.calls.some((c) => {
      const r = c.method === 'PATCH' && c.path === 'insights/settings' ? (c.body as { changes: Record<string, string[]>; was: Record<string, string[]> }) : null;
      return !!r && !r.changes['report.sections'].includes('recording') && r.changes['report.sections'].includes('uptime') && r.was['report.sections'].includes('recording');
    })).toBe(true);
  });

  test('the monthly delivery stays off until it is set up and then switched on', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    const card = page.locator('[data-delivery]');
    await expect(card).toBeVisible();
    // off by default; the switch is locked and the card says what is missing
    await expect(page.locator('[data-delivery-state]')).toHaveText('כבויה');
    await expect(page.locator('[data-delivery-switch]')).toHaveAttribute('disabled', '');
    await expect(page.locator('[data-delivery-problems]')).toContainText('לבחור ערוץ אחד לפחות');
    await expect(page.locator('[data-delivery-save]')).toBeDisabled();
    // setup: a channel, the day, the time -> its own save; still off
    await page.locator('[data-delivery-email]').check();
    await page.locator('[data-delivery-dom]').selectOption('5');
    await page.locator('[data-delivery-at]').fill('09:30');
    await page.locator('[data-delivery-save]').click();
    await expect.poll(() => deliverySaves(m)).toEqual([{ changes: { email: true, dom: 5, at: '09:30' }, was: { email: false, dom: 1, at: '08:00' } }]);
    await expect(page.locator('[data-delivery-state]')).toHaveText('כבויה');
    expect(m.calls.some((c) => c.method === 'PUT' && JSON.stringify(c.body).includes('"enabled":true'))).toBe(false);
    // the explicit switch
    await page.locator('[data-delivery-switch]').click();
    await expect(page.locator('[data-delivery-state]')).toContainText('פעילה');
    await expect(page.locator('[data-delivery-state]')).toContainText('09:30');
    await expect(page.locator('[data-delivery-problems]')).toHaveCount(0);
  });

  test('the recipients are the report readers with their roles; the rest are counted, not listed', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    const people = page.locator('[data-delivery-recipients]');
    await expect(people).toBeVisible();
    await expect(people.locator('[data-recipient]')).toHaveCount(2);
    await expect(page.locator('[data-recipient="u3"]')).toContainText('מנהל אחזקה · צופה');
    await expect(page.locator('[data-delivery-user="u2"]')).toHaveCount(0);
    await expect(page.locator('[data-delivery-ineligible]')).toContainText('עוד משתמש אחד בלי הרשאה לדוח');
    // own e-mail: offered only with an address; the masked address is shown, never the full one
    await expect(page.locator('[data-delivery-mail-user="u3"]')).toHaveAttribute('disabled', '');
    await expect(page.locator('[data-recipient="u1"]')).toContainText('d***@example.com');
    await page.locator('[data-delivery-mail-user="u1"]').click();
    await expect(page.locator('[data-delivery-mail-user="u1"]')).toHaveAttribute('checked', '');
    // WhatsApp is on when someone is picked for it
    await page.locator('[data-delivery-user="u1"]').click();
    await page.locator('[data-delivery-save]').click();
    await expect(page.locator('[data-delivery-note]')).toContainText('ההגדרה נשמרה');
    await expect(page.locator('[data-delivery-problems]')).toHaveCount(0);
    await expect.poll(() => deliverySaves(m)).toEqual([{ changes: { email_users: ['u1'], users: ['u1'] }, was: { email_users: [], users: [] } }]);
  });

  test('the PDF attachment is a choice and the card says what is sent', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    await expect(page.locator('[data-delivery-what]')).toContainText('PDF מצורף');
    await page.locator('[data-delivery-attach]').click();
    await expect(page.locator('[data-delivery-what]')).toContainText('זמין להורדה');
    await page.locator('[data-delivery-email]').check();
    await page.locator('[data-delivery-save]').click();
    await expect.poll(() => deliverySaves(m)).toEqual([{ changes: { attach_pdf: false, email: true }, was: { attach_pdf: true, email: false } }]);
  });

  test('re-review M3: no recording-certificate switch in a build without the certificate', async ({ page }) => {
    await install(page);
    await page.goto(url('/system/infra/insights'));
    await expect(page.locator('[data-delivery-attach]')).toHaveCount(1);
    await expect(page.locator('[data-delivery-certificate]')).toHaveCount(0);
  });

  test('re-review M3: the recording certificate is its own switch, off by default, and says it lists every camera', async ({ page }) => {
    const m = await install(page, { cert: true });
    await page.goto(url('/system/infra/insights'));
    const sw = page.locator('[data-delivery-certificate]');
    await expect(page.locator('[data-delivery-certificate-row]')).toContainText('צרף תעודת הקלטה חודשית');
    await expect(page.locator('[data-delivery-certificate-note]')).toContainText('מפרטת את כל המצלמות באתר');
    await expect(sw).not.toHaveAttribute('checked', '');
    await expect(sw).not.toHaveAttribute('disabled', '');
    await sw.click();
    await page.locator('[data-delivery-save]').click();
    await expect.poll(() => deliverySaves(m)).toEqual([{ changes: { attach_certificate: true }, was: { attach_certificate: false } }]);
    await expect(sw).toHaveAttribute('checked', '');
    // it goes only with the PDF: with the file off the switch is locked and says why
    await page.locator('[data-delivery-attach]').click();
    await expect(sw).toHaveAttribute('disabled', '');
    await expect(page.locator('[data-delivery-certificate-why]')).toHaveText('נשלחת רק יחד עם קובץ ה-PDF של הדוח.');
  });

  test('re-review M3: without the building-report permission the certificate switch cannot be turned on', async ({ page }) => {
    await install(page, { cert: true, canCert: false });
    await page.goto(url('/system/infra/insights'));
    await expect(page.locator('[data-delivery-certificate]')).toHaveAttribute('disabled', '');
    await expect(page.locator('[data-delivery-certificate-why]')).toHaveText('רק מי שרשאי לקרוא את דוח הבניין יכול להפעיל.');
  });

  test('send a test now: to me or to a notification address, the outcome in words, the rate limit', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    const pick = page.locator('[data-test-to]');
    await expect(pick.locator('option')).toHaveCount(3);
    await expect(pick.locator('option').first()).toHaveText('אליי · d***@example.com');
    await page.locator('[data-test-send]').click();
    await expect(page.locator('[data-test-result="sent"]')).toContainText('נשלח אל d***@example.com עם קובץ PDF');
    await pick.selectOption('k2');
    await page.locator('[data-test-send]').click();
    await expect.poll(() => m.calls.some((c) => c.path === 'reports/building/delivery/test' && JSON.stringify(c.body) === '{"to":"k2"}')).toBe(true);
    await expect(page.locator('[data-test-result="sent"]')).toContainText('m***@example.com');
  });

  test('a failed test says why in plain words', async ({ page }) => {
    await install(page, { testAnswer: 'failed' });
    await page.goto(url('/system/infra/insights'));
    await page.locator('[data-test-send]').click();
    await expect(page.locator('[data-test-result="failed"]')).toContainText('השליחה נכשלה: שרת הדואר דחה את הכניסה');
  });

  test('the test rate limit is said in plain words', async ({ page }) => {
    await install(page, { testAnswer: 'rate' });
    await page.goto(url('/system/infra/insights'));
    await page.locator('[data-test-send]').click();
    await expect(page.locator('[data-test-result="error"]')).toContainText('יותר מדי בדיקות');
  });

  test('the delivery log: statuses and reasons in words, a month sent again', async ({ page }) => {
    const m = await install(page, { enabled: true, log: true });
    await page.goto(url('/system/infra/insights'));
    await expect(page.locator('[data-delivery-state]')).toContainText('פעילה');
    await expect(page.locator('[data-delivery-next]')).toBeVisible();
    const rows = page.locator('[data-delivery-log] [data-log-row]');
    await expect(rows).toHaveCount(4);
    await expect(page.locator('[data-log-row="l2"]')).toContainText('בלי קובץ PDF: הקובץ גדול מדי');
    await expect(page.locator('[data-log-row="l3"]')).toContainText('4 ניסיונות');
    await expect(page.locator('[data-log-row="l4"]')).toContainText('אין הסכמה');
    await page.locator('[data-log-retry="2026-09"]').click();
    await expect.poll(() => m.calls.some((c) => c.path === 'reports/building/delivery/retry' && JSON.stringify(c.body) === '{"month":"2026-09","include_unknown":false}')).toBe(true);
    await expect(page.locator('[data-delivery-note]')).toContainText('2 נמענים בתור לשליחה חוזרת');
    await expect(page.locator('[data-log-retry]')).toHaveCount(0);
  });

  test('owner 13.12: an empty section has no row in the not-included card; one short line names the empty ones', async ({ page }) => {
    await install(page, { omitted: [{ section: 'water', reason: 'no_data' }, { section: 'cameras', reason: 'not_permitted' }, { section: 'incidents', reason: 'no_data' }] });
    await page.goto(url('/tickets/reports/building'));
    await expect(page.locator('[data-omitted-row="cameras"]')).toContainText('אין הרשאה');
    await expect(page.locator('[data-omitted-row="water"], [data-omitted-row="incidents"]')).toHaveCount(0);
    await expect(page.locator('[data-nothing]')).toHaveText('אין מה לדווח החודש: מים, אירועים');
    await expect(page.locator('[data-omitted]')).not.toContainText('אין נתונים');
  });

  test('review fixes: a row being sent says so, a late month is marked, every reason has words', async ({ page }) => {
    await install(page, { enabled: true, log: 'more' });
    await page.goto(url('/system/infra/insights'));
    await page.locator('[data-delivery-all-log]').click();
    await expect(page.locator('[data-delivery-log] [data-log-row]')).toHaveCount(7);
    await expect(page.locator('[data-log-row="l5"] [data-status]')).toHaveAttribute('data-status', 'sending');
    await expect(page.locator('[data-log-row="l5"]')).toContainText('בשליחה');
    await expect(page.locator('[data-log-row="l5"]')).not.toContainText('נכשל');
    await expect(page.locator('[data-log-row="l6"]')).toContainText('נשלח באיחור');
    await expect(page.locator('[data-log-row="l7"]')).toContainText('המערכת הופעלה מחדש לפני השליחה');
    await expect(page.locator('[data-delivery-log]')).not.toContainText('סיבה אחרת');
  });

  test('review fixes: sending again reports that may have arrived asks first', async ({ page }) => {
    const m = await install(page, { enabled: true, log: true, unknown: 2 });
    await page.goto(url('/system/infra/insights'));
    const go = page.locator('[data-log-retry-unknown="2026-09"]');
    await go.click();
    await expect(page.locator('sw-confirm-dialog [data-confirm-text]').last()).toContainText('2 נמענים');
    await page.locator('sw-confirm-dialog [data-confirm-cancel]').last().click();
    await expect(page.locator('sw-confirm-dialog [data-confirm-ok]:visible')).toHaveCount(0);
    expect(m.calls.some((c) => c.path === 'reports/building/delivery/retry')).toBe(false);
    await go.click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').last().click();
    await expect.poll(() => m.calls.some((c) => c.path === 'reports/building/delivery/retry' && JSON.stringify(c.body) === '{"month":"2026-09","include_unknown":true}')).toBe(true);
  });

  test('review fixes: sections a newer version added wait for the choice - one quiet line, gone once it is saved', async ({ page }) => {
    const m = await install(page, { enabled: true, held: true });
    await page.goto(url('/system/infra/insights'));
    const line = page.locator('[data-sections-new]');
    await expect(line).toHaveText('נוספו חלקים חדשים לדוח - בחרו אם לכלול אותם');
    await expect(line).not.toHaveClass(/banner/);
    await page.locator('[data-save]').click();
    await expect.poll(() => m.calls.some((c) => c.method === 'PATCH' && c.path === 'insights/settings'
      && JSON.stringify((c.body as { changes: Record<string, unknown> }).changes['report.sections']) === JSON.stringify(SECS))).toBe(true);
    await expect(line).toHaveCount(0);
  });

  test('without system.configure the switch stays locked and says why', async ({ page }) => {
    await install(page, { canEnable: false });
    await page.goto(url('/system/infra/insights'));
    await expect(page.locator('[data-delivery-switch]')).toHaveAttribute('disabled', '');
    await expect(page.locator('[data-delivery]')).toContainText('הפעלה דורשת מנהל מערכת');
  });

  test('mail not configured is named as a missing step', async ({ page }) => {
    await install(page, { emailReady: false });
    await page.goto(url('/system/infra/insights'));
    await page.locator('[data-delivery-email]').check();
    await page.locator('[data-delivery-save]').click();
    await expect(page.locator('[data-delivery-problems]')).toContainText('להגדיר דואר יוצא');
  });

  test('the generator run threshold and who sees the runs are editable and saved', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    await page.locator('[data-field="min_run_s"]').fill('120');
    await page.locator('[data-runs-mode]').selectOption('generator_viewers');
    await page.locator('[data-save]').click();
    await expect.poll(() => m.calls.some((c) => c.method === 'PATCH' && c.path === 'insights/settings' && JSON.stringify(c.body).includes('"generator.min_run_s":120') && JSON.stringify(c.body).includes('"report.generator_runs":"generator_viewers"'))).toBe(true);
  });

  test('switches, pairs, thresholds and the 422 field error', async ({ page }) => {
    const m = await install(page, { saveError: true });
    await page.goto(url('/system/infra/insights'));
    await expect(page.locator('[data-switches]')).toBeVisible();
    await expect(page.locator('[data-pair-row]')).toHaveCount(1);
    await expect(page.locator('[data-pair-row]')).toContainText('דלת אחורית');
    await page.locator('[data-field="min_waste_min"]').fill('1');
    await page.locator('[data-save]').click();
    await expect(page.locator('[data-field-error="min_waste_min"]')).toContainText('5');
    await expect(page.locator('[data-note]')).toBeVisible();
    expect(m.calls.some((c) => c.method === 'PATCH' && c.path === 'insights/settings')).toBe(true);
  });

  test('a switch is its own save and a pair is added through the dialog', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    await page.locator('[data-switch="insights.waste.enabled"]').click();
    await expect.poll(() => m.calls.some((c) => c.method === 'PUT' && JSON.stringify(c.body).includes('insights.waste.enabled'))).toBe(true);
    await page.locator('[data-pair-new]').click();
    await page.locator('[data-pair-door]').selectOption('binary_sensor.back_exit');
    await page.locator('[data-pair-ok]').click();
    await expect(page.locator('[data-pair-row]')).toHaveCount(2);
  });

  // LOST-EDITS-REST-B-2830: a pair is known by its door. A second pair of the same door took the place of the first, and nothing said so
  test('a door that has a pair cannot get another one, in a new pair or in place of the door of another', async ({ page }) => {
    const m = await install(page);
    await page.goto(url('/system/infra/insights'));
    const [door, ok, taken, rows] = ['[data-pair-door]', '[data-pair-ok]', '[data-pair-taken]', '[data-pair-row]'].map((s) => page.locator(s));
    await page.locator('[data-pair-new]').click();
    await door.selectOption('binary_sensor.back');
    await expect(taken).toBeVisible();
    await expect(ok).toBeDisabled();
    await door.selectOption('binary_sensor.back_exit');
    await expect(taken).toHaveCount(0);
    await ok.click();
    await expect(rows).toHaveCount(2);
    await rows.nth(1).click();
    await expect(ok).toBeEnabled();
    await door.selectOption('binary_sensor.back');
    await expect(taken).toBeVisible();
    await expect(ok).toBeDisabled();
    await page.keyboard.press('Escape');
    await page.locator('[data-save]').click();
    await expect.poll(() => m.calls.filter((c) => c.method === 'PATCH' && c.path === 'insights/settings').length).toBe(1);
    const sent = m.calls.find((c) => c.method === 'PATCH' && c.path === 'insights/settings')!.body as { changes: Record<string, { sensor_entity_id: string; lock_entity_id: string | null }[]> };
    expect(sent.changes['doors.pairs']!.map((p) => [p.sensor_entity_id, p.lock_entity_id])).toEqual([['binary_sensor.back', 'lock.back'], ['binary_sensor.back_exit', null]]);
  });
});

// Screenshots for the visual review; skipped unless SW_SHOTS_DIR is set: SW_SHOTS_DIR=<dir> npx playwright test tests/evidence-insights.spec.ts -g shots
test('shots', async ({ page }) => {
  const dir = process.env.SW_SHOTS_DIR;
  test.skip(!dir, 'SW_SHOTS_DIR not set');
  test.setTimeout(240_000);
  await install(page);
  // INSIGHTS-POLISH-2331: every screen at the review widths (desktop 1920 / 1440, tablet 1180 / 1024 light; phone 390 light and dark)
  const routes = [['/tickets/reports/building', 'report'], ['/tickets/reports/doors', 'doors'], ['/tickets/reports/waste', 'waste'], ['/system/infra/insights', 'settings']] as const;
  const views = [[1920, 'light'], [1440, 'light'], [1180, 'light'], [1024, 'light'], [390, 'light'], [390, 'dark']] as const;
  for (const [w, scheme] of views) {
    await page.setViewportSize({ width: w, height: w < 600 ? 844 : w <= 1180 ? 768 : 900 });
    for (const [route, name] of routes) {
      await page.goto(url(route, scheme));
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${dir}/${name}-${w}-${scheme}.png` });
    }
  }
});

// re-review M3: the recording-certificate switch row (Hebrew light / dark, English); skipped unless SW_SHOTS_DIR is set
test('shots 2650 certificate switch', async ({ page }) => {
  const dir = process.env.SW_SHOTS_DIR;
  test.skip(!dir, 'SW_SHOTS_DIR not set');
  test.setTimeout(120_000);
  await install(page, { enabled: true, cert: true });
  for (const [w, scheme] of [[1440, 'light'], [390, 'light'], [390, 'dark']] as const) {
    await page.setViewportSize({ width: w, height: w < 600 ? 844 : 900 });
    await page.goto(url('/system/infra/insights', scheme));
    const rows = page.locator('[data-delivery] .sw.opt');
    await expect(rows).toHaveCount(2);
    await rows.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const a = await rows.first().boundingBox();
    const b = await rows.last().boundingBox();
    if (a && b) await page.screenshot({ path: `${dir}/delivery-certificate-${w}-${scheme}.png`, clip: { x: Math.min(a.x, b.x), y: a.y, width: Math.max(a.width, b.width), height: b.y + b.height - a.y } });
  }
});

// MONTHLY-REPORT-EMAIL-2650: the delivery card (on, with a log) and the report's 2.64.0 sections; skipped unless SW_SHOTS_DIR is set
test('shots 2650', async ({ page }) => {
  const dir = process.env.SW_SHOTS_DIR;
  test.skip(!dir, 'SW_SHOTS_DIR not set');
  test.setTimeout(240_000);
  await install(page, { enabled: true, log: true });
  const views = [[1440, 'light'], [1920, 'light'], [1024, 'light'], [390, 'light'], [390, 'dark']] as const;
  for (const [w, scheme] of views) {
    const height = w < 600 ? 844 : 900;
    await page.setViewportSize({ width: w, height });
    await page.goto(url('/system/infra/insights', scheme));
    const card = page.locator('[data-delivery]');
    await expect(page.locator('[data-delivery-log] [data-log-row]')).toHaveCount(4);
    // the page scrolls inside the app shell, so a card taller than the window is cut in an element shot: the window grows to hold it
    const box = await card.boundingBox();
    await page.setViewportSize({ width: w, height: Math.max(height, Math.ceil((box?.height ?? 0) + 260)) });
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await card.screenshot({ path: `${dir}/delivery-card-${w}-${scheme}.png` });
    await page.setViewportSize({ width: w, height });
    await page.goto(url('/tickets/reports/building', scheme));
    await page.waitForSelector('[data-report-doc]');
    await page.waitForTimeout(800);
    for (const sec of ['water', 'incidents', 'costs', 'uptime', 'recording']) {
      const el = page.locator(`[data-report-doc] [data-sec="${sec}"]`);
      if (await el.count()) await el.first().screenshot({ path: `${dir}/report-${sec}-${w}-${scheme}.png` });
    }
  }
});

test.describe('insights - layout', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const w of [1366, 375]) {
      test(`no horizontal overflow ${w}px ${scheme}`, async ({ page }) => {
        await install(page);
        await page.setViewportSize({ width: w, height: 800 });
        for (const route of ['/tickets/reports/building', '/tickets/reports/doors', '/tickets/reports/waste', '/system/infra/insights']) {
          await page.goto(url(route, scheme));
          await page.waitForSelector('[data-report-doc], [data-kpis], [data-switches]');
          const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(over, route).toBeLessThanOrEqual(1);
        }
      });
    }
  }
});
