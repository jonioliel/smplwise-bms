/** SHIFT-SCREENS-2820: the words and the days the shift area's screens share. A day is the server's local date; a time is the server's `HH:MM`. */
import { ApiError, describeError } from '../api/client';
import type { AlertKind, Candidate, Person, PlanWarning, Reach, Slot, SlotPerson, SlotRef, Swap, TeamNow } from '../api/shift-area';
import type { IconName } from '../components/sw-icon';
import { tr } from '../i18n/msg/shift-area';

export const DAYS = [tr('ראשון'), tr('שני'), tr('שלישי'), tr('רביעי'), tr('חמישי'), tr('שישי'), tr('שבת')];
export const SHORT_DAYS = [tr('א׳'), tr('ב׳'), tr('ג׳'), tr('ד׳'), tr('ה׳'), tr('ו׳'), tr('ש׳')];
const two = (n: number): string => String(n).padStart(2, '0');
export const dayOf = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const addDays = (day: string, n: number): string => { const d = new Date(`${day}T12:00`); d.setDate(d.getDate() + n); return dayOf(d); };
export const weekday = (day: string): number => new Date(`${day}T12:00`).getDay();
/** 2026-12-29 -> 29.12 */
export const dm = (day: string): string => `${Number(day.slice(8))}.${Number(day.slice(5, 7))}`;
/** The day it is now in the installation's zone. */
export const todayIn = (zone: string, now = Date.now()): string => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
export const clockIn = (zone: string, iso: string | number): string => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
/** The events of a shift stand in one order everywhere: the open ones first, and among them (as among the handled) the newest above. */
export const inOrder = <T extends { at: string; state?: string }>(events: readonly T[]): T[] =>
  [...events].sort((a, b) => Number(b.state === 'open') - Number(a.state === 'open') || Date.parse(b.at) - Date.parse(a.at));
/** The instant at which the clocks of the zone show this day and time. */
export function instantOf(zone: string, day: string, time: string): Date {
  const want = Date.parse(`${day}T${time}:00Z`);
  let at = want;
  for (let i = 0; i < 2; i += 1) at += want - Date.parse(`${todayIn(zone, at)}T${clockIn(zone, at)}:00Z`);
  const before = at - 3_600_000; // the night the clocks go back shows an hour twice: the first one, as the server has it
  return new Date(todayIn(zone, before) === day && clockIn(zone, before) === time ? before : at);
}
export const slotText = (s: { day: string; part_name: string }): string => tr('{day} {date}, {shift}', { day: SHORT_DAYS[weekday(s.day)] ?? '', date: dm(s.day), shift: s.part_name });
export const sameSlot = (a: SlotRef, b: SlotRef): boolean => a.team_id === b.team_id && a.day === b.day && a.part === b.part;
/** Why a person of the plan is not here, or nothing. */
export const offText = (p: Pick<Person, 'active' | 'unlinked'>): string => (p.active ? '' : p.unlinked ? tr('אין חשבון במערכת הזו') : tr('המשתמש לא פעיל'));
/** Who is on the shift of a team now, once each, with the slot: overlapping hours run together. */
export const runningOf = (t: TeamNow): { person: SlotPerson; slot: Slot }[] =>
  (t.slot ? [t.slot, ...t.also] : t.also).flatMap((slot) => slot.people.filter((p) => p.active).map((person) => ({ person, slot }))).filter((x, i, all) => all.findIndex((y) => y.person.user_id === x.person.user_id) === i);
export const hoursText = (h: number): string => String(Math.round(h * 10) / 10);

/** A first name is enough in a narrow slot; two people with the same one also get the first letter of the family name. */
export function shortNames(names: readonly string[]): (name: string) => string {
  const first = (n: string) => n.split(' ')[0] ?? n;
  return (name) => (names.some((n) => n !== name && first(n) === first(name)) ? `${first(name)} ${(name.split(' ')[1] ?? '').slice(0, 1)}.` : first(name));
}

export const KINDS: readonly { id: AlertKind; name: string; icon: IconName }[] = [
  { id: 'break_in', name: tr('פריצה'), icon: 'shield' }, { id: 'doors', name: tr('דלתות'), icon: 'door' }, { id: 'cameras', name: tr('מצלמות'), icon: 'camera' }, { id: 'smoke_gas', name: tr('עשן וגז'), icon: 'flame' },
  { id: 'leaks', name: tr('דליפות'), icon: 'drop' }, { id: 'elevators', name: tr('מעליות'), icon: 'elevator' }, { id: 'generator', name: tr('גנרטור'), icon: 'bolt' }, { id: 'temperature', name: tr('טמפרטורה'), icon: 'thermometer' },
  { id: 'recorders', name: tr('מקליטים'), icon: 'storage' }, { id: 'devices', name: tr('התקנים'), icon: 'cpu' },
];
export const kindNames = (kinds: readonly AlertKind[]): string => KINDS.filter((k) => kinds.includes(k.id)).map((k) => k.name).join(', ');

