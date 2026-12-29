/**
 * FLOOR-MAP-UNIT-NUMBERS-2850: how the units of one floor stand in the building's picture, so that every number is read. A number that is cut
 * is another number ("40" twelve times for 401 to 412), so a floor never cuts one: it shows the numbers whole; else without the beginning that
 * all of them share; else in more lines of cells.
 */

/** A longer label is a name ("מחסן ראשי"), not a number: it ends with an ellipsis, and does not decide for its floor. */
const NUMBER_CHARS = 5;
const MOST_LINES = 4;
/** What a number needs beside its own width, px. */
const AIR = 1.5;

export interface FloorCells { lines: number; texts: readonly string[]; /** false = in these lines not every number has room. */ fits: boolean }

/** The numbers without the beginning that all of them share (401 to 412: 01 to 12; A10 to A16: 10 to 16), at least two characters of the longest. The
 * same labels when they share nothing, so two different labels never become one. */
export function shortNumbers(labels: readonly string[]): readonly string[] {
  const all = labels.map((l) => [...l]);
  const first = all[0];
  if (!first || all.length < 2) return labels;
  const longest = Math.max(...all.map((c) => c.length));
  const least = Math.min(...all.map((c) => c.length));
  let same = 0;
  while (same < Math.min(least - 1, longest - 2) && all.every((c) => c[same] === first[same])) same += 1;
  return same ? all.map((c) => c.slice(same).join('')) : labels;
}

/** `room`: the width of the floor's cells together, px. `most`: the lines the picture has the height for. */
export function floorCells(labels: readonly string[], room: number, gap: number, width: (text: string) => number, most = MOST_LINES): FloorCells {
  const whole = { lines: 1, texts: labels, fits: true };
  if (!labels.length || room <= 0) return whole;
  const numbers = labels.filter((l) => [...l].length <= NUMBER_CHARS);
  const short = numbers.length === labels.length ? shortNumbers(labels) : labels;
  const widest = (texts: readonly string[]) => Math.max(0, ...texts.map(width)) + AIR;
  const need = [[labels, widest(numbers)], [short, widest(short === labels ? numbers : short)]] as const;
  for (let lines = 1; lines <= Math.min(most, labels.length); lines += 1) {
    const per = Math.ceil(labels.length / lines);
    const cell = (room - gap * (per - 1)) / per;
    for (const [texts, w] of need) if (w <= cell) return { lines, texts, fits: true };
  }
  return { lines: 1, texts: short, fits: false };
}
