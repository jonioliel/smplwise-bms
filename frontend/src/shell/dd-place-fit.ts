import type { DdPlace } from './tabs-mode';

/**
 * Header dropdown placement (setting `ui.dd_place`, shell/sw-app.ts `fitDd`): the pieces the shell measures with on a wide screen.
 * 2.7.2 (owner review of the 2.7.1 placements, 2026-10-18): placement 3 is measured instead of guessed, placement 2 keeps clear of the
 * floating corner by its measured size, and a collision is judged against every control of the page's top rows, not only the title.
 */

/** The chips of the tab group's dropdown form that hang on the page's first row (the single chip, or the pair and its alarm button). */
export const DD_CHIPS = '.subnav[data-tabstyle="dropdown"] > sw-tabs, .tabpair:not(.single) > sw-tabs, .tabpair:not(.single) > sw-dropdown, .tabpair:not(.single) > a.alarmpin';

/** The gap kept between a chip and its neighbour (the title, a control, the floating corner). */
export const DD_GAP = 12;

/** FIX2231C-295: how many animation frames after a route / placement change the shell keeps measuring the header on every frame (about 1.5 s at 60 Hz), with the measured chips hidden until a clear measurement. */
export const DD_FIT_FRAMES = 90;

/** Placement 3 shows its chips once the measured place was the same for this many passes in a row (about 0.15 s at 60 Hz). */
export const DD_FIT_STABLE = 8;

/** How long a measured collision must persist before the route falls back to placement 1 (a loading screen draws a provisional header). */
export const DD_COLLIDE_MS = 900;

/** CR-WAVE1B-COMBINED-2436: how long placement 3 waits for its title before "no title on the chips' row" counts as a collision.
 * A screen draws its heading after its data loads; under load that took longer than DD_COLLIDE_MS, so a slow load lost the chosen
 * placement for the route (layout-dd-place: tickets and devices fell back to 1). The chips stay hidden while waiting (data-dd-fit). */
export const DD_TITLE_WAIT_MS = 4000;

/** HEADER-ORDER-2620: the block gap between the title block and the chips when placement 3 opens the row under the title. */
export const DD_UNDER_GAP = 8;

/** HEADER-ORDER-2620: a small control (an icon key: the camera switcher's chevron, a rename pencil) this close after the title, on the
 * title's line, belongs to the title: the chips follow it. Wider controls (the page's actions) never do - the chips do not jump past them. */
const DD_ATTACH_GAP = 20;
const DD_ATTACH_MAX_W = 48;

/** HEADER-ORDER-2620: how long the title's row must stay without room after the title before placement 3 takes the row under it (a page
 * with its actions on the title's row makes the room only after the shell published it, a frame or two later). The chips are not moved
 * meanwhile. */
export const DD_UNDER_WAIT_MS = 400;

/** HEADER-ORDER-2620: a title drawn lower than the chips' own hang (under a row of the screen's own tabs or segments) by more than this
 * brings the chips down to its line - they follow the title, not the top of the page. */
const DD_TITLE_DROP_MIN = 24;

/** HEADER-ORDER-2620 (owner 10.12): what placement 3 does on a screen - the chips on the title's row right after the title (`title`), on
 * the row under the title at its start edge (`under`: the page opens that row, sw-page only), or nothing fits (`none`: the own row). */
type AfterTitle = { row: 'title'; at: number; drop: number } | { row: 'under'; at: number; drop: number; room: number } | { row: 'none' };

export interface AfterTitleIn {
  rtl: boolean;
  /** the chips' row: its start edge (RTL: its right edge) */
  rowStart: number;
  /** the title's glyphs */
  title: DdBox;
  /** the controls of the screen's top rows (ddHeader) */
  obstacles: readonly DdBox[];
  /** the floating corner, when drawn */
  corner: DdBox | null;
  /** the chips' span (first to last, gaps included) and height */
  span: number;
  chipH: number;
  /** where the chips' top is with no drop (their own row's hang) */
  naturalTop: number;
  vw: number;
  /** the page's title block (sw-page .head, its contents): its start edge and bottom - null when the page cannot open a row under the title */
  block: { start: number; bottom: number } | null;
  /** the route already chose the row under the title (kept until the width or the route changes, so the room it opens never flips it back) */
  stickUnder: boolean;
}

const hits = (a: DdBox, b: DdBox) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;

/**
 * HEADER-ORDER-2620 (owner 10.12: the title at the start edge, the chips DIRECTLY after it): where placement 3 puts its chips. Pure.
 *  1. the title row, a DD_GAP after the title - the title here is its glyphs, a control that wraps or overlaps them (the devices area selector
 *     draws the area name as its heading), and the small icon keys attached right after it; never further along the row (the old first free
 *     gap of the row sent the chips past the page's actions, to the middle or the far end);
 *  2. else the row under the title, at the title block's start edge (the page keeps that row free: sw-page, --sw-dd-under-room);
 *  3. else nothing here: the caller falls back to the own row.
 * Offsets (`at`) are from the row's start edge; `drop` moves the chips down from their own hang; `room` is the height the page keeps free.
 */
