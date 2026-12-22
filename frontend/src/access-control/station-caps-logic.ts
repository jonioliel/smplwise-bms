/**
 * STATION-CAPS-2600: the gate of the door / intercom screens - `can(view, stationId, capability)` - and the capability row of a
 * station's details. Pure functions (no DOM, no request), the same rules as the backend's services/wiskey_station_caps.py `can`:
 *
 * - `not_reported` (an older WisKey, or an older backend): today's behaviour - every action is offered, as before;
 * - `unavailable` (WisKey offers the report but it could not be read): with `fallback` (nothing verified before and the administrator's
 *   switch `access.station_caps_only_when_read` on - the default) today's behaviour, with a note that the capabilities could not be read
 *   (`capsNote`; review fixes, Fable 09.12, finding 2); without it nothing that needs a capability is offered;
 * - `reported`: an action is offered only when its capability is `supported`. A station without an entry, an unknown manufacturer or a
 *   newer report format offers nothing; a relay is offered only when the reported relay count includes it.
 *
 * Offline is the station's health (its `online`), never a capability: an offline station keeps its last verified capabilities, and the
 * screens grey its buttons for being offline exactly as before.
 *
 * AKUVOX-READONLY-2610: a station of a manufacturer Arx connects READ ONLY (Akuvox in 2.61) offers video, snapshot and events only, even
 * when WisKey reports more as supported (reason `phase_not_approved`); its call controls and announcements are not offered either
 * (`canCall`). Such a control is HIDDEN, never greyed and never explained in a line: door, people and cards, QR and calls are later
 * phases, each with the owner's approval. The backend refuses them as well (services/akuvox_readonly.py read_only_refusal).
 *
 * STATION-AKUVOX-NO-ACCOUNT-2780: a report may say nothing about a station's actions (every one `unknown`). The server marks such a station of
 * a write-approved maker `unknown_as_before` while the administrator's switch keeps today's behaviour: its `unknown` actions are then
 * offered as before (reason `actions_not_reported`) and only the station's details say so. Never at a read-only station.
 */
import type { CapsMode, StationCapabilities, StationCapsReply } from '../api/station-capabilities';
import { fill } from '../i18n/core';
import { sct, type StationCapsText } from '../i18n/station-caps';

/** Arx's capability names (the backend's CAPABILITIES). */
export const CAPABILITIES = ['video', 'snapshot', 'audio_receive', 'talk', 'relays', 'writes_users', 'writes_cards', 'writes_pin', 'writes_qr', 'writes_schedules', 'events'] as const;
export type Capability = (typeof CAPABILITIES)[number];

export type GateReason =
  | 'not_reported'
  | 'not_read'
  | 'station_not_reported'
  | 'provider_unknown'
  | 'schema_unknown'
  | 'unsupported'
  | 'unknown'
  | 'relay_count_unknown'
  | 'relay_missing'
  | 'phase_not_approved'
  | 'actions_not_reported';

/** AKUVOX-READONLY-2610: the manufacturers Arx connects read only, and what such a station may offer (the backend's READ_ONLY_*). */
const READ_ONLY_PROVIDERS: ReadonlySet<string> = new Set(['akuvox']);
export const READ_ONLY_CAPABILITIES: ReadonlySet<Capability> = new Set<Capability>(['video', 'snapshot', 'events']);

/** A station Arx connects read only: the server's flag (review fixes, Fable 09.12: the server decides by an allow-list, keeps what it
 * learned across restarts and applies the installation switch `access.akuvox_writes_allowed`); the manufacturer itself only for an older
 * answer without the flag. */
const readOnlyStation = (st: StationCapabilities | undefined): boolean =>
  !!st && (typeof st.read_only === 'boolean' ? st.read_only : READ_ONLY_PROVIDERS.has(st.provider ?? ''));

/** Whether the station is one Arx connects read only (as far as this screen's copy knows) - in every mode: the server sends a station it
 * knows to be read only even while the capabilities are not reported or could not be read. */
export const isReadOnly = (view: CapsView, stationId: string): boolean => readOnlyStation(view.stations.get(stationId));

export interface Gate {
  allowed: boolean;
  /** Why (also for an allowed `not_reported`); null when the station reported the capability as supported. */
  reason: GateReason | null;
}

/** The capabilities as one screen holds them: the answer's mode and the stations by id. */
export interface CapsView {
  mode: CapsMode;
  stale: boolean;
  /** `unavailable` only: keep today's behaviour (the backend's `fallback`). */
  fallback: boolean;
  fetchedAt: string | null;
  stations: ReadonlyMap<string, StationCapabilities>;
}

/** Today's behaviour (nothing read yet, or an older WisKey / backend). */
export const LEGACY_VIEW: CapsView = { mode: 'not_reported', stale: false, fallback: false, fetchedAt: null, stations: new Map() };

