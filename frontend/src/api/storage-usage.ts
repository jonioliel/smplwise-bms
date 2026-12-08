/** RECDB-CARD-2600: the database card and the recording storage per camera of the storage screen - the API calls and the pure
 * display logic (bars, ordering, units), kept apart from the screen so a node unit spec can prove it (tests/unit-recdb-card-2600). */
import { get, post } from './client';
import { formatByteSize } from '../format/bytes';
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

export function cameraUsage(rep: StorageRecordingsByCamera): CameraUsage {
  const measured = rep.cameras.filter((c) => c.status === 'measured' && c.bytes !== null);
  const max = Math.max(0, ...measured.map((c) => c.bytes ?? 0));
  return {
    measured: [...measured].sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0) || a.name.localeCompare(b.name)).map((c) => ({ ...c, pct: barPct(c.bytes, max) })),
    other: rep.cameras.filter((c) => !(c.status === 'measured' && c.bytes !== null)),
  };
}
