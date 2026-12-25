/**
 * CR-023 electricity module, meters and retention: the ONLY module of the frontend that talks to the meters endpoints (`/api/v1/energy/...`,
 * docs/architecture/ELECTRICITY_INTERFACES.md section 3, owned by pilot/elec-server). With a backend the HTTP adapter calls the routes and maps the wire
 * shapes to the screen types below; without one (static preview, design review) an in-memory demo answers from src/electricity/fixtures.ts.
 * A change of the real contract is a change of the `wire*` mappers and the paths in THIS file (and tests/electricity-mocks.ts, which speaks the wire).
 *
 * Energy is kWh here. Money never appears in these types.
 */
import { ApiError, del, get, patch, post } from './client';
import { isApi } from './session';
import { getDevicesTree } from './devices';
import { lazy, lazyAdapter } from './demo-load';
import { spotOf } from '../electricity/unit-name';
import { tr } from '../i18n/msg/api-electricity';
import type * as Wire from './generated/wire-consumption';
import type { BuildingFilterMeta } from '../components/building-filter-logic';

/** MULTI-BUILDING-NEXT-2500: the building filter of the last meters list read (null = none: one building, the switch off, the demo). */
let lastBuildingFilter: BuildingFilterMeta | null = null;

/** reporting = מדווח, stale = לא מדווח (no reading within `energy.stale_after_minutes`), paused = מושהה. */
export type MeterStatus = 'reporting' | 'stale' | 'paused';

export interface Meter {
  id: string;
  /** The operator's name for the meter (editable); never an entity id. */
  name: string;
  area_id: string | null;
  area_name: string | null;
  /** The device the sensor belongs to, as the platform shows it (the user's device name, else its own); null = the sensor has no device. */
  device_id: string | null;
  device_name: string | null;
  /** The sensor's own name (the registered `name` may be the operator's own). */
  entity_name: string | null;
  /** The floor of the area (from the devices tree; the meters endpoint has none). null = unknown. */
  floor_id: string | null;
  floor_name: string | null;
  status: MeterStatus;
  reading_kwh: number | null;
  /** METER-REPLACE-START-2800 (the detail only): what the source shows now, on the face of the meter, when it is not a number of this meter any more. */
  new_meter_kwh?: number | null;
  last_report_at: string | null;
  today_kwh: number | null;
  /** Month to date (from /energy/consumption); null when that read failed. */
  month_kwh: number | null;
  /** Names of the accounts that use the meter (the detail only). */
  accounts: string[];
  /** How many accounts use it, when the server says (list); null = not known, the column is not drawn. */
  accounts_count: number | null;
  revision: number;
  /** MULTI-BUILDING-NEXT-2500: the buildings the meter's area serves (only on a multi-building site whose meters sit in two or more). */
  buildings?: string[];
  /** METERS-EASY-CONNECT-2780: a main / feeder meter - it measures the meters behind it too, so no total counts it beside them. */
  main?: boolean;
  /** The place the person gave the meter (a floor, or a unit on it); null = none. */
  place?: Wire.MeterPlace | null;
  /** The transformer ratio every reading is multiplied by (1 = none). */
  ratio?: number;
  /** METER-SETTINGS-2790: the meter's own minutes until it is not reporting; null = as all the meters. */
  silent_after?: number | null;
  /** METER-REPLAY-2820: the last numbers are probably old and count nothing yet; it is decided by then at the latest. */
  waits_until?: string | null;
  /** METER-LIMIT-FIELD-2800: the most the meter can measure, kW; a reading above it waits for the next one. */
  max_kw?: number;
}

export interface MeterEpoch {
  started_at: string;
  ended_at: string | null;
  start_reading_kwh: number | null;
  reason: 'install' | 'reset' | 'replace' | 'source_change';
  note: string;
}

export interface MeterDetail extends Meter {
  epochs: MeterEpoch[];
}

type CandidateVerdict = 'ok' | 'warn' | 'rejected';
/** kw = power sensor, unit = another unit, measurement = instantaneous value, total = daily / two-way counter (warning),
 * returned = energy returned to the grid, duplicate_device = same device already used (warning), not_sensor = another domain, other = see the message. */
type CandidateReason = 'kw' | 'unit' | 'measurement' | 'total' | 'returned' | 'duplicate_device' | 'not_sensor' | 'other';

export interface MeterCandidate {
  /** The source reference (the infrastructure sensor); what POST /energy/meters takes as `source_ref`. */
  entity_id: string;
  name: string;
  /** The device the sensor belongs to (the user's device name, else its own); null = no device. */
  device_id: string | null;
  device_name: string | null;
  /** The sensor's own name. */
  entity_name: string | null;
  area_id: string | null;
  area_name: string | null;
  floor_name: string | null;
  /** The current value with its unit as the infrastructure reports it ("14.2 kW"). */
  value: string | null;
  verdict: CandidateVerdict;
  reason_code: CandidateReason | null;
  /** The server's operator-language sentence for the verdict; the screen falls back to REASON_TEXT. */
  message: string | null;
  already_added: boolean;
}

