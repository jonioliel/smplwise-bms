/**
 * CR-LIVEEVENT100: the live event mode against the add-on backend (routers/incidents.py). Read-mostly: the only writes are the incident's
 * own (open, acknowledge, note, close) and its settings (system.configure). Nothing here operates a door, an alarm or a camera.
 * Without a backend (the static demo) every call answers fake data in the shape of the API, so the screen can be reviewed.
 */
import { api, get, post, put } from './client';
import { canAnywhere, isApi } from './session';
import { isoZ } from './day-format';
import { tr } from '../i18n/msg/api-video';
import { it, PROC_CONTACT_KEY, PROC_TYPE_KEY, procStepKey } from '../i18n/incidents';
import type { DemoQueueRow } from './incidents-demo';
import { addressOpen } from '../shell/page-gate';

type IncidentStatus = 'open' | 'closed';
type IncidentSource = 'alarm' | 'event' | 'notification' | 'manual';
type StepKind = 'opened' | 'notified' | 'acked' | 'door_open' | 'door_state' | 'note' | 'event_added' | 'closed'
  // ALARM-PROCEDURE-2660: the procedure handling (incident_log)
  | 'assigned' | 'unassigned' | 'step_done' | 'step_undone' | 'procedure_set' | 'type_raised';

export interface IncidentStep {
  at: string;
  kind: StepKind;
  actor: string | null;
  actor_kind: 'user' | 'system' | 'access_control';
  ref_type: string | null;
  ref_id: string | null;
  text: string | null;
  recipients?: string[];
  unconfirmed?: boolean;
  /** ALARM-PROCEDURE-2660: the class of the closing, on the `closed` step. */
  classification?: Classification;
  /** ALARM-PROCEDURE-2660 review M3: why the procedure was changed while required steps were open (`procedure_set`). */
  reason?: string;
}

// ---------------------------------------------------------------- ALARM-PROCEDURE-2660: the operator's procedure (stage 1)

export const INCIDENT_TYPES = ['intrusion', 'fire', 'door_forced', 'door_held', 'panic', 'device_offline', 'general'] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];
export const CLASSIFICATIONS = ['real', 'false_alarm', 'test', 'technical_fault'] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

/** One step of the incident's checklist, as the page draws it (who and when in UTC; shown in the site's zone). */
export interface ChecklistStep {
  id: string;
  kind: 'check' | 'call';
  required: boolean;
  text: string;
  hint: string;
  contact: { name: string; phone: string } | null;
  done: boolean;
  done_at: string | null;
  done_by: string | null;
}
interface IncidentProcedure { id: string; name: string; builtin: boolean; note: string; steps: ChecklistStep[]; done: number; total: number; required_open: number }
/** `available` (review L2): false when the handler was deactivated or lost events.ack at the floor after the assignment; null on a closed list row. */
interface IncidentAssignee { user_id: string; name: string; at: string | null; is_me: boolean; available?: boolean | null }
/** The answer of every procedure action on one incident. */
export interface IncidentHandling {
  id: string; status: IncidentStatus; incident_type: IncidentType | null; type_label: string | null; procedure: IncidentProcedure | null;
  assignee: IncidentAssignee | null; changed: boolean;
}
export interface AssigneeOption { user_id: string; name: string; is_me: boolean }
interface IncidentAssignees { assignees: AssigneeOption[]; current: string | null; can_assign: boolean }

/** A procedure template (Settings): a built-in per type (edited or not) or a custom one. */
interface TemplateStep {
  id: string;
  kind: 'check' | 'call';
  required: boolean;
  text: string;
  hint: string;
  contact: { name: string; phone: string; ref: string | null } | null;
}
export interface ProcedureTemplate {
  id: string; name: string; incident_type: IncidentType | null; builtin: boolean; customized: boolean; active: boolean; note: string;
  steps: TemplateStep[]; revision: number; updated_at: string | null; updated_by: string | null;
}
interface ProcedureLimits { max_steps: number; max_custom: number; name_max: number; text_max: number; hint_max: number; note_max: number; contact_name_max: number; phone_max: number }
export interface ProcedureList { procedures: ProcedureTemplate[]; types: { key: IncidentType; label: string }[]; can_edit: boolean; enabled: boolean; limits: ProcedureLimits }
/** What the editor sends (a step without an id gets one from the server). */
export interface ProcedureDraft {
  name: string; note: string; active: boolean;
  steps: { id?: string; kind: 'check' | 'call'; required: boolean; text: string; hint: string; contact: { name: string; phone: string; ref: string | null } | null }[];
}
interface CloseBody { note?: string; classification?: Classification; override_reason?: string }

