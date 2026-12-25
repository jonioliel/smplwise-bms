/**
 * VIRTUAL-METER-UI-2810: the virtual meters without a backend. It answers by the contract (docs/changes/VIRTUAL-METER-2810.md) from what the demo's own meters say, so
 * the screens always run one code. The demo has none until somebody makes one; the invented building of the mockup and of the tests
 * (src/meter-control/building.ts) brings the five sums of the approved pictures.
 */
import { ApiError } from '../api/client';
import { controlApi } from '../api/electricity-control';
import { listMeters, meterSeries, type Meter } from '../api/electricity-meters';
import type { VirtualAdapter, VirtualAsk, VirtualBody, VirtualMeters } from '../api/electricity-virtual';
import type * as Wire from '../api/generated/wire-consumption';
import { vt, type VirtualKey } from '../i18n/virtual-meters';
import { now } from '../meter-control/time';
import { energyAccess } from './access';
import { astToTokens, coefficients, sentence, type FormulaAst } from './elec-formula';
import { kindName } from './unit-name';

interface Kept {
  id: string;
  name: string;
  place: Wire.VirtualPlace | null;
  /** The factor of each meter, with its sign. */
  terms: readonly { id: string; k: number }[];
  /** The formula of an account it was made from, when a meter in it is multiplied. */
  ast: FormulaAst | null;
  source: Wire.VirtualSource | null;
  /** Meters that fit the offer and were left out. */
  left: readonly string[];
  revision: number;
  made: number;
  changed: number | null;
}
/** What the invented building starts with. A meter that fits the `source` and is not named here is a new one: the system asks about it. */
export interface Seed {
  id: string;
  name: string;
  floor: string;
  add: readonly string[];
  subtract?: readonly string[];
  source?: Wire.VirtualSource;
}
type Missing = Wire.VirtualMissing;
const MOST = 200;
const ACCOUNT = 64;
const CHAIN = 24; // the longest chain the server makes of a sum
const DAY = 86_400_000;
const iso = (t: number): string => new Date(t).toISOString();
const wait = <T>(v: T): Promise<T> => new Promise((r) => setTimeout(() => r(v), 40));
const SAID: readonly VirtualKey[] = ['no_virtual_name_taken', 'no_virtual_nothing_added', 'no_virtual_one_meter', 'no_virtual_both_sides', 'no_virtual_meter_missing', 'no_revision_conflict', 'no_not_found'];
const refuse = (status: number, code: string, details: Record<string, unknown> = {}): never => {
  const say = SAID.find((k) => k === `no_${code}`);
  throw new ApiError(status, { code, user_message: say ? vt(say) : '', retryable: false, correlation_id: 'demo', details });
};

interface VirtualBuilding {
  seeds: readonly Seed[];
  /** The plural of a kind the building named itself. */
  plural: Readonly<Record<string, string>>;
  /** A server from before the virtual meters. */
  off: boolean;
}
let building: VirtualBuilding = { seeds: [], plural: {}, off: false };
let kept: Kept[] | null = null;
let count = 0;
export function demoVirtualBuilding(b: VirtualBuilding): void {
  building = b;
  kept = null;
}

interface Site {
  meters: Map<string, Meter>;
  now: Map<string, { kw: number | null; reason: Missing['reason'] | null; since: string | null }>;
  yesterday: Map<string, number | null>;
  parent: Map<string, string | null>;
  placed: Set<string>;
}
async function site(): Promise<Site> {
  const api = controlApi();
  const [list, said, measured] = await Promise.all([listMeters(), api.control(''), api.measured()]);
  const meters = new Map(list.map((m) => [m.id, m]));
  const at = new Map<string, { kw: number | null; reason: Missing['reason'] | null; since: string | null }>();
  for (const m of measured.items) {
    const p = m.values.find((v) => v.key === 'power' && !v.slot);
    const last = meters.get(m.meter_id)?.last_report_at ?? null;
    const out = (reason: Missing['reason'], since: string | null = null) => at.set(m.meter_id, { kw: null, reason, since });
    if (m.state === 'paused') out('paused', last);
    else if (!last) out('never_read');
    else if (m.state === 'not_reporting') out('not_reporting', last);
    else if (!p) out('not_measured');
    else if (p.state !== 'ok' || p.value === null) out(p.state === 'late' ? 'late' : 'no_reading', p.state === 'late' ? p.read_at : null);
    else at.set(m.meter_id, { kw: p.value, reason: null, since: p.read_at });
  }
  return { meters, now: at, yesterday: new Map(said.meters.map((m) => [m.meter_id, m.yesterday_kwh])), parent: new Map(said.meters.map((m) => [m.meter_id, m.parent_id])), placed: new Set(said.meters.filter((m) => m.placed).map((m) => m.meter_id)) };
}