export interface SeriesPoint {
  t: string;
  kwh: number;
  /** METER-GAP-CAUGHT-UP-2820: a day that is a share of a gap, or has the whole of one */
  gap?: Wire.EnergySeriesPoint['gap'];
}
/** METER-GAP-CAUGHT-UP-2820: the points, and the days in which the meter was not read before it caught up. */
interface MeterUse {
  points: SeriesPoint[];
  gaps: Wire.MeterCaughtUp[];
}
export type SeriesStep = '15m' | '1h' | '1d';

export type RetentionKey = 'raw_retention_days' | 'interval_retention_months' | 'measure_detail_days' | 'measure_summary_months' | 'bill_retention_years' | 'draft_retention_days';
export type RetentionPatch = Partial<Record<RetentionKey, number>>;

export interface EnergySettings extends Record<RetentionKey, number> {
  /** Bytes in use per data class; null = the server does not say (the bills' size belongs to the billing side). */
  usage: Record<RetentionKey, number | null>;
  /** METER-SETTINGS-2790: the oldest thing kept of each class; null = there is none; not named = the server does not say. */
  oldest: Partial<Record<RetentionKey, string | null>>;
  /** The times the server does not name: an older server, or a person who may not read them. */
  unnamed: RetentionKey[];
  /** Free on the disk of the data; null = not known. */
  disk_free_bytes: number | null;
  /** What the state history (the main database) keeps of the meters, for a fixed time; null = the server does not say. */
  state_history: Wire.EnergyStateHistory | null;
  /** Days that are split between two customers (TURNOVER-HOUR-AND-CARD-2800): their quarter hours are never deleted. */
  split_days: number;
  meter_count: number;
  /** Per key: may this caller change it (retention classes need system.configure, drafts energy.manage). */
  editable: Record<RetentionKey, boolean>;
  ranges: Record<RetentionKey, { min: number; max: number }>;
}

/** Allowed ranges (CR-023 section 15) and the unit word of each value; the server's own `ranges` win when it sends them. */
export const RETENTION_RANGES: Record<RetentionKey, { min: number; max: number; unit: string }> = {
  raw_retention_days: { min: 7, max: 366, unit: tr('ימים') },
  interval_retention_months: { min: 3, max: 120, unit: tr('חודשים') },
  measure_detail_days: { min: 1, max: 366, unit: tr('ימים') },
  measure_summary_months: { min: 1, max: 120, unit: tr('חודשים') },
  bill_retention_years: { min: 1, max: 15, unit: tr('שנים') },
  draft_retention_days: { min: 7, max: 365, unit: tr('ימים') },
};

/** Operator wording for a verdict (CR-023 section 5), used when the server sends no sentence of its own. */
export const REASON_TEXT: Record<CandidateReason, string> = {
  kw: tr('החיישן שנבחר מודד הספק רגעי (קילוואט), לא צריכה מצטברת. לחשבון חשמל צריך מונה שמציג קוט״ש.'),
  unit: tr('יחידת המידה של החיישן אינה קוט״ש. אפשר לבחור רק מונה שמודד קוט״ש, וואט־שעה או מגוואט־שעה.'),
  measurement: tr('החיישן מציג ערך רגעי ולא מונה מצטבר. בחרו מונה צריכה.'),
  total: tr('המונה מתאפס כל יום. מתאים, אבל מונה מצטבר עדיף.'),
  returned: tr('מונה של אנרגיה מוחזרת לרשת. לא נתמך בחשבון צריכה.'),
  duplicate_device: tr('כבר נבחר מונה מאותו מכשיר. ודאו שהצריכה לא תיספר פעמיים.'),
  not_sensor: tr('ההתקן אינו חיישן צריכה.'),
  other: tr('החיישן אינו מתאים כמונה צריכה.'),
};

export function candidateMessage(c: MeterCandidate): string {
  if (c.message) return c.message;
  return c.reason_code ? REASON_TEXT[c.reason_code] : '';
}

interface AddMeterBody {
  /** The candidate's `entity_id` (the source reference). */
  entity_id: string;
  name?: string;
}
interface ReplaceMeterBody {
  /** The old counter's final reading (typed or the last seen). */
  final_reading_kwh: number;
  /** The new counter's start reading. */
  start_reading_kwh: number;
  note?: string;
  /** The meter's revision (optimistic concurrency). */
  revision?: number;
  /** METERS-RATIO-2790: the transformer ratio of the new meter (absent = as it was). */
  ratio?: number;
  /** FIX-UTIL3-2571 (CU3-03): the replacement goes through although the preview warned (an outlier / a recent counter reset). */
  confirm?: boolean;
  /** METER-REPLACE-REFUSED-READING-2810: the warnings that were shown; the confirmation is for them only. */
  seen?: string[];
}

/** FIX-UTIL3-2571 (CU3-03): what a replacement would do - nothing is saved (`POST energy/meters/{id}/replace/preview`). */
export type ReplacePreview = Wire.EnergyReplacePreview;

