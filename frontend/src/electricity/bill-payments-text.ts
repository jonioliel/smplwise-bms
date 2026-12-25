/** BILL-PAID-AMOUNT-2830: how much was paid of a bill, in words and in whole agorot. Plain logic, for the page of an electricity and of a water bill. The server counts what
 *  was received and what is left (services/bill_ledger.py); here is only what a typed sum would leave. */
import type { Bill } from '../api/electricity-billing';
import { fmtDate, ils } from './elec-format';
import { tr } from '../i18n/msg/electricity';

export type Payments = NonNullable<Bill['payments']>;
export type Payment = Payments['items'][number];

/** Whole agorot; null: no sum of money above 0. A comma is read only between thousands: "100,50" is refused, and is not ten thousand and fifty. */
export function agorot(typed: string): number | null {
  const m = /^(\d{1,8}|\d{1,2}(?:,\d{3}){1,2}|\d{3},\d{3})(?:\.(\d{1,2}))?$/.exec(typed.replace(/[\s₪]/g, ''));
  const n = m ? Number(m[1].replace(/,/g, '')) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : 0;
  return n > 0 ? n : null;
}
export const money = (n: number): string => `${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`;

/** What the next payment is expected to be: what is left to pay, or what is to go back. */
export const expected = (p: Payments): number => agorot((p.next === 'out' ? p.to_refund : p.left) ?? '') ?? 0;

/** What the sum that is typed now will do; `more`: it is above what is expected, so it is worth a second look. */
export function after(p: Payments, typed: string): { text: string; more: boolean } | null {
  const n = agorot(typed);
  if (n === null) return null;
  const rest = expected(p) - n;
  const sum = ils(money(Math.abs(rest)));
  if (p.next === 'out')
    return rest > 0 ? { text: tr('אחרי הרישום יישאר להחזיר {sum}.', { sum }), more: false }
      : rest === 0 ? { text: tr('זה כל הסכום שיש להחזיר.'), more: false }
      : { text: tr('זה יותר ב-{sum} ממה שיש להחזיר. אחרי הרישום הסכום הזה יהיה שוב לתשלום.', { sum }), more: true };
  return rest > 0 ? { text: tr('אחרי הרישום יישאר לתשלום {sum}.', { sum }), more: false }
    : rest === 0 ? { text: tr('החשבון יסומן כשולם.'), more: false }
    : { text: p.over_goes_on ? tr('זה יותר ב-{sum} ממה שנשאר לתשלום. היתרה תירשם לזכות הלקוח ותרד מהחשבון הבא שלו.', { sum }) : tr('זה יותר ב-{sum} ממה שנשאר לתשלום. היתרה תירשם לזכות הלקוח ולא תקוזז מחשבון אחר.', { sum }), more: true };
}

/** BILL-CREDIT-NEXT-2830: before a payment is taken back, the bills that its credit came off and that will ask for that part again. */
export const returnsText = (list: Payment['returns']): string[] =>
  list.map((r) => { const p = { no: r.number, sum: ils(r.amount) }; return r.reopens ? tr('חשבון {no} כבר מסומן כשולם. הוא ייפתח מחדש ויבקש עוד {sum}, שירדו ממנו בזכות התשלום הזה.', p) : tr('חשבון {no} יבקש עוד {sum}, שירדו ממנו בזכות התשלום הזה.', p); });

/** The journal of the bill; null: an event of another kind, or a mark without a sum. */
export function paymentEventText(e: { action: string; details?: Record<string, unknown> | null }): string | null {
  const d = e.details ?? {};
  const sum = d.amount ? ils(String(d.amount)) : '', day = fmtDate(String(d.on ?? '')), back = d.direction === 'out';
  switch (e.action) {
    case 'paid':
      return !sum ? null : back ? tr('הוחזרו {sum}, והחשבון סומן כשולם', { sum }) : tr('התקבלו {sum}, והחשבון סומן כשולם', { sum });
    case 'payment':
      return back ? tr('הוחזרו {sum}', { sum }) : tr('התקבלו {sum}', { sum });
    case 'payment_cancelled':
      return (!sum ? tr('סימון התשלום מ-{day} בוטל', { day }) : back ? tr('ההחזר של {sum} מ-{day} בוטל', { sum, day }) : tr('התשלום של {sum} מ-{day} בוטל', { sum, day }))
        + tr('. הסיבה: {reason}', { reason: String(d.reason ?? '') });
    case 'payment_told':
      return Number(d.people) === 1 ? tr('נשלחה לדייר הודעה שאישור התשלום בוטל') : tr('נשלחה ל-{n} דיירים הודעה שאישור התשלום בוטל', { n: String(d.people ?? '') });
    case 'credit_used':
      return tr('זכות של {sum} ירדה מחשבון {no}', { sum, no: String(d.number ?? '') });
    case 'credit_taken':
      return tr('ירדה ממנו זכות של {sum} מתשלום עודף בחשבון {no}', { sum, no: ((d.numbers as string[] | undefined) ?? []).join(', ') });
    case 'credit_covered':
      return tr('כוסה מהזכות: {sum} מתשלום עודף בחשבון {no}', { sum, no: ((d.numbers as string[] | undefined) ?? []).join(', ') });
    case 'credit_back':
      return tr('{sum} חזרו לזכות הלקוח מחשבון {no}', { sum, no: String(d.number ?? '') });
    case 'credit_returned':
      return tr('התשלום העודף בחשבון {no} בוטל, ולכן נוספו כאן {sum} לתשלום', { sum, no: String(d.number ?? '') });
    case 'credit_released':
      return tr('זכות של {sum} חזרה לחשבון {no}', { sum, no: String(d.number ?? '') });
    default:
      return null;
  }
}
