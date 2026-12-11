import { test, expect } from '@playwright/test';
import { AUTO_NEAR_BEST_AREA, FILL_EVEN_MIN_AREA, FILL_MAX_ASPECT, FILL_MIN_ASPECT, chooseAutoCols, emptyCells, simulateStrictRows, tileBox, tilePx } from '../src/screens/wall-grid';
import { BUDGET_STEPS, COUNT_ALL, COUNT_ALL_ID, COUNT_STEPS, budgetPageMax, pageChoiceId, pageChoices, pageSize, parseStoredCount } from '../src/screens/wall-count';
import { pageLiveBudget, pageLiveCap, wallFillScreen, wallPageMax } from '../src/screens/wall-paging';
import { actionsPlacement } from '../src/components/page-actions-fit';

// CAMWALL-FILL-2620 (owner 10.12, 63 cameras on a ~2000 px desktop). Node only.
//  1. "עמודות אוטו" (lead decisions 10.12; the owner's 09.12 rule, no half-empty last row, wins): every column count is tried against the
//     grid's real width and height. With "מילוי המסך באריחים" (ui.wall_fill_screen, on by default) a tile takes its whole cell, shaped
//     between 4:3 and 21:9, and a full last row (else one cell short) comes before the largest tile (within FILL_EVEN_MIN_AREA of it).
//     With 16:9 tiles the fewest empty cells win among the layouts within AUTO_NEAR_BEST_AREA (0.55) of the largest tile area.
//  2. Pages of 56 and 64 while the live budget covers them; "all" keeps its meaning; nothing stored is rewritten.
//   npx playwright test -c playwright.unit.config.ts tests/unit-camwall-fill-2620.spec.ts

const GAP = 8; // the wall's grid gap from 768 px (live-wall.ts WALL_GAP)
const ones = (n: number) => Array.from({ length: n }, () => 1);
const rowsOf = (n: number, cols: number) => simulateStrictRows(ones(n), cols);
/** The width the drawn columns take (the tile as the grid draws it, gaps included). */
const usedW = (cols: number, tile: number) => cols * tile + (cols - 1) * GAP;

/** The owner's screens as the wall's grid room (the window less the shell, the title and the one-row toolbar, as the evidence measures it):
 * 1920 x 760 -> 1768 x 560, 1920 x 1080 -> 1768 x 884, 2000 x 700 -> 1848 x 504. */
const ROOMS = { '1920x760': [1768, 560], '1920x1080': [1768, 884], '2000x700': [1848, 504] } as const;