/** METERS-RATIO-2790: the transformer ratio of a meter that goes on counting - its corrections and the first date it may be corrected from. */
export type RatioLog = Wire.EnergyRatioLog;
/** What a correction changes; the server works it out and saves nothing. */
export type RatioPreview = Wire.EnergyRatioPreview;
interface RatioBody {
  ratio: number;
  effective_date: string;
  note?: string;
}

/** What was changed of the two: the place (a unit and its floor, together) and the "main meter" mark. */
type MeterPlaceBody = ({ floor_id: string | null; unit_id: string | null } | { floor_id?: never; unit_id?: never }) & { main?: boolean };

/** The adapter surface: what the screens call. */
interface MeterAdapter {
  list(): Promise<Meter[]>;
  detail(id: string): Promise<MeterDetail>;
  candidates(q: string, area?: string): Promise<MeterCandidate[]>;
  add(body: AddMeterBody): Promise<Meter>;
  setStatus(id: string, status: 'active' | 'paused', revision: number): Promise<Meter>;
  rename(id: string, name: string, revision: number): Promise<Meter>;
  /** METERS-EASY-CONNECT-2780: the place (both ids together; both null = none) and whether it is a main meter. */
  setPlace(id: string, body: MeterPlaceBody, revision: number): Promise<Meter>;
  /** METER-SETTINGS-2790: the meter's own minutes until it is not reporting; null = as all the meters. */
  setSilentAfter(id: string, minutes: number | null, revision: number): Promise<Meter>;
  /** METER-LIMIT-FIELD-2800: the most the meter can measure, kW. */
  setLimit(id: string, kw: number, revision: number): Promise<Meter>;
  remove(id: string, revision: number): Promise<void>;
  replace(id: string, body: ReplaceMeterBody): Promise<MeterDetail>;
  previewReplace(id: string, body: ReplaceMeterBody): Promise<ReplacePreview>;
  ratioLog(id: string): Promise<RatioLog>;
  correctRatio(id: string, body: RatioBody, revision: number, dry: boolean): Promise<Wire.EnergyRatioSaved>;
  use(id: string, step: SeriesStep, from: string, to: string, gaps: boolean): Promise<MeterUse>;
  getSettings(): Promise<EnergySettings>;
  patchSettings(p: RetentionPatch): Promise<EnergySettings>;
}

// ------------------------------------------------------------------------------------------------ wire shapes (ELECTRICITY_INTERFACES.md section 3)
// The answers are the backend's response models (smplwise_vms/backend/smplwise/wire/energy_meters.py), generated into
// ./generated/wire-consumption.ts - a change of the contract is a compile error here (code review 07:F8 step 2).

type WireMeter = Wire.EnergyMeter;
type WireCandidate = Wire.EnergyCandidate;
type WireSettings = Wire.EnergySettings;

const CODE_REASON: Record<string, CandidateReason> = {
  power_unit: 'kw',
  unit_rejected: 'unit',
  unit_missing: 'unit',
  measurement: 'measurement',
  returned_energy: 'returned',
  warn_total: 'total',
  warn_same_device: 'duplicate_device',
  domain_rejected: 'not_sensor',
};
const EPOCH_REASON: Record<string, MeterEpoch['reason']> = { first: 'install', replaced: 'replace', source_changed: 'source_change', reset: 'reset' };

export function wireMeter(w: WireMeter, floors: Map<string, { id: string; name: string }>, month: Map<string, number>): Meter {
  const st = w.state ?? (w.status === 'paused' ? 'paused' : 'reporting');
  // METERS-EASY-CONNECT-2780: the floor given to the meter comes before the floor of its device's area
  const floor = w.place ? placeFloor(w.place, floors) : w.area_id ? floors.get(w.area_id) : undefined;
  return {
    id: w.id,
    name: w.display_name,
    device_id: w.device_id ?? null,
    device_name: w.device_name ?? null,
    entity_name: w.entity_name ?? null,
    area_id: w.area_id,
    area_name: w.area_name,
    floor_id: floor?.id ?? null,
    floor_name: floor?.name ?? null,
    status: st === 'paused' ? 'paused' : st === 'not_reporting' ? 'stale' : 'reporting',
    reading_kwh: w.value_kwh,
    new_meter_kwh: w.new_meter_kwh ?? null,
    last_report_at: w.last_report_at,
    today_kwh: w.today_kwh,
    month_kwh: month.get(w.id) ?? null,
    accounts: (w.used_in ?? []).map((u) => u.name),
    accounts_count: w.accounts_count ?? (w.used_in ? w.used_in.length : null),
    revision: w.revision,
    ...(w.buildings ? { buildings: w.buildings } : {}),
    main: w.main,
    place: w.place,
    ratio: w.ratio,
    silent_after: w.stale_after_minutes ?? null,
    waits_until: w.held?.until ?? null,
    max_kw: w.max_kw,
  };
}

