/** METER-SETTINGS-2790: how long a meter may be quiet until it counts as not reporting - the times a single meter may have, and their words. */
import { tr } from '../i18n/msg/electricity';

/** Minutes. A meter that reports once a day gets two hours over the day, one that reports once a week a day over the week. */
const TIMES = [30, 60, 120, 360, 720, 1560, 11_520] as const;

export const silentText = (minutes: number): string =>
  minutes >= 2880 && minutes % 1440 === 0 ? tr('{n} ימים', { n: minutes / 1440 }) : minutes > 60 && minutes % 60 === 0 ? tr('{n} שעות', { n: minutes / 60 }) : tr('{n} דקות', { n: minutes });

/** The list a person chooses from; a time that was set another way (the interface of the server) stays in it. */
export function silentTimes(own: number | null | undefined): { minutes: number; text: string }[] {
  const all = [...new Set<number>([...TIMES, ...(own ? [own] : [])])].sort((a, b) => a - b);
  return all.map((minutes) => ({ minutes, text: minutes === 1560 ? tr('{t}, למונה שמדווח פעם ביום', { t: silentText(minutes) }) : minutes === 11_520 ? tr('{t}, למונה שמדווח פעם בשבוע', { t: silentText(minutes) }) : silentText(minutes) }));
}
