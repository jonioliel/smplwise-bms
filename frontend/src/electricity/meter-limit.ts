/** METER-LIMIT-FIELD-2800: the most a meter can measure (kW, or litres an hour) - what may be typed, and what the transformer of a meter says. */
export const LIMIT_MOST = { electricity: 10_000, water: 1_000_000 } as const;
export type LimitMedium = keyof typeof LIMIT_MOST;

/** The current and the power of a transformer that is loaded to the full, on three phases: the secondary side is 5 A. The power is rounded up to tens, as
 * the server does when a meter is connected (services/meter_connect.power_limit). null = the meter has no transformer. */
export function transformerLimit(ratio: number | null | undefined): { amps: number; kw: number } | null {
  if (!ratio || ratio <= 1) return null;
  return { amps: Math.round(ratio * 5), kw: Math.min(LIMIT_MOST.electricity, Math.ceil((ratio * 5 * 3 * 0.23) / 10 - 1e-9) * 10) };
}

/** What was typed, as a number the server takes; null = it is not one. */
export function limitOf(typed: string, medium: LimitMedium): number | null {
  const text = typed.trim().replace(/,(?=\d{3}(\D|$))/g, '');
  if (!/^\d+([.,]\d+)?$/.test(text)) return null;
  const n = Number(text.replace(',', '.'));
  return n > 0 && n <= LIMIT_MOST[medium] ? n : null;
}
