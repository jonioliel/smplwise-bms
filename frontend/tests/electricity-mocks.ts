import type { Page, Route } from '@playwright/test';
import { fixtureCandidates, fixtureEpochs, fixtureMeters, fixtureSeries } from '../src/electricity/fixtures';
import { demoCheck, demoFound, demoPlace } from '../src/electricity/connect-mock';
import { demoCorrectRatio, demoRatioLog } from '../src/electricity/ratio-mock';
import { ApiError } from '../src/api/client';
import type { ConnectItem, FoundMeters, MeterPlace } from '../src/api/electricity-connect';
import { fixtureReadingLog, type ReadingLog } from '../src/api/electricity-readings';
import type { Meter } from '../src/api/electricity-meters';
import { SKINS_UNDER_TEST as SKIN_IDS } from './helpers/frozen-skins';
import { totalsOf } from '../src/electricity/totals-mock';

// CR-023 electricity UI: the mock layer of the Playwright specs. It speaks the WIRE contract of pilot/elec-server
// (docs/architecture/ELECTRICITY_INTERFACES.md section 3: `items`, `display_name`, `value_kwh`, `state`, candidates with `ref` / `verdict` / `code`, settings
// with `values` / `editable` / `ranges` / `storage`), built from the same fake fixtures the static demo uses (src/electricity/fixtures.ts): an invented building,
// no real device. The whole app runs against it through page.route: `/me` carries the permissions, so the navigation, the screens and the money hiding are the
// real ones, and the adapter in src/api/electricity-meters.ts is exercised exactly as against the real server.

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string, user_message: string, details: Record<string, unknown> = {}) => json(route, { code, user_message, retryable: false, correlation_id: 'mock', details }, status);

export const PERMS = {
  /** operator: meters and kWh, no money, no management */
  view: ['energy.view'],
  /** site administrator: everything of the module except the retention */
  bills: ['energy.view', 'energy.bills', 'energy.manage'],
  /** system administrator */
  admin: ['energy.view', 'energy.bills', 'energy.manage', 'system.configure', 'rbac.assign', 'rbac.roles.manage', 'identity.directory.read'],
  none: [] as string[],
};

interface WireEpochM {
  id: string;
  started_at: string;
  ended_at: string | null;
  start_reading_wh: number | null;
  reason: string;
  note: string | null;
}
interface WireMeterM {
  id: string;
  display_name: string;
  device_id?: string | null;
  device_name?: string | null;
  entity_name?: string | null;
  source_ref: string;
  unit: string;
  area_id: string | null;
  area_name: string | null;
  status: 'active' | 'paused' | 'retired';
  status_reason: string | null;
  revision: number;
  state: 'reporting' | 'not_reporting' | 'paused' | 'retired';
  last_report_at: string | null;
  value_kwh: number | null;
  today_kwh: number | null;
  used_in: { account_id: string; name: string }[];
  month_kwh: number;
  floor: { id: string; name: string };
  /** METERS-EASY-CONNECT-2780 */
  main?: boolean;
  ratio?: number;
  place?: MeterPlace | null;
  /** METER-SETTINGS-2790 */
  stale_after_minutes?: number | null;
}

export interface ElectricityMock {
  meters: WireMeterM[];
  settings: Record<string, number>;
  /** Every request to /energy/*: method, path (after energy/), body. */
  calls: { method: string; path: string; body: unknown }[];
  /** EL6: the manual-reading logs served so far, by meter id. */
  readingLogs?: Map<string, ReadingLog>;
}