/** cameras, the grid's room (w x h), the pick with 16:9 tiles, the pick with the tiles filling their cells (columns x rows) */
const TABLE: { n: number; w: number; h: number; plain: [number, number]; fill: [number, number]; note: string }[] = [
  // the owner's cases on his screens: never a half-empty last row
  { n: 16, w: 1768, h: 560, plain: [4, 4], fill: [4, 4], note: '1920 x 760: 4 x 4, not 6 + 6 + 4 (the 4 x 4 tile is 68 % of the 6 x 3 one)' },
  { n: 16, w: 1768, h: 884, plain: [4, 4], fill: [4, 4], note: '1920 x 1080' },
  { n: 16, w: 1848, h: 504, plain: [8, 2], fill: [8, 2], note: '2000 x 700: two full rows of 8, not 6 + 6 + 4' },
  { n: 10, w: 1768, h: 560, plain: [5, 2], fill: [5, 2], note: '1920 x 760: 5 + 5' },
  { n: 10, w: 1768, h: 884, plain: [5, 2], fill: [5, 2], note: '1920 x 1080: 5 + 5, not 4 + 4 + 2 (5 x 2 is 63 % of the 4 x 3 tile)' },
  { n: 10, w: 1848, h: 504, plain: [5, 2], fill: [5, 2], note: '2000 x 700: 5 + 5' },
  { n: 7, w: 1768, h: 560, plain: [4, 2], fill: [4, 2], note: '1920 x 760: 4 + 3 (one short - no layout of 7 fills its last row but 7 x 1)' },
  { n: 7, w: 1768, h: 884, plain: [4, 2], fill: [4, 2], note: '1920 x 1080: 4 + 3, not 3 + 3 + 1' },
  { n: 7, w: 1848, h: 504, plain: [4, 2], fill: [4, 2], note: '2000 x 700: 4 + 3' },
  { n: 48, w: 1768, h: 560, plain: [8, 6], fill: [8, 6], note: '1920 x 760' },
  { n: 48, w: 1768, h: 884, plain: [8, 6], fill: [8, 6], note: '1920 x 1080: 8 x 6, not 7 x 7 with one cell empty' },
  { n: 48, w: 1848, h: 504, plain: [12, 4], fill: [12, 4], note: '2000 x 700: 12 x 4' },
  { n: 63, w: 1768, h: 560, plain: [9, 7], fill: [9, 7], note: '1920 x 760: the owner\'s 63 cameras on one page of 64' },
  { n: 63, w: 1768, h: 884, plain: [9, 7], fill: [9, 7], note: '1920 x 1080' },
  { n: 63, w: 1848, h: 504, plain: [9, 7], fill: [9, 7], note: '2000 x 700' },
  { n: 64, w: 1768, h: 560, plain: [13, 5], fill: [8, 8], note: '1920 x 760: 16:9 13 x 5 (12 in the last row, one short); filled 8 x 8' },
  { n: 64, w: 1768, h: 884, plain: [8, 8], fill: [8, 8], note: '1920 x 1080' },
  { n: 64, w: 1848, h: 504, plain: [16, 4], fill: [16, 4], note: '2000 x 700' },
  // more rooms
  { n: 48, w: 2000, h: 700, plain: [8, 6], fill: [8, 6], note: 'the owner\'s screenshot room: 8 x 6 either way; filled, the tiles are 243 px wide, not 195' },
  { n: 63, w: 1900, h: 900, plain: [9, 7], fill: [9, 7], note: 'a page of 64 holding 63' },
  { n: 64, w: 1900, h: 900, plain: [8, 8], fill: [8, 8], note: 'a page of 64' },
  { n: 16, w: 1900, h: 900, plain: [4, 4], fill: [4, 4], note: '4 x 4' },
  { n: 9, w: 1900, h: 900, plain: [3, 3], fill: [3, 3], note: '3 x 3' },
  { n: 1, w: 1900, h: 900, plain: [1, 1], fill: [1, 1], note: 'one camera: 16:9 1600 x 900; filled 1900 x 900 (2.1:1, inside 21:9)' },
  { n: 15, w: 1768, h: 880, plain: [5, 3], fill: [5, 3], note: '5 x 3, not 4 + 4 + 4 + 3' },
  { n: 10, w: 2400, h: 900, plain: [5, 2], fill: [5, 2], note: 'a wide room: 5 + 5' },
];

