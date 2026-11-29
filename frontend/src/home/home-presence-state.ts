// FIX-MH5-2573 (fifth deep review MH5-10): "who is home" with three states. The server says `home: true` (a phone places the person),
// `false` (a recorded exit and no placing report since) or `null` (no fresh report and no exit: the phone is off, out of battery, or its
// sharing is paused). Unknown is never drawn as "not home", and "nobody is home" is said only when every listed person has a recorded exit.
// An older server sends no null (every unplaced person `false`); the rules below read that answer as before.
import type { PresenceHome } from './home-p2-api';

export type PresenceKind = true | false | null;

/** The person's state; a missing value (an older server) is "away", as it was drawn before. */
export const presenceOf = (p: { home: boolean | null | undefined }): PresenceKind => (p.home === true ? true : p.home === null ? null : false);

/** The header numbers, from the list itself (the caller hidden from the others is not counted). */
export function presenceCounts(d: PresenceHome): { home: number; away: number; unknown: number } {
  const out = { home: 0, away: 0, unknown: 0 };
  for (const p of d.people) {
    if (p.me && d.me_hidden) continue;
    const k = presenceOf(p);
    if (k === true) out.home++;
    else if (k === null) out.unknown++;
    else out.away++;
  }
  return out;
}

/** What the tile line says: nothing known yet, N at home, nobody is home (every person has a recorded exit), or not known. */
export function presenceLine(d: PresenceHome | null): 'nodata' | 'home' | 'nobody' | 'unknown' {
  if (!d || !d.enabled || !d.people.length) return 'nodata';
  const c = presenceCounts(d);
  if (c.home > 0) return 'home';
  return c.unknown > 0 ? 'unknown' : 'nobody';
}