/** The floor of a placed meter in the areas tree: the devices tree's own floor of that name, so the floor appears once. */
function placeFloor(p: Wire.MeterPlace, floors: Map<string, { id: string; name: string }>): { id: string; name: string } {
  return [...floors.values()].find((f) => f.name === p.floor_name) ?? { id: `place:${p.floor_id}`, name: p.floor_name };
}
function wireDetail(w: WireMeter, floors: Map<string, { id: string; name: string }>): MeterDetail {
  return {
    ...wireMeter(w, floors, new Map()),
    epochs: (w.epochs ?? []).map((e) => ({ started_at: e.started_at, ended_at: e.ended_at, start_reading_kwh: e.start_reading_wh == null ? null : e.start_reading_wh / 1000, reason: EPOCH_REASON[e.reason] ?? 'install', note: e.note ?? '' })),
  };
}

function wireCandidate(c: WireCandidate): MeterCandidate {
  return {
    entity_id: c.ref,
    name: c.name,
    device_id: c.device_id ?? null,
    device_name: c.device_name ?? null,
    entity_name: c.entity_name ?? null,
    area_id: c.area_id,
    area_name: c.area_name,
    floor_name: null,
    value: c.state == null ? null : `${c.state}${c.unit ? ` ${c.unit}` : ''}`,
    verdict: c.verdict === 'warning' ? 'warn' : c.verdict,
    reason_code: c.code === 'ok' ? null : (CODE_REASON[c.code] ?? 'other'),
    message: c.verdict === 'ok' ? null : c.message,
    already_added: !!c.already_meter_id,
  };
}

/** The class of the stored data each time belongs to (`storage.classes` of the settings). */
const CLASS_OF: Record<RetentionKey, keyof Wire.EnergyStorageClasses> = {
  raw_retention_days: 'raw', interval_retention_months: 'intervals', measure_detail_days: 'measure_detail', measure_summary_months: 'measure_summary', bill_retention_years: 'daily', draft_retention_days: 'drafts',
};
const KEYS = Object.keys(CLASS_OF) as RetentionKey[];

function wireSettings(w: WireSettings, meterCount: number): EnergySettings {
  const val = (k: RetentionKey): number => Number(w.values[`energy.${k}`] ?? w.values[k] ?? RETENTION_RANGES[k].min);
  const range = (k: RetentionKey) => {
    const r = w.ranges?.[`energy.${k}`] ?? w.ranges?.[k];
    const lo = Array.isArray(r) ? r[0] : r?.min;
    const hi = Array.isArray(r) ? r[1] : r?.max;
    return { min: lo ?? RETENTION_RANGES[k].min, max: hi ?? RETENTION_RANGES[k].max };
  };
  const classes: Partial<Wire.EnergyStorageClasses> = w.storage?.classes ?? {};
  return {
    ...(Object.fromEntries(KEYS.map((k) => [k, val(k)])) as Record<RetentionKey, number>),
    usage: Object.fromEntries(KEYS.map((k) => [k, k === 'draft_retention_days' ? null : (classes[CLASS_OF[k]]?.bytes_estimate ?? null)])) as EnergySettings['usage'],
    oldest: Object.fromEntries(KEYS.flatMap((k) => { const at = classes[CLASS_OF[k]]?.oldest_at; return at === undefined ? [] : [[k, at]]; })),
    unnamed: KEYS.filter((k) => (w.values[`energy.${k}`] ?? w.values[k]) === undefined),
    disk_free_bytes: w.storage?.disk_free_bytes ?? null,
    state_history: w.storage?.state_history ?? null,
    split_days: w.storage?.split_days ?? 0,
    meter_count: w.storage?.estimate?.meters ?? meterCount,
    editable: Object.fromEntries(KEYS.map((k) => [k, !!(w.editable?.[`energy.${k}`] ?? w.editable?.[k])])) as EnergySettings['editable'],
    ranges: Object.fromEntries(KEYS.map((k) => [k, range(k)])) as EnergySettings['ranges'],
  };
}

const items = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : (((v as { items?: T[] } | null)?.items) ?? []));

/** area id -> floor, from the devices tree. A caller without the devices permission gets an empty map (the tree then has no floors). */
async function floorsByArea(): Promise<Map<string, { id: string; name: string }>> {
  const out = new Map<string, { id: string; name: string }>();
  try {
    const tree = await getDevicesTree();
    for (const f of tree.floors) for (const a of f.areas) out.set(a.area_id, { id: f.floor_id, name: f.name });
  } catch {
    /* no floors: the area tree is flat */
  }
  return out;
}