export function capsView(reply: StationCapsReply | null | undefined): CapsView {
  if (!reply) return LEGACY_VIEW;
  const mode: CapsMode = reply.mode === 'reported' || reply.mode === 'unavailable' ? reply.mode : 'not_reported';
  return {
    mode,
    stale: reply.stale === true,
    fallback: mode === 'unavailable' && reply.fallback === true,
    fetchedAt: reply.fetched_at ?? null,
    stations: new Map((reply.stations ?? []).map((s) => [s.station_id, s])),
  };
}

/** Whether `capability` of the station may be offered. `index` (relays only): the relay's physical index (1, 2). */
export function can(view: CapsView, stationId: string, capability: Capability, index?: number): Gate {
  // AKUVOX-READONLY-2610 (merge decision): neither an older WisKey nor the `fallback` re-enables an action at a station known read only
  if (view.mode !== 'reported' && readOnlyStation(view.stations.get(stationId)) && !READ_ONLY_CAPABILITIES.has(capability)) return { allowed: false, reason: 'phase_not_approved' };
  if (view.mode === 'not_reported') return { allowed: true, reason: 'not_reported' };
  if (view.mode === 'unavailable' && view.fallback) return { allowed: true, reason: 'not_read' }; // never read: today's behaviour
  if (view.mode !== 'reported') return { allowed: false, reason: 'not_read' };
  const st = view.stations.get(stationId);
  if (!st) return { allowed: false, reason: 'station_not_reported' };
  if (!st.provider_known) return { allowed: false, reason: 'provider_unknown' };
  if (!st.schema_known) return { allowed: false, reason: 'schema_unknown' };
  const state = st.capabilities?.[capability]?.state ?? 'unknown';
  if (state === 'unsupported') return { allowed: false, reason: 'unsupported' };
  if (state !== 'supported') {
    if (!st.unknown_as_before || readOnlyStation(st)) return { allowed: false, reason: 'unknown' };
    // STATION-AKUVOX-NO-ACCOUNT-2780: nothing is reported of the actions - as before; a relay the report does not count is still not offered
    if (capability === 'relays' && index !== undefined && typeof st.relay_count === 'number' && (index < 1 || index > st.relay_count)) return { allowed: false, reason: 'relay_missing' };
    return { allowed: true, reason: 'actions_not_reported' };
  }
  if (readOnlyStation(st) && !READ_ONLY_CAPABILITIES.has(capability)) return { allowed: false, reason: 'phase_not_approved' };
  if (capability === 'relays' && index !== undefined) {
    if (st.relay_count === null || st.relay_count === undefined) return { allowed: false, reason: 'relay_count_unknown' };
    if (index < 1 || index > st.relay_count) return { allowed: false, reason: 'relay_missing' };
  }
  return { allowed: true, reason: null };
}

/** STATION-AKUVOX-NO-ACCOUNT-2780: whether a still may be asked for. Arx takes it from the station's video stream, so a station that reports its
 * video as supported has one even while its own still is not verified; a still reported as not supported is not asked for. */
export function canStill(view: CapsView, stationId: string): Gate {
  const still = can(view, stationId, 'snapshot');
  if (still.allowed || still.reason !== 'unknown') return still;
  const video = can(view, stationId, 'video');
  return video.allowed ? video : still;
}

/** A door's release: the relays' control and the relay itself. */
export const canDoor = (view: CapsView, stationId: string, physicalIndex: number): Gate => can(view, stationId, 'relays', physicalIndex);

/** AKUVOX-READONLY-2610: the call controls (answer / decline / hang up) and the announcement of a station. They have no capability in
 * schema 1, so they follow today's behaviour - except at a station Arx connects read only, where they are not offered. */
export const canCall = (view: CapsView, stationId: string): Gate => (isReadOnly(view, stationId) ? { allowed: false, reason: 'phase_not_approved' } : { allowed: true, reason: view.mode === 'not_reported' ? 'not_reported' : null });

/** Whether a "not offered" line is drawn for a gate at all: a read-only station's later-phase controls are simply absent. */
export const explains = (gate: Gate): boolean => !gate.allowed && gate.reason !== 'phase_not_approved';

/** The action's name in a "not offered" line: a door by its relay (relay 2 is named as such). */
export type ActionWord = keyof StationCapsText['actions'];

/** "<action> is not available at this station: <reason>" in the page's language. */
export function blockedText(action: ActionWord, gate: Gate, text: StationCapsText = sct()): string {
  const reason = gate.reason ? text.reasons[gate.reason] : text.reasons.unknown;
  return fill(text.blocked, { action: text.actions[action], reason });
}

