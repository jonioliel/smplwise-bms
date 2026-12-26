/**
 * METER-CONTROL-2780, the invented building of the mockup and of the tests: a mixed building - a car park, shops, offices, homes, hotel rooms and the shared systems, 107 meters
 * under seven boards and one main meter. Every number is made up (a load curve of each kind of use and a seeded noise), and every name too.
 * The physics holds: S² = P² + Q², I = S / V on every phase, a board carries the meters under it and a small loss, the main meter carries the
 * boards - so the history, the diagram and the list always agree. The clock is fixed: the pictures of the mockup are the same every time.
 *
 * This file is the building itself: its meters, what they measured and when. building.ts hands it to every electricity page (the meters, the
 * accounts, the bills, the customers), so one number is the same wherever it is written.
 */
import { mt, typed, words, type MeterControlKey } from '../i18n/meter-control';
import type * as Wire from '../api/generated/wire-consumption';
import type { HistoryAsk } from '../api/electricity-control';
import { ALL_VALUES, UNITS, type AlertKind, type Pt, type Range, type Role, type Slot, type ValueKey } from './model';
import { clockState } from './rules';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** Tuesday, 22.12.2026, 14:36:20 (the browser's own zone). */
export const NOW = new Date(2026, 11, 22, 14, 36, 20).getTime();
const MIDNIGHT = new Date(2026, 11, 22).getTime();
/** The day the meters were installed: their counters start there. */
export const INSTALLED = new Date(2025, 8, 14).getTime();
/** How long a reading is fresh (four rounds of five minutes), and the setting of the meters page. */
const INTERVAL_S = 300;
const CLOCK = { fresh_for_seconds: 4 * INTERVAL_S, not_reporting_after_seconds: 3600 };
/** METER-SETTINGS-2790: the meters with a time of their own until they are not reporting, in minutes. */
export const OWN_TIME: Readonly<Record<string, number>> = { st2: 1560, fans: 120 };
const clockOf = (id: string) => (OWN_TIME[id] ? { ...CLOCK, not_reporting_after_seconds: 60 * OWN_TIME[id] } : CLOCK);

export const FLOORS: readonly string[] = ['p1', 'f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'roof'];
export const TYPES: readonly string[] = ['board', 'shop', 'office', 'apt', 'room', 'ev', 'store', 'shared'];
const BOARDS: readonly string[] = ['main', 'b_shop', 'b_office', 'b_a', 'b_b', 'b_hotel', 'b_park', 'b_shared'];
export const floorName = (id: string): string => (/^f[1-9]$/.test(id) ? mt('floorN', { n: Number(id.slice(1)) }) : /^p[2-9]$/.test(id) ? `${mt('fl_p1')} ${id.slice(1)}` : mt(`fl_${id}` as MeterControlKey));
export const typeName = (id: string): string => mt(`ty_${id}` as MeterControlKey);

/** The unit of a meter: what `place` of a meter says (a word stands alone, a number takes the word of its kind). */
interface SpecUnit {
  label: string;
  kind: string | null;
}
export interface Spec {
  id: string;
  name: string;
  role: Role;
  parent: string | null;
  floor: string;
  /** null = a shared meter. */
  unit: SpecUnit | null;
  type: string;
  /** The customer whose account holds the meter: a key of building.ts. */
  customer: string | null;
  /** The load at the top of its curve (kW); 0 = never counted. */
  peak: number;
  curve: Curve;
  /** The share of every phase, the power factor (negative = capacitive) and the model of the meter. */
  share: readonly [number, number, number];
  pf: number;
  model: string;
  seed: number;
  /** The last reading (ms) and why there was none after it, an odd voltage (phase, volts, since), a meter a manager paused. */
  down?: { at: number; reason: 'communication_error' | 'late_reading' };
  paused?: boolean;
  /** `data=extreme`: read once a day, at this hour (ms after midnight); connected and never read; what it gave to the grid (kWh). */
  daily?: number;
  blank?: boolean;
  gave?: number;
  /** Connected before the wizard, without a clock of its readings: the counter reports, the other values were last read here. */
  old?: number;
  /** The counter of today's device started here (the meter was replaced), and what the counter showed when it was installed. */
  replaced?: number;
  start?: number;
  odd?: { slot: Slot; v: number; at: number };
  /** METERS-DIAGRAM-ALL-2830: nobody said yet which meter feeds it. */
  loose?: boolean;
}
export type Curve = 'apt' | 'shop' | 'office' | 'room' | 'ev' | 'flat' | 'cool' | 'light' | 'lift' | 'sun';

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
  sun: [0, 0, 0, 0, 0, 0, 0.02, 0.2, 0.5, 0.76, 0.93, 1, 0.98, 0.92, 0.76, 0.44, 0.1, 0, 0, 0, 0, 0, 0, 0],
};
const WEEKDAY: Record<Curve, readonly number[]> = {
  apt: [1, 1, 1, 1, 1, 1.12, 1.2], shop: [1, 1, 1, 1, 1.08, 0.6, 0.24], office: [1, 1, 1, 1, 0.96, 0.24, 0.16], room: [0.8, 0.8, 0.82, 0.86, 1.1, 1.2, 1.16],
  ev: [1, 1, 1, 1, 1, 0.8, 0.7], flat: [1, 1, 1, 1, 1, 1, 1], cool: [1, 1, 1, 1, 1, 0.7, 0.56], light: [1, 1, 1, 1, 1, 1, 1], lift: [1, 1, 1, 1, 1, 0.8, 0.5], sun: [1, 1, 1, 1, 1, 1, 1],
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
export const even = (n: number): readonly [number, number, number] => {
  const a = 0.333 + (hash(n * 31) - 0.5) * 0.14;
  const b = 0.333 + (hash(n * 57) - 0.5) * 0.14;
  return [a, b, 1 - a - b];
};
export const at = (h: number, m: number, day = 0) => MIDNIGHT + day * DAY + h * HOUR + m * MIN;

/** The customers of the building: `f1`.. the families, `s1`.. the shops, `o1`.. the offices, the hotel and the committee of the building. */
export const FAMILIES: readonly string[] = words('names').map((n) => mt('family', { name: n ?? '' }));
export const SHOPS = words('shops');
export const OFFICES = words('offices');

(function build(): void {
  const elec = { floor: 'p1', unit: null, type: 'board', customer: null, peak: 1, curve: 'flat' as Curve, model: 'PM335' };
  push({ ...elec, id: 'main', name: mt('n_main'), role: 'main', parent: null, share: even(1), pf: 0.95, start: 1385.5 });
  for (const id of BOARDS.slice(1)) push({ ...elec, id, name: mt(`n_${id}` as MeterControlKey), role: 'board', parent: 'main', share: even(2), pf: 0.95, model: 'EM133' });

  const named = (type: string, kind: string, n: number) => ({ name: mt('unit', { type: typeName(type), n }), unit: { label: String(n), kind } });

  // a parking space and a storage room belong to a family that also has a home here (one space - to an office)
  const evOf = ['f3', 'f6', 'f9', 'o2', 'f15'];
  for (let i = 1; i <= 8; i += 1)
    push({ id: `ev${i}`, ...named('ev', 'parking', i), role: 'unit', parent: 'b_park', floor: 'p1', type: 'ev', customer: evOf[i - 1] ?? null, peak: i > 5 ? 0 : [7.2, 11, 7.2, 3.6, 7.2][i - 1] ?? 0, curve: 'ev', share: i % 2 ? even(i + 90) : [0.34, 0.33, 0.33], pf: 0.98, model: 'BFM II', ...(i === 8 ? { paused: true } : {}) });
  for (let i = 1; i <= 6; i += 1)
    push({ id: `st${i}`, ...named('store', 'storage', i), role: 'unit', parent: 'b_park', floor: 'p1', type: 'store', customer: `f${i * 5 + 1}`, peak: i === 2 || i === 5 ? 0 : 0.18 + i * 0.05, curve: 'light', share: [0.72, 0.16, 0.12], pf: 0.9, model: 'BFM II', ...(i === 3 ? { down: { at: NOW - 47 * MIN, reason: 'late_reading' as const } } : {}) });

  const shopPeak = [9.4, 9.8, 4.1, 12.6, 4.6, 2.9, 2.2, 5.3];
  for (let i = 1; i <= 8; i += 1)
    push({ id: `sh${i}`, ...named('shop', 'shop', i), role: 'unit', parent: 'b_shop', floor: 'f0', type: 'shop', customer: `s${i}`, peak: shopPeak[i - 1] ?? 3, curve: 'shop', share: i === 2 ? [0.63, 0.2, 0.17] : even(i + 20), pf: i === 4 ? 0.94 : 0.96, model: 'BFM136', ...(i === 1 ? { replaced: new Date(2026, 1, 11).getTime() } : {}), ...(i === 5 ? { down: { at: at(9, 12), reason: 'communication_error' as const } } : {}) });

  const officePeak = [6.4, 3.8, 5.1, 2.6, 4.4, 7.2, 3.1, 0, 4.9];
  for (let i = 1; i <= 9; i += 1) {
    const f = i <= 5 ? 1 : 2;
    const no = f * 100 + (i <= 5 ? i : i - 5);
    push({ id: `of${no}`, ...named('office', 'office', no), role: 'unit', parent: 'b_office', floor: `f${f}`, type: 'office', customer: OFFICES[i - 1] ? `o${i}` : null, peak: officePeak[i - 1] ?? 0, curve: 'office', share: even(i + 40), pf: i % 3 === 0 ? -0.97 : 0.95, model: 'BFM II', ...(i === 6 ? { odd: { slot: '3' as Slot, v: 204.6, at: at(13, 58) } } : {}) });
  }

  let home = 0;
  for (let i = 1; i <= 48; i += 1) {
    const f = 3 + Math.floor((i - 1) / 8);
    // the upper floors are still filling up: many meters there never counted
    const empty = f === 8 ? i % 8 !== 1 && i % 8 !== 4 : f === 7 ? i % 2 === 0 : f === 6 ? i % 8 === 3 || i % 8 === 6 : i === 19;
    if (!empty) home += 1;
    push({ id: `ap${i}`, ...named('apt', 'apartment', i), role: 'unit', parent: f <= 5 ? 'b_a' : 'b_b', floor: `f${f}`, type: 'apt', customer: empty ? null : `f${home}`, peak: empty ? 0 : 1.4 + hash(i * 17) * 4.2, curve: 'apt', share: even(i + 60), pf: hash(i) > 0.7 ? -0.94 : 0.96, model: 'BFM II', ...(i === 41 ? { down: { at: at(22, 40, -1), reason: 'communication_error' as const } } : {}), ...(i === 33 ? { odd: { slot: '1' as Slot, v: 254.3, at: at(11, 20) } } : {}) });
  }
  // the hotel's rooms carry a kind of their own: a word the building gave, not one of the list
  for (let i = 1; i <= 10; i += 1)
    push({ id: `ro${i}`, ...named('room', typeName('room'), 900 + i), role: 'unit', parent: 'b_hotel', floor: 'f9', type: 'room', customer: 'hotel', peak: i > 8 ? 0 : 1.1 + hash(i * 71) * 1.3, curve: 'room', share: even(i + 130), pf: 0.95, model: 'BFM II' });

  const shared: [string, number, Curve, number, string][] = [
    ['chill1', 46, 'cool', 0.88, 'roof'], ['chill2', 0.001, 'cool', 0.9, 'roof'], ['air', 11.5, 'cool', 0.93, 'roof'], ['lift1', 6.2, 'lift', 0.94, 'roof'], ['lift2', 5.6, 'lift', 0.93, 'roof'],
    ['pumps', 3.4, 'flat', 0.93, 'p1'], ['fans', 5.8, 'flat', 0.71, 'p1'], ['lights', 4.2, 'light', 0.96, 'f0'], ['lobby', 6.8, 'shop', 0.95, 'f0'], ['comm', 1.9, 'flat', -0.98, 'p1'],
  ];
  for (const [id, peak, curve, pf, floor] of shared)
    push({ id, name: mt(`n_${id}` as MeterControlKey), role: 'shared', parent: 'b_shared', floor, unit: null, type: 'shared', customer: 'house', peak, curve, share: even(peak * 10), pf, model: 'BFM136', ...(id === 'chill2' ? { start: 18_402.6 } : {}), ...(id === 'comm' ? { old: at(8, 20) } : {}) });
})();

/** The first `n` specs only: a building of one meter. */
export function keepOnly(n: number): void {
  SPECS.length = Math.min(n, SPECS.length);
}
/** The main meter stopped yesterday evening, so it has no number for today. */
export function silenceMain(): void {
  const main = SPECS.find((s) => s.id === 'main');
  if (main) main.down = { at: MIDNIGHT - 5 * HOUR, reason: 'communication_error' };
}
/** The same building with the meters of the units alone: nothing at the top. */
export function unitsOnly(): void {
  SPECS.splice(0, SPECS.length, ...SPECS.filter((s) => s.role !== 'main' && s.role !== 'board').map((s) => ({ ...s, parent: null })));
}
/** The building in its order: the main meter, its boards, then the units from the car park up. */
export const specs = (): readonly Readonly<Spec>[] => SPECS;
/** The meters `data=worst` made larger, so everything they measured grows with them. */
const SCALE = new Map<string, number>();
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
  } else if (Math.abs(s.peak) > 0.01) {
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
/** The use between two moments of one day (kWh), in steps of half an hour. */
function used(s: Spec, from: number, to: number): number {
  const key = `${s.id}|${from}|${to}`;
  const hit = energy.get(key);
  if (hit !== undefined) return hit;
  let sum = 0;
  for (let t = from; t < to; t += HOUR / 2) {
    const dt = Math.min(HOUR / 2, to - t);
    const f = flow(s, t + dt / 2);
    sum += Math.max(0, f.p[0] + f.p[1] + f.p[2]) * (dt / HOUR); // what flows out is counted by the other counter
  }
  energy.set(key, sum);
  return sum;
}

// ---- days: every sum of the building (a month, a bill, a bar, a counter) is a sum of the same days, each rounded once
const NOVEMBER = new Date(2026, 10, 1).getTime();
/** The weather of the months, against November. */
const SEASON: Record<'home' | 'cool' | 'work', readonly number[]> = {
  home: [1.16, 1.1, 1.02, 0.9, 0.88, 1.02, 1.2, 1.24, 1.08, 0.94, 1, 1.08], cool: [0.7, 0.72, 0.84, 1.02, 1.24, 1.44, 1.6, 1.62, 1.46, 1.2, 1, 0.8], work: [1, 1, 0.98, 0.94, 1.02, 1.08, 1.14, 1.12, 1.04, 0.98, 1, 1.02],
};
const seasonOf = (c: Curve): readonly number[] => SEASON[c === 'apt' || c === 'room' ? 'home' : c === 'cool' ? 'cool' : 'work'];
const DAYS = new Map<string, number>();
export const nextDay = (t: number): number => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};
const r2 = (v: number): number => Math.round(v * 100) / 100;
/** The whole day that starts at `t`. Before November: the same day of the week in November, with the weather of its month. */
function wholeDay(s: Spec, t: number): number {
  const key = `${s.id}|${t}`;
  const hit = DAYS.get(key);
  if (hit !== undefined) return hit;
  let v: number;
  if (t >= NOVEMBER) v = used(s, t, t + DAY);
  else {
    const d = new Date(t);
    const like = NOVEMBER + (d.getDay() + 7 * (Math.floor(d.getDate() / 8) % 4)) * DAY;
    v = wholeDay(s, like) * (seasonOf(s.curve)[d.getMonth()] ?? 1);
  }
  v = r2(v);
  DAYS.set(key, v);
  return v;
}
/** Where a meter's own readings end: now, or its last one. */
const lastRead = (s: Spec): number => s.down?.at ?? NOW;
/** What the meter measured in the day that starts at `t`; null = nothing was read in it. */
export function dayOf(id: string, t: number): number | null {
  const s = BY_ID.get(id);
  if (!s) return null;
  const end = Math.min(nextDay(t), lastRead(s));
  if (end <= t || t < INSTALLED || s.blank) return null;
  if (s.peak <= 0.01) return 0;
  return r2((end === nextDay(t) ? wholeDay(s, t) : used(s, t, end)) * (SCALE.get(id) ?? 1));
}
/** The sum of the days from..to (both in); null when none of them was read. */
export function usedIn(id: string, from: number, to: number): number | null {
  let sum: number | null = null;
  for (let t = from; t <= to; t = nextDay(t)) {
    const v = dayOf(id, t);
    if (v !== null) sum = (sum ?? 0) + v;
  }
  return sum === null ? null : r2(sum);
}
const MONTH = new Date(2026, 11, 1).getTime();
export const usedToday = (id: string): number | null => dayOf(id, MIDNIGHT);
export const usedThisMonth = (id: string): number | null => usedIn(id, MONTH, MIDNIGHT);
/** What the counter showed at the end of the day that starts at `t` (today: at the last reading). */
export function counterAt(id: string, t: number = MIDNIGHT): number {
  const s = BY_ID.get(id);
  return s ? r2((s.start ?? 0) + (usedIn(id, s.replaced && s.replaced <= t ? s.replaced : INSTALLED, t) ?? 0)) : 0;
}
/** The hours of the last day (kWh), the oldest first; an hour nobody read is left out. */
export function hoursOf(id: string): { t: number; kwh: number }[] {
  const s = BY_ID.get(id);
  if (!s) return [];
  const start = NOW - (NOW % HOUR) - 23 * HOUR;
  return Array.from({ length: 24 }, (_, i) => start + i * HOUR).flatMap((t) => {
    const end = Math.min(t + HOUR, lastRead(s));
    return end <= t ? [] : [{ t, kwh: r2(used(s, t, end) * (SCALE.get(id) ?? 1)) }];
  });
}
/** The last reading of a meter, and whether the meters page calls it silent. */
export function lastReport(id: string): { at: number; silent: boolean } {
  const s = BY_ID.get(id);
  const t = s?.down?.at ?? detailAt(SPECS.indexOf(s as Spec));
  return { at: t, silent: !s?.paused && clockState((NOW - t) / 1000, clockOf(id)) === 'stale' };
}
const detailAt = (index: number): number => NOW - ((index * 2711) % (INTERVAL_S * 1000 - 9000)) - 4000;

const round = (v: number, d: number) => Number(v.toFixed(d));
const KEEP: Record<ValueKey, number> = { power: 3, reactive_power: 3, apparent_power: 3, power_factor: 3, voltage: 1, current: 2, frequency: 2, energy_import: 2, energy_export: 2 };

const iso = (t: number): string => new Date(t).toISOString();
/** What `GET /energy/measurements` answers for this building, now. */
export function measurementsNow(): Wire.MeasurementList {
  return {
    connected: true, ...CLOCK,
    items: SPECS.map((s, index) => {
      const detail = s.down?.at ?? detailAt(index);
      const quick = s.down?.at ?? (s.role === 'main' || s.role === 'board' ? NOW - 8000 - index * 1300 : detail);
      const k = SCALE.get(s.id) ?? 1;
      const values = (s.blank ? [] : ALL_VALUES).map(({ key, slot }): Wire.MeterValue => {
        const read = s.old && !key.startsWith('energy') ? s.old : key === 'power' && slot === '' ? quick : detail;
        const raw = key === 'energy_import' ? counterAt(s.id) : key === 'energy_export' ? (s.gave ?? (s.seed % 5 === 0 && s.peak ? 0.2 : 0)) : truth(s, key, slot, s.down?.at ?? s.old ?? NOW) * (/power$|current/.test(key) ? k : 1);
        const v = round(raw, KEEP[key]);
        const clock = clockState((NOW - read) / 1000, clockOf(s.id));
        const state = clock === 'ok' ? 'ok' : clock === 'late' ? 'late' : s.down?.reason === 'communication_error' ? 'missing' : 'stale';
        const reason = state === 'ok' ? null : state === 'late' ? 'late_reading' : state === 'missing' ? 'communication_error' : 'old_reading';
        return { key, slot: slot || null, value: state === 'ok' ? v : null, unit: UNITS[key] || null, state, reason, read_at: iso(read), last_value: state === 'ok' ? null : v };
      });
      return {
        meter_id: s.id, name: s.name, status: s.paused ? 'paused' : 'active', main: s.role === 'main' || s.role === 'board', place: null, state: s.paused ? 'paused' : lastReport(s.id).silent ? 'not_reporting' : 'reporting',
        link: s.blank ? { state: 'none', power_read_at: null, detail_read_at: null } : { state: s.down?.reason === 'communication_error' ? 'communication_error' : 'ok', power_read_at: iso(s.old ?? quick), detail_read_at: iso(s.old ?? detail) }, not_reporting_after_seconds: clockOf(s.id).not_reporting_after_seconds, values,
      };
    }),
  };
}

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

/** The steps of `GET /energy/control/history`: the readings of an hour, then quarters, hours and six hours. */
const SPAN: Record<Range, { ms: number; bin: number; sub: number }> = {
  hour: { ms: HOUR, bin: 5 * MIN, sub: 1 },
  day: { ms: DAY, bin: 15 * MIN, sub: 3 },
  week: { ms: 7 * DAY, bin: HOUR, sub: 4 },
  month: { ms: 30 * DAY, bin: 6 * HOUR, sub: 6 },
};
const HISTORY = new Map<string, Pt[]>();

/** The history of a measurement, oldest first. A silent meter has no points after it stopped. */
export function historyOf(m: { id: string }, key: ValueKey, slot: Slot, range: Range): Pt[] {
  const s = BY_ID.get(m.id);
  if (!s) return [];
  const k = SCALE.get(m.id);
  const pts = pointsOf(s, key, slot, range);
  return k && (key === 'power' || key === 'current') ? pts.map((p) => ({ t: p.t, v: p.v === null ? null : p.v * k, ...(p.lo === undefined ? {} : { lo: p.lo * k, hi: (p.hi ?? 0) * k }) })) : pts;
}
/** No reading in the step that starts at `t`: a meter that was never read, or one that is read once a day at another hour. */
const missed = (s: Spec, t: number, step: number): boolean => {
  if (s.daily === undefined) return !!s.blank;
  const read = new Date(t + step).setHours(0, 0, 0, 0) + s.daily;
  return read < t || read >= t + step;
};
function pointsOf(s: Spec, key: ValueKey, slot: Slot, range: Range): Pt[] {
  const id = `${s.id}|${key}|${slot}|${range}`;
  const hit = HISTORY.get(id);
  if (hit) return hit;
  const { ms, bin, sub } = SPAN[range];
  const abs = key === 'power_factor';
  const out: Pt[] = [];
  for (let t = NOW - ms; t <= NOW + 1; t += bin) {
    const last = t + bin > NOW + 1;
    if (t > (s.down?.at ?? s.old ?? NOW + 1) || missed(s, t, bin)) {
      out.push({ t, v: null });
      continue;
    }
    const v = truth(s, key, slot, t);
    if (sub === 1) {
      out.push({ t, v: abs ? Math.abs(v) : v });
      continue;
    }
    let lo = v;
    let hi = v;
    let sum = v;
    for (let i = 1; i < sub && !last; i += 1) {
      const x = truth(s, key, slot, t + (bin * i) / sub);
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

/** What `GET /energy/control/history` answers for this building. */
export function historyAnswer(ask: HistoryAsk): Wire.MeterHistory {
  const sec = (t: number): number => Math.round(t / 1000);
  const slots = ask.slots.length ? ask.slots : [''];
  return {
    key: ask.key, unit: UNITS[ask.key] || null, start: sec(NOW - SPAN[ask.range].ms), end: sec(NOW), step_seconds: ask.range === 'hour' ? null : SPAN[ask.range].bin / 1000, kept_from: sec(INSTALLED),
    items: ask.meter_ids.flatMap((id) => slots.map((slot): Wire.HistorySeries => {
      const pts = historyOf({ id }, ask.key, slot as Slot, ask.range).map((p) => ({ ...p, t: sec(p.t) }));
      const read = pts.filter((p): p is Pt & { v: number } => p.v !== null);
      const band = ask.range !== 'hour';
      const base = { meter_id: id, slot: slot || null, t: pts.map((p) => p.t), v: pts.map((p) => p.v), lo: band ? pts.map((p) => p.lo ?? p.v) : null, hi: band ? pts.map((p) => p.hi ?? p.v) : null };
      if (!read.length) return { ...base, min: null, max: null, mean: null, reason: 'no_history' };
      const least = read.reduce((a, p) => ((p.lo ?? p.v) < (a.lo ?? a.v) ? p : a));
      const most = read.reduce((a, p) => ((p.hi ?? p.v) > (a.hi ?? a.v) ? p : a));
      return { ...base, min: { t: least.t, v: least.lo ?? least.v }, max: { t: most.t, v: most.hi ?? most.v }, mean: read.reduce((a, p) => a + p.v, 0) / read.length, reason: null };
    })),
  };
}

let quarters: Wire.PowerLines | null = null;
/** What `GET /energy/control/lines?hours=48` answers for this building: the mean load of every quarter hour, yesterday and today. */
export function linesNow(): Wire.PowerLines {
  const step = 15 * MIN;
  const last = NOW - (NOW % step);
  const start = last - 191 * step;
  return (quarters ??= {
    start: start / 1000, step_seconds: step / 1000, unit: 'kW', reason: null,
    items: SPECS.filter((s) => !s.paused).map((s) => ({
      meter_id: s.id,
      values: Array.from({ length: 192 }, (_, i) => {
        const t = start + i * step;
        if (t > (s.down?.at ?? s.old ?? NOW) || missed(s, t, step)) return null;
        // the quarter that runs now holds what was read of it so far
        const at = [t + 2 * MIN, t + 7 * MIN, t + 12 * MIN].filter((x) => x <= NOW);
        const read = (at.length ? at : [t]).map((x) => truth(s, 'power', '', x));
        return round((read.reduce((a, v) => a + v, 0) / read.length) * (SCALE.get(s.id) ?? 1), 3);
      }),
    })),
  });
}

/** `data=worst`: the same building with the values that break a screen - long names, a shop with a phone-sized load beside a plant of megawatts,
 * a counter of nine figures, a one-letter customer. For checking the mockup, not for the owner. */
export function worstNames(): void {
  for (const [id, k] of [['main', 41], ['b_shop', 41], ['sh3', 1000]] as const) SCALE.set(id, k);
  for (const [id, key] of [['main', 'w_main'], ['sh1', 'w_shop'], ['sh3', 'w_code']] as const) {
    const s = BY_ID.get(id);
    if (s) s.name = mt(key);
  }
}

/** `data=extreme` (METERS-A11Y-EXTREME-2790): what real installations have. Four floors of a car park; a plant behind a shop's meter (eight figures a
 * month) and a counter of eight figures; solar panels that make the whole building give power back; machines fed five meters deep; names of sixty
 * letters in two languages; a meter without a name; one that was connected and never read; one that is read once a day. Still 107 meters. */
export function extreme(): void {
  (FLOORS as string[]).unshift('p4', 'p3', 'p2');
  const set = (id: string, change: Partial<Spec>): void => {
    const s = BY_ID.get(id);
    if (s) Object.assign(s, change);
  };
  for (let i = 1; i <= 8; i += 1) set(`ev${i}`, { floor: i < 5 ? 'p2' : 'p3' });
  for (let i = 1; i <= 6; i += 1) set(`st${i}`, { floor: 'p4' });
  set('main', { start: 12_345_678.9 });
  set('sh2', { name: typed('x_long') });
  set('sh3', { peak: 4100, start: 0 });
  set('of101', { name: '' });
  set('sh6', { blank: true, down: { at: INSTALLED, reason: 'communication_error' } });
  set('ro4', { name: mt('x_unit'), unit: { label: mt('x_unit'), kind: null } });
  set('lights', { name: mt('n_new1'), peak: -9200, curve: 'sun', pf: 0.99, start: 12.4, floor: 'roof', gave: 48_211_370.25 });
  const early = 3 * HOUR + 10 * MIN;
  set('ap5', { daily: early, down: { at: MIDNIGHT + early, reason: 'late_reading' } });
  // main > shared board > machines > lift 1 > pumps > fans
  set('air', { role: 'board', name: typed('x_board') });
  set('lift1', { role: 'board', parent: 'air' });
  set('pumps', { role: 'board', parent: 'lift1' });
  set('fans', { parent: 'pumps' });
  set('lift2', { parent: 'air' });
  for (const s of SPECS) KIDS.set(s.id, SPECS.filter((x) => x.parent === s.id));
}

/** METERS-DIAGRAM-ALL-2830: another invented building in the place of this one, with its own floors (demo-tower.ts). */
export function rebuild(list: readonly Omit<Spec, 'seed'>[], floors: readonly string[]): void {
  SPECS.splice(0, SPECS.length, ...list.map((s, i) => ({ ...s, seed: i + 11 })));
  (FLOORS as string[]).splice(0, FLOORS.length, ...floors);
  BY_ID.clear();
  KIDS.clear();
  for (const s of SPECS) BY_ID.set(s.id, s);
  for (const s of SPECS) KIDS.set(s.id, SPECS.filter((x) => x.parent === s.id));
}

/** What a meter used yesterday until this hour (kWh): the fair partner of "today so far". */
export function usedYesterdayByNow(id: string): number {
  const s = BY_ID.get(id);
  return s && s.peak > 0.01 ? used(s, MIDNIGHT - DAY, Math.min(NOW - DAY, lastRead(s))) * (SCALE.get(id) ?? 1) : 0;
}
