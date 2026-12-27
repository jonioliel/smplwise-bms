/**
 * METER-CONTROL-2780: what the meter control page reads and saves - the only module of the frontend that talks to `/api/v1/energy/control*`,
 * `/api/v1/energy/meter-tree` and `/api/v1/energy/measurements` (docs/changes/METER-CONTROL-SERVER-2780.md), and to the limits of the alerts in
 * `/api/v1/energy/settings`. The answers are the backend's response models as they are. Without a backend (static preview, design review) an
 * in-memory demo answers from src/electricity/control-mock.ts.
 */
import { ApiError, get, patch, put } from './client';
import { isApi } from './session';
import { lazy, lazyAdapter } from './demo-load';
import type * as Wire from './generated/wire-consumption';

export type MeterControl = Wire.MeterControl;
export type MeasurementList = Wire.MeasurementList;
export type PowerLines = Wire.PowerLines;
export type MeterHistory = Wire.MeterHistory;
export type MeterAlertList = Wire.MeterAlertList;
export type MeterTree = Wire.MeterTree;
export type MeterFeed = Wire.MeterFeed;

export interface HistoryAsk {
  meter_ids: readonly string[];
  key: Wire.MeterHistory['key'];
  /** The phases; none = the whole meter. */
  slots: readonly string[];
  range: 'hour' | 'day' | 'week' | 'month';
}
interface AlertsAsk {
  state: 'open' | 'ended';
  kind: string | null;
  limit: number;
  before: string | null;
}
/** The limits of the alerts, as the settings hold them (without the `energy.` of the key). */
export const LIMIT_KEYS = [
  'stale_after_minutes', // METER-SETTINGS-2790: the one time after which a meter is not reporting, everywhere
  'alert_voltage_nominal', 'alert_voltage_pct', 'alert_spread_pct', 'alert_spread_min_a', 'alert_pf_min_pct', 'alert_pf_min_kva', 'alert_gap_pct', 'alert_gap_min_kw',
  'alert_start_minutes', 'alert_end_minutes', 'alert_keep_months',
] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];
export interface LimitSettings {
  values: Record<LimitKey, number>;
  ranges: Record<LimitKey, readonly [number, number]>;
  editable: boolean;
}

/** METER-SUM-SETTINGS-2800: how a sum of meters is shown, and (OPERATOR-CUSTOMER-NAMES-2820) whose name a person who only watches sees; the first choice of each is what the screens do until somebody chooses. */
export const SUM_CHOICES = { unplaced_mains: ['units', 'dash'], place_sums: ['place', 'building'], viewer_names: ['name', 'number'] } as const;
export type SumKey = keyof typeof SUM_CHOICES;
export interface SumSettings {
  values: Record<SumKey, string>;
  editable: boolean;
}

/** The kinds a message can be sent of: a limit that is too low has none (METER-LEVEL-MEMORY-2800). */
type MessageKind = Exclude<Wire.MeterAlert['kind'], 'limit'>;
/** Of which kinds a message is sent too: the notification policy `meters.<kind>` of each. */
export type AlertMessages = Partial<Record<MessageKind, { enabled: boolean; revision: number }>>;

export interface ControlAdapter {
  control(building: string): Promise<MeterControl>;
  measured(): Promise<MeasurementList>;
  /** The load of every meter by quarter hour, yesterday and today. */
  lines(building: string): Promise<PowerLines>;
  history(ask: HistoryAsk): Promise<MeterHistory>;
  alerts(ask: AlertsAsk): Promise<MeterAlertList>;
  tree(): Promise<MeterTree>;
  saveTree(revision: number, items: readonly { meter_id: string; parent_id: string | null }[]): Promise<MeterTree>;
  limits(): Promise<LimitSettings>;
  saveLimits(values: Partial<Record<LimitKey, number>>): Promise<LimitSettings>;
  /** null: a server without these settings (an older one). */
  sums(): Promise<SumSettings | null>;
  saveSums(values: Partial<Record<SumKey, string>>): Promise<SumSettings | null>;
  /** null: this person does not manage notifications, or the server has no messages for meters. */
  messages(): Promise<AlertMessages | null>;
  saveMessage(kind: MessageKind, enabled: boolean, revision: number): Promise<{ enabled: boolean; revision: number }>;
}

