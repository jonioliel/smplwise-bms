/**
 * METERS-DIAGRAM-ALL-2830: what a narrow board or a folded one says, by the room there is, with no DOM. One rule for every number, unit, hour, date, percent and
 * mark: it is on the screen whole or it is not there, for a part of a number is another number. What gives way, in this order: the hour, the date, the unit and
 * the word, the number. A sum never stands without its mark; a sign, with the words for a pointer, takes the place of what has no room. The style of a line
 * (whole-styles.ts) holds the same rule for a letter that is wider than it is counted here: what does not fit leaves the line.
 */
/** Under this width a board has no frame around its marks, and less space between them. */
export const SLIM = 106;
export const TILE_SLIM = 88;
/** The space between two things in a line. */
export const between = (px: number): number => (px < SLIM ? 2.4 : 8);
/** The size of the letters: in a line, of a mark, of a load. */
const LINE = 12;
const MARK = 11;
export const LOAD = 16;
export const SIGN = 12;
const UNIT = 21;

/** The narrow letters of Hebrew, the wide one, and all of them; then those of English. */
const wide = (c: string): number => (/[\u2066-\u2069]/.test(c) ? 0 : /[.,:'\s]/.test(c) ? 0.28 : /\d/.test(c) ? 0.575 : /[\u05D5\u05D9\u05DF]/.test(c) ? 0.31 : /[\u05D2\u05D6\u05E0]/.test(c) ? 0.42 : c === '\u05E9' ? 0.8 : /[\u05D0-\u05EA]/.test(c) ? 0.62 : /[ijlt]/.test(c) ? 0.36 : c === 'm' ? 0.9 : /[a-z]/.test(c) ? 0.57 : c === 'W' ? 0.9 : c === '/' ? 0.42 : 0.75);
/** How wide a text is, in px: the letters are of a fixed size, whatever the root of the page. */
export const widthOf = (text: string, size = LINE): number => [...text].reduce((a, c) => a + wide(c), 0) * size;
/** The room of a line in a board that is `px` wide: without its frame and its `sides`, which are in rem. `root`: one rem. */
export const roomIn = (px: number, root: number, sides = 1.2): number => px - 2 - sides * root;

/** A sum: its number, `17/18` when only some of the meters are in it, and the word for a sum, the longest first. */
export interface Sum {
  load: string;
  part: string;
  words: readonly string[];
}
/** What is said of it: the number and its unit, and its mark: a word, how many are measured, or null = the sign in place of what is missing. */
export interface Said {
  load: boolean;
  unit: boolean;
  word: string;
  part: string;
  sign: boolean;
  /** The room it takes. */
  w: number;
}
/** Everything that may be said of a sum, the fullest first; the last one is the sign alone. */
function ways({ load, part, words }: Sum, size: number, gap: number, frame: number, units: boolean): Said[] {
  const short = words[words.length - 1] ?? '';
  const marks: [string, string][] = part ? [[short, part], ['', part]] : words.map((w) => [w, '']);
  const number = widthOf(load, size) + gap;
  const say = (unit: boolean): Said[] => marks.map(([word, n]) => ({ load: true, unit, word, part: n, sign: false, w: number + (unit ? UNIT : 0) + widthOf([word, n].filter(Boolean).join(' '), MARK) + frame }));
  return [...(units ? say(true) : []), ...say(false), { load: true, unit: false, word: '', part: '', sign: true, w: number + SIGN }, { load: false, unit: false, word: '', part: '', sign: true, w: SIGN }];
}
const frameOf = (gap: number): number => (gap < 4 ? 0 : 9);
/** The sum in a line with `free` px. */
export function sumIn(free: number, sum: Sum, gap: number, size = LOAD, units = true): Said {
  const all = ways(sum, size, gap, frameOf(gap), units);
  return all.find((x) => x.w <= free) ?? (all[all.length - 1] as Said);
}
/** A load that was read, no sum. */
export function loadIn(free: number, load: string): Said {
  const w = widthOf(load, LOAD);
  const said = { word: '', part: '', sign: false };
  return w + UNIT <= free ? { ...said, load: true, unit: true, w: w + UNIT } : w <= free ? { ...said, load: true, unit: false, w } : { ...said, load: false, unit: false, sign: true, w: SIGN };
}

/** A line of a board that does not report. */
export interface Quiet {
  /** null: no room for the words, a sign says it. */
  since: string | null;
  words: string;
  sum: Said | null;
  /** No sum, and no room for how many are measured. */
  sign: boolean;
}
/** `since`: that it does not report, the longest first (none = another line says it); `words`: how many under it are measured; `sum`: null = nothing is measured. */
export function quietIn(free: number, gap: number, since: readonly string[], words: readonly string[], sum: Sum | null): Quiet {
  const lead = (s: string): number => (s ? widthOf(s) + gap : 0);
  const at = since.length ? since : [''];
  const last = at[at.length - 1] as string;
  const all = sum && !sum.part;
  const full = sum ? ways(sum, LINE, gap, frameOf(gap), true) : [];
  const whole = full.filter((x) => x.unit);
  const plain = sum?.part ? ways({ ...sum, part: '' }, LINE, gap, frameOf(gap), true).filter((x) => x.unit) : [];
  for (const s of at) {
    const rest = free - lead(s);
    if (!sum || !all) {
      for (const w of words) {
        const said = plain.find((x) => widthOf(w) + gap + x.w <= rest);
        if (sum ? said : widthOf(w) <= rest) return { since: s, words: w, sum: said ?? null, sign: false };
      }
    }
    const said = whole.find((x) => x.w <= rest);
    if (said) return { since: s, words: all ? (words.find((w) => widthOf(w) + gap + said.w <= rest) ?? '') : '', sum: said, sign: false };
  }
  const rest = free - lead(last);
  const said = full.find((x) => x.w <= rest);
  if (sum ? said : SIGN <= rest) return { since: last, words: '', sum: said ?? null, sign: !sum };
  return { since: null, words: '', sum: sum && (full.find((x) => x.w <= free - 13 - gap) ?? (full[full.length - 1] as Said)), sign: !sum };
}
/** The first of the texts that has room, or null. */
export const textIn = (free: number, texts: readonly string[]): string | null => texts.find((x) => widthOf(x) <= free) ?? null;
