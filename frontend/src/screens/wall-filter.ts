/**
 * CAMWALL-SCALE-2590 part 2 (owner 08.12, a site of 120+ cameras on three recorders): the wall's and the kiosk's camera filter - by
 * recorder, by area (the floor a camera is placed on in the maps) and by a name search. Pure logic: unit-tested without a page.
 */
import type { SubAreaRef } from '../api/sub-areas';
import { SUB_PREFIX } from '../components/sub-area-rows';

export interface WallFilter {
  /** recorder id; '' = every recorder */
  recorder: string;
  /** floor id (CameraList.floors), or a room key (WALL-ROOMS-2630: `room:<floor>:<room>` - the room's cameras placed on that floor;
   * `room::<room>` - the room's cameras that are on no listed floor), or a sub-area key of the same form (`sub:<floor>:<sub-area>`); '' = every area */
  area: string;
  /** free text: every word must appear in the camera's name, alias or recorder name */
  query: string;
}

export const NO_FILTER: WallFilter = { recorder: '', area: '', query: '' };

interface FilterCamera {
  name: string;
  alias?: string | null;
  recorder_id: string;
  recorder_name?: string | null;
  floor_ids?: string[];
  room_id?: string | null;
}

// ---------- rooms (WALL-ROOMS-2630: GET /cameras gives each camera its room and the list its rooms) ----------

const ROOM_PREFIX = 'room:';
/** A room as the filter reads it: its sub-area (FLOOR-SUBAREAS-2850) is said by the list beside it. */
interface FilterRoom {
  id: string;
  sub_area?: SubAreaRef | null;
}

/** The filter value of a room row: the room's cameras on floor `floorId`, or ('' floor) the room's cameras that are on no listed floor. */
export const roomKey = (floorId: string, roomId: string): string => `${ROOM_PREFIX}${floorId}:${roomId}`;

/** A room key's parts; null for anything else (a plain floor id, ''). The room is what follows the LAST colon (a floor id may hold one). */
export function parseRoomKey(area: string): { floor: string; room: string } | null {
  const k = parts(area, ROOM_PREFIX);
  return k && { floor: k.floor, room: k.id };
}
function parts(area: string, prefix: string): { floor: string; id: string } | null {
  if (!area.startsWith(prefix)) return null;
  const rest = area.slice(prefix.length);
  const cut = rest.lastIndexOf(':');
  if (cut < 0 || cut === rest.length - 1) return null;
  return { floor: rest.slice(0, cut), id: rest.slice(cut + 1) };
}

/** The filter value of a sub-area row. It names our floor too: the rooms of one sub-area may stand on two of our floors, a row on each. */
export const subKey = (floorId: string, subAreaId: string): string => `${SUB_PREFIX}${floorId}:${subAreaId}`;
export const parseSubKey = (area: string): { floor: string; id: string } | null => parts(area, SUB_PREFIX);

/** Whether a stored area filter still names something of the list: a listed floor, or a room that is still listed (on a floor that is
 * still listed, when the key names one). A filter that names nothing is dropped by the wall. */
export function areaStillListed(area: string, floors: readonly { id: string }[], rooms: readonly FilterRoom[]): boolean {
  if (!area) return true;
  const s = parseSubKey(area);
  if (s) return rooms.some((x) => x.sub_area?.sub_area_id === s.id) && (s.floor === '' || floors.some((f) => f.id === s.floor));
  const r = parseRoomKey(area);
  if (!r) return floors.some((f) => f.id === area);
  return rooms.some((x) => x.id === r.room) && (r.floor === '' || floors.some((f) => f.id === r.floor));
}

/**
 * CAMWALL-FOLLOWUP-2631 (the kiosk): an address's area read against the camera list it filters - the same answer (`floors`, `rooms`) the
 * wall reads, so a kiosk address shows exactly the cameras the wall showed for that filter. `floorIds` = the listed floors ("on no listed
 * floor" for `room::<room>`); `name` = what the area is called (a floor, "<floor> · <room>", a room); `missing` = the area names nothing
 * of this list (a room or a floor that is gone, or a server that sends no rooms) - the kiosk then says so instead of an empty wall.
 */
