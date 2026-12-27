/**
 * METER-CONTROL-2780: the meter control page without a backend. The answers are the server's own models (docs/changes/METER-CONTROL-SERVER-2780.md),
 * made of the demo's meters and accounts, so the page always runs one code. The demo's own meters have a counter and nothing else: the page shows
 * what it shows for such an installation. The invented building of the mockup and of the tests (src/meter-control/building.ts) brings what its
 * meters measure, their history and their tree.
 */
import { ApiError } from '../api/client';
import { listMeters, totalParts, type Meter } from '../api/electricity-meters';
import { spotOf } from './unit-name';
import { elec } from '../api/electricity-billing';
import type { ControlAdapter, HistoryAsk, LimitKey, LimitSettings, MeterControl, MeterTree, SumSettings } from '../api/electricity-control';
import type * as Wire from '../api/generated/wire-consumption';
import { ALERT_KINDS, TIMED_KINDS, num, readingsOf, type AlertKind, type Role, type TimedKind } from '../meter-control/model';
import { DEFAULT_LIMITS, alertsOf, belowOf, gapOf, type Judged } from '../meter-control/rules';
import { energyAccess } from './access';
import { totalsOf } from './totals-mock';

/** What a building brings to the demo. */
interface ControlBuilding {
  now(): number;
  measured(): Wire.MeasurementList;
  lines(): Wire.PowerLines;
  history(ask: HistoryAsk): Wire.MeterHistory;
  /** What feeds what, by meter (null = fed from outside); a meter it does not name was not placed yet. */
  tree: Readonly<Record<string, string | null>>;
  /** What it offers for a meter nobody placed; without it the offer is made from the floors. */
  offers?: Readonly<Record<string, string | null>>;
  facts(id: string): { model: string | null; address: number | null; yesterday_kwh: number | null };
  since(id: string, kind: AlertKind): number | null;
}

const NO_LINE = 'none';
const iso = (t: number): string => new Date(t).toISOString();
/** The demo's own meters: counters alone, read now. */
const plain = (list: readonly Meter[]): ControlBuilding => ({
  now: () => Date.now(),
  measured: () => ({
    connected: true, fresh_for_seconds: 1200, not_reporting_after_seconds: 3600,
    items: list.map((m) => ({
      meter_id: m.id, name: m.name, status: m.status === 'paused' ? 'paused' : 'active', state: m.status === 'stale' ? 'not_reporting' : m.status, main: !!m.main, place: m.place ?? null, link: { state: NO_LINE, power_read_at: null, detail_read_at: null },
      not_reporting_after_seconds: 60 * (m.silent_after ?? 60),
      values: [{ key: 'energy_import', slot: null, value: m.status === 'reporting' ? m.reading_kwh : null, unit: 'kWh', state: m.status === 'reporting' ? 'ok' : 'stale', reason: m.status === 'reporting' ? null : 'old_reading', read_at: m.last_report_at, last_value: m.reading_kwh }],
    })),
  }),
  lines: () => ({ start: 0, step_seconds: 900, unit: 'kW', reason: 'no_history', items: [] }),
  history: (a) => ({ key: a.key, unit: null, start: Math.round(Date.now() / 1000) - 86_400, end: Math.round(Date.now() / 1000), step_seconds: 900, kept_from: null, items: a.meter_ids.map((meter_id) => ({ meter_id, slot: null, t: [], v: [], lo: null, hi: null, min: null, max: null, mean: null, reason: 'not_measured' as const })) }),
  tree: {},
  facts: () => ({ model: null, address: null, yesterday_kwh: null }),
  since: () => null,
});

let building: ControlBuilding | null = null;
let tree: Map<string, string | null> | null = null;
let revision = 0;
let limits: LimitSettings['values'] | null = null;
let sums: SumSettings['values'] = { unplaced_mains: 'units', place_sums: 'place', viewer_names: 'name' };
let messages: Record<TimedKind, { enabled: boolean; revision: number }> | null = null;

export function demoControlBuilding(b: ControlBuilding): void {
  building = b;
  tree = null;
}
/** How the sums are shown, as if somebody had chosen it in the settings. */
export function demoSums(v: Partial<SumSettings['values']>): void {
  sums = { ...sums, ...v };
}
const refuse = (status: number, code: string, details: Record<string, unknown> = {}): never => {
  throw new ApiError(status, { code, user_message: '', retryable: false, correlation_id: 'demo', details });
};
const wait = <T>(v: T): Promise<T> => new Promise((r) => setTimeout(() => r(v), 60));