export interface MockOptions {
  perms?: string[];
  /** meters list: ready (default), empty, error (500), slow (answers after 1.5 s) */
  meters?: 'ready' | 'empty' | 'error' | 'slow';
  /** the settings answer: ready (default), error */
  settings?: 'ready' | 'error';
  /** METER-SETTINGS-2790: the server names the times of the measurements, the oldest of each kind and the free space */
  volume?: { oldest: Record<string, string | null>; free: number | null };
  /** Days that are split between two customers (TURNOVER-HOUR-AND-CARD-2800); without it the server is one that does not say. */
  splitDays?: number;
  /** the server has no number for the month (the screen shows dashes), and does not answer about a period */
  consumptionFails?: boolean;
  /** the server knows no floors, and the devices tree is refused */
  noFloors?: boolean;
  /** METERS-EASY-CONNECT-2780: the meters found among the devices; default: a small mixed building */
  found?: FoundMeters;
  /** METERS-EASY-CONNECT-2780: refs whose save fails once */
  saveFails?: string[];
  /** METERS-EASY-CONNECT-2780: one meter gets a transformer ratio: its last reading in the system and what its source shows now, both in kWh of energy */
  ratio?: { id: string; ratio: number; value_kwh: number; shown_kwh: number };
  /** METERS-RATIO-2790: the readings of this meter already carry the ratio of its device */
  ratioIncluded?: string;
  /** METERS-RATIO-2790: what the server knows and the demo does not: a day that stays as it was, an estimate, a calibration in force */
  ratioSays?: { log?: Record<string, unknown>; preview?: Record<string, unknown> };
  /** METERS-RATIO-2790: no meter is in an account, so no bill stands in the way of a date */
  noBills?: boolean;
  /** METERS-RATIO-2790: the moment the server's transformer ratio answers are given at (the page's clock is set to the same) */
  now?: string;
  /** METER-REPLACE-START-2800: the source of this meter shows the number of a new meter already. */
  shown?: { id: string; kwh: number };
  /** METER-REPLAY-2820: this meter sends old readings, and until when they wait */
  waiting?: { id: string; until: string };
  /** METER-PLACE-EMPTY-2790: the sites with their buildings and floors (without it the catalogue is refused); the tenants module is on */
  sites?: unknown[];
  tenants?: boolean;
}

