/**
 * WisKey (hikvision_intercom) through SMPLWISE (CR-005). This is the transport boundary of the port: where WisKey's own
 * panel calls `hass.callWS({ type: 'hikvision_intercom/overview' })`, the SMPLWISE screen calls `getIntercomOverview()`,
 * which asks the SMPLWISE backend; only the backend talks to Home Assistant. Phase 1a: read-only entry center; phase 1b:
 * the read-only activity log (`getIntercomEvents`) and people directory (`getIntercomPeople` / `getIntercomPerson`).
 * Phase 3: door release (`access.doors.open`, legacy name `access.release` - WXPERM), call answer / reject / hang up and a
 * spoken announcement (`access.call` since 2.4.9).
 */
import { ApiError, STATION_DOOR_MS, api, apiUrl, get, post, put } from './client';
import { commandId } from './request-id';
import { openReconnectingSocket, wsUrl, type SocketEnv } from './reconnecting-socket';
import { isoZ } from './day-format';
import { noteServerTime, serverNow } from './server-clock';
import type * as DoorWire from './generated/wire-access-control-door';
import type * as PeopleWire from './generated/wire-access-control-people';
import type * as CaptureWire from './generated/wire-access-control-capture';
import type { WireFit, WireFits } from './wire-fit';

/** A display zone as WisKey sends it (time.ts `DisplayZone`): an IANA zone, or a device's own DST rule. */
export type DisplayZone =
  | { kind: 'iana'; name: string }
  | { kind: 'device'; name: string; standard: number; delta: number; start: number[] | null; end: number[] | null };

export interface IntercomLock {
  physical_index: number;
  name: string | null;
}

/** The part of WisKey's `Station` the entry center shows (the backend drops the rest). Since B0 (D-006) it carries no
 * person data: no last access (name, employee number, event) and no people counts - a person's name reaches a screen
 * only through the activity log (`getIntercomEvents`). */
export interface IntercomStation {
  id: string;
  name: string;
  online: boolean;
  call_state: string;
  sync_state: string;
  lock_enabled: boolean;
  lock_count: number;
  /** The relays a release may name (WisKey `integrated_locks`, without the device's own api_id). */
  locks: IntercomLock[];
  has_camera: boolean;
  /** The station camera's HA entity id; null when WisKey names none (or a malformed one). A station with one has a
   * still at `intercomSnapshotUrl(id)` (through go2rtc), when `IntercomFeed.camera_access[id]` is `ready`. */
  camera_entity: string | null;
  last_error: string | null;
  last_seen: string | null;
  zone: DisplayZone | null;
}

export interface IntercomOverview {
  version: string | null;
  api_version: number | null;
  default_zone: DisplayZone | null;
  stations: IntercomStation[];
}

/** AKUVOX-MEDIA-2700: a station without a host from WisKey is shown from its Home Assistant camera through the bridge - `ready`, or
 * `bridge_too_old` (the bridge predates its stream-source service) / `needs_admin` (nobody who may read the camera's source has opened it
 * yet and its live video is not enabled in the camera settings). `no_host` is still "no host and no way through Home Assistant".
 * STATION-AKUVOX-NO-ACCOUNT-2780: a station with a host but no Arx account takes the same path; `no_credentials` = no account and no way
 * through that path either. */
// `unavailable`: the contract row publishes no media route for the station (services/station_camera_source.py, AKUVOX-MEDIA-NOMEDIA-2700).
export type IntercomCameraAccess = 'ready' | 'no_media' | 'no_host' | 'no_credentials' | 'bridge_too_old' | 'needs_admin' | 'unavailable';

export type IntercomFeedState = 'ha_not_configured' | 'connecting' | 'ha_unavailable' | 'not_installed' | 'forbidden' | 'error' | 'ready';

export interface IntercomFeed {
  state: IntercomFeedState;
  configured: boolean;
  /** False for a copy kept from before a disconnect: shown as last-known, never as current. */
  fresh: boolean;
  fetched_at: string | null;
  last_error: string | null;
  /** Null whenever there is nothing honest to show. */
  overview: IntercomOverview | null;
  /** The server's clock (epoch ms) when it answered. */
  server_time_ms?: number;
  /** Per station with a camera: whether its still can be had, or which setting is missing. */
  camera_access?: Record<string, IntercomCameraAccess>;
  /** CR-033 D3: per station, whether this user may open a door there (the one door rule: `access.doors.open` - legacy name
   * `access.release` - on the station, or `door.unlock` on its mapped lock). Absent from an older backend: the screen falls
   * back to either door permission (access-control/access.ts DOOR_PERMISSIONS). */
  door_access?: Record<string, boolean>;
}