export interface IncidentSettings {
  'incident.enabled': boolean;
  'incident.auto_open.alarm': boolean;
  'incident.merge_window_s': number;
  'incident.max_live': number;
  'incident.max_live_phone': number;
  'incident.snapshot_refresh_s': number;
  'incident.refresh_s': number;
  'incident.hidden_stop_s': number;
  'incident.door_window_s': number;
  'incident.near_radius_pct': number;
  'incident.red_dot': 'active' | 'off';
  'incident.header_clock': boolean;
  'incidents.retention_days': number;
  'incident.procedures.enabled': boolean;
  /** TENANTS-ANSWERS-B-2690 Q31: the statistics' "needs a look" thresholds (absent from older servers: the defaults) */
  'incident.stats.look_min': number;
  'incident.stats.look_share': number;
}
export type IncidentSettingKey = keyof IncidentSettings;
export type SettingBound = { kind: 'int'; min: number; max: number; default: number } | { kind: 'enum'; choices: string[]; default: string } | { kind: 'bool'; default: boolean };

export interface Incident {
  id: string;
  status: IncidentStatus;
  source: IncidentSource;
  source_ref: string | null;
  source_label: string;
  title: string;
  building_id: string | null;
  building_name: string | null;
  floor_id: string | null;
  floor_name: string | null;
  anchor_id: string | null;
  x: number | null;
  y: number | null;
  zone: string | null;
  opened_at: string;
  opened_by: string;
  opened_by_name: string | null;
  acked_at: string | null;
  acked_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  close_note: string | null;
  event_label: string | null;
  /** ALARM-PROCEDURE-2660 (absent on a server before it). */
  incident_type?: IncidentType | null;
  type_label?: string | null;
  assignee?: IncidentAssignee | null;
  classification?: Classification | null;
  override_reason?: string | null;
  /** ALARM-STATS-2670: the incident's place in the queue (the list alone, its open rows, while the procedures are on). */
  queue?: { state: IncidentQueueState; urgency: IncidentUrgency; since: string; seen_at: string | null };
}

/** ALARM-STATS-2670: `waiting` = nobody responded yet, `seen` = somebody did but nobody handles it, `handled` = somebody who can handles it. */
export type IncidentQueueState = 'waiting' | 'seen' | 'handled';
export type IncidentUrgency = 'high' | 'medium' | 'low';

export interface IncidentDetail extends Incident {
  steps: IncidentStep[];
  pending: string[];
  can_ack: boolean;
  can_case: boolean;
  can_audit: boolean;
  can_configure: boolean;
  settings: IncidentSettings;
  policy: string;
  /** ALARM-PROCEDURE-2660: the procedures switch and the incident's checklist (null = none). */
  procedures_on?: boolean;
  procedure?: IncidentProcedure | null;
}

interface IncidentCamera { camera_id: string; name: string; relation: string; relation_label: string; distance: number }
export interface IncidentCameras { cameras: IncidentCamera[]; withheld: boolean; max_live: number; max_live_phone: number; snapshot_refresh_s: number }
interface IncidentDoor {
  entity_id: string; name: string; area_name: string | null; domain: string; state: string | null; open: boolean | null; since: string | null;
  available: boolean | null; station_id?: string; door?: number;
}
export interface IncidentDoors { doors: IncidentDoor[]; state_visible: boolean; window: { from: string; to: string }; window_s: number }
/** `open_ids` (ALARM-PROCEDURE-2660 review M1): the open incidents this viewer may read, newest first (at most 500). */
export interface IncidentSummary { enabled: boolean; open: number; latest_id: string | null; latest_title?: string | null; open_ids?: string[]; red_dot: 'active' | 'off' }
/** `queue` (ALARM-STATS-2670): only while the procedures are on - the open incidents come first, in the queue's order. */
export interface IncidentList {
  incidents: Incident[]; retention_days: number; can_open: boolean; can_configure: boolean; settings: Partial<IncidentSettings>;
  queue?: { open: number; unhandled: number; unseen: number };
}
export interface SettingsAnswer { settings: IncidentSettings; bounds: Record<IncidentSettingKey, SettingBound>; can_edit: boolean; notify_source?: string; policy?: string }

