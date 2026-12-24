/**
 * CUSTOMER-CARD-RESIDENT-VIEW-2810: what one of the customer's people sees in the residents' app, in words, by the server's answer alone. Plain
 * logic, no DOM. The line on his row says the one thing that decides; the whole list of reasons is in the panel that the line opens.
 */
import type { BillsHidden } from '../api/generated/wire-resident-bills';
import type { ResidentBillRow, ResidentPeriod } from '../api/generated/wire-tenants-resident';
import { tr } from '../i18n/msg/customer-card';
import type { CustomerResidentView, ResidentViewOne, ResidentViewPerson } from './resident-view';
import { day, money, monthText, spanText } from './words';

export type Why = ResidentViewPerson['why'][number];
/** `ok`: he sees bills and nothing is missing; `warn`: bills that are his wait for somebody in the office; `calm`: nothing for him to see, by the rules. */
export type Tone = 'ok' | 'warn' | 'calm';

type Kinds = CustomerResidentView['kinds'];
const bills = (n: number, only?: Kinds[number]): string => {
  if (only === 'electricity') return n === 1 ? tr('חשבון חשמל אחד') : tr('{n} חשבונות חשמל', { n });
  if (only === 'water') return n === 1 ? tr('חשבון מים אחד') : tr('{n} חשבונות מים', { n });
  return n === 1 ? tr('חשבון אחד') : tr('{n} חשבונות', { n });
};

/** A name inside a title of one line: its beginning, also where the title is in a language of the other direction and its own cut would leave the end. */
export const shortName = (name: string, most = 22): string => {
  const letters = [...name];
  return letters.length > most ? `${letters.slice(0, most - 1).join('').trimEnd()}…` : name;
};

/** The one thing that decides, when more than one is in the way. `until`: the last day that the mark itself opens, when a turnover set one. */
export function seesLine(p: ResidentViewPerson, until = '', kinds: Kinds = [], without: Kinds = []): { text: string; tone: Tone } {
  const has = (w: Why) => p.why.includes(w);
  const n = p.bills.count;
  // whoever keeps one kind of bills is told that kind, and the line says which: the app may show more
  const only = without.length ? kinds[0] : undefined;
  const waiting = p.waiting.count;
  if (has('left')) return { text: tr('עזב, ולא רואה חשבונות'), tone: 'calm' };
  if (p.starts_on) return { text: tr('נכנס ב־{d}, ועוד לא רואה חשבונות', { d: day(p.starts_on) }), tone: 'calm' };
  if (has('not_marked')) return { text: tr('לא מסומן כמקבל חשבונות'), tone: 'calm' };
  if (has('no_unit')) return { text: tr('לא רואה: לא ידוע של איזו יחידה החשבון'), tone: 'warn' };
  if (has('no_days')) return { text: tr('לא רואה: לא רשום ממתי הכניסה'), tone: 'warn' };
  if (has('new_number') && !n) return { text: waiting === 1 ? tr('לא רואה: חשבון אחד מחכה לאישור') : tr('לא רואה: {n} חשבונות מחכים לאישור', { n: waiting }), tone: 'warn' };
  if (has('no_number')) return { text: tr('לא רואה: אין מספר טלפון'), tone: 'warn' };
  if (has('no_app')) return { text: n ? (n === 1 ? tr('עוד לא התחבר, חשבון אחד מחכה לו') : tr('עוד לא התחבר, {n} חשבונות מחכים לו', { n })) : tr('עוד לא התחבר לאפליקציה'), tone: 'calm' };
  if (has('new_number')) return { text: waiting === 1 ? tr('רואה {seen}, ואחד מחכה לאישור', { seen: bills(n, only) }) : tr('רואה {seen}, ו־{n} מחכים לאישור', { seen: bills(n, only), n: waiting }), tone: 'warn' };
  if (has('other_days')) return { text: tr('אין עדיין חשבון מהתקופה שלו'), tone: 'calm' };
  if (!n) return { text: tr('אין עדיין חשבונות'), tone: 'calm' };
  const last = p.until ?? until;
  return { text: last ? tr('רואה {seen}, עד {d}', { seen: bills(n, only), d: day(last) }) : tr('רואה {seen}', { seen: bills(n, only) }), tone: 'ok' };
}

/** The bills that the app may show and this reader is not told of. */
export const withoutText = ({ without }: Pick<ResidentViewOne, 'without'>): string =>
  without.includes('water') ? tr('חשבונות המים אינם פתוחים לך, ולכן אינם כאן.') : without.includes('electricity') ? tr('חשבונות החשמל אינם פתוחים לך, ולכן אינם כאן.') : '';

