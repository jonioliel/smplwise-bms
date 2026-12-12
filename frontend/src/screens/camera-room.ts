/**
 * CAMWALL-FOLLOWUP-2631 (the manual room of WALL-ROOMS-2630, hook item 5): the room control in the camera's settings drawer - the pure
 * rules, unit-tested without a page. The server's answer (`GET / PUT / DELETE /cameras/{id}/room`, `CameraRoom`) is the editor's model:
 *   - "אוטומטי" = no manual choice (DELETE): the room the server works out (the area of a camera without a recorder, else of its home
 *     platform camera entity), or none;
 *   - "ללא חדר" = a manual "no room" (PUT `area_id: null`);
 *   - a room = a manual choice (PUT the area's id).
 * The rooms are grouped by floor, the camera's own floor first ("a room of the floor"); the rest by their home-platform floor.
 */
import type { CameraRoom, CameraRoomChoice } from '../api/generated/wire-cameras';

/** The two choices that are not a room. A room's value is `a:<area id>`, so an area whose id is "auto" or "none" never collides. */
export const ROOM_AUTO = 'auto';
export const ROOM_NONE = 'none';
const AREA = 'a:';

const areaValue = (id: string): string => `${AREA}${id}`;
const areaOf = (value: string): string | null => (value.startsWith(AREA) && value.length > AREA.length ? value.slice(AREA.length) : null);

/** The value the control shows: a manual room, a manual "no room", or "automatic" (also while a stored manual room names an area that is
 * gone - the server then answers with the automatic room and `source` is not `manual`). */
export function roomValue(info: CameraRoom): string {
  if (info.source !== 'manual') return ROOM_AUTO;
  return info.room ? areaValue(info.room.id) : ROOM_NONE;
}

/** Whether choosing `value` changes anything: the same value is no request - except "automatic" while a dangling manual row is stored
 * (a press on it forgets that row). An unknown value (not a choice of this answer) is no request either. */
export function roomPickChanges(info: CameraRoom, value: string): boolean {
  if (value !== ROOM_AUTO && value !== ROOM_NONE && !info.choices.some((c) => areaValue(c.id) === value)) return false;
  if (value !== roomValue(info)) return true;
  return value === ROOM_AUTO && info.manual;
}

/** The request a choice makes: `clear` = DELETE (back to automatic), else PUT with this area (null = "no room"). */
export function roomRequest(value: string): { clear: true } | { clear: false; areaId: string | null } {
  if (value === ROOM_AUTO) return { clear: true };
  return { clear: false, areaId: value === ROOM_NONE ? null : areaOf(value) };
}

/** What the drawer shows at once, before the server answers (optimistic); the server's answer replaces it, an error restores the old one. */
export function roomAfterPick(info: CameraRoom, value: string): CameraRoom {
  if (value === ROOM_AUTO) {
    const a = info.automatic;
    return { ...info, manual: false, source: a ? a.source : null, room: a ? { id: a.id, name: a.name } : null };
  }
  const id = areaOf(value);
  const c = id === null ? undefined : info.choices.find((x) => x.id === id);
  return { ...info, manual: true, source: 'manual', room: c ? { id: c.id, name: c.name } : null };
}

/** The camera's room as the camera list says it (`room_id`; absent = no room). */
export const listedRoomId = (info: CameraRoom): string | undefined => info.room?.id || undefined;

interface RoomItem {
  id: string;
  label: string;
  group?: string;
}

interface RoomLabels {
  /** "אוטומטי (<room>)" / "אוטומטי (ללא חדר)" */
  auto: (name: string | null) => string;
  none: string;
  /** the group of the areas the home platform puts on no floor */
  noFloor: string;
}

const norm = (s: string | null | undefined): string => (s ?? '').normalize('NFKC').trim().toLocaleLowerCase();

/**
 * The control's items: "automatic", "no room", then the rooms in a group per floor - the camera's own floor first. A room belongs to the
 * camera's floor when the camera list puts it there (`here`: the ids of `rooms[]` whose `floor_id` is one of the camera's floors) or when
 * the home platform's floor has the same name as the camera's floor (`floorName`). Every other room keeps the area registry's order, in a
 * group per home-platform floor (in the order the floors first appear), the areas on no floor last.
 */
export function roomItems(info: CameraRoom, o: { floorName: string; here: ReadonlySet<string>; labels: RoomLabels }): RoomItem[] {
  const items: RoomItem[] = [
    { id: ROOM_AUTO, label: o.labels.auto(info.automatic?.name ?? null) },
    { id: ROOM_NONE, label: o.labels.none },
  ];
  const floor = norm(o.floorName);
  const mine = (c: CameraRoomChoice) => o.here.has(c.id) || (!!floor && norm(c.floor_name) === floor);
  const ownFloor = info.choices.filter(mine);
  if (ownFloor.length) {
    const group = o.floorName || ownFloor.find((c) => c.floor_name)?.floor_name || o.labels.noFloor;
    for (const c of ownFloor) items.push({ id: areaValue(c.id), label: c.name, group });
  }
  const rest = info.choices.filter((c) => !mine(c));
  const groups: (string | null)[] = [];
  for (const c of rest) if (!groups.includes(c.floor_name ?? null)) groups.push(c.floor_name ?? null);
  groups.sort((a, b) => Number(a === null) - Number(b === null)); // stable: the floors in their order, "no floor" last
  for (const g of groups) {
    for (const c of rest.filter((x) => (x.floor_name ?? null) === g)) items.push({ id: areaValue(c.id), label: c.name, group: g ?? o.labels.noFloor });
  }
  return items;
}
