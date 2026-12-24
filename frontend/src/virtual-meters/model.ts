/**
 * VIRTUAL-METER-UI-2810: a virtual meter on the screens, with no DOM. The server worked out every number (docs/changes/VIRTUAL-METER-2810.md); here it takes
 * the shapes the lists and the charts of meter control already draw. It stands beside meters and is never added to one: no function here sums meters.
 */
import { isVirtual, type VirtualHistory, type VirtualItem, type VirtualLines, type VirtualMissing, type VirtualOffer, type VirtualOverlap, type VirtualSum, type VirtualTerm } from '../api/electricity-virtual';
import type * as Wire from '../api/generated/wire-consumption';
import { coefficients, parseTokens, type Tok } from '../electricity/elec-formula';
import type { ControlMeter, Pt, Stats } from '../meter-control/model';

const at = (iso: string | null): number | null => (iso ? Date.parse(iso) : null);
export const isPart = (s: Pick<VirtualSum, 'counted' | 'of'>): boolean => s.counted < s.of;

/** The key of its place in the lists of places: a floor, or '' for a whole building. */
export const floorOf = (v: Pick<VirtualItem, 'place'>): string => v.place?.floor_id ?? '';

/** In the shape of a line of meter control: its load, today and the month. It has no counter, no phases and no alerts, so nothing of them is there. */
export function asMeter(v: VirtualItem, place: string): ControlMeter {
  const read = at(v.now.read_at);
  return {
    id: v.id, name: v.name, status: 'reporting', model: '', role: 'shared', parent: null, placed: true, floor: floorOf(v), floorName: place, spotId: '', spot: place,
    type: 'virtual', typeName: '', customer: null, customerId: null, whose: '', accounts: [], address: null, powerReadAt: read, detailReadAt: null,
    values: { 'power:': { value: v.now.value, state: v.now.value === null ? 'missing' : 'ok', reason: null, readAt: read, last: v.now.value } },
    reading: null, today: v.today.value, month: v.month.value, yesterday: v.yesterday.value, gap: null,
  };
}

/** Their load by quarter hour in the shape of the lines of the meters, for the small line of a list. */
export const linesOf = (l: VirtualLines | null): Wire.PowerLines | null =>
  l && { start: l.start, step_seconds: l.step_seconds, unit: 'kW', reason: null, items: l.items.map((x) => ({ meter_id: x.virtual_meter_id, values: x.values })) };

/** A time in which a line lacks some of what it adds up, and who they are. */
export interface Lack {
  from: number;
  to: number;
  who: readonly (string | null)[];
}
export interface Drawn {
  points: Pt[];
  stats: Stats | null;
  lacks: Lack[];
  /** Of these nothing is known in the whole time; no gap repeats them. */
  whole: (string | null)[];
}
export function drawnOf(h: VirtualHistory): Drawn {
  return {
    points: h.t.map((t, i) => ({ t: t * 1000, v: h.v[i] ?? null })),
    stats: h.min && h.max && h.mean !== null ? { min: { t: h.min.t * 1000, v: h.min.v }, max: { t: h.max.t * 1000, v: h.max.v }, avg: h.mean } : null,
    lacks: h.gaps.map((g) => ({ from: g.start * 1000, to: g.end * 1000, who: g.who.map((i) => h.meters[i]?.name ?? null) })),
    whole: h.meters.filter((m) => m.whole).map((m) => m.name),
  };
}

export interface Bar {
  /** The start of the day (ms). */
  t: number;
  v: number | null;
  /** Who is not in it; empty = everybody is. */
  who: readonly (string | null)[];
}
/** The days of a history, oldest first. A day the server does not name was not read: it stands without a bar. */
export function barsOf(h: VirtualHistory, days: readonly number[]): Bar[] {
  const got = new Map(h.t.map((t, i) => [new Date(t * 1000).toDateString(), h.v[i] ?? null]));
  const { lacks } = drawnOf(h);
  return days.map((t, i) => {
    const end = days[i + 1] ?? t + 86_400_000;
    return { t, v: got.get(new Date(t).toDateString()) ?? null, who: [...new Set(lacks.filter((l) => l.from < end && l.to > t).flatMap((l) => l.who))] };
  });
}
/** The starts of the last `n` local days, today last. */
export function lastDays(n: number, now: number): number[] {
  const d = new Date(now);
  return Array.from({ length: n }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (n - 1 - i)).getTime());
}

