/**
 * CR-INSIGHT215 (2.15.0): the ONLY module of the frontend that talks to `/api/v1/insights/...` and `/api/v1/reports/building...`
 * (smplwise_vms/backend/smplwise/routers/insights.py). Read-only: nothing here is ever sent to a device. A switched-off part answers the
 * uniform 404 - `isOff()` tells that apart from a real failure. Door and waste rows carry names, never entity ids; the settings route (for
 * its managers) is the one exception: the door pairs are entity ids by nature.
 */
import { ApiError, apiBlob, fieldsOf, get, patch, post, put } from './client';
import { dispositionName, saveBlob } from './download';
import type { SubAreaRef } from './sub-areas';
import type { InsightsRoutes } from './generated/wire-insights';
import type { WireFit, WireFits } from './wire-fit';

/** MONTHLY-REPORT-EMAIL-2650: + costs, water, incidents, uptime; REPORTS-FLAKES-2641: + recording (the order is the server's
 * `insights_common.SECTIONS`). */
export type SectionId =
  | 'summary' | 'tickets' | 'costs' | 'energy' | 'water' | 'elevators' | 'generator' | 'temperature' | 'doors' | 'incidents' | 'cameras' | 'uptime' | 'recording' | 'waste';
export const SECTION_IDS: readonly SectionId[] = [
  'summary', 'tickets', 'costs', 'energy', 'water', 'elevators', 'generator', 'temperature', 'doors', 'incidents', 'cameras', 'uptime', 'recording', 'waste',
];
/** The sections of the report before 2.64.0 (a picker choice saved then never saw the new ones: they are picked by default). */
export const LEGACY_SECTION_IDS: readonly SectionId[] = ['summary', 'tickets', 'energy', 'elevators', 'generator', 'temperature', 'doors', 'cameras', 'waste'];
/** `no_data` (MONTHLY-REPORT-EMAIL-2650): nothing was measured in the month - left out instead of an empty table. `source_off` /
 * `short_history` (review 3): the availability section was not measured (the camera alerts are off; the alert history covers under half
 * of the month). `no_night` (PROOF-FIX-2641): the recording proof is on and checked no night of the month - said with its sentence, never
 * "nothing to report". */
export type OmitReason = 'not_permitted' | 'module_off' | 'switch_off' | 'no_data' | 'no_night' | 'source_off' | 'short_history';
export type SwitchKey = 'insights.doors.enabled' | 'insights.waste.enabled' | 'reports.building.enabled';
export const SWITCH_KEYS: readonly SwitchKey[] = ['insights.doors.enabled', 'insights.waste.enabled', 'reports.building.enabled'];
export type RangeId = '24h' | '7d' | '30d' | 'custom';

// ---------------------------------------------------------------- navigation status

export interface InsightsStatus {
  doors: boolean;
  waste: boolean;
  report: boolean;
}
export const getStatus = () => get<InsightsStatus>('insights/status');

// ---------------------------------------------------------------- settings

export interface DoorPair {
  sensor_entity_id: string;
  lock_entity_id: string | null;
  rex_entity_ids: string[];
  invert: boolean;
}
export interface InsightSettings {
  doors: { before_s: number; after_s: number; min_open_s: number; pairs: DoorPair[] };
  waste: {
    empty_after_min: number;
    min_waste_min: number;
    night_min_min: number;
    energy_factor: number;
    energy_min_kwh: number;
    baseline_weeks: number;
    baseline_min_coverage: number;
    domains: string[];
    night_from: string;
    night_to: string;
  };
  /** Slice 3: a run shorter than `min_run_s` (a blip, a failed start) is not counted in the report. */
  generator: { min_run_s: number };
  /** `generator_runs`: who sees the generator's run counts and hours in the report (owner answer 262: the report's readers; editable). */
  /** `known` (review 11, sent on save): the sections this screen listed - the server keeps the state of a section it did not list, so an
   * older open tab never drops a section a newer version added. */
  report: { sections: SectionId[]; generator_runs: RunsMode; known?: SectionId[] };
}
export type RunsMode = 'report_readers' | 'generator_viewers' | 'off';
export const RUNS_MODES: readonly RunsMode[] = ['report_readers', 'generator_viewers', 'off'];
export interface SettingsAnswer {
  settings: InsightSettings;
  switches: Record<SwitchKey, boolean>;
  can_switch: boolean;
  sections: SectionId[];
  domains: string[];
}
export const getSettings = () => get<SettingsAnswer>('insights/settings');
export const putSwitches = (switches: Partial<Record<SwitchKey, boolean>>) => put<SettingsAnswer>('insights/settings', { switches });
/** Only what the page changed, each field with its group before it (`doors.min_open_s`) and with what it was when the page was opened (LOST-EDITS-REST-B-2830). */
export const changeSettings = (changes: Record<string, unknown>, was: Record<string, unknown>) => patch<SettingsAnswer>('insights/settings', { changes, was });

