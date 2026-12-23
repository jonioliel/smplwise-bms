/**
 * METER-CONTROL-2780: the rules of the alerts and of the difference of a board, for the invented building of the demo only. In the product
 * the server judges (services of METER-CONTROL-SERVER-2780) and the page draws its answer; these follow the same table of kinds and limits.
 */
import { ALL } from '../mockup-diagram/flag';
import { PHASES, num, read, spread, type AlertKind, type ControlMeter, type Gap, type Limits, type Slot } from './model';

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

/** The load of a meter against the meters it feeds; null when it does not answer or feeds no meter. */
export function gapOf(m: Judged, all: readonly Judged[]): Gap | null {
  const kids = all.filter((x) => x.parent === m.id);
  const own = num(m, 'power');
  if (!kids.length || own === null) return null;
  // DIAGRAM-ALL-2810 (MOCKUP): a board that does not report counts as the meters under it, so it does not raise a second alert on the board above it
  const under = (k: Judged): number | null => {
    const v = num(k, 'power');
    if (v !== null || !ALL) return v;
    const mine = all.filter((x) => x.parent === k.id).map(under).filter((x): x is number => x !== null);
    return mine.length ? mine.reduce((a, x) => a + x, 0) : null;
  };
  const vals = kids.map(under);
  const sum = vals.reduce<number>((a, v) => a + (v ?? 0), 0);
  return { own, sum, gap: own - sum, pct: own > 0 ? ((own - sum) / own) * 100 : null, missing: vals.filter((v) => v === null).length, count: kids.length };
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