const RANGES: LimitSettings['ranges'] = {
  stale_after_minutes: [15, 1440],
  alert_voltage_nominal: [100, 500], alert_voltage_pct: [1, 30], alert_spread_pct: [5, 200], alert_spread_min_a: [0, 1000], alert_pf_min_pct: [50, 100], alert_pf_min_kva: [0, 1000], alert_gap_pct: [1, 100], alert_gap_min_kw: [0, 1000],
  alert_start_minutes: [0, 120], alert_end_minutes: [0, 120], alert_keep_months: [1, 120],
};
const values = (): LimitSettings['values'] => (limits ??= {
  stale_after_minutes: 60,
  alert_voltage_nominal: 230, alert_voltage_pct: 10, alert_spread_pct: 40, alert_spread_min_a: 5, alert_pf_min_pct: 92, alert_pf_min_kva: 2, alert_gap_pct: 5, alert_gap_min_kw: 1, alert_start_minutes: 10, alert_end_minutes: 10, alert_keep_months: 12,
});
function rules(): Wire.AlertLimits {
  const v = values();
  const off = (v.alert_voltage_nominal * v.alert_voltage_pct) / 100;
  return {
    ...DEFAULT_LIMITS, silent_after_minutes: v.stale_after_minutes, voltage_nominal: v.alert_voltage_nominal, voltage_pct: v.alert_voltage_pct, voltage_low: v.alert_voltage_nominal - off, voltage_high: v.alert_voltage_nominal + off, spread_pct: v.alert_spread_pct, spread_min_a: v.alert_spread_min_a,
    pf_min: v.alert_pf_min_pct / 100, pf_min_kva: v.alert_pf_min_kva, gap_pct: v.alert_gap_pct, gap_min_kw: v.alert_gap_min_kw, start_after_minutes: v.alert_start_minutes, end_after_minutes: v.alert_end_minutes,
  };
}

const sum = (list: readonly (number | null)[]): number | null => (list.some((v) => v !== null) ? list.reduce<number>((a, v) => a + (v ?? 0), 0) : null);

