/**
 * CR-WATER78 slices 1 and 2: the ONE module that talks to the water meters API (`/api/v1/infra/water/...`): meters, candidates, series,
 * consumption (+ CSV), manual readings, the alert log (ack, snooze), the leak rules / snooze settings. Billing lives in water-billing.ts.
 * Wire contract: smplwise_vms/backend/smplwise/routers/water.py. Volumes travel in litres (`*_l`); the screens show m³ with three decimals.
 *
 * Without a backend (`!isApi()`) the reads answer empty lists - the pages show their empty states, never invented data.
 */
import { apiBlob, del, get, GET_DEADLINE_MS, LATE_MS, patch, post, put, type CallOptions } from './client';
import { dispositionName, saveBlob } from './download';
import { isApi } from './session';
import type { SnoozeSettings } from './water-billing';
import { tr } from '../i18n/msg/api-electricity';
import type * as Wire from './generated/wire-consumption';
import type { SubAreaRef } from './sub-areas';
import { spotOf, subAreaOf } from '../electricity/unit-name';
import { zonedInstant, zonedParts } from '../water/zone-time';

/* The wire shapes are the backend's response models (smplwise_vms/backend/smplwise/wire/water.py), generated into
 * ./generated/wire-consumption.ts: a change of the contract is a compile error here and in the screens (code review 07:F8 step 2). */
export type MeterKind = Wire.WaterMeter['kind'];
export type MeterState = Wire.WaterMeter['state'];

/** A meter as the list answers it; `source_ref` and `rules` (its own leak-rule overrides) for water.manage only. */
export type Meter = Omit<Wire.WaterMeter, 'epochs' | 'warning'>;
export type Epoch = Wire.WaterEpoch;
export interface MeterDetail extends Meter {
  epochs: Epoch[];
}
export type Candidate = Wire.WaterCandidate;
/** The reads answer this shape without a backend too (an empty range), so the display total and the unit are not required here. */
export type Consumption = Pick<Wire.WaterConsumption, 'from' | 'to' | 'items' | 'total_litres' | 'previous_total_litres' | 'bucket' | 'series'>;

export type EventKind = Wire.WaterEvent['kind'];
export type WaterEvent = Wire.WaterEvent;
export type EventsSummary = Wire.WaterEventsKpi;
type EventsPage = { items: WaterEvent[]; summary: EventsSummary; next_cursor: string | null };
/** UTIL-FOLLOWUPS-2580: the water settings (`water.*` keys) - GET / PUT infra/water/settings; each key has its own permission. */
export type WaterSettingsWire = Wire.WaterSettings;
export const ALERT_LOG_RETENTION = 'water.alert_log_retention_days';
/** WATER-CLIMB-WARN-2810: true - an automatic bill with a large doubtful climb stays a draft; false - it is issued. */
export const HOLD_CLIMB = 'water.auto_bill_hold_climb';
/** WATER-PART-MEASURED-HOLD-2830: true - an automatic bill with a meter that was measured for a part of the period stays a draft; false - it is issued. */
export const HOLD_PART = 'water.auto_bill_hold_part_measured';
/** METER-CATCH-UP-HOLD-2820: a bill with a completion waits for a person; its note is on the customer's bill. */
export const HOLD_CATCH_UP = 'water.auto_bill_hold_catch_up';
export const TELL_CATCH_UP = 'water.bill_tell_catch_up';
/** BILL-SUBTRACTED-SILENT-2820: the customer reads that a meter which his bill subtracts did not report. */
export const TELL_SILENT = 'water.bill_tell_silent_meter';

/** The leak rules the screens read (the night window and the night-flow thresholds are always there; the other rules when the server sent them). */
export type LeakRules = Pick<Wire.WaterRules, 'night_from' | 'night_to' | 'night_min_lph' | 'night_min_intervals'> & Partial<Wire.WaterRules>;

export type AlertsConfig = Pick<Wire.WaterAlerts, 'snooze_limits' | 'row_version' | 'can_edit'> & { rules: LeakRules; snooze: SnoozeSettings };

export type ManualReading = Wire.WaterManualReading;
type SeriesItem = Wire.WaterSeriesPoint;

