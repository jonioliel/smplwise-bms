/**
 * BUILDING-PRESENCE-2271 (board r339, phase 1): anonymous building / room occupancy from the presence sensors the owner tags
 * (backend routers/building_presence.py). Live state only: no person, no history. The feature is invisible while nothing is tagged -
 * `configured: false` - so every screen asks `chipView` / `hasFeature` first and renders nothing otherwise.
 */
import { del, get, patch, put } from './client';
import type * as Wire from './generated/wire-building-presence';

export type OccupancyStatus = 'occupied' | 'clear' | 'unknown';

export type HomeDisplay = 'card' | 'chip' | 'off';
export interface BuildingPresenceSettings {
  /** The master switch (PRESENCE-2280): OFF by default; nothing is read, shown or stored while it is off. */
  enabled: boolean;
  /** Days the room transitions are kept (0 = keep none). */
  retention_days: number;
  /** How the overview shows the building: a card, the thin line, or nothing. */
  home_display: HomeDisplay;
  /** Rooms with a sensor carry a status tag on the plan map. */
  map_tint: boolean;
  /** Seconds a sensor that turned off still counts as occupied (debounce of a PIR that drops while someone sits still). */
  hold_seconds: number;
  /** Minutes of an empty building after which the cockpit's "building empty" trigger fires. */
  empty_minutes: number;
  /** PRESENCE-COMPACT-2310 (owner answers 31.10): how the home card draws - see CARD_CHOICES. Older servers omit them (read as the defaults). */
  card_style?: CardStyle;
  card_empty_rooms?: CardEmptyRooms;
  card_details?: CardDetails;
  card_all_empty?: CardAllEmpty;
  /** AREA-PRESENCE-LINE-2351: the area screen's presence line (OFF by default; older servers omit it = off). */
  area_line?: boolean;
}
/** count = the active count in the clock's voice, the active names as text and a tick a room (PRESENCE-COUNT-2400, the default since 2.40.0);
 * strip = a state word and one row of the active rooms (the 2.31.0 default); floors = a count and a bar per floor; quiet = one sentence;
 * off = no card, the map only. */
export type CardStyle = 'count' | 'strip' | 'floors' | 'quiet' | 'off';
/** hide = only the active rooms in the card (default; the empty ones are on the map and in the area window); show = empty rooms too, grey, while room is left. */
export type CardEmptyRooms = 'hide' | 'show';
/** hover = the update time and the empty / unknown rooms only in the tooltip (default); inline = drawn in the card. */
export type CardDetails = 'hover' | 'inline';
/** last = "<room> · ריק מ־HH:MM" when every room is empty (default); count = only "כל N החדרים ריקים". */
export type CardAllEmpty = 'last' | 'count';
/** The server's accepted values (services/building_presence.py CHOICES), the first one the default. */
export const CARD_CHOICES = {
  card_style: ['count', 'strip', 'floors', 'quiet', 'off'],
  card_empty_rooms: ['hide', 'show'],
  card_details: ['hover', 'inline'],
  card_all_empty: ['last', 'count'],
} as const satisfies Record<string, readonly string[]>;
export interface BuildingRoom { area_id: string | null; name: string | null; status: OccupancyStatus; sensors: number; empty_since: string | null; floor?: string | null }
interface BuildingSensor { entity_id: string; name: string; area_id: string | null; status: OccupancyStatus; since: string | null }
export interface BuildingSnapshot {
  configured: boolean;
  enabled?: boolean;
  settings: BuildingPresenceSettings;
  fresh?: boolean;
  status?: OccupancyStatus;
  occupied_rooms?: number;
  rooms?: BuildingRoom[];
  sensors?: BuildingSensor[];
  empty_since?: string | null;
  empty_minutes?: number | null;
  empty_reached?: boolean;
  at?: string;
  /** FIX-FE2-2570 (FE2-06): the installation's IANA zone (absent from an older server: the formatters fall back to Asia/Jerusalem).
   * FIX-FE3-2571 (FE3-15): typed from the generated model, so tsc compares it with the server. */
  time_zone?: Wire.BuildingPresenceBuildingSnapshot['time_zone'];
}
export interface PresenceCandidate { entity_id: string; name: string; area_id: string | null; area_name: string | null; device_class: string | null; tagged: boolean; state: string | null; placed?: boolean }
export interface PresenceRoomOption { area_id: string; name: string }
interface CandidateList { sensors: PresenceCandidate[]; rooms?: PresenceRoomOption[]; settings: BuildingPresenceSettings }
export interface PresenceHistorySummary { rows: number; oldest: string | null; retention_days: number; enabled: boolean }

/** AREA-PRESENCE-LINE-2351: GET presence/area/{id}. `line` false = the administrator has not switched the line on (nothing was read).
 * `sensors` only with presence.building.view and a tagged sensor in the room; `people` only with a plan room linked to the area - with
 * presence.view the people (`names` null = counts only: the people `show_names` setting is off); owner 02.11 (round 14): with
 * presence.building.view WITHOUT presence.view an anonymous count, decided by the server (`anonymous: true`, `names` always null). */
export interface AreaPresence {
  area_id: string;
  line: boolean;
  sensors: { status: OccupancyStatus; empty_since: string | null; sensors: number } | null;
  people: { count: number; names: string[] | null; more: number; anonymous?: boolean } | null;
  /** FIX-FE2-2570 (FE2-06): the installation's IANA zone (FIX-FE3-2571: the generated model's type). */
  time_zone?: Wire.BuildingPresenceAreaPresenceLine['time_zone'];
}

export const HOLD_RANGE = { min: 0, max: 3600 } as const;
export const EMPTY_RANGE = { min: 1, max: 1440 } as const;
export const RETENTION_RANGE = { min: 0, max: 365 } as const;

export const getAreaPresence = (areaId: string) => get<AreaPresence>(`presence/area/${encodeURIComponent(areaId)}`);
export const getBuildingPresence = () => get<BuildingSnapshot>('presence/building');
export const getPresenceCandidates = () => get<CandidateList>('presence/building/sensors');
/** One sensor is tagged or untagged; what somebody else tagged meanwhile stays (LOST-EDITS-REST-B-2830). */
export const tagPresenceSensor = (entityId: string, on: boolean) => patch<CandidateList>('presence/building/sensors', on ? { add: [entityId] } : { remove: [entityId] });
export const putPresenceSettings = (s: Partial<BuildingPresenceSettings>) => put<{ settings: BuildingPresenceSettings }>('presence/building/settings', s);
export const putPresenceRoom = (entityId: string, areaId: string | null) => put<CandidateList>('presence/building/room', { entity_id: entityId, area_id: areaId });
export const getPresenceHistory = () => get<PresenceHistorySummary>('presence/building/history');
export const purgePresenceHistory = async (): Promise<PresenceHistorySummary> => {
  await del('presence/building/history');
  return getPresenceHistory();
};
