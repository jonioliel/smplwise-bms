/**
 * METER-CONTROL-2780: the load of every meter by quarter hour, yesterday and today, from one read (`GET /energy/control/lines`): the small lines of
 * the list, the line of the building or of a chosen place, and the peak of the day.
 */
import type * as Wire from '../api/generated/wire-consumption';
import type { Pt } from './model';

const DAY = 86_400_000;
export type Lines = Wire.PowerLines;

/** The last day of these meters together, oldest first; `yesterday`: the day before, drawn on the hours of today. A quarter hour nobody read is a
 * gap; when only some of the meters were read, it holds those. */
export function dayLine(lines: Lines | null, ids: readonly string[], yesterday = false): Pt[] {
  const mine = (lines?.items ?? []).filter((l) => ids.includes(l.meter_id));
  const half = Math.floor((mine[0]?.values.length ?? 0) / 2);
  if (!lines || !half) return [];
  const from = yesterday ? 0 : half;
  return Array.from({ length: half }, (_, i): Pt => {
    const read = mine.flatMap((l) => l.values[from + i] ?? []);
    return { t: (lines.start + (from + i) * lines.step_seconds) * 1000 + (yesterday ? DAY : 0), v: read.length ? read.reduce((a, b) => a + b, 0) : null };
  });
}

/** The highest point of a line. */
export const peakOf = (line: readonly Pt[]): { t: number; v: number } | null => line.reduce<{ t: number; v: number } | null>((a, p) => (p.v !== null && (!a || p.v > a.v) ? { t: p.t, v: p.v } : a), null);