/** Physical commands' `expires_at` is computed on the SERVER's time line (T054 final review S-3), so a device whose clock is
 * minutes off can still act - and still cannot act late. SCR-13: the offset lives in server-clock.ts and is learned from EVERY
 * answer (the `Date` header, api/client.ts) and exactly from the replies that carry `server_time_ms` (this overview, the
 * active-calls banner) - not only from the overview, which the native stations screen and the banner never read. */
export { serverNow };

export async function getIntercomOverview(): Promise<IntercomFeed> {
  const sentAt = Date.now();
  const feed = await get<IntercomFeed>('intercom/overview');
  noteServerTime(feed.server_time_ms, sentAt, Date.now());
  return feed;
}

// ---------------------------------------------------------------- diagnostics (system.configure, read-only; B0)

export type WiskeyLevel = 'none' | 'view' | 'manage' | 'unknown';

/** WisKey's `authorization/session` as the backend projects it: permission facts only (areas, field levels, station scope,
 * security state). An unrecognised value is `unknown`, never a permission. */
export interface WiskeyAuthorization {
  allowed: boolean | null;
  is_admin: boolean | null;
  areas: Record<'overview' | 'users' | 'events' | 'stations' | 'management', WiskeyLevel>;
  fields: Record<'phone' | 'photo' | 'credentials' | 'profile' | 'access', WiskeyLevel>;
  station_scope: { kind: 'all' | 'explicit' | 'unknown'; count: number | null; ids: string[] };
  revision: number | null;
  personal_renewal: boolean | null;
  security: { locked: boolean | null; idle_minutes: number | null; reauth_sensitive: boolean | null; elevated: boolean | null } | null;
}

export interface WiskeyIdentityDiagnostics {
  identity: 'service' | 'background';
  split?: boolean;
  configured?: boolean;
  state: string;
  last_error: string | null;
  connected: boolean | null;
  wiskey_version: string | null;
  subscribe: string;
  authorization: WiskeyAuthorization | null;
  authorization_state: string;
}

export interface WiskeyFinding {
  code: string;
  level: 'warn' | 'info';
  subject: 'service' | 'background';
}

export interface WiskeyDiagnostics {
  generated_at: string;
  service: WiskeyIdentityDiagnostics;
  background: WiskeyIdentityDiagnostics;
  /** The WisKey commands each channel may send (CR-036 S1; enforced server-side on every session). */
  channels: {
    background: string[];
    service: { reads: string[]; writes: string[] };
    read: { commands: string[]; in_use: boolean };
  };
  findings: WiskeyFinding[];
}

/** What WisKey sees Arx as: one `authorization/session` per identity (service, background). Audited server-side. */
export function getWiskeyDiagnostics(): Promise<WiskeyDiagnostics> {
  return get<WiskeyDiagnostics>('intercom/diagnostics');
}

// ---------------------------------------------------------------- activity log (access.read, read-only)

/** One `events/list` row as the backend projects it (intercom_sync EVENT_KEYS): WisKey's AuditEvent without the masked
 * card, portrait, evidence block and raw ISAPI codes. */
interface IntercomEvent {
  id: string;
  station_id: string;
  timestamp: string;
  received_at: string | null;
  time_source: 'device' | 'received' | string | null;
  person_name: string | null;
  employee_no: string | null;
  authentication: string;
  result: string;
  event_type: string;
  recovered: boolean;
  door: number | null;
}

/** One page of WisKey's bounded event cache, newest first. `next` is the cursor for the following (older) page. */
interface IntercomEventPage {
  records: IntercomEvent[];
  next: string | null;
  retention_days: number | null;
  capacity: number | null;
  membership_basis: string | null;
  storage_failed: boolean;
  stations: Record<string, { stream: string | null; history: string | null }>;
}

type IntercomEventResult = 'granted' | 'denied' | 'unknown';
type IntercomEventAuth = 'card' | 'pin' | 'unknown';

/** The filters GET /intercom/events accepts (routers/access_control.py), all optional. `start` / `end` are aware ISO
 * instants. WisKey's own `current_group` / `current_profile` / `event_type` filters are not offered here. */
interface IntercomEventFilters {
  station_id?: string;
  person?: string;
  result?: IntercomEventResult;
  authentication?: IntercomEventAuth;
  door?: 1 | 2;
  start?: string;
  end?: string;
}

/** `events` is null unless `state` is `ready`; `state` can also be `unsupported` (this WisKey has no `events/list`). */
type IntercomEventsReply = { state: IntercomFeedState | 'unsupported'; configured: boolean; last_error: string | null; fetched_at: string | null; events: IntercomEventPage | null };

/** WisKey's own page size for the activity log (events.ts `limit: 100`). */
const EVENTS_PAGE = 100;

