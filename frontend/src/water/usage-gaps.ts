/**
 * FE5-06 (FE5-2580): the usage chart folds the hourly series into days. An hour the server sends as `litres: null` has NO reading (the gateway
 * was off, the meter silent): it is not a zero. It adds nothing to its day, a day with no reading at all is drawn as a gap (never a zero
 * bar), and a day with some missing hours says so in its title. Pure functions - no DOM, no request.
 */
import { wt } from './i18n';

/** One local day of the series: the measured litres in m3, the night part, and how many hours had / had no reading. */
export interface DayTotals {
  value: number;
  night: number;
  have: number;
  miss: number;
}

export const emptyDay = (): DayTotals => ({ value: 0, night: 0, have: 0, miss: 0 });

/** Add one hour; a null hour only counts as missing. */
export function addHour(e: DayTotals, litres: number | null, inNight: boolean): void {
  if (litres === null) {
    e.miss += 1;
    return;
  }
  e.have += 1;
  e.value += litres / 1000;
  if (inNight) e.night += litres / 1000;
}

/** A day with hours but not a single reading. */
export const isGapDay = (e: DayTotals): boolean => e.have === 0 && e.miss > 0;

/** The words " · N hours with no reading" for a partly measured day, else ''. */
export function partialNote(e: DayTotals): string {
  return e.have > 0 && e.miss > 0 ? ` · ${wt('partialHours', { n: e.miss })}` : '';
}