/** One reason in a sentence: what stands in the way, and what changes once it is put right. The new number has a row of its own. */
export function whyText(w: Exclude<Why, 'new_number'>, p: ResidentViewPerson): string {
  const then = p.with_mark;
  switch (w) {
    case 'left': return tr('הדייר עזב, והחשבונות כבר לא מוצגים לו.');
    case 'not_yet': return tr('היום הראשון של הדייר כאן הוא {d}. עד אז לא מוצג לו דבר.', { d: day(p.starts_on ?? '') });
    case 'not_marked':
      if (!then?.count) return tr('הדייר לא מסומן כמקבל חשבונות. גם אחרי הסימון אין כרגע חשבון להציג לו.');
      return then.count === 1 ? tr('הדייר לא מסומן כמקבל חשבונות. אחרי הסימון יראה חשבון אחד, מ־{from} עד {to}.', { from: day(then.first ?? ''), to: day(then.last ?? '') })
        : tr('הדייר לא מסומן כמקבל חשבונות. אחרי הסימון יראה {n} חשבונות, מ־{from} עד {to}.', { n: then.count, from: day(then.first ?? ''), to: day(then.last ?? '') });
    case 'no_number': return tr('אין מספר טלפון בכרטיס הדייר, ובלי מספר אי אפשר להיכנס לאפליקציה.');
    case 'no_app': return p.bills.count ? tr('הדייר עוד לא התחבר לאפליקציה. מה שמופיע כאן יחכה לו שם.') : tr('הדייר עוד לא התחבר לאפליקציה.');
    case 'no_bills': return tr('עוד לא הופק חשבון ללקוח הזה.');
    case 'no_days': return tr('לא רשום ממתי היחידה אצל הדייר, או שהכרטיס שלו ביחידה שאינה של הלקוח.');
    case 'no_unit': return tr('יש חשבון מהימים של הדייר, אבל לא ידוע של איזו יחידה הוא. רישום היחידה של המונה יפתח אותו.');
    default: return tr('אין עדיין חשבון מהימים של הדייר. מוצגים רק חשבונות שכל התקופה שלהם בימים שלו.');
  }
}

/** The waiting bills for a reader who may not give the word himself (he does not manage the residents). */
export function waitingText(p: ResidentViewPerson): string {
  const n = p.waiting.count;
  if (p.opens_on) return n === 1 ? tr('חשבון אחד ייפתח ב־{d}', { d: day(p.opens_on) }) : tr('{n} חשבונות ייפתחו ב־{d}', { n, d: day(p.opens_on) });
  return n === 1 ? tr('מספר הטלפון שלו הוחלף, וחשבון אחד מחכה עד שמנהל הדיירים יאשר שזה אותו דייר.') : tr('מספר הטלפון שלו הוחלף, ו־{n} חשבונות מחכים עד שמנהל הדיירים יאשר שזה אותו דייר.', { n });
}

/** In one line over the panel: from when he sees, and until when. */
export const sinceText = (p: ResidentViewPerson): string => {
  if (!p.since) return tr('כרגע לא מוצג לו דבר');
  if (!p.app) return p.until ? tr('יראה חשבונות של הימים {from} עד {to}', { from: day(p.since), to: day(p.until) }) : tr('יראה חשבונות מ־{d}', { d: day(p.since) });
  return p.until ? tr('רואה חשבונות של הימים {from} עד {to}', { from: day(p.since), to: day(p.until) }) : tr('רואה חשבונות מ־{d}', { d: day(p.since) });
};

/** How many of the people see a bill now: the line of a phone's list of parts. */
export const seeing = (v: CustomerResidentView): string => {
  const n = v.people.filter((p) => p.app && p.bills.count).length;
  return !n ? tr('אף אחד עוד לא רואה חשבונות') : n === 1 ? tr('אחד מהם רואה חשבונות') : tr('{n} מהם רואים חשבונות', { n });
};

/** The days of a bill, as the app says them: a whole month by its name, any other days by their dates, and the hour of a turnover with them. */
export function periodText(p: ResidentPeriod): string {
  const month = p.start.slice(0, 7);
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
  if (p.start === `${month}-01` && p.end === last && !p.start_time && !p.end_time) return monthText(p.end);
  return p.start === p.end && !p.start_time && !p.end_time ? day(p.end) : spanText({ from: p.start, until: p.end, fromTime: p.start_time ?? undefined, untilTime: p.end_time ?? undefined });
}

/** BILL-CORRECTION-PAID-2810: what a bill that was corrected after its payment leaves between him and the management, as the app tells him. */
export function differenceText(b: Pick<ResidentBillRow, 'corrected'>): string {
  const n = b.corrected ? Number(b.corrected.difference) : NaN;
  if (Number.isNaN(n)) return '';
  return n < 0 ? tr('להחזר {sum}', { sum: money(-n) }) : n > 0 ? tr('להשלמה {sum}', { sum: money(n) }) : tr('אין הפרש');
}

/** What the app says of the bill itself. */
export function billState(b: ResidentBillRow, today: string): { text: string; tone: '' | 'ok' | 'warn' | 'bad' } {
  if (b.state === 'paid') return { text: tr('שולם'), tone: 'ok' };
  if (b.state === 'corrected_after_payment') return { text: tr('תוקן אחרי שסומן כשולם'), tone: '' };
  if (Number(b.total) <= 0) return { text: tr('אין מה לשלם'), tone: '' };
  if (b.report?.state === 'waiting') return { text: tr('דיווח ששילם'), tone: '' };
  return b.due_on && b.due_on < today ? { text: tr('באיחור'), tone: 'bad' } : { text: tr('לתשלום'), tone: 'warn' };
}

/** The bills of the customer that nobody of his is shown, beside those that this one sees. */
export function hiddenText(list: readonly BillsHidden[]): string {
  const n = list.reduce((sum, h) => sum + h.bills, 0);
  return n === 1 ? tr('עוד חשבון אחד של הלקוח לא מוצג לאף דייר: לא ידוע של איזו יחידה הוא.') : tr('עוד {n} חשבונות של הלקוח לא מוצגים לאף דייר: לא ידוע של איזו יחידה הם.', { n });
}
