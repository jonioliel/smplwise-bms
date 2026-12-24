import { ApiError } from '../api/client';

/** METER-LIMIT-FIELD-2800: the most a meter can measure (kW, or litres an hour) - what may be typed, and what the transformer of a meter says. */
export const LIMIT_MOST = { electricity: 10_000, water: 1_000_000 } as const;
export type LimitMedium = keyof typeof LIMIT_MOST;

/** The current and the power of a transformer that is loaded to the full, on three phases: the secondary side is 5 A. The power is rounded up to tens, as
 * the server does when a meter is connected (services/meter_connect.power_limit). null = the meter has no transformer. */
export function transformerLimit(ratio: number | null | undefined): { amps: number; kw: number } | null {
  if (!ratio || ratio <= 1) return null;
  return { amps: Math.round(ratio * 5), kw: Math.min(LIMIT_MOST.electricity, Math.ceil((ratio * 5 * 3 * 0.23) / 10 - 1e-9) * 10) };
}

/** What was typed, as a number the server takes; null = it is not one. A comma is between thousands where one can be, as the screens show them (1,000), and
 * otherwise a decimal point: 0,125 is an eighth, and never 125. */
export function limitOf(typed: string, medium: LimitMedium): number | null {
  const text = /^\s*[1-9]\d{0,2}(,\d{3})+(\.\d+)?\s*$/.test(typed) ? typed.trim().replace(/,/g, '') : typed.trim();
  if (!/^\d+([.,]\d+)?$/.test(text)) return null;
  const n = Number(text.replace(',', '.'));
  return n > 0 && n <= LIMIT_MOST[medium] ? n : null;
}

/** Ten times the limit that is stored or a tenth of it is probably a number in another unit, and is asked about. null = it is nearer than that. */
export function farFrom(value: number, n: number | null): { more: boolean; times: number } | null {
  if (n === null || !(value > 0) || (n < value * 10 && n * 10 > value)) return null;
  return { more: n > value, times: Math.round(n > value ? n / value : value / n) };
}

/** Stores the limit of `meter`. Somebody may have changed the meter since it was read: another thing of it is left as it is, and another limit is not
 * written over. That limit is the answer then (null = stored), and `again` has read the meter as it is now, so the next time writes over what was seen. */
export async function storeLimit<M>(meter: M, again: () => Promise<M>, of: (m: M) => number | null | undefined, set: (m: M) => Promise<unknown>): Promise<number | null> {
  try {
    await set(meter);
    return null;
  } catch (err) {
    if (!(err instanceof ApiError && err.code === 'revision_conflict')) throw err;
  }
  const now = await again();
  const limit = of(now);
  if (limit != null && limit !== of(meter)) return limit;
  await set(now);
  return null;
}