export function resolveArea(area: string, floors: readonly { id: string; name: string }[], rooms: readonly (FilterRoom & { name: string })[]): { floorIds: ReadonlySet<string>; name: string; missing: boolean } {
  const floorIds = new Set(floors.map((f) => f.id));
  if (!area) return { floorIds, name: '', missing: false };
  if (!areaStillListed(area, floors, rooms)) return { floorIds, name: '', missing: true };
  const s = parseSubKey(area);
  const r = s ?? parseRoomKey(area);
  if (!r) return { floorIds, name: floors.find((f) => f.id === area)?.name ?? '', missing: false };
  const room = ('room' in r ? rooms.find((x) => x.id === r.room)?.name : rooms.find((x) => x.sub_area?.sub_area_id === r.id)?.sub_area?.name) ?? '';
  const floor = r.floor ? floors.find((f) => f.id === r.floor)?.name ?? '' : '';
  return { floorIds, name: floor ? `${floor} · ${room}` : room, missing: false };
}

/** The area part of the filter. `floorIds` = the listed floors (for "on no listed floor"); not given: every floor a camera names counts.
 * `rooms` = the listed rooms, which say the sub-area of each (a sub-area key matches nothing without them). */
export function inArea(c: Pick<FilterCamera, 'floor_ids' | 'room_id'>, area: string, floorIds?: ReadonlySet<string>, rooms: readonly FilterRoom[] = []): boolean {
  if (!area) return true;
  const s = parseSubKey(area);
  const r = s ?? parseRoomKey(area);
  if (!r) return (c.floor_ids ?? []).includes(area);
  if ('room' in r ? c.room_id !== r.room : !rooms.some((x) => x.id === c.room_id && x.sub_area?.sub_area_id === r.id)) return false;
  if (r.floor) return (c.floor_ids ?? []).includes(r.floor);
  return !(c.floor_ids ?? []).some((id) => !floorIds || floorIds.has(id));
}

/** Lower case, no Hebrew points / cantillation, single spaces - so "מצלמה" finds "מַצלֵמָה" and "Lobby" finds "lobby". */
export function normalizeText(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

export function matchesQuery(c: FilterCamera, query: string): boolean {
  const words = normalizeText(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = normalizeText(`${c.name} ${c.alias ?? ''} ${c.recorder_name ?? ''}`);
  return words.every((w) => hay.includes(w));
}

export function filterActive(f: WallFilter): boolean {
  return !!(f.recorder || f.area || f.query.trim());
}

/** The cameras that pass every part of the filter, in the wall's own order. */
export function filterWallCameras<T extends FilterCamera>(cams: readonly T[], f: WallFilter, floorIds?: ReadonlySet<string>, rooms: readonly FilterRoom[] = []): T[] {
  return cams.filter((c) => (!f.recorder || c.recorder_id === f.recorder) && inArea(c, f.area, floorIds, rooms) && matchesQuery(c, f.query));
}

/** The search box is offered from this many cameras on (a small site needs no search). */
export const SEARCH_FROM = 13;

/** The kiosk address of a filter: references (recorder / area id, the words), never a list of camera ids. */
export function filterParams(f: WallFilter): URLSearchParams {
  const p = new URLSearchParams();
  if (f.recorder) p.set('recorder', f.recorder);
  if (f.area) p.set('area', f.area);
  if (f.query.trim()) p.set('q', f.query.trim());
  return p;
}

export function filterFromParams(p: URLSearchParams): WallFilter {
  return { recorder: (p.get('recorder') ?? '').trim(), area: (p.get('area') ?? '').trim(), query: (p.get('q') ?? '').slice(0, 80) };
}

/** Review 08.12: the search re-pages after a pause in the typing, not on every key. `timers` is injectable for the unit test. */
export const SEARCH_DEBOUNCE_MS = 300;

interface Debounced<T> {
  call(value: T): void;
  /** runs the pending call now (the clear key, Escape) */
  flush(value: T): void;
  cancel(): void;
}

export function debounced<T>(fn: (value: T) => void, ms: number, timers: { set: (f: () => void, ms: number) => unknown; clear: (h: unknown) => void } = {
  set: (f, t) => setTimeout(f, t),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
}): Debounced<T> {
  let handle: unknown = null;
  const cancel = () => {
    if (handle !== null) timers.clear(handle);
    handle = null;
  };
  return {
    call(value) {
      cancel();
      handle = timers.set(() => {
        handle = null;
        fn(value);
      }, ms);
    },
    flush(value) {
      cancel();
      fn(value);
    },
    cancel,
  };
}