/** One page of the activity log. `before` is the previous page's `events.next` ("load more"); a pruned cursor comes
 * back as a 422 `intercom_cursor_expired`. WisKey has no event push: the caller refetches on the `intercom_refresh`
 * notice, as WisKey's own panel does. */
// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by CR-005 phase 1b (WisKey activity log).
export function getIntercomEvents(filters: IntercomEventFilters, before?: string | null, limit = EVENTS_PAGE): Promise<IntercomEventsReply> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  qs.set('limit', String(limit));
  if (before) qs.set('before', before);
  return get<IntercomEventsReply>(`intercom/events?${qs.toString()}`);
}

// ---------------------------------------------------------------- people directory (access.read, read-only)

/** One of a person's station assignments as the backend projects it (intercom_sync project_person): WisKey's
 * `Assignment` without `last_error` and the desired / applied revisions. */
interface IntercomPersonStation {
  station_id: string;
  enabled: boolean;
  /** WisKey `allowed_locks`: the door numbers the grant covers. */
  doors: number[];
  /** WisKey SYNC_STATES: pending | syncing | synced | conflict | error | delete_pending | offline; null when unknown. */
  sync_state: string | null;
}

/** One person as the backend projects it (intercom_sync PERSON_KEYS + project_person): identity, active flag, validity
 * window, group ids and station assignments. Never phones, cards, PIN flags, profile values or photos - deliberately
 * (0.1.105 review), so nothing here can imply they exist. */
interface IntercomPerson {
  id: string;
  employee_no: string;
  display_name: string;
  active: boolean;
  valid_from: string | null;
  valid_until: string | null;
  revision: number | null;
  group_ids: string[];
  stations: IntercomPersonStation[];
}

type IntercomPeopleRights = 'assigned' | 'unassigned' | 'disabled';
type IntercomPeopleState = 'active' | 'inactive' | 'expired' | 'upcoming';
type IntercomPeopleSort = 'name' | 'name_desc' | 'employee';

/** The filters GET /intercom/people accepts (routers/access_control.py). WisKey's `credential` (PIN / card) and
 * `profile` filters are deliberately not offered. */
interface IntercomPeopleFilters {
  station?: string;
  group?: string;
  rights?: IntercomPeopleRights;
  state?: IntercomPeopleState;
  sort?: IntercomPeopleSort;
}

/** One page of the directory (WisKey `UserDirectoryPage` plus SMPLWISE's own search bookkeeping). With a search text
 * the page is over SMPLWISE's match list (`total` counts matches, `total_all` stays the directory size); `complete`
 * false means the scan stopped early (`incomplete_reason` scan_limit | rate_limited) and `total` is a lower bound;
 * `stale` means the directory changed under the paging (the caller's `snapshot` is out of date). */
interface IntercomPeoplePage {
  records: IntercomPerson[];
  total: number | null;
  total_all: number | null;
  offset: number | null;
  limit: number | null;
  next_offset: number | null;
  previous_offset: number | null;
  snapshot: string;
  stale: boolean;
  complete: boolean;
  incomplete_reason: 'scan_limit' | 'rate_limited' | string | null;
}

type ReadReply<K extends string, T> = { state: IntercomFeedState | 'unsupported'; configured: boolean; last_error: string | null; fetched_at: string | null } & { [P in K]: T | null };

/** `people` is null unless `state` is `ready`; `state` can also be `unsupported` (this WisKey has no `users/query`). */
type IntercomPeopleReply = ReadReply<'people', IntercomPeoplePage>;
/** `person` is null unless `state` is `ready`; an unknown id is a 404 `intercom_person_not_found` (thrown as ApiError). */
type IntercomPersonReply = ReadReply<'person', IntercomPerson>;

export const PEOPLE_PAGE = 50;

/** One page of the people directory. `query` is matched by the SMPLWISE backend against name and employee number
 * only (never sent to WisKey); `snapshot` is the previous page's `people.snapshot`, so the reply can say `stale`. */
// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by CR-005 phase 1b (WisKey people directory).
export function getIntercomPeople(query: string, filters: IntercomPeopleFilters, offset = 0, limit = PEOPLE_PAGE, snapshot = ''): Promise<IntercomPeopleReply> {
  const qs = new URLSearchParams();
  if (query) qs.set('query', query);
  for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  qs.set('offset', String(offset));
  qs.set('limit', String(limit));
  if (snapshot) qs.set('snapshot', snapshot);
  return get<IntercomPeopleReply>(`intercom/people?${qs.toString()}`);
}

// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by CR-005 phase 1b (WisKey people directory).
export const getIntercomPerson = (userId: string) => get<IntercomPersonReply>(`intercom/people/${encodeURIComponent(userId)}`);