async function answer(): Promise<{ b: ControlBuilding; list: Meter[]; parents: Map<string, string | null>; said: MeterControl }> {
  const [list, accounts] = await Promise.all([listMeters(), elec().listAccounts()]);
  const b = building ?? plain(list);
  const parents = (tree ??= new Map(Object.entries(b.tree)));
  const ids = new Set(list.map((m) => m.id));
  const parentOf = (id: string): string | null => (ids.has(parents.get(id) ?? '') ? (parents.get(id) ?? null) : null);
  const got = new Map(b.measured().items.map((m) => [m.meter_id, m]));
  const judged = list.map((m): Judged => ({ id: m.id, status: m.status, parent: parentOf(m.id), values: m.status === 'paused' ? {} : readingsOf(got.get(m.id) ?? { state: 'reporting', values: [] }) }));
  const { bills, manage } = energyAccess();
  const whole = !/[?&]whole=closed\b/.test(typeof window === 'undefined' ? '' : window.location.hash); // the answer to a person whose page of meter control is closed
  const limit = rules();
  const at = (id: string, kind: AlertKind): string => iso(b.since(id, kind) ?? b.now());
  const own = new Map(list.map((m) => [m.id, m.silent_after]));
  const limitOf = (id: string): Record<AlertKind, number | null> => ({ silent: own.get(id) ?? limit.silent_after_minutes, voltage: null, spread: limit.spread_pct, pf: limit.pf_min, gap: limit.gap_pct, limit: null, never: null });
  const alerts = judged.flatMap((j): Wire.MeterAlert[] => alertsOf(j, judged, limit).map((a) => ({
    id: `${j.id}-${a.kind}`, meter_id: j.id, meter_name: list.find((m) => m.id === j.id)?.name ?? '', kind: a.kind, slot: a.slot || null, value: a.value, limit: a.kind === 'voltage' ? ((a.value ?? 0) < limit.voltage_nominal ? limit.voltage_low : limit.voltage_high) : limitOf(j.id)[a.kind],
    missing: a.missing, started_at: at(j.id, a.kind), ended_at: null, end_reason: null,
  })));
  const meters = list.map((m, i): Wire.ControlMeter => {
    const j = judged[i] as Judged;
    const feeds = judged.filter((x) => x.parent === m.id).length;
    const gap = gapOf(j, judged);
    const below = belowOf(j, judged);
    const mine = accounts.map((a) => a.account).filter((a) => a.formula.meter_ids.includes(m.id));
    const owner = mine.length === 1 ? mine[0]?.customer : null;
    const role: Role = feeds ? (j.parent ? 'board' : 'main') : m.main ? 'board' : m.place?.unit_id ? 'unit' : 'shared';
    return {
      meter_id: m.id, name: m.name, role, parent_id: j.parent, placed: parents.has(m.id), feeds, ...b.facts(m.id), customer: owner && (bills || manage) ? { id: owner.id, name: owner.name } : null, accounts: mine.map((a) => ({ id: a.id, name: a.name })),
      gap: gap && { own_kw: gap.own, sum_kw: gap.sum, gap_kw: gap.gap, gap_pct: gap.pct, missing: gap.missing, count: gap.count }, below: whole && below ? { load_kw: below.load, worked: below.worked, measured: below.measured, count: below.count } : null, alerts: alerts.filter((a) => a.meter_id === m.id).map((a) => a.kind),
    };
  });
  const parts = totalParts(list, (id) => (parents.has(id) || judged.some((x) => x.parent === id) ? parentOf(id) : undefined));
  const tops = parts ? meters.filter((m) => m.role === 'main') : [];
  const load = (id: string): number | null => num(judged.find((j) => j.id === id) ?? { values: {} }, 'power');
  // the server's rule: the units stand for a main meter without a load, and for several that nobody placed, and the load is worked out
  const main = !!tops.length && tops.every((m) => load(m.meter_id) !== null);
  const units = !parts || (tops.length && !main) ? meters.filter((m) => (m.role === 'unit' || m.role === 'shared') && load(m.meter_id) !== null) : [];
  const top = units.length ? units : !parts ? [] : tops.length ? tops : meters.filter((m) => !m.parent_id && parts.some((p) => p.id === m.meter_id));
  const live = judged.some((j) => Object.keys(j.values).some((k) => k.startsWith('power')));
  const missing = live ? [...new Set([...tops, ...top])].filter((m) => load(m.meter_id) === null).length : 0;
  const power = tops.length && !main && !units.length ? null : sum(top.map((m) => load(m.meter_id)));
  const { start, step_seconds, items } = b.lines();
  const lines = items.filter((l) => top.some((m) => m.meter_id === l.meter_id));
  const day = Array.from({ length: (lines[0]?.values.length ?? 0) / 2 }, (_, i) => sum(lines.map((l) => l.values[i + l.values.length / 2] ?? null)));
  const peak = day.reduce<number>((best, v, i) => ((v ?? -1) > (day[best] ?? -1) ? i : best), 0);
  const half = (lines[0]?.values.length ?? 0) / 2;
  const count = (s: Meter['status']): number => list.filter((m) => m.status === s).length;
  return {
    b, list, parents,
    said: {
      now: iso(b.now()), connected: true, reason: !list.length ? 'no_meters' : live ? null : 'no_measurements', tree: { configured: parents.size > 0, revision, not_placed: list.filter((m) => !parents.has(m.id)).length }, limits: limit, customers_visible: bills || manage, whole_tree: whole,
      summary: {
        totals: { ...totalsOf(list, list, (id) => (parents.has(id) || judged.some((x) => x.parent === id) ? parentOf(id) : undefined), (id) => b.facts(id).yesterday_kwh), unplaced_dash: sums.unplaced_mains === 'dash' },
        source: list.length && (parts || units.length) ? (tops.length && !units.length ? 'main' : 'meters') : null, meter_ids: top.map((m) => m.meter_id), power_kw: power, power_reason: (power !== null ? null : !parts ? 'several_mains' : live ? 'not_reporting' : 'no_power') as Wire.ControlSummary['power_reason'],
        power_read_at: main && tops.length === 1 ? (got.get(tops[0]?.meter_id ?? '')?.link.power_read_at ?? null) : null, missing, yesterday_kw: sum(lines.map((l) => l.values.at(half - 1) ?? null)), peak_kw: day.length ? (day[peak] ?? null) : null, peak_at: day.length ? iso((start + (peak + half) * step_seconds) * 1000) : null,
        today_kwh: sum((parts ?? []).map((m) => m.today_kwh)), yesterday_kwh: sum((parts ?? []).map((m) => b.facts(m.id).yesterday_kwh)), meters: { total: list.length, reporting: count('reporting'), not_reporting: count('stale'), paused: count('paused') },
        alerts: Object.fromEntries(ALERT_KINDS.map((k) => [k, alerts.filter((a) => a.kind === k).length])) as unknown as Wire.AlertCounts,
      } as Wire.ControlSummary,
      meters, alerts,
    },
  };
}

