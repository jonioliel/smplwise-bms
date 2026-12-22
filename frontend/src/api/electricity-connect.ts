/**
 * METERS-EASY-CONNECT-2780: finding the meters among the synchronised devices and connecting several at once - the only module of the
 * frontend that talks to `/api/v1/energy/connect*` (docs/architecture/ELECTRICITY_INTERFACES.md section 3.6). The answers are the
 * backend's response models (wire/energy_connect.py) as they are; codes, not texts: the words are in src/electricity/connect-words.ts.
 * Without a backend (static preview, design review) an in-memory demo answers from src/electricity/connect-mock.ts.
 */
import { get, post } from './client';
import { isApi } from './session';
import { lazy, lazyAdapter } from './demo-load';
import { partsOf, savedInParts } from '../electricity/connect-logic';
import type * as Wire from './generated/wire-consumption';

export type FoundMeter = Wire.FoundMeter;
export type FoundMeters = Wire.FoundMeters;
export type ConnectPlaces = Wire.ConnectPlaces;
export type ConnectCheck = Wire.ConnectCheck;
export type ConnectResults = Wire.ConnectResults;
export type ClockMeter = Wire.ClockMeter;
export type MeterPlace = Wire.MeterPlace;
export type LinkState = Wire.MeterLink['state'];

/** One meter of the check and of the save. `sensors` is left out: the server takes the measurements it found on the meter's device. */
export interface ConnectItem {
  ref: string;
  medium: FoundMeter['medium'];
  name: string;
  floor_id: string | null;
  unit_id: string | null;
  ratio: number;
  main: boolean;
  accept_no_reading: boolean;
  /** the reading of the check the person approved (the sensor's own text) */
  seen: string | null;
}

export interface ConnectAdapter {
  found(): Promise<FoundMeters>;
  places(): Promise<ConnectPlaces>;
  check(items: ConnectItem[]): Promise<ConnectCheck[]>;
  save(items: ConnectItem[]): Promise<ConnectResults>;
  /** Meters connected earlier get the reading clock of their device; answers how many got it. */
  addClocks(meterIds: string[]): Promise<number>;
}

/** The most meters the server takes in one request (routers/energy_connect.MAX_ITEMS); a larger site goes in a few. */
const MOST = 200;

const http: ConnectAdapter = {
  found: () => get<FoundMeters>('energy/connect'),
  places: () => get<ConnectPlaces>('energy/connect/places'),
  check: async (items) => {
    const out: ConnectCheck[] = [];
    for (const part of partsOf(items, MOST)) out.push(...(await post<Wire.ConnectChecks>('energy/connect/check', { items: part })).items);
    return out;
  },
  save: (items) => savedInParts(partsOf(items, MOST), (part) => post<ConnectResults>('energy/connect', { items: part })),
  addClocks: async (meterIds) => {
    let n = 0;
    for (const part of partsOf(meterIds, MOST)) n += (await post<Wire.ClockResults>('energy/connect/clocks', { meter_ids: part })).completed;
    return n;
  },
};

const fixtures = lazy(() => import('../electricity/connect-mock'));
const demo = lazyAdapter<ConnectAdapter>(async () => (await fixtures()).demoConnect, {});

const connectApi = (): ConnectAdapter => (isApi() ? http : demo);

export const foundMeters = () => connectApi().found();
export const connectPlaces = () => connectApi().places();
export const checkConnect = (items: ConnectItem[]) => connectApi().check(items);
export const saveConnect = (items: ConnectItem[]) => connectApi().save(items);
export const addClocks = (meterIds: string[]) => connectApi().addClocks(meterIds);
