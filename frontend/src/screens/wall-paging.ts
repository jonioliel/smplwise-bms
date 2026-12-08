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
import { COUNT_STEPS } from './wall-count';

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

// ---------- CAMWALL-SCALE-2590 part 2: the page maximum, the per-page live budget, the stills-only rule, the kiosk rotation ----------

/** A stored numeric setting (a number or its string) clamped to [min, max]; anything unusable = `def`. */
export function settingInt(raw: unknown, def: number, min: number, max: number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim() || NaN);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
}

/** `ui.wall_layout_max`: the most tiles one wall page shows ("all cameras" included); more cameras = more pages. */
const WALL_LAYOUT_MAX_DEFAULT = 48;
/** Snapped down to a step of the wall's per-page ladder (4 ... 100), so the largest choice is always one the browser can keep. */
export function wallLayoutMax(raw: unknown): number {
  const n = settingInt(raw, WALL_LAYOUT_MAX_DEFAULT, 4, 100);
  return [...COUNT_STEPS].reverse().find((s) => s <= n) ?? 4;
}

/** `media.wall_live_per_page` and `media.wall_stills_above` (0 = never) as the wall and the kiosk read them. */
const PAGE_LIVE_DEFAULT = 16;
const STILLS_ABOVE_DEFAULT = 48;

/** The live tiles one page may hold: the channel's cap (media.max_live_sessions, remote.max_live_streams - effectiveLiveCap) and the
 * per-page budget, the smaller wins; 0 when the page has more tiles than `media.wall_stills_above` (refreshing stills only). */
export function pageLiveCap(channelCap: number, perPageRaw: unknown, tiles: number, stillsAboveRaw: unknown): number {
  const stillsAbove = settingInt(stillsAboveRaw, STILLS_ABOVE_DEFAULT, 0, 100);
  if (stillsAbove > 0 && tiles > stillsAbove) return 0;
  return Math.max(0, Math.min(channelCap, settingInt(perPageRaw, PAGE_LIVE_DEFAULT, 1, 64)));
}

/** A page of more tiles than this never plays the main (high) profile, whatever the choice: 48 tiles are 48 sub streams, not 48 main. */
export const MAIN_MAX_TILES = 16;
export const pageProfile = (profile: 'sub' | 'main', tiles: number): 'sub' | 'main' => (tiles > MAIN_MAX_TILES ? 'sub' : profile);

/** Seconds a kiosk page stays: the address's `rotate` when it carries one (0 included), else `ui.kiosk_rotate_s` (0 = no rotation). */
export function kioskRotateS(urlRaw: string | null, settingRaw: unknown): number {
  if (urlRaw != null && urlRaw.trim() !== '') return settingInt(urlRaw, 0, 0, 3600);
  return settingInt(settingRaw, 0, 0, 3600);
}
