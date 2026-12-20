import { test, expect } from '@playwright/test';
import {
  FIT_FLAP_MS, FIT_MIN_TOGETHER, fitRestarts, floorFitStep, looseFit, type FitRestart, type FloorFit, type FloorFitRead,
} from '../src/tenants/structure-logic';

// TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 (docs/changes/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750.md): the measured fit of the
// structure editor's floor step, in Node. One step reads what the screen measured (how far the shell's scroller overflows, whether the
// floor panel is the one that sets the height, one row of the unit list) and answers the next, tighter layout - or null when it fits or
// nothing of the floor step's is left to take. Per key (the scroller's size, the floor, its unit count, the language) the
// layout only ever tightens: the panels side by side with fewer rows (never under two), then the panels one at a time, then the floor
// step's list or card one at a time, then fewer rows again. A new key starts over from the loosest layout. So the measure can never move
// the layout back and forth (no jitter), and it ends in a few steps.

const READ: FloorFitRead = { key: 'k', cap: 4, wide: true, over: 0, floor: true, list: true, step: 38, canOne: true };
const read = (part: Partial<FloorFitRead>): FloorFitRead => ({ ...READ, ...part });
const fit = (part: Partial<FloorFit> = {}): FloorFit => ({ ...looseFit('k', 4), ...part });

test('the loosest layout: the panels side by side, the width\'s rows, the list and the card together', () => {
  expect(looseFit('a', 3)).toEqual({ key: 'a', steps: false, rows: 3, one: false });
  expect(FIT_MIN_TOGETHER).toBe(2);
});

test('a layout that fits stays as it is; a single pixel over scrolls, so it is an overflow too', () => {
  expect(floorFitStep(fit(), read({ over: 0 }))).toBeNull();
  expect(floorFitStep(fit(), read({ over: 1 }))).toEqual(fit({ rows: 3 }));
  expect(floorFitStep(fit({ rows: 2, one: true, steps: true }), read({ over: 0 }))).toBeNull();
});

test('a new key starts over from the loosest layout; when that is the layout drawn, it is measured at once', () => {
  expect(floorFitStep(fit({ steps: true, rows: 2, one: true }), read({ key: 'b', over: 300 }))).toEqual(looseFit('b', 4));
  expect(floorFitStep(fit({ rows: 3 }), read({ key: 'b', over: 0 }))).toEqual(looseFit('b', 4));
  // the loosest layout is on screen: the new key is kept, and the overflow measured with it is taken at once
  expect(floorFitStep(fit(), read({ key: 'b', over: 0 }))).toEqual(looseFit('b', 4));
  expect(floorFitStep(fit(), read({ key: 'b', over: 41 }))).toEqual({ ...looseFit('b', 4), rows: 2 });
  // another width: another cap
  expect(floorFitStep(fit(), read({ key: 'c', cap: 3 }))).toEqual(looseFit('c', 3));
});

test('side by side, the floor panel the tallest: as many rows less as the overflow needs, never under two', () => {
  expect(floorFitStep(fit(), read({ over: 6 }))).toEqual(fit({ rows: 3 }));
  expect(floorFitStep(fit(), read({ over: 38 }))).toEqual(fit({ rows: 3 }));
  expect(floorFitStep(fit(), read({ over: 41 }))).toEqual(fit({ rows: 2 }));
  expect(floorFitStep(fit(), read({ over: 400 }))).toEqual(fit({ rows: 2 }));
  expect(floorFitStep(fit({ rows: 3 }), read({ over: 20, step: 48 }))).toEqual(fit({ rows: 2 }));
});

test('side by side, still over at two rows, or another panel the tallest: the panels one at a time, from the width\'s rows', () => {
  expect(floorFitStep(fit({ rows: 2 }), read({ over: 20 }))).toEqual(fit({ steps: true, rows: 4 }));
  expect(floorFitStep(fit({ rows: 3 }), read({ over: 9, floor: false }))).toEqual(fit({ steps: true, rows: 4 }));
  // an empty floor (no list to take rows from)
  expect(floorFitStep(fit(), read({ over: 9, list: false }))).toEqual(fit({ steps: true, rows: 4 }));
});

