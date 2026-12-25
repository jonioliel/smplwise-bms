/**
 * METERS-DIAGRAM-ALL-2830: the rows of the whole tree on a phone (whole-phone.ts), with no DOM: which rows there are, and which of them stay on the screen
 * beside an open board. What steps aside is always counted, in meters, and the open list keeps the height it needs.
 */
import type { ControlMeter } from './model';
import { GAP, LOW, type Branch, type Forest } from './whole-forest';

const LOOSE = '_loose';
/** The step of a level, the height of the pager, of a row beside an open list, and of a meter in that list: as it is planned, and at least. */
export const STEP = 14;
export const FOOT = 50;
export const ROW = 40;
const CELL = 36;
export const CELL_LEAST = 30;
const PAD = 6;
export type Row = { id: string; depth: number; rails: boolean[]; last: boolean } & ({ kind: 'board'; b: Branch; up: ControlMeter | null; leaves: ControlMeter[] } | { kind: 'direct'; leaves: ControlMeter[] } | { kind: 'leaf'; m: ControlMeter } | { kind: 'loose'; leaves: ControlMeter[] } | { kind: 'hidden'; n: number });
export type Opened = Extract<Row, { leaves: ControlMeter[] }>;

/** The rows of the tree, down the page. `apart`: the meters that hang from a board beside other boards stand one by one, else as one row. */
export function rowsOf(f: Forest, apart: boolean): Row[] {
  const out: Row[] = [];
  const walk = (b: Branch, up: ControlMeter | null, depth: number, rails: boolean[], last: boolean): void => {
    const mixed = b.subs.length > 0 && b.leaves.length > 0;
    out.push({ kind: 'board', id: b.m.id, b, up, depth, rails, last, leaves: mixed || !b.leaves.length ? [] : b.leaves });
    const below = depth ? [...rails, !last] : rails;
    const lone = apart || b.leaves.length === 1;
    b.subs.forEach((s, i) => walk(s, b.m, depth + 1, below, !mixed && i === b.subs.length - 1));
    if (!mixed) return;
    if (lone) b.leaves.forEach((m, i) => out.push({ kind: 'leaf', id: m.id, m, depth: depth + 1, rails: below, last: i === b.leaves.length - 1 }));
    else out.push({ kind: 'direct', id: `${b.m.id}+`, depth: depth + 1, rails: below, last: true, leaves: b.leaves });
  };
  f.roots.forEach((r) => walk(r, null, 0, [], true));
  f.tops.forEach((m) => out.push({ kind: 'leaf', id: m.id, m, depth: 0, rails: [], last: true }));
  if (f.loose.length) out.push({ kind: 'loose', id: LOOSE, depth: 0, rails: [], last: true, leaves: f.loose });
  return out;
}

/** How many meters a row stands for: a board is one itself, with the meters that open under it. */
export const metersIn = (r: Row): number => (r.kind === 'leaf' ? 1 : r.kind === 'hidden' ? r.n : r.leaves.length + (r.kind === 'board' ? 1 : 0));
const count = (rows: readonly Row[]): number => rows.reduce((a, r) => a + metersIn(r), 0);

/** The rows that always stay beside an open one: the way up from it, itself, and the meters nobody placed. */
function path(list: readonly Row[], at: number): Set<number> {
  const out = new Set([at]);
  let depth = (list[at] as Row).depth;
  for (let i = at - 1; i >= 0 && depth > 0; i -= 1) if ((list[i] as Row).depth < depth) {
    out.add(i);
    depth = (list[i] as Row).depth;
  }
  list.forEach((r, i) => (r.kind === 'loose' || i === 0) && out.add(i));
  return out;
}
/** About `room` rows: the ones that stay, the nearest of the others, and a row that says how many meters stepped aside in every place where some did. */
function nearest(list: readonly Row[], at: number, stay: ReadonlySet<number>, room: number, high: boolean): Row[] {
  if (list.length <= room) return [...list];
  const keep = new Set(stay);
  const far = list.map((_, i) => i).filter((i) => !keep.has(i)).sort((a, b) => (high ? (list[a] as Row).depth - (list[b] as Row).depth : 0) || Math.abs(a - at) - Math.abs(b - at));
  // a row stays only beside the board it hangs from
  const above = list.map((r, i) => list.reduce((up, x, j) => (j < i && x.depth < r.depth ? j : up), -1));
  while (keep.size < room - 2) {
    const i = far.findIndex((x) => above[x] === -1 || keep.has(above[x] as number));
    if (i < 0) break;
    keep.add(far.splice(i, 1)[0] as number);
  }
  const out: Row[] = [];
  let gone: Row[] = [];
  const say = (): void => {
    const depth = Math.min(...gone.map((r) => r.depth));
    const top = gone.filter((r) => r.depth === depth).pop();
    if (top && gone.length === 1) out.push(top); // it takes the place its "and 1 more" would
    else if (top) out.push({ kind: 'hidden', id: `hidden${out.length}`, n: count(gone), depth, rails: top.rails, last: top.last });
    gone = [];
  };
  list.forEach((r, i) => {
    if (!keep.has(i)) gone.push(r);
    else {
      say();
      out.push(r);
    }
  });
  say();
  return out;
}

export interface OpenList {
  /** The rows on the screen, the open one among them. */
  here: Row[];
  /** The meters that no row here stands for: the way up has no room (a low screen), and the last tile of the open list says how many. 0 = none. */
  rest: number;
  cols: number;
  /** The meters on a page of the open list, and the height of each. */
  per: number;
  grow: number;
}
/** The screen with a row open: its list first, then as many of the other rows as the height has room for. `links`: the tiles in the list that are no meter. */
export function openAt(list: readonly Row[], at: number, w: number, h: number, links: number): OpenList {
  const opened = list[at] as Opened;
  const many = opened.leaves.length;
  const cols = Math.max(3, Math.floor((w - (opened.depth + 1) * STEP + GAP) / (78 + GAP)));
  const show = (here: Row[], rest = 0): OpenList => {
    const more = links + (rest ? 1 : 0);
    const lines = Math.ceil((many + more) / cols);
    const left = h - here.length * ROW - PAD + GAP;
    const whole = lines * (CELL_LEAST + GAP) <= left;
    return { here, rest, cols, per: whole ? many : cols * Math.max(1, Math.floor((left - FOOT) / (CELL + GAP))) - more, grow: whole ? Math.min(46, Math.floor(left / lines) - GAP) : CELL };
  };
  const leastOf = (tiles: number): number => Math.min(Math.ceil(tiles / cols) * (CELL_LEAST + GAP), CELL + GAP + FOOT) + PAD - GAP;
  // the open board without its way up; the meters nobody placed stay beside it as long as there is room for their row
  const alone = (): OpenList => {
    const loose = h < LOW ? [] : list.filter((r) => r.kind === 'loose' && r !== opened);
    const here = h - (1 + loose.length) * ROW >= leastOf(many + links + 1) ? [opened, ...loose] : [opened];
    return show(here, count(list) - count(here));
  };
  if (h < LOW) return alone();
  const lines = Math.ceil((many + links) / cols);
  const least = leastOf(many + links);
  const stay = path(list, at);
  const fewest = stay.size + 2;
  for (let room = Math.max(fewest, Math.floor((h - lines * (CELL + GAP) - PAD + GAP) / ROW)); room >= fewest; room -= 1) {
    // every place where rows stepped aside takes a row of its own: with too many of them fewer rows stay
    const here = nearest(list, at, stay, room, opened.kind === 'loose');
    if (h - here.length * ROW >= least) return show(here);
  }
  return alone();
}
