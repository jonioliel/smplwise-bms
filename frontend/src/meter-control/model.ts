/**
 * METER-CONTROL-2780: the rules of the meter control page, with no DOM. A meter is the meter of the meters page (its name, state,
 * place, reading, today and month come from there) with what `GET /energy/measurements` (METERS-EASY-CONNECT-2780) says about it now: every
 * value with its state, its reason and the time it was read. A fresh 0 is 0; a missing or an old value is never drawn as 0.
 *
 * The alerts, the difference of a board and what feeds what come from the server (docs/changes/METER-CONTROL-SERVER-2780.md). What is computed
 * here, and marked as computed on the screen: the spread between the phases, and the sum of the meters of a chosen place.
 */
import type { MeterStatus } from '../api/electricity-meters';
import type * as Wire from '../api/generated/wire-consumption';

export type ValueKey = 'power' | 'reactive_power' | 'apparent_power' | 'power_factor' | 'voltage' | 'current' | 'frequency' | 'energy_import' | 'energy_export';
/** '' = the whole meter, '1' '2' '3' = a phase. */
export type Slot = '' | '1' | '2' | '3';
export const PHASES: readonly Slot[] = ['1', '2', '3'];
/** `late`: the reading is on its way (older than usual, the meter still reports) - the last value stands, with its hour, and nothing is wrong. */
type ValueState = 'ok' | 'late' | 'stale' | 'missing';
export interface Reading {
  value: number | null;
  /** `old`: the meter reports (its counter moves), but this value was read long ago - a meter connected before the wizard, without a clock of its
   * readings. The last value is shown with its hour, never as a current one. */
  state: ValueState | 'old';
  reason: string | null;
  readAt: number | null;
  /** The last value that was read, when there is no current one. */
  last: number | null;
}

export const ms = (iso: string | null): number | null => (iso ? Date.parse(iso) : null);
/** The values of a meter by their name and phase, from `GET /energy/measurements`. */
export const readingsOf = (m: Pick<Wire.MeterMeasurements, 'state' | 'values'>): Record<string, Reading> =>
  Object.fromEntries(m.values.filter((v) => v.key !== 'tariff').map((v) => [valueId(v.key as ValueKey, (v.slot ?? '') as Slot), { value: v.value, state: v.state === 'stale' && m.state === 'reporting' ? 'old' : v.state, reason: v.reason, readAt: ms(v.read_at), last: v.state === 'ok' ? v.value : v.last_value }]));
export type Role = 'main' | 'board' | 'unit' | 'shared';
export interface ControlMeter {
  id: string;
  name: string;
  /** The word of the meters page: reporting, not reporting, paused. An alert stands beside it, never instead of it. */
  status: MeterStatus;
  model: string;
  role: Role;
  /** The meter that feeds this one (null = nothing here feeds it, or nobody said yet: see `placed`). */
  parent: string | null;
  /** Whether somebody said what feeds it. */
  placed: boolean;
  floor: string;
  floorName: string;
  /** Its unit, or the shared meters of its floor: the row of the places tree it belongs to. */
  spotId: string;
  spot: string;
  /** The kind of its unit (a key to group by) and the word for it ("shop", "hotel room" ...): the words of the building, not a fixed list. */
  type: string;
  typeName: string;
  customer: string | null;
  customerId: string | null;
  /** Whose it is, in words: the customer; a meter two accounts share; a unit without a customer; else (or when this person may not see
   * customers) what it is. */
  whose: string;
  /** The accounts whose formula holds the meter. */
  accounts: readonly { id: string; name: string }[];
  /** The address of the meter on its gateway, when it says one. */
  address: number | null;
  powerReadAt: number | null;
  detailReadAt: number | null;
  values: Readonly<Record<string, Reading>>;
  /** The three columns of the meters page (kWh): the reading, today and the month so far; null = nothing was measured. */
  reading: number | null;
  today: number | null;
  month: number | null;
  /** Yesterday until this hour (kWh): the fair partner of "today so far". */
  yesterday: number | null;
  /** The difference between its load and the meters it feeds, as the server works it out; null = it feeds none, or has no value now. */
  gap: Gap | null;
  /** What passes through it and what is measured under it, as the server says; null = it feeds none, or this person does not see the whole tree. */
  below: Below | null;
}
/** METERS-DIAGRAM-ALL-2830: a meter that feeds others, as the server counts it in the meter above it: its own load (kW), or - `worked` - the sum of the meters
 * under it; and how many of all the meters under it, on every level, are measured now. */
export interface Below {
  load: number | null;
  worked: boolean;
  measured: number;
  count: number;
}