type Terms = Kept['terms'];
const side = (k: number): Missing['side'] => (k > 0 ? 'add' : 'subtract');
function put(terms: Terms, s: Site, read: (id: string) => number | null, why: (id: string) => Pick<Missing, 'reason' | 'since' | 'part'> | null): Wire.VirtualSum {
  const missing = terms.flatMap((t): Missing[] => {
    const w = why(t.id);
    return w ? [{ meter_id: t.id, name: s.meters.get(t.id)?.name ?? null, side: side(t.k), ...w }] : [];
  });
  const got = terms.flatMap((t) => {
    const v = read(t.id);
    return v === null ? [] : [{ k: t.k, v }];
  });
  const value = got.some((g) => g.k > 0) ? got.reduce((a, g) => a + g.k * g.v, 0) : null;
  const sides = new Set(missing.map((m) => m.side));
  return { value, counted: terms.length - missing.length, of: terms.length, missing, actual: value === null || !sides.size ? null : sides.size > 1 ? 'unknown' : sides.has('add') ? 'higher' : 'lower' };
}
const gone = (s: Site, id: string): boolean => !s.meters.has(id);
function sums(terms: Terms, s: Site): Pick<Wire.VirtualCheck, 'now' | 'today' | 'yesterday' | 'month'> {
  const load = put(terms, s, (id) => s.now.get(id)?.kw ?? null, (id) => {
    const n = s.now.get(id);
    return gone(s, id) || !n ? { reason: 'removed', since: null, part: false } : n.reason ? { reason: n.reason, since: n.since, part: false } : null;
  });
  const reads = terms.flatMap((t) => (s.now.get(t.id)?.kw == null ? [] : [Date.parse(s.now.get(t.id)?.since ?? '')]));
  const use = (f: (m: Meter) => number | null): Wire.VirtualSum => put(terms, s, (id) => ((m) => (m ? f(m) : null))(s.meters.get(id)), (id) => {
    const m = s.meters.get(id);
    if (!m) return { reason: 'removed', since: null, part: false };
    if (m.status === 'reporting') return f(m) === null ? { reason: 'no_reading', since: null, part: false } : null;
    return { reason: !m.last_report_at ? 'never_read' : m.status === 'paused' ? 'paused' : 'not_reporting', since: m.last_report_at, part: f(m) !== null };
  });
  return {
    now: { ...load, read_at: reads.length ? iso(Math.min(...reads)) : null }, today: use((m) => m.today_kwh), month: use((m) => m.month_kwh),
    yesterday: put(terms, s, (id) => s.yesterday.get(id) ?? null, (id) => (s.yesterday.get(id) == null ? { reason: 'no_reading', since: null, part: false } : null)),
  };
}
/** The nearest meter above that is in the sum too decides. */
function overlaps(terms: Terms, s: Site): Wire.VirtualOverlap[] {
  const by = new Map(terms.map((t) => [t.id, t.k]));
  const main = [...s.meters.values()].find((m) => m.main && s.parent.get(m.id) == null && by.has(m.id));
  return terms.flatMap((t): Wire.VirtualOverlap[] => {
    const name = s.meters.get(t.id)?.name ?? '';
    const say = (up: string, sure: boolean): Wire.VirtualOverlap[] => (side(by.get(up) ?? 0) === side(t.k) ? [{ meter_id: t.id, name, side: side(t.k), above_id: up, above_name: s.meters.get(up)?.name ?? '', sure }] : []);
    for (let up = s.parent.get(t.id); up; up = s.parent.get(up)) if (by.has(up)) return say(up, true);
    return main && main.id !== t.id && !s.placed.has(t.id) ? say(main.id, false) : [];
  });
}

