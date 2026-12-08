/**
 * PLAYER-HA2612-2590 (owner decisions 08.12, item 1 of the HA 2026.12 plan): the arithmetic of the camera player's DIGITAL zoom - the
 * picture is magnified in the browser only (the camera never moves, nothing is written to a device). Pure functions, no DOM: the gestures
 * of components/sw-zoom-surface.ts and the unit spec (tests/unit-player-ha2612-2590.spec.ts) share them.
 *
 * The view is `translate(tx, ty) scale(z)` with its origin at the top-left corner of a box `w` x `h` (CSS px). Video geometry is never
 * mirrored by RTL: x grows to the right in both languages.
 */

/** Owner decision 6 (08.12): at most x6. */
export const ZOOM_MAX = 6;
export const ZOOM_MIN = 1;
/** a press on + / - of the zoom group */
export const ZOOM_BUTTON_STEP = 1.5;
/** the + / - keys while the picture has the focus */
export const ZOOM_KEY_STEP = 1.35;
/** a double click / double tap on a whole picture zooms in to this level at the point pressed */
export const ZOOM_DOUBLE_TAP = 2.5;
/** an arrow key pans by this many CSS px */
export const PAN_KEY_STEP = 60;
/** a drag past the picture's edge moves this fraction of the finger's way (the edge resistance), then springs back */
export const EDGE_RESISTANCE = 0.35;
/** two presses closer than this (ms, CSS px) are a double click / double tap */
export const DOUBLE_TAP_MS = 340;
export const DOUBLE_TAP_PX = 30;
/** a press that moved less than this (CSS px) is a tap, not a drag */
export const DRAG_SLOP_PX = 5;

export interface ZoomView {
  z: number;
  tx: number;
  ty: number;
}

export const ZOOM_IDENTITY: Readonly<ZoomView> = Object.freeze({ z: 1, tx: 0, ty: 0 });

/** Above x1 by more than a rounding error. */
export const isZoomed = (v: ZoomView): boolean => v.z > ZOOM_MIN + 0.01;

/** The level kept within 1..ZOOM_MAX (anything not a finite number is x1). */
export function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return ZOOM_MIN;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

/** How far the magnified picture may move: its edges never come inside the box. */
export function panBounds(z: number, w: number, h: number): { minX: number; maxX: number; minY: number; maxY: number } {
  const zz = clampZoom(z);
  return { minX: Math.min(0, w - w * zz), maxX: 0, minY: Math.min(0, h - h * zz), maxY: 0 };
}

/** The view with its level and offsets inside their bounds. */
export function clampView(v: ZoomView, w: number, h: number): ZoomView {
  const z = clampZoom(v.z);
  const b = panBounds(z, w, h);
  return { z, tx: Math.min(b.maxX, Math.max(b.minX, v.tx)), ty: Math.min(b.maxY, Math.max(b.minY, v.ty)) };
}

/** Zoom to `nz` keeping the picture's point under (px, py) - a box coordinate - where it is (clamped). */
export function zoomAt(v: ZoomView, px: number, py: number, nz: number, w: number, h: number): ZoomView {
  const z = clampZoom(nz);
  const tx = px - ((px - v.tx) * z) / v.z;
  const ty = py - ((py - v.ty) * z) / v.z;
  return clampView({ z, tx, ty }, w, h);
}

/** Zoom around the middle of the box (the zoom group's + / -, the keys). */
export const zoomCentre = (v: ZoomView, nz: number, w: number, h: number): ZoomView => zoomAt(v, w / 2, h / 2, nz, w, h);

/** One offset past its range moves only EDGE_RESISTANCE of the way (`min` <= 0 is the lower bound, 0 the upper one). */
export function rubber(val: number, min: number, k = EDGE_RESISTANCE): number {
  if (val > 0) return val * k;
  if (val < min) return min + (val - min) * k;
  return val;
}

/** A drag from `start` by (dx, dy) CSS px: inside the bounds the picture follows the finger, past them it resists (released, the view is
 * clamped back - `clampView`). */
export function dragView(start: ZoomView, dx: number, dy: number, w: number, h: number): ZoomView {
  const b = panBounds(start.z, w, h);
  return { z: start.z, tx: rubber(start.tx + dx, b.minX), ty: rubber(start.ty + dy, b.minY) };
}

/** The mini-map's frame: the part of the whole picture on screen, in % of the mini-map (left / top / width / height). */
export function minimapRect(v: ZoomView, w: number, h: number): { left: number; top: number; width: number; height: number } {
  const c = clampView(v, w, h);
  const z = c.z;
  // 0 - x, not -x: a whole picture is at 0 %, never -0
  return { left: ((0 - c.tx) / (w * z)) * 100, top: ((0 - c.ty) / (h * z)) * 100, width: 100 / z, height: 100 / z };
}

/** A press in the mini-map at (fx, fy) - fractions 0..1 of its width / height - centres the view there (same level, clamped). */
export function minimapJump(v: ZoomView, fx: number, fy: number, w: number, h: number): ZoomView {
  const x = Math.min(1, Math.max(0, fx));
  const y = Math.min(1, Math.max(0, fy));
  return clampView({ z: v.z, tx: -(x * w * v.z - w / 2), ty: -(y * h * v.z - h / 2) }, w, h);
}

/** Ctrl + wheel: a trackpad's small steps zoom finely, a mouse wheel's notches coarsely; up zooms in. */
export function wheelZoom(z: number, deltaY: number): number {
  return clampZoom(z * Math.exp(-deltaY * (Math.abs(deltaY) < 50 ? 0.012 : 0.0022)));
}

/** The keyboard (the picture has the focus): + / = in, - out, 0 / Escape back to the whole picture, the arrows pan while zoomed.
 * Returns the new view, or null when the key is not the zoom's (left to the page). Escape on a whole picture is not taken. */
export function keyView(key: string, v: ZoomView, w: number, h: number): ZoomView | null {
  if (key === '+' || key === '=') return zoomCentre(v, v.z * ZOOM_KEY_STEP, w, h);
  if (key === '-' || key === '_') return zoomCentre(v, v.z / ZOOM_KEY_STEP, w, h);
  if (key === '0' || (key === 'Escape' && isZoomed(v))) return zoomCentre(v, ZOOM_MIN, w, h);
  if (key.startsWith('Arrow') && isZoomed(v)) {
    const s = PAN_KEY_STEP;
    const dx = key === 'ArrowLeft' ? s : key === 'ArrowRight' ? -s : 0;
    const dy = key === 'ArrowUp' ? s : key === 'ArrowDown' ? -s : 0;
    return clampView({ z: v.z, tx: v.tx + dx, ty: v.ty + dy }, w, h);
  }
  return null;
}

/** A double click / double tap: a whole picture zooms in at the point, a magnified one goes back to the whole picture. */
export function doubleTapView(v: ZoomView, px: number, py: number, w: number, h: number): ZoomView {
  return zoomAt(v, px, py, isZoomed(v) ? ZOOM_MIN : ZOOM_DOUBLE_TAP, w, h);
}

/** The level as the zoom group and the mini-map write it: one decimal, the multiplication sign (`2.6×`). */
export const zoomLabel = (z: number): string => `${clampZoom(z).toFixed(1)}×`;

/** The CSS transform of the view. */
export const zoomTransform = (v: ZoomView): string => `translate(${v.tx}px, ${v.ty}px) scale(${v.z})`;
