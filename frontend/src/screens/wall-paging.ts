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
import { DECODE_HEALTH_POLL_MS, DECODE_STARVED_AFTER, type TurnSeen } from '../api/video-policy';
import { COUNT_STEPS, budgetPageMax } from './wall-count';

/** How many pages `total` items make at `size` per page (always at least one page; size <= 0 = everything on one page). */
export function pageCount(total: number, size: number): number {
  if (!(size > 0) || !(total > 0)) return 1;
  return Math.max(1, Math.ceil(total / size));
}

/** A page index brought into 0..pages-1. Review 08.12: clamped, not wrapped - a list that shrank under the page shown (cameras went
 * away, a filter) shows its last page, not some page from the start. */
export function clampPage(page: number, pages: number): number {
  const n = Math.max(1, Math.floor(pages) || 1);
  const p = Math.floor(Number.isFinite(page) ? page : 0);
  return Math.min(n - 1, Math.max(0, p));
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
  const n = Math.max(1, Math.floor(pages) || 1);
  const p = clampPage(page, n) + (dir > 0 ? 1 : dir < 0 ? -1 : 0);
  return ((p % n) + n) % n;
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

/** CAMWALL-FILL-2620 (owner 10.12, "המון שטח מבוזבז בצדדים"): `ui.wall_fill_screen` - "מילוי המסך באריחים" ('true', the default: the desktop
 * wall's tiles take their whole grid cell, shaped anywhere from 4:3 to 21:9, wall-grid.ts tileBox) or "הצג את כל התמונה" ('false': 16:9
 * tiles, the look before). Anything but 'false' = on. The phone and the kiosk do not read it. */
export function wallFillScreen(raw: unknown): boolean {
  return !(raw === false || String(raw ?? '').trim().toLowerCase() === 'false');
}

// ---------- CAMWALL-SCALE-2590 part 2: the page maximum, the per-page live budget, the stills-only rule, the kiosk rotation ----------

/** A stored numeric setting (a number or its string) clamped to [min, max]; anything unusable = `def`. */
export function settingInt(raw: unknown, def: number, min: number, max: number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim() || NaN);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
}

/** `ui.wall_layout_max`: the most tiles one wall page shows ("all cameras" included); more cameras = more pages. */
const WALL_LAYOUT_MAX_DEFAULT = 100; // CAMWALL-REDESIGN-2630 (owner decision 6): up to 100 a page (was 48)
/** Snapped down to a step of the wall's per-page ladder (4 ... 100), so the largest choice is always one the browser can keep. */
export function wallLayoutMax(raw: unknown): number {
  const n = settingInt(raw, WALL_LAYOUT_MAX_DEFAULT, 4, 100);
  return [...COUNT_STEPS].reverse().find((s) => s <= n) ?? 4;
}

/** `media.wall_live_per_page` (0 = follow the channel's cap: a site that raised media.max_live_sessions keeps it - review 08.12) and
 * `media.wall_stills_above` (0 = never) as the wall and the kiosk read them. CAMWALL-FILL-2620: the stills-only default is 64 (was 48) - the
 * wall now offers pages of 56 and 64 within the live budget (owner 10.12), and a page the wall offers for live video must not be a page of
 * stills by default. A stored value (an administrator's choice) is read as it is; nothing is rewritten. */
const PAGE_LIVE_DEFAULT = 0;
const STILLS_ABOVE_DEFAULT = 0; // CAMWALL-REDESIGN-2630 (owner decision 6): never - live within the quota, stills beyond it (was 64)

/** The live budget of one page before the stills-only rule: the channel's cap (media.max_live_sessions, remote.max_live_streams -
 * effectiveLiveCap) and the per-page budget when one is set, the smaller wins. */
export function pageLiveBudget(channelCap: number, perPageRaw: unknown): number {
  const perPage = settingInt(perPageRaw, PAGE_LIVE_DEFAULT, 0, 64);
  return Math.max(0, perPage > 0 ? Math.min(channelCap, perPage) : channelCap);
}

/** The live tiles one page may hold: pageLiveBudget; 0 when the page has more tiles than `media.wall_stills_above` (stills only). */
export function pageLiveCap(channelCap: number, perPageRaw: unknown, tiles: number, stillsAboveRaw: unknown): number {
  const stillsAbove = settingInt(stillsAboveRaw, STILLS_ABOVE_DEFAULT, 0, 100);
  if (stillsAbove > 0 && tiles > stillsAbove) return 0;
  return pageLiveBudget(channelCap, perPageRaw);
}

