/**
 * METER-CONTROL-2780 (MOCKUP): the rules of the meter control page, with no DOM. A meter is the meter of the meters page (its name, state,
 * place, reading, today and month come from there) with what `GET /energy/measurements` (METERS-EASY-CONNECT-2780) says about it now: every
 * value with its state, its reason and the time it was read. A fresh 0 is 0; a missing or an old value is never drawn as 0.
 *
 * What is computed here (and marked as computed on the screen): the spread between phases, the difference between a meter and the sum of the
 * meters under it, and a day's use (the difference of two counter readings).
 */
import type { MeterStatus } from '../api/electricity-meters';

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

/** The answer of `GET /energy/measurements`, as the server gives it. */
export interface MeasuredValue {
  role: ValueKey;
  slot: string | null;
  value: number | null;
  state: ValueState;
  reason: string | null;
  read_at: string | null;
  last_value: number | null;
}
export interface Measured {
  meter_id: string;
  state: 'reporting' | 'not_reporting' | 'paused';
  link: { state: string; power_read_at: string | null; detail_read_at: string | null };
  values: MeasuredValue[];
}
export interface Measurements {
  fresh_for_seconds: number;
  /** The setting of the meters page ("a meter does not report after"): never a number of this screen. */
  not_reporting_after_seconds: number;
  items: Measured[];
}
/** The server's rule of the clock, for the sample: a reading is late between the usual pace and the setting, and old after the setting. */
export const clockState = (ageS: number, a: Pick<Measurements, 'fresh_for_seconds' | 'not_reporting_after_seconds'>): 'ok' | 'late' | 'stale' =>
  ageS > a.not_reporting_after_seconds ? 'stale' : ageS > a.fresh_for_seconds ? 'late' : 'ok';

const ms = (iso: string | null): number | null => (iso ? Date.parse(iso) : null);
export const readingsOf = (m: Measured): Record<string, Reading> =>
  Object.fromEntries(m.values.map((v) => [valueId(v.role, (v.slot ?? '') as Slot), { value: v.value, state: v.state === 'stale' && m.state === 'reporting' ? 'old' : v.state, reason: v.reason, readAt: ms(v.read_at), last: v.state === 'ok' ? v.value : v.last_value }]));
export type Role = 'main' | 'board' | 'unit' | 'shared';
export interface ControlMeter {
  id: string;
  name: string;
  /** The word of the meters page: reporting, not reporting, paused. An alert stands beside it, never instead of it. */
  status: MeterStatus;
  model: string;
  role: Role;
  /** The meter that feeds this one (null = the main meter). */
  parent: string | null;
  floor: string;
  floorName: string;
  /** Its unit, or the shared meters of its floor: the row of the places tree it belongs to. */
  spotId: string;
  spot: string;
  /** The word of the unit's type ("shop", "hotel room" ...): free text of the building, not a fixed list. */
  type: string;
  customer: string | null;
  customerId: string | null;
  /** The accounts whose formula holds the meter. */
  accounts: readonly { id: string; name: string }[];
  /** The address of the meter on its gateway. */
  address: number;
  gateway: number;
  powerReadAt: number | null;
  detailReadAt: number | null;
  values: Readonly<Record<string, Reading>>;
  /** The three columns of the meters page (kWh): the reading, today and the month so far; null = nothing was measured. */
  reading: number | null;
  today: number | null;
  month: number | null;
}

/** The 25 values of a three-phase meter: 7 of the whole meter and 6 of every phase. */
const TOTAL_KEYS: readonly ValueKey[] = ['power', 'reactive_power', 'apparent_power', 'power_factor', 'frequency', 'energy_import', 'energy_export'];
export const PHASE_KEYS: readonly ValueKey[] = ['voltage', 'current', 'power', 'reactive_power', 'apparent_power', 'power_factor'];
export const ALL_VALUES: readonly { key: ValueKey; slot: Slot }[] = [
  ...TOTAL_KEYS.map((key) => ({ key, slot: '' as Slot })),
  ...PHASES.flatMap((slot) => PHASE_KEYS.map((key) => ({ key, slot }))),
];

/** The limits of the alerts (a starting point; the owner sets them later). */
export const LIMITS = { nominal: 230, voltPct: 10, spreadPct: 40, spreadMinA: 5, pf: 0.92, pfMinKva: 2, gapPct: 5 } as const;
export const VOLT_LOW = LIMITS.nominal * (1 - LIMITS.voltPct / 100);
export const VOLT_HIGH = LIMITS.nominal * (1 + LIMITS.voltPct / 100);

const NONE: Reading = { value: null, state: 'missing', reason: null, readAt: null, last: null };
export const valueId = (key: ValueKey, slot: Slot = ''): string => `${key}:${slot}`;
export const read = (m: ControlMeter, key: ValueKey, slot: Slot = ''): Reading => m.values[valueId(key, slot)] ?? NONE;
export const num = (m: ControlMeter, key: ValueKey, slot: Slot = ''): number | null => read(m, key, slot).value;

