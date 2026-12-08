/**
 * CAMWALL-SCALE-2590 (owner 08.12, a site with 60+ cameras that grows to 120+): the camera wall and the kiosk show any number of
 * cameras one PAGE at a time - control screens never scroll (owner rule), so many cameras mean pages. Pure logic, no DOM and no
 * Lit, unit-tested in node (tests/unit-camwall-scale-2590.spec.ts):
 *   - paging: the page count, the slice a page shows, a step forward / back (wrapping), the keyboard and the swipe that step it;
 *   - the transport a wall tile plays: an explicit "WebRTC only" choice still falls back to MSE on the wall when the installation
 *     allows it (`media.wall_mse_fallback`, on by default) - a wall of spinners is never the answer where WebRTC cannot connect;
 *   - how the picture fills a tile (`media.wall_fit`: cover = the whole tile, cropped at the edges - the default; contain = the
 *     whole frame with bands); a tile that spans several columns keeps `fill` (owner decision 2026-09-27).
 */
import type { Transport } from '../api/media';

/** How many pages `total` items make at `size` per page (always at least one page; size <= 0 = everything on one page). */
export function pageCount(total: number, size: number): number {
  if (!(size > 0) || !(total > 0)) return 1;
  return Math.max(1, Math.ceil(total / size));
}

/** A page index brought into 0..pages-1 (wrapping, so a page past the end is the first one again). */
export function clampPage(page: number, pages: number): number {
  const n = Math.max(1, Math.floor(pages) || 1);
  const p = Math.floor(Number.isFinite(page) ? page : 0);
  return ((p % n) + n) % n;
}

/** The items of one page, with the page actually shown (clamped) and the 1-based range it covers. */
export function pageSlice<T>(items: readonly T[], size: number, page: number): { items: T[]; page: number; pages: number; from: number; to: number } {
  const pages = pageCount(items.length, size);
  const p = clampPage(page, pages);
  if (!(size > 0)) return { items: items.slice(), page: 0, pages: 1, from: items.length ? 1 : 0, to: items.length };
  const start = p * size;
  const slice = items.slice(start, start + size);
  return { items: slice, page: p, pages, from: slice.length ? start + 1 : 0, to: start + slice.length };
}

/** One step forward (+1) or back (-1), wrapping at both ends. */
export function stepPage(page: number, pages: number, dir: number): number {
  return clampPage(page + (dir > 0 ? 1 : dir < 0 ? -1 : 0), pages);
}

/** A key's page step. In a right-to-left page the arrow pointing LEFT goes forward (the reading direction); Page Down / Page Up
 * and Home / End work in both. 0 = not a paging key. `'first'` / `'last'` for Home / End. */
export function keyPageStep(key: string, rtl: boolean): 1 | -1 | 0 | 'first' | 'last' {
  if (key === 'PageDown') return 1;
  if (key === 'PageUp') return -1;
  if (key === 'Home') return 'first';
  if (key === 'End') return 'last';
  if (key === 'ArrowLeft') return rtl ? 1 : -1;
  if (key === 'ArrowRight') return rtl ? -1 : 1;
  return 0;
}

/** The smallest horizontal travel (px) that counts as a swipe. */
export const SWIPE_MIN_PX = 60;

/** A finished touch / pen drag as a page step: mostly horizontal and at least SWIPE_MIN_PX. In a right-to-left page a finger moving
 * to the RIGHT brings the next page (the mirror of a left-to-right carousel). */
export function swipeStep(dx: number, dy: number, rtl: boolean, min = SWIPE_MIN_PX): 1 | -1 | 0 {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  const forward = rtl ? dx > 0 : dx < 0;
  return forward ? 1 : -1;
}

/** `media.wall_mse_fallback` as stored ('true' / 'false', or a boolean); anything else = on (the default). */
export function wallMseFallback(raw: unknown): boolean {
  return !(raw === false || String(raw ?? '').trim().toLowerCase() === 'false');
}

/** The transport a wall / kiosk tile plays. `auto` and `mse` stay as they are; an explicit `webrtc` plays `auto` on the wall when the
 * installation allows the fallback - WebRTC first, MSE when WebRTC gives no media within a few seconds (sw-live-player: the connect
 * bound and the tab's memory that WebRTC is unreachable). The camera page and every other player keep the viewer's choice. */
export function wallTransport(choice: Transport, fallback: unknown): Transport {
  return choice === 'webrtc' && wallMseFallback(fallback) ? 'auto' : choice;
}

/** `media.wall_fit`: cover (default) | contain. */
export function wallFitSetting(raw: unknown): 'cover' | 'contain' {
  return raw === 'contain' ? 'contain' : 'cover';
}

/** The picture framing of one wall tile: a tile spanning several columns stretches the whole frame (owner 2026-09-27), every other
 * tile follows the installation's choice. */
export function wallTileFit(raw: unknown, span: number): 'cover' | 'contain' | 'fill' {
  return span > 1 ? 'fill' : wallFitSetting(raw);
}
