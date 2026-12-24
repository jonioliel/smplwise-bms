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
 * DOOR-NAMES-AND-STALE-2800: what a list of doors of several stations calls each of them, to tell them apart: the words of `askedDoor`
 * at the door's own station, with the station's name where the door has none and where another door of the list reads the same. (Two stations
 * of one name with one unnamed lock each still read alike: nothing in the list tells them apart.)
 */
export function guestDoorLabel(doors: readonly ListedDoor[], at: number, numbered: (n: number) => string): string {
  const own = (d: ListedDoor): string => {
    const locks = doors.filter((x) => x.station_id === d.station_id).map((x) => ({ physical_index: x.relay, name: x.name }));
    const asked = askedDoor(locks, d.relay, numbered);
    return d.name.trim() ? asked : [asked, d.station_name].filter(Boolean).join(' · ');
  };
  const door = doors[at];
  const label = own(door);
  const shared = door.name.trim() && door.station_name && doors.some((d, i) => i !== at && own(d) === label);
  return shared ? `${label} · ${door.station_name}` : label || numbered(door.relay);
}