test.describe('CAMWALL-FILL-2620: the automatic column count - no half-empty last row, then the largest tile', () => {
  test('the owner\'s rooms are the ones the table pins', () => {
    expect(TABLE.filter((r) => Object.values(ROOMS).some(([w, h]) => r.w === w && r.h === h)).map((r) => r.n).sort((a, b) => a - b)).toEqual(
      [7, 7, 7, 10, 10, 10, 16, 16, 16, 48, 48, 48, 63, 63, 63, 64, 64, 64],
    );
  });

  for (const r of TABLE) {
    for (const fill of [false, true]) {
      const [cols, rows] = fill ? r.fill : r.plain;
      test(`${r.n} cameras in ${r.w} x ${r.h}, ${fill ? 'filled' : '16:9'}: ${cols} x ${rows} - ${r.note}`, () => {
        const pick = chooseAutoCols(ones(r.n), r.w, r.h, GAP, fill)!;
        expect(pick.cols).toBe(cols);
        expect(rowsOf(r.n, pick.cols)).toBe(rows);
        // the owner's rule: the last row is full or at most one cell short
        expect(emptyCells(ones(r.n), pick.cols)).toBeLessThanOrEqual(1);
        // never wider than the room, never taller
        expect(usedW(pick.cols, pick.tile)).toBeLessThanOrEqual(r.w + 0.01);
        expect(rows * pick.tileH + (rows - 1) * GAP).toBeLessThanOrEqual(r.h + 0.01);
        if (!fill) expect(Math.abs(pick.tileH - Math.floor((pick.tile * 9) / 16))).toBeLessThanOrEqual(1);
      });
    }
  }

  test('48 tiles at 2000 x 700, filled: the columns take the whole width (no empty sides), the tiles 243 x 110', () => {
    const pick = chooseAutoCols(ones(48), 2000, 700, GAP, true)!;
    expect(r2(pick.tile)).toBeCloseTo(243, 0);
    expect(Math.round(pick.tileH)).toBe(110);
    expect(2000 - usedW(pick.cols, pick.tile)).toBeLessThan(1);
    // the same room with 16:9 tiles: 195 px wide, 2000 - 1616 = 384 px empty, 192 on each side (the owner's screenshot)
    const plain = chooseAutoCols(ones(48), 2000, 700, GAP, false)!;
    expect(plain.tile).toBe(195);
    expect(2000 - usedW(plain.cols, plain.tile)).toBe(384);
  });

  test('the rule itself: 16:9 - the fewest empty cells within AUTO_NEAR_BEST_AREA of the largest tile; filled - a full last row, else one short, within FILL_EVEN_MIN_AREA', () => {
    const tier = (e: number) => (e === 0 ? 0 : e === 1 ? 1 : 2);
    for (const fill of [false, true]) {
      for (const [w, h] of [[1288, 700], [1768, 880], [1848, 800], [1848, 900], [2408, 1240], [1768, 560], [1848, 504], [3800, 900], [980, 560]]) {
        for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 20, 25, 32, 40, 48, 56, 63, 64]) {
          const spans = ones(n);
          const pick = chooseAutoCols(spans, w, h, GAP, fill);
          if (!pick) continue;
          const all = Array.from({ length: n }, (_, i) => i + 1).map((c) => ({ c, b: tileBox(spans, c, w, h, GAP, fill), e: emptyCells(spans, c) })).filter((x) => x.b.w > 80);
          const best = Math.max(...all.map((x) => x.b.w * x.b.h));
          const mine = tileBox(spans, pick.cols, w, h, GAP, fill);
          const mineE = emptyCells(spans, pick.cols);
          const where = `${n} in ${w} x ${h} ${fill ? 'filled' : '16:9'}`;
          const share = fill ? FILL_EVEN_MIN_AREA : AUTO_NEAR_BEST_AREA;
          expect(mine.w * mine.h, where).toBeGreaterThanOrEqual(best * share - 0.001);
          for (const x of all) {
            if (x.b.w * x.b.h < best * share) continue;
            if (fill) expect(tier(x.e), `${where}: ${x.c} columns`).toBeGreaterThanOrEqual(tier(mineE));
            else expect(x.e, `${where}: ${x.c} columns`).toBeGreaterThanOrEqual(mineE);
          }
          if (fill) {
            const aspect = mine.w / mine.h;
            expect(aspect, where).toBeGreaterThanOrEqual(FILL_MIN_ASPECT - 1e-9);
            expect(aspect, where).toBeLessThanOrEqual(FILL_MAX_ASPECT + 1e-9);
          }
        }
      }
    }
  });

  test('filled: a cell inside 4:3 .. 21:9 is the tile; a wider cell keeps a 21:9 tile (the only case that leaves a side gap), a narrower one 4:3', () => {
    // 8 x 6 in 2000 x 700: the cell 243 x 110 (2.2:1) - the tile
    const inside = tileBox(ones(48), 8, 2000, 700, GAP, true);
    expect(inside.w).toBeCloseTo((2000 - 7 * GAP) / 8, 6);
    expect(inside.h).toBeCloseTo((700 - 5 * GAP) / 6, 6);
    // 1 x 1 in 3000 x 900 (3.3:1): 2100 x 900
    const wide = tileBox(ones(1), 1, 3000, 900, GAP, true);
    expect(wide.h).toBe(900);
    expect(wide.w).toBeCloseTo(900 * FILL_MAX_ASPECT, 6);
    // 1 x 1 in 900 x 900 (1:1): 900 x 675
    const tall = tileBox(ones(1), 1, 900, 900, GAP, true);
    expect(tall.w).toBe(900);
    expect(tall.h).toBeCloseTo(675, 6);
    // no height known (a phone, not measured): 16:9 from the width alone in both modes
    expect(tileBox(ones(4), 2, 380, 0, GAP, true)).toEqual(tileBox(ones(4), 2, 380, 0, GAP, false));
  });

  test('the drawn tile is rounded down: whole pixels for 16:9, hundredths when filled (9 columns lost 9 px a row before)', () => {
    expect(tilePx(204.999)).toBe(204);
    expect(tilePx(204.999, true)).toBe(204.99);
    const pick = chooseAutoCols(ones(63), 1900, 900, GAP, true)!;
    expect(1900 - usedW(pick.cols, pick.tile)).toBeLessThan(0.1);
  });

  test('not measured, no height or nothing fitting: null (the wall keeps its static ladder), in both modes', () => {
    for (const fill of [false, true]) {
      expect(chooseAutoCols(ones(16), 0, 900, GAP, fill)).toBeNull();
      expect(chooseAutoCols(ones(16), 1900, 100, GAP, fill)).toBeNull();
      expect(chooseAutoCols([], 1900, 900, GAP, fill)).toBeNull();
      expect(chooseAutoCols(ones(48), 300, 200, GAP, fill)).toBeNull();
    }
  });
});

