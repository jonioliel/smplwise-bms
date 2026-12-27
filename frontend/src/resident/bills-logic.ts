/**
 * RESIDENT-BILLS-UI-2800: what the bills' screens decide, without the DOM (tests/unit-resident-bills-2800.spec.ts runs it in Node): which bills are
 * to pay now, how a period and a quantity read, what two months may be compared, and which months are on no bill yet. No money is computed
 * here: a total is written as the gate sent it.
 */
import type { BillPlace, BillRow, Bills, UsageKind } from './api';
import { dateText, localeOf, unitOf, type Lang, type Words } from './text';

type Period = BillRow['period'];
type Month = UsageKind['months'][number];
export type Kind = BillRow['kind'];

const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** The day on this phone, as `YYYY-MM-DD`. */
export function todayOf(now = new Date()): string {
  return isoDay(+now - now.getTimezoneOffset() * 60_000);
}

const lastOf = (month: string): string => {
  const [y, m] = month.split('-').map(Number);
  return isoDay(Date.UTC(y, m, 0));
};

/** Russian writes "2026 г."; on a phone the two letters fall alone to the next line, and the year reads the same without them. */
const bare = (words: string): string => words.replace(/\sг\.$/, '');

/** A calendar day in the page's words. */
export const dayText = (lang: Lang, day: string): string => bare(dateText(lang, `${day}T12:00:00Z`));

const dateIn = (lang: Lang, day: string, parts: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(localeOf(lang), { ...parts, timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));

/** `2026-11` as "November 2026". */
export const monthText = (lang: Lang, month: string): string => bare(dateIn(lang, `${month}-15`, { month: 'long', year: 'numeric' }));

/** A day, with the hour in it when the person came or left inside it (RESIDENT-BILLS-TURNOVER-HOUR-2810). */
export const whenText = (lang: Lang, day: string, time?: string | null): string => dayText(lang, day) + (time ? `, ${time}` : '');

/** Does the period begin, or end, inside a day? */
const split = (p: Period): boolean => !!(p.start_time || p.end_time);

/** From one day to another; the year once when it is the same one. */
export function rangeText(lang: Lang, p: Period): string {
  if (!p.start || !p.end || p.start === p.end) {
    const one = dayText(lang, p.end) || dayText(lang, p.start);
    return split(p) ? `${one}, ${p.start_time || '00:00'} - ${p.end_time || '24:00'}` : one;
  }
  const start = p.start.slice(0, 4) === p.end.slice(0, 4)
    ? dateIn(lang, p.start, { day: 'numeric', month: 'short' }) : dayText(lang, p.start);
  return `${start}${p.start_time ? `, ${p.start_time}` : ''} - ${whenText(lang, p.end, p.end_time)}`;
}

/** A bill's period: a whole month by its name, any other days by their dates. */
export function periodText(lang: Lang, p: Period): string {
  const month = `${p.start}`.slice(0, 7);
  return p.start === `${month}-01` && p.end === lastOf(month) && !split(p) ? monthText(lang, month) : rangeText(lang, p);
}

/** A number of the gate; null where none came that can be read: what is missing is said, and never drawn as zero. */
export const numOf = (v: string | number | null | undefined): number | null => (`${v ?? ''}`.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/** A decimal string in the page's digits, never with more places than `places`. */
export function numText(lang: Lang, value: string | number, places = 2): string {
  return new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: places }).format(Number(value));
}

/** The price of one unit, as exact as the bill writes it. */
export function priceText(lang: Lang, value: string): string {
  return new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'ILS', minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(Number(value));
}

