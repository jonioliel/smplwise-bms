/**
 * METERS-DIAGRAM-ALL-2830: where every meter of a tree stands when the whole tree is on the screen at once, with no DOM. A meter that feeds others spans
 * everything it feeds, level under level, and the meters at the bottom stand in columns under the one that feeds them. The tree fits its box: the size of a
 * meter is the largest one with which all of them do; when even the smallest does not do, the tree is cut into pages between the boards, and every page keeps
 * the way up. A tree with more levels than the box has room for is folded: its lowest boards stand as one tile each, which opens the board.
 *
 * No number is worked out here: what passes through a meter is its own load, or what the server says of it.
 */
import { num, shown, type ControlMeter } from './model';

export interface Branch {
  m: ControlMeter;
  /** The meters it feeds that feed others, and the ones that do not. */
  subs: Branch[];
  leaves: ControlMeter[];
  /** All the meters under it, on every level. */
  under: ControlMeter[];
}
export interface Forest {
  roots: Branch[];
  /** At the top, feeding nothing here. */
  tops: ControlMeter[];
  /** Nobody said which meter feeds them. */
  loose: ControlMeter[];
  /** The boards that stand as one tile, because there is no room for another level, and how many meters are under each. */
  folded: ReadonlyMap<string, number>;
}

/** In the order the meters come in, which is the server's: by name. A meter fed from another building (the page shows one of them) is at the top here. */
export function forestOf(meters: readonly ControlMeter[]): Forest {
  const here = new Set(meters.map((m) => m.id));
  const up = (m: ControlMeter): string | null => (m.parent && here.has(m.parent) ? m.parent : null);
  const kids = new Map<string, ControlMeter[]>();
  for (const m of meters) {
    const p = up(m);
    if (p) kids.set(p, [...(kids.get(p) ?? []), m]);
  }
  const branch = (m: ControlMeter): Branch => {
    const mine = kids.get(m.id) ?? [];
    const subs = mine.filter((k) => kids.has(k.id)).map(branch);
    return { m, subs, leaves: mine.filter((k) => !kids.has(k.id)), under: [...mine, ...subs.flatMap((s) => s.under)] };
  };
  const top = meters.filter((m) => !up(m));
  const alone = top.filter((m) => !kids.has(m.id));
  return { roots: top.filter((m) => kids.has(m.id)).map(branch), tops: alone.filter((m) => m.placed), loose: alone.filter((m) => !m.placed), folded: new Map() };
}

/** How many levels of boards a tree has. */
export const levels = (f: Forest): number => {
  const depth = (b: Branch): number => 1 + Math.max(0, ...b.subs.map(depth));
  return Math.max(0, ...f.roots.map(depth));
};
/** The tree with `keep` levels of boards; a board under them is a tile among the meters, first among them. */
export function fold(f: Forest, keep: number): Forest {
  const folded = new Map<string, number>();
  const cut = (b: Branch, left: number): Branch => {
    if (left > 1) return { ...b, subs: b.subs.map((s) => cut(s, left - 1)) };
    b.subs.forEach((s) => folded.set(s.m.id, s.under.length));
    return { ...b, subs: [], leaves: [...b.subs.map((s) => s.m), ...b.leaves] };
  };
  return { ...f, roots: f.roots.map((r) => cut(r, keep)), folded };
}

/** What passes through a meter now: its own load, else what the server counted for it in the board above it. `worked`: a sum of the meters under it, which
 * every place that shows it says in a word. With neither, the last value it gave (in grey). */
export interface Through {
  value: number | null;
  worked: boolean;
}
export function through(m: ControlMeter): Through {
  const own = num(m, 'power');
  if (own !== null) return { value: own, worked: false };
  if (m.below && m.below.load !== null) return { value: m.below.load, worked: m.below.worked };
  return { value: m.status === 'reporting' ? shown(m, 'power') : null, worked: false };
}
/** What a meter takes now of the load now of the one above it; null when one of the two is only the last number that was read. */
export function takes(m: ControlMeter, up: ControlMeter | null): { kw: number; of: number } | null {
  const kw = num(m, 'power') ?? m.below?.load ?? null;
  const of = up && num(up, 'power');
  return kw === null || of === null ? null : { kw, of };
}

