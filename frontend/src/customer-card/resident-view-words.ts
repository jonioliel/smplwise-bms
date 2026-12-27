/**
 * CUSTOMER-CARD-RESIDENT-VIEW-2810: what one of the customer's people sees in the residents' app, in words, by the server's answer alone. Plain
 * logic, no DOM. The line on his row says the one thing that decides; the whole list of reasons is in the panel that the line opens.
 */
import type { BillsHidden } from '../api/generated/wire-resident-bills';
import type { ResidentBillRow, ResidentPeriod } from '../api/generated/wire-tenants-resident';
import { tr } from '../i18n/msg/customer-card';
import { inLang } from '../i18n/unit-name';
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

/** The kind that the reader is told, when he is not told all that the app may show: every sentence about bills then names it. */
export const onlyKind = ({ kinds, without }: { kinds: Kinds; without: Kinds }): Kinds[number] | undefined => (without.length ? kinds[0] : undefined);
const billsWord = (only?: Kinds[number]): string => (only === 'electricity' ? tr('חשבונות חשמל') : only === 'water' ? tr('חשבונות מים') : tr('חשבונות'));
const billWord = (only?: Kinds[number]): string => (only === 'electricity' ? tr('חשבון חשמל') : only === 'water' ? tr('חשבון מים') : tr('חשבון'));
/** Nothing in the list of his app. */
export const noneText = (only?: Kinds[number]): string => tr('אין {bills} באפליקציה שלו.', { bills: billsWord(only) });

/** A name inside a title of one line: its beginning, also where the title is in a language of the other direction and its own cut would leave the end. */
export const shortName = (name: string, most = 22): string => {
  const letters = [...name];
  return letters.length > most ? `${letters.slice(0, most - 1).join('').trimEnd()}…` : name;
};

const ALL_OF_IT = { kinds: [], without: [], app_on: true };
/** The one thing that decides, when more than one is in the way. `until`: the last day that the mark itself opens, when a turnover set one. */
export function seesLine(p: ResidentViewPerson, until = '', view: Pick<CustomerResidentView, 'kinds' | 'without' | 'app_on'> = ALL_OF_IT): { text: string; tone: Tone } {
  const has = (w: Why) => p.why.includes(w);
  const n = p.bills.count;
  const only = onlyKind(view);
  const waiting = p.waiting.count;
  if (has('left')) return { text: tr('עזב, ולא רואה חשבונות'), tone: 'calm' };
  if (p.starts_on) return { text: tr('נכנס ב־{d}, ועוד לא רואה חשבונות', { d: day(p.starts_on) }), tone: 'calm' };
  if (has('not_marked')) return { text: tr('לא מסומן כמקבל חשבונות'), tone: 'calm' };
  if (has('no_unit')) return { text: tr('לא רואה: לא ידוע של איזו יחידה החשבון'), tone: 'warn' };
  if (has('no_days')) return { text: tr('לא רואה: לא רשום ממתי הכניסה'), tone: 'warn' };
  if (has('new_number') && !n) return { text: waiting === 1 ? tr('לא רואה: {bills} מחכה לאישור', { bills: bills(1, only) }) : tr('לא רואה: {bills} מחכים לאישור', { bills: bills(waiting, only) }), tone: 'warn' };
  if (has('no_number')) return { text: tr('לא רואה: אין מספר טלפון'), tone: 'warn' };
  if (has('no_app')) return { text: n ? (n === 1 ? tr('עוד לא התחבר, {bills} מחכה לו', { bills: bills(1, only) }) : tr('עוד לא התחבר, {bills} מחכים לו', { bills: bills(n, only) })) : tr('עוד לא התחבר לאפליקציה'), tone: 'calm' };
  // the residents' app is closed: nobody sees a bill, whatever is connected and marked
  if (has('new_number') && !view.app_on) return { text: waiting === 1 ? tr('יראה {seen}, ואחד מחכה לאישור', { seen: bills(n, only) }) : tr('יראה {seen}, ו־{n} מחכים לאישור', { seen: bills(n, only), n: waiting }), tone: 'warn' };
  if (has('new_number')) return { text: waiting === 1 ? tr('רואה {seen}, ואחד מחכה לאישור', { seen: bills(n, only) }) : tr('רואה {seen}, ו־{n} מחכים לאישור', { seen: bills(n, only), n: waiting }), tone: 'warn' };
  if (has('other_days')) return { text: tr('אין עדיין {bill} מהתקופה שלו', { bill: billWord(only) }), tone: 'calm' };
  if (!n) return { text: tr('אין עדיין {bills}', { bills: billsWord(only) }), tone: 'calm' };
  if (!view.app_on) return { text: tr('יראה {seen} כשהאפליקציה תיפתח', { seen: bills(n, only) }), tone: 'calm' };
  const last = p.until ?? until;
  return { text: last ? tr('רואה {seen}, עד {d}', { seen: bills(n, only), d: day(last) }) : tr('רואה {seen}', { seen: bills(n, only) }), tone: 'ok' };
}