/** The word for many units of a kind; a kind the building named itself is its own word. */
function many(kind: string | null): Record<string, string> {
  const key = MANY.find((k) => k === `many_${kind}`);
  const word = key ? vt(key) : (building.plural[kind ?? ''] ?? kindName(kind));
  return { he: word, en: word, ar: word, ru: word };
}
const MANY: readonly VirtualKey[] = ['many_shop', 'many_office', 'many_apartment', 'many_parking', 'many_storage'];
const isUnit = (m: Meter): boolean => !!m.place?.unit_id && !m.main;
function offersOf(s: Site): Wire.VirtualOffer[] {
  const list = [...s.meters.values()].filter((m) => m.place);
  const whole = (m: Meter, floor: boolean): Wire.VirtualPlace => ({ building_id: m.place?.building_id ?? '', building_name: m.place?.building_name ?? '', floor_id: floor ? (m.place?.floor_id ?? null) : null, floor_name: floor ? (m.place?.floor_name ?? null) : null });
  const feeds = new Set(s.parent.values());
  const group = (key: (m: Meter) => string | null | undefined, of: readonly Meter[]) => {
    const by = new Map<string, Meter[]>();
    for (const m of of) {
      const k = key(m);
      if (k) by.set(k, [...(by.get(k) ?? []), m]);
    }
    return [...by];
  };
  const made = (source: Wire.VirtualSource): string | null => all().find((v) => v.source?.kind === source.kind && v.source.ref === source.ref)?.id ?? null;
  const offer = (kind: Wire.VirtualOffer['kind'], ref: string, rest: Pick<Wire.VirtualOffer, 'label' | 'name' | 'place' | 'add' | 'subtract' | 'shared'>): Wire.VirtualOffer => ({ kind, ref, ...rest, made_as: made({ kind, ref }) });
  const units = list.filter(isUnit);
  const kinds = group((m) => `${m.place?.building_id}:${m.place?.unit_kind ?? ''}`, units).map(([ref, ms]) => {
    const kind = ms[0]?.place?.unit_kind ?? null;
    const one = new Set(ms.map((m) => m.place?.floor_id)).size === 1;
    return offer('unit_type', ref, { label: many(kind), name: null, place: whole(ms[0] as Meter, one), add: ms.map((m) => m.id), subtract: [], shared: [] });
  });
  const floors = group((m) => m.place?.floor_id, list.filter((m) => !feeds.has(m.id) && !m.main)).map(([ref, ms]) => offer('floor', ref, {
    label: null, name: ms[0]?.place?.floor_name ?? '', place: whole(ms[0] as Meter, true), add: ms.filter(isUnit).map((m) => m.id), subtract: [], shared: ms.filter((m) => !isUnit(m)).map((m) => ({ meter_id: m.id, name: m.name })),
  }));
  const mains = list.filter((m) => m.main && s.parent.get(m.id) == null).map((m) => offer('main_minus_units', m.id, { label: null, name: m.name, place: whole(m, false), add: [m.id], subtract: units.map((u) => u.id), shared: [] }));
  return [...kinds, ...floors, ...mains].filter((o) => o.add.length + o.subtract.length + o.shared.length > 1);
}

