/**
 * METER-CONTROL-2780 (MOCKUP): an invented mixed building - a car park, shops, offices, homes, hotel rooms and the shared systems, 107 meters
 * under seven boards and one main meter. Every number is made up (a load curve of each kind of use and a seeded noise), and every name too.
 * The physics holds: S² = P² + Q², I = S / V on every phase, a board carries the meters under it and a small loss, the main meter carries the
 * boards - so the history, the diagram and the list always agree. The clock is fixed: the pictures of the mockup are the same every time.
 */
import { mt, words, type MeterControlKey } from '../i18n/meter-control';
import { ALL_VALUES, INTERVAL_S, PHASES, read, valueId, type AlertKind, type ControlMeter, type Pt, type Reading, type Reason, type Role, type Slot, type ValueKey } from './model';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** Tuesday, 22.12.2026, 14:36:20 (the browser's own zone). */
export const NOW = new Date(2026, 11, 22, 14, 36, 20).getTime();
const MIDNIGHT = new Date(2026, 11, 22).getTime();

export const FLOORS: readonly string[] = ['p1', 'f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'roof'];
export const TYPES: readonly string[] = ['board', 'shop', 'office', 'apt', 'room', 'ev', 'store', 'shared'];
export const BOARDS: readonly string[] = ['main', 'b_shop', 'b_office', 'b_a', 'b_b', 'b_hotel', 'b_park', 'b_shared'];
export const floorName = (id: string): string => (/^f[1-9]$/.test(id) ? mt('floorN', { n: Number(id.slice(1)) }) : mt(`fl_${id}` as MeterControlKey));
export const areaName = (id: string): string => mt(`ar_${id}` as MeterControlKey);
export const typeName = (id: string): string => mt(`ty_${id}` as MeterControlKey);

interface Spec {
  id: string;
  name: string;
  role: Role;
  parent: string | null;
  floor: string;
  area: string;
  type: string;
  customer: string | null;
  /** The load at the top of its curve (kW); 0 = never counted. */
  peak: number;
  curve: Curve;
  /** The share of every phase, the power factor (negative = capacitive) and the model of the meter. */
  share: readonly [number, number, number];
  pf: number;
  model: string;
  seed: number;
  /** Down since (ms) and why, an odd voltage (phase, volts, since). */
  down?: { at: number; reason: Reason };
  odd?: { slot: Slot; v: number; at: number };
}
type Curve = 'apt' | 'shop' | 'office' | 'room' | 'ev' | 'flat' | 'cool' | 'light' | 'lift';

/** 24 hours of every kind of use, 0..1. */
const CURVES: Record<Curve, readonly number[]> = {
  apt: [0.3, 0.24, 0.2, 0.19, 0.19, 0.24, 0.42, 0.66, 0.58, 0.4, 0.34, 0.33, 0.38, 0.42, 0.4, 0.42, 0.52, 0.7, 0.88, 1, 0.98, 0.86, 0.66, 0.44],
  shop: [0.16, 0.15, 0.15, 0.15, 0.16, 0.2, 0.34, 0.58, 0.8, 0.92, 0.97, 1, 1, 0.98, 0.95, 0.94, 0.95, 0.98, 0.96, 0.9, 0.7, 0.4, 0.22, 0.17],
  office: [0.12, 0.11, 0.11, 0.11, 0.12, 0.15, 0.3, 0.62, 0.9, 1, 0.99, 0.97, 0.86, 0.92, 0.96, 0.93, 0.8, 0.56, 0.32, 0.2, 0.16, 0.14, 0.13, 0.12],
  room: [0.5, 0.42, 0.38, 0.36, 0.36, 0.4, 0.62, 0.86, 0.74, 0.4, 0.3, 0.26, 0.26, 0.3, 0.4, 0.52, 0.62, 0.74, 0.86, 0.96, 1, 0.94, 0.8, 0.62],
  ev: [0.9, 0.82, 0.6, 0.34, 0.2, 0.12, 0.1, 0.1, 0.16, 0.3, 0.34, 0.3, 0.28, 0.3, 0.34, 0.36, 0.44, 0.6, 0.8, 0.94, 1, 1, 0.98, 0.94],
  flat: Array.from({ length: 24 }, () => 0.86),
  cool: [0.3, 0.28, 0.26, 0.26, 0.28, 0.34, 0.46, 0.62, 0.78, 0.88, 0.95, 1, 1, 0.99, 0.97, 0.94, 0.88, 0.78, 0.66, 0.58, 0.5, 0.44, 0.38, 0.33],
  light: [1, 1, 1, 1, 1, 0.9, 0.5, 0.3, 0.26, 0.26, 0.26, 0.26, 0.26, 0.26, 0.28, 0.4, 0.8, 1, 1, 1, 1, 1, 1, 1],
  lift: [0.22, 0.18, 0.16, 0.16, 0.18, 0.28, 0.56, 0.9, 1, 0.72, 0.6, 0.6, 0.7, 0.74, 0.68, 0.7, 0.8, 0.94, 0.96, 0.84, 0.7, 0.56, 0.42, 0.3],
};
const WEEKDAY: Record<Curve, readonly number[]> = {
  apt: [1, 1, 1, 1, 1, 1.12, 1.2], shop: [1, 1, 1, 1, 1.08, 0.6, 0.24], office: [1, 1, 1, 1, 0.96, 0.24, 0.16], room: [0.8, 0.8, 0.82, 0.86, 1.1, 1.2, 1.16],
  ev: [1, 1, 1, 1, 1, 0.8, 0.7], flat: [1, 1, 1, 1, 1, 1, 1], cool: [1, 1, 1, 1, 1, 0.7, 0.56], light: [1, 1, 1, 1, 1, 1, 1], lift: [1, 1, 1, 1, 1, 0.8, 0.5],
};

const hash = (n: number): number => {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
/** A smooth noise in -1..1 with one knot every `step` ms. */
function wave(seed: number, t: number, step: number): number {
  const i = Math.floor(t / step);
  const f = t / step - i;
  const s = f * f * (3 - 2 * f);
  return (hash(seed * 7919 + i) * (1 - s) + hash(seed * 7919 + i + 1) * s) * 2 - 1;
}

const SPECS: Spec[] = [];
const push = (s: Omit<Spec, 'seed'>) => SPECS.push({ ...s, seed: SPECS.length + 11 });
const even = (n: number): readonly [number, number, number] => {
  const a = 0.333 + (hash(n * 31) - 0.5) * 0.14;
  const b = 0.333 + (hash(n * 57) - 0.5) * 0.14;
  return [a, b, 1 - a - b];
};
const at = (h: number, m: number, day = 0) => MIDNIGHT + day * DAY + h * HOUR + m * MIN;

(function build(): void {
  const elec = { floor: 'p1', area: 'elec', type: 'board', customer: null, peak: 1, curve: 'flat' as Curve, model: 'PM335' };
  push({ ...elec, id: 'main', name: mt('n_main'), role: 'main', parent: null, share: even(1), pf: 0.95 });
  for (const id of BOARDS.slice(1)) push({ ...elec, id, name: mt(`n_${id}` as MeterControlKey), role: 'board', parent: 'main', share: even(2), pf: 0.95, model: 'EM133' });

  const families = words('names');
  const shops = words('shops');
  const offices = words('offices');
  const family = (i: number) => mt('family', { name: families[i % families.length] ?? '' });

  for (let i = 1; i <= 8; i += 1)
    push({ id: `ev${i}`, name: mt('unit', { type: typeName('ev'), n: i }), role: 'unit', parent: 'b_park', floor: 'p1', area: 'ev', type: 'ev', customer: i > 5 ? null : family(i * 3), peak: i > 5 ? 0 : [7.2, 11, 7.2, 3.6, 7.2][i - 1] ?? 0, curve: 'ev', share: i % 2 ? even(i + 90) : [0.34, 0.33, 0.33], pf: 0.98, model: 'BFM II' });
  for (let i = 1; i <= 6; i += 1)
    push({ id: `st${i}`, name: mt('unit', { type: typeName('store'), n: i }), role: 'unit', parent: 'b_park', floor: 'p1', area: 'store', type: 'store', customer: family(i * 5 + 1), peak: i === 2 || i === 5 ? 0 : 0.18 + i * 0.05, curve: 'light', share: [0.72, 0.16, 0.12], pf: 0.9, model: 'BFM II', ...(i === 3 ? { down: { at: NOW - 47 * MIN, reason: 'old_reading' as Reason } } : {}) });

  const shopPeak = [9.4, 9.8, 4.1, 12.6, 4.6, 2.9, 2.2, 5.3];
  for (let i = 1; i <= 8; i += 1)
    push({ id: `sh${i}`, name: mt('unit', { type: typeName('shop'), n: i }), role: 'unit', parent: 'b_shop', floor: 'f0', area: 'shops', type: 'shop', customer: shops[i - 1] ?? null, peak: shopPeak[i - 1] ?? 3, curve: 'shop', share: i === 2 ? [0.63, 0.2, 0.17] : even(i + 20), pf: i === 4 ? 0.94 : 0.96, model: 'BFM136', ...(i === 5 ? { down: { at: at(9, 12), reason: 'communication_error' as Reason } } : {}) });

  const officePeak = [6.4, 3.8, 5.1, 2.6, 4.4, 7.2, 3.1, 0, 4.9];
  for (let i = 1; i <= 9; i += 1) {
    const f = i <= 5 ? 1 : 2;
    const no = f * 100 + (i <= 5 ? i : i - 5);
    push({ id: `of${no}`, name: mt('unit', { type: typeName('office'), n: no }), role: 'unit', parent: 'b_office', floor: `f${f}`, area: 'offices', type: 'office', customer: offices[i - 1] ?? null, peak: officePeak[i - 1] ?? 0, curve: 'office', share: even(i + 40), pf: i % 3 === 0 ? -0.97 : 0.95, model: 'BFM II', ...(i === 6 ? { odd: { slot: '3' as Slot, v: 204.6, at: at(13, 58) } } : {}) });
  }

  for (let i = 1; i <= 48; i += 1) {
    const f = 3 + Math.floor((i - 1) / 8);
    // the upper floors are still filling up: many meters there never counted
    const empty = f === 8 ? i % 8 !== 1 && i % 8 !== 4 : f === 7 ? i % 2 === 0 : f === 6 ? i % 8 === 3 || i % 8 === 6 : i === 19;
    push({ id: `ap${i}`, name: mt('unit', { type: typeName('apt'), n: i }), role: 'unit', parent: f <= 5 ? 'b_a' : 'b_b', floor: `f${f}`, area: 'apts', type: 'apt', customer: empty ? null : family(i), peak: empty ? 0 : 1.4 + hash(i * 17) * 4.2, curve: 'apt', share: even(i + 60), pf: hash(i) > 0.7 ? -0.94 : 0.96, model: 'BFM II', ...(i === 41 ? { down: { at: at(22, 40, -1), reason: 'communication_error' as Reason } } : {}), ...(i === 33 ? { odd: { slot: '1' as Slot, v: 254.3, at: at(11, 20) } } : {}) });
  }
  for (let i = 1; i <= 10; i += 1)
    push({ id: `ro${i}`, name: mt('unit', { type: typeName('room'), n: 900 + i }), role: 'unit', parent: 'b_hotel', floor: 'f9', area: 'rooms', type: 'room', customer: mt('hotel'), peak: i > 8 ? 0 : 1.1 + hash(i * 71) * 1.3, curve: 'room', share: even(i + 130), pf: 0.95, model: 'BFM II' });

  const shared: [string, number, Curve, number, string, string][] = [
    ['chill1', 46, 'cool', 0.88, 'roof', 'tech'], ['chill2', 0.001, 'cool', 0.9, 'roof', 'tech'], ['air', 11.5, 'cool', 0.93, 'roof', 'tech'], ['lift1', 6.2, 'lift', 0.94, 'roof', 'tech'], ['lift2', 5.6, 'lift', 0.93, 'roof', 'tech'],
    ['pumps', 3.4, 'flat', 0.93, 'p1', 'tech'], ['fans', 5.8, 'flat', 0.71, 'p1', 'tech'], ['lights', 4.2, 'light', 0.96, 'f0', 'lobby'], ['lobby', 6.8, 'shop', 0.95, 'f0', 'lobby'], ['comm', 1.9, 'flat', -0.98, 'p1', 'tech'],
  ];
  for (const [id, peak, curve, pf, floor, area] of shared)
    push({ id, name: mt(`n_${id}` as MeterControlKey), role: 'shared', parent: 'b_shared', floor, area, type: 'shared', customer: null, peak, curve, share: even(peak * 10), pf, model: 'BFM136' });
})();

const BY_ID = new Map(SPECS.map((s) => [s.id, s]));
const KIDS = new Map(SPECS.map((s) => [s.id, SPECS.filter((x) => x.parent === s.id)]));
/** What a board loses on the way, and the load on it that has no meter of its own. */
const LOSS: Record<string, readonly [number, number]> = { main: [0.008, 1.6], b_shared: [0.01, 6.9], b_shop: [0.008, 0.1], b_office: [0.012, 0.15], b_a: [0.014, 0.1], b_b: [0.012, 0.1], b_hotel: [0.015, 0.12], b_park: [0.01, 0.1] };

interface Flow {
  p: [number, number, number];
  q: [number, number, number];
}
const FLOWS = new Map<string, Flow>();
/** The real load on every phase at a moment (kW, kvar), whether the meter answers or not. */
function flow(s: Spec, t: number): Flow {
  const key = `${s.id}|${t}`;
  const hit = FLOWS.get(key);
  if (hit) return hit;
  const out: Flow = { p: [0, 0, 0], q: [0, 0, 0] };
  if (s.role === 'main' || s.role === 'board') {
    for (const k of KIDS.get(s.id) ?? []) {
      const f = flow(k, t);
      for (let i = 0; i < 3; i += 1) {
        out.p[i as 0] += f.p[i as 0];
        out.q[i as 0] += f.q[i as 0];
      }
    }
    const [loss, extra] = LOSS[s.id] ?? [0.01, 0];
    for (let i = 0; i < 3; i += 1) {
      out.p[i as 0] = out.p[i as 0] * (1 + loss) + (extra / 3) * (1 + 0.1 * wave(s.seed + i, t, HOUR));
      out.q[i as 0] *= 1 + loss;
    }
  } else if (s.peak > 0.01) {
    const d = new Date(t);
    const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    const c = CURVES[s.curve];
    const i0 = Math.floor(h) % 24;
    const base = (c[i0] ?? 0) * (1 - (h % 1)) + (c[(i0 + 1) % 24] ?? 0) * (h % 1);
    const rough = s.curve === 'apt' || s.curve === 'ev' || s.curve === 'room' ? 0.34 : s.curve === 'lift' ? 0.3 : 0.1;
    // a whole building's day is a little busier or quieter than the one before
    const day = 1 + 0.1 * wave(3, t + 9 * HOUR, DAY);
    const k = day * Math.max(0.05, 1 + rough * wave(s.seed, t, 40 * MIN) + rough * 0.6 * wave(s.seed + 500, t, 7 * MIN) + 0.06 * wave(s.seed + 900, t, 30 * HOUR));
    const p = s.peak * base * (WEEKDAY[s.curve][d.getDay()] ?? 1) * k;
    const pf = Math.min(0.995, Math.abs(s.pf) + 0.012 * wave(s.seed + 300, t, 90 * MIN));
    const q = p * Math.tan(Math.acos(pf)) * Math.sign(s.pf);
    for (let i = 0; i < 3; i += 1) {
      out.p[i as 0] = p * (s.share[i as 0] ?? 0);
      out.q[i as 0] = q * (s.share[i as 0] ?? 0);
    }
  }
  if (FLOWS.size > 400_000) FLOWS.clear();
  FLOWS.set(key, out);
  return out;
}

function volts(s: Spec, i: number, t: number): number {
  const slot = String(i + 1) as Slot;
  if (s.odd && s.odd.slot === slot && t >= s.odd.at) return s.odd.v + 0.5 * wave(s.seed + 40, t, 11 * MIN) * (t >= NOW - MIN ? 0 : 1);
  return 233.4 + [0.6, -0.8, 0.9][i as 0] + 1.7 * wave(77 + i, t, 100 * MIN) + 0.5 * wave(s.seed + i, t, 9 * MIN);
}

/** The true value of a measurement at a moment (no regard to the communication). */
function truth(s: Spec, key: ValueKey, slot: Slot, t: number): number {
  const f = flow(s, t);
  const i = slot === '' ? -1 : Number(slot) - 1;
  const p = i < 0 ? f.p[0] + f.p[1] + f.p[2] : (f.p[i as 0] ?? 0);
  const q = i < 0 ? f.q[0] + f.q[1] + f.q[2] : (f.q[i as 0] ?? 0);
  const a = Math.hypot(p, q);
  switch (key) {
    case 'power': return p;
    case 'reactive_power': return q;
    case 'apparent_power': return a;
    case 'power_factor': return a > 0 ? (p / a) * (q < 0 ? -1 : 1) : 0;
    case 'voltage': return volts(s, i, t);
    case 'current': return (a * 1000) / volts(s, i, t);
    case 'frequency': return 49.98 + 0.03 * wave(5, t, 6 * MIN);
    default: return 0;
  }
}

const energy = new Map<string, number>();
/** The use between two moments (kWh), in steps of half an hour. */
function used(s: Spec, from: number, to: number): number {
  const key = `${s.id}|${from}|${to}`;
  const hit = energy.get(key);
  if (hit !== undefined) return hit;
  let sum = 0;
  for (let t = from; t < to; t += HOUR / 2) {
    const dt = Math.min(HOUR / 2, to - t);
    const f = flow(s, t + dt / 2);
    sum += (f.p[0] + f.p[1] + f.p[2]) * (dt / HOUR);
  }
  energy.set(key, sum);
  return sum;
}

const round = (v: number, d: number) => Number(v.toFixed(d));
const KEEP: Record<ValueKey, number> = { power: 3, reactive_power: 3, apparent_power: 3, power_factor: 3, voltage: 1, current: 2, frequency: 2, energy_import: 1, energy_export: 1 };

function meterOf(s: Spec, index: number): ControlMeter {
  const detail = s.down?.at ?? NOW - ((index * 2711) % (INTERVAL_S * 1000 - 9000)) - 4000;
  const quick = s.down?.at ?? (s.role === 'main' || s.role === 'board' ? NOW - 8000 - index * 1300 : detail);
  const values: Record<string, Reading> = {};
  const month = used(s, MIDNIGHT - 21 * DAY, MIDNIGHT);
  const today = s.peak ? used(s, MIDNIGHT, NOW) : 0;
  const counter = s.peak > 0.01 ? month * (3 + (s.seed % 4)) + today : s.peak ? 18_402.6 : 0;
  for (const { key, slot } of ALL_VALUES) {
    const t = s.down ? s.down.at : NOW;
    const v = round(key === 'energy_import' ? counter : key === 'energy_export' ? (s.seed % 5 === 0 && s.peak ? 0.2 : 0) : truth(s, key, slot, t), KEEP[key]);
    const readAt = key === 'power' && slot === '' ? quick : detail;
    values[valueId(key, slot)] = s.down ? { value: null, state: s.down.reason === 'old_reading' ? 'stale' : 'missing', reason: s.down.reason, readAt, last: v } : { value: v, state: 'ok', reason: null, readAt, last: v };
  }
  return {
    id: s.id, name: s.name, model: s.model, role: s.role, parent: s.parent, floor: s.floor, area: s.area, type: s.type, customer: s.customer, address: index + 1, gateway: index < 60 ? 1 : 2, powerReadAt: quick, detailReadAt: detail, values,
    today: s.down ? null : today,
    yesterday: s.down && s.down.at < MIDNIGHT ? null : s.peak ? used(s, MIDNIGHT - DAY, MIDNIGHT) : 0,
    month: s.down ? null : s.peak ? month + today : 0,
  };
}

export const METERS: readonly ControlMeter[] = SPECS.map(meterOf);

/** Since when an alert stands (the sample's own story). */
export function sinceOf(id: string, kind: AlertKind): number | null {
  const s = BY_ID.get(id);
  if (!s) return null;
  if (kind === 'silent') return s.down?.at ?? null;
  if (kind === 'voltage') return s.odd?.at ?? null;
  if (kind === 'spread') return at(8, 5);
  if (kind === 'gap') return id === 'b_shop' ? at(9, 12) : id === 'b_b' ? at(22, 40, -1) : at(0, 0, -6);
  if (kind === 'pf') return at(6, 50, -3);
  return null;
}

export type Range = 'hour' | 'day' | 'week' | 'month';
export const RANGES: readonly Range[] = ['hour', 'day', 'week', 'month'];
const SPAN: Record<Range, { ms: number; bin: number; sub: number }> = {
  hour: { ms: HOUR, bin: 5 * MIN, sub: 1 },
  day: { ms: DAY, bin: 15 * MIN, sub: 3 },
  week: { ms: 7 * DAY, bin: 2 * HOUR, sub: 6 },
  month: { ms: 30 * DAY, bin: 8 * HOUR, sub: 8 },
};
/** The start and the end of a range, and whether its points carry a least and a greatest value. */
export const spanOf = (range: Range): { from: number; to: number; band: boolean } => ({ from: NOW - SPAN[range].ms, to: NOW, band: SPAN[range].sub > 1 });

const HISTORY = new Map<string, Pt[]>();
/** The meters `data=worst` made larger, so their history and their days grow with them. */
const SCALE = new Map<string, number>();
export function rescale(worst: boolean): void {
  SCALE.clear();
  if (worst) for (const [id, k] of [['main', 41], ['b_shop', 41], ['sh3', 1000]] as const) SCALE.set(id, k);
}

/** The history of a measurement, oldest first; `shift` ms earlier for "the same hours yesterday". A silent meter has no points after it stopped. */
export function historyOf(m: Pick<ControlMeter, 'id'>, key: ValueKey, slot: Slot, range: Range, shift = 0): Pt[] {
  const s = BY_ID.get(m.id);
  if (!s) return [];
  const k = SCALE.get(m.id);
  const pts = pointsOf(s, key, slot, range, shift);
  return k && (key === 'power' || key === 'current') ? pts.map((p) => ({ t: p.t, v: p.v === null ? null : p.v * k, ...(p.lo === undefined ? {} : { lo: p.lo * k, hi: (p.hi ?? 0) * k }) })) : pts;
}
function pointsOf(s: Spec, key: ValueKey, slot: Slot, range: Range, shift: number): Pt[] {
  const id = `${s.id}|${key}|${slot}|${range}|${shift}`;
  const hit = HISTORY.get(id);
  if (hit) return hit;
  const { ms, bin, sub } = SPAN[range];
  const abs = key === 'power_factor';
  const out: Pt[] = [];
  for (let t = NOW - ms; t <= NOW + 1; t += bin) {
    const last = t + bin > NOW + 1;
    if (s.down && t > s.down.at) {
      out.push({ t, v: null });
      continue;
    }
    const v = last && !shift ? (read(METERS.find((x) => x.id === s.id) as ControlMeter, key, slot).value ?? truth(s, key, slot, t)) : truth(s, key, slot, t - shift);
    if (sub === 1) {
      out.push({ t, v: abs ? Math.abs(v) : v });
      continue;
    }
    let lo = v;
    let hi = v;
    let sum = v;
    for (let i = 1; i < sub && !last; i += 1) {
      const x = truth(s, key, slot, t - shift + (bin * i) / sub);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
      sum += x;
    }
    const mean = last ? v : sum / sub;
    out.push(abs ? { t, v: Math.abs(mean), lo: Math.min(Math.abs(lo), Math.abs(hi)), hi: Math.max(Math.abs(lo), Math.abs(hi)) } : { t, v: mean, lo, hi });
  }
  HISTORY.set(id, out);
  return out;
}

interface DayUse {
  t: number;
  kwh: number | null;
  /** The day is not over, or the meter was silent in part of it. */
  partial: boolean;
}
/** The last `n` days, oldest first; the last one is today. */
export function daysOf(m: Pick<ControlMeter, 'id'>, n: number): DayUse[] {
  const s = BY_ID.get(m.id);
  if (!s) return [];
  // a day the meter fell silent in is not known, as on the other cards
  return Array.from({ length: n }, (_, k) => {
    const from = MIDNIGHT - (n - 1 - k) * DAY;
    const end = Math.min(from + DAY, s.down?.at ?? NOW, NOW);
    if (end <= from || (s.down && s.down.at < Math.min(from + DAY, NOW))) return { t: from, kwh: null, partial: true };
    return { t: from, kwh: s.peak ? used(s, from, end) * (SCALE.get(m.id) ?? 1) : 0, partial: end < from + DAY };
  });
}

/** `&data=worst`: the same building with the values that break a screen - long names, a shop with a phone-sized load beside a plant of megawatts,
 * a counter of nine figures, a one-letter customer. For checking the mockup, not for the owner. */
export function worstOf(meters: readonly ControlMeter[]): ControlMeter[] {
  const big = (m: ControlMeter, k: number): ControlMeter['values'] => Object.fromEntries(Object.entries(m.values).map(([id, r]) => [id, /^(power|reactive_power|apparent_power|current|energy_import):/.test(id) && r.value !== null ? { ...r, value: r.value * k, last: r.last === null ? null : r.last * k } : r]));
  return meters.map((m) => {
    if (m.id === 'main') return { ...m, name: mt('w_main'), values: big(m, 41), today: (m.today ?? 0) * 41, yesterday: (m.yesterday ?? 0) * 41, month: (m.month ?? 0) * 41 };
    if (m.id === 'b_shop') return { ...m, values: big(m, 41), today: (m.today ?? 0) * 41, yesterday: (m.yesterday ?? 0) * 41, month: (m.month ?? 0) * 41 };
    if (m.id === 'sh1') return { ...m, name: mt('w_shop'), customer: mt('w_customer') };
    if (m.id === 'sh2') return { ...m, customer: mt('w_short') };
    if (m.id === 'sh3') return { ...m, name: mt('w_code'), values: big(m, 1000), today: (m.today ?? 0) * 1000, yesterday: (m.yesterday ?? 0) * 1000, month: (m.month ?? 0) * 1000 };
    return m;
  });
}
export { PHASES };

/** What a meter used yesterday until this hour (kWh): the fair partner of "today so far". */
export function usedYesterdayByNow(id: string): number {
  const s = BY_ID.get(id);
  return s?.peak ? used(s, MIDNIGHT - DAY, NOW - DAY) * (SCALE.get(id) ?? 1) : 0;
}