/** The head of the box of the meters nobody placed, beside the tree. */
const LOOSE_HEAD = 86;
const roomFor = (h: number): number => h - LOOSE_HEAD - 16 + GAP;
/** How many rows of meters that high the box has room for. */
export const looseRows = (h: number, each: number): number => Math.max(1, Math.floor(roomFor(h) / (each + GAP)));
/** The box of `n` meters in `cols` columns: as high as the meters of the tree (`tall`), and lower - never under `least` - when only so all of them are on the screen. */
export function looseGrid(n: number, cols: number, h: number, least: number, tall: number): { rows: number; each: number } {
  const need = Math.ceil(n / cols);
  const rows = need <= looseRows(h, least) ? Math.max(need, looseRows(h, tall)) : looseRows(h, tall);
  return { rows, each: Math.min(tall, Math.floor(roomFor(h) / Math.min(need, rows)) - GAP) };
}

/** The meters under one meter that stand together: a column or more of them. `part`: which part of them, when they are cut between pages. */
export interface Plan {
  b: Branch | null;
  subs: Plan[];
  /** The meters at the bottom of this one, and their columns. */
  leaves: ControlMeter[];
  cols: number;
  /** Its share of the width, in columns. */
  wide: number;
  again: boolean;
}
export interface Size {
  /** The least width and the height of a meter; the heights of a board: at the top, between, and right above its meters (narrow, so in three lines); and the
   * space between a board and what hangs from it. */
  w: number;
  h: number;
  head: readonly [number, number, number];
  drop: number;
}
export interface Layout {
  pages: Plan[][];
  size: Size;
  /** The height of a meter on the screen: what is left of the box goes to the meters. */
  h: number;
  low: ReadonlySet<number>;
}
export const GAP = 4;
/** Under this height there is no room for boards above meters: the boards stand one under the other, as on a phone. */
export const LOW = 300;
/** Between two boards that stand beside each other, and the frame of a board on each of its sides. */
export const SIDE = 10;

/** Every board of one level is of one height, so the boards beside each other end on one line. */
export const headHeight = (s: Size, depth: number, low: ReadonlySet<number>): number => s.head[!depth ? 0 : low.has(depth) ? 2 : 1];
/** The levels with a board that has only meters under it. */
function lowOf(f: Forest): Set<number> {
  const out = new Set<number>();
  const walk = (b: Branch, depth: number): void => {
    if (!b.subs.length) out.add(depth);
    b.subs.forEach((s) => walk(s, depth + 1));
  };
  f.roots.forEach((r) => walk(r, 0));
  return out;
}
/** Meters that hang beside boards have long names ("Water pumps") and little company: their column is wider. */
export const LONE = 1.25;

/** The narrowest plan of a branch in a height; null = its meters do not fit under it at all. */
function plan(b: Branch, H: number, s: Size, depth: number, low: ReadonlySet<number>, keep: ReadonlyMap<string, readonly ControlMeter[]> | null): Plan | null {
  const left = H - headHeight(s, depth, low) - s.drop;
  const leaves = keep ? (keep.get(b.m.id) ?? []) : b.leaves;
  const subs: Plan[] = [];
  for (const x of b.subs) {
    if (keep && ![x, ...deep(x)].some((y) => keep.has(y.m.id))) continue;
    const p = plan(x, left, s, depth + 1, low, keep);
    if (!p) return null;
    subs.push(p);
  }
  const rows = Math.floor((left + GAP) / (s.h + GAP));
  if (leaves.length && rows < 1) return null;
  const cols = leaves.length ? Math.ceil(leaves.length / rows) : 0;
  return { b, subs, leaves: [...leaves], cols, wide: 1, again: !!keep && leaves.length > 0 && leaves[0] !== b.leaves[0] };
}
const deep = (b: Branch): Branch[] => b.subs.flatMap((x) => [x, ...deep(x)]);
const parts = (p: Plan): number => p.subs.length + (p.cols ? 1 : 0);
/** The width in pixels a plan asks for. */
const need = (p: Plan, s: Size): number => (p.subs.length ? p.subs.reduce((a, x) => a + need(x, s), 0) + (p.cols ? group(p.cols, s) * LONE : 0) + SIDE * (parts(p) - 1) : Math.max(p.b ? 84 : 0, group(p.cols, s)));
const group = (cols: number, s: Size): number => cols * s.w + (cols - 1) * GAP;

/** `rest`: columns that stand beside the tree (the meters at the top that feed nothing here). */
function fits(f: Forest, W: number, H: number, s: Size, keep: ReadonlyMap<string, readonly ControlMeter[]> | null): Plan[] | null {
  const out: Plan[] = [];
  const low = lowOf(f);
  for (const r of f.roots) {
    if (keep && ![r, ...deep(r)].some((y) => keep.has(y.m.id))) continue;
    const p = plan(r, H, s, 0, low, keep);
    if (!p) return null;
    out.push(p);
  }
  const tops = keep ? (keep.get(TOPS) ?? []) : f.tops;
  if (tops.length) {
    const rows = Math.max(1, Math.floor((H + GAP) / (s.h + GAP)));
    const cols = Math.ceil(tops.length / rows);
    out.push({ b: null, subs: [], leaves: [...tops], cols, wide: cols, again: false });
  }
  const all = out.reduce((a, p) => a + need(p, s), 0) + SIDE * Math.max(0, out.length - 1);
  return all <= W ? out : null;
}