/** The 25 values of a three-phase meter: 7 of the whole meter and 6 of every phase. */
const TOTAL_KEYS: readonly ValueKey[] = ['power', 'reactive_power', 'apparent_power', 'power_factor', 'frequency', 'energy_import', 'energy_export'];
export const PHASE_KEYS: readonly ValueKey[] = ['voltage', 'current', 'power', 'reactive_power', 'apparent_power', 'power_factor'];
export const ALL_VALUES: readonly { key: ValueKey; slot: Slot }[] = [
  ...TOTAL_KEYS.map((key) => ({ key, slot: '' as Slot })),
  ...PHASES.flatMap((slot) => PHASE_KEYS.map((key) => ({ key, slot }))),
];

/** The limits of the alerts: settings of the installation, sent with the answer of the page. */
export type Limits = Wire.AlertLimits;

const NONE: Reading = { value: null, state: 'missing', reason: null, readAt: null, last: null };
const valueId = (key: ValueKey, slot: Slot = ''): string => `${key}:${slot}`;
type Values = Pick<ControlMeter, 'values'>;
export const read = (m: Values, key: ValueKey, slot: Slot = ''): Reading => m.values[valueId(key, slot)] ?? NONE;
export const num = (m: Values, key: ValueKey, slot: Slot = ''): number | null => read(m, key, slot).value;

/** The largest distance of a phase from the mean of the three, in percent of the mean; null without three values or with a mean of 0. */
export function spread(m: Values, key: 'voltage' | 'current'): number | null {
  const v = PHASES.map((s) => shown(m, key, s));
  if (v.some((x) => x === null)) return null;
  const n = v as number[];
  const mean = n.reduce((a, b) => a + b, 0) / n.length;
  if (mean <= 0) return null;
  return (Math.max(...n.map((x) => Math.abs(x - mean))) / mean) * 100;
}

/** The reading is late: ordinary, with its hour. */
export const isLate = (m: ControlMeter): boolean => m.status === 'reporting' && read(m, 'power').state === 'late';
/** The meter reports, and its values were read long ago. */
export const isOld = (m: ControlMeter): boolean => m.status === 'reporting' && read(m, 'power').state === 'old';
/** A value that stands with its hour: a late one, or an old one of a meter that reports. */
export const stands = (r: Reading): boolean => r.state === 'late' || r.state === 'old';
/** The value the screen shows: the current one, or the last one of a reading that stands with its hour. It is never added to a sum. */
export const shown = (m: Values, key: ValueKey, slot: Slot = ''): number | null => {
  const r = read(m, key, slot);
  return stands(r) ? r.last : r.value;
};
export type AlertKind = 'silent' | 'voltage' | 'spread' | 'pf' | 'gap' | 'limit' | 'never';
/** In order of weight; the first three groups need a person today, a meter that never counted is a check for the next visit. */
export const ALERT_KINDS: readonly AlertKind[] = ['silent', 'voltage', 'spread', 'pf', 'gap', 'limit', 'never'];
/** METER-LEVEL-MEMORY-2800: a limit that is too low stands until a person sets it: it has no times and no message, and is in the list only when there is one. */
export type TimedKind = Exclude<AlertKind, 'limit'>;
export const TIMED_KINDS = ALERT_KINDS.filter((k): k is TimedKind => k !== 'limit');
export interface MeterAlert {
  kind: AlertKind;
  meter: ControlMeter;
  /** The measured (or computed) value and the phase it belongs to. */
  value: number | null;
  /** What it was held against. */
  limit?: number | null;
  slot: Slot;
  /** Since when (ms); null = since the meter was added. */
  since: number | null;
  /** When it ended (ms); null = it stands. */
  until: number | null;
  /** A difference: how many of the meters under it have no value now (their load is in the difference). */
  missing: number;
  /** Not reporting: the unit its readings come in, when they cannot be counted (METER-UNIT-FLIP-2810). */
  otherUnit?: string | null;
}

export interface Gap {
  /** The meter's own load, the sum of the meters under it that answer, and the difference (kW). */
  own: number;
  sum: number;
  gap: number;
  pct: number | null;
  /** Meters under it without a value now: the difference holds their load too. */
  missing: number;
  count: number;
}
/** Whether a difference is past the limits of its alert: a few percent of a small load are not. */
export const farGap = (g: Pick<Gap, 'own' | 'pct'>, limits: Pick<Limits, 'gap_pct' | 'gap_min_kw'>): boolean => g.pct !== null && g.own >= limits.gap_min_kw && Math.abs(g.pct) > limits.gap_pct;
/** All the meters under a meter, on every level. */
export function underOf(m: Pick<ControlMeter, 'id'>, all: readonly ControlMeter[]): ControlMeter[] {
  const seen = new Set([m.id]);
  const out: ControlMeter[] = [];
  for (let way = [m.id]; way.length; ) {
    const from = new Set(way);
    const next = all.filter((x) => x.parent !== null && from.has(x.parent) && !seen.has(x.id));
    next.forEach((x) => seen.add(x.id));
    out.push(...next);
    way = next.map((x) => x.id);
  }
  return out;
}
export const childrenOf = (m: Pick<ControlMeter, 'id'>, all: readonly ControlMeter[]): ControlMeter[] => all.filter((x) => x.parent === m.id);
/** Whether a meter measures anything besides its counter (one that was connected with its counter alone has no live values). */
export const isLive = (m: Values): boolean => Object.keys(m.values).some((k) => !k.startsWith('energy'));
/** The phases a meter measures: three, one, or none (a meter that says its load and nothing of its phases). */
export const phasesOf = (m: Values): Slot[] => PHASES.filter((s) => PHASE_KEYS.some((k) => m.values[valueId(k, s)]));