export const DEFAULT_SETTINGS: IncidentSettings = {
  'incident.enabled': false, 'incident.auto_open.alarm': false, 'incident.merge_window_s': 300, 'incident.max_live': 4, 'incident.max_live_phone': 1,
  'incident.snapshot_refresh_s': 10, 'incident.refresh_s': 10, 'incident.hidden_stop_s': 30, 'incident.door_window_s': 600, 'incident.near_radius_pct': 20,
  'incident.red_dot': 'active', 'incident.header_clock': true, 'incidents.retention_days': 365, 'incident.procedures.enabled': false,
  'incident.stats.look_min': 3, 'incident.stats.look_share': 50,
};
export const DEFAULT_BOUNDS: Record<IncidentSettingKey, SettingBound> = {
  'incident.enabled': { kind: 'bool', default: false },
  'incident.auto_open.alarm': { kind: 'bool', default: false },
  'incident.merge_window_s': { kind: 'int', min: 0, max: 3600, default: 300 },
  'incident.max_live': { kind: 'int', min: 1, max: 6, default: 4 },
  'incident.max_live_phone': { kind: 'int', min: 1, max: 2, default: 1 },
  'incident.snapshot_refresh_s': { kind: 'int', min: 5, max: 120, default: 10 },
  'incident.refresh_s': { kind: 'int', min: 5, max: 120, default: 10 },
  'incident.hidden_stop_s': { kind: 'int', min: 5, max: 600, default: 30 },
  'incident.door_window_s': { kind: 'int', min: 60, max: 3600, default: 600 },
  'incident.near_radius_pct': { kind: 'int', min: 5, max: 60, default: 20 },
  'incident.red_dot': { kind: 'enum', choices: ['active', 'off'], default: 'active' },
  'incident.header_clock': { kind: 'bool', default: true },
  'incidents.retention_days': { kind: 'int', min: 30, max: 3650, default: 365 },
  'incident.procedures.enabled': { kind: 'bool', default: false },
  'incident.stats.look_min': { kind: 'int', min: 1, max: 50, default: 3 },
  'incident.stats.look_share': { kind: 'int', min: 1, max: 100, default: 50 },
};

// ---------------------------------------------------------------- the static demo (no backend): fake data, never a real name or place

