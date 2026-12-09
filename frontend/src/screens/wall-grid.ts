/**
 * Pure grid-layout maths for the all-cameras wall (T091's grid_col_span, T018's bestFit()/fitTile() sizing)
 * - no DOM and no Lit, so it runs in node (tests/unit-wall-grid.spec.ts). Kept out of live-wall.ts itself only
 * so it can be imported without pulling in Lit/custom-element registration.
 */

/** Where CSS Grid's default (`grid-auto-flow: row`, sparse) auto-placement puts each tile of the wall: its row
 * and its starting column (column 0 = the inline-start edge - the RIGHT edge in this RTL UI), one entry per input
 * span, in the same order.
 *
 * Owner decision 2026-09-27: the wall shows the cameras in EXACTLY their saved order, even when that leaves a
 * gap at the end of a row. That is plain row auto-placement: every tile of this wall spans columns only (never a
 * row), so the placement cursor only ever moves forward - a tile goes right after the previous one if its span
 * still fits in the current row, otherwise it starts the next row, and a gap left at a row end is never filled
 * by a later tile. (The wall used `grid-auto-flow: dense` before; dense placement restarts every search from the
 * first row and pulls a later, narrower tile into such a gap, which put cameras on screen out of their saved
 * order - e.g. the owner's 11 cameras with span 2 on the 4th and 6th at 4 columns showed the 5th ahead of the
 * 4th.) A span wider than the column count is clamped to it, as the wall itself clamps grid_col_span.
 *
 * Reading this placement row by row, then column by column, is therefore always the input order. */
export function simulateStrictPlacement(spans: number[], cols: number): { row: number; col: number }[] {
  const placement: { row: number; col: number }[] = [];
  let row = 0;
  let used = 0; // columns already taken in the current row
  for (const raw of spans) {
    const s = Math.min(Math.max(1, raw), cols);
    if (used + s > cols) {
      row += 1;
      used = 0;
    }
    placement.push({ row, col: used });
    used += s;
  }
  return placement;
}

/** The EXACT number of rows the wall renders for these column spans at `cols` columns (strict saved-order
 * placement - see simulateStrictPlacement()). The tile-height budget in live-wall.ts's fitTile() must use the row
 * count the browser really renders: an ideal-packing estimate (`Math.ceil(sum(spans)/cols)`) ignores the gaps at
 * row ends and undercounts - e.g. spans [3,3,3,3] at 4 columns render 4 rows, not 3 - which sizes the tiles too
 * big and overflows the screen (T018 re-review). */
export function simulateStrictRows(spans: number[], cols: number): number {
  const placement = simulateStrictPlacement(spans, cols);
  return placement.length ? placement[placement.length - 1].row + 1 : 0;
}

/** The widest a span-1 column can be at `cols` columns so the wall fits inside w x h (16:9 rows, `gap` between tiles). An `h` of 120 px
 * or less (a phone's manual column choice, a box not measured yet) means no height limit: width alone decides. The same maths the wall
 * used inline (live-wall.ts fitTile, T018), moved here so the automatic column choice can be unit-tested. */
export function fitTileWidth(spans: number[], cols: number, w: number, h: number, gap: number): number {
  const byWidth = (w - gap * (cols - 1)) / cols;
  if (h <= 120) return byWidth;
  const rows = simulateStrictRows(spans.map((s) => Math.min(s, cols)), cols);
  const byHeight = ((h - gap * Math.max(0, rows - 1)) / rows) * (16 / 9);
  return Math.min(byWidth, byHeight);
}

/** The empty cells the wall leaves at `cols` columns: the grid's rows x cols minus the columns the tiles take (a short last row, and the
 * gap a spanned tile leaves at a row end in the saved order). */
export function emptyCells(spans: number[], cols: number): number {
  const clamped = spans.map((s) => Math.min(Math.max(1, s), cols));
  return simulateStrictRows(clamped, cols) * cols - clamped.reduce((a, s) => a + s, 0);
}

/** The smallest tile (px wide) the automatic fit accepts (unchanged from T018). */
const AUTO_MIN_TILE = 80;
/** CAMWALL-ONE-ROW-2600: a column count is a candidate of the automatic choice when its tiles are at least this share of the biggest
 * possible tile (width; 0.75 = 56% of the area) - "an even split, while still making good use of the screen". Not 0.8: on a width-bound
 * wall 5 columns are almost exactly 0.8 of 4 (10 cameras: 5 x 2 rather than 4 + 4 + 2 is the owner's example), so 0.8 flipped on a pixel. */
export const AUTO_COLS_MIN_SHARE = 0.75;

/** CAMWALL-ONE-ROW-2600 (owner 09.12: 16 cameras came out 6 + 6 + 4, the last row half empty): the automatic column count ("עמודות אוטו").
 * Among the column counts whose tiles fit w x h at no less than AUTO_COLS_MIN_SHARE of the biggest tile (and AUTO_MIN_TILE), the one with
 * 1. the fewest empty cells (an even split: 16 -> 4 x 4, 10 -> 5 x 2, 9 -> 3 x 3), then 2. the biggest tile, then 3. the fewer columns -
 * which is what the wall picked before (the first count reaching the biggest tile). null = not measured / nothing fits (the caller keeps
 * its static ladder). A manual column choice never comes here. */
export function chooseAutoCols(spans: number[], w: number, h: number, gap: number): { cols: number; tile: number } | null {
  const total = spans.reduce((a, s) => a + s, 0);
  if (!w || h < 120 || total < 1) return null;
  const all: { cols: number; tile: number; empty: number }[] = [];
  for (let cols = 1; cols <= total; cols++) all.push({ cols, tile: Math.floor(fitTileWidth(spans, cols, w, h, gap)), empty: emptyCells(spans, cols) });
  const best = Math.max(...all.map((c) => c.tile));
  if (best <= AUTO_MIN_TILE) return null;
  const floor = Math.max(AUTO_MIN_TILE + 1, best * AUTO_COLS_MIN_SHARE);
  const pick = all.filter((c) => c.tile >= floor).sort((a, b) => a.empty - b.empty || b.tile - a.tile || a.cols - b.cols)[0];
  return { cols: pick.cols, tile: pick.tile };
}

/** What the wall picked before CAMWALL-ONE-ROW-2600: the first column count reaching the biggest tile (kept for the before / after table
 * of the unit spec). */
export function largestTileCols(spans: number[], w: number, h: number, gap: number): { cols: number; tile: number } | null {
  const total = spans.reduce((a, s) => a + s, 0);
  if (!w || h < 120 || total < 1) return null;
  let best = { cols: 1, tile: 0 };
  for (let cols = 1; cols <= total; cols++) {
    const tile = fitTileWidth(spans, cols, w, h, gap);
    if (tile > best.tile) best = { cols, tile };
  }
  return best.tile > AUTO_MIN_TILE ? { cols: best.cols, tile: Math.floor(best.tile) } : null;
}