/** How an alert reaches the person now; `bad` = it does not. */
export function reachText(r: Reach): { text: string; tone: 'ok' | 'warn' | 'bad' } {
  if (r === 'app_whatsapp') return { text: tr('אפליקציה ווואטסאפ'), tone: 'ok' };
  if (r === 'whatsapp') return { text: tr('וואטסאפ בלבד'), tone: 'ok' };
  return r === 'app' ? { text: tr('אפליקציה בלבד'), tone: 'warn' } : { text: tr('בלי התראות'), tone: 'bad' };
}
/** Whether a person can take a slot, in words. Little rest is a warning, never a block. */
export function candidateText(c: Candidate): { text: string; short: boolean } {
  if (c.state === 'absent') return { text: tr('נעדר ביום הזה'), short: false };
  if (c.state === 'busy') return { text: c.reach === null ? tr('תפוס') : tr('במשמרת אחרת בשעות האלה'), short: false }; // a worker is not told why
  if (c.state === 'no_rest') return { text: c.rest_hours ? tr('רק {h} שעות מנוחה', { h: hoursText(c.rest_hours) }) : tr('אין שעות מנוחה'), short: true };
  if (c.backup) return { text: tr('הגיבוי, פנוי'), short: false };
  return { text: c.rest_hours === null ? tr('פנוי') : tr('פנוי, {h} שעות מנוחה', { h: hoursText(c.rest_hours) }), short: false };
}
export const swapText: Readonly<Record<Swap['state'], string>> = { waiting: tr('מחכה לתשובה'), agreed: tr('הוסכם'), declined: tr('נדחתה'), cancelled: tr('בוטל'), expired: tr('לא נענה בזמן') };

/** The warnings that came back with a save, in one line. */
export function warningsText(list: readonly PlanWarning[] | undefined): string {
  const n = (code: PlanWarning['code']) => (list ?? []).filter((w) => w.code === code).length;
  const parts = [n('rest') ? (n('rest') === 1 ? tr('שיבוץ אחד עם מעט מנוחה') : tr('{n} שיבוצים עם מעט מנוחה', { n: n('rest') })) : '', n('overlap') ? (n('overlap') === 1 ? tr('אדם אחד בשתי משמרות יחד') : tr('{n} אנשים בשתי משמרות יחד', { n: n('overlap') })) : '', n('not_reached') ? (n('not_reached') === 1 ? tr('אדם אחד בלי התראות') : tr('{n} אנשים בלי התראות', { n: n('not_reached') })) : ''];
  return parts.filter(Boolean).join(', ');
}

const CONFLICT = ['shift_slot_changed', 'shift_team_changed', 'shift_event_changed', 'shift_alert_changed', 'settings_conflict'];
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** A form after somebody else saved: what was changed in it stays, and everything else is what they saved. */
export function rebase<T extends object>(mine: T, base: T, next: T): T {
  const changed = (Object.keys(mine) as (keyof T)[]).filter((k) => !same(mine[k], base[k]));
  return { ...next, ...Object.fromEntries(changed.map((k) => [k, mine[k]])) };
}
/** The parts that both changed, each its own way: said by name, because the next save puts this form's value in place of theirs. */
export function clash<T extends object>(mine: T, base: T, next: T, names: Partial<Record<keyof T, string>>): string {
  const both = (Object.keys(names) as (keyof T)[]).filter((k) => !same(mine[k], base[k]) && !same(next[k], base[k]) && !same(mine[k], next[k]));
  return both.length ? tr('גם זה השתנה בינתיים: {n}. שמירה נוספת תחליף אותו במה שכתוב כאן.', { n: both.map((k) => names[k] ?? '').join(', ') }) : '';
}
/** What was saved, and how many people were told; nothing is said of people when nobody was. */
export const toldText = (text: string, told = 0): string => (told ? `${text} ${told === 1 ? tr('עובד אחד קיבל הודעה.') : tr('{n} עובדים קיבלו הודעה.', { n: told })}` : text);
/** Somebody else saved meanwhile: read again, keep what the person typed. */
export const isConflict = (e: unknown): boolean => e instanceof ApiError && CONFLICT.includes(e.body.code);
export function failText(e: unknown): string {
  if (isConflict(e)) return tr('מישהו שינה את זה בינתיים. הנתונים נטענו מחדש, אפשר לשמור שוב.');
  if (e instanceof ApiError) {
    const own: Readonly<Record<string, string>> = { shift_slot_past: tr('המשמרת כבר נגמרה.'), shift_phone_exists: tr('כבר רשום לאדם הזה מספר אחר. רק מנהל המערכת משנה אותו.'), shift_event_closed: tr('האירוע כבר טופל. כדי לשנות אותו, פותחים אותו מחדש.'), shift_whatsapp_off: tr('וואטסאפ עוד לא הופעל במערכת.'), shift_swap_closed: tr('הבקשה כבר לא פתוחה.'), shift_name_taken: tr('יש כבר צוות בשם הזה.'), no_address: tr('לא רשום לו מספר טלפון.') };
    const text = own[e.body.code];
    if (text) return text;
  }
  return describeError(e) || tr('הפעולה לא הצליחה. אפשר לנסות שוב.');
}
