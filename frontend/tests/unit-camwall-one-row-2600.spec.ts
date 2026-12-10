import { test, expect } from '@playwright/test';
import { AUTO_NEAR_BEST_AREA, chooseAutoCols, emptyCells, fitTileWidth, largestTileCols } from '../src/screens/wall-grid';
import { actionLines, actionsPlacement } from '../src/components/page-actions-fit';

// CAMWALL-ONE-ROW-2600 (owner 09.12). Node only.
//  1. "עמודות אוטו": 16 cameras came out 6 + 6 + 4 (the last row half empty). The automatic column count now prefers an even split - the
//     fewest empty cells, then the biggest tile, then the fewer columns (the old pick) - among the counts whose tiles are at least
//     AUTO_COLS_MIN_SHARE of the biggest tile. A manual column choice never reaches the chooser. CAMWALL-FILL-2620 (lead decision 10.12)
//     replaced the share with the largest tile area and an even split only within 5 % of it (AUTO_NEAR_BEST_AREA): the table below has both.
//  2. The toolbar on the title's row: sw-page actions-inline puts the actions beside the title when they fit on one line there, or when that
//     makes fewer header rows than the full row under the title.
//   npx playwright test -c playwright.unit.config.ts tests/unit-camwall-one-row-2600.spec.ts

const GAP = 8; // the wall's grid gap from 768 px (live-wall.ts WALL_GAP)
const ones = (n: number) => Array.from({ length: n }, () => 1);

/** cameras, the grid's room (w x h), the old pick (largest tile), the CAMWALL-ONE-ROW-2600 pick (even split among tiles >= 75 % of the
 * biggest), and the CAMWALL-FILL-2620 pick with 16:9 tiles (lead decision 10.12: the largest tile AREA; an even split only within 5 % of it).
 * With 16:9 tiles the 2620 rule is back on the largest tile in every row of this table; the even split now acts inside the 5 % window only
 * (tests/unit-camwall-fill-2620.spec.ts has the filled tiles, the default, and the cases where the even split still wins). */
const TABLE: { n: number; w: number; h: number; before: number; after: number; fill2620: number; note: string }[] = [
  { n: 16, w: 1700, h: 600, before: 6, after: 4, fill2620: 6, note: 'the owner\'s 6 + 6 + 4 (a wide, short room: three toolbar rows) -> 4 x 4' },
  { n: 16, w: 1900, h: 900, before: 4, after: 4, fill2620: 4, note: '1920 x 1080 with the one-row toolbar: 4 x 4 already' },
  { n: 16, w: 3800, h: 900, before: 6, after: 8, fill2620: 6, note: 'a very wide room: 8 x 2 (bigger than 4 x 4 there), not 6 + 6 + 4' },
  { n: 12, w: 1900, h: 900, before: 4, after: 4, fill2620: 4, note: '4 x 3' },
  { n: 12, w: 3000, h: 700, before: 6, after: 6, fill2620: 6, note: 'wide: 6 x 2' },
  { n: 9, w: 1900, h: 900, before: 3, after: 3, fill2620: 3, note: '3 x 3' },
  { n: 10, w: 1900, h: 900, before: 4, after: 5, fill2620: 4, note: '5 x 2, not 4 + 4 + 2' },
  { n: 13, w: 1900, h: 900, before: 4, after: 5, fill2620: 4, note: 'prime: 5 + 5 + 3 (2 empty) beats 4 x 4 - 3; 13 x 1 is far too small to count' },
  { n: 7, w: 1900, h: 900, before: 3, after: 4, fill2620: 3, note: '4 + 3 (1 empty), not 3 + 3 + 1' },
  { n: 48, w: 1900, h: 900, before: 8, after: 8, fill2620: 8, note: 'the 48 page: 8 x 6' },
  { n: 4, w: 1300, h: 700, before: 2, after: 2, fill2620: 2, note: '2 x 2' },
  { n: 2, w: 1900, h: 900, before: 2, after: 2, fill2620: 2, note: '2 x 1' },
  { n: 1, w: 1900, h: 900, before: 1, after: 1, fill2620: 1, note: 'one camera' },
];