export function afterTitle(i: AfterTitleIn): AfterTitle {
  const fromStart = (x: number) => (i.rtl ? i.rowStart - x : x - i.rowStart);
  const box = { left: i.title.left, right: i.title.right, top: i.title.top, bottom: i.title.bottom };
  for (const o of i.obstacles) {
    if (o.left < box.right && o.right > box.left && o.top < box.bottom && o.bottom > box.top) {
      box.left = Math.min(box.left, o.left);
      box.right = Math.max(box.right, o.right);
    }
  }
  // the icon keys attached after the title, one after another
  for (let more = true; more; ) {
    more = false;
    for (const o of i.obstacles) {
      const w = o.right - o.left;
      if (w > DD_ATTACH_MAX_W || o.top >= box.bottom || o.bottom <= box.top) continue;
      const gap = i.rtl ? box.left - o.right : o.left - box.right;
      if (gap >= -0.5 && gap <= DD_ATTACH_GAP) {
        box.left = Math.min(box.left, o.left);
        box.right = Math.max(box.right, o.right);
        more = true;
      }
    }
  }
  const inside = (o: DdBox) => o.left >= box.left - 0.5 && o.right <= box.right + 0.5 && o.top < box.bottom && o.bottom > box.top;
  const at = fromStart(i.rtl ? box.left : box.right) + DD_GAP;
  const a = i.rtl ? i.rowStart - at - i.span : i.rowStart + at;
  // on the title's line: centred on it when the title is drawn clearly lower than the chips' own hang
  const centred = Math.round((i.title.top + i.title.bottom - i.chipH) / 2 - i.naturalTop);
  const drop = centred > DD_TITLE_DROP_MIN ? centred : 0;
  const rect = { left: a, right: a + i.span, top: i.naturalTop + drop, bottom: i.naturalTop + drop + i.chipH };
  const blocked = [...i.obstacles.filter((o) => !inside(o)), ...(i.corner ? [i.corner] : [])];
  const free = rect.left >= -0.5 && rect.right <= i.vw + 0.5 && !blocked.some((o) => hits(rect, o));
  if (free && !i.stickUnder) return { row: 'title', at, drop };
  if (!i.block) return { row: 'none' };
  return {
    row: 'under',
    at: Math.max(0, fromStart(i.block.start)),
    drop: Math.max(0, Math.round(i.block.bottom + DD_UNDER_GAP - i.naturalTop)),
    room: Math.round(i.chipH + DD_UNDER_GAP),
  };
}

/**
 * Placements an AREA does not support on a wide screen: they draw as placement 1 there, deliberately (data-dd-fallback="declared").
 * Each entry needs its reason; tests/layout-dd-place.spec.ts holds the same table and fails when either side changes alone.
 */
export const DD_PLACE_DECLINED: Readonly<Record<string, readonly DdPlace[]>> = {
  // Settings: the start edge of a wide settings page is the settings menu column (its search field is that column's first row), and
  // the page title sits under the section's own tab row, never on the first row: placement 4 (start edge) would cover the menu's
  // search and placement 3 (after the title) has no title on that row to follow. Placement 2 (far end) is real there.
  system: ['3', '4'],
  // Infrastructure (2.9.2, owner 2026-10-20): the screens have no page title on their first row; that row is the page's own toolbar
  // (the generator picker, the charts range and CSV buttons, the meters' filters), different on every page. Placement 3 has no title to
  // follow and 2 / 4 land on that toolbar, so the measured safety net sent the route back to 1 after DD_COLLIDE_MS: the page row drew
  // under the header first and then jumped down a row. Declared up front, the own row is drawn from the first frame: the area's chip and
  // the page chip (shell/infra-pages.ts) side by side in it, nothing moves.
  infra: ['2', '3', '4'],
};

/**
 * Placements a single SCREEN (hash path, without the query) declines on top of its area's (same rule, same reason duty).
 * tests/layout-dd-place.spec.ts holds the same table.
 */
export const DD_PLACE_DECLINED_SCREENS: Readonly<Record<string, readonly DdPlace[]>> = {
  // Service-management settings (2.9.1, integ/291): the page's own tab strip is centred on the first row; with the ninth tab ("automatic
  // opening", TKRULES-291) it reaches the far end at 1440 px, so placement 2 collided with it (layout-dd-place, data-dd-fallback=
  // "collision"). Declared up front, the chip draws on its own row from the first frame.
  '/system/tickets': ['2', '3', '4'],
};

