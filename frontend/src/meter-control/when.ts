/** METER-CONTROL-2780: the hour and the date of a reading in words, with no DOM: the charts, the lists and the sentences say them alike. */
import { now } from './time';

const p2 = (n: number) => String(n).padStart(2, '0');
export const clock = (t: number): string => `${p2(new Date(t).getHours())}:${p2(new Date(t).getMinutes())}`;
export const dayMonth = (t: number): string => `${new Date(t).getDate()}.${new Date(t).getMonth() + 1}`;
/** The hour of today, or the date (with the hour, unless it is midnight) of another day. */
export function sinceText(t: number): string {
  const today = new Date(now()).toDateString() === new Date(t).toDateString();
  return today ? clock(t) : clock(t) === '00:00' ? dayMonth(t) : `${dayMonth(t)} ${clock(t)}`;
}