// ---------------------------------------------------------------- physical actions (door: access.doors.open; calls: access.call)

/** A one-off action's reply (the read endpoints' shape): `<key>` holds WisKey's projected answer. Anything short of
 * success is thrown as an ApiError whose `details.outcome` is `not_sent`, `refused` or `unknown`. */
type ActionReply<K extends string, T> = { state: IntercomFeedState | 'unsupported'; configured: boolean; last_error: string | null; fetched_at: string | null } & { [P in K]: T | null };

/** `release.accepted` only: WisKey took the command. It is not a confirmation that the door moved. The backend's model
 * (smplwise/wire/access_control_door.py, WIRE-ACCESS-2580): the feed's keys (`state`, `configured`, `last_error`, `fetched_at`,
 * `sync`) come with the interim transport only - the signed one answers `release`, `command_id`, `door_request_id` and `note`. */
type IntercomReleaseReply = DoorWire.AccessControlDoorRelease;

/** WisKey's CallResult (`media/signal`). `acknowledged: null` = the device's answer was lost. */
export interface IntercomCallResult {
  command: string;
  acknowledged: boolean | null;
  physical_result: string | null;
  before_state: string | null;
  observed_state: string | null;
  observation: 'state_changed' | 'unchanged' | 'unavailable' | string | null;
  checked_at: string | null;
}

export type IntercomCallCommand = 'answer' | 'reject' | 'hangUp';

export interface IntercomTtsEngine {
  engine_id: string;
  name: string;
  supported_languages: string[];
  default_language: string | null;
}

export interface IntercomTtsEngines {
  default: string | null;
  engines: IntercomTtsEngine[];
}

/** An announcement's progress (the POST reply, then `intercom_tts` notices). `completed` carries physical_result
 * "unverified": WisKey played the audio, nobody confirmed it was heard. */
export interface IntercomTtsStatus {
  station_id: string;
  state: 'started' | 'generating' | 'speaking' | 'completed' | 'closed';
  reason: string | null;
  physical_result: string | null;
  at: string;
}

const station = (id: string) => `intercom/stations/${encodeURIComponent(id)}`;

/** A still of the station's camera, grabbed by the backend through go2rtc (`access.read`), as `snapshotUrl()` in
 * media.ts does for the NVR cameras: `bust` forces the browser past its cache (the server keeps its own max-age). */
export function intercomSnapshotUrl(stationId: string, bust?: number): string {
  return apiUrl(`${station(stationId)}/camera-snapshot.jpg${bust ? `?t=${bust}` : ''}`);
}

/** How long a physical command stays valid: a request delayed longer than this (a stalled phone connection, say) is
 * refused by the backend instead of actuating a door late (MASTER_SPEC §15, the HA bridge's own envelope). */
const COMMAND_TTL_MS = 15_000;

/** A fresh command id and expiry for one physical command - one per deliberate user action, never reused on a retry. */
function envelope() {
  return { client_request_id: commandId(), expires_at: isoZ(serverNow() + COMMAND_TTL_MS) };
}

type Actioned<T> = T & { command_id: string };

/** Release one relay. `confirmed` is sent only from the confirmation dialog: the backend refuses a release without it. */
export const releaseIntercomDoor = (stationId: string, lock: number) => post<IntercomReleaseReply>(`${station(stationId)}/release`, { lock, confirmed: true, ...envelope() }, { timeoutMs: STATION_DOOR_MS });

export const signalIntercomCall = (stationId: string, command: IntercomCallCommand) =>
  post<Actioned<ActionReply<'call', IntercomCallResult>>>(`${station(stationId)}/call`, { command, ...envelope() });

export const getIntercomTtsEngines = () => get<ActionReply<'tts', IntercomTtsEngines>>('intercom/tts/engines');

export const speakAtIntercom = (stationId: string, body: { engine_id: string; language: string | null; message: string }) =>
  post<Actioned<ActionReply<'tts', IntercomTtsStatus>>>(`${station(stationId)}/tts`, { ...body, ...envelope() });

// ---------------------------------------------------------------- person editor (access.people.manage, CR-005 phase 2 A1)

/** One of a person's cards as WisKey returns it after a save (`ManagedCard.public()`): the number is ALWAYS the
 * masked form `•••• 1234` - the full number exists only in the form that typed it, never in any reply. */
interface IntercomEditorCard {
  id: string;
  masked_number: string;
  label: string;
  card_type: string;
  enabled: boolean;
}

/** A station assignment with WisKey's sync bookkeeping (the editor projection only). */
interface IntercomEditorStation extends IntercomPersonStation {
  last_error: string | null;
  desired_revision: number | null;
  applied_revision: number | null;
}

