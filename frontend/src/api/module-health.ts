/**
 * MODULE-HEALTH-2610 (owner plan 2026-12-07 item 8): `GET /health/modules` (system.configure) - a health page per module, this start's
 * phases ("loading now", "slowest") with the last starts, and the Home Assistant components Arx depends on (read only).
 * The pure helpers below (paging, the phase bars, the history) are what tests/unit-module-health-2610.spec.ts checks.
 * Without a backend (the demo / design mode) the answer is `demoModuleHealth()` of api/module-health-demo.ts.
 */
import { get } from './client';
import { isApi } from './session';
import type { HealthModules, HealthModulesBootPhase, HealthModulesModule } from './generated/wire-health';

export type ModuleHealth = HealthModules;
export type ModuleRow = HealthModulesModule;
export type BootPhase = HealthModulesBootPhase;
export type ModuleStatus = 'ok' | 'warn' | 'error' | 'off';

/** The module tiles shown per page (owner rule: the health page pages, it does not grow a long list). */
export const MODULES_PER_PAGE = 8;

export async function loadModuleHealth(fresh = false): Promise<ModuleHealth> {
  if (!isApi()) return (await import('./module-health-demo')).demoModuleHealth(); // the demo store loads on demand (CR-MOCKS-LAZY-2436)
  return get<ModuleHealth>(`health/modules${fresh ? '?fresh=1' : ''}`);
}

export const asStatus = (s: string): ModuleStatus => (s === 'ok' || s === 'warn' || s === 'error' ? s : 'off');

/** 1-based page count and the rows of `page` (clamped into range). */
export function pageOf<T>(rows: readonly T[], page: number, per = MODULES_PER_PAGE): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const at = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: rows.slice((at - 1) * per, at * per), page: at, pages };
}

/** The modules that need a look first (error, then warn), then the working ones, then the switched-off ones; the server order inside. */
export function sortModules(rows: readonly ModuleRow[]): ModuleRow[] {
  const rank: Record<ModuleStatus, number> = { error: 0, warn: 1, ok: 2, off: 3 };
  return rows.map((m, i) => ({ m, i })).sort((a, b) => rank[asStatus(a.m.status)] - rank[asStatus(b.m.status)] || a.i - b.i).map((x) => x.m);
}

/** Counts per status, for the strip above the tiles. */
export function statusCounts(rows: readonly ModuleRow[]): Record<ModuleStatus, number> {
  const out: Record<ModuleStatus, number> = { ok: 0, warn: 0, error: 0, off: 0 };
  for (const m of rows) out[asStatus(m.status)] += 1;
  return out;
}

/** The finished phases as bars: each one's share of the slowest (0-100, at least 2 so a short phase still shows). */
export function phaseBars(phases: readonly BootPhase[], limit = 6): { id: string; group: string; ms: number; pct: number }[] {
  const done = phases.filter((p): p is BootPhase & { ms: number } => typeof p.ms === 'number').sort((a, b) => b.ms - a.ms).slice(0, limit);
  const top = done[0]?.ms || 1;
  return done.map((p) => ({ id: p.id, group: p.group, ms: p.ms, pct: Math.max(2, Math.round((p.ms / top) * 100)) }));
}

/** The unit words of a duration (`{n}` is the number); English by default, the card passes its catalogue's words. */
export interface DurUnits { ms: string; s: string; min: string }
const EN_UNITS: DurUnits = { ms: '{n} ms', s: '{n} s', min: '{n} min' };

/** A duration in ms as the page writes it: "850 ms", "4.2 s", "2:05 min" (an unknown or negative value: "—"). */
export function fmtMs(ms: number | null | undefined, units: DurUnits = EN_UNITS): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '—';
  const put = (u: string, n: string) => u.replace('{n}', n);
  if (ms < 1000) return put(units.ms, String(Math.round(ms)));
  if (ms < 60_000) return put(units.s, (ms / 1000).toFixed(1));
  const s = Math.round(ms / 1000);
  return put(units.min, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
}

/** This start against the earlier ones: the difference of the time to ready from the median of the kept starts before it (null with
 *  fewer than two earlier starts or no ready time). Positive = slower than usual. */
export function readyDelta(history: readonly { ready_ms: number | null }[]): number | null {
  const [now, ...before] = history;
  const prev = before.map((h) => h.ready_ms).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b);
  if (!now || typeof now.ready_ms !== 'number' || prev.length < 2) return null;
  const mid = prev.length % 2 ? prev[(prev.length - 1) / 2] : (prev[prev.length / 2 - 1] + prev[prev.length / 2]) / 2;
  return Math.round(now.ready_ms - mid);
}
