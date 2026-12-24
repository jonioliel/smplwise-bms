import { test, expect } from '@playwright/test';
import { RowFit, roomBetween } from '../src/incidents/row-fit';
import { keepGlobals, leavesNoGlobals } from './helpers/page-globals';

// ALARM-STATS-2670 review T1 (node-only): the rules of the measured pages (incidents/row-fit.ts) on a fake box - take rows away while
// the content runs past the box, give the free room back once, never alternate, never fewer than one row, keep the page's first row.
// The layout specs hold the same rules only at fixed window sizes.
//   npx playwright test -c playwright.unit.config.ts tests/unit-row-fit-2670.spec.ts

const ROW = 40;
let frames: FrameRequestCallback[] = [];
const back = keepGlobals('requestAnimationFrame', 'cancelAnimationFrame');
test.beforeAll(() => {
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => frames.push(cb);
  globalThis.cancelAnimationFrame = () => void (frames = []);
});
test.afterAll(back);

/** A list of `total` rows of ROW px in a box `height` px high, under `extra` px of lines around it; `guess` rows asked for. */
function world(o: { total: number; height: number; extra: number; guess: number; paged?: boolean; page?: number }) {
  const s = { ...o, page: o.page ?? 1, per: 0, updates: 0, pages: [] as number[], pending: false, paged: o.paged ?? true };
  const shown = () => Math.min(s.per, s.total);
  const box = { dataset: {} as Record<string, string>, clientHeight: 0, scrollHeight: 0 };
  const layout = () => {
    box.clientHeight = s.height;
    box.scrollHeight = Math.max(s.height, s.extra + shown() * ROW);
  };
  const host = {
    addController: () => undefined, removeController: () => undefined, updateComplete: Promise.resolve(true),
    get isUpdatePending() { return s.pending; },
    requestUpdate: () => void s.updates++,
  };
  const fit = new RowFit(host as never, {
    on: () => s.paged,
    box: () => box as unknown as HTMLElement,
    rows: () => Array.from({ length: shown() }, () => ({ offsetHeight: ROW }) as HTMLElement),
    page: () => s.page,
    setPage: (p) => { s.page = p; s.pages.push(p); },
    room: () => s.height - (s.extra + shown() * ROW),
  });
  /** One render and its measure; again while the measure asked for a render (at most `max` times). */
  const settle = async (max = 6) => {
    for (let i = 0; i < max; i++) {
      const before = s.updates;
      s.per = fit.take(s.guess);
      layout();
      fit.hostUpdated();
      const run = frames;
      frames = [];
      for (const f of run) f(0);
      await new Promise((r) => setTimeout(r, 0));
      if (s.updates === before) return;
    }
  };
  return { s, box, fit, settle };
}

test('a page that runs past the box holds fewer rows, and the count is written on the box', async () => {
  const w = world({ total: 30, height: 300, extra: 60, guess: 8 });
  await w.settle();
  expect(w.s.per).toBe(6); // 60 + 6 x 40 = 300
  expect(w.box.dataset.fitCut).toBe('2');
  expect(w.s.updates).toBe(1);
});

test('an early measure that took too much gives the room back - once', async () => {
  const w = world({ total: 30, height: 300, extra: 140, guess: 8 }); // a font still loading: the lines around the list were taller
  await w.settle();
  expect(w.s.per).toBe(4);
  w.s.extra = 60; // the layout settled
  await w.settle();
  expect(w.s.per).toBe(6);
  expect(w.box.dataset.fitCut).toBe('2');
});

test('a page given rows that then overflows is cut and never given rows again until a reset', async () => {
  const w = world({ total: 30, height: 300, extra: 140, guess: 8 });
  await w.settle();
  w.s.extra = 60;
  await w.settle();
  expect(w.s.per).toBe(6);
  w.s.extra = 100; // taller again
  await w.settle();
  expect(w.s.per).toBe(5);
  w.s.extra = 60; // room for one more: not given, the two steps cannot alternate
  await w.settle();
  expect(w.s.per).toBe(5);
  w.fit.reset();
  expect(w.fit.take(8)).toBe(8);
  await w.settle();
  expect(w.s.per).toBe(6);
});

test('never fewer than one row, and the first row of the page stays on the page', async () => {
  const tiny = world({ total: 30, height: 50, extra: 60, guess: 8 });
  await tiny.settle();
  expect(tiny.s.per).toBe(1);
  const third = world({ total: 40, height: 300, extra: 60, guess: 8, page: 3 }); // rows 17-24
  await third.settle();
  expect(third.s.per).toBe(6);
  expect(third.s.pages[0]).toBe(3); // 6 a page: page 3 holds rows 13-18, row 17 among them
  expect((third.s.pages[0] - 1) * 6 + 1).toBeLessThanOrEqual(17);
});

test('nothing is measured while a render is on its way, or while the long lists scroll', async () => {
  const busy = world({ total: 30, height: 300, extra: 60, guess: 8 });
  busy.s.pending = true;
  await busy.settle();
  expect(busy.s.per).toBe(8);
  expect(busy.box.dataset.fitCut).toBeUndefined();
  const scroll = world({ total: 30, height: 300, extra: 60, guess: 8, paged: false });
  scroll.box.dataset.fitCut = '3';
  await scroll.settle();
  expect(scroll.s.updates).toBe(0);
  expect(scroll.box.dataset.fitCut).toBeUndefined();
});

test('the room between two boxes', () => {
  const at = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ top, bottom }) }) as unknown as Element;
  expect(roomBetween(at(0, 200), at(260, 300), 8)).toBe(52);
  expect(roomBetween(at(0, 200), null)).toBe(0);
});

leavesNoGlobals();
