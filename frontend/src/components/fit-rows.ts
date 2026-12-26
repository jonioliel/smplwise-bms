/** A list that turns pages in place of scrolling: how many whole rows its box holds. The first row that is drawn is the measure. Rows differ in
 * height, and the number of rows on a page decides which row is the first: a count that followed every measure could go up and down for ever.
 * So the lowest count holds (`cap`) - of a measure, or of a page that was cut all the same - until the box is higher than it was then. */
export interface FitCap { rows: number; height: number }
export interface FitBox { height: number; gap: number; first: number; drawn: number; whole: number }

export function fitRows(box: FitBox, cap?: FitCap): { per: number; cap: FitCap } {
  const promised = Math.max(1, Math.floor((box.height + box.gap) / (box.first + box.gap)));
  const held = cap && box.height <= cap.height ? cap : undefined;
  let rows = Math.min(promised, held?.rows ?? promised);
  if (box.whole < box.drawn && box.drawn <= promised) rows = Math.min(rows, Math.max(1, box.whole));
  return { per: rows, cap: held?.rows === rows ? held : { rows, height: box.height } };
}