/** CAMWALL-FILL-2620 (owner 10.12, "אי אפשר לבחור ביותר מ־48 מצלמות במסך"): the wall's per-page limits. `max` = the page maximum
 * (`ui.wall_layout_max`; what "all cameras" pages by, unchanged); `extraMax` = the largest number a page may be chosen at: the maximum,
 * raised to 56 / 64 while the page's live budget (the footer's "מכסת זרמים") covers them and the stills-only rule does not turn such a
 * page into stills. Tiles beyond the live budget stay refreshing stills (pageLiveCap, unchanged). */
export function wallPageMax(layoutMaxRaw: unknown, channelCap: number, perPageRaw: unknown, stillsAboveRaw: unknown): { max: number; extraMax: number } {
  const max = wallLayoutMax(layoutMaxRaw);
  const stillsAbove = settingInt(stillsAboveRaw, STILLS_ABOVE_DEFAULT, 0, 100);
  const budget = pageLiveBudget(channelCap, perPageRaw);
  return { max, extraMax: budgetPageMax(max, stillsAbove > 0 ? Math.min(budget, stillsAbove) : budget) };
}

/** A page of more tiles than this never plays the main (high) profile, whatever the choice: 48 tiles are 48 sub streams, not 48 main. */
export const MAIN_MAX_TILES = 16;
export const pageProfile = (profile: 'sub' | 'main', tiles: number): 'sub' | 'main' => (tiles > MAIN_MAX_TILES ? 'sub' : profile);

/** The shortest rotation the installation setting allows (the server refuses 1-14): a page needs time to start its streams. */
export const KIOSK_ROTATE_MIN_S = 15;

/** Seconds a kiosk page stays: the address's `rotate` when it carries one (0 included), else `ui.kiosk_rotate_s` (0 = no rotation; a stored
 * 1-14 reads as 15). */
export function kioskRotateS(urlRaw: string | null, settingRaw: unknown): number {
  if (urlRaw != null && urlRaw.trim() !== '') return settingInt(urlRaw, 0, 0, 3600);
  const s = settingInt(settingRaw, 0, 0, 3600);
  return s > 0 ? Math.max(KIOSK_ROTATE_MIN_S, s) : 0;
}

/** What הגדרות › וידאו ומדיה offers for the rotation, in seconds (0 = none is the screen's own first option). */
export const KIOSK_ROTATE_STEPS_S = [KIOSK_ROTATE_MIN_S, 20, 30, 45, 60, 120] as const;
/** The kiosk starts a page's streams one after another, this far apart. */
export const KIOSK_START_GAP_MS = 400;
/** WALL-FOLLOWUPS-2660: what a stream of a page that starts its streams one after another is given to show its first picture. */
const FIRST_PICTURE_MS = 2000;

/** WALL-FOLLOWUPS-2660: does a page of `tiles` live streams, started one after another, stay long enough: every stream had the time to show
 * its picture, and the page can be weighed for a device short of decoding - `DecodeShortage.turn`'s own rule: half of the tiles hold a
 * sample (one every DECODE_HEALTH_POLL_MS, the first can only be compared with) that began when most of the page played already. */
export function rotationFits(tiles: number, rotateS: number, gapMs = KIOSK_START_GAP_MS): boolean {
  const stay = rotateS * 1000;
  const from = Array.from({ length: Math.max(0, tiles) }, (_, i) => i * gapMs + FIRST_PICTURE_MS);
  if (!from.length) return true;
  const up = from[Math.ceil(tiles * MOST_PART) - 1];
  const judged = from.filter((f) => {
    const samples = Math.floor((stay - f) / DECODE_HEALTH_POLL_MS);
    return samples >= 2 && f + samples * DECODE_HEALTH_POLL_MS >= up + DECODE_HEALTH_POLL_MS;
  }).length;
  return from[tiles - 1] <= stay && judged >= Math.min(tiles, wallWide(tiles));
}

/** The shortest rotation the setting offers that fits a page of `tiles` live streams. */
export const shortestRotateS = (tiles: number): number => KIOSK_ROTATE_STEPS_S.find((s) => rotationFits(tiles, s)) ?? KIOSK_ROTATE_STEPS_S[KIOSK_ROTATE_STEPS_S.length - 1];

/** Review 08.12: the rotation is armed only with something to rotate - a single page never restarts its streams on every interval. */
export const rotationArmed = (rotateS: number, pages: number): boolean => rotateS > 0 && pages > 1;

/** The space measure() keeps under the grid: the lowest bottom of the elements after it in the flow. An absolutely / fixed placed element
 * (the full wall's floating bar) is over the grid, not under it - counting it made the grid shrink, the bar move, the grid shrink again. */
export function reserveBelow(gridBottom: number, after: readonly { bottom: number; position: string }[]): number {
  let last = gridBottom;
  for (const el of after) if (el.position !== 'absolute' && el.position !== 'fixed') last = Math.max(last, el.bottom);
  return last - gridBottom;
}