/** The site of an https address, as the resident sees it before opening it; the address itself is checked where the link is made (dom.ts). */
export const siteOf = (address: string): string => (/^https:\/\/([^/?#]+)/i.exec(address)?.[1] ?? '').toLowerCase();

/** Money of the gate ("412.60") in the minor units the page's money words take; NaN where no sum came. */
export const minorOf = (total: string): number => Math.round((numOf(total) ?? NaN) * 100);

/** A sum of a bill, with its agorot also when it is whole: 10.00 beside 424.80. */
export function sumText(lang: Lang, value: string): string {
  return new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'ILS', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minorOf(value) / 100);
}

/** BILL-CORRECTION-PAID-2810: which way the difference of a corrected bill to the one that was marked as paid goes, and its sum without the sign;
 *  below 0 is to refund. null: no sum came. */
export function gapOf(difference: string | undefined): { way: 'refund' | 'add' | 'none'; sum: string } | null {
  const minor = minorOf(difference ?? '');
  return Number.isNaN(minor) ? null : { way: minor < 0 ? 'refund' : minor > 0 ? 'add' : 'none', sum: difference!.replace('-', '') };
}

/** BILL-PAID-AMOUNT-2830: what is asked for now: a bill that was paid in part asks for the rest. */
export const askedOf = (b: BillRow): string => (b.state === 'to_pay' ? b.left ?? b.total : b.total);

/** What is said beside the sum of a bill about money that came, was taken off or was taken back. */
const MONEY_WORDS = {
  part: { he: 'התקבלו {sum} ב־{date}, מתוך {total}.', en: '{sum} of {total} was received on {date}.' },
  credit: { he: 'סכום החשבון {total}. ירדו ממנו {sum} ששולמו בעודף על חשבון קודם.', en: 'The bill is {total}. {sum} that was overpaid on an earlier bill was taken off it.' },
  takenBack: { he: 'אישור התשלום בוטל.', en: 'The payment confirmation was cancelled.' },
} satisfies Record<string, Words>;

export interface MoneyNote { key: 'taken-back' | 'credit' | 'part'; text: string }
/** The rule of these lines. The office's view of what he sees says the same (customer-card/resident-view-words.ts, held to this one by its test). */
export function moneyNotes(b: BillRow, as: { say: (words: Words, vars?: Record<string, string>) => string; money: (sum: string) => string; day: (day: string) => string }): MoneyNote[] {
  const out: MoneyNote[] = [];
  if (b.payment_cancelled) out.push({ key: 'taken-back', text: as.say(MONEY_WORDS.takenBack) });
  if (b.credit) out.push({ key: 'credit', text: as.say(MONEY_WORDS.credit, { sum: as.money(b.credit), total: as.money(b.total) }) });
  if (b.state === 'to_pay' && b.received_on && askedOf(b) !== b.total) out.push({ key: 'part', text: as.say(MONEY_WORDS.part, { sum: as.money(b.received ?? ''), date: as.day(b.received_on), total: as.money(b.total) }) });
  return out;
}

/** Nothing was used, or the bill gives money back: there is nothing to pay on it. */
export const isNil = (b: BillRow): boolean => b.state === 'to_pay' && minorOf(askedOf(b)) <= 0;

/** Still to pay as the resident sees it: whoever said "I paid" waits for an answer and is not asked again. */
export const isDue = (b: BillRow): boolean => b.state === 'to_pay' && b.report?.state !== 'waiting' && !isNil(b);

/** The bills to pay, the nearest day first (a bill without a day last). */
export function dueOf(items: readonly BillRow[]): BillRow[] {
  return items.filter(isDue).sort((a, b) => (a.due_on ?? '9').localeCompare(b.due_on ?? '9') || `${a.period.end}`.localeCompare(`${b.period.end}`));
}

/** The rows of the small card: what is to pay and what was corrected after a payment; when there is none of these, the newest bill of each kind. */
export function cardRows(d: Bills, max = 3): BillRow[] {
  const now = [...dueOf(d.items), ...d.items.filter((b) => b.state === 'corrected_after_payment')];
  return now.length ? now.slice(0, max) : d.items.filter((b) => b.id === d.latest[b.kind]);
}

/** The units named on the answers, in the order they first appear. A unit is its id: two of one person's units may carry the same name. */
export function placesOf(rows: readonly { places: BillPlace[] }[]): BillPlace[] {
  return [...new Map(rows.flatMap((r) => r.places.map((p) => [p.id, p] as const))).values()];
}
/** A unit in the page's language, as the gate wrote it: its kind's word and its number. */
export const placeName = (lang: Lang, p: BillPlace): string => unitOf(lang, p.name, '');
/** The units one bill counts together, by their names; from four on the first two and how many more (`more` holds the page's words). */
export function placeNames(lang: Lang, places: readonly BillPlace[], more: (names: string, n: number) => string): string {
  const names = places.map((p) => placeName(lang, p));
  return names.length > 3 ? more(names.slice(0, 2).join(', '), names.length - 2) : new Intl.ListFormat(localeOf(lang)).format(names);
}

const whole = (m: Month): boolean => m.complete && m.quantity !== null && m.period.start === `${m.month}-01` && m.period.end === lastOf(m.month) && !split(m.period);

/** How much more (above zero) or less than the month before; null unless both are whole months that were measured on every day. */
export function changeOf(months: readonly Month[], i: number): number | null {
  const now = months[i];
  const before = months[i - 1];
  if (!now || !before || !whole(now) || !whole(before)) return null;
  // both begin on the first of their month: the day after the last one of the month before
  return isoDay(Date.parse(before.period.end!) + 86_400_000) === now.period.start ? Number(now.quantity) - Number(before.quantity) : null;
}

/** Is the month still running (its days are counted until today)? */
export const isRunning = (m: Month, today: string): boolean => m.month === today.slice(0, 7) && m.period.end < lastOf(m.month);

/**
 * The month is on no bill yet: the gate says so (`unbilled`), it still runs, or it begins after the last bill of its kind. A stay that is
 * over says nothing by itself: a bill that crosses the day he left is not his to see, so only the gate's own word counts there.
 */
export function waitsForBill(d: Bills, kind: Kind, places: readonly BillPlace[], m: Month, today: string): boolean {
  const same = (r: { kind: Kind; places: BillPlace[] }) => r.kind === kind && r.places.some((p) => places.some((q) => q.id === p.id));
  if (d.unbilled.some((u) => same(u) && u.period.start <= m.period.end && u.period.end >= m.period.start)) return true;
  if (d.until) return false;
  const last = d.items.filter(same).reduce((end, b) => (b.period.end > end ? b.period.end : end), '');
  return isRunning(m, today) || (last !== '' && m.period.start > last);
}

/** The chart's steps: 0 is nothing used, and anything used is at least one step tall. */
export const STEPS = 50;
export function stepOf(quantity: string | null, max: number): number {
  const q = Number(quantity ?? 0);
  return q > 0 && max > 0 ? Math.max(1, Math.round((q / max) * STEPS)) : 0;
}

export type FileLang = 'he' | 'en';
/** The file that is offered first: the one of the page's language, and where there is none the one of the language the page itself falls back to. */
export const fileLang = (lang: Lang): FileLang => (lang === 'en' || lang === 'ru' ? 'en' : 'he');
/** The file's name: the bill's own number, in the characters every phone keeps. */
export const fileName = (number: string, lang: FileLang = 'he'): string => `bill-${number.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}${lang === 'en' ? '-en' : ''}.pdf`;
