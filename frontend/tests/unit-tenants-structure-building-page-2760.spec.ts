import { test, expect } from '@playwright/test';
import {
  FIT_FLAP_MS, fitRestarts, floorFitStep, floorPages, floorsPage, looseFit, pageOfFloor, type FitRestart, type FloorFit, type FloorFitRead,
} from '../src/tenants/structure-logic';

// TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 and TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760
// (docs/changes/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md), in Node: the building picture pages its floors by the height it has
// (measured), and the quick start shows its two parts one at a time where both do not fit. The same measured fit as the floor step's list
// (`floorFitStep`, TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750), one more thing it may take from: per key the layout only tightens.

const READ: FloorFitRead = { key: 'k', cap: 4, wide: false, over: 0, floor: false, list: false, step: 0, canOne: true };
const read = (part: Partial<FloorFitRead>): FloorFitRead => ({ ...READ, ...part });
const fit = (part: Partial<FloorFit> = {}): FloorFit => ({ ...looseFit('k', 4), ...part });
const same = (n: number, h = 30) => Array.from({ length: n }, () => h);
/** How many floors each page holds. */
const sizes = (starts: readonly number[], n: number) => starts.map((s, i) => (starts[i + 1] ?? n) - s);
/** A page's height: its floors with a gap of `gap` between them. */
const px = (h: readonly number[], from: number, to: number, gap: number) => h.slice(from, to).reduce((s, x) => s + x, 0) + gap * (to - from - 1);

test('every floor on one page while they fit; the page is as tall as its floors and the gaps between them', () => {
  expect(floorPages(same(3), 98, 4)).toEqual({ starts: [0], tall: 98 });
  expect(floorPages(same(1), 500, 4)).toEqual({ starts: [0], tall: 30 });
  expect(floorPages([], 500, 4)).toEqual({ starts: [0], tall: 0 });
});

test('the fewest pages the height allows, as even as they get: never a last page of one floor when they divide better', () => {
  const capacity = (n: number) => n * 30 + (n - 1) * 4; // the height of n floors
  expect(sizes(floorPages(same(11), capacity(10), 4).starts, 11)).toEqual([6, 5]);
  expect(sizes(floorPages(same(19), capacity(18), 4).starts, 19)).toEqual([10, 9]);
  expect(sizes(floorPages(same(13), capacity(4), 4).starts, 13).sort()).toEqual([3, 3, 3, 4]);
  expect(sizes(floorPages(same(40), capacity(18), 4).starts, 40).sort()).toEqual([13, 13, 14]);
  // a building that cannot be divided better: three floors, two a page
  expect(sizes(floorPages(same(3), capacity(2), 4).starts, 3).sort()).toEqual([1, 2]);
});

test('floors of different heights: a page never passes the height; a floor taller than it stands alone', () => {
  // a ground floor of many parking spaces (three rows) under eight apartment floors
  const h = [...same(8), 150];
  const p = floorPages(h, 200, 4);
  for (let i = 0; i < p.starts.length; i++) expect(px(h, p.starts[i], p.starts[i + 1] ?? h.length, 4)).toBeLessThanOrEqual(200);
  expect(Math.min(...sizes(p.starts, 9))).toBeGreaterThanOrEqual(2);
  expect(floorPages([30, 30, 300, 30, 30], 100, 4)).toEqual({ starts: [0, 2, 3], tall: 300 });
});