/** A timing schedule as WisKey keeps it (access/user_timing.py): weekly days (WisKey's English names, Monday first) or calendar
 * dates (YYYY-MM-DD), and up to eight HH:MM windows (an end may be 24:00), in an IANA zone. */
export interface IntercomTimingSchedule {
  mode: 'weekly' | 'dates' | 'unknown';
  timezone: string | null;
  days: string[];
  dates: string[];
  periods: { start: string; end: string }[];
}

/** The enforced timing policy: `ha` = enforced by the system through the access window it renews; `native` = the device's own
 * schedule, bound per station to device slots (edited only through the API; the screen shows it). */
interface IntercomTimingPolicy {
  mode: 'ha' | 'native' | 'unknown';
  schedule: IntercomTimingSchedule | null;
  bindings: Record<string, { template: number | null; weekly: number | null; holiday_group: number | null; holidays: number[] }>;
}

/** One person for editing (routers/access_control.py `person_editor`, intercom_writes.project_editor): the read projection plus
 * phone, the PIN flag (never a value), the masked cards, overrides, `identity_locked`, `has_timing` and (CR-036 S11) the archive
 * state, the access category, the responsible person and purpose, the photo flag and the timing proposal / policy - at the
 * caller's field level (`level`): below the sensitive level phone, the PIN flag, the cards, the photo flag, the responsible
 * person and purpose are null (not shown - never "none"). */
export interface IntercomEditorPerson extends Omit<IntercomPerson, 'stations' | 'employee_no'> {
  employee_no: string | null;
  phone: string | null;
  identity_locked: boolean;
  pin_configured: boolean | null;
  cards: IntercomEditorCard[] | null;
  permission_overrides: Record<string, 'allow' | 'deny'>;
  has_timing: boolean;
  stations: IntercomEditorStation[];
  level?: 'names' | 'sensitive';
  archived?: boolean;
  access_category?: 'staff' | 'visitor' | 'contractor' | 'unknown';
  responsible_person?: string | null;
  access_purpose?: string | null;
  photo_configured?: boolean | null;
  timing_draft?: IntercomTimingSchedule | null;
  timing_policy?: IntercomTimingPolicy | null;
}

/** What the editor needs from WisKey's overview (intercom_sync.project_editor_context): the stations with their relays
 * and whether a keypad PIN can be written there, the HA zone, WisKey's capabilities, whether WisKey lists the people
 * write commands for the add-on's HA user (`writes_listed` / `users_manage`; null = WisKey did not say) and whether a
 * profile policy (custom fields, groups, templates - slice A3) exists. */
export interface IntercomEditorContext {
  stations: { id: string; name: string; online: boolean; lock_enabled: boolean; locks: IntercomLock[]; pin_writable: boolean | null }[];
  default_zone: DisplayZone | null;
  capabilities: string[];
  writes_listed: boolean | null;
  users_manage: boolean | null;
  profile_policy: { revision: number | null; groups: number; fields: number } | null;
  /** CR-036 S11: the stations (of the listed ones - those the caller manages) where the caller may also read a card. */
  capture_stations?: string[];
  /** CR-036 S11: this caller, in this session, may generate a PIN (the permission and an interactive session). */
  pin_generate?: boolean;
}

/** A card of the draft as sent (WisKey CARD_FIELDS): a saved card by `id` (its stored number stays in WisKey) or a new
 * one by `card_no`. */
export type IntercomCardDraft = { id: string; label: string; enabled: boolean } | { card_no: string; label: string; enabled: boolean };

/** The draft as a patch (routers/access_control.py `PersonData`, mirroring WisKey's USER_FIELDS for this slice): only
 * the keys present are sent; `pin: null` removes the PIN; `valid_from` / `valid_until` both null = permanent. Station
 * access is WisKey's own editor payload - `permission_overrides` (personal allow / deny) + `door_permissions` (the
 * ENABLED stations' relays; together) + `access_policy_revision` (when WisKey has a profile policy) - never the legacy
 * absolute `assignments`, under which WisKey keeps an existing station's previous relays. */
export interface IntercomPersonDraft {
  employee_no?: string;
  display_name?: string;
  phone?: string;
  active?: boolean;
  valid_from?: string | null;
  valid_until?: string | null;
  pin?: string | null;
  cards?: IntercomCardDraft[];
  permission_overrides?: Record<string, 'allow' | 'deny'>;
  door_permissions?: Record<string, number[]>;
  access_policy_revision?: number;
  /** CR-036 S11: the access category (a visitor / contractor needs a responsible person and an end date), and the timing: the
   * proposal (never a grant) or the system-enforced policy; null clears it. */
  access_category?: 'staff' | 'visitor' | 'contractor';
  responsible_person?: string;
  access_purpose?: string;
  access_timing_draft?: { mode: 'weekly' | 'dates'; timezone: string; days: string[]; dates: string[]; periods: { start: string; end: string }[] } | null;
  access_timing_policy?: { mode: 'ha'; schedule: { mode: 'weekly' | 'dates'; timezone: string; days: string[]; dates: string[]; periods: { start: string; end: string }[] }; bindings: Record<string, never> } | null;
}