const DEMO_NOW = Date.now();
const ago = (s: number) => isoZ(DEMO_NOW - s * 1000);
const DEMO_ID = 'demo-incident';
let demoSettings: IncidentSettings = { ...DEFAULT_SETTINGS, 'incident.enabled': true, 'incident.procedures.enabled': true };
const demoBase = (): IncidentDetail => ({
  // i18n-keep-start: demo data: invented names, as the api demo stores
  id: DEMO_ID, status: 'open', source: 'alarm', source_ref: 'alarm_control_panel.demo', source_label: tr('אזעקת פריצה'), title: tr('פריצה · {name}', { name: 'דלת חניון -1' }),
  building_id: 'b0', building_name: 'בניין א', floor_id: 'f0', floor_name: 'קומה -1', anchor_id: null, x: 0.3, y: 0.55, zone: 'אזור 3 · חניון',
  opened_at: ago(252), opened_by: 'system', opened_by_name: tr('המערכת'), acked_at: ago(200), acked_by: 'דנה כהן', closed_at: null, closed_by: null, close_note: null,
  event_label: tr('אזעקת פריצה'),
  steps: [
    { at: ago(262), kind: 'opened', actor: null, actor_kind: 'system', ref_type: 'alarm', ref_id: null, text: tr('אזעקת פריצה · {zone}', { zone: 'אזור 3' }) },
    { at: ago(247), kind: 'notified', actor: null, actor_kind: 'system', ref_type: 'notification', ref_id: 'n1', text: '3', recipients: ['דנה כהן', 'מיכל בר', 'יוסי לוי'] },
    { at: ago(219), kind: 'door_open', actor: 'יוסי לוי', actor_kind: 'user', ref_type: 'door', ref_id: 'lock.demo_parking', text: 'דלת חניון -1' },
    { at: ago(200), kind: 'acked', actor: 'דנה כהן', actor_kind: 'user', ref_type: null, ref_id: null, text: 'first' },
    { at: ago(124), kind: 'event_added', actor: null, actor_kind: 'system', ref_type: 'alarm', ref_id: null, text: tr('{name} נפתחה', { name: 'יציאת חירום מרתף' }) },
    { at: ago(92), kind: 'note', actor: 'דנה כהן', actor_kind: 'user', ref_type: null, ref_id: null, text: 'שומר בדרך לחניון' },
  ],
  pending: ['מיכל בר', 'יוסי לוי'], can_ack: true, can_case: true, can_audit: true, can_configure: true, settings: demoSettings,
  policy: tr('מצב אירוע חי מציג מידע בלבד.'),
  // i18n-keep-end
});
const demoIncident = (): IncidentDetail => {
  const d = demoBase();
  return { ...d, ...demoHandling(d.acked_by ?? '') };
};
// ALARM-PROCEDURE-2660: the demo's procedure (the built-in intrusion steps, in the catalogue's words) - two steps ticked by the operator who
// acknowledged, the incident assigned to her
const DEMO_TICKS: Record<string, number> = { look: 190, send: 150 };
let demoTicks: Record<string, number | null> = { ...DEMO_TICKS };
let demoProcedureType: IncidentType = 'intrusion';
let demoAssignee: string | null = 'first';
const DEMO_STEPS: Record<IncidentType, [string, boolean, ('police' | 'fire' | 'ambulance' | 'supervisor')?][]> = {
  intrusion: [['look', true], ['send', true], ['police', false, 'police'], ['manager', false], ['note', true]],
  fire: [['look', true], ['call', true, 'fire'], ['evacuate', true], ['meet', false], ['note', true]],
  door_forced: [['look', true], ['log', false], ['send', true], ['police', false, 'police'], ['note', true]],
  door_held: [['look', true], ['close', true], ['verify', false], ['note', true]],
  panic: [['look', true], ['callback', true, 'supervisor'], ['send', true], ['police', false, 'police'], ['ambulance', false, 'ambulance'], ['note', true]],
  device_offline: [['health', true], ['around', false], ['tech', true], ['note', false]],
  general: [['look', true], ['tell', false], ['note', true]],
};
const DEMO_PHONE: Record<string, string> = { police: '100', fire: '102', ambulance: '101', supervisor: '' };
function demoProcedure(operator: string): IncidentProcedure {
  const steps: ChecklistStep[] = DEMO_STEPS[demoProcedureType].map(([id, required, contact]) => {
    const at = demoTicks[id];
    const done = typeof at === 'number';
    return { id, kind: contact ? 'call' : 'check', required, text: it(procStepKey(demoProcedureType, id)), hint: '',
      contact: contact ? { name: it(PROC_CONTACT_KEY[contact]), phone: DEMO_PHONE[contact] } : null,
      done, done_at: done ? ago(at) : null, done_by: done ? operator : null };
  });
  const done = steps.filter((s) => s.done).length;
  return { id: `builtin:${demoProcedureType}`, name: it(PROC_TYPE_KEY[demoProcedureType]), builtin: true, note: '', steps, done, total: steps.length,
    required_open: steps.filter((s) => s.required && !s.done).length };
}
function demoHandling(operator: string): Pick<IncidentDetail, 'incident_type' | 'type_label' | 'procedure' | 'procedures_on' | 'assignee' | 'classification' | 'override_reason'> {
  const on = demoSettings['incident.procedures.enabled'];
  return { incident_type: demoProcedureType, type_label: it(PROC_TYPE_KEY[demoProcedureType]), procedures_on: on, procedure: on ? demoProcedure(operator) : null,
    assignee: on && demoAssignee ? { user_id: demoAssignee === 'me' ? 'demo-me' : 'demo-operator', name: demoAssignee === 'me' ? it('demoMe') : operator, at: ago(195), is_me: demoAssignee === 'me' } : null,
    classification: null, override_reason: null };
}
// i18n-keep-start: demo data: invented names, as the api demo stores
const DEMO_CAMERAS: IncidentCameras = {
  cameras: [
    { camera_id: 'c1', name: 'חניון -1 מזרח', relation: 'same_zone', relation_label: tr('אותו חדר'), distance: 0.05 },
    { camera_id: 'c2', name: 'מסדרון מרתף', relation: 'adjacent_zone', relation_label: tr('חדר סמוך'), distance: 0.2 },
    { camera_id: 'c3', name: 'חדר מכונות', relation: 'adjacent_zone', relation_label: tr('חדר סמוך'), distance: 0.3 },
    { camera_id: 'c4', name: 'כניסה M1', relation: 'nearby', relation_label: tr('בקרבת מקום'), distance: 0.4 },
  ],
  withheld: false, max_live: 4, max_live_phone: 1, snapshot_refresh_s: 10,
};
const DEMO_DOORS: IncidentDoors = {
  doors: [
    { entity_id: 'lock.demo_parking', name: 'דלת חניון -1', area_name: 'חניון', domain: 'lock', state: 'unlocked', open: true, since: ago(219), available: true },
    { entity_id: 'binary_sensor.demo_exit', name: 'יציאת חירום מרתף', area_name: 'מסדרון', domain: 'binary_sensor', state: 'on', open: true, since: ago(124), available: true },
    { entity_id: 'lock.demo_machine', name: 'דלת חדר מכונות', area_name: 'חדר מכונות', domain: 'lock', state: 'locked', open: false, since: ago(1600), available: true },
  ],
  state_visible: true, window: { from: ago(852), to: ago(0) }, window_s: 600,
};
const DEMO_CLOSED: Incident[] = [
  { ...demoIncident(), id: 'd2', status: 'closed', classification: 'test', assignee: null, source: 'manual', source_label: tr('פתיחה ידנית'), title: tr('תרגיל · {name}', { name: 'חניון -1' }), opened_at: ago(4 * 86400), closed_at: ago(4 * 86400 - 1320), x: null, y: null },
  { ...demoIncident(), id: 'd3', status: 'closed', classification: 'false_alarm', assignee: null, source: 'event', source_label: tr('מרכז האירועים'), title: tr('חדירה לאזור · {name}', { name: 'יציאת חירום 2' }), opened_at: ago(6 * 86400), closed_at: ago(6 * 86400 - 1020), x: null, y: null },
  // i18n-keep-end
];
let demoOpen = true;
/** ALARM-STATS-2670: the demo's queue - the demo incident (handled) and four more, in the server's order (urgency, nobody handling, longest
 * wait). The invented rows are a demo store (api/incidents-demo.ts), loaded on demand (CR-MOCKS-LAZY-2436). */