const rowsOf = (p: Plan): number => (p.cols ? Math.ceil(p.leaves.length / p.cols) : 0);
/** The height every meter may have, so the tallest column still ends inside the box. */
function grown(plans: readonly Plan[], H: number, s: Size, low: ReadonlySet<number>): number {
  let least = 60;
  const walk = (p: Plan, left: number, depth: number): void => {
    const under = p.b ? left - headHeight(s, depth, low) - s.drop : left;
    const rows = rowsOf(p);
    if (rows) least = Math.min(least, Math.floor((under + GAP) / rows) - GAP);
    p.subs.forEach((x) => walk(x, under, depth + 1));
  };
  plans.forEach((p) => walk(p, H, 0));
  return Math.max(s.h, least);
}
/** The columns grow while there is width for one more: the group with the most rows takes it, so the meters get taller. */
function widen(plans: Plan[], W: number, s: Size): void {
  const all: Plan[] = [];
  const walk = (p: Plan): void => {
    if (p.cols) all.push(p);
    p.subs.forEach(walk);
  };
  plans.forEach(walk);
  const total = (): number => plans.reduce((a, p) => a + need(p, s), 0) + SIDE * Math.max(0, plans.length - 1);
  for (let i = 0; i < 40; i += 1) {
    const most = Math.max(...all.map(rowsOf));
    const tall = all.filter((p) => rowsOf(p) === most);
    if (most < 5) return;
    tall.forEach((p) => (p.cols += 1));
    if (total() > W) {
      tall.forEach((p) => (p.cols -= 1));
      return;
    }
  }
}
const sum = (p: Plan): number => (p.wide = Math.max(1, p.cols * (p.subs.length ? LONE : 1) + p.subs.reduce((a, x) => a + sum(x), 0)));

/** null: the box is too small, or the tree has more levels than it has room for (`fold`). */
export function layoutOf(f: Forest, W: number, H: number, sizes: readonly Size[]): Layout | null {
  if (!(f.roots.length || f.tops.length) || W < 200 || H < 120) return null;
  const low = lowOf(f);
  const done = (pages: Plan[][], size: Size): Layout => {
    for (const p of pages) widen(p, W, size);
    pages.flat().forEach(sum);
    return { pages, size, h: Math.min(...pages.map((p) => grown(p, H, size, low))), low };
  };
  for (const s of sizes) {
    const p = fits(f, W, H, s, null);
    if (p) return done([p], s);
  }
  // it does not fit: as few pages as can be, with the largest meters that keep them few
  const all = sizes.map((s) => ({ s, pages: paged(f, W, H, s) })).filter((x) => x.pages.length);
  const few = Math.min(...all.map((x) => x.pages.length));
  const best = all.find((x) => x.pages.length === few);
  return best ? done(best.pages, best.s) : null;
}

/** The group of the meters at the top that feed nothing here, on the pages. */
const TOPS = '';

/** The tree cut between its boards. A board is cut only when it is too much for a page of its own. */
function paged(f: Forest, W: number, H: number, s: Size): Plan[][] {
  const groups = f.roots.flatMap((r) => [r, ...deep(r)]).filter((b) => b.leaves.length).map((b) => ({ id: b.m.id, leaves: b.leaves }));
  if (f.tops.length) groups.push({ id: TOPS, leaves: f.tops });
  const pages: Plan[][] = [];
  let keep = new Map<string, readonly ControlMeter[]>();
  let now: Plan[] | null = null;
  const flush = (): void => {
    if (now) pages.push(now);
    keep = new Map();
    now = null;
  };
  for (const g of groups) {
    let rest = g.leaves;
    while (rest.length) {
      const next = new Map(keep).set(g.id, rest);
      const p = fits(f, W, H, s, next);
      if (p) {
        keep = next;
        now = p;
        break;
      }
      if (keep.size) {
        flush();
        continue;
      }
      let n = rest.length - 1;
      while (n > 1 && !fits(f, W, H, s, new Map([[g.id, rest.slice(0, n)]]))) n -= 1;
      now = n > 0 ? fits(f, W, H, s, new Map([[g.id, rest.slice(0, n)]])) : null;
      if (!now) return [];
      flush();
      rest = rest.slice(n);
    }
  }
  flush();
  return pages;
}
