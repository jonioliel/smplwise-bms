/**
 * PICK-WHOLE-ROOM-2850 (docs/changes/PICK-WHOLE-ROOM-2850.md): one press on the heading of a room or of a floor marks its devices. The rules of the two pickers
 * (a schedule's, an automation's), apart from Lit. Locks, doors, alarms, sirens and what a group action leaves out are marked one at a time only.
 */
export interface Place {
  id: string;
  name: string;
}
export interface RoomGroup<T> {
  room: Place | null;
  items: T[];
}
export interface FloorGroup<T> {
  floor: Place | null;
  rooms: RoomGroup<T>[];
}

export interface WholeMark {
  /** What one press marks, or takes down. */
  ids: string[];
  /** How many of them are marked now. */
  on: number;
  /** Devices that can be marked here alone, are not marked, and that the press does not take. */
  left: number;
  /** Devices that would join with the press, but that nothing here would operate: not counted and not marked. */
  out: string[];
}

/** `can`: the device may be chosen here at all; `alone`: only by a press of its own; `acts`: something would operate it once it is chosen. */
export function wholeMark<T extends { entity_id: string }>(list: readonly T[], picked: ReadonlySet<string>, can: (e: T) => boolean, alone: (e: T) => boolean, acts: (e: T) => boolean = () => true): WholeMark {
  const offered = list.filter(can);
  const joins = offered.filter((e) => !alone(e));
  const ids = joins.filter(acts).map((e) => e.entity_id);
  return { ids, on: ids.filter((id) => picked.has(id)).length, left: offered.filter((e) => alone(e) && !picked.has(e.entity_id)).length, out: joins.filter((e) => !acts(e)).map((e) => e.entity_id) };
}

/** The choice after a press: all of them are marked - they are taken down; else the missing ones join. Whatever was marked beside them stays. */
export function pressWhole(picked: readonly string[], m: WholeMark): string[] {
  if (m.on === m.ids.length) {
    const drop = new Set(m.ids);
    return picked.filter((id) => !drop.has(id));
  }
  return [...new Set([...picked, ...m.ids])];
}

const byName = (a: Place | null, b: Place | null) => (a && b ? a.name.localeCompare(b.name, 'he', { numeric: true }) : a ? -1 : b ? 1 : 0);

/** Floor, room, devices; what has no floor (no room) comes last. By id: two floors may each have a room of the same name. */
export function groupByPlace<T>(list: readonly T[], at: (e: T) => { floor: Place | null; room: Place | null }): FloorGroup<T>[] {
  const floors = new Map<string, FloorGroup<T>>();
  for (const e of list) {
    const { floor, room } = at(e);
    const key = floor?.id ?? '';
    const g = floors.get(key) ?? { floor, rooms: [] };
    floors.set(key, g);
    let r = g.rooms.find((x) => (x.room?.id ?? '') === (room?.id ?? ''));
    if (!r) g.rooms.push((r = { room, items: [] }));
    r.items.push(e);
  }
  const out = [...floors.values()].sort((a, b) => byName(a.floor, b.floor));
  for (const g of out) g.rooms.sort((a, b) => byName(a.room, b.room));
  return out;
}

/** The heading of a floor is shown when it says something: there is another floor, or it holds more than one room. */
export function showsFloor(floors: number, rooms: number): boolean {
  return floors > 1 || rooms > 1;
}
