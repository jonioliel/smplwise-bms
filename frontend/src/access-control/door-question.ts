/**
 * ANNOUNCE-TARGET-2790: what a button and a question call one door of a station, the same words on every screen that opens a door (the
 * stations screen, the entry center, an incoming call, a call on the home screen).
 *
 * A station with one door: its name, else '' (the station's own name says enough). More than one door: always which one - its name, or
 * "lock N" when it has none; a name that does not tell the doors apart (two doors share it), or is too long to be read whole on a phone's
 * button, comes after the number, so the number is never the part that is cut.
 */
interface Lock {
  physical_index: number;
  name: string | null;
}

/** The longest name a phone's button shows whole. */
export const DOOR_NAME_MAX = 18;

/** `numbered`: the words of a door without a name ("מנעול {n}"). */
export function askedDoor(locks: readonly Lock[], index: number, numbered: (n: number) => string): string {
  const lock = locks.find((l) => l.physical_index === index);
  const name = lock?.name?.trim() ?? '';
  if (locks.length <= 1 && (lock || !locks.length)) return name;
  if (!name) return numbered(index); // also a door the station stopped listing while the question was open
  const shared = locks.some((l) => l.physical_index !== index && l.name?.trim() === name);
  return shared || name.length > DOOR_NAME_MAX ? `${numbered(index)} · ${name}` : name;
}

/** One door of a guest invitation, as the server lists it (`name` = the lock's own name, '' when it has none). */
interface ListedDoor {
  station_id: string;
  relay: number;
  name: string;
  station_name: string;
}

/**
 * DOOR-NAMES-AND-STALE-2800: what a list of doors of several stations calls each of them, in the order of the list, to tell them apart: the
 * words of `askedDoor` at the door's own station, with the station's name where the door has none and where another door of the list reads the
 * same. (Two stations of one name with one unnamed lock each still read alike: nothing in the list tells them apart.)
 */
export function guestDoorLabels(doors: readonly ListedDoor[], numbered: (n: number) => string): string[] {
  const locks = new Map<string, Lock[]>();
  for (const d of doors) locks.set(d.station_id, [...(locks.get(d.station_id) ?? []), { physical_index: d.relay, name: d.name }]);
  const own = doors.map((d) => {
    const asked = askedDoor(locks.get(d.station_id) ?? [], d.relay, numbered);
    return d.name.trim() ? asked : [asked, d.station_name].filter(Boolean).join(' · ');
  });
  const alike = new Map<string, number>();
  for (const label of own) alike.set(label, (alike.get(label) ?? 0) + 1);
  return doors.map((d, i) => (d.name.trim() && d.station_name && alike.get(own[i])! > 1 ? `${own[i]} · ${d.station_name}` : own[i] || numbered(d.relay)));
}
