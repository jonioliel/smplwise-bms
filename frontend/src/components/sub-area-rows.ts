import { byRoomNumber, bySubAreaOrder, type SubAreaRef } from '../api/sub-areas';
import type { PlaceRow } from '../screens/wiskey-stations-logic';

/**
 * FLOOR-SUBAREAS-2850: the sub-areas of a floor in the places trees that filter a list (stations, live wall, meters, insights). A list says of
 * each of its rows which sub-area its room is in; the trees put the row of the sub-area between the floor and the rooms.
 */
export interface RoomRow {
  /** The room's row as the tree draws it on a floor that is not divided. */
  row: PlaceRow;
  sub?: SubAreaRef | null;
}
/** Which rows the viewer turned over from how they start: a floor starts open, a sub-area folded. 'open': every sub-area is open (a picker). */
type Turned = ReadonlySet<string> | readonly string[] | 'open';

export const SUB_PREFIX = 'sub:';
export const subRowId = (sub: SubAreaRef): string => SUB_PREFIX + sub.sub_area_id;

const isOpen = (turned: Turned, id: string): boolean => turned === 'open' || [...turned].includes(id);
/** The dot of a group from the dots of its rooms: all the same, else some. */
const dotOver = (dots: readonly PlaceRow['dot'][]): PlaceRow['dot'] => (dots.every((d) => d === dots[0]) ? (dots[0] ?? null) : 'mixed');

/** The rooms of one floor as rows: the sub-areas in their order, each with its rooms once it is open, then the rooms in none. A floor whose
 * rooms are in no sub-area comes back exactly as it was given. The number of a sub-area is the sum of its rooms: what the list holds when it is chosen. */
export function withSubAreas(rooms: readonly RoomRow[], turned: Turned, idOf: (sub: SubAreaRef) => string = subRowId): PlaceRow[] {
  const subs = [...new Map(rooms.flatMap((r) => (r.sub ? [[r.sub.sub_area_id, r.sub] as const] : []))).values()].sort(bySubAreaOrder);
  if (!subs.length) return rooms.map((r) => r.row);
  const rowsOf = (id: string | null) => rooms.filter((r) => (r.sub?.sub_area_id ?? null) === id).map((r) => r.row).sort(byRoomNumber);
  return [
    ...subs.flatMap((sub): PlaceRow[] => {
      const inside = rowsOf(sub.sub_area_id);
      const depth = inside[0]!.depth;
      const id = idOf(sub);
      const open = isOpen(turned, id);
      const row: PlaceRow = { id, kind: 'sub', name: sub.name, depth, count: inside.reduce((n, r) => n + r.count, 0), dot: dotOver(inside.map((r) => r.dot)), open };
      return [row, ...(open ? inside.map((r): PlaceRow => ({ ...r, depth: depth ? 2 : 1 })) : [])];
    }),
    ...rowsOf(null),
  ];
}