function all(): Kept[] {
  return (kept ??= building.seeds.map((v, i): Kept => ({
    id: v.id, name: v.name, place: { building_id: 'b1', building_name: '', floor_id: v.floor || null, floor_name: null }, terms: [...v.add.map((id) => ({ id, k: 1 })), ...(v.subtract ?? []).map((id) => ({ id, k: -1 }))],
    ast: null, source: v.source ?? null, left: [], revision: 1, made: now() - (20 + i) * DAY, changed: null,
  })));
}
const find = (id: string): Kept => all().find((v) => v.id === id) ?? refuse(404, 'not_found');
const plain = (v: Pick<Kept, 'terms'>): boolean => v.terms.every((t) => Math.abs(t.k) === 1);
/** The names of the place, from the meters that stand there. */
function placed(p: Wire.VirtualPlace | null, s: Site): Wire.VirtualPlace | null {
  if (!p) return null;
  const like = [...s.meters.values()].map((m) => m.place).find((x) => x && x.building_id === p.building_id && (!p.floor_id || x.floor_id === p.floor_id));
  return { ...p, building_name: like?.building_name ?? p.building_name, floor_name: p.floor_id ? (like?.floor_name ?? p.floor_name) : null };
}
function newOnes(v: Kept, s: Site): Wire.VirtualNewMeter[] {
  const o = v.source && offersOf(s).find((x) => x.kind === v.source?.kind && x.ref === v.source.ref);
  if (!o || !energyAccess().manage) return [];
  const has = new Set([...v.terms.map((t) => t.id), ...v.left]);
  // one that is counted already, through a meter above it or one it feeds, is not asked about
  const counted = (id: string, on: Missing['side']) => overlaps([...v.terms, { id, k: on === 'add' ? 1 : -1 }], s).some((o) => o.meter_id === id || o.above_id === id);
  const ask = (ids: readonly string[], on: Missing['side']) => ids.filter((id) => !has.has(id) && !counted(id, on)).map((meter_id): Wire.VirtualNewMeter => ({ meter_id, name: s.meters.get(meter_id)?.name ?? '', side: on }));
  return [...ask(o.add, 'add'), ...ask(o.subtract, 'subtract')];
}
const itemOf = (v: Kept, s: Site): Wire.VirtualMeterItem => ({
  ...sums(v.terms, s), id: v.id, name: v.name, place: placed(v.place, s), add: v.terms.filter((t) => t.k > 0).map((t) => t.id), subtract: v.terms.filter((t) => t.k < 0).map((t) => t.id), plain: plain(v), new_meters: newOnes(v, s),
  revision: v.revision, created_at: iso(v.made), updated_at: iso(v.changed ?? v.made), formula_changed_at: v.changed === null ? null : iso(v.changed),
});
/** The formula as an account holds it, as the server makes it: one chain, and a long one is chains that are added in pairs, so that it stays shallow. */
function chain(terms: Kept['terms']): FormulaAst {
  const signed = [...terms.filter((t) => t.k > 0), ...terms.filter((t) => t.k < 0)];
  let parts: FormulaAst[] = [];
  for (let i = 0; i < signed.length; i += CHAIN)
    parts.push(signed.slice(i, i + CHAIN).reduce<FormulaAst | null>((sum, t) => {
      const m: FormulaAst = { m: t.id };
      return sum ? { op: t.k < 0 ? '-' : '+', args: [sum, m] } : t.k < 0 ? { neg: m } : m;
    }, null) as FormulaAst);
  while (parts.length > 1) parts = Array.from({ length: Math.ceil(parts.length / 2) }, (_, i): FormulaAst => {
    const [a, b] = [parts[2 * i] as FormulaAst, parts[2 * i + 1]];
    return b ? { op: '+', args: [a, b] } : a;
  });
  return parts[0] as FormulaAst;
}
function formulaOf(v: Kept, s: Site): Wire.VirtualAccountFormula {
  const ast = v.ast ?? chain(v.terms);
  return {
    ast: ast as unknown as Record<string, unknown>, sentence_he: sentence(astToTokens(ast), (id) => s.meters.get(id)?.name ?? ''), meter_ids: v.terms.map((t) => t.id),
    refused: v.terms.some((t) => gone(s, t.id)) ? 'meter_removed' : v.terms.length > ACCOUNT ? 'too_many_meters' : null,
  };
}
const one = (v: Kept, s: Site): Wire.VirtualMeter => ({
  ...itemOf(v, s), can_manage: energyAccess().manage, overlaps: overlaps(v.terms, s), formula: formulaOf(v, s), source: v.source, created_by_name: null, formula_changed_by_name: null,
  terms: v.terms.map((t): Wire.VirtualTerm => {
    const m = s.meters.get(t.id);
    const n = s.now.get(t.id);
    return {
      meter_id: t.id, name: m?.name ?? null, side: side(t.k), factor: String(Math.abs(t.k)), state: !m ? 'removed' : m.status === 'stale' ? 'not_reporting' : m.status, now_kw: n?.kw ?? null, now_reason: m ? (n?.reason ?? null) : 'removed',
      today_kwh: m?.today_kwh ?? null, month_kwh: m?.month_kwh ?? null,
    };
  }),
});

function termsOf(meters: VirtualMeters, s: Site): Pick<Kept, 'terms' | 'ast'> {
  const ast = 'formula' in meters ? (meters.formula.ast as FormulaAst) : null;
  const terms = ast ? Object.entries(coefficients(ast)).filter(([, k]) => k).map(([id, k]) => ({ id, k })) : 'add' in meters ? [...meters.add.map((id) => ({ id, k: 1 })), ...meters.subtract.map((id) => ({ id, k: -1 }))] : [];
  if (new Set(terms.map((t) => t.id)).size < terms.length) refuse(422, 'virtual_both_sides', { meter_ids: terms.map((t) => t.id).filter((id, i, l) => l.indexOf(id) !== i) });
  if (!terms.some((t) => t.k > 0)) refuse(422, 'virtual_nothing_added', { fields: ['add'] });
  if (terms.length < 2 && terms[0]?.k === 1) refuse(422, 'virtual_one_meter', { fields: ['add'] });
  const lost = terms.filter((t) => gone(s, t.id)).map((t) => t.id);
  if (lost.length) refuse(422, 'virtual_meter_missing', { meter_ids: lost });
  return { terms, ast: ast && terms.some((t) => Math.abs(t.k) !== 1) ? ast : null };
}
function free(name: string, id: string, s: Site): string {
  const like = name.trim();
  if (!like) refuse(422, 'validation', { fields: ['name'] });
  if (all().some((v) => v.id !== id && v.name === like) || [...s.meters.values()].some((m) => m.name === like)) refuse(409, 'virtual_name_taken', { fields: ['name'] });
  return like;
}
const placeOf = (p: VirtualBody['place']): Wire.VirtualPlace | null => p && { ...p, building_name: '', floor_name: null };