test('one panel at a time: fewer rows to two, then the list or the card one at a time, then fewer rows to one', () => {
  const steps = (part: Partial<FloorFit> = {}) => fit({ steps: true, ...part });
  expect(floorFitStep(steps({ rows: 3 }), read({ cap: 3, over: 20 }))).toEqual(steps({ rows: 2 }));
  expect(floorFitStep(steps({ rows: 2 }), read({ cap: 3, over: 20 }))).toEqual(steps({ rows: 3, one: true }));
  expect(floorFitStep(steps({ rows: 3, one: true }), read({ cap: 3, over: 50 }))).toEqual(steps({ rows: 1, one: true }));
  expect(floorFitStep(steps({ rows: 1, one: true }), read({ cap: 3, over: 50 }))).toBeNull();
  // the card alone: no list on screen, nothing of the floor step's to take
  expect(floorFitStep(steps({ rows: 3, one: true }), read({ cap: 3, over: 50, list: false }))).toBeNull();
  // another panel shown (the picture, the quick start): not the floor step's to fit
  expect(floorFitStep(steps({ rows: 3 }), read({ cap: 3, over: 50, floor: false }))).toBeNull();
});

test('a phone (two rows, one panel by its width): the list or the card one at a time as soon as both do not fit', () => {
  const phone = (part: Partial<FloorFit> = {}) => ({ ...looseFit('k', 2), ...part });
  const p = (part: Partial<FloorFitRead>) => read({ cap: 2, wide: false, step: 48, ...part });
  expect(floorFitStep(phone(), p({ over: 126 }))).toEqual(phone({ one: true }));
  expect(floorFitStep(phone(), p({ over: 3 }))).toEqual(phone({ one: true }));
  expect(floorFitStep(phone({ one: true }), p({ over: 30 }))).toEqual(phone({ one: true, rows: 1 }));
  expect(floorFitStep(phone(), p({ over: 0 }))).toBeNull();
  // a reader, a dry run, an empty floor: no card to open - the list takes fewer rows instead, to one
  expect(floorFitStep(phone(), p({ over: 30, canOne: false }))).toEqual(phone({ rows: 1 }));
  expect(floorFitStep(phone({ rows: 1 }), p({ over: 30, canOne: false }))).toBeNull();
});

// review F-3: a key that flaps - a size that comes and goes with the layout itself (a bar that shows only when the page is short) -
// would restart the fit over and over. A key the fit restarted for twice in the last FIT_FLAP_MS holds the tight layout a third time.
test('a key that keeps coming back holds the tight layout; a window dragged through new sizes never does (review F-3)', () => {
  const run = (keys: string[], every: number) => {
    let log: FitRestart[] = [];
    return keys.map((k, i) => {
      const r = fitRestarts(log, k, 1000 + i * every);
      log = r.log;
      return r.hold;
    });
  };
  // a window dragged: every size new - never held
  expect(run(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], 16)).toEqual([false, false, false, false, false, false, false, false]);
  // two sizes in turn, fast: the third time back to a size holds it
  expect(run(['A', 'B', 'A', 'B', 'A', 'B'], 16)).toEqual([false, false, false, false, true, true]);
  // the same, slower than the window: a user going back and forth, never held
  expect(run(['A', 'B', 'A', 'B', 'A', 'B'], FIT_FLAP_MS / 2 + 1)).toEqual([false, false, false, false, false, false]);
  // the log keeps the window only
  const r = fitRestarts([{ key: 'A', at: 0 }, { key: 'A', at: 10 }, { key: 'B', at: FIT_FLAP_MS }], 'A', FIT_FLAP_MS + 15);
  expect(r).toEqual({ log: [{ key: 'B', at: FIT_FLAP_MS }, { key: 'A', at: FIT_FLAP_MS + 15 }], hold: false });
});