/** The note a screen shows while WisKey offers the capabilities but they could not be read: with `fallback` the actions are offered as
 * before, without it they are not. '' when there is nothing to say. */
export function capsNote(view: CapsView, text: StationCapsText = sct()): string {
  if (view.mode !== 'unavailable') return '';
  return view.fallback ? text.unread.fallback : text.unread.strict;
}

/** The same note at one station: '' at a station Arx connects read only - it offers no action, so nothing there is "as before". */
export const capsNoteAt = (view: CapsView, stationId: string, text: StationCapsText = sct()): string => (isReadOnly(view, stationId) ? '' : capsNote(view, text));

/** The reason alone (a button's tooltip). */
export function reasonText(gate: Gate, text: StationCapsText = sct()): string {
  return gate.reason ? text.reasons[gate.reason] : '';
}

// ---------------------------------------------------------------- the capability row of the station's details

/** The capabilities the row shows, in the order an operator reads them, with the action word of each. */
export const ROW: readonly { cap: Capability; word: ActionWord }[] = [
  { cap: 'relays', word: 'door' },
  { cap: 'talk', word: 'talk' },
  { cap: 'video', word: 'video' },
  { cap: 'snapshot', word: 'snapshot' },
  { cap: 'audio_receive', word: 'listen' },
  { cap: 'writes_users', word: 'users' },
  { cap: 'writes_cards', word: 'cards' },
  { cap: 'writes_pin', word: 'pin' },
  { cap: 'writes_qr', word: 'qr' },
  { cap: 'writes_schedules', word: 'schedules' },
];

type ChipKind = 'supported' | 'unsupported' | 'unknown';
export interface Chip {
  cap: Capability;
  label: string;
  kind: ChipKind;
  state: string;
}

interface CapsRow {
  /** `not_reported` / `not_read`: one muted line instead of the chips. */
  status: 'chips' | 'not_reported' | 'not_read';
  provider: string | null;
  checkedAt: string | null;
  relays: number | null;
  stale: boolean;
  chips: Chip[];
  note: string;
  /** AKUVOX-READONLY-2610: the station's model and firmware as reported ("unknown" when the report has none), where its health comes
   * from (in words; '' when the manufacturer is unknown), and whether it is connected read only (its later-phase controls are absent). */
  model: string;
  firmware: string;
  healthSource: string;
  readOnly: boolean;
}

/** The details row of one station: its manufacturer, when it was checked, and one chip per capability. */
export function capsRow(view: CapsView, stationId: string, text: StationCapsText = sct()): CapsRow {
  const r = text.row;
  const empty = { provider: null, checkedAt: null, relays: null, stale: false, chips: [] as Chip[], model: '', firmware: '', healthSource: '', readOnly: false };
  const st = view.stations.get(stationId);
  // STATION-AKUVOX-NO-ACCOUNT-2780: known to be read only although nothing was read - say what it offers, not that its actions are "as before"
  if (view.mode !== 'reported' && readOnlyStation(st)) return { ...empty, status: 'not_read', readOnly: true, note: r.readOnlyUnread };
  if (view.mode === 'not_reported') return { ...empty, status: 'not_reported', note: r.notReported };
  if (view.mode !== 'reported' || !st) return { ...empty, status: 'not_read', note: view.mode === 'reported' ? text.reasons.station_not_reported : capsNote(view, text) || r.notRead };
  const provider = st.provider_known && st.provider ? (text.providers as Record<string, string>)[st.provider] ?? st.provider : r.providerUnknown;
  const readOnly = readOnlyStation(st);
  // a read-only station shows the chips of what it can offer in this version only (a write it reports would read as on offer)
  const chips = ROW.filter(({ cap }) => !readOnly || READ_ONLY_CAPABILITIES.has(cap)).map(({ cap, word }) => {
    const state = st.provider_known && st.schema_known ? st.capabilities?.[cap]?.state ?? 'unknown' : 'unknown';
    const kind: ChipKind = state === 'supported' ? 'supported' : state === 'unsupported' ? 'unsupported' : 'unknown';
    return { cap, label: text.actions[word], kind, state: kind === 'supported' ? r.supported : kind === 'unsupported' ? r.unsupported : r.unknown };
  });
  const healthSource = st.health_source ? (text.health as Record<string, string>)[st.health_source] ?? '' : '';
  return {
    status: 'chips',
    provider,
    checkedAt: st.checked_at,
    relays: readOnly ? null : st.relay_count,
    stale: view.stale,
    chips,
    note: view.stale ? r.stale : st.unknown_as_before && !readOnly ? text.unread.actions : '',
    model: st.model ?? r.unknown,
    firmware: st.firmware ?? r.unknown,
    healthSource,
    readOnly,
  };
}
