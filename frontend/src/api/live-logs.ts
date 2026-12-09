/**
 * LIVE-LOGS-2610 (owner plan 2026-12-07 item 9): `GET /health/logs/live` (system administrators only) - the add-on's recent log lines,
 * redacted exactly like the export (tokens, passwords, addresses, serial numbers and personal numbers never leave the server raw), the
 * newest first, with per-component error / warning counts; `after` for the live polling. The saved searches are the preference
 * `logs.searches` (PUT /me/prefs). The pure helpers below are what tests/unit-live-logs-2610.spec.ts checks.
 * Without a backend (the demo / design mode) the answers come from api/live-logs-demo.ts.
 */
import { get } from './client';
import { putMyPrefs, getMyPrefs } from './me-prefs';
import { isApi } from './session';
import type { HealthLogsLive, HealthLogsLiveRecord } from './generated/wire-health';

export type LiveLogs = HealthLogsLive;
export type LogRecord = HealthLogsLiveRecord;
export const LOG_LEVELS = ['DEBUG', 'INFO', 'WARNING', 'ERROR'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];
/** The levels the screen offers (lowest shown); "DEBUG" only through a saved search an administrator wrote by hand. */
export const LEVEL_CHOICES: readonly LogLevel[] = ['INFO', 'WARNING', 'ERROR'];
export const POLL_MS = 4000;
export const ROWS_PER_PAGE = 10;
export const COMPONENTS_SHOWN = 8;
export const MAX_SEARCHES = 12;
export const MAX_KEEP = 200; // the lines the screen keeps while it follows (the server's own ring holds 2000)

export interface LogQuery { level: LogLevel; q: string; component: string }
export interface SavedSearch extends LogQuery { name: string }

const params = (f: LogQuery, after?: number | null, limit = MAX_KEEP): string => {
  const p = new URLSearchParams({ level: f.level, limit: String(limit) });
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.component.trim()) p.set('component', f.component.trim());
  if (after != null) p.set('after', String(after));
  return p.toString();
};

export async function loadLiveLogs(f: LogQuery, after?: number | null): Promise<LiveLogs> {
  if (!isApi()) return (await import('./live-logs-demo')).demoLiveLogs(f, after); // the demo store loads on demand (CR-MOCKS-LAZY-2436)
  return get<LiveLogs>(`health/logs/live?${params(f, after)}`);
}

export async function loadSearches(): Promise<SavedSearch[]> {
  if (!isApi()) return (await import('./live-logs-demo')).demoSearches();
  const r = await getMyPrefs();
  return normaliseSearches(r.prefs['logs.searches']);
}

export async function saveSearches(list: SavedSearch[]): Promise<SavedSearch[]> {
  if (!isApi()) return list;
  const r = await putMyPrefs({ 'logs.searches': list.length ? list : null });
  return normaliseSearches(r.prefs['logs.searches']);
}

export function normaliseSearches(v: unknown): SavedSearch[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is SavedSearch => !!x && typeof x === 'object' && typeof (x as SavedSearch).name === 'string')
    .map((x) => ({ name: x.name, q: typeof x.q === 'string' ? x.q : '', component: typeof x.component === 'string' ? x.component : '',
      level: (LOG_LEVELS as readonly string[]).includes(x.level) ? x.level : 'INFO' }));
}

/** A new saved search replaces one of the same name (case-insensitive), goes first, and the list keeps at most MAX_SEARCHES. */
export function withSearch(list: readonly SavedSearch[], s: SavedSearch): SavedSearch[] {
  const name = s.name.trim();
  if (!name) return [...list];
  const rest = list.filter((x) => x.name.trim().toLowerCase() !== name.toLowerCase());
  return [{ ...s, name }, ...rest].slice(0, MAX_SEARCHES);
}

/** Lines that arrived while following, merged into the kept ones: newest first, no duplicate seq, at most MAX_KEEP. */
export function mergeNewer(kept: readonly LogRecord[], newer: readonly LogRecord[], max = MAX_KEEP): LogRecord[] {
  const seen = new Set<number>();
  const out: LogRecord[] = [];
  for (const r of [...newer, ...kept].sort((a, b) => b.seq - a.seq)) {
    if (seen.has(r.seq)) continue;
    seen.add(r.seq);
    out.push(r);
    if (out.length >= max) break;
  }
  return out;
}

/** 1-based page count and the rows of `page` (clamped). */
export function pageOf<T>(rows: readonly T[], page: number, per: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const at = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: rows.slice((at - 1) * per, at * per), page: at, pages };
}

/** The badge kind of a level. */
export const levelKind = (level: string): 'error' | 'stale' | 'neutral' => (level === 'ERROR' || level === 'CRITICAL' ? 'error' : level === 'WARNING' ? 'stale' : 'neutral');

/** Same filters? (a change of filter reloads; the same filters keep following.) */
export const sameQuery = (a: LogQuery, b: LogQuery): boolean => a.level === b.level && a.q.trim() === b.q.trim() && a.component.trim() === b.component.trim();

/** The add-on restarted since the last answer: line numbers start again at 1 with the process, so the newest number went DOWN. The
 *  screen then reloads instead of merging (a merge would keep the old, higher numbers on top and drop the new lines). */
export const serverRestarted = (had: number | null | undefined, got: number): boolean => had != null && got < had;
