// FIX-MH4-2572 (fourth deep review of 2.57, MH4-05): the home interface's one time zone - the installation's IANA zone the server sends
// with GET /home/overview (`time_zone`), as the full interface's widgets read it. Asia/Jerusalem only until the first answer or when an
// older server sends none. The clock, the wall panel's night mode, the guest window, the diary's "today" and the dates all read it here
// instead of a fixed 'Asia/Jerusalem'. No DOM: the pure rules (wall-rest-logic, the guest window) take it in Node too.

const DEFAULT_ZONE = 'Asia/Jerusalem';
let zone = DEFAULT_ZONE;
const formats = new Map<string, Intl.DateTimeFormat>();

function validZone(z: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

export const homeZone = (): string => zone;

/** Takes the zone of a server answer; true when it changed (the screen redraws its times). A missing / unknown name keeps the current one. */
export function setHomeZone(z: string | null | undefined): boolean {
  if (!z || z === zone || !validZone(z)) return false;
  zone = z;
  formats.clear();
  return true;
}

/** A formatter in the home zone (cached per locale + options; rebuilt after the zone changes). */
export function zoneFormat(locale: string, opts: Omit<Intl.DateTimeFormatOptions, 'timeZone'>): Intl.DateTimeFormat {
  const key = locale + '|' + JSON.stringify(opts);
  let f = formats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { ...opts, timeZone: zone });
    formats.set(key, f);
  }
  return f;
}

/** The calendar date (YYYY-MM-DD) of an instant in a zone. */
export function ymdIn(at: number | Date, z: string = zone): string {
  return new Date(at).toLocaleDateString('en-CA', { timeZone: z });
}

/** The hour (0-23) of an instant in a zone. */
export function hourIn(at: number | Date, z: string = zone): number {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: z, hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(at));
  return Number(p.find((x) => x.type === 'hour')?.value ?? 0) % 24;
}

/** A calendar date moved by whole days (never "24 hours": the 23- and 25-hour days of the clock changes stay one day each). */
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Whole calendar days from `a` to `b` (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);
}

/** The instant of a wall-clock time on a calendar date in a zone (DST safe: the offset is read back at that instant). */
export function wallInstant(ymd: string, hour: number, minute = 0, z: string = zone): number {
  const day = hour >= 24 ? addDays(ymd, Math.floor(hour / 24)) : ymd;
  const hh = hour % 24;
  const guess = Date.parse(`${day}T${String(hh).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`);
  const off = (t: number) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
    const g = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0);
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - t;
  };
  let t = guess - off(guess);
  t = guess - off(t);
  return t;
}