/** Whether the asked placement draws as 1 on this area / screen (the declared fallback). */
export function ddPlaceDeclined(area: string, hash: string, asked: DdPlace): boolean {
  if (asked === '1') return false;
  const path = hash.replace(/^#/, '').split('?')[0];
  return !!DD_PLACE_DECLINED[area]?.includes(asked) || !!DD_PLACE_DECLINED_SCREENS[path]?.includes(asked);
}

export interface DdBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What a chip on the page's first row must never cover: buttons, links, fields, selectors, tab rows, headings. */
const CONTROLS = 'h1,h2,h3,button,a[href],input,select,textarea,sw-dropdown,sw-tabs,[role="tab"],[role="combobox"],[role="button"],[role="search"]';

/**
 * The screen's header as the shell sees it: the first visible <h1> (as a text range: its glyphs, not its box) and every visible control
 * whose box starts above `band` (the bottom of the hanging chips), searched through the shadow roots. A subtree that starts below the band
 * is skipped, so the walk stays short on a long page. A control wider than half the viewport is a container, not a header element.
 */
export function ddHeader(screen: ParentNode, band: number): { title: DdBox | null; titleEl: HTMLElement | null; obstacles: DdBox[] } {
  let h1: HTMLElement | null = null;
  const obstacles: DdBox[] = [];
  const half = window.innerWidth / 2;
  const walk = (root: ParentNode, depth: number) => {
    for (const el of root.children) {
      const r = el.getBoundingClientRect();
      const boxed = r.width > 0 || r.height > 0; // display: contents (and a slot) has no box of its own: always look inside
      if (boxed && !isShown(el)) continue; // hidden: nothing inside it shows either
      if (boxed && r.top >= band) {
        // below the band only the first heading still matters (a title under a row of the screen's own tabs), and not far below
        if (h1) continue;
        if (el.localName === 'h1') h1 = el as HTMLElement;
        else if (r.top < band + 400) descend(el, depth);
        continue;
      }
      if (boxed) {
        if (!h1 && el.localName === 'h1') h1 = el as HTMLElement;
        // a heading counts by its glyphs (a block heading's box can be far wider than its text)
        const b = /^h[1-3]$/.test(el.localName) ? textBox(el) : r;
        if (b && el.matches(CONTROLS) && b.bottom > 0 && b.right - b.left < half) obstacles.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom });
      }
      descend(el, depth);
    }
  };
  const descend = (el: Element, depth: number) => {
    if (depth > 24) return;
    if (el.shadowRoot) walk(el.shadowRoot, depth + 1);
    walk(el, depth + 1);
  };
  walk(screen, 0);
  return { title: h1 ? textBox(h1) : null, titleEl: h1, obstacles };
}

/** HEADER-ORDER-2620: an element's text line by line (the range's fragments grouped by their line), in reading order. */
export function textLines(el: Element): DdBox[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  return lineBoxes([...range.getClientRects()]);
}

/** Fragments (DOMRect-like) grouped into lines: one box a line, fragments whose vertical centres lie within half a line of each other. */
export function lineBoxes(frags: readonly DdBox[]): DdBox[] {
  const lines: DdBox[] = [];
  for (const f of frags) {
    if (f.right - f.left <= 0 || f.bottom - f.top <= 0) continue;
    const mid = (f.top + f.bottom) / 2;
    const line = lines.find((l) => Math.abs((l.top + l.bottom) / 2 - mid) < (l.bottom - l.top) / 2);
    if (!line) lines.push({ left: f.left, right: f.right, top: f.top, bottom: f.bottom });
    else {
      line.left = Math.min(line.left, f.left);
      line.right = Math.max(line.right, f.right);
      line.top = Math.min(line.top, f.top);
      line.bottom = Math.max(line.bottom, f.bottom);
    }
  }
  return lines.sort((a, b) => a.top - b.top);
}

/** HEADER-ORDER-2620 (placement 4, the default): a title drawn on more than one line beside the chips at the start edge, which would fit on
 * one line in its own width plus the chips' reserve (`room`), has no room on that row - only the chips made it wrap. A title that wraps
 * even without them is the page's own business. */
export function squeezedTitle(lines: readonly DdBox[], room: number): boolean {
  if (lines.length < 2) return false;
  return lines.reduce((s, l) => s + (l.right - l.left), 0) <= room - 4;
}

/** An element's text as a box (a range over its contents), or null when it draws no text. */
export function textBox(el: Element): DdBox | null {
  const range = document.createRange();
  range.selectNodeContents(el);
  const t = range.getBoundingClientRect();
  return t.width > 0 ? { left: t.left, right: t.right, top: t.top, bottom: t.bottom } : null;
}

function isShown(el: Element): boolean {
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
}