/** Month-to-date kWh per meter in one call (`/energy/consumption`); an empty map when it fails (the column shows a dash). */
async function monthToDate(ids: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!ids.length) return out;
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  try {
    const q = new URLSearchParams({ meter_ids: ids.join(','), from: from.toISOString(), to: now.toISOString() });
    for (const it of items<Wire.EnergyConsumptionItem>(await get<Wire.EnergyConsumption>(`energy/consumption?${q}`))) if (it.kwh != null) out.set(it.meter_id, it.kwh);
  } catch {
    /* partial: the month column is empty */
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ HTTP adapter

const http: MeterAdapter = {
  async list() {
    const [raw, floors] = await Promise.all([get<Wire.EnergyMeterList>('energy/meters'), floorsByArea()]);
    lastBuildingFilter = raw.building_filter ?? null;
    const list = items<WireMeter>(raw);
    const month = await monthToDate(list.map((m) => m.id));
    return list.map((m) => wireMeter(m, floors, month));
  },
  async detail(id) {
    const [w, floors] = await Promise.all([get<WireMeter>(`energy/meters/${encodeURIComponent(id)}`), floorsByArea()]);
    return wireDetail(w, floors);
  },
  async candidates(q, area) {
    const p = new URLSearchParams({ include_rejected: 'true' });
    if (q.trim()) p.set('q', q.trim());
    if (area) p.set('area_id', area);
    return items<WireCandidate>(await get<Wire.EnergyCandidateList>(`energy/candidates?${p}`)).map(wireCandidate);
  },
  async add(body) {
    const w = await post<WireMeter>('energy/meters', { source_ref: body.entity_id, ...(body.name ? { display_name: body.name } : {}) });
    return wireMeter(w, new Map(), new Map());
  },
  async setStatus(id, status, revision) {
    return wireMeter(await patch<WireMeter>(`energy/meters/${encodeURIComponent(id)}`, { revision, status }), new Map(), new Map());
  },
  async rename(id, name, revision) {
    return wireMeter(await patch<WireMeter>(`energy/meters/${encodeURIComponent(id)}`, { revision, display_name: name }), new Map(), new Map());
  },
  async setPlace(id, body, revision) {
    return wireMeter(await patch<WireMeter>(`energy/meters/${encodeURIComponent(id)}`, { revision, ...body }), new Map(), new Map());
  },
  async setSilentAfter(id, minutes, revision) {
    return wireMeter(await patch<WireMeter>(`energy/meters/${encodeURIComponent(id)}`, { revision, stale_after_minutes: minutes }), new Map(), new Map());
  },
  async setLimit(id, kw, revision) {
    return wireMeter(await patch<WireMeter>(`energy/meters/${encodeURIComponent(id)}`, { revision, max_kw: kw }), new Map(), new Map());
  },
  async remove(id, revision) {
    await del(`energy/meters/${encodeURIComponent(id)}?revision=${revision}`);
  },
  async replace(id, body) {
    const cur = body.revision ?? (await get<WireMeter>(`energy/meters/${encodeURIComponent(id)}`)).revision;
    const w = await post<WireMeter>(`energy/meters/${encodeURIComponent(id)}/replace`, { revision: cur, old_final_reading_kwh: body.final_reading_kwh, new_start_reading_kwh: body.start_reading_kwh, ...(body.ratio ? { ratio: body.ratio } : {}), ...(body.note ? { note: body.note } : {}), ...(body.confirm ? { confirm: true, seen: body.seen } : {}) });
    return wireDetail(w, new Map());
  },
  async previewReplace(id, body) {
    const cur = body.revision ?? (await get<WireMeter>(`energy/meters/${encodeURIComponent(id)}`)).revision;
    return post<Wire.EnergyReplacePreview>(`energy/meters/${encodeURIComponent(id)}/replace/preview`, { revision: cur, old_final_reading_kwh: body.final_reading_kwh, new_start_reading_kwh: body.start_reading_kwh, ...(body.ratio ? { ratio: body.ratio } : {}) });
  },
  ratioLog: (id) => get<RatioLog>(`energy/meters/${encodeURIComponent(id)}/ratio`),
  correctRatio: (id, body, revision, dry) => post<Wire.EnergyRatioSaved>(`energy/meters/${encodeURIComponent(id)}/ratio`, { ...body, revision, dry_run: dry }),
  async use(id, step, from, to, gaps) {
    const p = new URLSearchParams({ from, to, step, ...(gaps ? { gaps: 'true' } : {}) });
    const got = await get<Wire.EnergySeries>(`energy/meters/${encodeURIComponent(id)}/series?${p}`);
    return { points: items<Wire.EnergySeriesPoint>(got).map((i) => ({ t: i.start, kwh: i.kwh ?? 0, gap: i.gap })), gaps: got.gaps ?? [] };
  },
  async getSettings() {
    return wireSettings(await get<WireSettings>('energy/settings'), 0);
  },
  async patchSettings(p) {
    const body = Object.fromEntries(Object.entries(p).map(([k, v]) => [`energy.${k}`, v]));
    return wireSettings(await patch<WireSettings>('energy/settings', body), 0);
  },
};

// ------------------------------------------------------------------------------------------------ demo adapter (no backend)

function demoError(status: number, code: string, user_message: string): never {
  throw new ApiError(status, { code, user_message, retryable: false, correlation_id: 'demo', details: {} });
}

// CR-MOCKS-LAZY-2436 (review 08:F02): the demo's fixtures (src/electricity/fixtures.ts) are fetched on the first demo call - with a
// backend never. The demo adapter below runs only behind `lazyAdapter`, after they arrived, so `fx()` always has them.
const fixtures = lazy(() => import('../electricity/fixtures'));
type DemoFixtures = typeof import('../electricity/fixtures');
/** METER-CONTROL-2780 (mockup): the meters of another invented building (src/meter-control/building.ts), only in the mockup's address. */
let building: DemoFixtures | null = null;
export const demoMeterBuilding = (f: DemoFixtures): void => {
  building = f;
  demoMeters = null;
};
const fx = () => building ?? (fixtures.loaded as DemoFixtures);

let demoMeters: Meter[] | null = null;
let demoSettings: EnergySettings | null = null;
const demoEpochs = new Map<string, MeterEpoch[]>();
const delay = <T>(v: T): Promise<T> => new Promise((r) => setTimeout(() => r(v), 60));

function dm(): Meter[] {
  demoMeters ??= fx().fixtureMeters();
  return demoMeters;
}
function find(id: string): Meter {
  const m = dm().find((x) => x.id === id);
  return m ?? demoError(404, 'not_found', tr('המונה לא נמצא'));
}

const demoNow: MeterAdapter = {
  list: () => delay(dm().map((m) => ({ ...m }))),
  detail: (id) => delay({ ...find(id), epochs: demoEpochs.get(id) ?? fx().fixtureEpochs(id) }),
  candidates: (q) => {
    const needle = q.trim().toLowerCase();
    return delay(fx().fixtureCandidates().filter((c) => !needle || c.name.toLowerCase().includes(needle) || (c.device_name ?? '').toLowerCase().includes(needle) || (c.area_name ?? '').toLowerCase().includes(needle)));
  },
  add: (body) => {
    const c = fx().fixtureCandidates().find((x) => x.entity_id === body.entity_id);
    if (!c) return demoError(404, 'not_found', tr('החיישן לא נמצא'));
    if (c.verdict === 'rejected') return demoError(422, 'meter_unit_rejected', c.message ?? REASON_TEXT[c.reason_code ?? 'unit']);
    const m: Meter = { id: `m${dm().length + 1}`, name: body.name?.trim() || c.name, device_id: c.device_id, device_name: c.device_name, entity_name: c.entity_name, area_id: c.area_id, area_name: c.area_name, floor_id: null, floor_name: c.floor_name, status: 'reporting', reading_kwh: parseFloat((c.value ?? '0').replace(/,/g, '')) || 0, last_report_at: fx().FIXTURE_NOW, today_kwh: 0, month_kwh: 0, accounts: [], accounts_count: 0, revision: 1 };
    dm().push(m);
    return delay({ ...m });
  },
  setStatus: (id, status) => {
    const m = find(id);
    m.status = status === 'paused' ? 'paused' : 'reporting';
    m.revision += 1;
    return delay({ ...m });
  },
  rename: (id, name, revision) => {
    const m = find(id);
    if (m.revision !== revision) return demoError(409, 'revision_conflict', tr('המונה השתנה בינתיים. רעננו ונסו שוב.'));
    m.name = name;
    m.revision += 1;
    return delay({ ...m });
  },
  setPlace: async (id, body) => {
    const m = find(id);
    const { demoPlace } = await import('../electricity/connect-mock');
    const place = body.floor_id === undefined ? m.place : demoPlace(body);
    Object.assign(m, { main: body.main ?? m.main, place, revision: m.revision + 1 }, place ? { floor_id: place.floor_id, floor_name: place.floor_name } : {});
    return { ...m };
  },
  setLimit: (id, kw) => {
    const m = find(id);
    Object.assign(m, { max_kw: kw, revision: m.revision + 1 });
    return delay({ ...m });
  },
  setSilentAfter: (id, minutes) => {
    const m = find(id);
    Object.assign(m, { silent_after: minutes, revision: m.revision + 1 });
    return delay({ ...m });
  },
  remove: (id) => {
    const m = find(id);
    if (m.accounts.length) return demoError(409, 'meter_in_use', tr('המונה נמצא בקבוצת מונים, ולכן אי אפשר להסיר אותו'));
    demoMeters = dm().filter((x) => x.id !== id);
    return delay(undefined);
  },
  replace: (id, body) => {
    const m = find(id);
    const list = demoEpochs.get(id) ?? fx().fixtureEpochs(id);
    const open = list.find((e) => !e.ended_at);
    if (open) open.ended_at = fx().FIXTURE_NOW;
    list.push({ started_at: fx().FIXTURE_NOW, ended_at: null, start_reading_kwh: body.start_reading_kwh, reason: 'replace', note: body.note ?? '' });
    demoEpochs.set(id, list);
    if (body.ratio) m.ratio = body.ratio;
    m.reading_kwh = body.start_reading_kwh * (m.ratio ?? 1);
    m.revision += 1;
    return delay({ ...m, epochs: list });
  },
  previewReplace: (id, body) => {
    const m = find(id);
    const last = m.reading_kwh ?? 0;
    const final = body.final_reading_kwh * (m.ratio ?? 1);
    const up = final >= last;
    const added = Math.max(0, Math.round((final - last) * 1000) / 1000);
    return delay<ReplacePreview>({
      at: fx().FIXTURE_NOW, warnings: up ? [] : [{ code: 'final_not_counted', at: null }], needs_confirm: !up, undo_window_hours: 24,
      final: { effect: up ? 'allocation' : 'record', reason: up ? 'replacement_final' : 'below_counter',
        from: m.last_report_at, to: fx().FIXTURE_NOW, last_reading_kwh: m.reading_kwh, added_kwh: added, typical_daily_kwh: null, expected_kwh: null, not_counted_kwh: null, possible_kwh: null },
      start: { ratio: m.ratio ?? 1, reading_kwh: body.start_reading_kwh * (m.ratio ?? 1), shown_kwh: null, added_kwh: null, old_meter_shown: true },
    });
  },
  ratioLog: async (id) => (await import('../electricity/ratio-mock')).demoRatioLog(find(id), fx().FIXTURE_NOW),
  correctRatio: async (id, body, _revision, dry) => (await import('../electricity/ratio-mock')).demoCorrectRatio(find(id), body, dry, fx().FIXTURE_NOW),
  use: (id, step, from, to) => delay({ points: fx().fixtureSeries(id, step === '1h' ? 24 : Math.max(1, Math.min(400, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000))), step === '1h' ? 3_600_000 : 86_400_000), gaps: [] }),
  getSettings: () => {
    demoSettings ??= fx().fixtureSettings();
    demoSettings.meter_count = dm().length;
    return delay(JSON.parse(JSON.stringify(demoSettings)) as EnergySettings);
  },
  patchSettings: (p) => {
    demoSettings ??= fx().fixtureSettings();
    for (const [k, v] of Object.entries(p) as [RetentionKey, number][]) {
      const r = RETENTION_RANGES[k];
      if (!Number.isInteger(v) || v < r.min || v > r.max) return demoError(422, 'validation', tr('הערך חייב להיות בין {min} ל-{max}', { min: r.min, max: r.max }));
      demoSettings[k] = v;
    }
    return delay(JSON.parse(JSON.stringify(demoSettings)) as EnergySettings);
  },
};

