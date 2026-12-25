/**
 * RESIDENT-BILLS-PHONE-OK-2800: what is said about the bills of the days before a new phone number, by the server's answer alone. Plain logic, no DOM.
 */
import type { BillsNewNumber } from '../api/resident-bills';
import { tr } from '../i18n/msg/customer-card';
import { day, own } from './words';

/** The days in which the word also opens the card's earlier inquiries (the server's watch week of a new number). */
const WEEK = 7 * 86_400_000;
/** When they are over; 0: the number was not replaced. */
const weekOf = (n: BillsNewNumber): number => (n.changed_at ? Date.parse(n.changed_at) + WEEK : 0);

const state = (n: BillsNewNumber): string => {
  const one = n.bills.count === 1;
  const c = { n: n.bills.count };
  switch (n.state) {
    case 'waiting':
      if (n.opens_on) return one ? tr('חשבון אחד ייפתח ב־{d}', { d: day(n.opens_on) }) : tr('{n} חשבונות ייפתחו ב־{d}', { ...c, d: day(n.opens_on) });
      return one ? tr('חשבון אחד מחכה לאישור שזה אותו דייר') : tr('{n} חשבונות מחכים לאישור שזה אותו דייר', c);
    case 'withdrawn':
      // nobody took it back: a backup that was restored brought the number
      if (!n.said_by) return one ? tr('חשבון אחד סגור עד שיאושר שזה אותו דייר') : tr('{n} חשבונות סגורים עד שיאושר שזה אותו דייר', c);
      return one ? tr('חשבון אחד סגור, האישור הוסר') : tr('{n} חשבונות סגורים, האישור הוסר', c);
    case 'confirmed': return one ? tr('אושר שזה אותו דייר, חשבון אחד פתוח') : tr('אושר שזה אותו דייר, {n} חשבונות פתוחים', c);
    default: return one ? tr('חשבון אחד נפתח לבד, שבוע אחרי ההחלפה') : tr('{n} חשבונות נפתחו לבד, שבוע אחרי ההחלפה', c);
  }
};

const more = (n: BillsNewNumber): string => {
  if (!n.receives_bills) return tr('לא מסומן כמקבל חשבונות, ולכן לא מוצג לו דבר.');
  if (n.state === 'confirmed') return n.said_at && n.said_by ? tr('{who}, {d}', { who: own(n.said_by), d: day(n.said_at) }) : '';
  if (n.state === 'open') return '';
  if (!n.may_confirm && !n.why_not) return tr('רק מי שאחראי על כל החשבונות, חשמל ומים, מאשר.');
  return n.why_not === 'wrote_the_number' ? tr('המספר נכתב על ידך, ולכן מנהל אחר מאשר.') : n.why_not ? tr('לא ידוע מי כתב את המספר, ולכן אי אפשר לאשר.') : '';
};

/** The row; null: no number was replaced, or there is no bill of the days before it. */
export const numberWords = (n: BillsNewNumber): { text: string; more: string } | null => (n.state === 'none' || !n.bills.count ? null : { text: state(n), more: more(n) });

/** CUSTOMER-NUMBER-CHANGED-2810: no bill is of the days before the number, so only that it was changed, and when - never a digit of it. The log may not
 *  know any more whether another number was there: then it is a new number. null: a bill says it, or nothing was changed. */
export function changedWords(n: BillsNewNumber): { label: string; on: string; text: string } | null {
  if (n.state === 'none' || n.bills.count || n.number_before === '') return null;
  const d = n.changed_at ? day(n.changed_at) : '';
  const [label, text] = n.number_before ? [tr('המספר שונה'), d && tr('המספר שונה ב־{d}', { d })] : [tr('מספר חדש'), d && tr('מספר חדש נרשם ב־{d}', { d })];
  return { label, on: d || tr('לא ידוע מתי'), text: text || label };
}

/** Before the word is given: which number came instead of which, what it opens, and when it must not be given. */
export function askedToConfirm(n: BillsNewNumber, now: number): { heading: string; body: string; confirmLabel: string } {
  const at = n.changed_at ? day(n.changed_at) : '';
  const span = { from: day(n.bills.first ?? ''), to: day(n.bills.last ?? '') };
  const said = [
    n.number === null ? tr('מספר חדש נרשם ב־{d}.', { d: at }) : n.number_before ? tr('המספר שנגמר ב־{a} הוחלף ב־{d} במספר שנגמר ב־{b}.', { a: own(n.number_before), b: own(n.number), d: at }) : tr('מספר חדש, שנגמר ב־{b}, נרשם ב־{d}.', { b: own(n.number), d: at }),
    n.changed_by ? tr('כתב אותו: {who}.', { who: own(n.changed_by) }) : '',
    !n.receives_bills ? (n.bills.count === 1 ? tr('הדייר לא מסומן כמקבל חשבונות. אם יסומן, יוצג לו חשבון אחד, מ־{from} עד {to}.', span)
      : tr('הדייר לא מסומן כמקבל חשבונות. אם יסומן, יוצגו לו {n} חשבונות, מ־{from} עד {to}.', { ...span, n: n.bills.count }))
      : n.state === 'open' ? tr('החשבונות כבר מוצגים לו. האישור משאיר אותם פתוחים.')
      : n.bills.count === 1 ? tr('אחרי האישור יוצג לו חשבון אחד, מ־{from} עד {to}.', span) : tr('אחרי האישור יוצגו לו {n} חשבונות, מ־{from} עד {to}.', { ...span, n: n.bills.count }),
    now < weekOf(n) ? tr('גם הפניות הקודמות של הכרטיס ייפתחו לו.') : '',
    tr('אם המספר עבר לאדם אחר, אין לאשר: הוא יראה חשבונות שאינם שלו.'),
  ];
  return { heading: tr('זה אותו דייר?'), body: said.filter(Boolean).join(' '), confirmLabel: tr('זה אותו דייר') };
}

/** Before it is taken back: what closes, and in the watch week the card's earlier inquiries too, which open by themselves when it is over. */
export function askedToWithdraw(n: BillsNewNumber, now: number): { heading: string; body: string; confirmLabel: string } {
  const week = weekOf(n);
  const said = [
    n.bills.count === 1 ? tr('חשבון אחד מלפני ההחלפה ייסגר למספר החדש, עד שיאושר שוב.') : tr('{n} חשבונות מלפני ההחלפה ייסגרו למספר החדש, עד שיאושר שוב.', { n: n.bills.count }),
    now < week ? tr('גם הפניות הקודמות של הכרטיס ייסגרו לו, עד {d}.', { d: day(new Date(week).toISOString()) }) : '',
  ];
  return { heading: tr('להסיר את האישור?'), body: said.filter(Boolean).join(' '), confirmLabel: tr('הסרת האישור') };
}