/** The fields a 422 names (`details.fields`: `doors.min_open_s`, `doors.pairs[0].lock_entity_id`, ...); [] for any other error.
 * ADR-019 Step 1: read through the shared field reader. */
export function fieldErrors(err: unknown): string[] {
  return err instanceof ApiError && err.status === 422 ? fieldsOf(err) : [];
}

/** The uniform 404 of a switched-off part. */
export const isOff = (err: unknown): boolean => err instanceof ApiError && err.status === 404;

// ---------------------------------------------------------------- doors

export type Verdict = 'explained' | 'unexplained' | 'unverifiable';
export type EvidenceReason = 'lock' | 'unlocked' | 'command' | 'rex' | 'window';
export interface DoorItem {
  at: string;
  duration_s: number;
  open_at_end: boolean;
  verdict: Exclude<Verdict, 'explained'>;
  why: 'no_lock_or_exit' | 'lock_unknown' | null;
}
export interface DoorRow {
  key: string;
  name: string;
  area: string | null;
  floor: string | null;
  /** FLOOR-SUBAREAS-2850: the sub-area of the room; absent when it is in none. */
  sub_area?: SubAreaRef;
  openings: number;
  explained: number;
  unexplained: number;
  unverifiable: number;
  by_reason: Record<EvidenceReason, number>;
  judgeable: boolean;
  items: DoorItem[];
  items_more: number;
}
export interface DoorsAnswer {
  from: string;
  to: string;
  window: { before_s: number; after_s: number };
  doors: DoorRow[];
  total: { openings: number; explained: number; unexplained: number; unverifiable: number };
  ranking: { key: string; name: string; unexplained: number }[];
  configured: boolean;
}

export interface RangeQuery {
  range: RangeId;
  from?: string;
  to?: string;
}
const rangeQs = (q: RangeQuery) => {
  const p = new URLSearchParams({ range: q.range });
  if (q.range === 'custom') {
    if (q.from) p.set('from', q.from);
    if (q.to) p.set('to', q.to);
  }
  return p.toString();
};
export const getDoors = (q: RangeQuery) => get<DoorsAnswer>(`insights/doors?${rangeQs(q)}`);

// ---------------------------------------------------------------- waste

type WasteKind = 'empty_room' | 'after_hours';
export interface WasteItem {
  key: string;
  kind: WasteKind;
  name: string;
  area: string | null;
  floor: string | null;
  /** FLOOR-SUBAREAS-2850: the sub-area of the room; absent when it is in none. */
  sub_area?: SubAreaRef;
  domain: string;
  minutes: number;
  segments: number;
  longest_min: number;
  first_at: string;
  last_at: string;
}
interface EnergyAnomaly {
  key: string;
  kind: 'energy';
  name: string;
  night: string;
  from: string;
  to: string;
  kwh: number;
  baseline_kwh: number;
  ratio: number | null;
  baseline_nights: number;
}
export interface WasteAnswer {
  from: string;
  to: string;
  zone: string;
  night: { from: string; to: string };
  devices: { items: WasteItem[]; items_more: number; judged: number; truncated: boolean; minutes: { empty_room: number; after_hours: number } };
  energy: { available: boolean; items: EnergyAnomaly[]; items_more?: number; meters: number };
}
export const getWaste = (q: RangeQuery) => get<WasteAnswer>(`insights/waste?${rangeQs(q)}`);