/** A proposal for a meter nobody placed: by its unit, its floor or the one main meter, as the server words it. */
function propose(m: Meter, list: readonly Meter[], offers: ControlBuilding['offers']): Pick<Wire.MeterFeed, 'suggested_parent_id' | 'suggestion'> {
  const offer = offers?.[m.id];
  if (offer) return { suggested_parent_id: offer, suggestion: m.main ? 'main_name' : m.place?.unit_id ? 'unit_kind' : 'shared' };
  const mains = list.filter((x) => x.main && x.id !== m.id);
  const top = mains[0];
  if (!top || m === list.find((x) => x.main)) return { suggested_parent_id: null, suggestion: null };
  if (m.main) return { suggested_parent_id: top.id, suggestion: 'main_name' };
  const here = mains.slice(1).find((x) => x.floor_id && x.floor_id === m.floor_id);
  return here ? { suggested_parent_id: here.id, suggestion: 'floor' } : { suggested_parent_id: top.id, suggestion: mains.length === 1 ? 'only_main' : spotOf(m).id?.startsWith('shared') ? 'shared' : 'floor' };
}
async function treeNow(): Promise<MeterTree> {
  const { b, list, parents } = await answer();
  return {
    revision, configured: parents.size > 0, editable: energyAccess().manage, reason: list.length ? null : 'no_meters',
    items: list.map((m) => ({ meter_id: m.id, name: m.name, status: m.status === 'paused' ? 'paused' : 'active', main: !!m.main, place: m.place ?? null, parent_id: parents.get(m.id) ?? null, placed: parents.has(m.id), ...(parents.has(m.id) ? { suggested_parent_id: null, suggestion: null } : propose(m, list, b.offers)) })),
  };
}

const adapter: ControlAdapter = {
  control: async () => (await answer()).said,
  measured: async () => (await answer()).b.measured(),
  lines: async () => (await answer()).b.lines(),
  history: async (a) => wait((await answer()).b.history(a)),
  alerts: async (a) => {
    const { said, b } = await answer();
    const open = said.alerts.filter((x) => !a.kind || x.kind === a.kind);
    // the demo's own past: the same kinds, two days ago, each back to normal within the hour
    const ended = said.alerts.filter((x) => x.kind !== 'never' && (!a.kind || x.kind === a.kind)).map((x, i): Wire.MeterAlert => {
      const from = b.now() - (30 + i * 7) * 3_600_000;
      return { ...x, id: `${x.id}-past`, started_at: iso(from), ended_at: iso(from + (12 + i * 9) * 60_000), end_reason: 'back_to_normal' };
    });
    return wait({ items: (a.state === 'open' ? open : ended).slice(0, a.limit), counts: said.summary.alerts, next_before: null });
  },
  tree: () => treeNow(),
  saveTree: async (from, items) => {
    if (from !== revision) return refuse(409, 'revision_conflict', { current_revision: revision });
    const next = new Map((await answer()).parents);
    for (const i of items) next.set(i.meter_id, i.parent_id);
    for (const start of next.keys()) {
      const seen = new Set<string>();
      for (let at: string | null | undefined = start; at; at = next.get(at)) {
        if (seen.has(at)) return refuse(422, seen.size === 1 ? 'tree_self' : 'tree_cycle', { meter_ids: [...seen] });
        seen.add(at);
      }
    }
    tree = next;
    revision += 1;
    return treeNow();
  },
  limits: () => wait({ values: { ...values() }, ranges: RANGES, editable: energyAccess().manage }),
  saveLimits: (v) => {
    for (const [k, x] of Object.entries(v) as [LimitKey, number][]) if (!(x >= RANGES[k][0] && x <= RANGES[k][1])) return refuse(422, 'validation', { fields: [`energy.${k}`] });
    limits = { ...values(), ...v };
    return adapter.limits();
  },
  sums: () => wait({ values: { ...sums }, editable: energyAccess().manage }),
  saveSums: (v) => {
    demoSums(v);
    return adapter.sums();
  },
  messages: () => wait((messages ??= Object.fromEntries(TIMED_KINDS.map((k) => [k, { enabled: false, revision: 1 }])) as NonNullable<typeof messages>)),
  saveMessage: async (kind, enabled, revision) => {
    const all = (await adapter.messages()) as NonNullable<typeof messages>;
    if (all[kind].revision !== revision) return refuse(409, 'settings_conflict');
    messages = { ...all, [kind]: { enabled, revision: revision + 1 } };
    return messages[kind];
  },
};
export const demoControl = (): ControlAdapter => adapter;
