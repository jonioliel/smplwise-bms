/** REPORT-STICKER-2820: how the app words a sticker's report - the server sends keys (services/tickets/report_stickers.py PROBLEMS, WORDS_HE). */
import { STICKER_PROBLEMS, tr } from '../i18n/msg/stickers';
import type { InDanger, IntakeDraft } from '../api/tickets-intake';

/** A problem in the interface's language; '' for a key of a newer server. */
export function stickerProblem(key: string): string {
  const he = STICKER_PROBLEMS[key];
  return he ? tr(he) : '';
}

/** Does the report speak of danger - by its words, or by the answer of the person who sent it? */
export const inDanger = (r: { danger?: boolean; in_danger?: InDanger | null }): boolean => !!r.danger || r.in_danger === 'yes';

/** The reports as they are read: those that speak of danger first, each group in the order it came. */
export function byDanger<T extends { danger?: boolean; in_danger?: InDanger | null }>(reports: readonly T[]): T[] {
  return [...reports.filter(inDanger), ...reports.filter((r) => !inDanger(r))];
}

/** Did a report of danger join between two readings of one draft? By its row, by the number of those without words, or by a "yes". */
export function moreDanger(was: IntakeDraft, now: IntakeDraft): boolean {
  const count = (d: IntakeDraft) => (d.reports ?? []).filter(inDanger).length + (d.danger_more ?? 0);
  return count(now) > count(was) || (now.danger_answers?.yes ?? 0) > (was.danger_answers?.yes ?? 0) || (now.flags.includes('safety') && !was.flags.includes('safety'));
}

/** STICKER-DANGER-ASK-2830: the answer in words; '' when it was not asked, or the server does not say. */
export function dangerAnswer(v: InDanger | null | undefined): string {
  return v === 'yes' ? tr('דווח שיש אדם בסכנה') : v === 'no' ? tr('דווח שאין אדם בסכנה') : v === 'unanswered' ? tr('לא ענו על השאלה אם יש אדם בסכנה') : '';
}

/** The number of each answer, only when there is more than one to tell apart. */
export function dangerCounts(a: Readonly<Record<InDanger, number>> | null | undefined): string {
  return a && a.yes + a.no + a.unanswered > 1 ? tr('כן: {y} · לא: {n} · לא ענו: {u}', { y: a.yes, n: a.no, u: a.unanswered }) : '';
}

/** What a report says happened, when it is not what its draft is about; '' when it is the same, or an older server does not say. */
export function otherProblem(report: { problem?: string }, draftProblem: string): string {
  return report.problem && report.problem !== draftProblem ? stickerProblem(report.problem) || stickerProblem('other') : '';
}

/** The setting's number: empty (no button) or one a phone can dial; the server checks it again. */
export function emergencyOk(raw: string): boolean {
  const v = raw.trim();
  return v === '' || (/^[+*]?\d(?:[\d -]{0,18}\d)$/.test(v) && /^[+*]?\d{3,15}$/.test(v.replace(/[ -]/g, '')));
}