test('held, a new key keeps the layout drawn (its rows within the width\'s) and only tightens from it (review F-3)', () => {
  expect(floorFitStep(fit({ steps: true, rows: 2, one: true }), read({ key: 'b', over: 0 }), true)).toEqual(fit({ key: 'b', steps: true, rows: 2, one: true }));
  expect(floorFitStep(fit({ steps: true, rows: 3 }), read({ key: 'b', cap: 2, over: 0 }), true)).toEqual(fit({ key: 'b', steps: true, rows: 2 }));
  expect(floorFitStep(fit({ steps: true, rows: 2 }), read({ key: 'b', over: 20 }), true)).toEqual(fit({ key: 'b', steps: true, rows: 4, one: true }));
  // not held: the new key starts over, as before
  expect(floorFitStep(fit({ steps: true, rows: 2, one: true }), read({ key: 'b', over: 0 }), false)).toEqual(looseFit('b', 4));
});

/** A small model of the screen: the heights of its parts, and how far the scroller overflows in a layout. */
interface Model { avail: number; head: number; steps: number; rest: number; card: number; rowH: number; gap: number; keysMin: number; other: number; wide: boolean;
  cap: number; canOne: boolean; detail: boolean }
function measureModel(m: Model, f: FloorFit): FloorFitRead {
  const rows = Math.min(f.rows, m.cap);
  const block = Math.max(rows * m.rowH + (rows - 1) * m.gap, m.keysMin);
  const alone = f.one && m.canOne;
  const listShown = !alone || !m.detail;
  const cardShown = !alone || m.detail;
  const floorH = m.rest + (listShown ? block : 0) + (cardShown ? m.card : 0);
  const side = m.wide && !f.steps;
  const content = side ? m.head + Math.max(floorH, m.other) : m.head + m.steps + floorH;
  return { key: 'k', cap: m.cap, wide: m.wide, over: Math.max(0, content - m.avail), floor: side ? floorH >= m.other : true, list: listShown, step: m.rowH + m.gap,
    canOne: m.canOne };
}
/** The order the layout tightens in: a later layout is never looser than an earlier one. */
const tightness = (f: FloorFit) => (f.steps ? 1000 : 0) + (f.one ? 100 : 0) + (10 - f.rows);

test('no jitter: for any screen, the measure tightens in order, ends within a few steps and then holds', () => {
  let seed = 7;
  const rnd = (lo: number, hi: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return lo + (seed % (hi - lo + 1));
  };
  for (let i = 0; i < 2000; i++) {
    const wide = rnd(0, 1) === 1;
    const m: Model = { avail: rnd(350, 950), head: rnd(60, 200), steps: 44, rest: rnd(40, 200), card: rnd(120, 320), rowH: rnd(0, 1) ? 34 : 44, gap: 4,
      keysMin: rnd(0, 1) ? 92 : 44, other: rnd(200, 700), wide, cap: wide ? rnd(3, 4) : rnd(2, 3), canOne: rnd(0, 3) > 0, detail: rnd(0, 1) === 1 };
    let f = looseFit('k', m.cap);
    const seen: FloorFit[] = [f];
    for (let n = 0; n < 20; n++) {
      const next = floorFitStep(f, measureModel(m, f));
      if (!next) break;
      expect(tightness(next), `model ${i}: never looser than before`).toBeGreaterThan(tightness(f));
      f = next;
      seen.push(f);
    }
    expect(seen.length, `model ${i}: ends within a few steps`).toBeLessThanOrEqual(10);
    expect(floorFitStep(f, measureModel(m, f)), `model ${i}: measured again, it holds`).toBeNull();
    expect(f.rows, `model ${i}: never under one row`).toBeGreaterThanOrEqual(1);
    // whenever the tightest layout there is fits, the measure ends in a layout that fits
    const tightest: FloorFit = { key: 'k', steps: m.wide, one: m.canOne, rows: 1 };
    if (measureModel(m, tightest).over <= 0) expect(measureModel(m, f).over, `model ${i}: ends in a layout that fits`).toBeLessThanOrEqual(0);
  }
});