/** The bills that the app may show and this reader is not told of. */
export const withoutText = ({ without }: Pick<ResidentViewOne, 'without'>): string =>
  without.includes('water') ? tr('חשבונות המים וצריכת המים אינם פתוחים לך, ולכן אינם כאן.') : without.includes('electricity') ? tr('חשבונות החשמל וצריכת החשמל אינם פתוחים לך, ולכן אינם כאן.') : '';

/** The consumption that his app shows beside the bills that are told here, and this reader may not see. */
export function withoutUseText({ kinds, usage_kinds: told }: Pick<ResidentViewOne, 'kinds' | 'usage_kinds'>): string {
  const gone = kinds.filter((k) => !told.includes(k));
  return !gone.length ? '' : gone.length > 1 ? tr('הצריכה שלו אינה פתוחה לך, ולכן אינה כאן.') : gone[0] === 'water' ? tr('צריכת המים אינה פתוחה לך, ולכן אינה כאן.') : tr('צריכת החשמל אינה פתוחה לך, ולכן אינה כאן.');
}

/** One reason in a sentence: what stands in the way, and what changes once it is put right. The new number has a row of its own. */
export function whyText(w: Exclude<Why, 'new_number'>, p: ResidentViewPerson, only?: Kinds[number]): string {
  const then = p.with_mark;
  switch (w) {
    case 'left': return tr('הדייר עזב, והחשבונות כבר לא מוצגים לו.');
    case 'not_yet': return tr('היום הראשון של הדייר כאן הוא {d}. עד אז לא מוצג לו דבר.', { d: day(p.starts_on ?? '') });
    case 'not_marked':
      if (!then?.count) return tr('הדייר לא מסומן כמקבל חשבונות. גם אחרי הסימון אין כרגע {bill} להציג לו.', { bill: billWord(only) });
      return tr('הדייר לא מסומן כמקבל חשבונות. אחרי הסימון יראה {bills}, מ־{from} עד {to}.', { bills: bills(then.count, only), from: day(then.first ?? ''), to: day(then.last ?? '') });
    case 'no_number': return tr('אין מספר טלפון בכרטיס הדייר, ובלי מספר אי אפשר להיכנס לאפליקציה.');
    case 'no_app': return p.bills.count ? tr('הדייר עוד לא התחבר לאפליקציה. מה שמופיע כאן יחכה לו שם.') : tr('הדייר עוד לא התחבר לאפליקציה.');
    case 'no_bills': return tr('עוד לא הופק {bill} ללקוח הזה.', { bill: billWord(only) });
    case 'no_days': return tr('לא רשום ממתי היחידה אצל הדייר, או שהכרטיס שלו ביחידה שאינה של הלקוח.');
    case 'no_unit': return tr('יש חשבון מהימים של הדייר, אבל לא ידוע של איזו יחידה הוא. רישום היחידה של המונה יפתח אותו.');
    default: return tr('אין עדיין {bill} מהימים של הדייר. מוצגים רק חשבונות שכל התקופה שלהם בימים שלו.', { bill: billWord(only) });
  }
}

/** The waiting bills for a reader who may not give the word himself (he does not manage the residents). */
export function waitingText(p: ResidentViewPerson, only?: Kinds[number]): string {
  const n = p.waiting.count;
  const what = { bills: bills(n, only) };
  if (p.opens_on) return n === 1 ? tr('{bills} ייפתח ב־{d}', { ...what, d: day(p.opens_on) }) : tr('{bills} ייפתחו ב־{d}', { ...what, d: day(p.opens_on) });
  return n === 1 ? tr('מספר הטלפון שלו הוחלף. {bills} מחכה עד שמנהל הדיירים יאשר שזה אותו דייר.', what) : tr('מספר הטלפון שלו הוחלף. {bills} מחכים עד שמנהל הדיירים יאשר שזה אותו דייר.', what);
}

