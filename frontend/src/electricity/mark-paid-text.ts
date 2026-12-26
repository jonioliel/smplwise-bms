/** BILL-CORRECTED-LIST-2820: a bill that corrects a paid one is about to be marked as paid. The mark says nothing about the money that is to go back or to be added, so
 * whoever marks is told the sum first. */
import { ils } from './elec-format';
import { wayOf } from './paid-before';
import { tr } from '../i18n/msg/electricity';

/** '' when the bill corrects no paid one, or by nothing. */
export function markPaidText(difference: unknown): string {
  const w = wayOf(difference);
  return !w || w.way === 'none' ? '' : w.way === 'refund' ? tr('לפי החשבון יש להחזיר {sum}. כדאי לסמן אחרי שהכסף הוחזר.', { sum: ils(w.sum) }) : tr('לפי החשבון יש להשלים {sum}. כדאי לסמן אחרי שההשלמה שולמה.', { sum: ils(w.sum) });
}

/** A resident reported that he paid a bill that corrects a paid one. Nobody knows yet whether he paid it whole beside the first one, so no sum to refund is promised:
 * what was paid already is said, and that it has to be checked. '' when the bill corrects no paid one. */
export function reportedPaidText(paidTotal: string | null, difference: string | null): string {
  if (!paidTotal) return '';
  const w = wayOf(difference);
  return w?.way === 'add'
    ? tr('החשבון הקודם, על סך {paid}, כבר סומן כשולם, ולפי החשבון יש להשלים {sum}. אם הדייר שילם את מלוא הסכום של החשבון הזה, כדאי לבדוק כמה להחזיר.', { paid: ils(paidTotal), sum: ils(w.sum) })
    : tr('החשבון הקודם, על סך {paid}, כבר סומן כשולם. אם הדייר שילם גם את החשבון הזה, כדאי לבדוק כמה להחזיר.', { paid: ils(paidTotal) });
}
