// FIX-MH4-2572 (fourth deep review of 2.57, MH4-05): the home guest invitation's window, out of home-intercom.ts so it runs in Node.
import { isoZ } from '../api/day-format';
import { addDays, homeZone, hourIn, wallInstant, ymdIn } from './home-zone';

/** The sheet's choice: today or tomorrow, whole hours (an end at or before the start ends the next day). */
interface GuestHours { day: 'today' | 'tom'; from: number; to: number }

/** FIX-MH4-2572 (MH4-05): the guest's window as instants - the chosen hours on the chosen calendar day ("tomorrow" is the next date, not
 * now + 24 h) in the installation's zone. A window whose end has already passed is refused (null), never turned into another one: the
 * door code is valid only for hours someone chose. A window that has begun starts now. */
export function guestWindow(d: GuestHours, now: number, zone: string = homeZone()): { from: string; until: string } | null {
  const ymd = d.day === 'tom' ? addDays(ymdIn(now, zone), 1) : ymdIn(now, zone);
  const from = wallInstant(ymd, d.from, 0, zone);
  const until = wallInstant(ymd, d.to <= d.from ? d.to + 24 : d.to, 0, zone);
  if (until <= now) return null;
  return { from: isoZ(new Date(from < now ? now : from)), until: isoZ(new Date(until)) };
}

/** The sheet's first hours: the next whole hour of the installation's clock (not the browser's) and three hours after it. FIX-MH5-2573
 * (MH5-09): the end wraps past midnight ("an end at or before the start ends the next day") - from 22:00 on the default used to be
 * "23:00 - 23:00", a 24-hour door code; now it is 23:00 - 02:00. The end is never the start. */
export function guestDefaultHours(now: number, zone: string = homeZone()): { from: number; to: number } {
  const from = Math.min(23, hourIn(now, zone) + 1);
  return { from, to: (from + 3) % 24 };
}

/** FIX-MH5-2573 (MH5-09): the window's length in whole hours (1..24); 24 = the start and the end are the same hour. */
export function guestHours(d: { from: number; to: number }): number {
  return d.to > d.from ? d.to - d.from : d.to + 24 - d.from;
}
