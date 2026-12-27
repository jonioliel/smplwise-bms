/**
 * LOWS-FRONTEND-2550 (review SCR-48): the pure parts of the audit log screen (screens/system-audit.ts) - no DOM, no fetch, so a unit spec
 * tests them directly.
 */

/** The time column: day, month, year and time of the event in the INSTALLATION's time zone (`time.zone`), as every other log of the
 * product - it used to follow the browser's own zone (a phone abroad, a laptop set to UTC). An unreadable time is shown as written. */
export function auditTime(iso: string, zone: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' };
  try {
    return d.toLocaleString(locale, { ...opts, timeZone: zone });
  } catch {
    return d.toLocaleString(locale, opts); // an unknown zone name: the browser's own, as before
  }
}