/** The full-wall mode and the browser's full screen. `exit` (the X key, Escape): leave the mode, and leave the browser's full screen
 * whenever there is one - <live-wall> sits in the app's shadow root, so document.fullscreenElement is the app, never the wall itself.
 * `change` (the browser left full screen by itself): leave the mode once the wall is no longer the full-screen element. */
export function fullscreenStep(event: 'exit' | 'change', full: boolean, wallIsFullscreen: boolean, anyFullscreen: boolean): { leaveMode: boolean; exitBrowser: boolean } {
  if (event === 'exit') return { leaveMode: full, exitBrowser: anyFullscreen };
  return { leaveMode: full && !wallIsFullscreen && !anyFullscreen, exitBrowser: false };
}

/** Still refreshes spread over a few seconds instead of one tick for every tile: a stable delay per camera, in steps of `step` ms (so a
 * page of 32 stills re-renders a handful of times, and asks the recorders a few at a time). */
export function jitterMs(id: string, spreadMs: number, step = 250): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  const slots = Math.max(1, Math.floor(spreadMs / step));
  return ((h >>> 0) % slots) * step;
}

/** Review 08.12: the stills of a page refresh spread over `spreadMs` instead of all at one tick - one timer per delay slot (not per tile),
 * each giving its cameras a new cache-buster. `bust(id, first)` is the value a tile's still URL carries. */
export class StillBusts {
  private busts = new Map<string, number>();
  private pending: unknown[] = [];
  constructor(
    private readonly onChange: () => void,
    private readonly spreadMs = 4000,
    private readonly timers: { set: (f: () => void, ms: number) => unknown; clear: (h: unknown) => void } = {
      set: (f, t) => setTimeout(f, t),
      clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    },
  ) {}

  bust(id: string, first: number): number {
    return this.busts.get(id) ?? first;
  }

  tick(ids: readonly string[], now = Date.now()): void {
    this.cancel();
    const slots = new Map<number, string[]>();
    for (const id of ids) {
      const d = jitterMs(id, this.spreadMs);
      const group = slots.get(d);
      if (group) group.push(id);
      else slots.set(d, [id]);
    }
    for (const [d, group] of slots) {
      this.pending.push(this.timers.set(() => {
        for (const id of group) this.busts.set(id, now + d);
        this.onChange();
      }, d));
    }
  }

  cancel(): void {
    for (const h of this.pending) this.timers.clear(h);
    this.pending = [];
  }
}

/** A saved view that could not be READ (not "not found") is read again after 2, 4, 8 ... s, at most a minute apart. */
export const viewRetryMs = (attempt: number): number => Math.min(60_000, 2000 * 2 ** Math.max(0, Math.min(5, attempt)));

/**
 * WALL-PERF-2640: making room on a viewing device that cannot decode its page (measured 12-13.12: 31 live tiles on a loaded PC decoded
 * 3 pictures a second each over WebRTC and under one over MSE, 12 tiles decoded 19, one tile all 25). The players say `player-decode`
 * `starved` (every 15 s while it lasts); `DecodeShortage` decides what the page does about it. Pure: the time is passed in, the wall
 * only applies the result.
 *
 * Steps down, SHED_SETTLE_MS apart: first the plain look (`lean`), then two thirds of the live tiles (`shedLive`, never fewer than
 * SHED_MIN_LIVE); the rest show their refreshing still, as tiles beyond the live quota do.
 *
 * Review 13.12, the lead's decisions:
 *  - H2 wall-wide only: a step needs at least half of the counted live tiles (3 at least) starved within SHED_WINDOW_MS. The page is
 *    weighed once every starved tile had its turn to speak (SHED_COLLECT_MS after the first report, or at once when all of them
 *    did), so the starved share is the page's, not "the first half that spoke". A page of fewer than 3 live tiles is never stepped.
 *  - H2 / re-review N2, N12 no progress, no more steps: after tiles were taken off, fewer tiles must complain or the page must decode
 *    about as much in all as before (TOTAL_HOLD of it, in tiles' worth of real time - a device short of capacity gives each
 *    remaining tile more; trouble that is not capacity loses the tiles' part). Two steps in a row with neither (IDLE_STEPS; one
 *    alone may sit on the decoder's cliff) are given back, and the page stays there (`stalled`): nothing is taken and nothing
 *    is given until `retry` or `reset`. The plain look itself is not weighed this way.
 *  - H2 a small stable set: a tile that keeps reporting (STREAM_REPORTS rounds in a row) while the page as a whole is not short has
 *    its own trouble (a stream this browser decodes only the key frames of, a broken bitstream). It is marked, no longer counted,
 *    and nothing is shed for it. The mark goes when the tile was quiet for STREAM_QUIET_MS.
 *  - H1 the way back: after `recoverMs` with no report from a counted tile the page takes one step up - more live tiles, then the
 *    MSE stills. Re-review N1: never the plain look (it returns with `retry`, another page or layout, or a reload). A shortage
 *    that returns after a step up doubles the wait (RECOVER_MS, 2x, 4x ... RECOVER_MAX_MS); RELAX_MS of quiet with nothing to
 *    give back forgets the doubling (N9). Time the tab was hidden is not quiet (`resume`, N3).
 *  - H1 `retry` (the note's key) clears the ceiling and the plain look; `reset` (another page, layout or mode) everything. A page
 *    that kept most of its cameras is the same page (`shortageCarries`, `reclamp`, N6).
 *
 * KIOSK-WALL-2641: a display that nobody operates (the kiosk wall, the wall display) uses the same class with two additions:
 *  - it turns pages by itself, often before a tile has said anything (a report takes 20 s of playing, a page may stay 15): `turn`
 *    weighs what the tiles of the page being left have seen so far, and what was learned stays - it is the device's, not the page's;
 *  - it has no "try all again" key: after `afreshMs` of quiet in the plain look (or of a page that stalled) it presses it itself.
 * The main wall uses neither (`afreshMs` 0, `turn` never called).
 */