const demo = lazyAdapter<MeterAdapter>(() => fixtures().then(() => demoNow), {});

/** The adapter in force: HTTP with a backend session, the in-memory demo without one. */
export const meters = (): MeterAdapter => (isApi() ? http : demo);

export const listMeters = () => meters().list();
export const meterBuildingFilter = (): BuildingFilterMeta | null => (isApi() ? lastBuildingFilter : null);
export const getMeter = (id: string) => meters().detail(id);
export const meterCandidates = (q: string, area?: string) => meters().candidates(q, area);
export const addMeter = (body: AddMeterBody) => meters().add(body);
export const pauseMeter = (m: Pick<Meter, 'id' | 'revision'>) => meters().setStatus(m.id, 'paused', m.revision);
export const resumeMeter = (m: Pick<Meter, 'id' | 'revision'>) => meters().setStatus(m.id, 'active', m.revision);
export const renameMeter = (m: Pick<Meter, 'id' | 'revision'>, name: string) => meters().rename(m.id, name, m.revision);
export const placeMeter = (m: Pick<Meter, 'id' | 'revision'>, body: MeterPlaceBody) => meters().setPlace(m.id, body, m.revision);
export const setSilentAfter = (m: Pick<Meter, 'id' | 'revision'>, minutes: number | null) => meters().setSilentAfter(m.id, minutes, m.revision);
export const setLimit = (m: Pick<Meter, 'id' | 'revision'>, kw: number) => meters().setLimit(m.id, kw, m.revision);
export const removeMeter = (m: Pick<Meter, 'id' | 'revision'>) => meters().remove(m.id, m.revision);
export const replaceMeter = (m: Pick<Meter, 'id' | 'revision'>, body: Omit<ReplaceMeterBody, 'revision'>) => meters().replace(m.id, { ...body, revision: m.revision });
export const previewReplaceMeter = (m: Pick<Meter, 'id' | 'revision'>, body: Omit<ReplaceMeterBody, 'revision' | 'confirm'>) => meters().previewReplace(m.id, { ...body, revision: m.revision });
export const ratioLog = (id: string) => meters().ratioLog(id);
export const correctRatio = (m: Pick<Meter, 'id' | 'revision'>, body: RatioBody, dry: boolean) => meters().correctRatio(m.id, body, m.revision, dry);
/** With the gaps after which the meter caught up: only where they are shown, the server looks for them. */
export const meterUse = (id: string, step: SeriesStep, from: string, to: string) => meters().use(id, step, from, to, true);
export const meterSeries = async (id: string, step: SeriesStep, from: string, to: string) => (await meters().use(id, step, from, to, false)).points;
export const getRetention = () => meters().getSettings();
export const putRetention = (p: RetentionPatch) => meters().patchSettings(p);