async function demoQueue(): Promise<Incident[]> {
  const { DEMO_QUEUE_BEFORE, DEMO_QUEUE_AFTER } = await import('./incidents-demo');
  const own = demoIncident();
  const row = ([id, type, urgency, state, name, floor, s, who]: DemoQueueRow): Incident => ({
    ...own, id, incident_type: type, type_label: it(PROC_TYPE_KEY[type]), title: `${it(PROC_TYPE_KEY[type])} · ${name}`, floor_name: floor, opened_at: ago(s), assignee: who ? { user_id: `demo-${id}`, name: who, at: ago(s - 60), is_me: false, available: true } : null,
    queue: { state, urgency, since: ago(who ? s - 60 : s), seen_at: state === 'waiting' ? null : ago(s - 45) },
  });
  const mine = demoOpen ? [{ ...own, assignee: own.assignee ? { ...own.assignee, available: true } : null, queue: { state: own.assignee ? 'handled' : 'seen', urgency: 'high', since: own.assignee?.at ?? own.opened_at, seen_at: own.acked_at } } as Incident] : [];
  return [...DEMO_QUEUE_BEFORE.map(row), ...mine, ...DEMO_QUEUE_AFTER.map(row)];
}

// ---------------------------------------------------------------- calls

export async function incidentSummary(): Promise<IncidentSummary> {
  if (!isApi()) return { enabled: true, open: demoOpen ? 1 : 0, latest_id: demoOpen ? DEMO_ID : null, latest_title: demoIncident().title, open_ids: demoOpen ? [DEMO_ID] : [], red_dot: demoSettings['incident.red_dot'] };
  return get<IncidentSummary>('incidents/summary');
}

