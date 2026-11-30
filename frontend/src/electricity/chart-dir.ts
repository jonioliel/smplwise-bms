/**
 * FE5-07 (FE5-2580, owner decision a): the consumption charts of water and electricity read in the direction of the page - the oldest period
 * at the START side. In the Hebrew interface that is the right edge (as before); in the English interface it is the left edge, so "is it
 * rising?" reads left to right. Only these time-series bar charts follow the page; map, plan and video geometry is never mirrored.
 */

/** True while the page reads left to right (`<html dir="ltr">`, the English interface). */
export function chartLtr(): boolean {
  return typeof document !== 'undefined' && document.documentElement?.dir === 'ltr';
}

/** The left edge of band `i` (0 = the oldest) of a chart `W` wide with `pad` at both ends and bands `bw` wide. */
export function chartBandX(i: number, bw: number, W: number, pad: number, ltr: boolean = chartLtr()): number {
  return ltr ? pad + i * bw : W - pad - (i + 1) * bw;
}
