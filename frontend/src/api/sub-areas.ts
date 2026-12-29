/**
 * FLOOR-SUBAREAS-2850: the level of our own between a floor and its rooms. A room is in one sub-area at most; a floor nobody divided has none,
 * and is drawn exactly as before. The division is kept here only, nothing is written to the home system.
 */
import { del, get, patch, path, post, put } from './client';

/** What a row of a list says beside its room. Absent when the room is in none, or when the reader may not see that room. */
export interface SubAreaRef {
  sub_area_id: string;
  name: string;
  /** Its place among the sub-areas of the floor, once somebody ordered them; absent = by the number in the name. */
  position?: number;
}
/** A sub-area of a floor with the rooms of it that the reader sees, in the order they are shown. */
export interface FloorSubArea extends SubAreaRef {
  area_ids: string[];
}
export interface DividedFloor {
  floor_id: string;
  name: string;
  rooms: { area_id: string; name: string }[];
  sub_areas: FloorSubArea[];
}
/** A room that was divided and is not there now: it moved to another floor of the home system, or is gone from it. */
export interface DetachedRoom {
  area_id: string;
  area_name: string;
  sub_area_id: string;
  reason: string;
}
export interface SubAreasAdmin {
  floors: DividedFloor[];
  detached: DetachedRoom[];
  /** Sub-areas whose floor is gone from the home system: they wait here until they get another floor or are deleted. */
  lost_floors?: { floor_id: string; sub_areas: SubAreaRef[] }[];
}

export const getSubAreas = () => get<SubAreasAdmin>('sub-areas');
export const createSubArea = (floorId: string, name: string) => post<SubAreaRef>('sub-areas', { floor_id: floorId, name });
/** A new name, a new place among the sub-areas of the floor (0 = first), or another floor (only when its own is gone). */
export const changeSubArea = (id: string, change: { name?: string; position?: number; floor_id?: string }) => patch<SubAreaRef>(path`sub-areas/${id}`, change);
/** Its rooms stay on the floor, in no sub-area. */
export const deleteSubArea = (id: string) => del(path`sub-areas/${id}`);
/** All of the rooms or none of them; null = in no sub-area. */
export const moveRooms = (id: string | null, areaIds: readonly string[]) => put<{ moved: number }>('sub-areas/rooms', { sub_area_id: id, area_ids: areaIds });

/** By the number inside a name: "חדר 2" before "חדר 10". */
export const byRoomNumber = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name, 'he', { numeric: true });
/** The sub-areas of one floor, in the order the manager gave them, else by the number in the name. */
export const bySubAreaOrder = (a: SubAreaRef, b: SubAreaRef): number => (a.position ?? Infinity) - (b.position ?? Infinity) || byRoomNumber(a, b);

export interface RoomGroups<A> {
  subs: { sub: FloorSubArea; areas: A[] }[];
  /** The rooms in no sub-area: always after the sub-areas. */
  loose: A[];
}
/** The rooms of a floor by sub-area. null = the floor is not divided: the caller draws its rooms as it always did. */
export function groupRooms<A extends { area_id: string; name: string }>(areas: readonly A[], subAreas: readonly FloorSubArea[] | null | undefined): RoomGroups<A> | null {
  if (!subAreas?.length) return null;
  const left = new Map(areas.map((a) => [a.area_id, a]));
  const subs = subAreas.map((sub) => ({
    sub,
    areas: sub.area_ids.flatMap((id) => {
      const a = left.get(id);
      left.delete(id);
      return a ? [a] : [];
    }),
  }));
  return { subs, loose: [...left.values()].sort(byRoomNumber) };
}