/** The closed incidents one read of the list brings (the server's default, asked for by name): the latest ones. The list says so when it
 * holds this many (review L6) - the older ones of the retention window are in the reports. */
export const CLOSED_LIMIT = 50;

/** The list holds the latest closed incidents only: as many as one read brings. */
export const closedCapped = (closed: number): boolean => closed >= CLOSED_LIMIT;

export async function listIncidents(status: 'open' | 'closed' | 'all' = 'all'): Promise<IncidentList> {
  if (!isApi()) {
    const on = demoSettings['incident.procedures.enabled'];
    const open = on ? await demoQueue() : demoOpen ? [demoIncident()] : [];
    const all = [...open, ...DEMO_CLOSED];
    const queue = { open: open.length, unhandled: open.filter((i) => i.queue?.state !== 'handled').length, unseen: open.filter((i) => i.queue?.state === 'waiting').length };
    return { incidents: all.filter((i) => status === 'all' || i.status === status), retention_days: 365, can_open: true, can_configure: true, settings: demoSettings, ...(on ? { queue } : {}) };
  }
  return get<IncidentList>(`incidents?status=${status}&limit=${CLOSED_LIMIT}`);
}

export async function getIncident(id: string): Promise<IncidentDetail> {
  if (!isApi()) return { ...demoIncident(), status: demoOpen ? 'open' : 'closed', settings: demoSettings };
  return get<IncidentDetail>(`incidents/${encodeURIComponent(id)}`);
}

export async function incidentCameras(id: string): Promise<IncidentCameras> {
  if (!isApi()) return { ...DEMO_CAMERAS, max_live: demoSettings['incident.max_live'], max_live_phone: demoSettings['incident.max_live_phone'] };
  return get<IncidentCameras>(`incidents/${encodeURIComponent(id)}/cameras`);
}

export async function incidentDoors(id: string): Promise<IncidentDoors> {
  if (!isApi()) return DEMO_DOORS;
  return get<IncidentDoors>(`incidents/${encodeURIComponent(id)}/doors`);
}

/** The map's "open here" and the alarm screen's button (CR §3 T4 / T1): only while the module is on and the caller holds events.ack
 * somewhere (the server checks it at the floor). */
export function mayOpenHere(moduleOn: boolean): boolean {
  return moduleOn && (!isApi() || (canAnywhere('events.ack') && addressOpen('#/investigate/incidents'))); // PAGE-ACCESS-2770: it goes to the incident's page
}

export async function openIncident(body: { event_id?: string; anchor_id?: string; floor_id?: string; x?: number; y?: number; title?: string; alarm_panel?: string; incident_type?: IncidentType }): Promise<{ incident: IncidentDetail; merged: boolean }> {
  if (!isApi()) {
    demoOpen = true;
    return { incident: demoIncident(), merged: false };
  }
  return post<{ incident: IncidentDetail; merged: boolean }>('incidents', body);
}

export async function ackIncident(id: string): Promise<IncidentDetail> {
  if (!isApi()) return demoIncident();
  return post<IncidentDetail>(`incidents/${encodeURIComponent(id)}/ack`);
}

export async function noteIncident(id: string, text: string): Promise<IncidentDetail> {
  if (!isApi()) return demoIncident();
  return post<IncidentDetail>(`incidents/${encodeURIComponent(id)}/note`, { text });
}

/** Close the incident. ALARM-PROCEDURE-2660: while the procedures are on the server requires `classification` and `note` (the reason), and
 * `override_reason` when required steps are still open (409 `procedure_incomplete` otherwise). */
