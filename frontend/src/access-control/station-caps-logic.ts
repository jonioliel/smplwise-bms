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
  | 'relay_missing';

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
  if (view.mode === 'not_reported') return { allowed: true, reason: 'not_reported' };
  if (view.mode === 'unavailable' && view.fallback) return { allowed: true, reason: 'not_read' }; // never read: today's behaviour
  if (view.mode !== 'reported') return { allowed: false, reason: 'not_read' };
  const st = view.stations.get(stationId);
  if (!st) return { allowed: false, reason: 'station_not_reported' };
  if (!st.provider_known) return { allowed: false, reason: 'provider_unknown' };
  if (!st.schema_known) return { allowed: false, reason: 'schema_unknown' };
  const state = st.capabilities?.[capability]?.state ?? 'unknown';
  if (state === 'unsupported') return { allowed: false, reason: 'unsupported' };
  if (state !== 'supported') return { allowed: false, reason: 'unknown' };
  if (capability === 'relays' && index !== undefined) {
    if (st.relay_count === null || st.relay_count === undefined) return { allowed: false, reason: 'relay_count_unknown' };
    if (index < 1 || index > st.relay_count) return { allowed: false, reason: 'relay_missing' };
  }
  return { allowed: true, reason: null };
}

/** A door's release: the relays' control and the relay itself. */
export const canDoor = (view: CapsView, stationId: string, physicalIndex: number): Gate => can(view, stationId, 'relays', physicalIndex);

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
}

/** The details row of one station: its manufacturer, when it was checked, and one chip per capability. */
export function capsRow(view: CapsView, stationId: string, text: StationCapsText = sct()): CapsRow {
  const r = text.row;
  const empty = { provider: null, checkedAt: null, relays: null, stale: false, chips: [] as Chip[] };
  if (view.mode === 'not_reported') return { ...empty, status: 'not_reported', note: r.notReported };
  const st = view.stations.get(stationId);
  if (view.mode !== 'reported' || !st) return { ...empty, status: 'not_read', note: view.mode === 'reported' ? text.reasons.station_not_reported : capsNote(view, text) || r.notRead };
  const provider = st.provider_known && st.provider ? (text.providers as Record<string, string>)[st.provider] ?? st.provider : r.providerUnknown;
  const chips = ROW.map(({ cap, word }) => {
    const state = st.provider_known && st.schema_known ? st.capabilities?.[cap]?.state ?? 'unknown' : 'unknown';
    const kind: ChipKind = state === 'supported' ? 'supported' : state === 'unsupported' ? 'unsupported' : 'unknown';
    return { cap, label: text.actions[word], kind, state: kind === 'supported' ? r.supported : kind === 'unsupported' ? r.unsupported : r.unknown };
  });
  return { status: 'chips', provider, checkedAt: st.checked_at, relays: st.relay_count, stale: view.stale, chips, note: view.stale ? r.stale : '' };
}
