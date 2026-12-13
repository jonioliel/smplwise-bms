/**
 * VIEWING-REPORT-2640: the camera viewing report (smplwise_vms/backend/smplwise/routers/viewing_report.py):
 *   GET /reports/viewing                     totals, per person, per camera, the newest lines, the filter choices (audit.read; audited)
 *   GET /reports/viewing.csv?view=&lang=     every line, or the per-person / per-camera table (audited)
 *   GET /reports/viewing.pdf?lang=           the printable report (audited)
 * The query of all three: `from` / `to` (local days of the installation's zone), `user`, `camera`, `area`, `kinds`.
 * The pure helpers below are what tests/unit-viewing-report-2640.spec.ts checks. Without a backend (the demo / design mode) the answer
 * comes from api/viewing-report-demo.ts.
 */
import { apiBlob, get } from './client';
import { dispositionName, saveBlob } from './download';
import { isApi } from './session';
import type { ViewingCamera, ViewingLine, ViewingReport, ViewingUser } from './generated/wire-viewing-report';

export type { ViewingCamera, ViewingLine, ViewingReport, ViewingUser };
export const VIEWING_HREF = '#/system/audit/viewing';
export const KINDS = ['live', 'playback', 'export', 'refused'] as const;
export type ViewingKind = (typeof KINDS)[number];
export type Preset = 'today' | '7' | '30' | 'custom';
export type ViewingTab = 'people' | 'cameras' | 'lines';
type CsvView = 'users' | 'cameras' | 'lines';
export type DocLang = 'he' | 'en';
/** The longest period one report shows (the server's MAX_DAYS). */
export const MAX_DAYS = 366;
export const ROWS_PER_PAGE = 8;
export const PHONE_ROWS = 4;
/** A phone showing a range of days has one more line of filters (the two date fields): one row fewer keeps the report on the screen. */
export const phoneRows = (preset: Preset): number => (preset === 'custom' ? PHONE_ROWS - 1 : PHONE_ROWS);

/** One question to the report: local days `YYYY-MM-DD` and the filters ('' = none; every kind = no kind filter). */
export interface ViewingQuery {
  from: string;
  to: string;
  user: string;
  camera: string;
  area: string;
  kinds: readonly ViewingKind[];
}

export async function loadReport(q: ViewingQuery): Promise<ViewingReport> {
  if (!isApi()) return (await import('./viewing-report-demo')).demoReport(q); // the demo store loads on demand (CR-MOCKS-LAZY-2436)
  return get<ViewingReport>(`reports/viewing?${queryString(q)}`);
}

/** The CSV or the PDF through the browser's own download. A failure throws the server's ApiError (403, 422, 503 `pdf_*`). */
export async function downloadReport(q: ViewingQuery, what: 'csv' | 'pdf', lang: DocLang, view: CsvView = 'lines'): Promise<void> {
  if (!isApi()) return;
  const { blob, headers } = await apiBlob(documentPath(q, what, lang, view));
  saveBlob(blob, dispositionName(headers.get('Content-Disposition'), `viewing-report-${q.from}-${q.to}.${what}`));
}

// ---------------------------------------------------------------- pure helpers

/** The query string of a question: only what is set; `kinds` only when it is not every kind. */
export function queryString(q: ViewingQuery): string {
  const p = new URLSearchParams();
  if (q.from) p.set('from', q.from);
  if (q.to) p.set('to', q.to);
  if (q.user) p.set('user', q.user);
  if (q.camera) p.set('camera', q.camera);
  if (q.area) p.set('area', q.area);
  const kinds = KINDS.filter((k) => q.kinds.includes(k));
  if (kinds.length && kinds.length < KINDS.length) p.set('kinds', kinds.join(','));
  return p.toString();
}

export function documentPath(q: ViewingQuery, what: 'csv' | 'pdf', lang: DocLang, view: CsvView = 'lines'): string {
  const base = queryString(q);
  const extra = new URLSearchParams({ lang });
  if (what === 'csv') extra.set('view', view);
  return `reports/viewing.${what}?${base ? `${base}&` : ''}${extra.toString()}`;
}

/** The CSV view of a tab: the table on screen is the table in the file. */
export const csvViewOf = (tab: ViewingTab): CsvView => (tab === 'people' ? 'users' : tab === 'cameras' ? 'cameras' : 'lines');

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Today's local day `YYYY-MM-DD` in an IANA zone (the browser's zone when the name is unknown). */
export function zoneDay(now: Date, zone: string): string {
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    f = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
  }
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(now)) if (p.type !== 'literal') o[p.type] = p.value;
  return `${o.year}-${o.month}-${o.day}`;
}

/** A local day plus `n` days (calendar arithmetic, no zone involved). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The days of a preset ending today (`custom` keeps what the user chose). */
export function presetRange(preset: Exclude<Preset, 'custom'>, today: string): { from: string; to: string } {
  const days = preset === 'today' ? 1 : Number(preset);
  return { from: addDays(today, 1 - days), to: today };
}

/** Which preset a range is (`custom` when it is none of them). */
export function presetOf(from: string, to: string, today: string): Preset {
  for (const p of ['today', '7', '30'] as const) {
    const r = presetRange(p, today);
    if (r.from === from && r.to === to) return p;
  }
  return 'custom';
}

/** The first problem of a chosen range, as the server would answer it, or null. */
export function rangeProblem(from: string, to: string, today: string): 'date' | 'order' | 'future' | 'long' | null {
  if (!DAY.test(from) || !DAY.test(to) || Number.isNaN(Date.parse(`${from}T00:00:00Z`)) || Number.isNaN(Date.parse(`${to}T00:00:00Z`))) return 'date';
  if (to > today) return 'future';
  if (from > to) return 'order';
  return daysBetween(from, to) + 1 > MAX_DAYS ? 'long' : null;
}

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** A length as H:MM:SS (the CSV and the PDF print the same); '' for no length. */
export function durText(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '';
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function pageOf<T>(rows: readonly T[], page: number, per: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * per, p * per), page: p, pages };
}

/** The kinds after one chip was pressed: a pressed kind leaves, an unpressed one joins; the last kind never leaves (an empty filter
 * would answer nothing). */
export function toggleKind(kinds: readonly ViewingKind[], kind: ViewingKind): ViewingKind[] {
  const on = kinds.includes(kind);
  if (on && kinds.length === 1) return [...kinds];
  return KINDS.filter((k) => (k === kind ? !on : kinds.includes(k)));
}

/** True when a question narrows the report (a person, a camera, a place or fewer kinds). */
export const filtered = (q: ViewingQuery): boolean => !!(q.user || q.camera || q.area) || q.kinds.length < KINDS.length;