const W = 'infra/water/';
const qs = (o: Record<string, string | number | boolean | undefined>): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** The installation default night window (owner Q8), used when the viewer may not read the rules. */
export const DEFAULT_RULES: LeakRules = { night_from: '01:00', night_to: '05:00', night_min_lph: 6, night_min_intervals: 8 };
export const DEFAULT_SNOOZE: SnoozeSettings = { durations: [15, 60, 240, 1440], default: 60, max: 10080 };

/** FE5-06: the alert kinds that colour a day red on the usage chart (the same pair as `LEAK_KINDS` of water/ui.ts) and the route's largest page. */
export const LEAK_EVENT_KINDS = ['night_flow', 'burst'] as const;
const EVENTS_MAX = 1000;

/** METERS-RATIO-2790: the floor a meter was given comes before the floor of its device's area, as in electricity; a floor of the same name that
 * the devices of other meters are on is the same one, so the areas tree shows it once. */
function onFloors<T extends Pick<Meter, 'floor_id' | 'floor_name' | 'place'>>(meters: T[]): T[] {
  const known = new Map(meters.filter((m) => m.floor_id && m.floor_name).map((m) => [m.floor_name, m.floor_id]));
  return meters.map((m) => (m.place ? { ...m, floor_id: m.place.home_floor_id ?? known.get(m.place.floor_name) ?? `place:${m.place.floor_id}`, floor_name: m.place.floor_name } : m));
}