async function history(v: Kept, ask: VirtualAsk): Promise<Wire.VirtualHistory> {
  const s = await site();
  const ids = v.terms.map((t) => t.id);
  const sec = (t: number) => Math.round(t / 1000);
  let steps: { t: number; got: Map<string, number> }[];
  let head: Pick<Wire.VirtualHistory, 'start' | 'end' | 'step_seconds' | 'kept_from'>;
  if (ask.key === 'power') {
    const h = await controlApi().history({ meter_ids: ids, key: 'power', slots: [], range: ask.range });
    const base = h.items.reduce<number[]>((a, x) => (x.t.length > a.length ? x.t : a), []);
    steps = base.map((t, i) => ({ t, got: new Map(h.items.flatMap((x) => (x.v[i] == null ? [] : [[x.meter_id, x.v[i] as number]]))) }));
    head = { start: h.start, end: h.end, step_seconds: h.step_seconds ?? 300, kept_from: h.kept_from };
  } else {
    const long = ask.by === 'day';
    const from = Date.parse(ask.from);
    const lines = await Promise.all(ids.map((id) => meterSeries(id, long ? '1d' : '1h', ask.from, ask.to)));
    const cut = (t: number): number => (long ? new Date(t).setHours(0, 0, 0, 0) : t - (t % 3_600_000));
    const by = new Map<number, Map<string, number>>();
    lines.forEach((l, i) => l.forEach((p) => {
      const t = cut(Date.parse(p.t));
      if (t >= from) by.set(t, (by.get(t) ?? new Map<string, number>()).set(ids[i] as string, p.kwh));
    }));
    steps = [...by].sort((a, b) => a[0] - b[0]).map(([t, got]) => ({ t: sec(t), got }));
    head = { start: sec(from), end: sec(Date.parse(ask.to)), step_seconds: long ? 86_400 : 3600, kept_from: null };
  }
  const ever = ids.filter((id) => steps.some((x) => x.got.has(id)));
  const quiet = new Map(ids.flatMap((id) => {
    const m = s.meters.get(id);
    return m && m.status !== 'reporting' && m.last_report_at ? [[id, sec(Date.parse(m.last_report_at))] as const] : [];
  }));
  const meters: Wire.VirtualChartMeter[] = [];
  const at = (id: string, whole: boolean): number => {
    const i = meters.findIndex((m) => m.meter_id === id);
    return i >= 0 ? i : meters.push({ meter_id: id, name: s.meters.get(id)?.name ?? null, side: side(v.terms.find((t) => t.id === id)?.k ?? 1), whole }) - 1;
  };
  for (const id of ids) if (steps.length && !ever.includes(id)) at(id, true);
  const gaps: Wire.VirtualGap[] = [];
  steps.forEach((x, i) => {
    const end = steps[i + 1]?.t ?? head.end;
    // a meter that went silent in the middle of a day has a part of it
    const who = ever.filter((id) => !x.got.has(id) || (ask.key === 'energy' && (quiet.get(id) ?? Infinity) < end)).map((id) => at(id, false));
    const last = gaps.at(-1);
    if (!who.length) return;
    if (last && last.end === x.t && last.who.join() === who.join()) last.end = end;
    else gaps.push({ start: x.t, end, who });
  });
  const values = steps.map((x) => (v.terms.some((t) => t.k > 0 && x.got.has(t.id)) ? v.terms.reduce((a, t) => a + t.k * (x.got.get(t.id) ?? 0), 0) : null));
  const read = values.flatMap((y, i) => (y === null ? [] : [{ t: steps[i]?.t ?? 0, v: y }]));
  const sum = read.reduce((a, p) => a + p.v, 0);
  return {
    virtual_meter_id: v.id, key: ask.key, unit: ask.key === 'power' ? 'kW' : 'kWh', ...head, of: ids.length,
    ...(read.length
      ? { t: steps.map((x) => x.t), v: values, min: read.reduce((a, p) => (p.v < a.v ? p : a)), max: read.reduce((a, p) => (p.v > a.v ? p : a)), mean: ask.key === 'power' ? sum / read.length : null, total: ask.key === 'energy' ? sum : null, meters, gaps, reason: null }
      : { t: [], v: [], min: null, max: null, mean: null, total: null, meters: [], gaps: [], reason: 'no_history' as const }),
  };
}