export async function closeIncident(id: string, body: CloseBody = {}): Promise<IncidentDetail> {
  const clean: CloseBody = {};
  if (body.note?.trim()) clean.note = body.note.trim();
  if (body.classification) clean.classification = body.classification;
  if (body.override_reason?.trim()) clean.override_reason = body.override_reason.trim();
  if (!isApi()) {
    demoOpen = false;
    return { ...demoIncident(), status: 'closed', closed_at: new Date().toISOString(), close_note: clean.note ?? null, classification: clean.classification ?? null,
      override_reason: clean.override_reason ?? null };
  }
  return post<IncidentDetail>(`incidents/${encodeURIComponent(id)}/close`, clean);
}

// ---------------------------------------------------------------- ALARM-PROCEDURE-2660: the procedure of one incident, the templates

const demoHandlingAnswer = (changed: boolean): IncidentHandling => {
  const d = demoIncident();
  return { id: d.id, status: d.status, incident_type: d.incident_type ?? null, type_label: d.type_label ?? null, procedure: d.procedure ?? null, assignee: d.assignee ?? null, changed };
};

/** Tick (or untick) one step of the incident's checklist (events.ack at its floor; who and when are recorded). */
export async function tickStep(id: string, stepId: string, done: boolean): Promise<IncidentHandling> {
  if (!isApi()) {
    const was = typeof demoTicks[stepId] === 'number';
    demoTicks = { ...demoTicks, [stepId]: done ? 0 : null };
    return demoHandlingAnswer(was !== done);
  }
  return post<IncidentHandling>(`incidents/${encodeURIComponent(id)}/procedure/steps/${encodeURIComponent(stepId)}`, { done });
}

/** Assign the incident to a user (null = nobody); the server accepts only an active user with events.ack at the incident's floor. */
export async function assignIncident(id: string, userId: string | null): Promise<IncidentHandling> {
  if (!isApi()) {
    demoAssignee = userId === null ? null : userId === 'demo-me' ? 'me' : 'first';
    return demoHandlingAnswer(true);
  }
  return post<IncidentHandling>(`incidents/${encodeURIComponent(id)}/assign`, { user_id: userId });
}

export async function incidentAssignees(id: string): Promise<IncidentAssignees> {
  if (!isApi()) {
    const d = demoBase();
    return { assignees: [{ user_id: 'demo-me', name: it('demoMe'), is_me: true }, { user_id: 'demo-operator', name: d.acked_by ?? '', is_me: false }],
      current: demoAssignee === 'me' ? 'demo-me' : demoAssignee ? 'demo-operator' : null, can_assign: true };
  }
  return get<IncidentAssignees>(`incidents/${encodeURIComponent(id)}/assignees`);
}

/** Replace the incident's checklist with another procedure (the steps ticked so far stay in the chain). `reason` (review M3): required by the
 *  server while required steps are open (409 procedure_incomplete without it). */
export async function setIncidentProcedure(id: string, procedureId: string, reason?: string): Promise<IncidentHandling> {
  if (!isApi()) {
    const t = procedureId.replace('builtin:', '') as IncidentType;
    const changed = t !== demoProcedureType && (INCIDENT_TYPES as readonly string[]).includes(t);
    if (changed) {
      demoProcedureType = t;
      demoTicks = {};
    }
    return demoHandlingAnswer(changed);
  }
  return post<IncidentHandling>(`incidents/${encodeURIComponent(id)}/procedure`, { procedure_id: procedureId, ...(reason?.trim() ? { reason: reason.trim() } : {}) });
}

const DEMO_LIMITS: ProcedureLimits = { max_steps: 8, max_custom: 30, name_max: 60, text_max: 120, hint_max: 200, note_max: 300, contact_name_max: 60, phone_max: 24 };
let demoTemplates: ProcedureTemplate[] | null = null;
function demoTemplateList(): ProcedureTemplate[] {
  demoTemplates ??= INCIDENT_TYPES.map((t) => ({
    id: `builtin:${t}`, name: it(PROC_TYPE_KEY[t]), incident_type: t, builtin: true, customized: false, active: true, note: '', revision: 0, updated_at: null, updated_by: null,
    steps: DEMO_STEPS[t].map(([id, required, contact]) => ({ id, kind: contact ? 'call' : 'check', required, text: it(procStepKey(t, id)), hint: '',
      contact: contact ? { name: it(PROC_CONTACT_KEY[contact]), phone: DEMO_PHONE[contact], ref: null } : null })),
  }));
  return demoTemplates;
}