export const water = {
  /** `anew`: a read of its own, that does not join one of the same address which may be stuck. */
  listMeters: async (anew = false): Promise<Meter[]> => (isApi() ? onFloors((await get<Wire.WaterMeterList>(`${W}meters`, anew ? { timeoutMs: GET_DEADLINE_MS } : undefined)).items) : []),
  meter: async (id: string) => onFloors([await get<MeterDetail>(`${W}meters/${encodeURIComponent(id)}`)])[0],
  candidates: async (q = ''): Promise<Candidate[]> => (isApi() ? (await get<Wire.WaterCandidateList>(`${W}candidates${qs({ q, include_rejected: true })}`)).items : []),
  createMeter: (body: { source_ref: string; display_name?: string; kind?: MeterKind }) => post<MeterDetail & { warning: string | null }>(`${W}meters`, body),
  /** METERS-RATIO-REST-2810: the floors and the units a meter can be put on; a place is the two ids together (both null = no place). */
  places: () => get<Wire.ConnectPlaces>(`${W}places`),
  patchMeter: (m: Pick<Meter, 'id' | 'revision'>, body: Partial<Pick<Meter, 'display_name' | 'kind' | 'area_id' | 'max_flow_lph'>> & { status?: 'active' | 'paused'; floor_id?: string | null; unit_id?: string | null }) =>
    patch<MeterDetail>(`${W}meters/${encodeURIComponent(m.id)}`, { revision: m.revision, ...body }),
  retireMeter: (m: Pick<Meter, 'id' | 'revision'>) => del(`${W}meters/${encodeURIComponent(m.id)}${qs({ revision: m.revision })}`),
  replaceMeter: (m: Pick<Meter, 'id' | 'revision'>, body: { old_final_reading_l?: number; new_start_reading_l?: number; note?: string; confirm?: boolean; seen?: string[] }) =>
    post<MeterDetail>(`${W}meters/${encodeURIComponent(m.id)}/replace`, { revision: m.revision, ...body }),
  /** FIX-UTIL3-2571 (CU3-03): what the replacement would do - the volume the final reading adds, the warnings - nothing is saved. */
  previewReplace: (m: Pick<Meter, 'id' | 'revision'>, body: { old_final_reading_l?: number; new_start_reading_l?: number }) =>
    post<Wire.WaterReplacePreview>(`${W}meters/${encodeURIComponent(m.id)}/replace/preview`, { revision: m.revision, ...body }),
  series: async (id: string, bucket: '15m' | '1h' | '1d', from: string, to: string, opts?: CallOptions): Promise<SeriesItem[]> =>
    isApi() ? (await get<Wire.WaterSeries>(`${W}meters/${encodeURIComponent(id)}/series${qs({ from, to, bucket })}`, opts)).items : [],
  /** METER-GAP-CAUGHT-UP-2820: with the gaps after which the meter caught up; the server looks for them only here. */
  use: async (id: string, bucket: '15m' | '1h' | '1d', from: string, to: string): Promise<Pick<Wire.WaterSeries, 'items' | 'gaps'>> =>
    isApi() ? get<Wire.WaterSeries>(`${W}meters/${encodeURIComponent(id)}/series${qs({ from, to, bucket, gaps: 'true' })}`) : { items: [] },
  consumption: async (from: string, to: string, bucket?: '1h' | '1d'): Promise<Consumption> =>
    isApi() ? get<Consumption>(`${W}consumption${qs({ from, to, bucket })}`) : { from, to, items: [], total_litres: null, previous_total_litres: null, series: [] },
  /** FE5-04 (FE5-2580): the usage CSV through the request layer (`apiBlob`: the session refresh and retry of the remote channel, the server clock,
   * an ApiError with the server's sentence for a 401 / 403 / 429 / module off) - never a bare link. Resolves with the name it saved. */
  downloadConsumptionCsv: async (from: string, to: string, lang: 'he' | 'en'): Promise<string> => {
    const { blob, headers } = await apiBlob(`${W}consumption.csv${qs({ from, to, lang })}`);
    const name = dispositionName(headers.get('Content-Disposition'), 'water-consumption.csv');
    saveBlob(blob, name);
    return name;
  },
  /** EXPORTS-CUT-SILENT-2820: every alert of the log's filter, as a file. */
  downloadEventsCsv: async (state: 'open' | 'all', lang: 'he' | 'en'): Promise<void> => {
    const { blob, headers } = await apiBlob(`${W}events.csv${qs({ state, lang })}`);
    saveBlob(blob, dispositionName(headers.get('Content-Disposition'), 'water-alerts.csv'));
  },
  manualReadings: async (id: string): Promise<ManualReading[]> => (isApi() ? (await get<Wire.WaterManualReadings>(`${W}meters/${encodeURIComponent(id)}/manual-readings`)).items : []),
  addManual: (id: string, body: { read_at: string; value: string; unit: 'L' | 'm3'; note?: string; dry_run?: boolean; corrected_bill?: boolean }) =>
    post<Wire.WaterManualReadingResult>(`${W}meters/${encodeURIComponent(id)}/manual-readings`, body),
  undoManual: (id: string, readingId: string) => post<ManualReading>(`${W}meters/${encodeURIComponent(id)}/manual-readings/${encodeURIComponent(readingId)}/undo`, {}),
  /** UTIL-FOLLOWUPS-2580 (review CU2-27 b): one page of the log - `limit` rows (server default 200, at most 1000) older than `before`
   * (the previous page's `next_cursor`); `next_cursor` is null on the last page. `kind` narrows to one alert kind (FE5-06). */
  events: async (state: 'open' | 'all', meterId?: string, page: { kind?: Exclude<EventKind, 'health'>; limit?: number; before?: string | null } = {}, opts?: CallOptions): Promise<EventsPage> => {
    if (!isApi()) return { items: [], summary: { open: 0, acked: 0, last_7d: 0, open_leaks: 0, snoozed: 0, closed_7d: 0 }, next_cursor: null };
    const r = await get<Wire.WaterEvents>(`${W}events${qs({ state, meter_id: meterId, kind: page.kind, limit: page.limit, before: page.before ?? undefined })}`, opts);
    if (!meterId) setOpenAlertCount(r.summary.open);
    return { ...r, next_cursor: r.next_cursor ?? null };
  },
  /** FE5-06 (FE5-2580): the leak alerts (a night flow, a burst) of every state, asked BY KIND with the route's largest page - the plain
   * `events('all')` answers the newest 200 rows of every kind, which a week of offline / abnormal rows fills on a big site. Newest first. */
  leakEvents: async (): Promise<{ items: WaterEvent[] }> => {
    const parts = await Promise.all(LEAK_EVENT_KINDS.map((kind) => water.events('all', undefined, { kind, limit: EVENTS_MAX })));
    return { items: parts.flatMap((p) => p.items).sort((a, b) => (a.opened_at < b.opened_at ? 1 : a.opened_at > b.opened_at ? -1 : 0)) };
  },
  ack: (id: string) => post<WaterEvent>(`${W}events/${encodeURIComponent(id)}/ack`, {}),
  snooze: (id: string, minutes?: number) => post<WaterEvent>(`${W}events/${encodeURIComponent(id)}/snooze`, minutes === undefined ? {} : { minutes }),
  unsnooze: (id: string) => del(`${W}events/${encodeURIComponent(id)}/snooze`),
  /** UTIL-FOLLOWUPS-2580: the module settings (values, which keys this user may edit, their ranges); null without a backend. */
  settings: async (): Promise<WaterSettingsWire | null> => (isApi() ? get<WaterSettingsWire>(`${W}settings`) : null),
  saveSettings: (values: Record<string, number | boolean>) => put<WaterSettingsWire>(`${W}settings`, values),
  /** water.manage reads (403 otherwise): the rules and the snooze settings. */
  alerts: async (opts?: CallOptions): Promise<AlertsConfig | null> => (isApi() ? get<AlertsConfig>(`${W}alerts`, opts) : { rules: DEFAULT_RULES, snooze: DEFAULT_SNOOZE, snooze_limits: { min: 5, max: 43200, count: 12 }, row_version: 0, can_edit: true }),
  saveSnooze: (snooze: SnoozeSettings, rowVersion?: number) => put<AlertsConfig>(`${W}alerts`, { snooze, row_version: rowVersion }),
};

