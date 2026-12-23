/**
 * METER-TOTALS-2790 / ELEC-ONE-PLACE-2790: the sum of the electricity meters, worked out in one place - the server - and read by every screen that says
 * how much a site, a building or a place uses. A screen adds nothing up by itself, so the same building is the same number everywhere.
 */
import { get } from './client';
import { isApi } from './session';
import { lazyAdapter } from './demo-load';

/** One period of some meters (kWh, kW for `now`). A number nobody knows is null. */
export interface EnergyTotal {
  /** The number a screen says. */
  total: number | null;
  /** `main`: what the meters at the top measured; where one has no number, the units behind it stand for it. `units`: the meters that feed no other, alone. */
  of: 'main' | 'units' | null;
  /** null while a main meter is not in the total. */
  main: number | null;
  units: number | null;
  /** total - units, only when `of` is `main`; it can be below zero. */
  gap: number | null;
  missing: number;
  units_missing: number;
  behind: number;
  /** A main meter was connected after the period began and measured less than the units behind it: they are in the total. */
  late?: boolean;
}
export interface EnergyTotals {
  reason: 'no_meters' | 'several_mains' | null;
  main_ids: string[];
  unit_ids: string[];
  now: EnergyTotal | null;
  today: EnergyTotal;
  /** Yesterday until this time of day, of the meters that made `today`. */
  yesterday: EnergyTotal;
  month: EnergyTotal;
}
export interface TotalsPoint {
  t: string;
  total: number | null;
}
/** What the units of one place used today. */
export interface TotalsArea {
  id: string;
  name: string | null;
  floor_id: string | null;
  floor_name: string | null;
  unit_kind: string | null;
  unit_label: string | null;
  today: number | null;
  missing: number;
}
export interface TotalsPage extends EnergyTotals {
  points: TotalsPoint[] | null;
  areas: TotalsArea[];
}
export interface TotalsAsk {
  building?: string | null;
  /** A place, by the key the meters page has in its address. */
  area?: string | null;
  from?: string;
  to?: string;
  by?: 'hour' | 'day';
}
export interface TotalsAdapter {
  totals(ask: TotalsAsk): Promise<TotalsPage>;
}

const http: TotalsAdapter = {
  totals(ask) {
    const p = new URLSearchParams(Object.entries(ask).filter((e): e is [string, string] => !!e[1]));
    return get<TotalsPage>(`energy/totals${p.size ? `?${p}` : ''}`);
  },
};
// without a backend the same rule runs here, fetched with the first question
const demo = lazyAdapter<TotalsAdapter>(() => import('../electricity/totals-mock').then((m) => m.demoTotals), {});
export const energyTotals = (ask: TotalsAsk = {}): Promise<TotalsPage> => (isApi() ? http : demo).totals(ask);
