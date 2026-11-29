// FIX-MH5-2573 (fifth deep review MH5-11): the new family event's default hour. The next half hour from now (30-60 minutes ahead, as before),
// one hour long; when that hour no longer fits in today (from about 22:30 on) the sheet opens on tomorrow at 18:00 - never on an hour that
// has already passed (the old rule capped the start at 22:00, so at 22:50 it opened on 22:00 today).
export const NEW_EVENT_LENGTH = 60;
export const TOMORROW_START = 18 * 60;

/** `nowMinutes`: minutes since local midnight. Answers the day offset (0 today, 1 tomorrow) and the start in minutes. */
export function newEventDefault(nowMinutes: number): { plusDays: 0 | 1; from: number } {
  const next = Math.ceil((nowMinutes + 30) / 30) * 30;
  return next + NEW_EVENT_LENGTH <= 24 * 60 ? { plusDays: 0, from: next } : { plusDays: 1, from: TOMORROW_START };
}