test.describe('CAMWALL-FILL-2620: pages of 56 and 64 within the live budget', () => {
  test('the ladder gains 56; a stored 56 or 64 reads back as itself', () => {
    expect(COUNT_STEPS).toContain(56);
    expect(BUDGET_STEPS).toEqual([56, 64]);
    expect(parseStoredCount('56')).toBe(56);
    expect(parseStoredCount('64')).toBe(64);
  });

  test('the largest per-page choice follows the live budget, never past 64', () => {
    expect(budgetPageMax(48, 64)).toBe(64); // the owner's footer: "מכסת זרמים 64"
    expect(budgetPageMax(48, 60)).toBe(56);
    expect(budgetPageMax(48, 55)).toBe(48);
    expect(budgetPageMax(48, 16)).toBe(48); // the remote channel's 16
    expect(budgetPageMax(48, 128)).toBe(64);
    expect(budgetPageMax(80, 64)).toBe(80); // a raised page maximum stays
  });

  test('wallPageMax: the budget is the channel cap and the page budget, bounded by the stills-only rule (default 64 now)', () => {
    // CAMWALL-REDESIGN-2630: the defaults are a maximum of 100 and no stills-only threshold (pass 48 / 64 to keep the 2.62 reading)
    expect(wallPageMax(undefined, 64, undefined, undefined)).toEqual({ max: 100, extraMax: 100 });
    expect(wallPageMax(48, 64, undefined, 64)).toEqual({ max: 48, extraMax: 64 });
    expect(wallPageMax(48, 16, undefined, 64)).toEqual({ max: 48, extraMax: 48 });
    expect(wallPageMax(48, 64, 56, 64)).toEqual({ max: 48, extraMax: 56 });
    // an administrator's stored "stills above 48" keeps every bigger page out of the choices (rather than offering a page of stills)
    expect(wallPageMax(48, 64, undefined, 48)).toEqual({ max: 48, extraMax: 48 });
    expect(wallPageMax(48, 64, undefined, 0)).toEqual({ max: 48, extraMax: 64 }); // 0 = never stills
    expect(wallPageMax(32, 64, undefined, undefined)).toEqual({ max: 32, extraMax: 64 });
  });

  test('a page of 56 / 64 plays up to the budget; tiles beyond it stay stills; the stored 48 threshold still turns it to stills', () => {
    expect(pageLiveBudget(64, undefined)).toBe(64);
    expect(pageLiveCap(64, undefined, 64, 64)).toBe(64); // the 2.62 threshold of 64: a page of 64 plays
    expect(pageLiveCap(60, undefined, 64, 64)).toBe(60); // 4 stills
    expect(pageLiveCap(64, undefined, 80, 64)).toBe(0); // above 64: stills only, as before above 48
    expect(pageLiveCap(16, undefined, 100, undefined)).toBe(16); // CAMWALL-REDESIGN-2630: by default never stills only - 16 live of 100
    expect(pageLiveCap(64, undefined, 56, 48)).toBe(0); // a stored 48 is honoured
  });

  test('per-page choices: 63 cameras offer 56 and 64 (no "all": it keeps paging by 48); 120 cameras 56 and 64; the budget of 16 none', () => {
    expect(pageChoices(63, 48, 64)).toEqual({ steps: [1, 2, 4, 6, 8, 9, 12, 16, 20, 25, 32, 40, 48, 56, 64], all: false });
    expect(pageChoices(120, 48, 64).steps.slice(-3)).toEqual([48, 56, 64]);
    expect(pageChoices(50, 48, 64).steps.slice(-2)).toEqual([48, 56]); // 56 already holds all 50
    expect(pageChoices(120, 48, 48)).toEqual(pageChoices(120, 48));
    expect(pageChoices(40, 48, 64)).toEqual(pageChoices(40, 48)); // every camera fits the maximum: unchanged, "all" offered
  });

  test('the size of a page: 64 shows 63; "all" still pages by the maximum (a stored "all" is never read as a bigger page)', () => {
    expect(pageSize(64, 63, 48, 64)).toBe(63);
    expect(pageSize(56, 63, 48, 64)).toBe(56);
    expect(pageSize(COUNT_ALL, 63, 48, 64)).toBe(48);
    expect(pageSize(COUNT_ALL, 40, 48, 64)).toBe(40);
    // the budget went down (another channel): a stored 64 shows the largest page offered, nothing is written
    expect(pageSize(64, 120, 48, 56)).toBe(56);
    expect(pageSize(64, 120, 48)).toBe(48);
  });

  test('the dropdown marks the step in force', () => {
    expect(pageChoiceId(64, 63, 48, 64)).toBe('64');
    expect(pageChoiceId(56, 63, 48, 64)).toBe('56');
    expect(pageChoiceId(COUNT_ALL, 63, 48, 64)).toBe('48');
    expect(pageChoiceId(64, 50, 48, 64)).toBe('56'); // 64 is not offered for 50 cameras: 56 holds them all
    expect(pageChoiceId(64, 120, 48, 56)).toBe('56');
    expect(pageChoiceId(16, 120, 48, 64)).toBe('16');
    expect(pageChoiceId(COUNT_ALL, 24, 48, 64)).toBe(COUNT_ALL_ID);
  });
});

test.describe('CAMWALL-FILL-2620: the setting and the header', () => {
  test('ui.wall_fill_screen: on unless stored "false"', () => {
    expect(wallFillScreen(undefined)).toBe(true);
    expect(wallFillScreen('true')).toBe(true);
    expect(wallFillScreen('junk')).toBe(true);
    expect(wallFillScreen('false')).toBe(false);
    expect(wallFillScreen(false)).toBe(false);
  });

  test('the stack mode gives the actions the FULL width (the start reserve of placement 4 is no longer taken from it)', () => {
    // the wall's controls at ~1150 px: beside a 536 px title in a 1768 px header less a 440 px start reserve they do not fit; under the
    // title they get all 1768 px - one line
    const bar = [151, 150, 184, 150, 193, 180, 44, 44];
    expect(actionsPlacement(bar, 8, 1768 - 440 - 536 - 12, 1768)).toBe('stack');
  });
});

const r2 = (v: number) => Math.round(v * 100) / 100;