/** In one line over the panel: from when he sees, and until when. */
export const sinceText = (p: ResidentViewPerson, open = true): string => {
  if (!p.since) return tr('כרגע לא מוצג לו דבר');
  if (!p.app || !open) return p.until ? tr('יראה חשבונות של הימים {from} עד {to}', { from: day(p.since), to: day(p.until) }) : tr('יראה חשבונות מ־{d}', { d: day(p.since) });
  return p.until ? tr('רואה חשבונות של הימים {from} עד {to}', { from: day(p.since), to: day(p.until) }) : tr('רואה חשבונות מ־{d}', { d: day(p.since) });
};

/** How many of the people see a bill now: the line of a phone's list of parts. */
export const seeing = (v: CustomerResidentView): string => {
  if (!v.app_on) return tr('אפליקציית הדיירים סגורה');
  const n = v.people.filter((p) => p.app && p.bills.count).length;
  const what = billsWord(onlyKind(v));
  return !n ? tr('אף אחד עוד לא רואה {bills}', { bills: what }) : n === 1 ? tr('אחד מהם רואה {bills}', { bills: what }) : tr('{n} מהם רואים {bills}', { n, bills: what });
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
  if (b.corrected?.settles) return ''; // the sentence below says it, with the sum
  const n = b.corrected ? Number(b.corrected.difference) : NaN;
  if (Number.isNaN(n)) return '';
  return n < 0 ? tr('להחזר {sum}', { sum: money(-n) }) : n > 0 ? tr('להשלמה {sum}', { sum: money(n) }) : tr('אין הפרש');
}

/** Such a bill that was issued as one to pay: the server's own sentence that only the difference is settled, also once it is marked as paid. */
export const settlesText = (b: Pick<ResidentBillRow, 'corrected'>): string => inLang(b.corrected?.settles);

/** The days without a bill that have no line of their own here; the app has a line for each. */
export const moreUnbilledText = (n: number): string => (n < 1 ? '' : n === 1 ? tr('ועוד תקופה אחת בלי חשבון.') : tr('ועוד {n} תקופות בלי חשבון.', { n }));

/** RESIDENT-VIEW-SUMS-2830: the sum that the app asks for: of a bill to pay, less a credit and what was received. The residents' page is a bundle of its own
 * and shares no module with the product, so its rule is written here again; tests/unit-resident-view-2810.spec.ts holds the two together. */
const asked = (b: ResidentBillRow): string => (b.state === 'to_pay' ? b.left ?? b.total : b.total);
export const askedText = (b: ResidentBillRow): string => money(asked(b));
/** What the app says beside that sum of a payment that was taken back, a credit and a part that was received, in its order and its words. */
export function moneyTexts(b: ResidentBillRow): { key: 'taken-back' | 'credit' | 'part'; text: string }[] {
  const part = b.state === 'to_pay' && b.received_on && asked(b) !== b.total;
  return [...(b.payment_cancelled ? [{ key: 'taken-back' as const, text: tr('אישור התשלום בוטל.') }] : []),
    ...(b.credit ? [{ key: 'credit' as const, text: tr('סכום החשבון {total}. ירדו ממנו {sum} ששולמו בעודף על חשבון קודם.', { sum: money(b.credit), total: money(b.total) }) }] : []),
    ...(part ? [{ key: 'part' as const, text: tr('התקבלו {sum} ב־{date}, מתוך {total}.', { sum: money(b.received ?? '0'), date: day(b.received_on!), total: money(b.total) }) }] : [])];
}
/** What the app says of the bill itself. */
export function billState(b: ResidentBillRow, today: string): { text: string; tone: '' | 'ok' | 'warn' | 'bad' } {
  if (b.state === 'paid') return { text: tr('שולם'), tone: 'ok' };
  if (b.state === 'corrected_after_payment') return { text: tr('תוקן אחרי שסומן כשולם'), tone: '' };
  if (Number(asked(b)) <= 0) return { text: tr('אין מה לשלם'), tone: '' };
  if (b.report?.state === 'waiting') return { text: tr('דיווח ששילם'), tone: '' };
  return b.due_on && b.due_on < today ? { text: tr('באיחור'), tone: 'bad' } : { text: tr('לתשלום'), tone: 'warn' };
}

/** The bills of the customer that nobody of his is shown, beside those that this one sees. */
export function hiddenText(list: readonly BillsHidden[]): string {
  const n = list.reduce((sum, h) => sum + h.bills, 0);
  return n === 1 ? tr('עוד חשבון אחד של הלקוח לא מוצג לאף דייר: לא ידוע של איזו יחידה הוא.') : tr('עוד {n} חשבונות של הלקוח לא מוצגים לאף דייר: לא ידוע של איזו יחידה הם.', { n });
}