/** One line of "what is counted". */
export interface Part {
  key: string;
  /** null = many meters of one kind, named by `type`. */
  term: VirtualTerm | null;
  type: string;
  side: VirtualTerm['side'];
  /** What it brings to the sum now, by its factor and without the sign; null = nothing is known. */
  kw: number | null;
  count: number;
  out: number;
}
const times = (t: VirtualTerm): number | null => (t.now_kw === null ? null : t.now_kw * Number(t.factor));
/** Few meters one by one; more than `most` stand by what they are, so "the main meter less 89 units" reads as six lines and not as eight pages. */
export function partsOf(terms: readonly VirtualTerm[], typeOf: (id: string) => string, most: number): Part[] {
  const one = (t: VirtualTerm): Part => ({ key: t.meter_id, term: t, type: '', side: t.side, kw: times(t), count: 1, out: t.now_kw === null ? 1 : 0 });
  if (terms.length <= most) return terms.map(one);
  const by = new Map<string, VirtualTerm[]>();
  for (const t of terms) {
    const key = `${t.side}|${typeOf(t.meter_id)}`;
    by.set(key, [...(by.get(key) ?? []), t]);
  }
  return [...by].map(([key, list]): Part => {
    const [first] = list;
    if (list.length === 1 && first) return one(first);
    const read = list.flatMap((t) => times(t) ?? []);
    return { key, term: null, type: key.slice(key.indexOf('|') + 1), side: list[0]?.side ?? 'add', kw: read.length ? read.reduce((a, b) => a + b, 0) : null, count: list.length, out: list.length - read.length };
  });
}

// ---- making one ---------------------------------------------------------------------------------------------------------------------------
export interface Sides {
  add: readonly string[];
  subtract: readonly string[];
}
/** A meter stands on one side only: put on one, it leaves the other. */
export function putOn(s: Sides, side: keyof Sides, ids: readonly string[]): Sides {
  const other = side === 'add' ? 'subtract' : 'add';
  return { ...s, [side]: [...s[side].filter((id) => !ids.includes(id)), ...ids], [other]: s[other].filter((id) => !ids.includes(id)) };
}
export const takeOff = (s: Sides, ids: readonly string[]): Sides => ({ add: s.add.filter((id) => !ids.includes(id)), subtract: s.subtract.filter((id) => !ids.includes(id)) });
/** The whole selection of one side, as a menu gives it: what was unticked there goes, and nothing else of the other side but what was ticked here. */
export function choose(s: Sides, side: keyof Sides, ids: readonly string[]): Sides {
  return putOn({ ...s, [side]: [] }, side, ids);
}
/** Whether it still is the offer it was made from: with other meters it is a sum of its own, and the system has nothing to ask about it later. */
export const isOffer = (o: VirtualOffer, s: Sides): boolean => {
  const may = new Set([...o.add, ...o.shared.map((x) => x.meter_id)]);
  return o.add.every((id) => s.add.includes(id)) && s.add.every((id) => may.has(id)) && o.subtract.length === s.subtract.length && o.subtract.every((id) => s.subtract.includes(id));
};
/** The groups a side can take in one press: every offer that is a plain list of meters (a kind of units, a floor). */
export const groupsOf = (offers: readonly VirtualOffer[]): VirtualOffer[] => offers.filter((o) => !o.subtract.length && o.add.length > 1);

/** The meters counted twice, by how sure it is and which meter they are inside. */
export function twiceOf(overlaps: readonly VirtualOverlap[]): { sure: VirtualOverlap[]; maybe: VirtualOverlap[] } {
  return { sure: overlaps.filter((o) => o.sure), maybe: overlaps.filter((o) => !o.sure) };
}
/** Those of them that a formula still counts twice: both meters are in it, on the same side. Where the meter above was taken out, the next one above it that
 * is still there measures the meter too. A formula that is half written holds them until it can be read. */
export function stillTwice(overlaps: readonly VirtualOverlap[], tokens: Tok[]): VirtualOverlap[] {
  const { ast } = parseTokens(tokens);
  const k = ast ? coefficients(ast) : null;
  const has = new Set(tokens.flatMap((t) => (t.t === 'm' ? [t.id] : [])));
  const inIt = (id: string): boolean => (k ? !!k[id] : has.has(id));
  const over = new Map(overlaps.map((o) => [o.meter_id, o]));
  return overlaps.flatMap((o) => {
    let [up, sure] = [o, o.sure];
    for (const seen = new Set([o.meter_id]); !inIt(up.above_id) && !seen.has(up.above_id); ) {
      seen.add(up.above_id);
      const next = over.get(up.above_id);
      if (!next) return [];
      [up, sure] = [next, sure && next.sure];
    }
    const twice = inIt(o.meter_id) && inIt(up.above_id) && (!k || (k[o.meter_id] ?? 0) * (k[up.above_id] ?? 0) > 0);
    return !twice ? [] : up === o ? [o] : [{ ...o, above_id: up.above_id, above_name: up.above_name, sure }];
  });
}
/** Everybody who is missing from the load now or from the use of today, once: the load names the ones that are late too. */
export const missingNow = (v: Pick<VirtualItem, 'now' | 'today'>): readonly VirtualMissing[] => (v.now.of && v.now.missing.length ? v.now.missing : v.today.missing);

/** The ids of an address or a comparison that are virtual, apart from the ids of meters. */
export function split(ids: readonly string[]): { real: string[]; virtual: string[] } {
  return { real: ids.filter((id) => !isVirtual(id)), virtual: ids.filter((id) => isVirtual(id)) };
}