/** How many of these meters somebody should look at: an alert stands, or it does not report. */
export const toCheck = (meters: readonly ControlMeter[], alerts: ReadonlyMap<string, readonly MeterAlert[]>): number =>
  meters.filter((m) => ['alert', 'silent'].includes(lookOf(m, alerts.get(m.id) ?? []))).length;
/** How a meter is drawn: its state, or an alert it has beside the state. A late reading is drawn as an ordinary one. */
export type Look = 'ok' | 'late' | 'old' | 'alert' | 'never' | 'silent' | 'paused';
export function lookOf(m: ControlMeter, alerts: readonly MeterAlert[]): Look {
  if (m.status === 'paused') return 'paused';
  if (m.status === 'stale') return 'silent';
  if (alerts[0]) return alerts[0].kind === 'never' ? 'never' : 'alert';
  return isLate(m) ? 'late' : isOld(m) ? 'old' : 'ok';
}

export type GroupBy = 'floor' | 'type' | 'board';
export interface MeterGroup {
  id: string;
  label: string;
  meters: ControlMeter[];
}
/** The list in groups, in the order `order` gives (a group the order does not name goes last, in the order it was met). */
export function groupMeters(meters: readonly ControlMeter[], keyOf: (m: ControlMeter) => string, label: (id: string) => string, order: readonly string[] = []): MeterGroup[] {
  const by = new Map<string, ControlMeter[]>();
  for (const m of meters) by.set(keyOf(m), [...(by.get(keyOf(m)) ?? []), m]);
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...by.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([id, list]) => ({ id, label: label(id), meters: list }));
}

type Line = { kind: 'head'; id: string; label: string; count: number; more: boolean } | { kind: 'meter'; meter: ControlMeter };
/** The groups cut into pages of `per` lines: a page that starts inside a group repeats its heading, and no page ends on a heading. */
export function pageLines(groups: readonly MeterGroup[], per: number): Line[][] {
  const size = Math.max(2, Math.floor(per));
  const pages: Line[][] = [];
  let page: Line[] = [];
  const flush = () => {
    if (page.length) pages.push(page);
    page = [];
  };
  for (const g of groups) {
    let more = false;
    let i = 0;
    while (i < g.meters.length) {
      if (page.length >= size - 1) flush();
      page.push({ kind: 'head', id: g.id, label: g.label, count: g.meters.length, more });
      while (i < g.meters.length && page.length < size) {
        page.push({ kind: 'meter', meter: g.meters[i] as ControlMeter });
        i += 1;
      }
      more = true;
    }
  }
  flush();
  return pages;
}

const norm = (s: string) => s.toLowerCase().replace(/["'\u05f3\u05f4]/g, '').replace(/\s+/g, ' ').trim();
/** Every word of the query is in the meter's words (its name, unit, customer, floor or board). */
export function matches(words: readonly (string | null)[], query: string): boolean {
  const hay = norm(words.filter(Boolean).join(' '));
  return norm(query).split(' ').every((w) => hay.includes(w));
}

/** Columns and rows that show `n` equal tiles in a `w` x `h` box: the widest tiles that still fit, never below the least size.
 * `per` = tiles of one page (all of them when they fit). */
export function tileGrid(n: number, w: number, h: number, minW: number, minH: number, maxH = minH * 2): { cols: number; rows: number; per: number } {
  const maxCols = Math.max(1, Math.floor(w / minW));
  const maxRows = Math.max(1, Math.floor(h / minH));
  for (let cols = Math.min(maxCols, Math.max(1, Math.ceil(n / maxRows))); cols <= maxCols; cols += 1) {
    const rows = Math.ceil(n / cols);
    if (rows <= maxRows && h / rows <= maxH) return { cols, rows, per: n };
  }
  const cols = Math.min(maxCols, Math.max(1, Math.ceil(n / maxRows)));
  return { cols, rows: Math.min(maxRows, Math.ceil(n / cols)), per: Math.min(n, cols * maxRows) };
}

// ---- numbers ------------------------------------------------------------------------------------------------------------------------------
const DIGITS: Record<ValueKey, number> = { power: 2, reactive_power: 2, apparent_power: 2, power_factor: 2, voltage: 1, current: 1, frequency: 2, energy_import: 2, energy_export: 2 };
export const UNITS: Record<ValueKey, string> = { power: 'kW', reactive_power: 'kvar', apparent_power: 'kVA', power_factor: '', voltage: 'V', current: 'A', frequency: 'Hz', energy_import: 'kWh', energy_export: 'kWh' };
const NF = new Map<number, Intl.NumberFormat>();
/** A number with its digits; no number is a dash. `Intl` writes null as 0, and a value nobody read must never look like a 0. */
export function fixed(v: number | null, digits: number): string {
  if (v === null) return '–';
  let f = NF.get(digits);
  if (!f) NF.set(digits, (f = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })));
  // a value that rounds to zero carries no sign, and the minus is the real minus sign
  const s = f.format(Math.abs(v));
  return v < 0 && Number(s.replace(/,/g, '')) !== 0 ? `\u2212${s}` : s;
}
/** The number of a value as the screen writes it. The power factor is written without its sign: the sign says "capacitive", not "less". */
export const show = (key: ValueKey, v: number | null): string => fixed(key === 'power_factor' && v !== null ? Math.abs(v) : v, DIGITS[key]);
/** Three figures or so: 24,550 · 186.4 · 24.6 · 1.13. */
export const showLoad = (v: number | null): string => fixed(v, v === null || Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 10 ? 1 : 2);