test.describe('CAMWALL-ONE-ROW-2600: the automatic column count', () => {
  for (const r of TABLE) {
    test(`${r.n} cameras in ${r.w} x ${r.h}: ${r.fill2620} columns with 16:9 tiles (2600: ${r.after}, before: ${r.before}) - ${r.note}`, () => {
      const spans = ones(r.n);
      expect(largestTileCols(spans, r.w, r.h, GAP)?.cols, 'the old rule (largest tile)').toBe(r.before);
      const pick = chooseAutoCols(spans, r.w, r.h, GAP)!;
      expect(pick.cols).toBe(r.fill2620);
      // never a tile area below the 5 % window of the biggest one
      const best = largestTileCols(spans, r.w, r.h, GAP)!;
      expect(pick.tile).toBeGreaterThanOrEqual(Math.floor(best.tile * Math.sqrt(AUTO_NEAR_BEST_AREA)) - 1); // a 16:9 tile's area goes with its width squared
      expect(pick.tile).toBe(Math.floor(fitTileWidth(spans, pick.cols, r.w, r.h, GAP)));
    });
  }

  test('16 cameras: the half-empty last row of a short room (1700 x 600) is back with the CAMWALL-FILL-2620 rule; 1900 x 900 stays 4 x 4', () => {
    const spans = ones(16);
    expect(emptyCells(spans, largestTileCols(spans, 1700, 600, GAP)!.cols)).toBe(2);
    expect(emptyCells(spans, chooseAutoCols(spans, 1700, 600, GAP)!.cols)).toBe(2); // 6 x 3: the 4 x 4 tile is 7 % narrower, 14 % less area
    expect(emptyCells(spans, chooseAutoCols(spans, 1900, 900, GAP)!.cols)).toBe(0);
    expect(emptyCells(spans, chooseAutoCols(spans, 1900, 900, GAP, true)!.cols)).toBe(0);
  });

  test('a spanned (panoramic) camera counts the gap it leaves at a row end as empty', () => {
    // 4 columns: [1 1 1 _] [2 2 1 1] -> 2 rows, 1 empty cell; the strict saved-order placement (wall-grid.ts)
    expect(emptyCells([1, 1, 1, 2, 1, 1], 4)).toBe(1);
    expect(emptyCells([1, 1, 2], 4)).toBe(0);
    const pick = chooseAutoCols([1, 1, 1, 2, 1, 1], 1900, 900, GAP)!;
    expect(pick.cols).toBeGreaterThanOrEqual(1);
    expect(emptyCells([1, 1, 1, 2, 1, 1], pick.cols)).toBeLessThanOrEqual(emptyCells([1, 1, 1, 2, 1, 1], largestTileCols([1, 1, 1, 2, 1, 1], 1900, 900, GAP)!.cols));
  });

  test('not measured, no height or nothing fitting: null (the wall keeps its static ladder)', () => {
    expect(chooseAutoCols(ones(16), 0, 900, GAP)).toBeNull();
    expect(chooseAutoCols(ones(16), 1900, 100, GAP)).toBeNull();
    expect(chooseAutoCols([], 1900, 900, GAP)).toBeNull();
    expect(chooseAutoCols(ones(48), 300, 200, GAP)).toBeNull(); // every tile below 80 px
  });

  test('every candidate is reachable: the screen sizes of the desktop / tablet projects never pick a count with tiles under 80 px', () => {
    for (const [w, h] of [[1900, 900], [1400, 760], [1300, 700], [980, 560], [740, 900]]) {
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20, 25, 32, 40, 48]) {
        const pick = chooseAutoCols(ones(n), w, h, GAP);
        if (pick) expect(pick.tile, `${n} in ${w} x ${h}`).toBeGreaterThan(80);
      }
    }
  });
});

test.describe('CAMWALL-ONE-ROW-2600: actions beside the title or under it', () => {
  // the desktop toolbar at the compact size (px): recorder, cameras, columns, quality, the search at its minimum, two keys
  const BAR = [152, 176, 150, 190, 120, 38, 38];

  test('lines: greedy like flex-wrap; an item wider than the room cannot be placed', () => {
    expect(actionLines(BAR, 8, 1000)).toBe(1);
    expect(actionLines(BAR, 8, 700)).toBe(2);
    expect(actionLines(BAR, 8, 400)).toBe(3);
    expect(actionLines([], 8, 100)).toBe(0);
    expect(actionLines([200], 8, 150)).toBe(Infinity);
  });

  test('one line beside the title wins; else the fewer header rows; a tie goes under the title', () => {
    expect(actionsPlacement(BAR, 8, 1000, 1500)).toBe('row'); // 1920: everything on the title's row
    expect(actionsPlacement(BAR, 8, 560, 1300)).toBe('stack'); // 1440 with the chips at the far end: 2 beside vs 1 + 1 under -> under
    expect(actionsPlacement(BAR, 8, 700, 860)).toBe('row'); // 1024: 2 lines beside the title vs 1 + 2 under
    expect(actionsPlacement(BAR, 8, 100, 860)).toBe('stack'); // nothing fits beside the title
  });
});