export const SHED_MIN_LIVE = 4;
const SHED_WINDOW_MS = 30000;
export const SHED_SETTLE_MS = 20000;
export const SHED_COLLECT_MS = 16000;
export const RECOVER_MS = 3 * 60_000;
export const RECOVER_MAX_MS = 30 * 60_000;
export const STREAM_REPORTS = 3;
export const STREAM_QUIET_MS = 60_000;
const WALL_WIDE_MIN = 3;
/** the MSE tiles of a page are a group of their own from this many, when this part of them is starved */
export const MSE_GROUP_MIN = 3;
const MSE_GROUP_PART = 2 / 3;
/** a starved tile whose player does not know its share */
const SHARE_UNKNOWN = 0.35;
/** with a third of the tiles gone the page decodes at least this part of what it did: capacity (trouble that is not loses a third) */
export const TOTAL_HOLD = 0.8;
/** shed steps in a row without progress before they are given back */
export const IDLE_STEPS = 2;
/** quiet with nothing to give back for this long: the doubled wait is forgotten */
export const RELAX_MS = 30 * 60_000;
/** KIOSK-WALL-2641: a display tries the usual look again after this much quiet; twice as long each time the shortage was back, up to a day */
export const AFRESH_MS = 6 * 3_600_000;
export const AFRESH_MAX_MS = 24 * 3_600_000;
// two missed rounds (a report comes every 15 s) and a tile's row of reports starts again
const ROUND_GAP_MS = 40_000;

/** How many starved tiles make a wall-wide shortage of `live` counted tiles: half of them, 3 at least. */
export function wallWide(live: number): number {
  return Math.max(WALL_WIDE_MIN, Math.ceil(live / 2));
}

/** The next smaller number of live tiles (two thirds, never under the floor), or null when `live` is at the floor already. */
export function shedLive(live: number): number | null {
  return live <= SHED_MIN_LIVE ? null : Math.max(SHED_MIN_LIVE, Math.floor((live * 2) / 3));
}

/** How many starved tiles make the MSE tiles of a page starved as a group of `mse` (null: too few tiles to be a group). */
export function mseGroupWide(mse: number): number | null {
  return mse >= MSE_GROUP_MIN ? Math.ceil(mse * MSE_GROUP_PART - 1e-9) : null;
}

/** What a report led to: the plain look, fewer live tiles, a tile marked for its own stream, the last step given back, the starved
 * MSE tiles asked to play over WebRTC (`moving`), the starved MSE tiles turned into stills (`still`); null = nothing. */
export type ShortageStep = 'lean' | 'shed' | 'stream' | 'stalled' | 'mse-move' | 'mse-still' | null;

/** How a starved tile reported: the transport it played over ('' unknown). */
export type ShortageVia = 'mse' | 'webrtc' | '';

/** "most of": the part of a page that must play for the page to be up, and of the largest page for a page not to be a small one */
const MOST_PART = 0.8;

export class DecodeShortage {
  /** the plain look is on. Re-review N1: never given back by the way back - only by `retry` or `reset` (the look buys the device
   * its frames and costs nothing but the appearance; probing it would cost the picture every time) */
  lean = false;
  /** the live tiles the page is given, or undefined = its whole budget */
  ceiling: number | undefined;
  /** two steps in a row did not help: they were given back, and nothing is taken or given until `retry` / `reset` (N12) */
  stalled = false;
  /** the wait before a step up; doubles when the shortage returns after one, and relaxes after RELAX_MS of quiet (N9) */
  recoverMs = RECOVER_MS;
  /** MSE-group step 2: these tiles show their refreshing still (the WebRTC tiles stay live) */
  still: ReadonlySet<string> = new Set();
  /** MSE-group step 1, the last one taken: the tiles the wall is to move to WebRTC */
  moving: readonly string[] = [];

