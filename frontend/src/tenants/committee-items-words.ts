/**
 * TENANTS-COMMITTEE-SCHEDULES-UI-2750: the words of the schedule-values panel (the third column of the "committee and permissions" tab).
 * Hebrew first, through the tab's own `tr()` (committee-words.ts: a commercial site says נציגות where a text says ועד; the English is
 * i18n/lang/en/i18n/msg/tenants-committee.ts). One entry per closed word of the server (services/tenants/committee_items.py: the
 * reasons a request waits or failed, why a manager declined, why an item stopped; services/committee_schedules.PREVIEW_WARNINGS);
 * tests/unit-tenants-committee-items-2750.spec.ts holds the lists equal.
 */
import { tr } from './committee-words';
import type { TenantCommitteeChange } from '../api/generated/wire-tenants-committee-items';
import type { DeclineReason, ItemTone, PreviewWarning, ValueField } from './committee-items-logic';

export const fieldText = (f: ValueField): string => (f === 'start' ? tr('שעת התחלה') : f === 'stop' ? tr('שעת סיום') : tr('משך'));

export const toneText = (t: ItemTone): string => ({
  active: () => tr('פעיל'), paused: () => tr('בהשהיה'), stopped: () => tr('נעצר'), waiting: () => tr('ממתין לאישור'), busy: () => tr('בביצוע'),
})[t]();

export const stateText = (s: TenantCommitteeChange['state']): string => ({
  queued: () => tr('בתור לביצוע'), waiting_approval: () => tr('ממתין לאישור'), applying: () => tr('מתבצע'), applied: () => tr('בוצע'),
  declined: () => tr('נדחה'), failed: () => tr('לא בוצע'), undone: () => tr('בוטל והוחזר'), expired: () => tr('פג תוקף'),
  withdrawn: () => tr('בוטל'), unknown: () => tr('לא ידוע אם בוצע'),
})[s]?.() ?? s;

/** Why a request waits for a manager (committee_items.WAIT_REASONS). */
export const WAIT_WORDS: Readonly<Record<string, () => string>> = {
  sensitive: () => tr('פריט רגיש: כל שינוי ממתין למנהל'),
  approval_mode: () => tr('הבניין מוגדר לאישור: כל שינוי ממתין למנהל'),
  step_up: () => tr('צריך אישור זהות של מנהל'),
  disabled: () => tr('התזמון כבוי: כל שינוי ממתין למנהל'),
};

/** Why a request did not happen (committee_items.FAIL_REASONS; an expired request says not_approved or needs_exposure). */
export const FAIL_WORDS: Readonly<Record<string, () => string>> = {
  seat_lost: () => tr('המבקש כבר לא חבר ועד פעיל, או שהטלפון שלו לא מאושר'),
  item_paused: () => tr('הפריט הושהה'),
  item_gone: () => tr('הפריט הוסר'),
  needs_exposure: () => tr('הפריט נעצר וצריך לחשוף אותו מחדש'),
  authority_lost: () => tr('למי שחשף את הפריט כבר אין הרשאה על התזמון'),
  changed_outside: () => tr('התזמון השתנה מחוץ למערכת'),
  value_moved: () => tr('הערך השתנה בינתיים'),
  out_of_bound: () => tr('מחוץ לגבולות שנקבעו'),
  off_step: () => tr('לא בקפיצות שנקבעו'),
  limited: () => tr('הגיע למכסת השינויים של היום'),
  refused: () => tr('רכיב התזמונים סירב לשינוי'),
  unavailable: () => tr('רכיב התזמונים לא זמין כרגע'),
  not_applied: () => tr('השינוי לא נקלט בתזמון'),
  invalid: () => tr('בקשה לא תקינה'),
  // row TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 (the executor's reason from TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750)
  left_enabled: () => tr('השינוי נעצר: התזמון נשאר פעיל'),
};

/** Why an item stopped and needs a new exposure (committee_items.BROKEN_REASONS). */
export const BROKEN_WORDS: Readonly<Record<string, () => string>> = {
  schedule_gone: () => tr('התזמון נמחק'),
  changed_outside: () => tr('התזמון השתנה מחוץ למערכת'),
  authority_lost: () => tr('למי שחשף את הפריט כבר אין הרשאה על התזמון'),
  not_understood: () => tr('המערכת כבר לא מבינה את התזמון'),
  forbidden_class: () => tr('התזמון מפעיל עכשיו מכשיר שאסור לחשוף'),
  restore: () => tr('שוחזר גיבוי: בדקו את התזמון וחשפו מחדש'),
  outcome_unclear: () => tr('לא ידוע אם השינוי האחרון בוצע'),
  left_enabled: () => tr('שינוי השאיר את התזמון הכבוי פעיל'),
};

