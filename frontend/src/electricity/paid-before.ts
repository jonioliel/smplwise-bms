/**
 * BILL-CORRECTION-PAID-2810: a bill that corrects one that was marked as paid: which bill that was, its sum and the difference. The server works it
 * out in one place (services/bill_ledger.py) and seals it into the bill; here it is only read. The mark holds no sum of its own, so the words say
 * that the bill was marked as paid and never that somebody paid. Plain logic, for the bill on the screen and for the residents' page.
 */
export interface PaidBefore {
  number: string;
  total: string;
  /** the day of the mark */
  on: string;
  /** this bill less the marked one: below 0 is to refund, above 0 is to add */
  difference: string;
  /** sealed by the setting `paid_correction_to_pay`: the bill asks for its whole sum by its day, as any bill, and the difference stays beside it */
  to_pay?: boolean;
}
export type Way = 'refund' | 'add' | 'none';

/** Which way the difference goes, and its sum without the sign; null: not a sum. */
export function wayOf(difference: unknown): { way: Way; sum: string } | null {
  if (typeof difference !== 'string' || !/^-?\d+(\.\d+)?$/.test(difference)) return null;
  const sum = difference.replace('-', '');
  return { way: Number(sum) === 0 ? 'none' : difference.startsWith('-') ? 'refund' : 'add', sum };
}

/** What was sealed; null: a bill that corrects no marked bill, or one that was issued before this was written on it. */
export function paidBefore(sealed: Partial<PaidBefore> | null | undefined): (PaidBefore & { way: Way; sum: string; asks: boolean }) | null {
  const w = wayOf(sealed?.difference);
  return w && sealed && typeof sealed.number === 'string' && typeof sealed.total === 'string' ? { number: sealed.number, total: sealed.total, on: sealed.on ?? '', difference: sealed.difference!, ...w, asks: sealed.to_pay === true } : null;
}

/** The server's sentence that only the difference is settled; it stands beside the sum and not among the notes at the foot. */
export const SETTLES = 'paid_before';

/** Is the sum of this bill to pay by a day? Not where the difference to a marked bill is all that is left. */
export const asksToPay = (sealed: Partial<PaidBefore> | null | undefined): boolean => paidBefore(sealed)?.asks ?? true;
