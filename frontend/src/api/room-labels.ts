/** RENAME-PLACES-2860: two rooms on two floors may have the same name, so a list of rooms goes by their ids. */
interface InRoom {
  area_id: string | null;
  area_name: string | null;
  floor_name?: string | null;
}

/** Room -> the text that tells it apart, in the order the rooms come first in the rows: its name, with the floor before it only when another
 * room of the list has that name too. */
export function roomLabels(rows: readonly InRoom[]): Map<string, string> {
  const rooms = new Map<string, InRoom>();
  for (const r of rows) if (r.area_id && !rooms.has(r.area_id)) rooms.set(r.area_id, r);
  const times = new Map<string, number>();
  const nameOf = (r: InRoom) => r.area_name || r.area_id!;
  for (const r of rooms.values()) times.set(nameOf(r), (times.get(nameOf(r)) ?? 0) + 1);
  return new Map([...rooms].map(([id, r]) => [id, times.get(nameOf(r))! > 1 && r.floor_name ? `${r.floor_name} · ${nameOf(r)}` : nameOf(r)]));
}