type IntercomEditorContextReply = ReadReply<'context', IntercomEditorContext>;
type IntercomEditorPersonReply = ReadReply<'person', IntercomEditorPerson>;
type IntercomPinReply = ReadReply<'pin', { pin: string }>;
/** A save's reply: `person` is the saved record as WisKey returned it (WisKey accepted it into its store; the stations
 * follow through WisKey's own sync, per assignment `sync_state`). Anything short of that is thrown as an ApiError whose
 * `details.outcome` is `not_sent`, `refused` (`intercom_pin_conflict`, `intercom_revision_conflict`, ...) or `unknown`. */
/** CR-036 S11: every write reply says its effect class: `sync` = stored, the stations follow; `unknown_effect` (delete, the card
 * capture commands) = sent, the result is PENDING until a read shows it - never shown as done. */
export interface WriteEffect {
  effect?: 'sync' | 'unknown_effect' | 'personal_value';
  pending?: boolean;
}
type IntercomPersonSaveReply = Actioned<ActionReply<'person', IntercomEditorPerson> & { note: string } & WriteEffect>;
type IntercomPersonDeleteReply = Actioned<ActionReply<'deleted', { accepted: boolean }> & { note: string } & WriteEffect>;

export const getIntercomEditorContext = () => get<IntercomEditorContextReply>('intercom/people-editor/context');
export const getIntercomPersonForEdit = (userId: string) => get<IntercomEditorPersonReply>(`intercom/people/${encodeURIComponent(userId)}/editor`);
/** A free six-digit PIN from WisKey (`users/pin_generate`; not reserved - the save still checks). `userId` "" for a new person. */
export const generateIntercomPin = (userId: string) => post<IntercomPinReply>('intercom/people/pin-generate', { user_id: userId });
export const createIntercomPerson = (data: IntercomPersonDraft, syncNow: boolean) => post<IntercomPersonSaveReply>('intercom/people', { data, sync_now: syncNow, ...envelope() });
export const updateIntercomPerson = (userId: string, revision: number, data: IntercomPersonDraft, syncNow: boolean) =>
  put<IntercomPersonSaveReply>(`intercom/people/${encodeURIComponent(userId)}`, { data, revision, sync_now: syncNow, ...envelope() });
/** `confirmed` is sent only from the confirmation dialog: the backend refuses a delete without it. */
export const deleteIntercomPerson = (userId: string, revision: number) =>
  post<IntercomPersonDeleteReply>(`intercom/people/${encodeURIComponent(userId)}/delete`, { revision, confirmed: true, ...envelope() });

// ---------------------------------------------------------------- card capture (access.cards.capture + access.people.manage, CR-005 phase 2 A2)

/** A station's card readers (WisKey `cards/reader_capabilities`): reader ids (0 = the station's default reader) and the
 * card-number length bounds. `readers` is null unless `state` is `ready`; `last_error` then carries WisKey's code
 * (`capture_unsupported`, `station_offline` ...). */
type IntercomReadersReply = ReadReply<'readers', { readers: number[]; card_min: number | null; card_max: number | null }>;

/** The collected card as WisKey shows it (`CapturedCard.public()`): masked only - the number never leaves WisKey. */
interface IntercomCaptureCard {
  masked_number: string;
  technology: string | null;
  reader_id: number | null;
}

/** preparing | waiting | captured | applying (active; WisKey's own states) or error | cancelled | cancel_unknown | expired
 * | lost | confirmed | unconfirmed | closed | revoked (over; SMPLWISE's reading of how it ended). `revoked`: the capture-lease
 * route only (CR-WISKEY-LEASE-REVOCATION-EVENT L5, OFF by default) - the lease's authority went away mid-session. */
type IntercomCaptureState =
  | 'preparing'
  | 'waiting'
  | 'captured'
  | 'applying'
  | 'error'
  | 'cancelled'
  | 'cancel_unknown'
  | 'expired'
  | 'lost'
  | 'confirmed'
  | 'unconfirmed'
  | 'closed'
  | 'revoked';

