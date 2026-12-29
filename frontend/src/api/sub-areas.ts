/**
 * FLOOR-SUBAREAS-2850: the level of our own between a floor and its rooms. A room is in one sub-area at most; a floor nobody divided has none,
 * and is drawn exactly as before. The division is kept here only, nothing is written to the home system.
 */
import { del, get, patch, path, post, put } from './client';
import type * as Wire from './generated/wire-floor-sub-areas';

/** What a row of a list says beside its room. Absent when the room is in none, or when the reader may not see that room. `position`: its place in
 * the order of the floor, only once somebody set that order. */
export type SubAreaRef = Wire.SubAreaRef;
/** A sub-area of a floor with the rooms of it that the reader sees, in the order they are shown. */
export type FloorSubArea = Wire.SubArea;
export type DividedFloor = Wire.SubAreasFloor;
/** `detached`: the rooms that were divided and are not there now: moved to another floor of the home system (`other_floor`), or gone from it (`gone`).
 * `lost_floors`: the sub-areas of floors that are gone. */
export type SubAreasAdmin = Wire.SubAreas;

export const getSubAreas = () => get<SubAreasAdmin>('sub-areas');
export const createSubArea = (floorId: string, name: string) => post<SubAreaRef>('sub-areas', { floor_id: floorId, name });
/** A new name, or a new place among the sub-areas of the floor (0 = first). `floor_id`: only for one whose floor is gone. */
export const changeSubArea = (id: string, change: { name?: string; position?: number; floor_id?: string }) => patch<SubAreaRef>(path`sub-areas/${id}`, change);
/** Its rooms stay on the floor, in no sub-area. */
export const deleteSubArea = (id: string) => del(path`sub-areas/${id}`);
/** All of the rooms or none of them; null = in no sub-area (also a room that is gone). */
export const moveRooms = (id: string | null, areaIds: readonly string[]) => put<{ moved: number }>('sub-areas/rooms', { sub_area_id: id, area_ids: areaIds });
/** The message about rooms that left their floor was read. They stay in their sub-areas, and count again once they are back. */
export const roomsSeen = (areaIds: readonly string[]) => post<Wire.SubAreaRoomsSeen>('sub-areas/detached/seen', { area_ids: areaIds });

/** By the number inside a name: "חדר 2" before "חדר 10". */
export const byRoomNumber = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name, 'he', { numeric: true });
/** The sub-areas of one floor, in the order the manager gave them, else by the number in the name. */
export const bySubAreaOrder = (a: SubAreaRef, b: SubAreaRef): number => (a.position ?? Infinity) - (b.position ?? Infinity) || byRoomNumber(a, b);

interface RoomGroups<A> {
  subs: { sub: FloorSubArea; areas: A[] }[];
  /** The rooms in no sub-area: always after the sub-areas. */
  loose: A[];
}
/** The rooms of a floor by sub-area, out of the `areas` that are shown: a sub-area without one of them is left out (the building that is picked, a
 * filter). null = nothing here is divided: the caller draws its rooms as it always did. */
export function groupRooms<A extends { area_id: string; name: string }>(areas: readonly A[], subAreas: readonly FloorSubArea[] | null | undefined): RoomGroups<A> | null {
  const left = new Map(areas.map((a) => [a.area_id, a]));
  const subs = (subAreas ?? []).map((sub) => ({
    sub,
    areas: sub.area_ids.flatMap((id) => {
      const a = left.get(id);
      left.delete(id);
      return a ? [a] : [];
    }),
  })).filter((g) => g.areas.length);
  return subs.length ? { subs, loose: [...left.values()].sort(byRoomNumber) } : null;
}