test('for any building: the pages hold every floor once, none passes the height, and there are never more pages than needed', () => {
  let seed = 11;
  const rnd = (lo: number, hi: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return lo + (seed % (hi - lo + 1));
  };
  /** Every way to divide `h` into pages of `room` at most (small buildings): the page counts, and the fewest single-floor pages at the fewest pages. */
  const best = (h: readonly number[], room: number, gap: number) => {
    let pages = Infinity;
    let singles = Infinity;
    for (let mask = 0; mask < 1 << (h.length - 1); mask++) {
      const starts = [0, ...Array.from({ length: h.length - 1 }, (_, i) => i + 1).filter((i) => mask & (1 << (i - 1)))];
      const lone = sizes(starts, h.length).filter((n) => n === 1).length;
      if (starts.some((s, i) => px(h, s, starts[i + 1] ?? h.length, gap) > room && (starts[i + 1] ?? h.length) - s > 1)) continue;
      if (starts.length < pages || (starts.length === pages && lone < singles)) [pages, singles] = [starts.length, lone];
    }
    return { pages, singles };
  };
  // the misses are gathered and expected once: an expect a building is slow on a busy runner
  const wrong: string[] = [];
  for (let i = 0; i < 400; i++) {
    const h = Array.from({ length: rnd(2, 9) }, () => rnd(0, 3) ? rnd(28, 36) : rnd(60, 150));
    const room = rnd(60, 400);
    const p = floorPages(h, room, 4);
    const at = `building ${i} [${h}] in ${room}: ${JSON.stringify(p)}`;
    if (p.starts[0] !== 0 || !p.starts.every((s, k) => k === 0 || s > p.starts[k - 1])) wrong.push(`${at} - every floor once, in order`);
    if (p.tall !== Math.max(...p.starts.map((s, k) => px(h, s, p.starts[k + 1] ?? h.length, 4)))) wrong.push(`${at} - the tallest page`);
    const want = best(h, room, 4);
    if (p.starts.length !== want.pages) wrong.push(`${at} - the fewest pages are ${want.pages}`);
    const lone = sizes(p.starts, h.length).filter((n) => n === 1).length;
    if (lone !== want.singles) wrong.push(`${at} - ${lone} floors alone, ${want.singles} are needed`);
  }
  expect(wrong).toEqual([]);
});

test('a page of the picture and the page of a floor, by the measured pages (ten a page without them, as the file import shows it)', () => {
  const rows = Array.from({ length: 11 }, (_, i) => ({ key: `f${i}` }));
  expect(floorsPage(rows, 1, [0, 6])).toMatchObject({ page: 1, pages: 2, from: 6 });
  expect(floorsPage(rows, 1, [0, 6]).rows.map((r) => r.key)).toEqual(['f6', 'f7', 'f8', 'f9', 'f10']);
  expect(floorsPage(rows, 9, [0, 6])).toMatchObject({ page: 1, pages: 2 });
  expect(pageOfFloor(rows, 'f5', [0, 6])).toBe(0);
  expect(pageOfFloor(rows, 'f6', [0, 6])).toBe(1);
  expect(pageOfFloor(rows, 'missing', [0, 6])).toBe(0);
  // pages of a taller building than the one drawn now (a floor was removed, not measured yet): no empty page
  expect(floorsPage(rows.slice(0, 5), 1, [0, 6])).toMatchObject({ page: 0, pages: 1 });
  expect(floorsPage(rows, 1).rows).toHaveLength(1);
});

test('the picture over the height: its floors divide into pages as the height allows; the row of page keys is measured next', () => {
  // 40 floors of 30 px and 4 px gaps = 1356 px; 400 px of them fit
  const h = same(40);
  const first = floorFitStep(fit(), read({ over: 956, picture: { heights: h, gap: 4, drawn: 1356 } }));
  expect(first?.pages?.tall).toBeLessThanOrEqual(400);
  expect(sizes(first!.pages!.starts, 40).sort()).toEqual([10, 10, 10, 10]);
  // drawn with the row of keys it is still 8 px over: 336 - 8 px hold 9 floors
  const second = floorFitStep(first!, read({ over: 8, picture: { heights: h, gap: 4, drawn: 336 } }));
  expect(sizes(second!.pages!.starts, 40).sort()).toEqual([8, 8, 8, 8, 8]);
  expect(floorFitStep(second!, read({ over: 0, picture: { heights: h, gap: 4, drawn: 268 } }))).toBeNull();
});

test('nothing left to take from the picture: one floor, or a page that is one tall floor already', () => {
  expect(floorFitStep(fit(), read({ over: 20, picture: { heights: [300], gap: 4, drawn: 300 } }))).toBeNull();
  const pages = { starts: [0, 1, 2], tall: 300 };
  expect(floorFitStep(fit({ pages }), read({ over: 20, picture: { heights: [30, 300, 30], gap: 4, drawn: 300 } }))).toBeNull();
});