const ask = (path: string, words: Record<string, string | null>): string => {
  const q = new URLSearchParams(Object.entries(words).filter((w): w is [string, string] => !!w[1]));
  return q.size ? `${path}?${q}` : path;
};
const NUMBER = (v: unknown): number => Number(v ?? NaN);
function limitsOf(w: Wire.EnergySettings): LimitSettings {
  const range = (k: string): readonly [number, number] => {
    const r = w.ranges?.[`energy.${k}`];
    return Array.isArray(r) ? [NUMBER(r[0]), NUMBER(r[1])] : [NUMBER(r?.min), NUMBER(r?.max)];
  };
  // a server without the limits (an older one) does not name them: the section says so instead of drawing empty fields
  if (w.values['energy.alert_voltage_nominal'] === undefined) throw new ApiError(501, { code: 'not_ready', user_message: '', retryable: false, correlation_id: '', details: {} });
  return {
    values: Object.fromEntries(LIMIT_KEYS.map((k) => [k, NUMBER(w.values[`energy.${k}`])])) as LimitSettings['values'],
    ranges: Object.fromEntries(LIMIT_KEYS.map((k) => [k, range(k)])) as LimitSettings['ranges'],
    editable: LIMIT_KEYS.every((k) => !!w.editable?.[`energy.${k}`]),
  };
}
const SUM_KEYS = Object.keys(SUM_CHOICES) as SumKey[];
function sumsOf(w: Wire.EnergySettings): SumSettings | null {
  if (SUM_KEYS.some((k) => typeof w.values[`energy.${k}`] !== 'string')) return null;
  return { values: Object.fromEntries(SUM_KEYS.map((k) => [k, w.values[`energy.${k}`]])) as SumSettings['values'], editable: SUM_KEYS.every((k) => !!w.editable?.[`energy.${k}`]) };
}

/** The notification source of a kind of alert. */
const SOURCE = 'meters.';
interface Policy {
  source: string;
  enabled: boolean;
  revision: number;
}

const save = (values: Partial<Record<LimitKey | SumKey, number | string>>): Promise<Wire.EnergySettings> =>
  patch<Wire.EnergySettings>('energy/settings', Object.fromEntries(Object.entries(values).map(([k, v]) => [`energy.${k}`, v])));

const http: ControlAdapter = {
  control: (building) => get<MeterControl>(ask('energy/control', { building })),
  measured: () => get<MeasurementList>('energy/measurements'),
  lines: (building) => get<PowerLines>(ask('energy/control/lines', { hours: '48', building })),
  history: (a) => get<MeterHistory>(ask('energy/control/history', { meter_ids: a.meter_ids.join(','), key: a.key, slots: a.slots.join(','), range: a.range })),
  alerts: (a) => get<MeterAlertList>(ask('energy/control/alerts', { state: a.state, kind: a.kind, limit: String(a.limit), before: a.before })),
  tree: () => get<MeterTree>('energy/meter-tree'),
  saveTree: (revision, items) => put<MeterTree>('energy/meter-tree', { revision, items }),
  limits: async () => limitsOf(await get<Wire.EnergySettings>('energy/settings')),
  messages: async () => {
    try {
      const { policies } = await get<{ policies: Policy[] }>('notify/policies');
      const mine = policies.filter((p) => p.source.startsWith(SOURCE));
      return mine.length ? Object.fromEntries(mine.map((p) => [p.source.slice(SOURCE.length), { enabled: p.enabled, revision: p.revision }])) : null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) return null;
      throw err;
    }
  },
  saveMessage: async (kind, enabled, revision) => {
    const p = await put<Policy>(`notify/policies/${SOURCE}${kind}`, { enabled, base_revision: revision });
    return { enabled: p.enabled, revision: p.revision };
  },
  saveLimits: async (values) => limitsOf(await save(values)),
  sums: async () => sumsOf(await get<Wire.EnergySettings>('energy/settings')),
  saveSums: async (values) => sumsOf(await save(values)),
};

const store = lazy(() => import('../electricity/control-mock'));
const demo = lazyAdapter<ControlAdapter>(async () => (await store()).demoControl(), {});

export const controlApi = (): ControlAdapter => (isApi() ? http : demo);

/** The server of this installation does not answer for the meter control page yet: nothing is broken, and nothing is drawn as if it was. */
export const notReady = (e: unknown): boolean => e instanceof ApiError && e.status === 501;
