/**
 * METER-TOTALS-2790 / ELEC-ONE-PLACE-2790: the sum of the electricity meters, worked out in one place - the server - and read by every screen that says
 * how much a site, a building or a place uses. A screen adds nothing up by itself, so the same building is the same number everywhere.
 */
import { get } from './client';
import { isApi } from './session';
import { lazyAdapter } from './demo-load';
import type * as Wire from './generated/wire-consumption';

/** One period of some meters (kWh; kW for `now`); its fields are explained where the server names them. */
export type EnergyTotal = Wire.EnergyTotal;
export type EnergyTotals = Wire.EnergyTotals;
/** What the units of one place used today. */
export type TotalsArea = Wire.EnergyTotalArea;
export type TotalsPoint = Pick<Wire.EnergyTotalPoint, 't' | 'total'>;
export interface TotalsPage extends EnergyTotals {
  /** The installation keeps these numbers of the whole building when a place is chosen (`as_set`). */
  whole_building?: boolean;
  points: TotalsPoint[] | null;
  areas: TotalsArea[];
}
export interface TotalsAsk {
  building?: string | null;
  /** A place, by the key the meters page has in its address. */
  area?: string | null;
  /** The page whose numbers may stay of the whole building when a place is chosen, as the settings say. */
  as_set?: 'true' | null;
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