  /** tiles already asked to move to WebRTC: a second shortage of theirs is answered with stills */
  private moved = new Set<string>();
  /** tiles whose own stream is the trouble -> when they last said so */
  private marked = new Map<string, number>();
  private starved = new Map<string, { at: number; share: number | null; via: ShortageVia; can: boolean | undefined }>();
  private rounds = new Map<string, { n: number; at: number }>();
  private collectFrom: number | null = null;
  private stepAt = -Infinity;
  private quietSince = 0;
  private recovered = false;
  /** what the page looked like when tiles were last taken off: the starved part and the pictures decoded in all (in tiles' worth) */
  private before: { part: number; total: number } | null = null;
  /** shed steps in a row that did not help */
  private idle = 0;
  private history: (number | undefined)[] = [];
  /** KIOSK-WALL-2641: the starved samples in a row of pages left one after the other while short, and when the last of them was left */
  private short = { run: 0, at: -Infinity };
  /** the tiles that can play on this page and on the largest page of the rotation (`sized`); 0 = the main wall, which never says */
  private tiles = 0;
  private largest = 0;
  private pageAt = -Infinity;
  /** the page was turned since `before` was taken */
  private turned = false;
  private afreshWait: number;
  private afreshAt: number | null = null;

  /** `afreshMs` (a display nobody operates): the quiet after which it tries the usual look again by itself; 0 = never (the main wall). */
  constructor(private readonly afreshMs = 0) {
    this.afreshWait = afreshMs;
  }

  get active(): boolean {
    return this.lean || this.ceiling != null || this.still.size > 0;
  }

  /** The live tiles this page may hold out of `cap`: the steps taken, less the slots its MSE stills keep (re-review N8: no other tile
   * opens a stream in their place; the page was short with them). */
  room(order: readonly string[], cap: number): number {
    const held = order.filter((id) => this.still.has(id)).length;
    return Math.max(0, Math.min(cap, this.ceiling ?? cap) - held);
  }

  /** a page of `tiles` cameras that can stream shows fewer of them live than it would */
  fewer(tiles: number): boolean {
    return (this.ceiling != null && tiles > this.ceiling) || this.still.size > 0;
  }

  /** KIOSK-WALL-2641: the display says how many tiles can play on the page it shows, and on the largest page of its rotation. */
  sized(tiles: number, largest: number): void {
    this.tiles = tiles;
    this.largest = largest;
  }

  /** A page clearly smaller than what the device is given anyway (the last page of a rotation) says nothing about the device, good or bad:
   * one that plays the large pages plays this one too, so trouble here is these cameras' own. Were it heard, three bad streams on a page
   * of five would leave the pages of twelve with four live tiles. */
  private get small(): boolean {
    return this.tiles < Math.min(this.ceiling ?? this.largest, this.largest) * MOST_PART;
  }

  /** this tile is marked for its own stream */
  own(id: string): boolean {
    return this.marked.has(id);
  }

  /** the tiles marked for their own stream */
  get ownIds(): string[] {
    return [...this.marked.keys()];
  }