/** The largest distance of a phase from the mean of the three, in percent of the mean; null without three values or with a mean of 0. */
export function spread(m: ControlMeter, key: 'voltage' | 'current'): number | null {
  const v = PHASES.map((s) => shown(m, key, s));
  if (v.some((x) => x === null)) return null;
  const n = v as number[];
  const mean = n.reduce((a, b) => a + b, 0) / n.length;
  if (mean <= 0) return null;
  return (Math.max(...n.map((x) => Math.abs(x - mean))) / mean) * 100;
}

const answers = (m: ControlMeter): boolean => m.status !== 'paused' && read(m, 'power').state === 'ok';
/** The reading is late: ordinary, with its hour. */
export const isLate = (m: ControlMeter): boolean => m.status === 'reporting' && read(m, 'power').state === 'late';
/** The meter reports, and its values were read long ago. */
export const isOld = (m: ControlMeter): boolean => m.status === 'reporting' && read(m, 'power').state === 'old';
/** A value that stands with its hour: a late one, or an old one of a meter that reports. */
export const stands = (r: Reading): boolean => r.state === 'late' || r.state === 'old';
/** The value the screen shows: the current one, or the last one of a reading that stands with its hour. It is never added to a sum. */
export const shown = (m: ControlMeter, key: ValueKey, slot: Slot = ''): number | null => {
  const r = read(m, key, slot);
  return stands(r) ? r.last : r.value;
};
/** The counter never moved and nothing flows now: the wiring is worth a look. */
export const neverCounted = (m: ControlMeter): boolean => answers(m) && num(m, 'energy_import') === 0 && num(m, 'power') === 0;

export type AlertKind = 'silent' | 'voltage' | 'spread' | 'pf' | 'gap' | 'never';
/** In order of weight; the first three groups need a person today, a meter that never counted is a check for the next visit. */
export const ALERT_KINDS: readonly AlertKind[] = ['silent', 'voltage', 'spread', 'pf', 'gap', 'never'];
export interface MeterAlert {
  kind: AlertKind;
  meter: ControlMeter;
  /** The measured (or computed) value and the phase it belongs to. */
  value: number | null;
  slot: Slot;
  /** Since when (ms); null = since the meter was added. */
  since: number | null;
  /** A difference: how many of the meters under it have no value now (their load is in the difference). */
  missing: number;
}

export interface Gap {
  /** The meter's own load, the sum of the meters under it that answer, and the difference (kW). */
  own: number;
  sum: number;
  gap: number;
  pct: number;
  /** Meters under it without a value now: the difference holds their load too. */
  missing: number;
  count: number;
}
export const childrenOf = (m: ControlMeter, all: readonly ControlMeter[]): ControlMeter[] => all.filter((x) => x.parent === m.id);
/** The load of a meter against the meters under it; null when it does not answer or feeds no meter. */
export function gapOf(m: ControlMeter, all: readonly ControlMeter[]): Gap | null {
  const kids = childrenOf(m, all);
  const own = num(m, 'power');
  if (!kids.length || own === null) return null;
  const vals = kids.map((k) => num(k, 'power'));
  const sum = vals.reduce<number>((a, v) => a + (v ?? 0), 0);
  return { own, sum, gap: own - sum, pct: own > 0 ? ((own - sum) / own) * 100 : 0, missing: vals.filter((v) => v === null).length, count: kids.length };
}

/** Every alert of a meter, the heaviest first. `since` comes from the caller (the sample data; later the server). */
export function alertsOf(m: ControlMeter, all: readonly ControlMeter[], since: (id: string, kind: AlertKind) => number | null = () => null): MeterAlert[] {
  const out: MeterAlert[] = [];
  const add = (kind: AlertKind, value: number | null, slot: Slot = '', missing = 0) => out.push({ kind, meter: m, value, slot, since: since(m.id, kind), missing });
  if (m.status === 'paused') return out;
  if (m.status === 'stale') {
    add('silent', null);
    return out;
  }
  if (neverCounted(m)) {
    add('never', 0);
    return out;
  }
  const volts = PHASES.map((slot) => ({ slot, v: num(m, 'voltage', slot) })).filter((x): x is { slot: Slot; v: number } => x.v !== null && (x.v < VOLT_LOW || x.v > VOLT_HIGH));
  const worst = volts.sort((a, b) => Math.abs(b.v - LIMITS.nominal) - Math.abs(a.v - LIMITS.nominal))[0];
  if (worst) add('voltage', worst.v, worst.slot);
  const amps = PHASES.map((s) => num(m, 'current', s) ?? 0);
  const sp = spread(m, 'current');
  if (sp !== null && sp > LIMITS.spreadPct && Math.max(...amps) >= LIMITS.spreadMinA) add('spread', sp);
  const pf = num(m, 'power_factor');
  if (pf !== null && Math.abs(pf) < LIMITS.pf && (num(m, 'apparent_power') ?? 0) >= LIMITS.pfMinKva) add('pf', Math.abs(pf));
  const g = gapOf(m, all);
  // under zero: the meters under it show more than the board does - a wrong wiring or a wrong place in the tree
  if (g && Math.abs(g.pct) > LIMITS.gapPct) add('gap', g.pct, '', g.missing);
  return out;
}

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

export interface Pt {
  t: number;
  v: number | null;
  lo?: number;
  hi?: number;
}
interface Stats {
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
