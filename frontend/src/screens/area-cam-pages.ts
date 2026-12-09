/**
 * AREA-CAMS-PAGING-2600 (owner 09.12: up to 128 camera cards in one area). Pure logic, no DOM and no Lit, unit-tested in node
 * (tests/unit-area-cams-paging-2600.spec.ts). The paging itself is the camera wall's (screens/wall-paging.ts, CAMWALL-SCALE-2590:
 * pageSlice / clampPage / stepPage / keyPageStep / swipeStep); this module adds what the area screen needs on top of it:
 *
 *   - CAM_FREE: up to this many camera cards (the old server maximum, 12) an area works exactly as before - every card is mounted
 *     and the cards share the live budget by being in view. Above it the area mounts only one page of camera cards;
 *   - the "slots" paging (a phone, a window below the band size, or long lists set to scroll): the first N camera cards of the
 *     layout are the page's SLOTS, and a page shows cameras N*p ... N*p+N-1 in those slots; the cards after the first N hold no
 *     place (their rows are packed away), so the page never grows. N is the most slots whose rows fit the visible height;
 *   - the editor's batch placement of many cameras at once (four to a row under everything), instead of one free-slot search
 *     per card (findSlot scans every row and column against every card: 128 of them took seconds);
 *   - MAX_AREA_CAMERAS, the server's MAX_CAMERA_CARDS.
 */
import { pageSlice } from './wall-paging';

/** The server's cap (routers/device_layouts.py MAX_CAMERA_CARDS, raised to 128 by AREA-CAMS-128-2590). */
export const MAX_AREA_CAMERAS = 128;
/** Up to this many camera cards an area mounts every card, as before (12 = the old server maximum). */
export const CAM_FREE = 12;
/** The most camera cards one "slots" page shows, whatever fits (24 mounted cards = 24 resolves, 24 stills at most). */
export const CAM_PAGE_MAX = 24;
/** One layout row, in px (devices-layout.ts ROW_PX). */
const ROW_PX = 8;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How the area draws its camera cards: `all` - every card mounted (CAM_FREE or fewer, as before); `preview` - the layout
 * editor with more: a light preview per card (title and icon, no stream, no request), only the place matters there; `bands` -
 * the desktop's page bands (devices-area.ts measureBands) - only the cards of the band shown are mounted; `slots` - see above. */
export type CamMode = 'all' | 'preview' | 'bands' | 'slots';

export function camMode(count: number, editing: boolean, bandsPaged: boolean): CamMode {
  if (count <= CAM_FREE) return 'all';
  if (editing) return 'preview';
  return bandsPaged ? 'bands' : 'slots';
}

/** The rows (of 8 px) the first `n` boxes span, from the top of the highest to the bottom of the lowest. */
export function spanRows(boxes: readonly Box[], n: number): number {
  const first = boxes.slice(0, Math.max(0, n));
  if (!first.length) return 0;
  return Math.max(...first.map((b) => b.y + b.h)) - Math.min(...first.map((b) => b.y));
}

/** How many camera cards a "slots" page shows: the most of the first boxes (in reading order) whose rows fit `availPx` - at
 * least one, at most CAM_PAGE_MAX and at most the number of cards. A row is filled or left whole: a card beside the last one
 * that fits is taken when it fits too. */
export function slotsPerPage(boxes: readonly Box[], availPx: number, max = CAM_PAGE_MAX): number {
  const limit = Math.min(boxes.length, Math.max(1, max));
  let n = 1;
  for (let k = 2; k <= limit; k++) {
    if (spanRows(boxes, k) * ROW_PX > availPx) break;
    n = k;
  }
  return Math.max(1, Math.min(n, boxes.length || 1));
}

/** One "slots" page: which camera each slot shows (`slot` = the key whose place it takes), the cards that hold no place on any
 * page (`away`: every key after the first `perPage`), and the wall's page numbers (page 0-based, `from` / `to` 1-based). */
export function slotPage(keys: readonly string[], perPage: number, page: number): { shown: { slot: string; key: string }[]; away: string[]; page: number; pages: number; from: number; to: number } {
  const per = Math.max(1, Math.min(perPage, keys.length || 1));
  const p = pageSlice(keys, per, page);
  return { shown: p.items.map((key, i) => ({ slot: keys[i], key })), away: keys.slice(per), page: p.page, pages: p.pages, from: p.from, to: p.to };
}

/** The 1-based range of cameras a band shows (its camera cards in the screen's reading order), for "מצלמות a–b מתוך N". */
export function bandRange(order: readonly string[], onPage: ReadonlySet<string>): { from: number; to: number } {
  const at = order.map((k, i) => (onPage.has(k) ? i : -1)).filter((i) => i >= 0);
  return at.length ? { from: Math.min(...at) + 1, to: Math.max(...at) + 1 } : { from: 0, to: 0 };
}

/** The size of each card of a batch: one camera keeps the card's default size; two or more are four to a row (a 12-column
 * grid: w 3), h 24 rows (192 px: a 16:9 picture at about 340 px wide). */
export const BATCH_SIZE = { w: 3, h: 24 } as const;

/** Where `count` new cards of `size` go: a block under every card there is (deleted ones leave no slot), `gap` rows below it,
 * filled from the start edge, `floor(cols / w)` to a row. Linear in the cards - no free-slot search. */
export function placeBatch(items: Record<string, Box & { removed?: boolean }>, cols: number, count: number, size: { w: number; h: number } = BATCH_SIZE, gap = 2): Box[] {
  const live = Object.values(items).filter((b) => !b.removed);
  const w = Math.max(1, Math.min(size.w, cols));
  const per = Math.max(1, Math.floor(cols / w));
  const top = live.length ? Math.max(...live.map((b) => b.y + b.h)) + gap : 0;
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({ x: (i % per) * w, y: top + Math.floor(i / per) * (size.h + gap), w, h: size.h }));
}

/** New `camera:c<n>` keys, unique among `existing` (the card definition's rule, for many at once without rescanning). */
export function cameraKeys(existing: Iterable<string>, count: number): string[] {
  const used = new Set(existing);
  const out: string[] = [];
  let n = [...used].filter((k) => k.startsWith('camera:')).length + 1;
  while (out.length < count) {
    const k = `camera:c${n++}`;
    if (!used.has(k)) {
      used.add(k);
      out.push(k);
    }
  }
  return out;
}

