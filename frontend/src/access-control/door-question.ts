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
