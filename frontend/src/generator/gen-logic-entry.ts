/**
 * ENTRY-SLIM-2860: the part of generator/gen-logic.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./gen-logic.
 */
import type { Availability, GenValues } from '../api/generator';
import type { EngineState, FlowPlan } from './gen-logic';

export const GEN_V = ['gen_v_l1', 'gen_v_l2', 'gen_v_l3'] as const;

const MAINS_V = ['mains_v_l1', 'mains_v_l2', 'mains_v_l3'] as const;

/** The role set of a device (the `capabilities.roles` of the API, or the keys of a live payload). */
export class Caps {
  readonly roles: ReadonlySet<string>;
  constructor(roles: Iterable<string>) {
    this.roles = new Set(roles);
  }
  has(...r: string[]): boolean {
    return r.every((x) => this.roles.has(x));
  }
  any(...r: string[]): boolean {
    return r.some((x) => this.roles.has(x));
  }
  /** Phase indexes (0..2) whose generator voltage is exposed. */
  get phases(): number[] {
    return GEN_V.flatMap((r, i) => (this.roles.has(r) ? [i] : []));
  }
  get core(): boolean {
    return this.has('engine_state') && this.phases.length > 0;
  }
  get size(): number {
    return this.roles.size;
  }
}

export function num(values: GenValues | undefined, role: string): number | null {
  const v = values?.[role];
  return v && v.available && typeof v.value === 'number' ? v.value : null;
}

export function str(values: GenValues | undefined, role: string): string | null {
  const v = values?.[role];
  return v && v.available && v.value !== null && v.value !== undefined ? String(v.value) : null;
}

export function flag(values: GenValues | undefined, role: string): boolean | null {
  const v = values?.[role];
  return v && v.available && typeof v.value === 'boolean' ? v.value : null;
}

export function engineOf(values: GenValues | undefined, availability: Availability): EngineState {
  if (availability === 'offline') return 'unknown';
  const s = str(values, 'engine_state');
  if (s === 'running' || s === 'stopped' || s === 'starting' || s === 'cooling' || s === 'fault') return s;
  const run = flag(values, 'generator_running');
  if (run !== null) return run ? 'running' : 'stopped';
  return 'unknown';
}

export function flowPlan(values: GenValues | undefined, caps: Caps, availability: Availability): FlowPlan {
  const engine = engineOf(values, availability);
  const stale = engine === 'unknown';
  const genRun = engine === 'running';
  const mainsV = MAINS_V.map((r) => num(values, r)).filter((x): x is number => x !== null);
  const showMains = caps.any('mains_available', 'mains_breaker_closed', 'load_on_mains', ...MAINS_V);
  const showAts = caps.any('ats_position', 'supply_source');
  let mainsOn: boolean | null = flag(values, 'mains_available');
  if (mainsOn === null && mainsV.length) mainsOn = mainsV.some((v) => v > 100);
  if (mainsOn === null) mainsOn = flag(values, 'mains_breaker_closed');
  const ats = str(values, 'ats_position') ?? str(values, 'supply_source');
  const onLoadFlag = flag(values, 'on_load');
  const loadOnMains = flag(values, 'load_on_mains');
  const genBreaker = flag(values, 'generator_breaker_closed');
  let onGen: boolean;
  if (!showAts) onGen = genRun;
  else if (ats === 'generator') onGen = true;
  else if (ats === 'mains') onGen = false;
  else if (onLoadFlag !== null) onGen = onLoadFlag && genRun;
  else if (genBreaker !== null) onGen = genBreaker && genRun;
  else if (loadOnMains !== null) onGen = !loadOnMains && genRun;
  else onGen = false;
  const kw = num(values, 'gen_kw');
  const atsTarget: 'gen' | 'grid' | null = !showAts ? null : onGen ? 'gen' : mainsOn ? 'grid' : null;
  const loadOn = onGen ? kw === null || kw > 0 || genRun : mainsOn === true;
  const pick = (a: readonly string[]) => a.map((r) => num(values, r)).find((x) => x !== null) ?? null;
  return {
    layout: !showMains && !showAts ? 'compact' : 'full', showMains, showAts, engine, stale, genRun, onGen, mainsOn, atsTarget, kw: onGen ? kw : null, kwKnown: caps.has('gen_kw'),
    loadOn, loadPct: num(values, 'load_pct'), rpm: num(values, 'rpm'), hz: num(values, 'gen_hz'), volts: pick(GEN_V), mode: str(values, 'controller_mode'),
    mainsVolts: mainsV.length ? mainsV.reduce((a, b) => a + b, 0) / mainsV.length : null, mainsHz: num(values, 'mains_hz'),
  };
}