export type Range = 'hour' | 'day' | 'week' | 'month';
export const RANGES: readonly Range[] = ['hour', 'day', 'week', 'month'];

export interface Pt {
  t: number;
  v: number | null;
  lo?: number;
  hi?: number;
}
export interface Stats {
  min: { t: number; v: number };
  max: { t: number; v: number };
  avg: number;
}
/** The least, the greatest and the mean of a series (the least and the greatest of its spans when it has them). */
export function statsOf(points: readonly Pt[]): Stats | null {
  let min: Stats['min'] | null = null;
  let max: Stats['max'] | null = null;
  let sum = 0;
  let n = 0;
  for (const p of points) {
    if (p.v === null) continue;
    const lo = p.lo ?? p.v;
    const hi = p.hi ?? p.v;
    if (!min || lo < min.v) min = { t: p.t, v: lo };
    if (!max || hi > max.v) max = { t: p.t, v: hi };
    sum += p.v;
    n += 1;
  }
  return min && max ? { min, max, avg: sum / n } : null;
}

/** Round ticks that cover lo..hi (about `want` of them). */
export function ticksOf(lo: number, hi: number, want = 4): number[] {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / want;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 0.999; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The moments a chart names under itself, as many as `plotW` has room for: hours of the clock up to two days, the beginning of days over that. It walks
 * hour by hour and picks by the clock, so a chart that begins at any hour, or on a day the clock changes, keeps its hours. */
export function timesOf(from: number, to: number, plotW: number): number[] {
  const span = to - from;
  // a chart too narrow for two hours side by side (44 px each) names midnight alone
  const room = plotW < 88 ? 1 : Math.max(2, Math.floor(plotW / 58));
  const out: number[] = [];
  if (span <= 2 * DAY) {
    const step = [HOUR / 6, HOUR / 2, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR].find((s) => span / s <= room) ?? DAY;
    const every = Math.max(1, step / HOUR);
    for (let t = new Date(from).setMinutes(0, 0, 0); t <= to; t += Math.min(step, HOUR)) if (t >= from && new Date(t).getHours() % every === 0) out.push(t);
    return out;
  }
  const step = [1, 2, 3, 5, 7, 10].find((d) => span / (d * DAY) <= room) ?? 10;
  const d = new Date(to);
  for (let i = 0; i < span / DAY; i += step) {
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i).getTime();
    if (t >= from) out.unshift(t);
  }
  return out;
}

/** Which meter feeds a meter, as the tree says: null at the top, undefined when nobody placed it. One that feeds others is a top until it is placed itself. */
export function feederOf(meters: readonly ControlMeter[]): (id: string) => string | null | undefined {
  const by = new Map(meters.map((m) => [m.id, m]));
  const feeds = new Set(meters.map((m) => m.parent));
  return (id) => {
    const m = by.get(id);
    return m && (m.parent ?? (m.placed || feeds.has(id) ? null : undefined));
  };
}

/** The point of a line at a moment: the lines of several meters may be read at different moments, so the nearest one within a step stands. */
export function near(points: readonly Pt[], t: number): Pt | undefined {
  const [first, last] = [points[0], points.at(-1)];
  if (!first || !last) return undefined;
  const step = points.length > 1 ? (last.t - first.t) / (points.length - 1) : 0;
  let best = first;
  for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
  return Math.abs(best.t - t) <= Math.max(150_000, step) ? best : undefined;
}
