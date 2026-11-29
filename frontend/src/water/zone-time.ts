/**
 * FIX-FE4-2572 (deep review 2.57 fourth pass, FE4-02 / FE4-03): the clock times of the water screens in the INSTALLATION's zone
 * (water/access.ts `waterZone`, the `time_zone` of GET infra/water/status), never the browser's - a manual reading typed on a laptop in
 * another zone, the 24-hour chart's hours, the night window and the night flow follow the zone the server's leak rule uses. Pure
 * helpers (no DOM, no network): node-only unit tests.
 */
import { tr } from '../i18n/msg/screens';

export interface ZonedParts {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
}

const FORMATS = new Map<string, Intl.DateTimeFormat>();
function fmtOf(zone: string): Intl.DateTimeFormat {
  let f = FORMATS.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    FORMATS.set(zone, f);
  }
  return f;
}

/** The calendar day and the clock time of `t` in `zone`. */
export function zonedParts(t: Date, zone: string): ZonedParts {
  const out: Record<string, number> = {};
  for (const p of fmtOf(zone).formatToParts(t)) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return { y: out.year, mo: out.month, d: out.day, h: out.hour === 24 ? 0 : out.hour, mi: out.minute };
}

/** Minutes after midnight of `t` in `zone` (the night window's test). */
export const zonedMinutes = (t: Date, zone: string): number => {
  const p = zonedParts(t, zone);
  return p.h * 60 + p.mi;
};

/** The offset of `zone` from UTC at the instant `ms`, in milliseconds. */
function offsetAt(ms: number, zone: string): number {
  const p = zonedParts(new Date(ms), zone);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - (ms - (((ms % 60_000) + 60_000) % 60_000));
}

/** The instant whose wall-clock time in `zone` is the given day and time (a day / hour past the end of its range rolls over, as Date.UTC). */
export function zonedInstant(p: ZonedParts, zone: string): Date {
  const wall = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
  const first = offsetAt(wall, zone);
  let t = wall - first;
  const second = offsetAt(t, zone);
  if (second !== first) t = wall - second; // the change of summer time lies between the guess and the answer
  return new Date(t);
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" of `t` in `zone`. */
export const zonedDayKey = (t: Date, zone: string): string => {
  const p = zonedParts(t, zone);
  return `${p.y}-${p2(p.mo)}-${p2(p.d)}`;
};

/** The value of a `datetime-local` field ("YYYY-MM-DDTHH:MM") showing `t` in `zone`. */
export function zonedInput(t: Date, zone: string): string {
  const p = zonedParts(t, zone);
  return `${p.y}-${p2(p.mo)}-${p2(p.d)}T${p2(p.h)}:${p2(p.mi)}`;
}

/** The instant a `datetime-local` value means in `zone`; null for an empty or malformed value. */
export function fromZonedInput(v: string, zone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  return zonedInstant({ y, mo, d, h, mi }, zone);
}

const parse = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? null : t;
};

/** "HH:MM" of an instant in `zone` ("-" without one). */
export function zonedTime(iso: string | null | undefined, zone: string): string {
  const t = parse(iso);
  if (!t) return '-';
  const p = zonedParts(t, zone);
  return `${p2(p.h)}:${p2(p.mi)}`;
}

/** "DD.MM.YYYY HH:MM" of an instant in `zone` ("-" without one). */
export function zonedDateTime(iso: string | null | undefined, zone: string): string {
  const t = parse(iso);
  if (!t) return '-';
  const p = zonedParts(t, zone);
  return `${p2(p.d)}.${p2(p.mo)}.${p.y} ${p2(p.h)}:${p2(p.mi)}`;
}

/** Whole calendar days in `zone` from `now` to `t` (0 = the same day, 1 = tomorrow, -1 = yesterday). */
function dayDiff(now: Date, t: Date, zone: string): number {
  const a = zonedParts(now, zone);
  const b = zonedParts(t, zone);
  return Math.round((Date.UTC(b.y, b.mo - 1, b.d) - Date.UTC(a.y, a.mo - 1, a.d)) / 86_400_000);
}

/** FE4-02: a moment in the past ("since ..."): "HH:MM" today, else with its date - an alert opened last week is not "since 03:12". */
export function zonedSince(iso: string | null | undefined, now: Date, zone: string): string {
  const t = parse(iso);
  if (!t) return '-';
  return dayDiff(now, t, zone) === 0 ? zonedTime(iso, zone) : zonedDateTime(iso, zone);
}

/** FE4-02: a moment ahead ("snoozed until ..."): "HH:MM" today, "מחר HH:MM" tomorrow, else with its date - a three-day snooze is not
 * "until 14:10". */
export function zonedUntil(iso: string | null | undefined, now: Date, zone: string): string {
  const t = parse(iso);
  if (!t) return '-';
  const days = dayDiff(now, t, zone);
  if (days === 0) return zonedTime(iso, zone);
  if (days === 1) return tr('מחר {t}', { t: zonedTime(iso, zone) });
  return zonedDateTime(iso, zone);
}