test('a floor higher than a page can be shows fewer lines of its cells - the most that fit, and only when it is too high alone', () => {
  // ten floors of one line, and a car park of ten lines of 30 px under them
  const lines = 10;
  const heights = [...same(9), 30 * lines + 4 * (lines - 1)];
  const picture = { heights, gap: 4, drawn: px(heights, 0, 10, 4), lines, folded: (most: number) => heights.map((h) => Math.min(h, 34 * most - 4)) };
  const at = (room: number) => floorFitStep(fit(), read({ over: picture.drawn - room, picture }))?.pages;
  expect(at(336)).toEqual({ starts: [0, 9], tall: 336 });
  expect(at(335)).toMatchObject({ lines: 9 });
  expect(at(100)).toMatchObject({ lines: 3, tall: 98 });
  expect(at(30)).toEqual({ starts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], tall: 30, lines: 1 });
  // measured again with the page keys above it, the floors are taken whole first
  expect(floorFitStep(fit({ pages: at(100) }), read({ over: 32, picture: { ...picture, drawn: 98 } }))?.pages).toMatchObject({ lines: 2, tall: 64 });
  // one line each and still over: nothing is left to take
  expect(floorFitStep(fit({ pages: at(30) }), read({ over: 5, picture: { ...picture, drawn: 30 } }))).toBeNull();
  // side by side the panels stand one at a time first: the picture's lines are longer there
  expect(floorFitStep(fit(), read({ wide: true, over: picture.drawn - 100, picture }))).toEqual(fit({ steps: true }));
});

test('side by side, a page of one floor is no page: the panels stand one at a time, and the picture is measured again there', () => {
  const wide = (part: Partial<FloorFitRead>) => read({ wide: true, ...part });
  // room for two floors a page: they page side by side
  expect(sizes(floorFitStep(fit(), wide({ over: 136, picture: { heights: same(6), gap: 4, drawn: 200 } }))!.pages!.starts, 6)).toEqual([2, 2, 2]);
  // room for one: the panels one at a time, every floor drawn again
  expect(floorFitStep(fit(), wide({ over: 160, picture: { heights: same(6), gap: 4, drawn: 200 } }))).toEqual(fit({ steps: true }));
  expect(floorFitStep(fit({ pages: { starts: [0, 3], tall: 98 } }), wide({ over: 60, picture: { heights: same(6), gap: 4, drawn: 98 } }))).toEqual(fit({ steps: true }));
  // one at a time there is nothing better than a floor a page
  expect(sizes(floorFitStep(fit({ steps: true }), wide({ over: 160, picture: { heights: same(6), gap: 4, drawn: 200 } }))!.pages!.starts, 6)).toEqual([1, 1, 1, 1, 1, 1]);
  // the picture and the floor panel both the tallest: the picture first, then the floor's list
  const both = floorFitStep(fit(), wide({ over: 100, floor: true, list: true, step: 34, picture: { heights: same(20), gap: 4, drawn: 676 } }));
  expect(both).toMatchObject({ rows: 4, steps: false });
  expect(both?.pages).toBeTruthy();
});

test('a new key measures the whole building again; a key that flaps keeps the pages drawn', () => {
  const paged = fit({ pages: { starts: [0, 10], tall: 336 } });
  expect(floorFitStep(paged, read({ key: 'b', over: 0, picture: { heights: same(20), gap: 4, drawn: 336 } }))).toEqual(looseFit('b', 4));
  expect(floorFitStep(paged, read({ key: 'b', over: 0, picture: { heights: same(20), gap: 4, drawn: 336 } }), true)).toEqual({ ...paged, key: 'b' });
  // over the height too: what was measured is the old key's layout, so the loosest one is drawn before anything is taken from it
  expect(floorFitStep(paged, read({ key: 'b', over: 60, picture: { heights: same(20), gap: 4, drawn: 336 } }))).toEqual(looseFit('b', 4));
  expect(floorFitStep(fit({ parts: true }), read({ key: 'b', over: 60, wizard: true }))).toEqual(looseFit('b', 4));
});

test('the quick start over the height, alone on screen: its two parts one at a time; side by side the panels turn first', () => {
  expect(floorFitStep(fit(), read({ over: 121, wizard: true }))).toEqual(fit({ parts: true }));
  expect(floorFitStep(fit({ parts: true }), read({ over: 5, wizard: true }))).toBeNull();
  expect(floorFitStep(fit(), read({ over: 0, wizard: true }))).toBeNull();
  expect(floorFitStep(fit(), read({ wide: true, over: 8 }))).toEqual(fit({ steps: true }));
  expect(floorFitStep(fit({ steps: true }), read({ wide: true, over: 8, wizard: true }))).toEqual(fit({ steps: true, parts: true }));
  // the parts turned for the quick start leave the picture's pages alone
  const pages = { starts: [0, 10], tall: 336 };
  expect(floorFitStep(fit({ pages }), read({ over: 5, wizard: true }))).toEqual(fit({ pages, parts: true }));
});

