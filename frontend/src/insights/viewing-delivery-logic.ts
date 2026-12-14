import type { DeliveryAnswer, DeliveryLogRow, DeliveryViewing } from '../api/insights';
import { ix } from '../i18n/insights';
import { monthLabel } from './model';

/** SHIFT-AUTO-2670: the pure rules of the viewing report's part of the monthly delivery card. */

export const toggledIn = (list: readonly string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

const TEST_ERRORS = ['rate_limited', 'no_address', 'email_not_configured', 'viewing_not_permitted', 'viewing_too_large'];
/** The refusal of a test send as a text key's tail; anything unknown is "failed". */
export const viewingTestError = (code: unknown): string => (typeof code === 'string' && TEST_ERRORS.includes(code) ? code : 'failed');

/** The last month in words: how many were sent, how many may not have arrived. */
export function lastMonthText(last: DeliveryViewing['last']): string {
  if (!last) return ix('deliveryLastNone');
  return ix('deliveryLast', { month: monthLabel(last.month), sent: last.counts.sent ?? 0 }) + (last.unknown ? ix('deliveryUnknown', { n: last.unknown }) : '');
}

const isOn = (d: DeliveryAnswer, r: Pick<DeliveryLogRow, 'document'>): boolean => (r.document === 'viewing' ? d.viewing?.enabled === true : d.config.enabled);

/** The months the manager can send again: only rows of a document that is on (the server queues only those). */
export const retryMonths = (d: DeliveryAnswer): string[] => [...new Set(d.log.filter((r) => r.retryable && isOn(d, r)).map((r) => r.month))];

/** The months with reports that may not have arrived, both documents together. */
export function unknownMonths(d: DeliveryAnswer): { month: string; n: number }[] {
  const by = new Map<string, number>();
  for (const last of [d.config.enabled ? d.last : null, d.viewing?.enabled ? d.viewing.last : null]) if (last?.unknown) by.set(last.month, (by.get(last.month) ?? 0) + last.unknown);
  return [...by].map(([month, n]) => ({ month, n }));
}