const OTHER_WORDS: Readonly<Record<string, () => string>> = {
  not_approved: () => tr('לא אושר בתוך 24 שעות'),
  by_member: () => tr('המבקש ביטל את הבקשה'),
  item_withdrawn: () => tr('הפריט הוסר'),
};

/** The words of a request's reason, whatever list it comes from (an unknown word from a newer server reads as nothing). */
export function reasonText(ch: Pick<TenantCommitteeChange, 'state' | 'reason' | 'wait_reason'>): string {
  if (ch.state === 'waiting_approval') return ch.wait_reason ? WAIT_WORDS[ch.wait_reason]?.() ?? '' : '';
  const r = ch.reason ?? '';
  if (!r) return '';
  if (ch.state === 'declined') return declineText(r as DeclineReason);
  return (FAIL_WORDS[r] ?? OTHER_WORDS[r])?.() ?? '';
}

/** What an approval ended in: the approval itself reads the schedule, and what changed meanwhile closes the request (REVIEW-FIX-2760). */
export function approvedText(ch: Pick<TenantCommitteeChange, 'state' | 'reason' | 'wait_reason'>): string {
  if (ch.state !== 'expired' && ch.state !== 'failed') return tr('הבקשה אושרה ונשלחה לביצוע.');
  return [stateText(ch.state), reasonText(ch)].filter(Boolean).join(': ');
}

export const brokenText = (r: string | null | undefined): string => (r ? BROKEN_WORDS[r]?.() ?? '' : '');

export const declineText = (r: DeclineReason | string): string => ({
  not_now: () => tr('לא עכשיו'), out_of_policy: () => tr('לא לפי המדיניות'), safety: () => tr('בטיחות'), other: () => tr('אחר'),
} as Record<string, () => string>)[r]?.() ?? '';

/** One line of the preview: what the administrator reads before exposing (information only: the server's rules decide). */
export function warningText(w: PreviewWarning): { title: string; body: string } {
  switch (w) {
    case 'relay':
      return { title: tr('ממסר (מתג פשוט)'), body: tr('המערכת לא רואה מה מחובר לממסר. אם מחובר אליו מנעול, צופר או שער, הם יפעלו עם השינוי. תזמון של משתנה עזר לא מוצע כאן בכלל, כי גם הוא יכול להפעיל אותם בעקיפין.') };
    case 'protected':
      return { title: tr('מכשיר מוגן'), body: tr('למכשיר בתזמון יש סימון הגנה. כל שינוי ימתין לאישור מנהל.') };
    case 'door':
      return { title: tr('דלת, שער או חניה'), body: tr('כל שינוי ימתין לאישור מנהל, שיאשר אותו במפורש.') };
    case 'lowering':
      return { title: tr('שינוי עלול להוריד אבטחה'), body: tr('מי שמאשר יתבקש לאשר במפורש שהשינוי עלול לפתוח, לבטל נעילה או לנטרל.') };
    case 'disabled':
      return { title: tr('התזמון כבוי'), body: tr('כל שינוי ימתין לאישור מנהל. אם שינוי ישאיר את התזמון פעיל, הפריט ייעצר.') };
    default:
      return { title: tr('מכשיר בבניין אחר'), body: tr('מכשיר בתזמון משויך לבניין אחר. ודאו שזה התזמון הנכון לבניין הזה.') };
  }
}

/** A refusal of the server in the panel's words (the server's own Hebrew sentence is the fallback: describeError). */
export const PROBLEM_WORDS: Readonly<Record<string, () => string>> = {
  step: () => tr('הגבולות צריכים להתחלק בקפיצה שנבחרה'),
  range: () => tr('הגבול התחתון צריך להיות קטן מהעליון, בתוך היום'),
  current_outside: () => tr('הערך הנוכחי צריך להיות בתוך הגבולות ועל הקפיצה'),
  name: () => tr('כתבו שם בעברית'),
};