/** One capture session as the backend's poller last read it from WisKey (routers/access_control.py
 * `card_capture_status`); only its owner ever gets it. The countdowns are the server's (WisKey's 70 s collection, its
 * 120 s session). `reader_may_be_collecting`: WisKey may still drive the reader, or the reader's own firmware timeout
 * may still run. The collection countdown is the reader's 30 s wait. */
export interface IntercomCapture {
  session_id: string;
  person_id: string;
  station_id: string;
  station_name: string | null;
  reader_id: number;
  state: IntercomCaptureState;
  active: boolean;
  error: string | null;
  /** Why SMPLWISE itself ended it: `abandoned` = nobody asked for it for 20 s (a frozen tab, a sleeping laptop). */
  reason: string | null;
  card: IntercomCaptureCard | null;
  started_at: string;
  elapsed_s: number;
  collect_remaining_s: number | null;
  session_remaining_s: number;
  reader_may_be_collecting: boolean;
}

/** WIRE-ACCESS-2580: the backend's models of the capture commands' replies say `fetched_at` may be absent
 * (smplwise/wire/access_control_capture.py) - unlike the people writes' replies, which always carry it. No screen reads it. */
type FetchedMaybe<T> = Omit<T, 'fetched_at'> & { fetched_at?: string | null };
type IntercomCaptureStartReply = FetchedMaybe<Actioned<ActionReply<'capture', IntercomCapture> & { note: string } & WriteEffect>>;
type IntercomCaptureCancelReply = FetchedMaybe<Actioned<ActionReply<'cancelled', { cancelled: boolean }> & { note: string; capture: IntercomCapture } & WriteEffect>>;
type IntercomCaptureConfirmReply = FetchedMaybe<IntercomPersonSaveReply & { capture: IntercomCapture }>;

export const getIntercomCardReaders = (stationId: string) => get<IntercomReadersReply>(`${station(stationId)}/card-readers`);
/** Start reading a card at `stationId` (PHYSICAL: the reader enters collection mode). `confirmed` is sent only from the
 * dialog's confirmation step; `revision` is the person's loaded revision (WisKey refuses a stale one). */
export const startIntercomCardCapture = (userId: string, stationId: string, readerId: number, revision: number) =>
  post<IntercomCaptureStartReply>(`intercom/people/${encodeURIComponent(userId)}/card-capture`, { station_id: stationId, reader_id: readerId, revision, confirmed: true, ...envelope() });
export const getIntercomCardCapture = (sessionId: string) => get<{ capture: IntercomCapture }>(`intercom/card-capture/${encodeURIComponent(sessionId)}`);
export const cancelIntercomCardCapture = (sessionId: string) => post<IntercomCaptureCancelReply>(`intercom/card-capture/${encodeURIComponent(sessionId)}/cancel`, {});
/** Add the collected card to the person (a people write). `confirmed` is sent only from the confirmation step. */
export const confirmIntercomCardCapture = (sessionId: string, label: string) =>
  post<IntercomCaptureConfirmReply>(`intercom/card-capture/${encodeURIComponent(sessionId)}/confirm`, { label, confirmed: true, ...envelope() });

// ---------------------------------------------------------------- per-station RTSP credentials (system.configure)

/** One station row of GET /intercom/stations/credentials (routers/access_control.py): whether the system administrator
 * gave it its own RTSP account and since when. `known` is false for a stored override whose station WisKey no longer
 * lists (it can still be cleared). Never a username, a password or the station's host. */
export interface IntercomStationCredentials {
  station_id: string;
  name: string | null;
  has_camera: boolean;
  known: boolean;
  override: boolean;
  override_updated_at: string | null;
}

export interface IntercomCredentialsList {
  state: IntercomFeedState;
  /** The shared account from the add-on options (`wiskey_username` / `wiskey_password`) is set. */
  default_configured: boolean;
  stations: IntercomStationCredentials[];
}

/** One station's own status as PUT / DELETE / GET on `.../{id}/credentials` answer it (write-only: no value). */
interface IntercomStationCredentialsStatus {
  station_id: string;
  override: boolean;
  override_updated_at: string | null;
  default_configured: boolean;
  effective: 'override' | 'default' | 'none';
}

export const getIntercomCredentials = () => get<IntercomCredentialsList>('intercom/stations/credentials');
export const setIntercomCredentials = (stationId: string, body: { username: string; password: string }) =>
  put<IntercomStationCredentialsStatus>(`${station(stationId)}/credentials`, body);
export const clearIntercomCredentials = (stationId: string) => api<IntercomStationCredentialsStatus>(`${station(stationId)}/credentials`, { method: 'DELETE' });

/* WIRE-ACCESS-2580 (review FE2-14): what these screens read, compared at compile time with the backend's answers
 * (./generated/wire-access-control-people.ts, ./generated/wire-access-control-capture.ts; api/wire-fit.ts). */
