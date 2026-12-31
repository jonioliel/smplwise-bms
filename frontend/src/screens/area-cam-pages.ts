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
export { MAX_AREA_CAMERAS, BATCH_SIZE, placeBatch, cameraKeys, camerasFirst } from './area-cam-pages-entry';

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

/** One "slots" page of a phone whose cameras come first. With other cards (`withCards`), they follow the cameras as ONE page of
 * their own after the last camera page (`cards: true`: no camera slot is shown, every camera key is away) - so a camera page holds
 * cameras only and the page never scrolls; without them it is slotPage as is. `page` is clamped to the pages there are. */
export function phoneSlotPage(keys: readonly string[], perPage: number, page: number, withCards: boolean): ReturnType<typeof slotPage> & { cards: boolean } {
  const per = Math.max(1, Math.min(perPage, keys.length || 1));
  const camPages = Math.max(1, Math.ceil(keys.length / per));
  const pages = camPages + (withCards ? 1 : 0);
  const p = Math.max(0, Math.min(Math.floor(Number.isFinite(page) ? page : 0), pages - 1));
  if (withCards && p === camPages) return { shown: [], away: [...keys], page: p, pages, from: 0, to: 0, cards: true };
  return { ...slotPage(keys, per, p), pages, cards: false };
}

// ------------------------------------------------------------------------------------------------ review fixes (REVIEW-2600B)

/** REVIEW-2600B finding 2: the camera cards a viewer pages through - the ones not hidden ("מוסתר לכולם") and not removed. A hidden
 * card is neither a slot nor a paged camera, and the range text counts only these. */
export function pagedCameras(keys: readonly string[], hidden: (key: string) => boolean): string[] {
  return keys.filter((k) => !hidden(k));
}

/** REVIEW-2600B finding 3: the height (px) the first full ROW of slots needs - the floor a trim never goes under. */
export function firstRowPx(boxes: readonly Box[]): number {
  if (!boxes.length) return 0;
  const top = Math.min(...boxes.map((b) => b.y));
  const bottom = Math.max(...boxes.filter((b) => b.y === top).map((b) => b.y + b.h));
  return Math.max(0, bottom - top) * ROW_PX;
}

/** REVIEW-2600B finding 3: the slot page's next height budget after the page overflowed by `over` px. Only what the slots can give
 * up is taken: the drawn slots (`slotsPx`) less the overflow, never under one full row of slots (`rowPx`) and never above the budget
 * there was (`avail`). Returns `avail` when there is nothing to take (no overflow, or the slots are already one row). */
export function trimSlots(avail: number, over: number, slotsPx: number, rowPx: number): number {
  if (over <= 4) return avail;
  const next = Math.max(rowPx, Math.min(avail, slotsPx) - over - 8);
  return next < avail ? next : avail;
}

/** REVIEW-2600C M1: the camera slot page's height budget and the progress of its overflow trim (devices-area.ts trimCamPage), as one
 * state machine. `avail` is the height a page of slots may take; `base` the visible page area it was last measured from; `last` the
 * page's scroll height after the last shrink; `stop` set when a shrink did not lower it (what overflows is not the slots).
 * - `rebase` (every update): a new visible page area (resize, rotation) starts over from the whole of it.
 * - `step` (one trim pass, in the frame after a render): returns true when `avail` changed.
 * - `reset` (another area in the same element, resetAreaState): forgets the old area's trim entirely. Before this, the old area's stop
 *   flag, last scroll height and shrunk budget survived a move to another area with the same viewport, so the new area's camera page
 *   was never trimmed and the area screen scrolled (the owner's no-scroll rule for control screens). `base = 0` makes the next
 *   `rebase` start over. */
export class CamTrim {
  avail: number;
  base = 0;
  last = 0;
  stop = false;
  private readonly initial: () => number;

  constructor(initial: () => number) {
    this.initial = initial;
    this.avail = initial();
  }

  reset(): void {
    this.base = 0;
    this.avail = this.initial();
    this.last = 0;
    this.stop = false;
  }

  rebase(base: number): void {
    if (Math.abs(base - this.base) <= 8) return;
    this.base = base;
    this.avail = base;
    this.last = 0;
    this.stop = false;
  }

  step(scrollHeight: number, clientHeight: number, slotsPx: number, rowPx: number): boolean {
    if (this.stop) return false;
    const over = scrollHeight - clientHeight;
    if (over <= 4) return false;
    if (this.last && scrollHeight >= this.last) {
      this.stop = true; // the last shrink did not help: what overflows is not the camera slots
      return false;
    }
    const next = trimSlots(this.avail, over, slotsPx, rowPx);
    if (next >= this.avail) return false;
    this.last = scrollHeight;
    this.avail = next;
    return true;
  }
}

/** REVIEW-2600B finding 3: the page that keeps camera `anchor` (0-based index of the first camera the viewer was looking at) in view
 * with `per` cameras a page - a new page size (rotation, the phone's address bar) never swaps the cameras on screen. */
export function pageOf(anchor: number, per: number): number {
  return Math.max(0, Math.floor(Math.max(0, anchor) / Math.max(1, per)));
}

/** A node of a pointer event's composed path, as far as swipeArms reads it (an Element, or anything else of the path). */
export interface PathNode {
  tagName?: string;
  hasAttribute?: (name: string) => boolean;
}

/** What a swipe must not start on: a control that takes a drag or a value (a range slider, a select, a text field, a switch, the
 * vertical slider, an element marked `data-control`) or the zoom surface of a player. A plain button is a tap target, not a drag:
 * the picture of a camera card is covered by its "open" button (`data-camera-hit`), where the swipe must start. */
const NO_SWIPE_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'SW-TOGGLE', 'SW-VSLIDER', 'SW-ZOOM-SURFACE']);

/** REVIEW-2600B finding 1: whether a press may start a page swipe on the area's cards. The path is read from the target up to the
 * cards' box (`data-area-cards`): never when it passes a control (a 60 px drag of a brightness or shade slider used to turn the page
 * too); yes when it starts in a camera card (`data-camera-card`) or on the grid's empty space (the target is the box or the grid
 * itself, or a placed item's own frame); no on any other card (lighting, shades, climate ...). */
export function swipeArms(path: readonly PathNode[]): boolean {
  const has = (n: PathNode, a: string) => typeof n.hasAttribute === 'function' && n.hasAttribute(a);
  const els = path.filter((n) => typeof n.tagName === 'string');
  if (!els.length) return false;
  for (const n of els) {
    if (has(n, 'data-area-cards')) break;
    if (NO_SWIPE_TAGS.has(String(n.tagName).toUpperCase()) || has(n, 'data-control')) return false;
  }
  const first = els[0];
  if (has(first, 'data-area-cards') || has(first, 'data-lay-grid') || has(first, 'data-lay-key')) return true;
  for (const n of els) {
    if (has(n, 'data-area-cards')) break;
    if (has(n, 'data-camera-card')) return true;
  }
  return false;
}
