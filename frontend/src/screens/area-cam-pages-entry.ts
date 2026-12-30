/**
 * ENTRY-SLIM-2860: the part of screens/area-cam-pages.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./area-cam-pages.
 */
import type { Box } from './area-cam-pages';

/** The server's cap (routers/device_layouts.py MAX_CAMERA_CARDS, raised to 128 by AREA-CAMS-128-2590). */
export const MAX_AREA_CAMERAS = 128;

/** The lowest row an item may start on (the server's MAX_ROW, routers/device_layouts.py; devices-layout.ts MAX_ROW). */
const MAX_ROW = 9000;

/** The size of each card of a batch: one camera keeps the card's default size; two or more are four to a row (a 12-column
 * grid: w 3), h 24 rows (192 px: a 16:9 picture at about 340 px wide). */
export const BATCH_SIZE = { w: 3, h: 24 } as const;

/** Where `count` new cards of `size` go: a block under every card there is (deleted ones leave no slot), `gap` rows below it,
 * filled from the start edge, `floor(cols / w)` to a row. Linear in the cards - no free-slot search.
 * REVIEW-2600B finding 7: when the block under everything would start a card below the server's MAX_ROW (a card dragged far down),
 * the block goes to the first free band from the top instead (one pass over the cards sorted by row), so the save is not refused. */
export function placeBatch(items: Record<string, Box & { removed?: boolean }>, cols: number, count: number, size: { w: number; h: number } = BATCH_SIZE, gap = 2, maxRow = MAX_ROW): Box[] {
  const live = Object.values(items).filter((b) => !b.removed);
  const w = Math.max(1, Math.min(size.w, cols));
  const per = Math.max(1, Math.floor(cols / w));
  const n = Math.max(0, count);
  const rows = Math.ceil(n / per);
  /** The block's height in rows, and the columns it covers (from the start edge). */
  const tall = rows ? rows * (size.h + gap) - gap : 0;
  const span = Math.min(n, per) * w;
  let top = live.length ? Math.max(...live.map((b) => b.y + b.h)) + gap : 0;
  if (rows && top + (rows - 1) * (size.h + gap) > maxRow) {
    let y = 0;
    for (const b of live.filter((o) => o.x < span).sort((a, c) => a.y - c.y)) {
      if (b.y + b.h + gap <= y) continue; // above the band tried
      if (b.y >= y + tall + gap) break; // the band fits before this card (the rest start lower still)
      y = b.y + b.h + gap;
    }
    top = y;
  }
  return Array.from({ length: n }, (_, i) => ({ x: (i % per) * w, y: top + Math.floor(i / per) * (size.h + gap), w, h: size.h }));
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

// ------------------------------------------------------------------------------------------------ cameras first on the phone

/**
 * AREA-PHONE-CAMS-FIRST-2600 (owner 09.12): on a phone the area's camera cards come BEFORE its other cards (lighting, the custom
 * cards ...), so a page of camera slots is not shortened by the cards above it. Only the GENERATED phone order (devices-layout.ts
 * derivePhone) - a phone layout the user arranged by hand keeps its own order. Setting `devices.phone_cameras_first` (default on).
 *
 * The keys of one grid in their order, the camera cards (`camera:`) moved before the rest; each group keeps its own order.
 */
export function camerasFirst(keys: readonly string[]): string[] {
  const cam = (k: string) => k.startsWith('camera:');
  return [...keys.filter(cam), ...keys.filter((k) => !cam(k))];
}