/** Add several sensors one by one; returns the failures so the screen can say which ones did not go in. */
export async function addMeters(bodies: AddMeterBody[]): Promise<{ added: Meter[]; failed: { entity_id: string; message: string }[] }> {
  const added: Meter[] = [];
  const failed: { entity_id: string; message: string }[] = [];
  for (const b of bodies) {
    try {
      added.push(await addMeter(b));
    } catch (err) {
      failed.push({ entity_id: b.entity_id, message: err instanceof ApiError ? err.body.user_message || err.body.code : tr('ההוספה נכשלה') });
    }
  }
  return { added, failed };
}

/** The area tree of the meters screen: floors with their areas and the number of meters, built from the list. */
export interface AreaNode {
  area_id: string;
  name: string;
  count: number;
}
interface FloorNode {
  floor_id: string;
  name: string;
  count: number;
  areas: AreaNode[];
}
export function buildAreaTree(list: Meter[]): FloorNode[] {
  const floors = new Map<string, FloorNode>();
  for (const m of list) {
    const fid = m.floor_id ?? m.floor_name ?? '_none';
    const f = floors.get(fid) ?? { floor_id: fid, name: m.floor_name ?? tr('ללא קומה'), count: 0, areas: [] };
    f.count += 1;
    const spot = spotOf(m);
    const aid = spot.id ?? '_none';
    let a = f.areas.find((x) => x.area_id === aid);
    if (!a) {
      a = { area_id: aid, name: spot.name ?? tr('ללא אזור'), count: 0 };
      f.areas.push(a);
    }
    a.count += 1;
    floors.set(fid, f);
  }
  return [...floors.values()];
}

