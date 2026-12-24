/**
 * VIRTUAL-METER-UI-2810: a virtual meter is a sum of meters with a name - the only module of the frontend that talks to
 * `/api/v1/energy/virtual-meters*` (docs/changes/VIRTUAL-METER-2810.md, ELECTRICITY_INTERFACES.md section 3.9). The answers are the backend's response
 * models as they are; the server works out every number and says who is missing from it. Without a backend (static preview, design review) an
 * in-memory demo answers from src/electricity/virtual-mock.ts.
 */
import { ApiError, del, get, patch, path, post, query } from './client';
import { isApi } from './session';
import { lazy, lazyAdapter } from './demo-load';
import type * as Wire from './generated/wire-consumption';

export type VirtualItem = Wire.VirtualMeterItem;
export type VirtualOne = Wire.VirtualMeter;
export type VirtualList = Wire.VirtualMeterList;
export type VirtualCheck = Wire.VirtualCheck;
export type VirtualOffer = Wire.VirtualOffer;
export type VirtualLines = Wire.VirtualLines;
export type VirtualHistory = Wire.VirtualHistory;
export type VirtualSum = Wire.VirtualSum;
export type VirtualNow = Wire.VirtualNow;
export type VirtualMissing = Wire.VirtualMissing;
export type VirtualTerm = Wire.VirtualTerm;
export type VirtualOverlap = Wire.VirtualOverlap;
type Side = Wire.VirtualMissing['side'];

/** The meters of a sum: the ones that are added and the ones that are subtracted, or the formula of an account as it is. */
export type VirtualMeters = { add: readonly string[]; subtract: readonly string[] } | { formula: { ast: unknown } };
type PlaceIds = { building_id: string; floor_id: string | null };
export type VirtualBody = VirtualMeters & { name: string; place: PlaceIds | null; source?: Wire.VirtualSource | null };
/** What is not named stays as it is. */
export type VirtualChange = { revision: number; name?: string; place?: PlaceIds | null; leave_out?: readonly string[] } & Partial<{ add: readonly string[]; subtract: readonly string[] }>;
export type VirtualAsk =
  | { key: 'power'; range: 'hour' | 'day' | 'week' | 'month' }
  | { key: 'energy'; by: 'hour' | 'day'; from: string; to: string };

export interface VirtualAdapter {
  /** All of them, or only those that hold one meter. */
  list(meterId?: string): Promise<VirtualList>;
  one(id: string): Promise<VirtualOne>;
  /** The load of each by quarter hour, yesterday and today. */
  lines(): Promise<VirtualLines>;
  offers(): Promise<Wire.VirtualOffers>;
  check(id: string | null, meters: VirtualMeters): Promise<VirtualCheck>;
  create(body: VirtualBody): Promise<VirtualOne>;
  change(id: string, body: VirtualChange): Promise<VirtualOne>;
  remove(id: string, revision: number): Promise<void>;
  history(id: string, ask: VirtualAsk): Promise<VirtualHistory>;
}

const ROOT = 'energy/virtual-meters';
const http: VirtualAdapter = {
  list: (meterId) => get<VirtualList>(`${ROOT}${query({ meter_id: meterId })}`),
  one: (id) => get<VirtualOne>(path`energy/virtual-meters/${id}`),
  lines: () => get<VirtualLines>(`${ROOT}/lines${query({ hours: 48 })}`),
  offers: () => get<Wire.VirtualOffers>(`${ROOT}/offers`),
  check: (id, meters) => post<VirtualCheck>(`${ROOT}/check`, { id, ...meters }),
  create: (body) => post<VirtualOne>(ROOT, body),
  change: (id, body) => patch<VirtualOne>(path`energy/virtual-meters/${id}`, body),
  remove: (id, revision) => del(`${path`energy/virtual-meters/${id}`}${query({ revision })}`),
  history: (id, ask) => get<VirtualHistory>(`${path`energy/virtual-meters/${id}/history`}${query({ ...ask })}`),
};

const store = lazy(() => import('../electricity/virtual-mock'));
const demo = lazyAdapter<VirtualAdapter>(async () => (await store()).demoVirtual, {});

export const virtualApi = (): VirtualAdapter => (isApi() ? http : demo);

/** Its id tells it from a meter wherever the two stand together: an address, a comparison, a list. */
export const isVirtual = (id: string | null | undefined): boolean => !!id?.startsWith('vm-');
/** A server from before the virtual meters does not know the address: there are none, and nothing is broken. */
export const noVirtual = (e: unknown): boolean => e instanceof ApiError && [404, 501].includes(e.status);
/** The code of a refusal, for the field it belongs to. */
export const refusal = (e: unknown): string => (e instanceof ApiError ? e.code : '');
/** The factor of a meter with the sign of its side. */
export const signOf = (side: Side): 1 | -1 => (side === 'add' ? 1 : -1);