  /** A live tile said `starved` (`share` = the part of real time's pictures it decoded, when the player knows; `via` = the
   * transport it said so over). `live` = the page's live set; `mse` = its tiles that play over MSE right now -> can this one be
   * asked to play over WebRTC instead.
   * The MSE group (lead, 13.12, after the mixed wall measured at the site): the page is NOT short as a whole, but its MSE tiles are -
   * at least MSE_GROUP_MIN of them and two thirds starved. That is this device's MSE path, not those cameras: never marked per
   * stream. Step 1 asks the starved ones that can to move to WebRTC; a tile that was asked and is starved again (on either
   * transport), or cannot move, becomes a refreshing still - the WebRTC tiles stay live. One bad MSE stream among healthy MSE tiles
   * is still its own stream's matter. Re-review N4: a tile that said so over MSE inside the window belongs to the group even while
   * it reconnects (a frozen MSE tile reconnects at once). */
  report(id: string, live: ReadonlySet<string>, now: number, share: number | null = null, mse: ReadonlyMap<string, boolean> = new Map(), via: ShortageVia = ''): ShortageStep {
    if (!live.has(id)) return null;
    if (this.marked.has(id)) {
      this.marked.set(id, now);
      return null;
    }
    if (now - this.stepAt < SHED_SETTLE_MS) return null;
    const small = this.small;
    if (!this.stalled && !small) this.quietSince = now;
    const onMse = via === 'mse' || (via === '' && mse.has(id));
    this.starved.set(id, { at: now, share, via: onMse ? 'mse' : via, can: mse.get(id) });
    for (const [cam, s] of [...this.starved]) if (now - s.at > SHED_WINDOW_MS || !live.has(cam)) this.starved.delete(cam);
    const round = this.rounds.get(id);
    this.rounds.set(id, { n: round && now - round.at <= ROUND_GAP_MS ? round.n + 1 : 1, at: now });
    this.collectFrom ??= now;
    const counted = [...live].filter((cam) => !this.marked.has(cam)).length;
    // every starved tile has its turn to speak before the page is weighed
    if (this.starved.size < counted && now - this.collectFrom < SHED_COLLECT_MS) return null;
    this.collectFrom = null; // weighed now; the next report opens the next round
    const wide = this.starved.size >= wallWide(counted);
    if (!wide || small) {
      // not the page. Its MSE tiles as a group? (a tile moved off MSE that is starved again still belongs to them)
      const inGroup = (cam: string) => mse.has(cam) || this.starved.get(cam)?.via === 'mse' || (this.moved.has(cam) && this.starved.has(cam));
      const group = [...live].filter((cam) => !this.marked.has(cam) && inGroup(cam));
      const hit = group.filter((cam) => this.starved.has(cam));
      const need = wide ? null : mseGroupWide(group.length); // a small page short as a whole: its own streams, whatever they play over
      if (need != null && hit.length >= need) {
        this.relapse(now);
        const can = (cam: string) => (mse.has(cam) ? mse.get(cam) === true : this.starved.get(cam)?.can === true);
        const move = hit.filter((cam) => can(cam) && !this.moved.has(cam));
        const stills = hit.filter((cam) => !move.includes(cam));
        this.settle(now);
        if (stills.length) this.still = new Set([...this.still, ...stills]);
        for (const cam of move) this.moved.add(cam);
        this.moving = move;
        return move.length ? 'mse-move' : 'mse-still';
      }
      // not the group either: the tiles that keep saying so have their own trouble
      const own = [...this.starved.keys()].filter((cam) => (this.rounds.get(cam)?.n ?? 0) >= STREAM_REPORTS);
      for (const cam of own) {
        this.marked.set(cam, this.starved.get(cam)!.at);
        this.starved.delete(cam);
        this.rounds.delete(cam);
      }
      return own.length ? 'stream' : null;
    }
    if (this.stalled) return null;
    const part = this.starved.size / counted;
    // the pictures decoded on the page, in tiles' worth of real time: a tile that does not complain counts as one
    const total = counted - this.starved.size + [...this.starved.values()].reduce((sum, t) => sum + (t.share ?? SHARE_UNKNOWN), 0);
    return this.stepDown(part, total, counted, now);
  }

  /** The page is short as a whole: was the last step any use, and which one is next. `part` = the starved part of the page, `total` =
   * the pictures it decodes in all, in tiles' worth, `counted` = its live tiles. */
  private stepDown(part: number, total: number, counted: number, now: number): ShortageStep {
    // KIOSK-WALL-2641: a page turned to since the last step is compared with the page before it only when it fills the ceiling (the short
    // last page of a rotation decodes fewer pictures because it has fewer tiles)
    if (this.before && !(this.turned && counted < (this.ceiling ?? 0))) {
      // Re-review N2. A device short of capacity decodes about as much in all with fewer tiles (each tile gets more), or fewer
      // tiles complain; trouble that is not capacity decodes less in all, by the tiles taken. One step may sit on a cliff (the
      // decoder gives each tile its key frames only until the page fits): only two steps in a row without progress are given back.
      const helped = part < this.before.part - 1e-9 || total >= this.before.total * TOTAL_HOLD;
      this.idle = helped ? 0 : this.idle + 1;
      if (this.idle >= IDLE_STEPS) {
        for (let i = 0; i < IDLE_STEPS; i++) this.ceiling = this.history.pop();
        this.stalled = true;
        this.before = null;
        this.idle = 0;
        this.settle(now);
        return 'stalled';
      }
    }
    const next = this.lean ? shedLive(Math.min(counted, this.ceiling ?? counted)) : null;
    if (this.lean && next == null) return null; // at the floor
    this.relapse(now);
    this.settle(now);
    if (!this.lean) {
      this.lean = true;
      return 'lean';
    }
    this.before = { part, total };
    this.turned = false;
    this.history.push(this.ceiling);
    this.ceiling = next!;
    return 'shed';
  }

