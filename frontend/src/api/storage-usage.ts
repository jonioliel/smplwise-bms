/** RECDB-CARD-2600: the database card and the recording storage per camera of the storage screen - the API calls and the pure
 * display logic (bars, ordering, units), kept apart from the screen so a node unit spec can prove it (tests/unit-recdb-card-2600). */
import { get, post } from './client';
import { formatByteSize } from '../format/bytes';
import { tr } from '../i18n/msg/system-b';
import type { StorageDatabase, StorageRecordingsByCamera, StorageRecordingsCamera } from './generated/wire-storage';

export type { StorageDatabase, StorageRecordingsByCamera, StorageRecordingsCamera };

export const getStorageDatabase = () => get<StorageDatabase>('storage/database');
export const recomputeStorageDatabase = () => post<StorageDatabase>('storage/database/recompute');
export const getRecordingsByCamera = (fresh = false) => get<StorageRecordingsByCamera>(`storage/recordings-by-camera${fresh ? '?fresh=true' : ''}`);

/** Bytes as the storage screen writes them (KB / MB / GB); null = not measured. */
export function bytesText(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n) || n < 0) return '—';
  return formatByteSize(n, { gb: true });
}

/** A bar's length in percent of the largest value: 0 for nothing, at least 2 so a small non-zero value stays visible. */
export function barPct(value: number | null | undefined, max: number): number {
  if (!value || value <= 0 || !(max > 0)) return 0;
  return Math.min(100, Math.max(2, Math.round((value / max) * 1000) / 10));
}

export interface UsageBar {
  name: string;
  /** bytes (dbstat) or rows (the fallback) */
  value: number | null;
  unit: 'bytes' | 'rows';
  pct: number;
}

/** The breakdown rows of the database card: by size when the server measured sizes, else by row count. */
export function tableBars(db: StorageDatabase): UsageBar[] {
  const unit: UsageBar['unit'] = db.method === 'dbstat' ? 'bytes' : 'rows';
  const value = (t: { bytes: number | null; rows: number | null }) => (unit === 'bytes' ? t.bytes : t.rows);
  const max = Math.max(0, ...db.tables.map((t) => value(t) ?? 0));
  return db.tables.map((t) => ({ name: t.table, value: value(t), unit, pct: barPct(value(t), max) }));
}

/** Rows as a short number (12,345 -> "12.3K"). */
export function rowsText(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

/** Recorded time inside the day, in hours with one decimal ("23.5"). */
export const hoursText = (seconds: number): string => (Math.round((seconds / 3600) * 10) / 10).toFixed(1);

export interface CameraUsage {
  /** the measured cameras, largest first, each with its bar */
  measured: (StorageRecordingsCamera & { pct: number })[];
  /** the cameras that were not measured (skipped or failed), in the server's order */
  other: StorageRecordingsCamera[];
}

// ---------------------------------------------------------------- review fixes (Fable 09.12, finding 17): texts in the page's language

/** A camera's name; one without a name of its own (the server sends `name` null) is named from its channel in the page's language. */
export const cameraName = (c: Pick<StorageRecordingsCamera, 'name' | 'channel'>): string => c.name || tr('ערוץ {n}', { n: c.channel });

/** Why a camera's recordings were not measured, or why its day is partial (the codes of services/recordings_usage.py). */
const REC_REASON: Record<string, () => string> = {
  no_recorder: () => tr('מצלמה ללא מקליט'),
  not_supported: () => tr('המקליט אינו מדווח גודל קבצים'),
  no_track: () => tr('אין track הקלטה ידוע'),
  recorder_not_ready: () => tr('המקליט אינו מחובר'),
  missing_size: () => tr('לחלק מהקבצים אין גודל'),
  page_cap: () => tr('יותר קבצים ממה שנקרא'),
  repeated_page: () => tr('המקליט החזיר עמוד חוזר'),
  repeated_window: () => tr('יום של מעבר שעון'),
};

/** A reason code in words; a code this page does not know is never shown raw. '' for none. */
export const recReason = (code: string | null | undefined): string => (code ? (REC_REASON[code]?.() ?? tr('סיבה לא ידועה')) : '');

/** Why the recorder's search failed (services/errors.reason_of: `<code> · <error class>` or an error class), in words. */
const REC_ERROR: Record<string, () => string> = {
  source_unavailable: () => tr('המקליט לא ענה'),
  source_forbidden: () => tr('המקליט סירב לגישה'),
  source_error: () => tr('המקליט החזיר שגיאה'),
  source_invalid: () => tr('המקליט החזיר תשובה לא תקינה'),
  source_too_large: () => tr('תשובת המקליט גדולה מדי'),
  source_not_configured: () => tr('המקליט אינו מוגדר'),
  nvr_not_supported: () => tr('המקליט אינו תומך בחיפוש הזה'),
  rate_limited: () => tr('המקליט עמוס; נסו שוב בעוד כמה דקות'),
};

export const recError = (reason: string | null | undefined): string => REC_ERROR[(reason ?? '').split(' · ')[0].trim()]?.() ?? tr('הקריאה מהמקליט נכשלה');

export function cameraUsage(rep: StorageRecordingsByCamera): CameraUsage {
  const measured = rep.cameras.filter((c) => c.status === 'measured' && c.bytes !== null);
  const max = Math.max(0, ...measured.map((c) => c.bytes ?? 0));
  return {
    measured: [...measured].sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0) || cameraName(a).localeCompare(cameraName(b))).map((c) => ({ ...c, pct: barPct(c.bytes, max) })),
    other: rep.cameras.filter((c) => !(c.status === 'measured' && c.bytes !== null)),
  };
}