type PeopleRoutes = PeopleWire.AccessControlPeopleRoutes;
type CaptureRoutes = CaptureWire.AccessControlCaptureRoutes;
export type WireContract = WireFits<
  [
    WireFit<PeopleRoutes['GET /api/v1/intercom/people-editor/context'], IntercomEditorContextReply>,
    WireFit<PeopleRoutes['GET /api/v1/intercom/people/{user_id}/editor'], IntercomEditorPersonReply>,
    WireFit<PeopleRoutes['POST /api/v1/intercom/people/pin-generate'], IntercomPinReply>,
    WireFit<PeopleRoutes['POST /api/v1/intercom/people'], IntercomPersonSaveReply>,
    WireFit<PeopleRoutes['PUT /api/v1/intercom/people/{user_id}'], IntercomPersonSaveReply>,
    WireFit<PeopleRoutes['POST /api/v1/intercom/people/{user_id}/delete'], IntercomPersonDeleteReply>,
    WireFit<CaptureRoutes['GET /api/v1/intercom/stations/{station_id}/card-readers'], IntercomReadersReply>,
    WireFit<CaptureRoutes['POST /api/v1/intercom/people/{user_id}/card-capture'], IntercomCaptureStartReply>,
    WireFit<CaptureRoutes['GET /api/v1/intercom/card-capture/{session_id}'], { capture: IntercomCapture }>,
    WireFit<CaptureRoutes['POST /api/v1/intercom/card-capture/{session_id}/cancel'], IntercomCaptureCancelReply>,
    WireFit<CaptureRoutes['POST /api/v1/intercom/card-capture/{session_id}/confirm'], IntercomCaptureConfirmReply>,
  ]
>;

/** What is known about a physical command that did not come back as a success. Only a structured answer from the
 * SMPLWISE backend saying so (`details.outcome` `not_sent` / `refused`, or the permission check's 403) means nothing
 * happened; anything else - a dropped connection, a proxy's bare 502 / 504, an unexpected 500, or the backend's own
 * `unknown` - means the command may or may not have been carried out. */
export function actionOutcome(err: unknown): 'not_sent' | 'refused' | 'unknown' {
  if (err instanceof ApiError) {
    const outcome = err.body?.details?.outcome;
    if (outcome === 'not_sent' || outcome === 'refused') return outcome;
    if (err.status === 403 && err.code === 'forbidden') return 'not_sent';
    // FIX-FE3-2571 (FE3-01): the step-up gate stops the release before the relay is reserved (403 `step_up_required` after a
    // cancelled code dialog), and a late confirmation is answered by the client itself (409 `step_up_confirmed_press_again`) -
    // nothing was sent in either case, so the door button must not wait out an "unknown" hold
    if (err.code === 'step_up_required' || err.code === 'step_up_confirmed_press_again') return 'not_sent';
  }
  return 'unknown';
}

export type IntercomPush =
  | { type: 'intercom_refresh' }
  | { type: 'intercom_state'; state: IntercomFeedState }
  | { type: 'intercom_tts'; status: IntercomTtsStatus }
  | { type: 'heartbeat' };

/** Change notices for the entry center (data-free, like WisKey's own `subscribe`): refetch on each. Returns a stop
 * function; `onSocket` reports whether the notices are flowing, so the screen can fall back to polling. */
export function subscribeIntercom(onMessage: (m: IntercomPush) => void, onSocket?: (connected: boolean) => void, env?: SocketEnv): () => void {
  // CR-SOCKETS-2439 (07:F6): the shared reconnecting socket - back-off 2 s .. 30 s, no reconnect after 4401 / 4403 (as before), plus
  // the liveness check (heartbeat every 30 s), a retry after a constructor that throws, and resume on visible / online
  return openReconnectingSocket({
    url: wsUrl('intercom/ws'),
    env,
    maxDelayMs: 30_000,
    finalClose: (code) => code === 4403 || code === 4401,
    onOpen: () => onSocket?.(true),
    onDown: () => onSocket?.(false),
    onMessage: (data) => {
      try {
        const m = JSON.parse(data) as { type: string; payload: Record<string, unknown> };
        if (m.type === 'intercom_refresh') onMessage({ type: 'intercom_refresh' });
        else if (m.type === 'intercom_state') onMessage({ type: 'intercom_state', state: m.payload.state as IntercomFeedState });
        else if (m.type === 'intercom_tts') onMessage({ type: 'intercom_tts', status: m.payload as unknown as IntercomTtsStatus });
        else if (m.type === 'heartbeat') onMessage({ type: 'heartbeat' });
      } catch {
        /* ignore malformed frames */
      }
    },
  });
}
