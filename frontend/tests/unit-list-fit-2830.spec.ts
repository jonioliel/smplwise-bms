import { expect, test } from '@playwright/test';
import { fitCards, fitRows, pageAfter, type FitCap } from '../src/components/fit-rows';
import { listRowsFit } from '../src/screens/wall-layout';
import { pageSlice } from '../src/screens/wall-paging';

// LIST-FIT-REST-2830: the page counts of the camera wall's list and of the stations' cards, without a browser: for any heights the count settles,
// no row is cut unless it is alone, and going from the first page to the last meets every row. The drawn screens: list-cards-fit-2830.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-list-fit-2830.spec.ts --workers=1

const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (next: () => number) => (a: number, b: number) => a + Math.floor(next() * (b - a + 1));

test('the first guess of the wall list promises only the rows that have room', () => {
  expect(listRowsFit(600, 53, 44)).toBe(10);
  expect(listRowsFit(150, 53, 44)).toBe(2);
  expect(listRowsFit(100, 53, 44)).toBe(1);
  expect(listRowsFit(0, 53, 44), 'one row at least, also before the room was measured').toBe(1);
});

/** The wall's list on page `page` (from 0): draw, measure, draw again. `times` = -1: the count never stays. */
function wallPage(rows: number[], room: number, pager: number, page: number, per: number, cap?: FitCap) {
  for (let times = 0; times < 60; times++) {
    const shown = pageSlice(rows.map((h, i) => ({ h, i })), per, page);
    const height = room - (shown.pages > 1 ? pager : 0);
    let end = 0;
    const whole = shown.items.filter((r) => (end += r.h) <= height + 1).length;
    const fit = fitRows({ height, gap: 0, first: shown.items[0]?.h ?? 0, drawn: shown.items.length, whole }, cap);
    cap = fit.cap;
    if (fit.per === per) return { times, per, cap, pages: shown.pages, page: shown.page, ids: shown.items.map((r) => r.i), cut: whole < shown.items.length && shown.items.length > 1 };
    page = pageAfter(shown.page, per, fit.per);
    per = fit.per;
  }
  return { times: -1, per, cap, pages: 1, page: 0, ids: [] as number[], cut: false };
}

test('the wall list: a short first row and a high one do not call each other back', () => {
  // the second page starts with a short row when a page holds four, and with a high one when it holds two
  const rows = [60, 60, 120, 60, 60, 60, 120, 60, 60, 60];
  const second = wallPage(rows, 250, 0, 1, 4);
  expect(second.times).toBeGreaterThanOrEqual(0);
  expect(second.cut).toBe(false);
});

test('the wall list: any names settle on every page, no row is cut, and none is passed over', () => {
  const int = between(random(2830));
  const wrong: string[] = [];
  for (let n = 0; n < 4000; n++) {
    const rows = Array.from({ length: int(1, 40) }, () => (int(0, 1) ? int(50, 70) : int(90, 190)));
    const room = int(200, 900);
    const met = new Set<number>();
    let per = 3;
    let cap: FitCap | undefined;
    for (let page = 0; page < 60; page++) {
      const at = wallPage(rows, room, 44, page, per, cap);
      at.ids.forEach((i) => met.add(i));
      if (at.times < 0 || at.cut || !at.ids.length) wrong.push(`${rows.join(',')} in ${room}, page ${page}: ${at.times < 0 ? 'never stays' : at.cut ? 'cut' : 'empty'}`);
      ({ per, cap } = at);
      if (at.times < 0 || at.page >= at.pages - 1) break;
      page = at.page; // the page moves with its first row when a page holds fewer
    }
    if (met.size !== rows.length) wrong.push(`${rows.join(',')} in ${room}: ${met.size} of ${rows.length} met`);
  }
  expect(wrong).toEqual([]);
});

test('the stations: the highest card that is known decides, by whole rows', () => {
  const box = { height: 700, gap: 16, cols: 3 };
  expect(fitCards(box, [300, 300, 300])).toBe(6);
  expect(fitCards(box, [300, 360, 300]), 'a higher card on another page is remembered').toBe(3);
  expect(fitCards({ ...box, height: 100 }, [300]), 'one row at least').toBe(3);
  expect(fitCards(box, []), 'nothing was measured').toBe(0);
});

test('the stations: any cards settle on every page, also after the window changed, and none is cut or passed over', () => {
  const int = between(random(2831));
  const wrong: string[] = [];
  for (let n = 0; n < 3000; n++) {
    const cols = int(1, 5);
    const gap = 16;
    const cards = Array.from({ length: int(1, 40) }, () => (int(0, 1) ? 300 : int(301, 460)));
    // the cards of one row are as high as its highest; a page holds whole rows, so the rows are the same on every page
    const rowOf = (i: number) => Math.max(...cards.slice(i - (i % cols), i - (i % cols) + cols));
    const known = new Map<number, number>();
    let per = 0;
    for (const height of [int(480, 1000), int(480, 1000)]) {
      const met = new Set<number>();
      for (let page = 0; page < 60; page++) {
        let settled = false;
        let shown = pageSlice(cards.map((_, i) => i), per, page);
        for (let times = 0; times < 60 && !settled; times++) {
          shown = pageSlice(cards.map((_, i) => i), per, page);
          shown.items.forEach((i) => known.set(i, rowOf(i)));
          const next = fitCards({ height, gap, cols }, known.values());
          settled = next === per;
          if (!settled && per) page = pageAfter(shown.page, per, next);
          per = next;
        }
        shown.items.forEach((i) => met.add(i));
        const rows = shown.items.filter((i) => i % cols === 0).map(rowOf);
        const cut = rows.length > 1 && rows.reduce((sum, h) => sum + h + gap, -gap) > height;
        if (!settled || cut) wrong.push(`${cards.join(',')} by ${cols} in ${height}, page ${page}: ${settled ? 'cut' : 'never stays'}`);
        if (!settled || shown.page >= shown.pages - 1) break;
      }
      if (met.size !== cards.length) wrong.push(`${cards.join(',')} by ${cols} in ${height}: ${met.size} of ${cards.length} met`);
      if (int(0, 1)) known.clear(); // another width: what was known is not true any more
    }
  }
  expect(wrong).toEqual([]);
});