function me(perms: string[], tenants = false) {
  return {
    ...(tenants ? { modules: { tenants: true, tenants_kind: 'residential' } } : {}),
    user: { id: 'u-elec', username: 'elec', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [],
    permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done',
  };
}

const ROLES = {
  roles: [
    { id: 'viewer', name: 'צופה', permissions: ['map.read'], sensitive_included: [], sensitive_missing: ['energy.bills'], system_role: false },
    { id: 'operator', name: 'מפעיל', permissions: ['map.read', 'energy.view'], sensitive_included: [], sensitive_missing: ['energy.bills'], system_role: false },
    { id: 'site_admin', name: 'מנהל אתר', permissions: ['map.read', 'energy.view', 'energy.manage'], sensitive_included: ['energy.bills'], sensitive_missing: [], system_role: false },
    { id: 'system_admin', name: 'מנהל מערכת', permissions: ['map.read', 'energy.view', 'energy.manage', 'system.configure'], sensitive_included: ['energy.bills'], sensitive_missing: [], system_role: true },
  ],
  labels: { 'map.read': 'צפייה במפה', 'energy.view': 'צפייה במונים ובצריכה', 'energy.bills': 'חשבונות: סכומים, לקוחות, הפקה וביטול', 'energy.manage': 'ניהול מונים, קבוצות מונים, לקוחות ומחירים' },
  sensitive: ['energy.bills'],
  can_manage_roles: false,
};

const CODE: Record<string, string> = { kw: 'power_unit', unit: 'unit_rejected', total: 'warn_total', returned: 'returned_energy', measurement: 'measurement' };
const MSG: Record<string, string> = {
  power_unit: 'החיישן שנבחר מודד הספק רגעי (קילוואט), לא צריכה מצטברת. לחשבון חשמל צריך מונה שמציג קוט״ש.',
  unit_rejected: 'יחידת המידה היא וולט. אפשר לבחור רק מונה שמודד קוט״ש, וואט־שעה או מגוואט־שעה.',
  warn_total: 'המונה מתאפס כל יום. מתאים, אבל מונה מצטבר עדיף.',
  returned_energy: 'מונה של אנרגיה מוחזרת לרשת. לא נתמך בחשבון צריכה.',
};

/** The device each of the first meters belongs to (the others have none: a sensor without a device must keep working). */
const DEVICES: Record<string, string> = { m5: 'מונה חכם גל-טק', m6: 'מונה חכם מאפייה', m7: 'מונה חכם מאפייה' };

function wireMeters(): WireMeterM[] {
  return fixtureMeters().map((m) => ({
    id: m.id,
    display_name: m.name,
    source_ref: `sensor.${m.id}_energy`,
    device_id: DEVICES[m.id] ? `dev_${m.id}` : null,
    device_name: DEVICES[m.id] ?? null,
    entity_name: m.name,
    unit: 'kWh',
    area_id: m.area_id,
    area_name: m.area_name,
    status: m.status === 'paused' ? 'paused' : 'active',
    status_reason: m.status === 'paused' ? 'manual' : null,
    revision: 1,
    state: m.status === 'stale' ? 'not_reporting' : m.status === 'paused' ? 'paused' : 'reporting',
    last_report_at: m.last_report_at,
    value_kwh: m.reading_kwh,
    today_kwh: m.today_kwh,
    used_in: m.accounts.map((name, i) => ({ account_id: `a${i}`, name })),
    month_kwh: m.month_kwh ?? 0,
    floor: { id: m.floor_id ?? 'f', name: m.floor_name ?? '' },
  }));
}

/** The wire form of a meter: the bookkeeping fields the screens must not see are dropped. */
const out = (m: WireMeterM) => ({ id: m.id, display_name: m.display_name, device_id: m.device_id ?? null, device_name: m.device_name ?? null, entity_name: m.entity_name ?? null, source_ref: m.source_ref, unit: m.unit, area_id: m.area_id, area_name: m.area_name, status: m.status, status_reason: m.status_reason, revision: m.revision, state: m.state, last_report_at: m.last_report_at, value_kwh: m.value_kwh, today_kwh: m.today_kwh, month_kwh: m.month_kwh, floor_id: m.floor.name ? m.floor.id : null, floor_name: m.floor.name || null, ratio: m.ratio ?? 1, main: m.main ?? false, place: m.place ?? null, stale_after_minutes: m.stale_after_minutes ?? null });

export async function installElectricityMock(page: Page, opts: MockOptions = {}): Promise<ElectricityMock> {
  const perms = opts.perms ?? PERMS.bills;
  const st: ElectricityMock = { meters: opts.meters === 'empty' ? [] : wireMeters(), settings: { 'energy.raw_retention_days': 90, 'energy.interval_retention_months': 26, 'energy.bill_retention_years': 7, 'energy.draft_retention_days': 30 }, calls: [] };
  if (opts.noBills) for (const m of st.meters) m.used_in = [];
  if (opts.ratio) Object.assign(st.meters.find((x) => x.id === opts.ratio!.id)!, { ratio: opts.ratio.ratio, value_kwh: opts.ratio.value_kwh });
  if (opts.volume) Object.assign(st.settings, { 'energy.measure_detail_days': 90, 'energy.measure_summary_months': 26 });
  const found = structuredClone(opts.found ?? demoFound());
  const failing = new Set(opts.saveFails ?? []);
  const epochs = new Map<string, WireEpochM[]>();
  const epochsOf = (id: string): WireEpochM[] => {
    if (!epochs.has(id)) epochs.set(id, fixtureEpochs(id).filter((e) => e.reason !== 'reset').map((e, i) => ({ id: `e${i}`, started_at: e.started_at, ended_at: e.ended_at, start_reading_wh: (e.start_reading_kwh ?? 0) * 1000, reason: 'first', note: e.note })));
    return epochs.get(id)!;
  };
  const logs = new Map<string, ReadingLog>();
  const logOf = (id: string, kwh: number): ReadingLog => {
    if (!logs.has(id)) logs.set(id, fixtureReadingLog(id, kwh));
    return logs.get(id)!;
  };
  st.readingLogs = logs;
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    if (p === 'me') return json(route, me(perms, opts.tenants));
    if (p === 'sites' && opts.sites) return json(route, { sites: opts.sites, can_create_site: perms.includes('system.configure') });
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [] });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a' }, can_edit: false });
    if (p.startsWith('notifications')) return json(route, { unread: 0, items: [] });
    if (p === 'identity/users') return json(route, { users: [], directory: { paired: false, last_directory_at: null, users: 0 }, revision: 1, can_assign: false, members: [], bindings: [] });
    if (p === 'access/roles') return json(route, ROLES);
    if (p === 'access/groups') return json(route, { groups: [], can_manage: false, delegated: false });
    if (p === 'devices/tree') {
      if (opts.noFloors) return err(route, 403, 'forbidden', 'אין הרשאה');
      const floors = new Map<string, { floor_id: string; name: string; level: number; icon: null; areas: { area_id: string; name: string }[] }>();
      for (const m of wireMeters()) {
        const f = floors.get(m.floor.id) ?? { floor_id: m.floor.id, name: m.floor.name, level: 0, icon: null, areas: [] };
        if (m.area_id && !f.areas.some((a) => a.area_id === m.area_id)) f.areas.push({ area_id: m.area_id, name: m.area_name ?? '' });
        floors.set(m.floor.id, f);
      }
      return json(route, { floors: [...floors.values()], unassigned: { area_id: 'unassigned', name: 'ללא שיוך' }, scoped: false, can_bulk: false });
    }
    if (!p.startsWith('energy/')) return err(route, 404, 'not_found', 'לא נמצא');
    const e = p.slice('energy/'.length);
    const body = method === 'GET' || method === 'DELETE' ? null : req.postDataJSON();
    st.calls.push({ method, path: e + url.search, body });
    if (e === 'meters' && method === 'GET') {
      if (!perms.includes('energy.view')) return err(route, 403, 'forbidden', 'אין הרשאה');
      if (opts.meters === 'error') return err(route, 500, 'internal', 'השרת לא ענה');
      if (opts.meters === 'slow') await new Promise((r) => setTimeout(r, 1500));
      return json(route, { items: st.meters.filter((m) => m.status !== 'retired').map((m) => ({ ...out(m), ...(opts.noFloors ? { floor_id: null, floor_name: null } : {}), ...(opts.consumptionFails ? { month_kwh: null } : {}) })), stale_after_minutes: 60 });
    }
    // ELEC-ONE-PLACE-2790: the one sum of the meters; nobody placed them in a tree here
    if (e === 'totals') {
      if (!perms.includes('energy.view')) return err(route, 403, 'forbidden', 'אין הרשאה');
      const area = url.searchParams.get('area') ?? '';
      const all = st.meters.filter((m) => m.status !== 'retired').map((m) => ({ id: m.id, main: !!m.main, place: m.place ?? null, status: m.status === 'paused' ? 'paused' as const : m.state === 'not_reporting' ? 'stale' as const : 'reporting' as const, last_report_at: m.last_report_at, today_kwh: m.today_kwh, month_kwh: opts.consumptionFails ? null : m.month_kwh, area: m.area_id ?? '_none', floor: `floor:${opts.noFloors ? '_none' : m.floor.id}` }));
      return json(route, { ...totalsOf(all.filter((m) => !area || m.area === area || m.floor === area), all, () => undefined, () => null), area: null, range: null, points: null, areas: [] });
    }
    // METER-CONTROL-2780: this server does not answer for the meter control page yet, so the other pages show nothing of it
    if (e === 'measurements' || e === 'meter-tree' || e.split(/[/?]/)[0] === 'control') return err(route, 501, 'not_ready', 'עוד לא זמין');
    if (e === 'consumption') {
      if (opts.consumptionFails) return err(route, 500, 'internal', 'השרת לא ענה');
      const ids = (url.searchParams.get('meter_ids') ?? '').split(',').filter(Boolean);
      return json(route, { from: url.searchParams.get('from'), to: url.searchParams.get('to'), items: st.meters.filter((m) => ids.includes(m.id)).map((m) => ({ meter_id: m.id, wh: Math.round(m.month_kwh * 1000), kwh: m.month_kwh, coverage: 'full', covered_seconds: 1, total_seconds: 1, last_report_at: m.last_report_at })) });
    }
    if (e === 'connect' || e.startsWith('connect/')) {
      if (!perms.includes('energy.manage')) return err(route, 403, 'forbidden', 'אין הרשאה');
      if (e === 'connect' && method === 'GET') return json(route, found);
      if (e === 'connect/places') return json(route, { floors: found.floors, units: found.units });
      if (e === 'connect/clocks') {
        const ids = (body as { meter_ids: string[] }).meter_ids;
        const done = found.clocks.filter((c) => ids.includes(c.meter_id));
        found.clocks = found.clocks.filter((c) => !ids.includes(c.meter_id));
        return json(route, { items: ids.map((id) => ({ meter_id: id, status: done.some((c) => c.meter_id === id) ? 'completed' : 'skipped' })), completed: done.length });
      }
      const checks = demoCheck(found, (body as { items: ConnectItem[] }).items);
      if (e === 'connect/check') return json(route, { items: checks });
      const saved = checks.map((c, i) => {
        const item = (body as { items: ConnectItem[] }).items[i];
        const m = found.items.find((x) => x.counter.ref === c.ref);
        const fails = failing.delete(c.ref);
        if (!c.ok || fails || !m) return { ref: c.ref, status: c.problems[0] === 'exists' ? 'exists' : 'failed', meter_id: c.meter_id, problem: c.problems[0] === 'exists' ? null : (c.problems[0] ?? 'not_saved') };
        const id = `c${st.meters.length + 1}`;
        Object.assign(m, { already_meter_id: id, already_name: item.name });
        st.meters.push({ id, display_name: item.name, source_ref: item.ref, unit: 'kWh', area_id: null, area_name: null, status: 'active', status_reason: null, revision: 1, state: 'reporting', last_report_at: '2026-12-22T12:48:00Z',
          value_kwh: c.value, today_kwh: 0, used_in: [], month_kwh: 0, floor: { id: 'f', name: '' }, main: item.main, ratio: item.ratio, place: demoPlace(item) });
        return { ref: c.ref, status: 'created', meter_id: id, problem: null };
      });
      const n = (s: string) => saved.filter((x) => x.status === s).length;
      return json(route, { items: saved, created: n('created'), existing: n('exists'), failed: n('failed') });
    }
    if (e.startsWith('candidates')) {
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const items = fixtureCandidates()
        .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.device_name ?? '').toLowerCase().includes(q))
        .map((c) => {
          const code = c.verdict === 'ok' ? 'ok' : CODE[c.reason_code ?? 'unit'];
          const [state, unit] = (c.value ?? '').split(' ');
          return { ref: c.entity_id, name: c.name, device_id: c.device_id, device_name: c.device_name, entity_name: c.entity_name, area_id: c.area_id, area_name: c.area_name, unit: unit ?? null, device_class: null, state_class: null, state: state?.replace(/,/g, ''), verdict: c.verdict === 'warn' ? 'warning' : c.verdict, code, message: c.verdict === 'ok' ? null : MSG[code], already_meter_id: c.already_added ? 'm2' : null };
        });
      return json(route, { items });
    }
    if (e === 'meters' && method === 'POST') {
      const ref = (body as { source_ref: string }).source_ref;
      const c = fixtureCandidates().find((x) => x.entity_id === ref);
      if (!c) return err(route, 404, 'not_found', 'החיישן לא נמצא');
      if (c.verdict === 'rejected') return err(route, 422, 'meter_unit_rejected', MSG[CODE[c.reason_code ?? 'unit']], { code: CODE[c.reason_code ?? 'unit'] });
      const typed = ((body as { display_name?: string }).display_name ?? '').trim();
      if (st.meters.some((o) => o.status !== 'retired' && o.display_name.trim().toLowerCase() === (typed || c.name).toLowerCase())) return err(route, 409, 'meter_name_taken', 'קיים כבר מונה בשם הזה, לא ניתן להקים שני מונים באותו שם');
      const m: WireMeterM = { id: `m${st.meters.length + 1}`, display_name: typed || c.name, device_id: c.device_id, device_name: c.device_name, entity_name: c.entity_name, source_ref: ref, unit: 'kWh', area_id: c.area_id, area_name: c.area_name, status: 'active', status_reason: null, revision: 1, state: 'reporting', last_report_at: '2026-10-04T18:49:00Z', value_kwh: 1204.5, today_kwh: 0, used_in: [], month_kwh: 0, floor: { id: 'f-p', name: 'חניון' } };
      st.meters.push(m);
      return json(route, out(m), 201);
    }
    // EL6: manual readings and calibrations (wire: docs/changes/EL6-MANUAL-READING-CALIBRATION.md)
    const rd = /^meters\/([^/?]+)\/(manual-readings|calibrations)(?:\/([^/?]+)\/undo)?$/.exec(e.split('?')[0]);
    if (rd) {
      const id = decodeURIComponent(rd[1]);
      const m = st.meters.find((x) => x.id === id);
      if (!m) return err(route, 404, 'not_found', 'המונה לא נמצא');
      const log = logOf(id, m.value_kwh ?? 0);
      if (method === 'GET') return perms.includes('energy.view') ? json(route, log) : err(route, 403, 'forbidden', 'אין הרשאה');
      if (!perms.includes('energy.manage')) return err(route, 403, 'forbidden', 'אין הרשאה');
      if (rd[3]) {
        const list: { id: string | null; voided_at: string | null; can_undo: boolean; voided_by_name: string | null; in_force?: boolean }[] = rd[2] === 'manual-readings' ? log.items : log.calibrations;
        const it = list.find((x) => x.id === rd[3]);
        if (!it) return err(route, 404, 'not_found', 'לא נמצא');
        if (!it.can_undo) return err(route, 409, 'undo_window_passed', 'עבר הזמן שבו אפשר לבטל (24 שעות).');
        Object.assign(it, { voided_at: '2026-10-04T18:50:00Z', voided_by_name: 'דנה', can_undo: false, in_force: false });
        return json(route, log);
      }
      if (rd[2] === 'manual-readings') {
        const b = body as { read_at: string; value: string; unit: 'kWh' | 'Wh' | 'MWh'; note?: string; dry_run?: boolean };
        const ratio = m.ratio ?? 1; // METERS-EASY-CONNECT-2780: typed off the face of the meter
        const kwh = (Number(b.value) * { kWh: 1000, Wh: 1, MWh: 1_000_000 }[b.unit] * ratio) / 1000;
        if (!Number.isFinite(kwh) || kwh < 0) return err(route, 422, 'validation', 'הערך אינו מספר.', { fields: ['value'] });
        const prev = log.items.filter((x) => !x.voided_at && x.read_at < b.read_at).sort((x, y) => (x.read_at < y.read_at ? 1 : -1))[0];
        if (prev && kwh < prev.value_kwh) return err(route, 422, 'reading_not_monotonic', 'הקריאה נמוכה מקריאה ידנית קודמת של אותו מונה.', { fields: ['value'] });
        const stale = m.state === 'not_reporting';
        const sys = stale ? null : m.value_kwh ?? 0;
        const reason = stale ? 'open_gap' : 'reported';
        const r = { id: b.dry_run ? null : `r${log.items.length + 10}`, read_at: b.read_at, value_kwh: kwh, value_wh: Math.round(kwh * 1000), typed_value: b.value, typed_unit: b.unit,
          system_kwh: sys, system_exact: sys != null, deviation_kwh: sys == null ? null : Math.round((kwh - sys) * 1000) / 1000, effect: stale ? 'allocation' : 'record', effect_reason: reason,
          message: stale ? 'הקריאה השלימה את הפער מאז הדיווח האחרון. הצריכה עד הקריאה חולקה לפי זמן.' : 'המונה דיווח בזמן הזה. הקריאה נשמרה להשוואה בלבד.', note: b.note ?? null,
          created_at: '2026-10-04T18:49:00Z', created_by_name: 'דנה', voided_at: null, voided_by_name: null, void_reason: null, can_undo: true, undo_until: '2026-10-05T18:49:00Z' } as const;
        if (b.dry_run) return json(route, { dry_run: true, reading: ratio === 1 ? r : { ...r, ratio } });
        log.items = [r, ...log.items].sort((x, y) => (x.read_at < y.read_at ? 1 : -1)) as typeof log.items;
        return json(route, { dry_run: false, reading: r, log });
      }
      const b = body as { effective_date: string; factor: string; offset_kwh?: string; anchor_reading_id?: string; note?: string; dry_run?: boolean };
      const f = Number(b.factor);
      if (!(f >= 0.5 && f <= 2)) return err(route, 422, 'validation', 'המקדם חייב להיות בין 0.5 ל-2.', { fields: ['factor'] });
      if (log.first_calibration_date && b.effective_date < log.first_calibration_date) return err(route, 409, 'calibration_billed', 'התקופה עד 01.10.2026 כבר חויבה. אפשר לכייל רק מהתאריך הזה והלאה.', { fields: ['effective_date'] });
      const anchor = log.items.find((x) => x.id === b.anchor_reading_id);
      const offset = anchor && anchor.system_kwh != null ? Math.round((anchor.value_kwh - f * anchor.system_kwh) * 1000) / 1000 : Number(b.offset_kwh ?? 0);
      const c = { id: b.dry_run ? null : `c${log.calibrations.length + 10}`, effective_date: b.effective_date, effective_from: `${b.effective_date}T00:00:00Z`, factor: b.factor, offset_kwh: offset,
        anchor_reading_id: b.anchor_reading_id ?? null, note: b.note ?? null, in_force: false, created_at: '2026-10-04T18:49:00Z', created_by_name: 'דנה', voided_at: null, voided_by_name: null,
        void_reason: null, can_undo: true, undo_until: '2026-10-05T18:49:00Z' };
      if (b.dry_run) return json(route, { dry_run: true, calibration: c });
      log.calibrations = [c, ...log.calibrations];
      return json(route, { dry_run: false, calibration: c, log });
    }
    // METERS-RATIO-2790: the transformer ratio of a meter that goes on counting, worked out as the demo does it
    const rt = /^meters\/([^/?]+)\/ratio$/.exec(e);
    if (rt) {
      const w = st.meters.find((x) => x.id === decodeURIComponent(rt[1]));
      if (!w) return err(route, 404, 'not_found', 'המונה לא נמצא');
      if (!perms.includes('energy.manage')) return err(route, 403, 'forbidden', 'אין הרשאה');
      const now = opts.now ?? new Date().toISOString();
      const m = { ...out(w), name: w.display_name, accounts: w.used_in.map((u) => u.name), reading_kwh: w.value_kwh, month_kwh: w.month_kwh, ratio: w.ratio } as unknown as Meter;
      const included = opts.ratioIncluded === w.id;
      if (method === 'GET') return json(route, { ...demoRatioLog(m, now), included, ...opts.ratioSays?.log });
      if (included) return err(route, 409, 'ratio_included', 'הקריאות של המונה הזה כבר כוללות את יחס השנאי.');
      const b = body as { revision: number; ratio: number; effective_date: string; note?: string; dry_run?: boolean };
      if (b.revision !== w.revision) return err(route, 409, 'revision_conflict', 'המונה שונה בינתיים');
      try {
        const r = demoCorrectRatio(m, b, b.dry_run === true, now);
        if (!r.dry_run) Object.assign(w, { ratio: m.ratio, value_kwh: m.reading_kwh, month_kwh: m.month_kwh, revision: m.revision });
        return json(route, { ...r, preview: { ...r.preview, ...opts.ratioSays?.preview } });
      } catch (e2) {
        if (e2 instanceof ApiError) return json(route, e2.body, e2.status);
        throw e2;
      }
    }
    const one = /^meters\/([^/?]+)(\/(series|replace\/preview|replace))?/.exec(e);
    if (one) {
      const id = decodeURIComponent(one[1]);
      const m = st.meters.find((x) => x.id === id);
      if (!m) return err(route, 404, 'not_found', 'המונה לא נמצא');
      if (one[3] === 'series') {
        const hourly = url.searchParams.get('step') === '1h';
        const pts = fixtureSeries(id, hourly ? 24 : 30, hourly ? 3_600_000 : 86_400_000);
        return json(route, { meter_id: id, step: url.searchParams.get('step'), unit: 'kWh', items: pts.map((x) => ({ start: x.t, end: x.t, kwh: x.kwh, wh: Math.round(x.kwh * 1000), coverage: 'full' })) });
      }
      if (one[3] === 'replace/preview') {
        // RELEASE-2570-TRAIN (FIX-UTIL3-2571 CU3-03): the preview the dialog shows before the replacement; nothing changes
        const b = body as { revision: number; old_final_reading_kwh: number; new_start_reading_kwh: number; ratio?: number };
        if (b.revision !== m.revision) return err(route, 409, 'revision_conflict', 'המונה שונה בינתיים');
        const ratio = m.ratio ?? 1;
        if (ratio !== 1) {
          const next = b.ratio ?? ratio; // METERS-RATIO-2790: the new meter may have another transformer
          const [last, shown, start] = [m.value_kwh ?? 0, ((opts.ratio?.shown_kwh ?? 0) / ratio) * next, b.new_start_reading_kwh * next];
          const jump = Math.abs(shown - start) > next;
          return json(route, { at: '2026-10-04T18:49:00Z', warnings: jump ? [{ code: 'start_jump', at: null }] : [], needs_confirm: jump, undo_window_hours: 24,
            final: { effect: 'allocation', reason: 'replacement_final', from: '2026-10-04T18:00:00Z', to: '2026-10-04T18:49:00Z', last_reading_kwh: last,
              added_kwh: Math.max(0, b.old_final_reading_kwh * ratio - last), typical_daily_kwh: null, expected_kwh: null },
            start: { ratio: next, reading_kwh: start, shown_kwh: shown, added_kwh: shown - start, old_meter_shown: false } });
        }
        return json(route, { at: '2026-10-04T18:49:00Z', warnings: [], needs_confirm: false, undo_window_hours: 24,
          ...(opts.shown?.id === id && Math.abs(opts.shown.kwh - b.new_start_reading_kwh) > 1 ? { warnings: [{ code: 'start_jump', at: null }], needs_confirm: true } : {}),
          start: opts.shown?.id === id
            ? { ratio, reading_kwh: b.new_start_reading_kwh, shown_kwh: opts.shown.kwh, added_kwh: opts.shown.kwh - b.new_start_reading_kwh, old_meter_shown: false }
            : { ratio, reading_kwh: b.new_start_reading_kwh, shown_kwh: null, added_kwh: null, old_meter_shown: true },
          final: { effect: 'allocation', reason: 'replacement_final', from: '2026-10-04T18:00:00Z', to: '2026-10-04T18:49:00Z', last_reading_kwh: 4598,
            added_kwh: Math.max(0, (b.old_final_reading_kwh ?? 0) - 4598), typical_daily_kwh: null, expected_kwh: null } });
      }
      if (one[3] === 'replace') {
        const b = body as { revision: number; new_start_reading_kwh: number; note?: string; ratio?: number };
        if (b.revision !== m.revision) return err(route, 409, 'revision_conflict', 'המונה שונה בינתיים');
        const list = epochsOf(id);
        const open = list.find((x) => !x.ended_at);
        if (open) open.ended_at = '2026-10-04T18:49:00Z';
        list.push({ id: `e${list.length}`, started_at: '2026-10-04T18:49:00Z', ended_at: null, start_reading_wh: b.new_start_reading_kwh * 1000, reason: 'replaced', note: b.note ?? null });
        if (b.ratio) m.ratio = b.ratio;
        m.revision += 1;
        return json(route, { ...out(m), epochs: list, used_in: m.used_in });
      }
      if (method === 'GET') return json(route, { ...out(m), epochs: epochsOf(id), used_in: m.used_in, new_meter_kwh: opts.shown?.id === id ? opts.shown.kwh : null, ...(opts.waiting?.id === id ? { held: { value_kwh: 1, at: new Date().toISOString(), until: opts.waiting.until } } : {}) });
      if (method === 'PATCH') {
        const b = body as { revision: number; status?: 'active' | 'paused'; display_name?: string; floor_id?: string | null; unit_id?: string | null; main?: boolean; stale_after_minutes?: number | null };
        if (b.revision !== m.revision) return err(route, 409, 'revision_conflict', 'המונה שונה בינתיים');
        if (b.display_name !== undefined) {
          const nm = b.display_name.trim();
          if (!nm || nm.length > 120) return err(route, 422, 'validation', 'שם המונה אינו תקין', { fields: ['display_name'] });
          if (nm !== m.display_name && st.meters.some((o) => o.id !== m.id && o.status !== 'retired' && o.display_name.trim().toLowerCase() === nm.toLowerCase())) return err(route, 409, 'meter_name_taken', 'קיים כבר מונה בשם הזה, לא ניתן להקים שני מונים באותו שם');
          m.display_name = nm;
        }
        if (b.stale_after_minutes !== undefined) m.stale_after_minutes = b.stale_after_minutes;
        if (b.status) {
          m.status = b.status;
          m.state = b.status === 'paused' ? 'paused' : 'reporting';
        }
        if (b.main !== undefined) m.main = b.main;
        if ('floor_id' in b || 'unit_id' in b) m.place = demoPlace({ floor_id: b.floor_id ?? null, unit_id: b.unit_id ?? null });
        m.revision += 1;
        return json(route, out(m));
      }
      if (method === 'DELETE') {
        if (m.used_in.length) return err(route, 409, 'meter_in_use', 'המונה נמצא בקבוצת מונים, ולכן אי אפשר להסיר אותו', { accounts: m.used_in.map((u) => u.name) });
        m.status = 'retired';
        m.state = 'retired';
        return json(route, out(m));
      }
    }
    if (e === 'settings') {
      if (opts.settings === 'error') return err(route, 500, 'internal', 'השרת לא ענה');
      if (method === 'PATCH') {
        const range: Record<string, [number, number]> = { 'energy.raw_retention_days': [7, 366], 'energy.interval_retention_months': [3, 120], 'energy.bill_retention_years': [1, 15], 'energy.draft_retention_days': [7, 365], 'energy.measure_detail_days': [1, 366], 'energy.measure_summary_months': [1, 120] };
        for (const [k, v] of Object.entries(body as Record<string, number>)) if (!range[k] || v < range[k][0] || v > range[k][1]) return err(route, 422, 'validation', `הערך חייב להיות בין ${range[k]?.[0]} ל-${range[k]?.[1]}`);
        Object.assign(st.settings, body);
      }
      const sys = perms.includes('system.configure');
      const mgr = perms.includes('energy.manage');
      const vol = opts.volume;
      const MB = 1_048_576;
      return json(route, {
        values: { ...st.settings, 'energy.stale_after_minutes': 60 },
        editable: { 'energy.raw_retention_days': sys, 'energy.interval_retention_months': sys, 'energy.bill_retention_years': sys, 'energy.draft_retention_days': mgr, 'energy.measure_detail_days': sys, 'energy.measure_summary_months': sys },
        ranges: { 'energy.raw_retention_days': { min: 7, max: 366 }, 'energy.interval_retention_months': { min: 3, max: 120 }, 'energy.bill_retention_years': { min: 1, max: 15 }, 'energy.draft_retention_days': { min: 7, max: 365 }, 'energy.measure_detail_days': { min: 1, max: 366 }, 'energy.measure_summary_months': { min: 1, max: 120 } },
        storage: {
          energy_db_bytes: 308 * MB, ...(opts.splitDays !== undefined && { split_days: opts.splitDays }), ...(vol && { disk_free_bytes: vol.free, state_history: { days: 30, sensors: 26, rows: 1000, bytes: 64_000 } }),
          classes: Object.fromEntries(Object.entries({ raw: 212, intervals: 96, daily: 2, ...(vol && { drafts: 0, measure_detail: 3, measure_summary: 1 }) }).map(([k, mb]) => [k, { rows: 1, bytes_estimate: mb * MB, ...(vol && { oldest_at: vol.oldest[k] ?? null }) }])),
          estimate: { meters: st.meters.length },
        },
      });
    }
    return err(route, 404, 'not_found', 'לא נמצא');
  });
  return st;
}

export const SKINS = SKIN_IDS;

/** The URL of a screen: skin and scheme as the dev query, the route as the hash. */
export const url = (hash: string, skin = 'classic', scheme: 'light' | 'dark' = 'light') => `/?design=a&skin=${skin}&scheme=${scheme}#${hash}`;
