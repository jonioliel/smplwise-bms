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
