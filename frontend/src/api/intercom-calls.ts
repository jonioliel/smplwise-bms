/**
 * WISKEY-INBOUND-CALLS-2382: incoming door-station calls - the typed client of backend routers/intercom_calls.py.
 *
 *   GET intercom/calls/active    (access.call somewhere) the ringing calls this user may answer + the calls this user answered from Arx
 *   GET intercom/calls           the call log of a station (or all the stations this user may read), newest first
 *   GET / PUT intercom/calls/settings   (system.configure) who gets the banner - OFF by default
 *   GET intercom/calls/screen    (any account) what the wall display or the kiosk of this account shows (CALL-ON-WALL-KIOSK-2830)
 *   GET / PUT intercom/calls/screens    (system.configure) which screens show a call - none by default
 *
 * Nothing here acts on a station: answer / reject / hang up stay on `signalIntercomCall` (api/intercom.ts), the door on
 * `releaseIntercomDoor`, talk on `startTalk` (api/station-media.ts) - each with its own server-side checks and audit.
 */
import { apiUrl, get, patch, put } from './client';
import { noteServerTime } from './server-clock';
import type { IntercomCallsRoutes } from './generated/wire-intercom-calls';
import type { WireFit, WireFits } from './wire-fit';

export type CallBannerMode = 'off' | 'everyone' | 'roles';

export interface CallBannerSettings {
  mode: CallBannerMode;
  /** Role ids (mode `roles`): only holders of one of them get the banner. */
  roles: string[];
  /** Station ids; empty = every station. */
  stations: string[];
  /** The ring tone (still subject to the quiet hours). */
  sound: boolean;
}

export interface CallBannerSettingsView {
  settings: CallBannerSettings;
  defaults: CallBannerSettings;
  roles: { id: string; name: string }[];
  stations: { id: string; name: string }[];
}

export interface IncomingCall {
  call_id: string;
  station_id: string;
  station_name: string;
  state: 'ringing' | 'in_call';
  rang_at: string;
  answered_at: string | null;
  /** This user answered it from Arx (the banner keeps its in-call controls). */
  answered_by_me: boolean;
  /** Seconds since the ring (or since this user answered), on the server's clock when it answered. */
  elapsed_s: number;
  online: boolean;
  has_camera: boolean;
  /** A still can be asked for (`intercomSnapshotUrl`). */
  still: boolean;
  /** This user may open a door of this station (the one door rule); the route decides again. */
  can_open_door: boolean;
  locks: { physical_index: number; name: string | null }[];
}

type CallSoundReason = 'setting_off' | 'quiet_hours' | null;

export interface ActiveCalls {
  enabled: boolean;
  mode: CallBannerMode;
  feed: string;
  sound: 'ring' | 'silent';
  sound_reason: CallSoundReason;
  server_time_ms: number;
  calls: IncomingCall[];
}

type CallOutcome = 'answered' | 'rejected' | 'missed' | 'unknown';

/** One row of the call log (the server keeps the user ids; only names and "mine" come back). */
export interface CallLogRow {
  id: string;
  station_id: string;
  station_name: string;
  rang_at: string;
  observed: 'ringing' | 'in_call';
  state: 'ringing' | 'in_call' | 'ended';
  outcome: CallOutcome | null;
  answered_at: string | null;
  answered_via: 'arx' | 'elsewhere' | null;
  answered_by_name: string | null;
  answered_by_me: boolean;
  ended_at: string | null;
  ended_by_name: string | null;
  door_opened_at: string | null;
  door_opened_by_name: string | null;
  updated_at: string;
}

interface CallLogPage {
  calls: CallLogRow[];
  next: string | null;
  retention_days: number;
}

const CALLS_DEADLINE_MS = 8_000;

/** SCR-13: the banner's poll also sets the server's time line (its `server_time_ms` was ignored, so answer / reject from the banner
 * stamped `expires_at` from the device clock). RING-DURING-READ-2820: its own deadline - a ring waits for the read that is on its way, and
 * a read that hangs held it for the minute of a plain read. It also keeps the read apart from another one that is open (STREAM-HEARTBEAT-2820). */
