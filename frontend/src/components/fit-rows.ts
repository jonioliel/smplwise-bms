/** A list that turns pages in place of scrolling: how many whole rows its box holds. The first row that is drawn is the measure. When a page of
 * rows that differ in height was cut all the same, the list holds as many as were whole (`cap`), until its box is higher than it was then. */
export interface FitCap { rows: number; height: number }
export interface FitBox { height: number; gap: number; first: number; drawn: number; whole: number }

export function fitRows(box: FitBox, cap?: FitCap): { per: number; cap: FitCap | undefined } {
  const promised = Math.max(1, Math.floor((box.height + box.gap) / (box.first + box.gap)));
  let held = cap && box.height <= cap.height ? cap : undefined;
  if (box.whole < box.drawn && box.drawn <= promised) held = { rows: Math.max(1, box.whole), height: box.height };
  return { per: Math.min(promised, held?.rows ?? promised), cap: held };
}