// ---------------------------------------------------------------- the open-alert count of the page row ("התראות (n)")

let openCount = 0;
const countListeners = new Set<(n: number) => void>();
export const openAlertCount = (): number => openCount;
function setOpenAlertCount(n: number): void {
  if (n === openCount) return;
  openCount = n;
  for (const l of countListeners) l(n);
}
export function onOpenAlertCount(fn: (n: number) => void): () => void {
  countListeners.add(fn);
  return () => countListeners.delete(fn);
}

// ---------------------------------------------------------------- the rules any viewer sees (the default window without water.manage)

let rulesCache: { at: number; cfg: AlertsConfig | null } | null = null;
/** The alert settings when readable (water.manage), else null; cached a minute. */
export async function readableAlerts(force = false): Promise<AlertsConfig | null> {
  if (!force && rulesCache && Date.now() - rulesCache.at < 60_000) return rulesCache.cfg;
  let cfg: AlertsConfig | null = null;
  try {
    cfg = await water.alerts({ timeoutMs: LATE_MS });
  } catch {
    cfg = null;
  }
  rulesCache = { at: Date.now(), cfg };
  return cfg;
}

// ---------------------------------------------------------------- night flow ("ספיקת לילה", litres per hour)

const hm = (s: string): number => {
  const [h, m] = s.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** FIX-FE4-2572 (FE4-08): the night window of the leak rule. */
export type NightWindow = Pick<LeakRules, 'night_from' | 'night_to'>;

/** FIX-FE4-2572 (FE4-08): the night window a viewer is shown - the stored rules when the viewer may read them (water.manage), else the
 * window GET infra/water/status names (`night_from` / `night_to`), else null: never the built-in 01:00-05:00 as if it were the
 * installation's (the server's rule runs on the stored window). */
export function viewerNight(cfg: Pick<AlertsConfig, 'rules'> | null, statusNight: NightWindow | null): NightWindow | null {
  if (cfg) return { night_from: cfg.rules.night_from, night_to: cfg.rules.night_to };
  return statusNight;
}

const BROWSER_ZONE = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

/** The last completed (or running) night window as two instants: today's when it has started, else the one that started yesterday.
 * FIX-FE4-2572 (FE4-03): in `zone` - the installation's (water/access.ts `waterZone`), the browser's when none is given. A window across
 * midnight (22:00-05:00) at 03:00 is the running one that started yesterday at 22:00 (it was read as today's 22:00, after now). */
export function lastNightWindow(rules: NightWindow, now = new Date(), zone: string = BROWSER_ZONE()): { from: Date; to: Date } {
  const f = hm(rules.night_from);
  const t = hm(rules.night_to);
  const p = zonedParts(now, zone);
  const day = { y: p.y, mo: p.mo, d: p.h * 60 + p.mi < f ? p.d - 1 : p.d };
  const from = zonedInstant({ ...day, h: Math.floor(f / 60), mi: f % 60 }, zone);
  const to = zonedInstant({ ...day, d: day.d + (t <= f ? 1 : 0), h: Math.floor(t / 60), mi: t % 60 }, zone);
  return { from, to: to > now ? now : to };
}

/** The days a range has lasted so far, the running day as its fraction (FIX-CU5-2573, review CU5-09: the daily average of "7 days" at 09:00
 * is 6 whole days + 0.375, not 7); at least one hour, so a range read just after midnight is not divided by almost nothing. */
export function elapsedDays(b: { from: Date; to: Date }): number {
  return Math.max(1 / 24, (b.to.getTime() - b.from.getTime()) / 86_400_000);
}

/** The lowest hourly flow inside a night window (litres per hour), or null without readings. */
export function nightFloor(items: Pick<SeriesItem, 'start' | 'end' | 'litres'>[]): number | null {
  const v = items.map((i) => i.litres).filter((x): x is number => x !== null && x !== undefined);
  return v.length ? Math.round(Math.min(...v) * 10) / 10 : null;
}

/** Whether the night rule is off for the meter: an irrigation meter by default (owner Q9), or its own override. */
export function nightRuleOff(m: Pick<Meter, 'kind' | 'rules'>): boolean {
  const own = m.rules?.night_rule;
  if (typeof own === 'boolean') return !own;
  return m.kind === 'irrigation';
}

const nightCache = new Map<string, { at: number; v: number | null }>();
/** The night flow of each meter (litres per hour; 'off' for a meter whose night rule is off). One series read per meter, cached 10 minutes. A meter
 * whose series did not load is not in the answer (unless it was read before, for the same night): null is "no number". */
export async function nightFlows(meters: Meter[], rules: NightWindow | null, zone?: string): Promise<Record<string, number | null | 'off'>> {
  const out: Record<string, number | null | 'off'> = {};
  if (!rules) {
    // FIX-FE4-2572 (FE4-08): the window is not known to this viewer - no figure is computed for a window that may not be the stored one
    for (const m of meters) out[m.id] = nightRuleOff(m) ? 'off' : null;
    return out;
  }
  const w = lastNightWindow(rules, new Date(), zone);
  await Promise.all(
    meters.map(async (m) => {
      if (nightRuleOff(m)) return void (out[m.id] = 'off');
      if (m.status === 'retired' || m.value_l === null) return void (out[m.id] = null);
      const key = `${m.id}|${w.from.getTime()}`; // another window (rules or zone) is another figure
      const hit = nightCache.get(key);
      if (hit && Date.now() - hit.at < 600_000) return void (out[m.id] = hit.v);
      try {
        const v = nightFloor(await water.series(m.id, '1h', w.from.toISOString(), w.to.toISOString(), { timeoutMs: LATE_MS }));
        nightCache.set(key, { at: Date.now(), v });
        out[m.id] = v;
      } catch {
        if (hit) out[m.id] = hit.v; // of this same night, read more than ten minutes ago
      }
    }),
  );
  return out;
}

// ---------------------------------------------------------------- the areas tree (floors and areas with counts), as electricity's

export interface AreaNode {
  floor_id: string;
  name: string;
  count: number;
  areas: { area_id: string; name: string; count: number; sub?: SubAreaRef }[];
}

/** The tree's key of where a meter is: its unit, the shared meters of its floor, or its device's area ('_none' for a meter without one). */
export const areaKey = (m: Pick<Meter, 'area_id' | 'area_name' | 'place'>): string => spotOf(m).id ?? '_none';

export function buildWaterAreaTree(meters: Meter[], noFloor = tr('ללא קומה'), noArea = tr('ללא אזור')): AreaNode[] {
  const floors = new Map<string, AreaNode>();
  for (const m of meters) {
    const fid = m.floor_id ?? '';
    const f = floors.get(fid) ?? { floor_id: fid, name: m.floor_name ?? noFloor, count: 0, areas: [] };
    f.count++;
    const aid = areaKey(m);
    const a = f.areas.find((x) => x.area_id === aid);
    if (a) a.count++;
    else {
      const sub = subAreaOf(m);
      f.areas.push({ area_id: aid, name: spotOf(m).name ?? noArea, count: 1, ...(sub ? { sub } : {}) });
    }
    floors.set(fid, f);
  }
  return [...floors.values()];
}
