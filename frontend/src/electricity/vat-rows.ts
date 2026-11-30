import { addDays } from '../format/day-key';

/**
 * UTIL-FOLLOWUPS-2580 (review CU2-28 b): the rows of the VAT card (Settings › electricity › prices). The card showed the server's rate in
 * force and then `items.slice(1)` "until" the previous item - with a scheduled future rate (the newest item) that rate appeared nowhere and
 * the rate in force was listed as ending. Now: the rate in force; the SCHEDULED rates (dated after it, nearest first); the history (dated
 * before it, newest first, each until the day before the next newer rate). Pure - no DOM, no clock: "in force" is the server's `current`
 * (the installation's local today, IANA zone, on the server). Dates are ISO day keys.
 */
export interface VatItem {
  id: string;
  effective_from: string;
  rate_percent: string;
  /** a numbered bill used this rate (it cannot be deleted); absent from an older server = treated as used (never offer a delete) */
  used?: boolean;
}

export interface VatCard<T extends VatItem = VatItem> {
  current: T | null;
  scheduled: T[];
  past: (T & { until: string })[];
}

export function vatRows<T extends VatItem>(items: readonly T[], current: T | null | undefined): VatCard<T> {
  const desc = items.slice().sort((a, b) => (a.effective_from < b.effective_from ? 1 : a.effective_from > b.effective_from ? -1 : 0));
  const cur = current ? (desc.find((v) => v.id === current.id) ?? current) : null;
  const scheduled = desc.filter((v) => !cur || v.effective_from > cur.effective_from).reverse();
  const older = cur ? desc.filter((v) => v.effective_from < cur.effective_from) : [];
  const past = older.map((v, i) => ({ ...v, until: addDays((i === 0 ? cur! : older[i - 1]).effective_from, -1) }));
  return { current: cur, scheduled, past };
}

/** A rate may be offered for deletion: the server said no numbered bill used it. */
export const vatDeletable = (v: VatItem): boolean => v.used === false;