export async function listProcedures(): Promise<ProcedureList> {
  if (!isApi()) {
    return { procedures: demoTemplateList(), types: INCIDENT_TYPES.map((k) => ({ key: k, label: it(PROC_TYPE_KEY[k]) })), can_edit: true,
      enabled: demoSettings['incident.procedures.enabled'], limits: DEMO_LIMITS };
  }
  return get<ProcedureList>('incident-procedures');
}

function demoSave(id: string | null, draft: ProcedureDraft): ProcedureTemplate {
  const list = demoTemplateList();
  const cur = id ? list.find((p) => p.id === id) : undefined;
  const steps = draft.steps.map((s, i) => ({ ...s, id: s.id || `s${i + 1}` }));
  const next: ProcedureTemplate = { ...(cur ?? { id: `custom-${Date.now()}`, incident_type: null, builtin: false, revision: 0, updated_by: null }), ...draft, steps,
    customized: true, revision: (cur?.revision ?? 0) + 1, updated_at: new Date().toISOString() } as ProcedureTemplate;
  demoTemplates = cur ? list.map((p) => (p.id === id ? next : p)) : [...list, next];
  return next;
}

export async function createProcedure(draft: ProcedureDraft): Promise<{ procedure: ProcedureTemplate }> {
  if (!isApi()) return { procedure: demoSave(null, draft) };
  return post<{ procedure: ProcedureTemplate }>('incident-procedures', draft);
}

export async function updateProcedure(id: string, draft: ProcedureDraft, revision: number): Promise<{ procedure: ProcedureTemplate }> {
  if (!isApi()) return { procedure: demoSave(id, draft) };
  return put<{ procedure: ProcedureTemplate }>(`incident-procedures/${encodeURIComponent(id)}`, { ...draft, revision });
}

/** Delete a custom procedure, or put an edited built-in back to its default. */
export async function removeProcedure(id: string, revision: number): Promise<{ procedure: ProcedureTemplate | null; deleted: boolean; reset: boolean }> {
  if (!isApi()) {
    const cur = demoTemplateList().find((p) => p.id === id);
    if (cur?.builtin) {
      demoTemplates = null;
      const fresh = demoTemplateList().find((p) => p.id === id) ?? null;
      return { procedure: fresh, deleted: false, reset: true };
    }
    demoTemplates = demoTemplateList().filter((p) => p.id !== id);
    return { procedure: null, deleted: true, reset: false };
  }
  return api<{ procedure: ProcedureTemplate | null; deleted: boolean; reset: boolean }>(`incident-procedures/${encodeURIComponent(id)}?revision=${revision}`, { method: 'DELETE' });
}

export async function incidentSettings(): Promise<SettingsAnswer> {
  if (!isApi()) return { settings: demoSettings, bounds: DEFAULT_BOUNDS, can_edit: true, notify_source: 'incident.opened' };
  return get<SettingsAnswer>('incidents/settings');
}

export async function saveIncidentSettings(changes: Partial<IncidentSettings>): Promise<SettingsAnswer> {
  if (!isApi()) {
    demoSettings = { ...demoSettings, ...changes };
    return { settings: demoSettings, bounds: DEFAULT_BOUNDS, can_edit: true };
  }
  return put<SettingsAnswer>('incidents/settings', { settings: changes });
}

/** ALARM-STATS-2670: how many rows of the queue (or of the closed list beside it) one page holds in a window that high: the page never
 * scrolls (owner rule), so a low window shows fewer rows, not a cut one. */
export function queuePerPage(height: number, phone: boolean): number {
  if (phone) return height >= 800 ? 6 : height >= 720 ? 5 : 4;
  return height >= 760 ? 8 : 7;
}

/** Elapsed time `hh:mm:ss` between two instants (never negative). */
export function elapsed(fromIso: string, toMs: number = Date.now()): string {
  const s = Math.max(0, Math.floor((toMs - new Date(fromIso).getTime()) / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