// ---------------------------------------------------------------- the building report

interface OmittedSection {
  section: SectionId;
  reason: OmitReason;
}
interface ReportData {
  summary?: { section: SectionId; title: string; text: string }[];
  tickets?: {
    opened: number;
    closed: number;
    open_end: number;
    overdue: number;
    median_close_h: number | null;
    by_department: { name: string; opened: number; closed: number }[];
    oldest_open: { number: number | string; department: string; age_days: number }[];
    truncated: boolean;
  };
  energy?: {
    available: boolean;
    meters: { name: string; kwh: number | null; prev_kwh: number | null; last_year_kwh: number | null; coverage: number }[];
    total_kwh?: number | null;
    /** METER-SUM-SETTINGS-2800: there is no measured total; the units add up to this, a virtual meter. */
    virtual_kwh?: number | null;
    prev_total_kwh?: number | null;
    /** The same of the month before. */
    prev_virtual_kwh?: number | null;
    change_pct?: number | null;
    /** MONTHLY-REPORT-EMAIL-2650: the month's total per local day (null = no reading that day) */
    daily?: { date: string; kwh: number | null }[];
  };
  /** MONTHLY-REPORT-EMAIL-2650: water meters (m³), the month's alerts by kind */
  water?: {
    available: boolean;
    meters: { name: string; m3: number | null; prev_m3: number | null; last_year_m3: number | null; coverage: number }[];
    total_m3?: number;
    prev_total_m3?: number;
    change_pct?: number | null;
    daily: { date: string; m3: number | null }[];
    alerts: number;
    alarms: number;
    alert_kinds: { kind: WaterAlertKind; count: number }[];
  };
  /** MONTHLY-REPORT-EMAIL-2650: live incidents - counts and medians only (never a title or a note) */
  incidents?: {
    opened: number;
    closed: number;
    open_end: number;
    median_ack_min: number | null;
    median_close_min: number | null;
    by_source: { source: IncidentSource; count: number }[];
    by_floor: { name: string | null; count: number }[];
  };
  /** MONTHLY-REPORT-EMAIL-2650: the vendors' cost claims per currency (amounts in minor units) and per department */
  costs?: {
    totals: CostTotal[];
    departments: { name: string; currency: string; approved_minor: number; pending_minor: number; claims: number }[];
    claims: number;
  };
  /** MONTHLY-REPORT-EMAIL-2650: camera / recorder availability from the disconnection alerts */
  uptime?: {
    cameras: number;
    full: number;
    avg_pct: number | null;
    outages: number;
    down_min: number;
    lowest: UptimeRow[];
    recorders: UptimeRow[];
    /** review 3: set = measured from then only (the notification history keeps no older outages) */
    measured_from?: string | null;
    /** REPORT-MORE-2670 (review F5): the site's local day of `measured_from` / `upgrade_at` (absent in a model of an older version) */
    measured_from_day?: string | null;
    /** REPORT-UPTIME-2650: the minutes a break lasts before it is told, as set now (recorder null = the recorders' alerts are off).
     * REPORT-MORE-2670 (review R1-5): `recorder` is the longest wait of a recorder, `recorder_low` the shortest when it is shorter (the first
     * recorder's own alert) */
    wait_min?: { camera: number; recorder: number | null; recorder_low?: number };
    /** review R1-1: recorder rows of before the upgrade to 2.64.1 left out for the cameras this month, and that moment (null = not known) */
    spared?: number;
    upgrade_at?: string | null;
    upgrade_day?: string | null;
    /** REPORT-MORE-2670: cameras a deny takes away from this reader - not listed; every total is over the cameras listed */
    hidden?: number;
  };
  /** RECORDING-PROOF-2640: the month's nightly recording proof (recording_proof.month_summary): finished nights only */
  recording?: {
    timezone: string;
    first_day: string;
    last_day: string;
    /** a hole in a continuous camera's recording longer than this many minutes is a gap */
    gap_min: number;
    cameras: RecordingRow[];
    totals: { cameras: number; days: number; gaps: number; gap_s: number; below: number; unknown_days: number; clean: boolean;
      /** PROOF-FIX-2641: nights that were only partly checked (no look for gaps within the day), and cameras whose recorder is still filling
       * (they count in `below`) */
      events_days: number; filling: number;
      /** REPORTS-SCOPE-2660: cameras a deny takes away from this reader - not listed; every other total is over the cameras listed */
      hidden?: number };
  };
  elevators?: { items: { name: string; fault_min: number; out_min: number; fire_min: number; history_from: string | null; has_data: boolean }[]; down_min: number };
  generator?: {
    /** false = the viewer may see the run counts only (no generator.view): `devices` is empty. */
    alerts?: boolean;
    devices: { name: string; critical: number; alert: number; info: number; total: number; top: { key: string; count: number }[] }[];
    total: number;
    critical: number;
    /** null = the installation keeps the run counts from this viewer (setting `report.generator_runs`). */
    runs?: GeneratorRuns | null;
  };
  temperature?: { units: { name: string; alarms: number; warnings: number; out_min: number; offline: number }[]; alarms: number; out_min: number };
  doors?: {
    configured: boolean;
    total: { openings: number; explained: number; unexplained: number; unverifiable: number };
    ranking: { key: string; name: string; unexplained: number }[];
    doors: { name: string; openings: number; unexplained: number; unverifiable: number }[];
    /** FIX-UTIL3-2571 (CU3-06): the state history's covered span - `history_from` set = partial (kept from then); `has_history` false = none */
    history_from?: string | null;
    has_history?: boolean;
  };
  cameras?: { events: number; minutes: number; top: { name: string | null; count: number; minutes: number }[]; watched?: number;
    /** REPORT-MORE-2670: cameras a deny takes away from this reader - their faults are not listed or counted */
    hidden?: number };
  waste?: {
    minutes: { empty_room: number; after_hours: number };
    top: WasteItem[];
    anomalies: number;
    anomaly_top: EnergyAnomaly[];
    /** CU3-06: the device minutes' covered span (the night anomalies come from the energy store and are not affected) */
    history_from?: string | null;
    has_history?: boolean;
  };
}
type WaterAlertKind = 'night_flow' | 'abnormal' | 'burst' | 'offline' | 'health';
export type IncidentSource = 'alarm' | 'event' | 'notification' | 'manual';
interface CostTotal {
  currency: string;
  approved_minor: number;
  pending_minor: number;
  claims: number;
  tickets: number;
  labor_minor: number;
  parts_minor: number;
  travel_minor: number;
  other_minor: number;
  /** review 8: the split was scaled to the approved amount (a partial approval) - it never adds up to more than the whole */
  split_scaled?: boolean;
}
interface UptimeRow {
  name: string;
  pct: number;
  outages: number;
  down_min: number;
}
interface RecordingRow {
  name: string;
  days_checked: number;
  recorded_s: number;
  gaps: number;
  gap_s: number;
  /** how far back the recorder kept the camera's recordings: the month's lowest and the last night's (null = never measured) */
  days_kept_min: number | null;
  days_kept_last: number | null;
  target_days: number;
  /** nights on which the days kept were under the target */
  below_days: number;
  /** PROOF-FIX-2641: nights that were only partly checked: then no "0" gaps for this camera */
  events_days: number;
}
interface GeneratorRuns {
  devices: { name: string; runs: number; hours: number; longest_min: number; meter_hours: number | null }[];
  runs: number;
  hours: number;
  min_run_s: number;
}
export interface ReportModel {
  v: number;
  lang: 'he' | 'en';
  month: string;
  zone: string;
  from: number;
  to: number;
  generated: number;
  sections: SectionId[];
  omitted: OmittedSection[];
  data: ReportData;
  digest: string;
  filename: string;
  /** MONTHLY-REPORT-EMAIL-2650: the cover's names (the project or first building; the installer while the white label is on) */
  site?: { name: string; installer: string | null };
}
export interface ReportQuery {
  month?: string;
  sections?: readonly SectionId[];
  lang: 'he' | 'en';
}
const reportQs = (q: ReportQuery) => {
  const p = new URLSearchParams({ lang: q.lang });
  if (q.month) p.set('month', q.month);
  if (q.sections) p.set('sections', q.sections.join(','));
  return p.toString();
};
export const getReport = (q: ReportQuery) => get<ReportModel>(`reports/building/preview?${reportQs(q)}`);