  /** KIOSK-WALL-2641: the display leaves this page for another of its rotation. `seen` = what the page's playing tiles have seen (a tile
   * still connecting is not in it), `live` = the page's live set, `failing` = its tiles whose stream failed (a camera that is online and
   * sends nothing): the page does not wait for them to be up, but they go on counting as a part of it.
   * The proof is the player's own - DECODE_STARVED_AFTER starved samples in a row - held by the same part of the page as in `report`, and
   * it may add up over pages left one after the other, because a page that stays 15 s gives each tile one sample. Only samples that began
   * when most of the page played already count: a device busy starting twelve streams is slow, not short. A page that was fine starts the
   * count again; a small page (`small`) says nothing. What was learned stays: it is the device's. The complaints go: the next page is new
   * connections. */
  turn(seen: ReadonlyMap<string, TurnSeen>, live: ReadonlySet<string>, now: number, failing: ReadonlySet<string> = new Set()): ShortageStep {
    const tiles = new Map([...seen].filter(([cam]) => live.has(cam) && !this.marked.has(cam)));
    // a tile that said so on this page and is reconnecting now (a frozen MSE tile does both at once); not one that said so before the
    // picture frame or the night
    for (const [cam, s] of this.starved) if (now - s.at <= SHED_WINDOW_MS && live.has(cam) && !tiles.has(cam)) tiles.set(cam, { run: DECODE_STARVED_AFTER, share: s.share, from: -Infinity, at: Infinity });
    // samples from before a step taken on this very page say nothing about what it did
    const settling = this.stepAt > this.pageAt && now - this.stepAt < SHED_SETTLE_MS;
    this.starved.clear();
    this.rounds.clear();
    this.collectFrom = null;
    this.pageAt = now;
    this.turned = true;
    if (this.stalled || settling || this.small) return null;
    const counted = [...live].filter((cam) => !this.marked.has(cam)).length;
    const expected = [...live].filter((cam) => !this.marked.has(cam) && (tiles.has(cam) || !failing.has(cam))).length;
    const up = [...tiles.values()].map((t) => t.from).sort((a, b) => a - b)[Math.ceil(expected * MOST_PART) - 1]; // most of the page played from here on
    if (up == null) return null;
    // the starved samples that began after that; a tile whose samples all began before it is not judged (a good one is good either way)
    const bad: { run: number; share: number | null }[] = [];
    let good = 0;
    for (const t of tiles.values()) {
      if (t.at == null) continue;
      const run = Math.min(t.run, Math.floor((t.at - up) / DECODE_HEALTH_POLL_MS));
      if (run > 0) bad.push({ run, share: t.share });
      else if (t.run === 0) good += 1;
    }
    const need = wallWide(counted);
    if (good > counted - need) this.short = { run: 0, at: now }; // the page was fine
    if (bad.length < need) return null;
    this.quietSince = now;
    const before = now - this.short.at > RECOVER_MS ? 0 : this.short.run; // proof does not last over a break
    const run = before + bad.map((t) => t.run).sort((a, b) => b - a)[need - 1];
    this.short = { run, at: now };
    if (run < DECODE_STARVED_AFTER) return null;
    // the judged tiles stand for the page
    const judged = bad.length + good;
    const decoded = good + bad.reduce((sum, t) => sum + (t.share ?? SHARE_UNKNOWN), 0);
    return this.stepDown(bad.length / judged, (decoded / judged) * counted, counted, now);
  }

  /** Called now and then: one step up after `recoverMs` of quiet (tiles first, then the MSE stills - never the plain look, N1), a
   * quiet marked tile loses its mark, and a long quiet forgets the doubled wait (N9). True when something changed. */
  tick(now: number): boolean {
    let changed = false;
    for (const [cam, at] of [...this.marked]) {
      if (now - at >= STREAM_QUIET_MS) {
        this.marked.delete(cam);
        changed = true;
      }
    }
    const quiet = now - Math.max(this.quietSince, this.stepAt);
    if (this.afreshMs > 0 && quiet >= this.afreshWait && (this.stalled || (this.lean && this.ceiling == null && !this.still.size))) {
      this.retry(now);
      this.afreshAt = now;
      return true;
    }
    if (this.stalled || quiet < this.recoverMs) return changed;
    if (this.ceiling == null && !this.still.size) {
      this.moved.clear(); // a long quiet after a move: the next MSE-group shortage starts with a move again
      if (quiet >= RELAX_MS) {
        this.recovered = false;
        this.recoverMs = RECOVER_MS;
      }
      return changed;
    }
    if (this.ceiling != null) this.ceiling = this.history.pop();
    else {
      // the stills play again, and may be asked to move once more; a relapse doubles the wait as any other
      this.still = new Set();
      this.moved.clear();
    }
    this.recovered = true;
    this.before = null;
    this.idle = 0;
    this.settle(now); // and the next step up waits its turn
    this.quietSince = now;
    return true;
  }

