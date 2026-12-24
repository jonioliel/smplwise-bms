/** REPORT-STICKER-2820: how the app words a sticker's report - the server sends keys (services/tickets/report_stickers.py PROBLEMS, WORDS_HE). */
import { STICKER_PROBLEMS, tr } from '../i18n/msg/stickers';

/** A problem in the interface's language; '' for a key of a newer server. */
export function stickerProblem(key: string): string {
  const he = STICKER_PROBLEMS[key];
  return he ? tr(he) : '';
}

/** The reports as they are read: those that speak of danger first, each group in the order it came. */
export function byDanger<T extends { danger?: boolean }>(reports: readonly T[]): T[] {
  return [...reports.filter((r) => r.danger), ...reports.filter((r) => !r.danger)];
}

/** The setting's number: empty (no button) or one a phone can dial; the server checks it again. */
export function emergencyOk(raw: string): boolean {
  const v = raw.trim();
  return v === '' || (/^[+*]?\d(?:[\d -]{0,18}\d)$/.test(v) && /^[+*]?\d{3,15}$/.test(v.replace(/[ -]/g, '')));
}
