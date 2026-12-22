/**
 * ELEC-ONE-PLACE-2790: one number for a building on every screen. What is said is what the meter at the top measured; what the units measured, and the
 * difference, stand beside it. Without a meter at the top it is the sum of the units, and nothing stands beside it.
 *
 * The shape is the server's (`EnergyTotals`, docs/changes/METER-TOTALS-2790.md). `totalsOf` is the same rule for the demo, which has no server.
 */
import type { Meter } from '../api/electricity-meters';
import { tr } from '../i18n/msg/electricity';
import { fmtInt } from './format';

/** One period of a choice of meters. */
export interface EnergyTotal {
  /** The number that is said. */
  total: number | null;
  of: 'main' | 'units' | null;
  /** What the meters at the top measured, without the meters no meter at the top covers. */
  main: number | null;
  units: number | null;
  /** total - units, when the total is of a meter at the top. */
  gap: number | null;
  missing: number;
  units_missing: number;
}
export interface EnergyTotals {
  reason: 'no_meters' | 'several_mains' | null;
  main_ids: string[];
  unit_ids: string[];
  today: EnergyTotal;
  yesterday: EnergyTotal;
  month: EnergyTotal;
}

type M = Pick<Meter, 'id' | 'main' | 'place' | 'status' | 'today_kwh' | 'month_kwh'>;
type Feeder = (id: string) => string | null | undefined;
const NONE: EnergyTotal = { total: null, of: null, main: null, units: null, gap: null, missing: 0, units_missing: 0 };

const sum = (v: readonly (number | null)[]): number | null => {
  const known = v.filter((x): x is number => x !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

/** `list`: the chosen meters; `all`: every meter of the site, for a place that holds a main meter and not all that it feeds. */
export function totalsOf(list: readonly M[], all: readonly M[], feeder: Feeder, yesterday: (id: string) => number | null): EnergyTotals {
  const together = (a: M, b: M): boolean => !a.place || !b.place || a.place.building_id === b.place.building_id;
  const above = (id: string): string[] => {
    const up: string[] = [];
    for (let at = feeder(id); at && at !== id && !up.includes(at); at = feeder(at)) up.push(at);
    return up;
  };
  const feeds = new Set(all.flatMap((m) => above(m.id)));
  const holds = (m: M): boolean => !!m.main || feeds.has(m.id);
  // what a meter at the top covers: the meters the tree puts under it; when nobody placed it, every ordinary meter of its building
  const covers = (top: M, m: M): boolean => (feeds.has(top.id) ? above(m.id).includes(top.id) : feeder(m.id) === undefined && together(top, m));
  const inside = new Set(list.map((m) => m.id));
  const units = list.filter((m) => !holds(m));
  let tops = list.filter((m) => holds(m) && !above(m.id).some((id) => inside.has(id)));
  // a main meter that stands on a floor feeds other floors too: it says nothing about that floor, unless it is alone there
  if (units.length) tops = tops.filter((t) => !all.some((m) => !holds(m) && !inside.has(m.id) && covers(t, m)));
  const loose = tops.filter((m) => m.main && feeder(m.id) === undefined);
  const several = loose.some((a) => tops.some((b) => a !== b && together(a, b)));
  const rest = units.filter((m) => !tops.some((t) => covers(t, m)));
  const lacks = (list: readonly M[], of: (m: M) => number | null) => list.filter((m) => m.status !== 'paused' && of(m) === null).length;
  const period = (of: (m: M) => number | null, from?: EnergyTotal['of']): EnergyTotal => {
    const main = sum(tops.map(of));
    const silent = lacks(tops, of);
    const said = from ?? (!several && tops.length && main !== null && !silent ? 'main' : 'units');
    const below = sum(units.map(of));
    const total = said === 'main' ? sum([main, ...rest.map(of)]) : below;
    return {
      total, of: total === null ? null : said, main: several ? null : main, units: below, gap: said === 'main' && total !== null && below !== null ? total - below : null,
      missing: silent + lacks(said === 'main' ? rest : units, of), units_missing: lacks(units, of),
    };
  };
  if (!list.length) return { reason: 'no_meters', main_ids: [], unit_ids: [], today: NONE, yesterday: NONE, month: NONE };
  const today = period((m) => m.today_kwh);
  return {
    reason: several ? 'several_mains' : null, main_ids: tops.map((m) => m.id), unit_ids: units.map((m) => m.id),
    today, yesterday: period((m) => yesterday(m.id), today.of ?? undefined), month: period((m) => m.month_kwh),
  };
}

/** What stands under the number: what the units measured and the difference, or why the number is of the units. '' = nothing to add. */
export function belowText(t: EnergyTotal, has: { top: boolean; several: boolean }): string {
  if (t.total === null) return '';
  if (t.of === 'units') return has.several ? tr('סכום היחידות') : has.top ? tr('סכום היחידות. המונה הראשי לא מדווח') : '';
  if (t.units === null || t.gap === null) return '';
  // the difference of the two numbers as they are written, so the reader's own sum agrees
  const gap = Math.round(t.total) - Math.round(t.units);
  const n = fmtInt(t.units);
  return gap < 0 ? tr('נמדד ביחידות {n}, {g} יותר מהראשי', { n, g: fmtInt(-gap) }) : tr('נמדד ביחידות {n}, הפרש {g}', { n, g: fmtInt(gap) });
}
/** The units that have no number in it, beside the difference. */
export const lackText = (t: EnergyTotal): string => (t.of !== 'main' || !t.units_missing || t.gap === null ? '' : t.units_missing === 1 ? tr('אין נתון ממונה אחד') : tr('אין נתון מ־{n} מונים', { n: t.units_missing }));
