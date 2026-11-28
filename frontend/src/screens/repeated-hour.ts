/**
 * PLAYBACK-DST-2580: the hour the autumn clock change repeats, for the screens whose time model is a minute of the local day (the
 * playback screen, the history map). Pure (no DOM, no texts): the screens render the choice with their own words.
 * Every offset comes from the IANA zone through Intl - no fixed offset anywhere.
 */
import { foldInZone, instantInZone, repeatedInstants } from '../api/recordings';

export type Fold = 0 | 1;

export interface RepeatedHourOption {
  fold: Fold;
  /** The instant this occurrence names. */
  at: Date;
  /** The zone's own name of the offset in force then, e.g. "GMT+3" (Intl `shortOffset`), shown so the two can be told apart. */
  offset: string;
}

export interface RepeatedHourChoice {
  /** The occurrence the screen is on. */
  fold: Fold;
  options: [RepeatedHourOption, RepeatedHourOption];
}

const offsetNames = new Map<string, Intl.DateTimeFormat>();
function offsetName(at: Date, timeZone: string): string {
  let f = offsetNames.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' });
    offsetNames.set(timeZone, f);
  }
  return f.formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? '';
}

/** The two occurrences when the local date + minute is inside the repeated hour (with the one `fold` names marked), else null. */
export function repeatedHourChoice(date: string, minute: number, timeZone: string, fold: Fold): RepeatedHourChoice | null {
  if (!date) return null;
  const r = repeatedInstants(date, minute, timeZone);
  if (!r) return null;
  return { fold, options: [{ fold: 0, at: r[0], offset: offsetName(r[0], timeZone) }, { fold: 1, at: r[1], offset: offsetName(r[1], timeZone) }] };
}

/** The occurrence a screen keeps after its minute moved: the one asked when the new minute is still repeated, else the first. */
export function keptFold(date: string, minute: number, timeZone: string, fold: Fold): Fold {
  return fold === 1 && repeatedInstants(date, minute, timeZone) ? 1 : 0;
}

/** The instant of the screen's date + minute + occurrence (an ordinary time: the one instant there is). */
export function instantOf(date: string, minute: number, timeZone: string, fold: Fold): Date {
  return instantInZone(date, minute, timeZone, fold);
}

/** The occurrence of an instant (the screen's `fold` after it moved to an instant: a playing clock, a deep link, a lane click). */
export const foldOf = (at: Date, timeZone: string): Fold => foldInZone(at, timeZone);