/** A small model of the building's step: the space, the height of everything but the floors, the row of page keys, the floors. */
interface Model { avail: number; rest: number; steps: number; keys: number; side: number[]; full: number[]; other: number; wide: boolean }
const GAP = 4;
function measureModel(m: Model, f: FloorFit): FloorFitRead {
  const side = m.wide && !f.steps;
  const heights = side ? m.side : m.full;
  const drawn = f.pages ? f.pages.tall : px(heights, 0, heights.length, GAP);
  const building = m.rest + drawn + (f.pages && f.pages.starts.length > 1 ? m.keys + GAP : 0);
  const content = side ? Math.max(building, m.other) : building + m.steps;
  const sets = side ? building >= m.other : true;
  return { ...READ, wide: m.wide, over: Math.max(0, content - m.avail), picture: sets ? { heights, gap: GAP, drawn } : undefined };
}

test('no jitter: for any building and screen the pages only get shorter, the measure ends in a few steps, holds, and fits when it can', () => {
  let seed = 23;
  const rnd = (lo: number, hi: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return lo + (seed % (hi - lo + 1));
  };
  const wrong: string[] = [];
  for (let i = 0; i < 1500; i++) {
    const n = rnd(1, 60);
    const full = Array.from({ length: n }, () => (rnd(0, 5) ? 30 : rnd(60, 200)));
    const m: Model = { avail: rnd(250, 900), rest: rnd(60, 160), steps: 44, keys: rnd(0, 1) ? 28 : 36, side: full.map((h) => h + (rnd(0, 3) ? 0 : 34)), full,
      other: rnd(150, 700), wide: rnd(0, 1) === 1 };
    let f = looseFit('k', 4);
    let steps = 0;
    for (; steps < 20; steps++) {
      const next = floorFitStep(f, measureModel(m, f));
      if (!next) break;
      if (next.steps === f.steps && f.pages && !((next.pages?.tall ?? Infinity) < f.pages.tall)) wrong.push(`screen ${i}: the pages only get shorter`);
      f = next;
    }
    if (steps > 8) wrong.push(`screen ${i}: ends within a few steps, not ${steps}`);
    if (floorFitStep(f, measureModel(m, f))) wrong.push(`screen ${i}: measured again, it holds`);
    // one panel at a time with one floor a page is the tightest there is: when that fits, the measure ends in a layout that fits
    const tightest = m.steps + m.rest + m.keys + GAP + Math.max(...full);
    if (tightest <= m.avail && measureModel(m, f).over) wrong.push(`screen ${i}: ends in a layout that fits, not ${measureModel(m, f).over} px over`);
    // and the pages are not shorter than they must be: with one page less, some page would pass the height
    if (f.pages && f.pages.starts.length > 2 && measureModel(m, f).over === 0) {
      const heights = m.wide && !f.steps ? m.side : m.full;
      const room = m.avail - m.rest - m.keys - GAP - (m.wide && !f.steps ? 0 : m.steps);
      const least = floorPages(heights, room, GAP).starts.length;
      if (least !== f.pages.starts.length) wrong.push(`screen ${i}: ${f.pages.starts.length} pages where ${least} are enough`);
    }
  }
  expect(wrong).toEqual([]);
});

test('two window sizes in turn: each size gets its own pages every time, and only a flapping one holds the tight pages', () => {
  const m = (avail: number): Model => ({ avail, rest: 100, steps: 44, keys: 28, side: same(40), full: same(40), other: 300, wide: true });
  const settle = (from: FloorFit, key: string, avail: number, hold = false) => {
    let f = from;
    for (let i = 0; i < 20; i++) {
      const next = floorFitStep(f, { ...measureModel(m(avail), f), key }, hold);
      if (!next) break;
      f = next;
    }
    return f;
  };
  let log: FitRestart[] = [];
  let f = looseFit('', 4);
  const seen: Record<string, string[]> = { tall: [], low: [] };
  for (let i = 0; i < 6; i++) {
    const [name, avail] = i % 2 ? (['low', 500] as const) : (['tall', 800] as const);
    const r = fitRestarts(log, name, i * FIT_FLAP_MS);
    log = r.log;
    expect(r.hold).toBe(false);
    f = settle(f, name, avail, r.hold);
    seen[name].push(JSON.stringify(f));
  }
  expect(new Set(seen.tall).size, 'the tall window: the same pages each time').toBe(1);
  expect(new Set(seen.low).size, 'the low window: the same pages each time').toBe(1);
  expect(seen.tall[0]).not.toBe(seen.low[0]);
});