  /** Re-review N3: the tab is visible again. Nothing was observed while it was hidden, so none of that time counts as quiet. */
  resume(now: number): void {
    this.quietSince = Math.max(this.quietSince, now);
    this.starved.clear();
    this.rounds.clear();
    this.collectFrom = null;
    this.short = { run: 0, at: now };
  }

  /** Re-review N15: this tile plays (again). Over another transport than the one it complained over, it is a new connection and its
   * old complaint does not count. */
  played(id: string, via: ShortageVia): void {
    const said = this.starved.get(id);
    if (!said || !via || !said.via || said.via === via || this.moved.has(id)) return;
    this.starved.delete(id);
    this.rounds.delete(id);
  }

  /** Re-review N6: the page's camera set changed a little (the search box, a camera that dropped out) - the same page for what was
   * learned about the device. Keeps the look, the wait and the steps; forgets the cameras that left; a ceiling the page no longer
   * reaches is dropped. `ids` = the page's cameras now. */
  reclamp(ids: ReadonlySet<string>): void {
    for (const map of [this.marked, this.starved, this.rounds]) for (const cam of [...map.keys()]) if (!ids.has(cam)) map.delete(cam);
    for (const cam of [...this.moved]) if (!ids.has(cam)) this.moved.delete(cam);
    if ([...this.still].some((cam) => !ids.has(cam))) this.still = new Set([...this.still].filter((cam) => ids.has(cam)));
    this.moving = this.moving.filter((cam) => ids.has(cam));
    if (this.ceiling != null && this.ceiling >= ids.size) {
      this.ceiling = undefined;
      this.history = [];
      this.before = null;
      this.idle = 0;
    }
  }

  /** "נסה שוב את כולן": the whole budget and the usual look again; judged again once the page settled. */
  retry(now: number): void {
    const wait = this.recoverMs;
    const afresh = this.afreshWait;
    this.reset();
    this.recoverMs = wait;
    this.afreshWait = afresh;
    this.stepAt = now;
    this.quietSince = now;
  }

  /** Another page, layout or mode: nothing learned about the old one applies. */
  reset(): void {
    this.lean = false;
    this.ceiling = undefined;
    this.still = new Set();
    this.moving = [];
    this.moved.clear();
    this.marked.clear();
    this.stalled = false;
    this.recoverMs = RECOVER_MS;
    this.starved.clear();
    this.rounds.clear();
    this.collectFrom = null;
    this.stepAt = -Infinity;
    this.quietSince = 0;
    this.recovered = false;
    this.before = null;
    this.idle = 0;
    this.history = [];
    this.short = { run: 0, at: -Infinity };
    this.turned = false;
    this.afreshWait = this.afreshMs;
    this.afreshAt = null;
  }

  /** the shortage is back after a step up: the next wait is twice as long (and so is the wait for the usual look, when it was tried
   * and did not last as long as it had been waited for) */
  private relapse(now: number): void {
    if (this.afreshAt != null) {
      this.afreshWait = now - this.afreshAt < this.afreshWait ? Math.min(AFRESH_MAX_MS, this.afreshWait * 2) : this.afreshMs;
      this.afreshAt = null;
    }
    if (!this.recovered) return;
    this.recoverMs = Math.min(RECOVER_MAX_MS, this.recoverMs * 2);
    this.recovered = false;
  }

  private settle(now: number): void {
    this.stepAt = now;
    this.starved.clear();
    this.rounds.clear();
    this.collectFrom = null;
    this.short = { run: 0, at: now };
  }
}

/** What a page is for the shortage state: the wall's mode, the full-wall flag, the layout choice and the page's cameras. */
export interface ShortagePage {
  mode: string;
  full: boolean;
  layout: string;
  ids: readonly string[];
}

/** the part of the larger camera set two pages must share to be the same page */
export const PAGE_KEPT_PART = 0.8;

/** Re-review N6: is `next` the page `prev` was, for what was learned about the device? The same mode, full-wall flag and layout, and
 * at least PAGE_KEPT_PART of the cameras in common (the search box, a camera dropping offline for a moment). Another page of the
 * wall shares none. */
export function shortageCarries(prev: ShortagePage | null, next: ShortagePage): boolean {
  if (!prev || prev.mode !== next.mode || prev.full !== next.full || prev.layout !== next.layout) return false;
  const larger = Math.max(prev.ids.length, next.ids.length);
  if (!larger) return true;
  const had = new Set(prev.ids);
  return next.ids.filter((id) => had.has(id)).length / larger >= PAGE_KEPT_PART;
}