export const demoVirtual: VirtualAdapter = {
  list: async (meterId) => {
    if (building.off) refuse(501, 'not_ready');
    const s = await site();
    const mine = all().filter((v) => !meterId || v.terms.some((t) => t.id === meterId));
    return { items: mine.map((v) => itemOf(v, s)).sort((a, b) => a.name.localeCompare(b.name, 'he', { numeric: true })), can_manage: energyAccess().manage, most: MOST };
  },
  one: async (id) => {
    const v = find(id);
    return wait(one(v, await site()));
  },
  lines: async () => {
    const lines = await controlApi().lines('');
    const by = new Map(lines.items.map((l) => [l.meter_id, l.values]));
    const n = lines.items[0]?.values.length ?? 0;
    const items = all().map((v): Wire.VirtualLine => {
      const ever = v.terms.filter((t) => by.get(t.id)?.some((x) => x !== null));
      const got = (i: number) => ever.flatMap((t) => ((x) => (x == null ? [] : [{ k: t.k, x }]))(by.get(t.id)?.[i]));
      return {
        virtual_meter_id: v.id, of: v.terms.length, missing: Array.from({ length: n }, (_, i) => v.terms.length - got(i).length),
        values: Array.from({ length: n }, (_, i) => ((g) => (g.some((x) => x.k > 0) ? g.reduce((a, x) => a + x.k * x.x, 0) : null))(got(i))),
      };
    });
    return { start: lines.start, step_seconds: lines.step_seconds, unit: 'kW', reason: !items.length ? 'none' : n ? null : 'no_history', items: n ? items : [] };
  },
  offers: async () => wait({ items: offersOf(await site()) }),
  check: async (_id, meters) => {
    const s = await site();
    const { terms } = termsOf(meters, s);
    return wait({ ...sums(terms, s), plain: plain({ terms }), overlaps: overlaps(terms, s) });
  },
  create: async (body) => {
    const s = await site();
    if (all().length >= MOST) refuse(409, 'virtual_too_many');
    const next: Kept = { id: `vm-demo${(count += 1)}`, name: free(body.name, '', s), place: placeOf(body.place), ...termsOf(body, s), source: body.source ?? null, left: [], revision: 1, made: now(), changed: null };
    kept = [...all(), next];
    return wait(one(next, s));
  },
  change: async (id, body) => {
    const v = find(id);
    const s = await site();
    if (body.revision !== v.revision) refuse(409, 'revision_conflict', { current_revision: v.revision });
    const meters = body.add || body.subtract ? termsOf({ add: body.add ?? [], subtract: body.subtract ?? [] }, s) : null;
    const same = meters && meters.terms.length === v.terms.length && meters.terms.every((t) => v.terms.some((x) => x.id === t.id && x.k === t.k));
    // whoever is taken out by a person is not a new meter
    const out = meters ? v.terms.filter((t) => !meters.terms.some((x) => x.id === t.id)).map((t) => t.id) : [];
    const next: Kept = {
      ...v, ...(body.name === undefined ? {} : { name: free(body.name, id, s) }), ...(body.place === undefined ? {} : { place: placeOf(body.place) }), ...(meters && !same ? { ...meters, changed: now() } : {}),
      left: [...new Set([...v.left, ...out, ...(body.leave_out ?? [])])], revision: v.revision + 1,
    };
    kept = all().map((x) => (x.id === id ? next : x));
    return wait(one(next, s));
  },
  remove: async (id, revision) => {
    const v = find(id);
    if (revision !== v.revision) refuse(409, 'revision_conflict', { current_revision: v.revision });
    kept = all().filter((x) => x.id !== id);
    return wait(undefined);
  },
  history: async (id, ask) => wait(await history(find(id), ask)),
};