export async function getActiveCalls(): Promise<ActiveCalls> {
  const sentAt = Date.now();
  const r = await get<ActiveCalls>('intercom/calls/active', { timeoutMs: CALLS_DEADLINE_MS });
  noteServerTime(r.server_time_ms, sentAt, Date.now());
  return r;
}

/** CALL-ON-WALL-KIOSK-2830: one call as a screen gets it. `act`: the staff card's call, only where a person's account may act. */
export interface ScreenCall {
  call_id: string;
  station_name: string;
  elapsed_s: number;
  picture: boolean;
  act: IncomingCall | null;
}

export interface ScreenCalls {
  shown: boolean;
  feed: string;
  sound: 'ring' | 'silent';
  sound_reason: CallSoundReason;
  server_time_ms: number;
  calls: ScreenCall[];
}

export async function getScreenCalls(): Promise<ScreenCalls> {
  const sentAt = Date.now();
  const r = await get<ScreenCalls>('intercom/calls/screen', { timeoutMs: CALLS_DEADLINE_MS });
  noteServerTime(r.server_time_ms, sentAt, Date.now());
  return r;
}

export const screenPictureUrl = (callId: string, bust: number): string => apiUrl(`intercom/calls/screen/${encodeURIComponent(callId)}/picture.jpg?t=${bust}`);

export type CallScreenKind = 'wall' | 'kiosk' | 'person';

export interface CallScreen {
  user_id: string;
  name: string;
  kind: CallScreenKind;
  show: boolean;
  /** Station ids; empty = every station. */
  stations: string[];
  picture: boolean;
  sound: boolean;
  /** A person's account only: answer and door by the rights of the account. */
  actions: boolean;
}

export interface CallScreensView {
  screens: CallScreen[];
  people: { id: string; name: string }[];
  stations: { id: string; name: string }[];
}

export const getCallScreens = () => get<CallScreensView>('intercom/calls/screens');
export const putCallScreens = (screens: readonly CallScreen[]) =>
  put<CallScreensView>('intercom/calls/screens', { screens: screens.map(({ name: _n, kind: _k, ...row }) => row) });

export function getCallLog(stationId: string | null, limit = 10, before?: string | null): Promise<CallLogPage> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (stationId) qs.set('station_id', stationId);
  if (before) qs.set('before', before);
  return get<CallLogPage>(`intercom/calls?${qs.toString()}`);
}

export const getCallBannerSettings = () => get<CallBannerSettingsView>('intercom/calls/settings');
/** LOST-EDITS-2820: only what this form changed, each with the value it had when the form was opened (409 `changed_meanwhile`). */
export const changeCallBannerSettings = (changes: Partial<CallBannerSettings>, was: Partial<CallBannerSettings>) => patch<CallBannerSettingsView>('intercom/calls/settings', { changes, was });

/** The station screen's drawer of a station (the native screen, or the embedded panel where the native one is off). */
export const stationDrawerHref = (stationId: string): string => `#/wiskey/devices?station=${encodeURIComponent(stationId)}`;

/* WIRE-ACCESS-2580 (review FE2-14): what the screens read from these routes, compared at compile time with the backend's answers
 * (./generated/wire-intercom-calls.ts; api/wire-fit.ts). */
export type WireContract = WireFits<
  [
    WireFit<IntercomCallsRoutes['GET /api/v1/intercom/calls/active'], ActiveCalls>,
    WireFit<IntercomCallsRoutes['GET /api/v1/intercom/calls'], CallLogPage>,
    WireFit<IntercomCallsRoutes['GET /api/v1/intercom/calls/settings'], CallBannerSettingsView>,
    WireFit<IntercomCallsRoutes['PUT /api/v1/intercom/calls/settings'], CallBannerSettingsView>,
    WireFit<IntercomCallsRoutes['PATCH /api/v1/intercom/calls/settings'], CallBannerSettingsView>,
    WireFit<IntercomCallsRoutes['GET /api/v1/intercom/calls/screen'], ScreenCalls>,
    WireFit<IntercomCallsRoutes['GET /api/v1/intercom/calls/screens'], CallScreensView>,
    WireFit<IntercomCallsRoutes['PUT /api/v1/intercom/calls/screens'], CallScreensView>,
  ]
>;
