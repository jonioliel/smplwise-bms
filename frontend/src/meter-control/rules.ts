/**
 * METER-CONTROL-2780: the rules of the alerts and of the difference of a board, for the invented building of the demo only. In the product
 * the server judges (services of METER-CONTROL-SERVER-2780) and the page draws its answer; these follow the same table of kinds and limits.
 */
import { PHASES, num, read, spread, type AlertKind, type Below, type ControlMeter, type Gap, type Limits, type Slot } from './model';

/** What a meter is judged by. */
export type Judged = Pick<ControlMeter, 'id' | 'status' | 'parent' | 'values'>;
export interface Finding {
  kind: AlertKind;
  value: number | null;
  slot: Slot;
  missing: number;
}
/** The defaults of the settings. */
export const DEFAULT_LIMITS: Limits = {
  voltage_nominal: 230, voltage_pct: 10, voltage_low: 207, voltage_high: 253, spread_pct: 40, spread_min_a: 5, pf_min: 0.92, pf_min_kva: 2, gap_pct: 5, gap_min_kw: 1,
  start_after_minutes: 10, end_after_minutes: 10, silent_after_minutes: 60,
};

/** The rule of the clock: a reading is late between the usual pace and the setting, and old after the setting. */
export const clockState = (ageS: number, a: { fresh_for_seconds: number; not_reporting_after_seconds: number }): 'ok' | 'late' | 'stale' =>
  ageS > a.not_reporting_after_seconds ? 'stale' : ageS > a.fresh_for_seconds ? 'late' : 'ok';

/** The counter never moved and nothing flows now: the wiring is worth a look. */
export const neverCounted = (m: Judged): boolean => m.status !== 'paused' && read(m, 'power').state === 'ok' && num(m, 'energy_import') === 0 && num(m, 'power') === 0;

/** METERS-DIAGRAM-ALL-2830: what passes through a meter: its own load, or - when it does not answer - what passes through the meters under it. `whole`: nothing
 * in it is missing. */
function carried(m: Judged, all: readonly Judged[]): { kw: number | null; whole: boolean } {
  const own = num(m, 'power');
  if (own !== null) return { kw: own, whole: true };
  const under = all.filter((x) => x.parent === m.id).map((x) => carried(x, all));
  const known = under.flatMap((u) => (u.kw === null ? [] : [u.kw]));
  return { kw: known.length ? known.reduce((a, v) => a + v, 0) : null, whole: known.length > 0 && under.every((u) => u.whole) };
}
/** The meters under a meter: their load now, and how many of them, on every level, have a value. */
export function belowOf(m: Judged, all: readonly Judged[]): Below | null {
  const kids = all.filter((x) => x.parent === m.id);
  if (!kids.length) return null;
  const every = (list: readonly Judged[]): Judged[] => list.flatMap((k) => [k, ...every(all.filter((x) => x.parent === k.id))]);
  const under = every(kids);
  const known = kids.flatMap((k) => carried(k, all).kw ?? []);
  return { sum: known.length ? known.reduce((a, v) => a + v, 0) : null, measured: under.filter((k) => num(k, 'power') !== null).length, count: under.length };
}

/** The load of a meter against the meters it feeds; null when it does not answer or feeds no meter. A board among them that does not answer stands for the
 * meters under it, and is missing only as far as they are. */
export function gapOf(m: Judged, all: readonly Judged[]): Gap | null {
  const kids = all.filter((x) => x.parent === m.id);
  const own = num(m, 'power');
  if (!kids.length || own === null) return null;
  const vals = kids.map((k) => carried(k, all));
  const sum = vals.reduce((a, v) => a + (v.kw ?? 0), 0);
  return { own, sum, gap: own - sum, pct: own > 0 ? ((own - sum) / own) * 100 : null, missing: vals.filter((v) => !v.whole).length, count: kids.length };
}

/** Every alert of a meter, the heaviest first. */
export function alertsOf(m: Judged, all: readonly Judged[], limits: Limits = DEFAULT_LIMITS): Finding[] {
  const out: Finding[] = [];
  const add = (kind: AlertKind, value: number | null, slot: Slot = '', missing = 0) => out.push({ kind, value, slot, missing });
  if (m.status === 'paused') return out;
  if (m.status === 'stale') {
    add('silent', null);
    return out;
  }
  if (neverCounted(m)) {
    add('never', 0);
    return out;
  }
  const off = (v: number) => Math.abs(v - limits.voltage_nominal);
  const worst = PHASES.map((slot) => ({ slot, v: num(m, 'voltage', slot) })).filter((x): x is { slot: Slot; v: number } => x.v !== null && (x.v < limits.voltage_low || x.v > limits.voltage_high)).sort((a, b) => off(b.v) - off(a.v))[0];
  if (worst) add('voltage', worst.v, worst.slot);
  const sp = spread(m, 'current');
  if (sp !== null && sp > limits.spread_pct && Math.max(...PHASES.map((s) => num(m, 'current', s) ?? 0)) >= limits.spread_min_a) add('spread', sp);
  const pf = num(m, 'power_factor');
  if (pf !== null && Math.abs(pf) < limits.pf_min && (num(m, 'apparent_power') ?? 0) >= limits.pf_min_kva) add('pf', Math.abs(pf));
  const g = gapOf(m, all);
  // under zero: the meters under it show more than the board does - a wrong wiring or a wrong place in the tree
  if (g && g.pct !== null && g.own >= limits.gap_min_kw && Math.abs(g.pct) > limits.gap_pct) add('gap', g.pct, '', g.missing);
  return out;
}