/** The PDF through the browser's own download. A failure throws the server's ApiError (503 `pdf_*`, 422 too large, 404 off, 403). */
export async function downloadReportPdf(q: ReportQuery): Promise<void> {
  const { blob, headers } = await apiBlob(`reports/building.pdf?${reportQs(q)}`);
  saveBlob(blob, dispositionName(headers.get('Content-Disposition'), `building-report-${q.month ?? 'last'}.pdf`));
}

// ---------------------------------------------------------------- the scheduled monthly delivery (slice 3)

type DeliveryProblem = 'no_channel' | 'email_not_configured' | 'no_recipients' | 'report_off' | 'viewing_no_recipients';
type RecipientReach = 'ok' | 'no_address' | 'no_consent' | 'no_permission';
type MailReach = 'ok' | 'no_address' | 'no_permission';
type SendStatus = 'queued' | 'held' | 'retry' | 'sent' | 'failed' | 'skipped';
interface DeliveryConfig {
  /** On only after setup AND an explicit switch (needs system.configure). */
  enabled: boolean;
  enabled_at: string | null;
  dom: number;
  at: string;
  /** NOTIFY-LANG-SENDERS-2520: `recipient` = each recipient's own language (a user's interface language; an address's owner's). */
  lang: 'he' | 'en' | 'recipient';
  /** The installation's notification addresses (Settings › notifications › e-mail). */
  email: boolean;
  whatsapp: boolean;
  /** WhatsApp recipients (user ids). */
  users: string[];
  /** MONTHLY-REPORT-EMAIL-2650: people who get the report at their own e-mail, built with their own permissions. */
  email_users: string[];
  /** MONTHLY-REPORT-EMAIL-2650: the full PDF goes with the e-mail (default on). */
  attach_pdf: boolean;
  /** Re-review M3: the month's signed recording certificate goes with the PDF - its own switch, off by default; turning it on needs
   * reports.building (the certificate lists every camera on the site). */
  attach_certificate: boolean;
}
export interface DeliveryRecipient {
  id: string;
  name: string;
  /** WhatsApp reach */
  reach: RecipientReach;
  /** MONTHLY-REPORT-EMAIL-2650: the reach of his own e-mail and its masked form (d***@example.com) */
  email_reach: MailReach;
  email_hint: string | null;
  roles: string[];
}
export interface DeliveryLogRow {
  id: string;
  month: string;
  /** SHIFT-AUTO-2670: which report; `viewing` rows only for a caller who may open that report */
  document: 'building' | 'viewing';
  channel: 'email' | 'whatsapp';
  /** a person's name, or a masked address (null = an address no longer configured) */
  recipient: string | null;
  recipient_kind: 'user' | 'address';
  status: SendStatus;
  reason: string | null;
  attempts: number;
  at: string | null;
  retryable: boolean;
  /** review 7: planned two or more months after its report month - "sent late" */
  late: boolean;
}
export interface DeliveryTestResult {
  status: 'sent' | 'failed';
  reason: string | null;
  attached: boolean;
  month: string;
  to: string;
  at: string;
}
type DeliveryLast = { month: string; counts: Record<string, number>; unknown?: number };
type DeliveryLastTest = Omit<DeliveryTestResult, 'status' | 'month' | 'to' | 'at'> & { status: string | null; month: string | null; to: string | null; at: string | null; by: string | null };
/** SHIFT-AUTO-2670: the camera viewing report by e-mail - its own switch and readers, on the building report's day and hour. */
export interface DeliveryViewing {
  enabled: boolean;
  users: string[];
  problems: DeliveryProblem[];
  /** people who may open the viewing report (and people already chosen); the others are a count */
  recipients: DeliveryRecipient[];
  ineligible: number;
  last: DeliveryLast | null;
  last_test: DeliveryLastTest | null;
  next_send: string | null;
}
export interface DeliveryAnswer {
  config: DeliveryConfig;
  /** What is still missing before the delivery can be switched on ([] = the setup is complete). */
  problems: DeliveryProblem[];
  email_ready: boolean;
  /** review 6: only people who may read the report (and people already chosen); the others are a count */
  recipients: DeliveryRecipient[];
  ineligible: number;
  /** review 2: sections a newer version added that the delivery does not send until the section choice is saved */
  held_sections: SectionId[];
  planned_month: string | null;
  /** `unknown` (FIX-UTIL3-2571, CU3-09): reports that may not have arrived - never resent automatically, for a manual check */
  last: DeliveryLast | null;
  /** MONTHLY-REPORT-EMAIL-2650: the latest ledger rows, the last test, the notification addresses (masked) and the next send instant */
  log: DeliveryLogRow[];
  last_test: DeliveryLastTest | null;
  addresses: { key: string; hint: string }[];
  next_send: string | null;
  /** null = the caller may not open the camera viewing report (audit.read), so nothing about it is said */
  viewing: DeliveryViewing | null;
  can_enable: boolean;
  /** the caller's own e-mail, masked (the test picker's "to me"); null = none set */
  me_email: string | null;
  /** re-review M3: this build has the recording certificate (the switch is shown only then) */
  certificate_available: boolean;
  /** re-review M3: the caller holds reports.building and may turn the certificate switch on */
  can_certificate: boolean;
}
export type DeliveryEdit = Partial<Pick<DeliveryConfig, 'dom' | 'at' | 'lang' | 'email' | 'whatsapp' | 'users' | 'email_users' | 'attach_pdf' | 'attach_certificate'>> & { viewing?: boolean; viewing_users?: string[] };
export const getDelivery = () => get<DeliveryAnswer>('reports/building/delivery');
/** LOST-EDITS-REST-2830: only what the form changed, each with the value it had when the form was opened (409 `changed_meanwhile`). */
export const changeDelivery = (changes: DeliveryEdit, was: DeliveryEdit) => patch<DeliveryAnswer>('reports/building/delivery', { changes, was });
/** The switch by itself: it needs its own permission and a complete setup. */
export const switchDelivery = (enabled: boolean) => put<DeliveryAnswer>('reports/building/delivery', { enabled });
/** 422 `setup_incomplete`: the missing pieces (`details.fields`). */
export const isSetupIncomplete = (err: unknown): boolean => err instanceof ApiError && err.status === 422 && err.body.code === 'setup_incomplete';
/** MONTHLY-REPORT-EMAIL-2650: the previous month's report now, to my own e-mail (`me`) or one notification address (its key). */
export const sendDeliveryTest = (to: string, document?: 'viewing') => post<DeliveryTestResult>('reports/building/delivery/test', { to, ...(document ? { document } : {}) });
/** MONTHLY-REPORT-EMAIL-2650: queue the month's undelivered rows again (`include_unknown`: also those that may have arrived). */
export const retryDelivery = (month: string, includeUnknown = false) =>
  post<DeliveryAnswer & { queued: number }>('reports/building/delivery/retry', { month, include_unknown: includeUnknown });

/* MONTHLY-REPORT-EMAIL-2650: what the delivery card reads from these routes, compared at compile time with the backend's answers
 * (./generated/wire-insights.ts; api/wire-fit.ts). */
export type WireContract = WireFits<
  [
    WireFit<InsightsRoutes['GET /api/v1/reports/building/delivery'], DeliveryAnswer>,
    WireFit<InsightsRoutes['PUT /api/v1/reports/building/delivery'], DeliveryAnswer>,
    WireFit<InsightsRoutes['PATCH /api/v1/reports/building/delivery'], DeliveryAnswer>,
    WireFit<InsightsRoutes['POST /api/v1/reports/building/delivery/test'], DeliveryTestResult>,
    WireFit<InsightsRoutes['POST /api/v1/reports/building/delivery/retry'], DeliveryAnswer & { queued: number }>,
  ]
>;
