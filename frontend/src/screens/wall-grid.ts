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

/** CAMWALL-FILL-2620 (owner 10.12, "המון שטח מבוזבז בצדדים"): with "מילוי המסך באריחים" (`ui.wall_fill_screen`, on by default) a tile takes
 * its whole grid cell, so long as the cell's shape stays between 4:3 and 21:9 (the picture is cropped a little, `object-fit: cover`). A cell
 * wider than 21:9 keeps a 21:9 tile (centred), a cell narrower than 4:3 keeps a 4:3 tile (the spare height under the grid). */
export const FILL_MIN_ASPECT = 4 / 3;
export const FILL_MAX_ASPECT = 21 / 9;

/** CAMWALL-FILL-2620 (lead decision 10.12): the automatic choice takes the layout with the LARGEST tile; an even split (fewer empty cells)
 * wins only among the layouts whose tile area is within this share of the best one (about 5 %). */
export const AUTO_NEAR_BEST_AREA = 0.95;

/** One span-1 tile of the wall at `cols` columns in w x h: its width and height (px, not rounded). `fill` = "מילוי המסך באריחים" (the tile
 * takes its cell, its shape clamped to FILL_MIN_ASPECT .. FILL_MAX_ASPECT); otherwise a 16:9 tile as big as fits (fitTileWidth). An `h` of
 * 120 px or less (a phone, a box not measured yet) means no height limit: a 16:9 tile from the width alone, in both modes. */
export function tileBox(spans: number[], cols: number, w: number, h: number, gap: number, fill = false): { w: number; h: number } {
  if (!fill || h <= 120) {
    const tw = fitTileWidth(spans, cols, w, h, gap);
    return { w: tw, h: (tw * 9) / 16 };
  }
  const rows = simulateStrictRows(spans.map((s) => Math.min(Math.max(1, s), cols)), cols);
  const cw = (w - gap * (cols - 1)) / cols;
  const ch = (h - gap * Math.max(0, rows - 1)) / Math.max(1, rows);
  if (!(cw > 0 && ch > 0)) return { w: 0, h: 0 }; // the gaps alone take the room: nothing fits
  if (cw / ch > FILL_MAX_ASPECT) return { w: ch * FILL_MAX_ASPECT, h: ch };
  if (cw / ch < FILL_MIN_ASPECT) return { w: cw, h: cw / FILL_MIN_ASPECT };
  return { w: cw, h: ch };
}

/** The automatic column count ("עמודות אוטו"). CAMWALL-FILL-2620 (lead decision 10.12, the owner's 48 tiles at 2000 px left about 190 px empty
 * on each side): every column count is tried against the grid's real width AND height, and the layout with the largest tile AREA wins; the
 * even split of CAMWALL-ONE-ROW-2600 (owner 09.12: 16 cameras as 6 + 6 + 4) is kept only as the preference AMONG the layouts within
 * AUTO_NEAR_BEST_AREA of that best area: 1. the fewest empty cells, then 2. the biggest tile, then 3. the fewer columns. A tile must be
 * wider than AUTO_MIN_TILE. `fill`: the tiles take their cells ("מילוי המסך באריחים", tileBox). `tileH` is the row height the grid draws.
 * null = not measured / nothing fits (the caller keeps its static ladder). A manual column choice never comes here, nor does the kiosk
 * (explicit cols x rows). */
export function chooseAutoCols(spans: number[], w: number, h: number, gap: number, fill = false): { cols: number; tile: number; tileH: number } | null {
  const total = spans.reduce((a, s) => a + s, 0);
  if (!w || h < 120 || total < 1) return null;
  const all: { cols: number; w: number; h: number; area: number; empty: number }[] = [];
  for (let cols = 1; cols <= total; cols++) {
    const b = tileBox(spans, cols, w, h, gap, fill);
    if (b.w > AUTO_MIN_TILE) all.push({ cols, w: b.w, h: b.h, area: b.w * b.h, empty: emptyCells(spans, cols) });
  }
  if (!all.length) return null;
  const best = Math.max(...all.map((c) => c.area));
  const pick = all.filter((c) => c.area >= best * AUTO_NEAR_BEST_AREA).sort((a, b) => a.empty - b.empty || b.area - a.area || a.cols - b.cols)[0];
  return { cols: pick.cols, tile: tilePx(pick.w, fill), tileH: tilePx(pick.h, fill) };
}

/** A tile size as the grid draws it: whole pixels for the 16:9 tiles (as before); with the tiles filling their cells, hundredths - a whole
 * pixel lost per column (9 columns: 9 px) left a visible strip at the sides. Always rounded DOWN, so the columns never exceed the room. */
export const tilePx = (v: number, fill = false): number => (fill ? Math.floor(v * 100) / 100 : Math.floor(v));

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