interface MeterSummary {
  /** null: no meter of the total has a number, or there is no total to say (`several_mains`). */
  today_kwh: number | null;
  month_kwh: number | null;
  /** Several main meters, and nobody said which feeds which. */
  several_mains: boolean;
  reporting: number;
  stale: number;
  paused: number;
  total: number;
}
/** METERS-EASY-CONNECT-2780: the meters a total may add up - a main meter already holds what the meters behind it measured, so it is left
 * out wherever there is an ordinary meter in its building (a meter without a place counts as in it). Alone, it is the total. */
export function withoutMain<T extends Pick<Meter, 'main' | 'place'>>(list: readonly T[]): T[] {
  const ordinary = list.filter((m) => !m.main);
  return list.filter((m) => !m.main || !ordinary.some((o) => !m.place || !o.place || o.place.building_id === m.place.building_id));
}

/** METER-CONTROL-2780: which meter feeds a meter - its id, null at the top of the tree, undefined when nobody said. */
type Feeder = (id: string) => string | null | undefined;
const unsaid: Feeder = () => undefined;

/** METER-CONTROL-2780: the meters a total adds up. null = there is no total: two main meters of one building, and nobody said which feeds which, so one
 * may hold what the other measured (the server's rule, `several_mains`). A main meter that another one here feeds is inside it. A meter that feeds
 * another one here holds what that one measured, marked as main or not, so it is not added to it. */
export function totalParts<T extends Pick<Meter, 'id' | 'main' | 'place'>>(list: readonly T[], feeder: Feeder = unsaid): T[] | null {
  const mains = new Set(list.filter((m) => m.main).map((m) => m.id));
  // every meter that feeds it, near or far: also through a meter that is not in the list
  const above = (id: string): string[] => {
    const up: string[] = [];
    for (let at = feeder(id); at && at !== id && !up.includes(at); at = feeder(at)) up.push(at);
    return up;
  };
  const feeds = new Set(list.flatMap((m) => above(m.id)));
  const tops = list.filter((m) => m.main && !above(m.id).some((id) => mains.has(id)));
  const together = (a: T, b: T): boolean => !a.place || !b.place || a.place.building_id === b.place.building_id;
  if (tops.some((a, i) => tops.slice(i + 1).some((b) => together(a, b) && (feeder(a.id) === undefined || feeder(b.id) === undefined)))) return null;
  return withoutMain(list.filter((m) => m.main || !feeds.has(m.id))).filter((m) => !m.main || tops.includes(m));
}

/** The meters of a list by their state. */
export function countMeters(list: readonly Pick<Meter, 'status'>[]): Pick<MeterSummary, 'reporting' | 'stale' | 'paused' | 'total'> {
  const count = (s: Meter['status']): number => list.filter((m) => m.status === s).length;
  const [reporting, stale] = [count('reporting'), count('stale')];
  return { reporting, stale, paused: list.length - reporting - stale, total: list.length };
}

export function summarize(list: Meter[], feeder: Feeder = unsaid): MeterSummary {
  const parts = totalParts(list, feeder);
  const sum = (f: (m: Meter) => number | null): number | null => {
    const v = (parts ?? []).map(f).filter((x): x is number => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) : null;
  };
  return { today_kwh: sum((m) => m.today_kwh), month_kwh: sum((m) => m.month_kwh), several_mains: !parts, ...countMeters(list) };
}

/** Estimated size of a retention choice for `n` meters: the server's formulas (ELECTRICITY_INTERFACES.md section 6 and services/meter_history.estimate; the most it can be). */
export function estimateBytes(key: RetentionKey, value: number, meterCount: number): number {
  const n = Math.max(meterCount, 1);
  if (key === 'raw_retention_days') return n * 1440 * value * 32;
  if (key === 'interval_retention_months') return n * 96 * 30.44 * value * 24;
  if (key === 'measure_detail_days') return n * 288 * value * 60;
  if (key === 'measure_summary_months') return n * 24 * 30.44 * value * 170;
  if (key === 'bill_retention_years') return n * 365 * value * 40;
  return 0;
}
