import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-page';
import '../components/sw-camera-tile';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import type { IconName } from '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import type { DropdownChange, DropdownItem } from '../components/sw-dropdown';
import { TabsModeController } from '../shell/tabs-mode';
import { COLUMN_CHOICES, COUNT_ALL_ID, effectiveCount, pageChoiceId, pageChoices, pageSize, parseCountId, parseStoredCount, storeCount, viewCount } from './wall-count';
import { demoScene, demoWall } from '../fixtures/catalog';
import { navigate } from '../router';
import { registerScreenEdit } from '../shell/screen-edit';
import { PhoneWidth, phoneRestricted } from '../shell/phone';
import { isApi, webrtcServer } from '../api/session';
import { WEBRTC_REQUIRED_SHORT, WEBRTC_REQUIRED_TEXT, WEBRTC_SETTINGS_HREF, WEBRTC_SETTINGS_LABEL } from '../api/camera-visibility';
import { snapshotUrl, type ProductSettings, type Transport } from '../api/media';
import { listCameras, updateCamera } from '../api/maps';
import { effectiveTransport, productSettings } from '../api/prefs';
import { describeError } from '../api/client';
import type { Camera } from '../api/types';
import { chooseAutoCols, tileBox, tilePx as roundTile } from './wall-grid';
import { buildPatches, canMove, moveRow as moveLayoutRow, originalsOf, rowsFromCameras, setHidden as setRowHidden, setSpan as setRowSpan, wallCameras, wallFooterCount, type LayoutRow, type Original } from './wall-arrangement';
import { remoteVideo } from '../api/video-policy';
import { repeat } from 'lit/directives/repeat.js';
import { REFUSED_MS, RELEASE_MS, allocateLive, effectiveLiveCap, sameSet, snapshotRefreshMs } from '../api/live-budget';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { KEY_HINT_MOVE_PX, KEY_HINT_PRESS_MS, KEY_HINT_SHOW_MS, colsBadge, countBadge, keyHint, wallPhoneBarMode, type WallPhoneBarMode } from './wall-phone-bar';
import { t as vt } from '../i18n/he';
import { PollController } from '../components/poll-controller';
import { CAMERA_REFRESH_MS, mergeById } from './wall-refresh';
import { tr } from '../i18n/msg/live';
import { StillBusts, fullscreenStep, keyPageStep, pageLiveCap, pageProfile, pageSlice, reserveBelow, stepPage, swipeStep, viewRetryMs, wallFillScreen, wallPageMax, wallTileFit, wallTransport } from './wall-paging';
import { SEARCH_DEBOUNCE_MS, SEARCH_FROM, debounced, filterActive, filterParams, filterWallCameras, type WallFilter } from './wall-filter';
import { listViews } from '../api/views';

/** The wall's quality choice of THIS device (`sub` = רגילה, `main` = גבוהה); unset = follow the installation setting.
 * CR-FE-NITS-2442 (06:STORE-1): was named WALL_QUALITY_KEY, the name map/wall-plan-mode.ts gives ANOTHER key (the wall plan's 3D
 * quality, 'sw.plan3d.wall_quality'). The stored key itself is unchanged, so a device keeps its choice. */
export const WALL_STREAM_KEY = 'sw.wall.quality';
function storedQuality(): 'auto' | 'main' | 'sub' {
  try {
    const v = localStorage.getItem(WALL_STREAM_KEY);
    return v === 'main' || v === 'sub' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** The wall grid's own CSS gap on desktop (R5-LIVE-297: `.grid { gap: 14px }` from 768 px, below); the fit maths
 * uses the same value. WALL-OVERFLOW-2270: R5 widened the CSS gap to 14 px but this stayed 12, so every row gap
 * after the first made the fitted wall 2 px taller than the room measured for it (a page scroll of 2-8 px). */
const WALL_GAP = 8; // CAMWALL-SCALE-2590 (owner 08.12, "no wasted gaps"): 8 px between tiles on every width (was 14 from 768 px)
/** The phone wall grid's CSS gap (`@media (max-width: 767px) { .grid { gap: 8px } }`, below). */
const WALL_GAP_PHONE = 8;
/** GATE-FIX2-2270: the gap the fit maths uses is the one the grid really renders at this width - 8 px below
 * 768 px, 14 px from 768 px (WALL-OVERFLOW-2270 moved the desktop constant to 14 and the phone column maths with
 * it, so a manual 3-column phone wall came out 4.7 px narrower per tile than the width it fills). */
const wallGap = () => (window.innerWidth < 768 ? WALL_GAP_PHONE : WALL_GAP);
/** CAMWALL-SCALE-2590: the padding around the grid in the full-wall mode (the fit maths reserves it under the grid). */
const FULL_PAD = 8;
/** CAMWALL-FILL-2620: a compact tile under this height (px) is `short` (sw-camera-tile: a tighter down field that still fits). */
const SHORT_TILE_PX = 100;
const COUNT_KEY = 'sw.wall.count';
/** CAMWALL-ONE-ROW-2600 (owner 09.12): the desktop toolbar's dropdowns at the small size of the dropdown dial (38 px), whatever the size
 * dial says elsewhere - the controls share the title's row. The style (capsule, pill, ...) still follows the installation. */
const DESK_DD_SIZE = 'sm';
const VIEWS = [
  { id: 'all', label: tr('כל המצלמות') },
  { id: 'outside', label: tr('חוץ') },
  { id: 'inside', label: tr('פנים') },
  { id: 'night', label: tr('לילה') },
];

/** SC07 — multi-camera grid (board 1 screen 6): real streams (sub profile) with snapshot posters, or the demo grid. */
@customElement('live-wall')
export class LiveWall extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** LV1: the columns picker is the shared dropdown, drawn in the video group's style and size (Settings). */
  private readonly tabsMode = new TabsModeController(this, 'security');
  /** Below 768 px the toolbar is one short row of compact selects (mobile audit 2026-09-30). */
  private readonly phone = new PhoneWidth(this);
  /** Comma-separated camera ids chosen on a floor map (T043); empty = all cameras. */
  @property() cameras = '';
  /** M043: opened from the map's selection (`from=map`) - "חזרה למפה" is the browser's Back: the map restores its picks and place. */
  @property({ type: Boolean }) fromMap = false;
  /** CAMWALL-SCALE-2590 (owner 08.12): a saved view by its id (`#/live/wall?view=<id>`) - its cameras come from the server, never as a list
   * of 120 ids in the address. */
  @property() savedView = '';
  @state() private viewCams: { name: string; cameras: string[]; cols: number; rows: number } | null = null;
  /** Review 08.12: a per-page choice made for the saved view in this visit (0 = the view's own cols x rows); never written to the browser. */
  @state() private viewChoice = 0;
  @state() private viewMissing = false;
  @state() private count = 4;
  @state() private stream: 'auto' | 'main' | 'sub' = storedQuality();
  /** Hotfix (remote live cap): the tiles that hold a live stream right now - in view (plus a tile of margin), within the
   * budget; every other tile shows its snapshot. See api/live-budget.ts. */
  @state() private liveSet: ReadonlySet<string> = new Set();
  /** cache-buster of the snapshot-only tiles: they refresh every max(10 s, snapshots.max_age_s) - the server caches a
   * snapshot that long - while the tab is visible (live tiles keep the minute). Review 08.12: spread over a few seconds per camera
   * (StillBusts), not one tick for every tile of the page; `snapBust` is the first value. */
  private readonly snapBust = Date.now();
  private stills = new StillBusts(() => this.requestUpdate());
  private pageIds: string[] = [];
  /** CR-POLL-SCREENS-B-2440: the two picture refreshes (snapshots, posters) tick through the shared poll - nothing behind a hidden tab
   * (N3, as before), one refresh on return, and nothing left ticking on an element that left the page (06:LW-1). */
  private poller = new PollController(this);
  /** the tiles inside the observed area right now (a snapshot tile out of view keeps its picture, it does not poll) */
  private inView = new Set<string>();
  /** N1: a tile the server refused for the cap sits out REFUSED_MS as a snapshot, and the working budget drops to what
   * really streams (`ceiling`), so the refusal does not repeat every render */
  private refused = new Map<string, number>();
  private ceiling: number | undefined;
  private wanted = new Set<string>();
  private graceTimers = new Map<string, number>();
  private liveOrder: string[] = [];
  private liveCap = 16;
  private capNote: { live: number; of: number; where: string } | null = null;
  private io: IntersectionObserver | undefined;
  private ioMargin = -1;
  /** the full-wall mode the observer was made for (its root differs) */
  private ioFull = false;
  private observed = new WeakSet<Element>();
  @state() private view = 'all';
  /** CAMWALL-SCALE-2590 (owner 08.12): the page of the wall shown now (0-based). A layout of N shows N cameras a page; every camera is
   * reachable through the pager, the keyboard arrows and a swipe. Reset when the layout, the recorder or the selection changes. */
  @state() private page = 0;
  /** CAMWALL-SCALE-2590: the full-wall mode - no page header, no toolbar, the tiles take the whole window (and the screen, where the
   * browser allows full screen); a small floating bar keeps the pager and the way out. */
  @state() private full = false;
  /** what renderApi() worked out for the toolbar's pager (the page shown, how many, the range of cameras) */
  private pageInfo = { page: 0, pages: 1, from: 0, to: 0, total: 0 };
  /** a touch / pen drag on the grid (its start), and a swipe that just turned a page (its click is not a tile press) */
  private swipeFrom: { x: number; y: number; id: number } | null = null;
  private swiped = false;
  @state() private cams: Camera[] | null = null;
  /** CR-024: the recorders of the visible cameras and the wall's recorder filter ('' = all; kept in this browser). */
  @state() private recorders: { id: string; name: string }[] = [];
  @state() private recorderFilter = (() => { try { return localStorage.getItem('sw.wall.recorder') ?? ''; } catch { return ''; } })();
  /** CAMWALL-SCALE-2590: the area filter (a floor of the maps the cameras are placed on; kept in this browser), the floors offered, and
   * the name search (this visit only). */
  @state() private areaFilter = (() => { try { return localStorage.getItem('sw.wall.area') ?? ''; } catch { return ''; } })();
  @state() private floors: { id: string; name: string }[] = [];
  @state() private query = '';
  @state() private settings: ProductSettings | null = null;
  @state() private error = '';
  @state() private posterBust = Date.now();

  /** Gated on `sources.configure` (the same permission and `can_sync` flag system-devices already uses) - the
   * owner can reorder the grid and set panoramic cameras to span more than one column (T091). */
  @state() private canManage = false;
  @state() private editingRows: LayoutRow[] | null = null;
  @state() private dialogError = '';
  @state() private dialogBusy = false;
  private editingOriginal = new Map<string, Original>();
  /** Every camera the caller may see, enabled or not (listCameras() already returns both - see cameras.py's
   * `list_cameras`, which filters only by visibility, not by `enabled`). Only used to keep disabled/hidden
   * cameras' sort_order out of the way of the dialog's own 0..N-1 renumbering (T091, review S2); the dialog
   * itself still only lists the enabled ones in `this.cams`, same as the grid. */
  private allCams: Camera[] = [];

  static styles = [css`
    .layouts {
      display: inline-flex;
    }
    .layouts button {
      border: 0;
      background: transparent;
      font: inherit;
      cursor: pointer;
      padding: 0 6px;
    }
    @media (hover: hover) and (pointer: fine) {
      .layouts button:hover:not(.on) {
        color: var(--sw-text);
        background: var(--sw-hover-wash);
      }
    }
    .layouts button:focus-visible,
    .pbar .kiosk:focus-visible,
    .settings-move button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    /* a tile that just lost or gained its stream keeps its place; only the picture inside changes (sw-camera-tile) */
    .grid sw-camera-tile {
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease), opacity var(--sw-t-state) var(--sw-ease);
    }
    sw-field {
      inline-size: calc(var(--sw-s-10) * 3.5);
    }
    sw-field[capsule] {
      inline-size: auto;
      min-inline-size: calc(var(--sw-s-10) * 4.5);
      max-inline-size: 100%;
    }
    .grid {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
      /* Owner decision 2026-09-27: the cameras appear in EXACTLY their saved order, even when a spanned camera
         does not fit at the end of a row and that row ends in a gap. This is the default row auto-placement,
         spelled out on purpose: "dense" (used from the T091 review until this decision) filled such gaps by
         pulling a later, narrower camera up ahead of the wider one, so the wall did not show the saved order.
         The tile sizing (fitTile()) uses the exact row count of this placement - simulateStrictRows(). */
      grid-auto-flow: row;
    }
    /* best fit (0.1.68): the tiles fill the screen as a rectangle - as many columns as make the tiles biggest */
    .grid.fit {
      grid-template-columns: repeat(var(--cols), var(--tile));
      justify-content: center;
    }
    /* CAMWALL-FILL-2620 (owner 10.12, "המון שטח מבוזבז בצדדים"; ui.wall_fill_screen, on by default): "מילוי המסך באריחים" - every row is
       the fitted tile height and a tile takes its whole cell (4:3 to 21:9, wall-grid.ts tileBox), the picture cropped a little (cover); the
       tile's own 16:9 box gives way. A spanned tile is N columns at the same row height. */
    .grid.fit.fill {
      grid-auto-rows: var(--tile-h);
    }
    .grid.fit.fill sw-camera-tile {
      aspect-ratio: auto;
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      line-height: 1.5;
    }
    .note a {
      color: var(--sw-accent-text);
      text-decoration: none;
      font-weight: var(--sw-fw-medium);
    }
    .note a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
      border-radius: var(--sw-r-2xs);
    }
    .err {
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    .settings-rows {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-block-size: 50vh;
      overflow-y: auto;
    }
    .settings-row {
      display: flex;
      align-items: center;
      gap: 10px;
      border: 1px solid var(--sw-border);
    }
    .settings-move {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .settings-move button {
      font: inherit;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      border-radius: var(--sw-r-2xs);
      inline-size: 24px;
      block-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
    .settings-move button:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .settings-name {
      flex: 1;
    }
    .settings-show {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      cursor: pointer;
      white-space: nowrap;
    }
    /* "לא להציג": dimmed, but every control of the row stays usable (reorder, width, show again) */
    .settings-row.is-hidden {
      opacity: 0.55;
      background: var(--sw-surface-3);
    }
    .settings-row.is-hidden .settings-show {
      opacity: 1;
      color: var(--sw-text);
    }
    /* the phone's toolbar (mobile audit 2026-09-30): quality, count and columns as three compact selects and the kiosk button, one row */
    .pbar {
      display: flex;
      flex-wrap: wrap; /* 2.0.4: with a second recorder the filter makes five controls: they wrap to a second row instead of overflowing at 320 px */
      align-items: center;
      gap: 6px;
      inline-size: 100%;
    }
    /* DROPDOWNFIT-295: every control of the bar has room for its label (basis 150 px: two per row from 330 px, one per row below, the rest wrap); the capsule selects
       and the capsule dropdown share the height / font / ring of the dropdown component, so nothing here sets them. */
    .pbar sw-field {
      flex: 1 1 150px;
      inline-size: auto;
      min-inline-size: 0;
    }
    .pbar sw-field[capsule] {
      min-inline-size: 0;
    }
    .pbar sw-dropdown[block] {
      flex: 1 1 150px;
      min-inline-size: 0;
    }
    .pbar sw-field:not([capsule]) select {
      min-block-size: 44px; /* UXFIX-A11Y-295: 44 px touch target (was 40) */
      padding-inline: 8px;
      font-size: var(--sw-fs-xs);
    }
    .pbar .kiosk {
      flex: none;
      /* SKIN-QA-2403: 44 px in the two-row mode too (it was 40 px there; the icon row already had 44) - the phone's touch target */
      inline-size: 44px;
      block-size: 44px;
      display: grid;
      place-items: center;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      cursor: pointer;
      padding: 0;
    }
    /* WALL-PHONE-TOOLBAR-2401 (owner 04.11 evening): the phone's default toolbar is ONE row of icon keys (wall-phone-bar.ts). A key is a 44 px
       square (46 / 44 / 48 px circle in the capsule style, as the capsule dropdown), the icon in the middle, a short number in the corner where
       there is one; the native select lies over the whole key, invisible, so a tap opens the phone's own picker. No text on a key, so nothing is
       cut and nothing ends in an ellipsis; the full name is the accessible name, the tooltip and the long-press bubble (.khint). */
    .pbar[data-mode='icons'] {
      position: relative;
      flex-wrap: nowrap;
      gap: 8px;
    }
    .pbar[data-mode='icons'] .ikey {
      flex: none;
      position: relative;
      display: grid;
      place-items: center;
      gap: 0;
      box-sizing: border-box;
      inline-size: 44px;
      min-inline-size: 44px;
      block-size: 44px;
      border: 1px solid var(--sw-dd-border, var(--sw-border-strong));
      border-radius: var(--sw-dd-radius, 10px);
      background: var(--sw-dd-bg, var(--sw-surface));
      box-shadow: var(--sw-dd-shadow, var(--sw-shadow-1));
      color: var(--sw-accent-text, var(--sw-accent));
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      transition: transform var(--sw-t-press) var(--sw-ease-out);
    }
    /* SKIN-QA-2403: a picker key sinks on press like the kiosk key and the columns key beside it (the skin's press scale; 1 in the flat
       skins, which draw no press) - it had no pressed state, so a tap on quality / count gave no feedback until the picker opened */
    .pbar[data-mode='icons'] .ikey:active {
      transform: scale(var(--sw-press-scale, 0.95));
    }
    .pbar[data-mode='icons'] .ikey[data-capsule] {
      inline-size: 46px;
      min-inline-size: 46px;
      block-size: 46px;
      border: 2px solid var(--sw-accent);
      border-radius: var(--sw-r-pill);
      background: linear-gradient(180deg, var(--sw-surface-solid) 0%, color-mix(in srgb, var(--sw-accent) 11%, var(--sw-surface-solid)) 100%);
      box-shadow: 0 3px 8px -3px color-mix(in srgb, var(--sw-accent) 42%, transparent), 0 1px 2px color-mix(in srgb, var(--sw-text) 10%, transparent);
    }
    .pbar[data-mode='icons'] .ikey[data-capsule][dd-size='sm'] {
      inline-size: 44px;
      min-inline-size: 44px;
      block-size: 44px;
    }
    .pbar[data-mode='icons'] .ikey[data-capsule][dd-size='lg'] {
      inline-size: 48px;
      min-inline-size: 48px;
      block-size: 48px;
    }
    /* the select covers the key's border too: the whole drawn key (44 px) is the select's box and its touch target */
    .pbar[data-mode='icons'] .ikey > select {
      --_kb: 1px;
      position: absolute;
      inset: calc(-1 * var(--_kb));
      inline-size: calc(100% + 2 * var(--_kb));
      block-size: calc(100% + 2 * var(--_kb));
      min-inline-size: 0;
      min-block-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
      opacity: 0;
      cursor: pointer;
      -webkit-appearance: none;
      appearance: none;
    }
    .pbar[data-mode='icons'] .ikey[data-capsule] > select {
      --_kb: 2px;
    }
    .pbar[data-mode='icons'] .ikey:focus-within {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .pbar[data-mode='icons'] .kbadge {
      position: absolute;
      inset-block-start: -3px;
      inset-inline-end: -3px;
      box-sizing: border-box;
      min-inline-size: 18px;
      block-size: 18px;
      padding-inline: 4px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold);
      line-height: 18px;
      text-align: center;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 0 0 2px var(--sw-surface);
    }
    .pbar[data-mode='icons'] .kiosk {
      inline-size: 44px;
      block-size: 44px;
      -webkit-touch-callout: none;
      user-select: none;
      -webkit-user-select: none;
    }
    /* the long-press name: under the row, over the wall (it never pushes the tiles down), wraps instead of being cut */
    .pbar .khint {
      position: absolute;
      inset-block-start: calc(100% + 6px);
      inset-inline-start: 0;
      z-index: 5;
      box-sizing: border-box;
      max-inline-size: 100%;
      padding: 6px 10px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-heading);
      /* SKIN-QA-2403: the solid surface - the glass skins' --sw-surface is translucent, which made the words see-through (crystal dark:
         3.3:1 on the bubble) */
      color: var(--sw-surface-solid);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.35;
      white-space: normal;
      overflow-wrap: anywhere;
      box-shadow: var(--sw-shadow-2);
      pointer-events: none;
    }
    @media (max-width: 767px) {
      .grid {
        gap: 8px;
      }
      /* a safe default cap on phones so auto layout never crams tiny tiles - but an explicit column
         choice (owner round 4, 1.7) is a deliberate override and wins even here. */
      .grid:not([data-wall-cols-manual]) {
        grid-template-columns: repeat(min(var(--cols), 2), minmax(0, 1fr));
      }
    }
    /* R5-LIVE-297 (the HOMEFABLE method on the wall, the grid and its sizing untouched): the tile count is a real segmented control -
       32 px keys, 13 px bold numerals, the chosen count a filled accent key that reads from across the room; hover tints only under a
       fine pointer and a key sinks on pointer-down; a camera that is down is a filled field at full strength (sw-camera-tile), not
       dimmed; the wall-settings rows are wells, not outlined boxes; the phone's kiosk button is a raised key */
    .layouts button {
      font-variant-numeric: tabular-nums;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      transition: background-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .layouts button.on {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      box-shadow: var(--sw-shadow-primary);
    }
    .layouts button:hover:not(.on) {
      color: var(--sw-text-2);
      background: transparent;
    }
    @media (hover: hover) and (pointer: fine) {
      .layouts button:hover:not(.on) {
        color: var(--sw-heading);
        background: var(--sw-surface);
      }
    }
    .layouts button:active {
      transform: scale(var(--sw-press-scale, 0.94));
    }
    .grid sw-camera-tile[state='offline'],
    .grid sw-camera-tile[state='unknown'] {
      opacity: 1;
    }
    .settings-row {
      border-color: transparent;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    .settings-name {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .pbar .kiosk {
      border-color: var(--sw-border);
      color: var(--sw-heading);
      box-shadow: var(--sw-shadow-1);
      transition: transform var(--sw-t-press) var(--sw-ease-out), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    .pbar .kiosk:active {
      transform: scale(var(--sw-press-scale, 0.95));
      box-shadow: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .layouts button:active,
      .pbar .kiosk:active,
      .pbar[data-mode='icons'] .ikey:active {
        transform: none;
      }
    }
    /* R5-LIVE-297 Fable pass: the tile-count tray is a RAISED control (surface, the first shadow, 36 px keys, 15 px / 800 numerals)
       instead of a flat surface-3 tray; the tile grid breathes 14 px; the settings rows are wells with a 15 px name */
    .layouts {
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      border-radius: var(--sw-r-lg);
      padding: 4px;
      gap: 2px;
    }
    .layouts button {
      min-inline-size: 36px;
      block-size: 36px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-md);
      font-weight: 800;
      letter-spacing: -0.01em;
      color: var(--sw-text);
    }
    @media (hover: hover) and (pointer: fine) {
      .layouts button:hover:not(.on) {
        background: var(--sw-surface-2);
      }
    }
    @media (min-width: 768px) {
      .grid {
        gap: var(--sw-s-2); /* CAMWALL-SCALE-2590: was 14 px (keep in step with WALL_GAP) */
      }
    }
    .settings-row {
      padding: 10px 12px;
    }
    /* ---- CAMWALL-SCALE-2590 (owner 08.12): one slim toolbar row, the pager, the full-wall mode ---- */
    /* the pager: the same raised tray as the old tile-count row, a 36 px key at each end and "עמוד x מתוך y" between them */
    .pager {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) / 2);
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
    }
    .pager .pg {
      display: grid;
      place-items: center;
      inline-size: var(--sw-touch);
      block-size: var(--sw-touch);
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      color: var(--sw-heading);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .pager .pg:hover {
        background: var(--sw-surface-2);
      }
    }
    .pager .pg:active {
      transform: scale(var(--sw-press-scale, 0.94));
    }
    .pager .pg:focus-visible,
    .tbkey:focus-visible,
    .fullbar button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .pager .pgtext {
      min-inline-size: calc(var(--sw-s-10) * 2.3);
      padding-inline: calc(var(--sw-s-1) * 1.5);
      text-align: center;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    /* the phone: the pager is its own row under the grid (the phone's toolbar is one row of keys already) */
    .pager[data-place='below'] {
      align-self: center;
    }
    .pager[data-place='below'] .pg {
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    }
    /* CAMWALL-SCALE-2590 part 2: the camera search of the desktop toolbar - short, it grows a little while in use */
    sw-field.wsearch {
      inline-size: calc(var(--sw-s-10) * 3.75);
      transition: inline-size var(--sw-t-fast) var(--sw-ease);
    }
    sw-field.wsearch:focus-within {
      inline-size: calc(var(--sw-s-10) * 5);
    }
    /* the full-wall key and the kiosk key of the desktop toolbar: 40 px icon keys */
    .tbkey {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-10);
      block-size: var(--sw-s-10);
      padding: 0;
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-heading);
      box-shadow: var(--sw-shadow-1);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: transform var(--sw-t-press) var(--sw-ease-out), background-color var(--sw-t-fast) var(--sw-ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .tbkey:hover {
        background: var(--sw-surface-2);
      }
    }
    .tbkey:active {
      transform: scale(var(--sw-press-scale, 0.95));
    }
    /* a wall of several pages takes the horizontal swipe itself (the page still scrolls vertically on a phone) */
    .grid[data-paged] {
      touch-action: pan-y;
    }
    /* the full-wall mode: the wall covers the window (and the screen when the browser grants full screen), dark like the kiosk */
    :host([data-full]) {
      position: fixed;
      inset: 0;
      z-index: calc(var(--sw-z-modal) - 1);
      background: var(--sw-video-bg);
    }
    .full {
      position: relative;
      box-sizing: border-box;
      block-size: 100%;
      padding: var(--sw-s-2); /* FULL_PAD */
      display: flex;
      flex-direction: column;
    }
    .full .note {
      display: none;
    }
    .fullbar {
      position: absolute;
      inset-block-end: calc(var(--sw-s-1) * 3.5);
      inset-inline: 0;
      margin-inline: auto;
      inline-size: max-content;
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-video-bg) 78%, transparent);
      color: var(--sw-on-video);
      box-shadow: var(--sw-shadow-2);
      opacity: 0.6;
      transition: opacity var(--sw-t-fast) var(--sw-ease);
      z-index: 2;
    }
    .fullbar:hover,
    .fullbar:focus-within {
      opacity: 1;
    }
    .fullbar button {
      display: grid;
      place-items: center;
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .fullbar button:hover {
        background: var(--sw-video-hover);
      }
    }
    .fullbar .pgtext {
      padding-inline: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    @media (prefers-reduced-motion: reduce) {
      .pager .pg:active,
      .tbkey:active {
        transform: none;
      }
    }
    /* ---- CAMWALL-ONE-ROW-2600 (owner 09.12): the desktop / tablet toolbar on the title's row, compact. The pills are the small dropdown
       size (38 px drawn; the hit box stays the 44 px touch target - sw-dropdown / sw-field), the keys and the pager 38 px, every control
       sized by its own label (no 180 px floor) and never stretched; the search alone is elastic - it gives up its width (down to 120 px)
       before anything wraps. One ring per control: nothing here draws a frame around another. ---- */
    @media (min-width: 768px) {
      .tb {
        flex: none;
      }
      sw-field.tb[capsule] {
        min-inline-size: 0;
      }
      sw-field.tb.wsearch {
        flex: 1 1 calc(var(--sw-s-10) * 3);
        inline-size: auto;
        min-inline-size: calc(var(--sw-s-10) * 3);
        max-inline-size: calc(var(--sw-s-10) * 4.5);
      }
      sw-field.tb.wsearch:focus-within {
        inline-size: auto;
        max-inline-size: calc(var(--sw-s-10) * 5.5);
      }
      .pager.tb {
        padding: 0;
      }
      /* REVIEW-2600C M4: the full-wall key, the kiosk key and the pager arrows are DRAWN 38 px (--_key, the ::before) inside a hit box
         of the touch target (--_hit: the installation's desktop touch size, 44 px by default; always 44 px under a coarse pointer - the
         wall tablet, an iPad), as the small capsules draw their pill inside a 44 px select. Before, they were real 38 x 38 buttons 6-8 px
         apart. The negative margin keeps the layout footprint at 38 px, so the one-row fit and the row's height are unchanged; the hit
         boxes of two neighbours still do not meet (the actions' gap is wider than the 2 x 3 px they grow). */
      .tbkey,
      .pager.tb .pg {
        --_key: calc(var(--sw-s-10) - var(--sw-s-1) / 2);
        --_hit: max(var(--sw-touch-desktop), var(--_key));
        position: relative;
        isolation: isolate;
        inline-size: var(--_hit);
        block-size: var(--_hit);
        margin: calc((var(--_key) - var(--_hit)) / 2);
        border: 0;
        border-radius: var(--sw-r-md);
        background: transparent;
        box-shadow: none;
      }
      .tbkey::before,
      .pager.tb .pg::before {
        content: '';
        position: absolute;
        z-index: -1;
        inset: calc((var(--_hit) - var(--_key)) / 2);
        box-sizing: border-box;
        border-radius: var(--sw-r-md);
        pointer-events: none;
        transition: background-color var(--sw-t-fast) var(--sw-ease);
      }
      .tbkey::before {
        border: thin solid var(--sw-border);
        background: var(--sw-surface);
        box-shadow: var(--sw-shadow-1);
      }
      /* the keyboard ring sits on the drawn key, not on the larger hit box */
      .tbkey:focus-visible,
      .pager.tb .pg:focus-visible {
        outline: none;
      }
      .tbkey:focus-visible::before,
      .pager.tb .pg:focus-visible::before {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
    }
    @media (min-width: 768px) and (pointer: coarse) {
      .tbkey,
      .pager.tb .pg {
        --_hit: max(var(--sw-check-touch), var(--_key));
      }
    }
    @media (min-width: 768px) and (hover: hover) and (pointer: fine) {
      .tbkey:hover,
      .pager.tb .pg:hover {
        background: transparent;
      }
      .tbkey:hover::before,
      .pager.tb .pg:hover::before {
        background: var(--sw-surface-2);
      }
    }
  `, bubbleChrome];

  /** Owner round 3 (2.5): columns chosen by hand for the wall (0 = best fit); kept per browser. */
  @state() private colsOverride = (() => { try { return Number(localStorage.getItem('sw.wall.cols') ?? 0) || 0; } catch { return 0; } })();

  private setCols(n: number) {
    this.colsOverride = n;
    try {
      localStorage.setItem('sw.wall.cols', String(n));
    } catch {
      /* private mode */
    }
  }

  /** WALL-PHONE-TOOLBAR-2401: the full name of the key a finger rests on (the long-press bubble), '' = none. */
  @state() private keyHintText = '';
  private hintTimer = 0;
  private hintHideTimer = 0;
  /** the key whose name the current press showed: the release that ends that press does not also open it */
  private hintKey: Element | null = null;
  private hintStart: { x: number; y: number } | null = null;

  /** The installation's choice for the phone toolbar (ui.wall_phone_bar): one row of icon keys (default) or two rows of full labels. */
  private get phoneBarMode(): WallPhoneBarMode {
    return wallPhoneBarMode(this.settings?.['ui.wall_phone_bar']);
  }

  private keyOf(e: Event): Element | null {
    return (e.target as Element | null)?.closest?.('[data-wall-key]') ?? null;
  }

  private onKeyPress = (e: PointerEvent) => {
    this.hintKey = null;
    window.clearTimeout(this.hintTimer);
    const key = this.keyOf(e);
    if (!key) return;
    this.hintStart = { x: e.clientX, y: e.clientY };
    this.hintTimer = window.setTimeout(() => {
      this.hintKey = key;
      this.keyHintText = key.getAttribute('data-hint') ?? '';
      window.clearTimeout(this.hintHideTimer);
      this.hintHideTimer = window.setTimeout(() => (this.keyHintText = ''), KEY_HINT_SHOW_MS);
    }, KEY_HINT_PRESS_MS);
  };

  private onKeyMove = (e: PointerEvent) => {
    if (this.hintStart && Math.hypot(e.clientX - this.hintStart.x, e.clientY - this.hintStart.y) > KEY_HINT_MOVE_PX) this.onKeyRelease();
  };

  private onKeyRelease = () => {
    window.clearTimeout(this.hintTimer);
    this.hintStart = null;
  };

  /** capture phase: a long press only shows the name - its release does not also open the control under the finger */
  private onKeyClick = {
    handleEvent: (e: Event) => {
      if (this.hintKey && this.keyOf(e) === this.hintKey) {
        e.preventDefault();
        e.stopPropagation();
      }
      this.hintKey = null;
    },
    capture: true,
  };

  /** a long press on a key is the name, not the phone's text-selection / context menu */
  private onKeyMenu = (e: Event) => {
    if (this.keyOf(e)) e.preventDefault();
  };

  /** The room the grid has: its width and the height left under it in the window (0 until measured). */
  @state() private box = { w: 0, h: 0 };
  private ro: ResizeObserver | undefined;

  private measure = () => {
    const g = this.renderRoot.querySelector<HTMLElement>('.grid');
    if (!g) return;
    const w = Math.round(g.clientWidth);
    const gridBox = g.getBoundingClientRect();
    // T018 re-review: the space BELOW the grid (the column-count picker row, the camera-count/profile status
    // line) is measured from the actual DOM instead of guessed as a fixed constant. A fixed guess (the
    // previous "- 56") does not depend on current grid height, so it is stable across renders - but a real
    // camera-count line can be one line or wrap to two depending on locale/width, and a fixed guess that is
    // even a little too small was previously invisible: the tile-height budget normally has width, not
    // height, as its binding constraint, so unused height slack silently absorbed the gap. Sizing tiles to fill
    // the height budget exactly (T018; e.g. several rows of wide spanned tiles) can saturate that budget and
    // turn a previously-invisible undercount into a real, measurable scrollable overflow (see
    // tests/evidence-owner-round11.spec.ts's "four span-3 tiles" case). `reserveBelow` is the actual distance
    // from the grid's own current bottom to the bottom of the last thing rendered after it - independent of
    // the grid's own height, since siblings and the flex gaps between them do not reflow when the grid resizes.
    // Review 08.12: an absolutely / fixed placed sibling (the full wall's floating bar) lies OVER the grid, not under it - skipped.
    const after: { bottom: number; position: string }[] = [];
    for (let el = g.nextElementSibling as HTMLElement | null; el; el = el.nextElementSibling as HTMLElement | null) {
      after.push({ bottom: el.getBoundingClientRect().bottom, position: getComputedStyle(el).position });
    }
    const below = reserveBelow(gridBox.bottom, after);
    // sw-page's own static padding-block-end (src/components/sw-page.ts) - a fixed, known constant, not a guess about content that can
    // vary; the full-wall mode has no sw-page, only its own padding (CAMWALL-SCALE-2590)
    const hostBottomPad = this.full ? FULL_PAD : 24;
    const h = Math.round(window.innerHeight - gridBox.top - below - hostBottomPad);
    if (w !== this.box.w || h !== this.box.h) this.box = { w, h };
  };

  /** Columns and tile width that make the tiles biggest inside w × h; null when not measured. `spans` is
   * one grid_col_span per shown camera (plain 1 for every tile before T091).
   *
   * Layout model (restored from 0.1.100 after the owner's 2026-09-27 report on 0.1.101): every ROW of the wall
   * is one tile tall. A span-N camera is N columns wide at that same row height - a wide strip, not a taller
   * "hero" tile. 0.1.101 had instead kept every tile at 16:9 and let a spanned tile grow taller with its width;
   * that removed the bands beside the picture, but it also made each row holding a spanned camera about twice as
   * tall as its neighbours (large holes under the plain tiles), shrank the whole wall into the middle of the
   * screen and changed the column count the fit picks - every camera moved. The owner rejected that: the
   * arrangement should stay as it was, and only the picture inside the wide tile should run edge to edge. That
   * part is done where the tile is rendered (`fit="fill"` for a spanned tile - see renderApi()), not by
   * reshaping the tile.
   *
   * With every row the same height, the height budget is simply `rows` rows of `tile*9/16` plus the gaps; the
   * row COUNT stays exact (simulateStrictRows(): the saved-order row placement the grid really uses, gaps at row
   * ends included - not the ideal-packing `Math.ceil(sum/cols)` estimate, which undercounts spans like
   * [3,3,3,3] at 4 columns - T018 re-review). The automatic search and a manual column choice both size tiles
   * through the same fitTile(). */
  private bestFit(spans: number[], fill = false): { cols: number; tile: number; tileH: number } | null {
    // CAMWALL-FILL-2620 (lead decision 10.12): the largest tile for the grid's real width and height; an even split only among the layouts
    // within about 5 % of that tile's area (wall-grid.ts chooseAutoCols); `fill` = "מילוי המסך באריחים" (the tiles take their cells)
    return chooseAutoCols(spans, this.box.w, this.box.h, wallGap(), fill);
  }

  /** The widest a span-1 column can be at `cols` columns so the wall fits inside w × h (any `h` <= 120 px, including
   * a not-yet-measured 0, means no height limit - width alone decides; bestFit() already returns null for h < 120
   * before searching, so in practice only the manual-column path reaches this with a tiny or unmeasured `h`).
   * Shared by the automatic search (bestFit) and a manual column choice, so both size tiles identically. */
  private fitTile(spans: number[], cols: number, w: number, h: number, fill = false): { w: number; h: number } {
    return tileBox(spans, cols, w, h, wallGap(), fill);
  }

  /** CAMWALL-FILL-2620: "מילוי המסך באריחים" (ui.wall_fill_screen, on by default) applies to the desktop / tablet wall (768 px and up) only -
   * the phone's grid and the kiosk keep their tiles. */
  private get fillScreen(): boolean {
    return window.innerWidth >= 768 && wallFillScreen(this.settings?.['ui.wall_fill_screen']);
  }

  /** CAMWALL-FILL-2620 (owner 10.12, "אי אפשר לבחור ביותר מ־48 מצלמות במסך"): the page maximum ("all cameras" pages by it, unchanged) and
   * the largest per-page choice - 56 / 64 while the page's live budget (the footer's "מכסת זרמים") covers them (wall-paging.ts wallPageMax). */
  private get pageLimits(): { max: number; extraMax: number } {
    const remoteCap = remoteVideo() ? Number(this.settings?.['remote.max_live_streams'] ?? 16) : null;
    const channelCap = effectiveLiveCap(this.settings?.['media.max_live_sessions'] ?? 16, remoteCap);
    return wallPageMax(this.settings?.['ui.wall_layout_max'], channelCap, this.settings?.['media.wall_live_per_page'], this.settings?.['media.wall_stills_above']);
  }

  protected willUpdate(changed: Map<PropertyKey, unknown>) {
    this.toggleAttribute('data-full', this.full); // CAMWALL-SCALE-2590: the host covers the window in the full-wall mode
    if (changed.has('cameras') && changed.get('cameras') !== undefined) this.setPage(0); // another selection from the map starts on its first page
    if (changed.has('savedView')) {
      if (changed.get('savedView') !== undefined) this.setPage(0);
      this.viewChoice = 0;
      void this.loadView();
    }
  }

  /** CAMWALL-SCALE-2590: the saved view named by the address, read from the server (own and shared views, the cameras this user sees). */
  /** Review 08.12: a read that FAILED (server busy, network) is not "not found" - what is shown stays (the loading panel at first) and the
   * view is read again after 2, 4, 8 ... s; the cameras poll re-reads it too (`again`), so an edited or deleted view follows. */
  private async loadView(again = false) {
    const id = this.savedView;
    window.clearTimeout(this.viewRetry);
    if (!again) {
      this.viewMissing = false;
      this.viewTries = 0;
    }
    if (!id || !isApi()) {
      this.viewCams = null;
      return;
    }
    try {
      const v = (await listViews()).views.find((x) => x.id === id);
      if (this.savedView !== id || !this.isConnected) return;
      this.viewTries = 0;
      const next = v ? { name: v.name, cameras: v.cameras, cols: v.cols, rows: v.rows } : null;
      if (JSON.stringify(next) !== JSON.stringify(this.viewCams)) this.viewCams = next;
      this.viewMissing = !v;
    } catch {
      if (this.savedView !== id || !this.isConnected) return;
      this.viewRetry = window.setTimeout(() => void this.loadView(true), viewRetryMs(this.viewTries++));
    }
  }

  private viewRetry = 0;
  private viewTries = 0;

  /** Review 08.12: an explicit selection (a map selection, a saved view) is not narrowed by the recorder / area this browser keeps for the
   * whole wall - those controls leave the toolbar there; only the name search applies. */
  private get explicit(): boolean {
    return !!this.cameras || !!this.savedView;
  }

  private get filter(): WallFilter {
    if (this.explicit) return { recorder: '', area: '', query: this.query };
    return { recorder: this.recorderFilter, area: this.areaFilter, query: this.query };
  }

  /** The ids an explicit selection names: the map's (in the address) or the saved view's (from the server); [] = the whole wall. */
  private get picked(): string[] {
    if (this.cameras) return this.cameras.split(',').filter(Boolean);
    return this.savedView ? this.viewCams?.cameras ?? [] : [];
  }

  /** The wall's cameras after the filter: a map selection in the wall's order, a saved view in its own order (both show a camera hidden
   * in the wall), else the wall's arrangement. */
  private filteredPool(): Camera[] | null {
    if (!this.cams) return null;
    const picked = this.picked;
    const cams = filterWallCameras(this.cams, this.filter);
    if (!picked.length) return wallCameras(cams);
    if (this.cameras) return cams.filter((c) => picked.includes(c.id));
    const byId = new Map(cams.map((c) => [c.id, c]));
    return picked.map((id) => byId.get(id)).filter((c): c is Camera => !!c);
  }

  private setArea(id: string) {
    this.areaFilter = id;
    this.setPage(0);
    try {
      localStorage.setItem('sw.wall.area', id);
    } catch {
      /* private mode */
    }
  }

  private setQuery(q: string) {
    if (q === this.query) return;
    this.query = q.slice(0, 80);
    this.setPage(0);
  }

  /** Review 08.12: typing re-filters and re-pages after a pause (SEARCH_DEBOUNCE_MS), not on every key; the clear key is at once. */
  private typedQuery = debounced<string>((q) => this.setQuery(q), SEARCH_DEBOUNCE_MS);

  private clearFilter() {
    this.typedQuery.cancel();
    this.query = '';
    this.setPage(0);
    if (this.explicit) return; // the whole wall's recorder / area stay as this browser keeps them
    this.setRecorder('');
    this.setArea('');
  }

  updated() {
    this.measure();
    this.observeTiles();
    this.reallocate();
  }

  /** The nearest scrolling ancestor (through shadow roots): the IntersectionObserver's margin only widens a scroller
   * that IS the root - a page that scrolls inside `main` needs that element as the root, or the margin does nothing. */
  private scrollRoot(): Element | null {
    let el: Node | null = this;
    while (el) {
      const parent: Node | null = (el as Element).parentElement ?? ((el.getRootNode() as ShadowRoot).host ?? null);
      if (!parent || !(parent instanceof Element)) return null;
      const oy = getComputedStyle(parent).overflowY;
      if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') return parent;
      el = parent;
    }
    return null;
  }

  /** Start observing the tiles: in view (with one tile of margin) = wanted; out of view for RELEASE_MS = released. */
  private observeTiles() {
    if (!this.cams || typeof IntersectionObserver === 'undefined') return;
    const tiles = Array.from(this.renderRoot.querySelectorAll<HTMLElement>('sw-camera-tile[data-cam]'));
    if (!tiles.length) return;
    const margin = Math.round(tiles[0].getBoundingClientRect().height) || 180;
    // CAMWALL-SCALE-2590: in the full-wall mode the host is position: fixed - it leaves the page scroller's containing block, so an observer
    // rooted on that scroller reports no tile as visible (every tile fell back to a still). The viewport is the root there.
    if (!this.io || Math.abs(margin - this.ioMargin) > 40 || this.ioFull !== this.full) {
      this.io?.disconnect();
      this.observed = new WeakSet();
      this.ioMargin = margin;
      this.ioFull = this.full;
      this.io = new IntersectionObserver((entries) => this.onIntersect(entries), { root: this.full ? null : this.scrollRoot(), rootMargin: `${margin}px 0px ${margin}px 0px` });
    }
    for (const t of tiles) {
      if (this.observed.has(t)) continue;
      this.observed.add(t);
      this.io.observe(t);
    }
  }

  private onIntersect(entries: IntersectionObserverEntry[]) {
    for (const e of entries) {
      const id = (e.target as HTMLElement).dataset.cam;
      if (!id) continue;
      const timer = this.graceTimers.get(id);
      if (e.isIntersecting) this.inView.add(id);
      else this.inView.delete(id);
      if (e.isIntersecting) {
        if (timer !== undefined) window.clearTimeout(timer);
        this.graceTimers.delete(id);
        this.wanted.add(id);
      } else if (this.wanted.has(id) && timer === undefined) {
        // left the view: the stream is released after RELEASE_MS (a quick scroll back keeps it)
        this.graceTimers.set(id, window.setTimeout(() => {
          this.graceTimers.delete(id);
          this.wanted.delete(id);
          this.reallocate();
        }, RELEASE_MS));
      }
    }
    this.reallocate();
  }

  /** The wall's live set from the budget and what is wanted; an unchanged set costs no render. Without an
   * IntersectionObserver (very old webviews) the first tiles within the budget stream, as before. */
  private reallocate() {
    if (!this.cams) return;
    // an id that is no longer on the wall (another selection, a count change) must not keep a slot or a wish
    const onWall = new Set(this.liveOrder);
    for (const id of [...this.wanted]) if (!onWall.has(id)) this.wanted.delete(id);
    const cap = Math.min(this.liveCap, this.ceiling ?? this.liveCap);
    const wanted = new Set([...this.wanted].filter((id) => !this.refused.has(id)));
    const next = typeof IntersectionObserver === 'undefined'
      ? new Set(this.liveOrder.filter((id) => !this.refused.has(id)).slice(0, cap))
      : allocateLive(this.liveOrder, wanted, this.liveSet, cap);
    if (!sameSet(next, this.liveSet)) this.liveSet = next;
  }

  /** N1: the relay refused this tile's stream for the remote cap (player-status code `remote_live_cap`). */
  private onPlayerStatus(e: Event) {
    const d = (e as CustomEvent<{ code?: string }>).detail;
    if (d?.code !== 'remote_live_cap') return;
    const el = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.cam) as HTMLElement | undefined;
    const id = el?.dataset.cam;
    if (!id || this.refused.has(id)) return;
    // what really streams now: the live set without this tile (a tile refused earlier already left the set)
    this.ceiling = Math.min(this.ceiling ?? Infinity, Math.max(1, this.liveSet.size - (this.liveSet.has(id) ? 1 : 0)));
    this.refused.set(id, window.setTimeout(() => {
      this.refused.delete(id);
      if (!this.refused.size) this.ceiling = undefined; // try the full budget again
      this.reallocate();
    }, REFUSED_MS));
    this.reallocate();
  }

  /** (Re)start the snapshots' refresh with the period the settings give (called again once they are read). */
  private restartSnapTimer() {
    if (!this.isConnected) return; // 06:LW-1: never armed for an element that left the page
    this.poller.every('snap', snapshotRefreshMs(Number(this.settings?.['snapshots.max_age_s'] ?? 60)), () => this.stills.tick(this.pageIds));
  }

  /** The stream the wall plays: this device's choice, else the installation's (`remote.wall_profile` on the remote
   * channel, `media.wall_profile` on LAN / Ingress - unchanged there). */
  private wallProfile(): 'sub' | 'main' {
    return this.stream !== 'auto' ? this.stream : this.defaultProfile();
  }

  /** The installation's choice for this channel (what "ברירת מחדל" follows). */
  private defaultProfile(): 'sub' | 'main' {
    if (remoteVideo()) return this.settings?.['remote.wall_profile'] === 'main' ? 'main' : 'sub';
    return this.settings?.['media.wall_profile'] ?? 'sub';
  }

  /** 'auto' (ברירת מחדל) forgets this device's choice and follows the installation setting again. */
  private setQuality(value: string) {
    this.stream = value === 'main' ? 'main' : value === 'sub' ? 'sub' : 'auto';
    try {
      if (this.stream === 'auto') localStorage.removeItem(WALL_STREAM_KEY);
      else localStorage.setItem(WALL_STREAM_KEY, this.stream);
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
  }

  /** UI round 1c: "סידור הקיר" (order and column widths) is entered from the user menu (shell/screen-edit.ts), not from a
   * button in the page - for who may manage the cameras (the same check the button had). */
  private offScreenEdit: (() => void) | null = null;

  connectedCallback() {
    super.connectedCallback();
    // CR-FE-NITS-2442 (06:TIMER-1): the size watch is armed where disconnectedCallback drops it (was firstUpdated, which runs once
    // in an element's life: a wall attached again was no longer measured on a size change)
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(this);
    window.addEventListener('resize', this.measure);
    window.addEventListener('keydown', this.onKeyDown); // CAMWALL-SCALE-2590: the page keys
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.offScreenEdit = registerScreenEdit({ id: 'wall-arrange', label: tr('סידור הקיר'), icon: 'grid', can: () => isApi() && this.canManage && !!this.cams?.length && !phoneRestricted('wall_arrange'), run: () => this.openSettings() }); // hidden on a phone with the option "הסתרת סידור קיר המצלמות בנייד" (UX guard, not security)
    void this.load();
    this.poller.every('poster', 60_000, () => {
      this.posterBust = Date.now();
    });
    // MEDIUM-REST-2540 (SCR-26): the wall stays open for days - a camera back online gets its player without a reload (not while the
    // arrangement dialog is open: it works on the list it was opened with)
    this.poller.every('cameras', CAMERA_REFRESH_MS, () => this.refreshCameras(), { when: () => this.cams !== null && !this.editingRows });
    this.restartSnapTimer();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.offScreenEdit?.();
    this.offScreenEdit = null;
    this.poller.cancel('poster');
    this.poller.cancel('snap');
    this.poller.cancel('cameras');
    this.typedQuery.cancel();
    this.stills.cancel();
    window.clearTimeout(this.viewRetry);
    this.io?.disconnect();
    this.io = undefined;
    this.ioMargin = -1;
    this.observed = new WeakSet();
    for (const t of this.graceTimers.values()) window.clearTimeout(t);
    this.graceTimers.clear();
    for (const t of this.refused.values()) window.clearTimeout(t);
    this.refused.clear();
    this.ceiling = undefined;
    this.inView.clear();
    this.wanted.clear();
    this.ro?.disconnect();
    this.ro = undefined;
    window.removeEventListener('resize', this.measure);
    window.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    if (this.full) this.full = false; // a wall that left the page is not in the full-wall mode when it comes back
    this.swipeFrom = null;
    window.clearTimeout(this.hintTimer);
    window.clearTimeout(this.hintHideTimer);
    this.keyHintText = '';
    this.hintKey = null;
  }

  /** The per-page count in force: a saved view's own (viewCount), else this browser's choice. */
  private get perPage(): number {
    return this.savedView ? viewCount(this.viewChoice, this.viewCams?.cols ?? 0, this.viewCams?.rows ?? 0) : this.count;
  }

  /** The per-page picker: on a saved view it changes that view's paging for this visit only (the browser's own count is left alone). */
  private pickCount(n: number) {
    if (!this.savedView) return this.setCount(n);
    this.viewChoice = n;
    this.setPage(0);
  }

  /** The layout the wall opens with: this browser's last choice, else the owner's default (הגדרות › כללי). */
  private setCount(n: number) {
    this.count = n;
    this.setPage(0);
    try {
      localStorage.setItem(COUNT_KEY, storeCount(n));
    } catch {
      /* private mode */
    }
  }

  private async load() {
    if (!isApi()) return;
    try {
      const [list, settings] = await Promise.all([listCameras(), productSettings()]);
      if (!this.isConnected) return; // 06:LW-1: the wall left the page while the read was pending - nothing to draw, no timer to arm
      this.error = ''; // N6: a stale error panel must not linger once a retry actually succeeds
      this.allCams = list.cameras;
      this.cams = list.cameras.filter((c) => c.enabled && c.recorder_enabled !== false); // CR-024: a disabled recorder leaves the wall at once
      this.recorders = list.recorders ?? [];
      if (this.recorderFilter && !this.recorders.some((r) => r.id === this.recorderFilter)) this.recorderFilter = '';
      this.floors = list.floors ?? [];
      if (this.areaFilter && !this.floors.some((f) => f.id === this.areaFilter)) {
        this.areaFilter = '';
        this.setPage(0); // review 08.12: the page index belonged to the narrower list
      }
      this.canManage = list.can_sync;
      this.settings = settings;
      this.restartSnapTimer();
      let stored = 0;
      try {
        stored = parseStoredCount(localStorage.getItem(COUNT_KEY));
      } catch {
        /* private mode */
      }
      const pick = stored || parseStoredCount(String(settings['ui.wall_count'] ?? ''));
      if (pick) this.count = pick;
    } catch (err) {
      this.error = describeError(err);
    }
  }

  /** SCR-26: re-read the camera list and merge it by id (an unchanged camera keeps its object: its tile and stream are left alone). Only
   * the list - the layout, the count and the settings stay as the person has them. A failed read keeps what is shown. */
  private async refreshCameras(): Promise<void> {
    if (!isApi()) return;
    try {
      const list = await listCameras();
      if (!this.isConnected || this.editingRows) return;
      this.allCams = list.cameras;
      this.cams = mergeById(this.cams, list.cameras.filter((c) => c.enabled && c.recorder_enabled !== false));
      this.recorders = mergeById(this.recorders, list.recorders ?? []);
      if (this.recorderFilter && !this.recorders.some((r) => r.id === this.recorderFilter)) this.recorderFilter = '';
      this.floors = mergeById(this.floors, list.floors ?? []); // review 08.12: an area added / renamed since the wall opened
      if (this.areaFilter && !this.floors.some((f) => f.id === this.areaFilter)) {
        this.areaFilter = '';
        this.setPage(0);
      }
      this.canManage = list.can_sync;
    } catch {
      /* the next tick tries again */
    }
    if (this.savedView) void this.loadView(true);
  }

  /** Opens the grid-layout settings dialog: one row per camera, in the current sort_order (the backend already
   * sorts `this.cams` this way - see cameras.py ORDER BY sort_order, channel), snapshotting the original
   * sort_order / grid_col_span so save() only PATCHes what actually changed. */
  private openSettings() {
    const cams = this.cams ?? [];
    this.editingOriginal = originalsOf(cams);
    this.editingRows = rowsFromCameras(cams); // the cameras shown in the wall first, the hidden ones ("לא להציג") after them
    this.dialogError = '';
  }

  /** N3: sw-dialog closes itself (Escape, backdrop click, the (X)) before this handler ever runs, so while a
   * save is in flight we cannot intercept the close - only reopen the very same element right back up, or a
   * save failure could be silently dropped along with the dialog. */
  private closeSettings(ev?: Event) {
    if (this.dialogBusy) {
      const dlg = ev?.currentTarget as (HTMLElement & { open?: boolean }) | undefined;
      if (dlg) dlg.open = true;
      return;
    }
    this.editingRows = null;
    this.dialogError = '';
  }

  private moveRow(index: number, dir: -1 | 1) {
    if (this.editingRows) this.editingRows = moveLayoutRow(this.editingRows, index, dir);
  }

  private setSpan(index: number, span: number) {
    if (this.editingRows) this.editingRows = setRowSpan(this.editingRows, index, span);
  }

  /** "לא להציג": the row moves to / from the hidden group at the end of the list (wall-arrangement.ts). */
  private setHidden(index: number, hidden: boolean) {
    if (this.editingRows) this.editingRows = setRowHidden(this.editingRows, index, hidden);
  }

  /** Only the cameras that actually changed - new position (0..N-1 from the row order) or column span - are
   * PATCHed; on failure the dialog stays open with the owner's edits intact (T091).
   *
   * S2: the dialog only lists enabled/visible cameras (`this.cams`), so renumbering just those to 0..N-1 would
   * collide with a disabled or hidden camera that kept its old (often much larger, channel-derived) sort_order -
   * it would land in an arbitrary middle position everywhere sort_order is read, and jump again on re-enable.
   * Every OTHER camera the caller can see (`this.allCams`, already fetched by load() - listCameras() returns
   * disabled ones too, only filtered by visibility) is renumbered right after the dialog's own rows, in its
   * current relative order, so nothing collides. */
  private async saveSettings() {
    const rows = this.editingRows;
    if (!rows) return;
    this.dialogBusy = true;
    this.dialogError = '';
    try {
      const patches = buildPatches(rows, this.editingOriginal, this.allCams);
      await Promise.all(patches.map((p) => updateCamera(p.id, p.body)));
      this.editingRows = null;
      await this.load();
    } catch (err) {
      this.dialogError = describeError(err);
      // S3: Promise.all does not roll back the PATCHes that DID land before one failed (no bulk transaction
      // here) - reload in the background so the screen's own data reflects reality even though the dialog
      // (with the owner's pending edits) stays open; a later Cancel must not show falsely-stale data.
      await this.load();
    } finally {
      this.dialogBusy = false;
    }
  }

  private renderSettingsDialog() {
    const rows = this.editingRows;
    if (!rows) return nothing;
    const spanOptions = [
      { v: 1, label: tr('1 עמודה') },
      { v: 2, label: tr('2 עמודות') },
      { v: 3, label: tr('3 עמודות') },
      { v: 4, label: tr('4 עמודות') },
    ];
    return html`<sw-dialog open heading=${tr('סידור הקיר')} subheading=${tr('סדר הופעה של המצלמות ורוחב אריח בעמודות (למצלמות פנורמיות)')} data-wall-settings-dialog @close=${(ev: Event) => this.closeSettings(ev)}>
      <div class="settings-rows" data-wall-settings-rows>
        ${repeat(
          rows,
          (row) => row.id, // keyed: a row that moves takes its own checkbox and width select with it
          (row, i) => html`<div class="settings-row ${row.hidden ? 'is-hidden' : ''}" data-wall-settings-row=${row.id} ?data-wall-row-hidden=${row.hidden}>
            <label class="settings-show"><sw-toggle size="sm" labelHidden in-label label=${tr('מוצגת')} data-wall-show=${row.id} .checked=${!row.hidden} @change=${(ev: Event) => this.setHidden(i, !toggled(ev))}></sw-toggle>${tr('מוצגת')}</label>
            <div class="settings-move">
              <button data-wall-move-up=${row.id} ?disabled=${!canMove(rows, i, -1)} @click=${() => this.moveRow(i, -1)} aria-label=${tr('הזז למעלה')}>↑</button>
              <button data-wall-move-down=${row.id} ?disabled=${!canMove(rows, i, 1)} @click=${() => this.moveRow(i, 1)} aria-label=${tr('הזז למטה')}>↓</button>
            </div>
            <div class="settings-name">${row.name}</div>
            <sw-field label=${tr('רוחב')}><select data-wall-span=${row.id} .value=${String(row.span)} @change=${(ev: Event) => this.setSpan(i, Number((ev.target as HTMLSelectElement).value))}>${spanOptions.map((o) => html`<option value=${o.v} ?selected=${o.v === row.span}>${o.label}</option>`)}</select></sw-field>
          </div>`,
        )}
      </div>
      ${this.dialogError ? html`<div class="err" data-wall-settings-error>${this.dialogError}</div>` : nothing}
      <div slot="footer">
        <sw-button variant="primary" icon="check" data-wall-settings-save ?disabled=${this.dialogBusy} @click=${() => this.saveSettings()}>${this.dialogBusy ? tr('שומר…') : tr('שמור')}</sw-button>
        <sw-button variant="ghost" ?disabled=${this.dialogBusy} @click=${() => this.closeSettings()}>${tr('ביטול')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private setRecorder(id: string) {
    this.recorderFilter = id;
    this.setPage(0);
    try {
      localStorage.setItem('sw.wall.recorder', id);
    } catch {
      /* private mode */
    }
  }

  /** CR-024: the recorder filter - only when the visible cameras span two or more recorders. */
  private recorderSelect(phone: boolean) {
    if (this.recorders.length < 2 || this.explicit) return nothing;
    return html`<sw-field slot=${phone ? '' : 'actions'} class=${phone ? '' : 'tb'} ?capsule=${this.capsuleField} dd-size=${phone ? this.tabsMode.ddSize : DESK_DD_SIZE} icon="layers">${this.recorderControl(phone)}</sw-field>`;
  }

  /** CAMWALL-SCALE-2590: the area filter - the floors of the maps the visible cameras are placed on, only with two or more. */
  private areaSelect(phone: boolean) {
    if (this.floors.length < 2 || this.explicit) return nothing;
    return html`<sw-field slot=${phone ? '' : 'actions'} class=${phone ? '' : 'tb'} ?capsule=${this.capsuleField} dd-size=${phone ? this.tabsMode.ddSize : DESK_DD_SIZE} icon="map">${this.areaControl(phone)}</sw-field>`;
  }

  private areaControl(phone: boolean, title = '') {
    return html`<select aria-label=${tr('אזור')} data-wall-area title=${title || nothing} @change=${(e: Event) => this.setArea((e.target as HTMLSelectElement).value)}>
      <option value="" ?selected=${!this.areaFilter}>${phone ? tr('כל האזורים') : tr('אזור: הכול')}</option>
      ${this.floors.map((f) => html`<option value=${f.id} ?selected=${f.id === this.areaFilter}>${f.name}</option>`)}
    </select>`;
  }

  /** CAMWALL-SCALE-2590: the name search - from SEARCH_FROM cameras on (a small site needs none); every word must appear in the name. */
  private searchField(all: number) {
    if (all < SEARCH_FROM && !this.query) return nothing;
    return html`<sw-field slot="actions" type="search" class="tb wsearch" data-wall-search placeholder=${tr('חיפוש מצלמה')} .value=${this.query}
      @input=${(e: Event) => this.typedQuery.call((e.target as HTMLElement & { value: string }).value ?? '')} @search-clear=${() => this.typedQuery.flush('')}></sw-field>`;
  }

  private recorderControl(phone: boolean, title = '') {
    return html`<select aria-label=${vt('videoCopy.recorder')} data-wall-recorder title=${title || nothing} @change=${(e: Event) => this.setRecorder((e.target as HTMLSelectElement).value)}>
      <option value="" ?selected=${!this.recorderFilter}>${phone ? tr('כל המקליטים') : tr('מקליט: הכול')}</option>
      ${this.recorders.map((r) => html`<option value=${r.id} ?selected=${r.id === this.recorderFilter}>${r.name}</option>`)}
    </select>`;
  }

  private renderApi() {
    // CAMWALL-SCALE-2590: the filter (recorder, area, name search) narrows the wall and an explicit selection alike
    const enabled = this.cams ? filterWallCameras(this.cams, this.filter) : this.cams;
    const cams = enabled ? wallCameras(enabled) : enabled; // "לא להציג" cameras are out of the wall grid, its stream budget and its footer count
    const hiddenCount = enabled && cams ? enabled.length - cams.length : 0;
    if (this.error) return html`<sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.load()}></sw-state-panel>`;
    if (this.savedView && this.viewMissing) return html`<sw-state-panel icon="camera" state="empty" heading=${tr('התצוגה השמורה לא נמצאה')} hint=${tr('ייתכן שנמחקה, או שאינה משותפת איתך.')} actionLabel=${tr('כל המצלמות')} data-wall-view-missing @action=${() => navigate('/live/wall')}></sw-state-panel>`;
    if (!cams || !enabled || (this.savedView && !this.viewCams)) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!cams.length && filterActive(this.filter) && this.cams?.length) return html`<sw-state-panel icon="camera" state="empty" heading=${tr('אין מצלמות שמתאימות לסינון')} actionLabel=${tr('נקה סינון')} data-wall-filter-empty @action=${() => this.clearFilter()}></sw-state-panel>`;
    if (!cams.length && hiddenCount) return html`<sw-state-panel icon="camera" state="empty" heading=${tr('כל המצלמות מוסתרות בקיר')} data-wall-all-hidden></sw-state-panel>`; // the arrangement dialog (user menu) brings them back
    if (!cams.length) return html`<sw-state-panel icon="camera" state="empty" heading=${tr('אין מצלמות זמינות')} hint=${tr('המצלמות מתגלות אוטומטית מהמקליט בהפעלה ובכל 10 דקות. אם הרשימה ריקה: בדקו את פרטי המקליט בהגדרות ‹ חיבורים, או הריצו סנכרון ידני; ייתכן גם שאין לך הרשאה למצלמות.')}><div style="margin-block-start:10px"><sw-button @click=${() => navigate('/system/devices')}>${tr('למצלמות')}</sw-button></div></sw-state-panel>`;
    // NVRLESS-CAMERAS-2411 (owner, 08.11): no video server - a clear notice instead of a wall of broken players
    if (!webrtcServer()) return html`<sw-state-panel icon="camera" state="empty" heading=${WEBRTC_REQUIRED_SHORT} hint=${WEBRTC_REQUIRED_TEXT} actionLabel=${WEBRTC_SETTINGS_LABEL} data-webrtc-required @action=${() => (window.location.hash = WEBRTC_SETTINGS_HREF)}></sw-state-panel>`;
    const wanted = this.picked;
    // a selection from the map or a saved view is an explicit choice: it still shows a camera hidden in the wall
    const pool = this.filteredPool() ?? [];
    // review 08.12: the search left nothing of an explicit selection - the same panel as on the whole wall, with its clear key
    if (!pool.length && filterActive(this.filter)) return html`<sw-state-panel icon="camera" state="empty" heading=${tr('אין מצלמות שמתאימות לסינון')} actionLabel=${tr('נקה סינון')} data-wall-filter-empty @action=${() => this.clearFilter()}></sw-state-panel>`;
    // CAMWALL-SCALE-2590: a page never holds more than ui.wall_layout_max tiles ("all cameras" of 120 = pages of 48); a map selection is one
    // page as before (up to the maximum), a saved view follows the per-page choice
    const { max, extraMax } = this.pageLimits;
    const n = this.cameras ? Math.min(Math.max(1, pool.length), max) : pageSize(this.perPage, pool.length, max, extraMax);
    // CAMWALL-SCALE-2590 (owner 08.12): a layout of N is N cameras a PAGE - every camera is reachable (pager, arrows, swipe); only the page
    // shown has tiles, so only its cameras stream (a page left behind closes its streams at once: its tiles leave the page)
    const paged = pageSlice(pool, n, this.page);
    const shown = paged.items;
    this.pageIds = shown.map((c) => c.id);
    this.pageInfo = { page: paged.page, pages: paged.pages, from: paged.from, to: paged.to, total: pool.length };
    // A span is capped at 4 columns server-side already (CameraPatch), clamped again here defensively.
    const spanOf = (c: Camera) => Math.max(1, Math.min(c.grid_col_span, 4));
    // the fit is worked out for a FULL page (a short last page keeps the tile size of the others: nothing jumps between pages)
    const fitSpans = shown.map(spanOf);
    if (paged.pages > 1) while (fitSpans.length < n) fitSpans.push(1);
    // owner round 4 (1.7): "עמודות" only ever adjusted `bestFit`'s own column count, so on any screen narrower
    // than 768px - or before the grid's box was first measured - bestFit never ran and the buttons did nothing.
    // Columns are chosen first (override beats auto-fit beats the static ladder); fit only sizes the tiles after.
    // B2 review fix: bestFit is fed each shown camera's column span (1 for a plain tile, more for a spanned one)
    // instead of a flat tile count. The spans are passed UNclamped on purpose: fitTile() clamps each one to the
    // column count being tried at that moment (a span-3 camera occupies 3 columns at 4 columns but only 2 at 2),
    // so a single pre-clamped list could not serve every candidate column count of the search.
    const fill = this.fillScreen;
    const autoFit = window.innerWidth >= 768 ? this.bestFit(fitSpans, fill) : null;
    const cols = this.colsOverride ? Math.min(this.colsOverride, Math.max(1, fitSpans.length)) : autoFit ? autoFit.cols : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 25 ? 5 : 6;
    // S1: below 768px without a manual override, the phone media query further caps the RENDERED grid at
    // min(cols, 2) columns (see `.grid:not([data-wall-cols-manual])` below) - a span (and the fit-sizing
    // math below, T091 re-review nit) must both use what CSS actually renders, or a span of 3-4 adds extra
    // implicit auto-columns and a zero-width column.
    const gridCols = !this.colsOverride && window.innerWidth < 768 ? Math.min(cols, 2) : cols;
    let fit: { cols: number; tile: number; tileH: number } | null = autoFit && !this.colsOverride ? autoFit : null;
    if (this.box.w && (this.colsOverride || !fit)) {
      // the same sizing as bestFit()'s own search (fitTile), only at the column count chosen above
      // a phone scrolls: with a manual column choice the tile is sized by WIDTH only (fitting the whole wall into the
      // viewport height made a one-column wall of 11 cameras render as a narrow strip of small tiles - owner 2026-09-30)
      const tile = this.fitTile(fitSpans.map((s) => Math.min(s, gridCols)), cols, this.box.w, window.innerWidth < 768 ? 0 : this.box.h, fill);
      if (tile.w > 80 && Number.isFinite(tile.w)) fit = { cols, tile: roundTile(tile.w, fill && this.box.h > 120), tileH: roundTile(tile.h, fill && this.box.h > 120) };
    }
    // CAMWALL-FILL-2620: the tiles take their cells only where the fit is the one the browser draws (768 px and up, measured)
    const filled = fill && !!fit && this.box.h > 120;
    // The fitted tile width is what the browser really renders only when `.grid.fit`'s fixed columns apply - on a
    // phone without a manual column choice the media query below swaps in plain 1fr columns instead (and the
    // phone gap is 8px, not 12). A spanned tile's exact one-row ratio needs the rendered width, so it falls back
    // to the 16N:9 approximation when that width is not known.
    const tilePx = fit && (this.colsOverride || window.innerWidth >= 768) ? fit.tile : 0;
    // CAMWALL-FILL-2620: the drawn row height (the filled row, else the 16:9 tile's) - a short tile tightens its down field (sw-camera-tile)
    const rowPx = filled && fit ? fit.tileH : (tilePx * 9) / 16;
    const gapPx = wallGap();
    // hotfix: on the remote channel the budget is min(installation cap, remote.max_live_streams of this sign-in)
    const remoteCap = remoteVideo() ? Number(this.settings?.['remote.max_live_streams'] ?? 16) : null;
    const channelCap = effectiveLiveCap(this.settings?.['media.max_live_sessions'] ?? 16, remoteCap);
    // CAMWALL-SCALE-2590: and the per-page budget (media.wall_live_per_page); a page of more tiles than media.wall_stills_above = stills only
    const cap = pageLiveCap(channelCap, this.settings?.['media.wall_live_per_page'], n, this.settings?.['media.wall_stills_above']);
    const streamable = (c: Camera) => c.status !== 'offline' && c.can_view_live !== false;
    const isStill = (c: Camera) => c.live_kind === 'still'; // NN5-F1B: a refreshing snapshot, never a stream, never counted in the live budget
    this.liveOrder = shown.filter((c) => streamable(c) && !isStill(c)).map((c) => c.id);
    this.liveCap = cap;
    // CAMWALL-SCALE-2590: a page of more than 16 tiles plays the sub profile whatever the choice (48 tiles are never 48 main streams)
    const profile = pageProfile(this.wallProfile(), n);
    // CAMWALL-SCALE-2590: an explicit WebRTC choice still moves to MSE on the wall when WebRTC gives no media (media.wall_mse_fallback)
    const transport: Transport = wallTransport(effectiveTransport(this.settings), this.settings?.['media.wall_mse_fallback']);
    const fitSetting = this.settings?.['media.wall_fit'];
    // the toolbar note when the BUDGET (not the window) turns tiles into snapshots, naming the setting that binds
    const mediaCap = Number(this.settings?.['media.max_live_sessions'] ?? 16);
    this.capNote = this.liveOrder.length > cap
      ? { live: cap, of: this.liveOrder.length, where: remoteCap != null && remoteCap <= mediaCap && cap === remoteCap ? tr('גישה מרחוק') : tr('מדיה') }
      : null;
    return html`
      <div class="grid ${fit ? 'fit' : ''} ${filled ? 'fill' : ''}" style="--cols:${cols};--tile:${fit ? `${fit.tile}px` : 'auto'}${filled && fit ? `;--tile-h:${fit.tileH}px` : ''}" data-wall-cols=${cols} ?data-wall-cols-manual=${!!this.colsOverride} ?data-wall-fill=${filled}
        ?data-paged=${paged.pages > 1} data-wall-page-index=${paged.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${repeat(shown, (c) => c.id, (c) => {
          const isLive = streamable(c) && !isStill(c) && this.liveSet.has(c.id);
          const span = Math.min(spanOf(c), gridCols);
          // A span-N tile is N columns wide at ONE row's height (see bestFit()): its box is exactly as tall as a
          // plain tile. With the fitted tile width known, the ratio includes the N-1 gaps it also covers, so the
          // row stays one even height; without it (plain 1fr columns) 16N:9 is the close approximation. The live
          // picture inside such a wide box uses `fill` - the WHOLE frame stretched across the strip, edge to edge,
          // nothing cropped - instead of `contain`, which left it in the middle of the strip with dark bands on
          // both sides. Owner decisions 2026-09-27: edge to edge, and stretched rather than cropped (a normal 16:9
          // camera looks wider than reality in a span-2 strip; the full field of view stays visible). A plain
          // tile keeps `contain` (16:9 box, 16:9 stream: nothing to stretch or crop).
          // CAMWALL-FILL-2620: with the tiles filling their cells the row height is the grid's own (grid-auto-rows) - no ratio at all
          const ratio = span > 1 && !filled ? (tilePx ? `${span * tilePx + (span - 1) * gapPx} / ${(tilePx * 9) / 16}` : `${16 * span} / 9`) : '';
          return html`<sw-camera-tile
            name=${c.name}
            state=${c.status === 'online' ? 'live' : c.status === 'offline' ? 'offline' : 'unknown'}
            data-cam=${c.id}
            ?live=${isLive}
            ?snapshotOnly=${streamable(c) && !isLive}
            .stillRefresh=${isStill(c) && streamable(c) ? c.still_refresh_s ?? 10 : 0}
            cameraId=${c.id}
            profile=${profile}
            ?autoProfile=${this.stream === 'auto'}
            fastFallback
            transport=${transport}
            .encoding=${c.encoding ?? null}
            poster=${c.status === 'offline' ? '' : snapshotUrl(c.id, isStill(c) ? undefined : streamable(c) && !isLive && this.inView.has(c.id) ? this.stills.bust(c.id, this.snapBust) : this.posterBust)}
            ?compact=${n >= 9}
            ?short=${n >= 9 && rowPx > 0 && rowPx < SHORT_TILE_PX}
            arrival="short"
            @player-status=${(e: Event) => this.onPlayerStatus(e)}
            fit=${wallTileFit(fitSetting, span)}
            style=${`grid-column: span ${span}${ratio ? `; aspect-ratio: ${ratio}` : ''}`}
            @click=${() => navigate(`/live/cameras/${c.id}`)}></sw-camera-tile>`;
        })}
      </div>
      ${this.phone.matches && !this.full ? this.renderPager('below') : nothing}
      ${wanted.length ? html`<div class="note" data-wall-picked>${this.cameras ? tr('מפה: {n} מצלמות שנבחרו', { n: pool.length }) : tr('תצוגה שמורה "{name}": {n} מצלמות', { name: this.viewCams?.name ?? '', n: pool.length })}${pool.length < wanted.length && !filterActive(this.filter) ? ` ${tr('({n} לא זמינות)', { n: wanted.length - pool.length })}` : ''} ·<a href="#/live/wall">${tr('כל המצלמות')}</a>${this.fromMap ? html` · <a href="#" data-back-to-map @click=${(e: Event) => { e.preventDefault(); history.back(); }}>${tr('חזרה למפה')}</a>` : nothing}</div>` : nothing}
      <div class="note">${wallFooterCount(shown.length, cams.length)} · ${tr('פרופיל {profile}', { profile: profile === 'sub' ? tr('משני') : tr('ראשי') })} · ${tr('תעבורה {transport}', { transport })} · ${tr('מכסת זרמים {n}', { n: cap })}${shown.length > cap ? ` — ${tr('מעבר למכסה מוצג צילום בלבד')}` : ''} · ${tr('צילומים מתרעננים כל דקה')}${this.capNote ? html`${this.phone.matches ? html`<br />` : ' · '}<span data-wall-cap-note>${this.capNote.live === 0 ? tr('עמוד של {n} אריחים: צילומים מתרעננים בלבד', { n }) : tr('מוצגות {live} מצלמות חיות מתוך {of}', { live: this.capNote.live, of: this.capNote.of })} · ${tr('המכסה: הגדרות ‹ {where}', { where: this.capNote.where })}</span>` : nothing}</div>
    `;
  }

  private renderDemo() {
    const count = effectiveCount(this.count, demoWall.length);
    const cams = demoWall.slice(0, count);
    // NOSCROLL-297: the demo wall is sized like the real one (bestFit: the tiles as big as fit the window, no page scroll on a desktop)
    // CAMWALL-FILL-2620: and filled like it ("מילוי המסך באריחים")
    const fill = this.fillScreen;
    const fit = window.innerWidth >= 768 ? this.bestFit(cams.map(() => 1), fill) : null;
    const filled = fill && !!fit;
    const cols = fit ? fit.cols : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
    return html`
      <div class="grid ${fit ? 'fit' : ''} ${filled ? 'fill' : ''}" style="--cols:${cols};--tile:${fit ? `${fit.tile}px` : 'auto'}${filled && fit ? `;--tile-h:${fit.tileH}px` : ''}" ?data-wall-fill=${filled}>
        ${cams.map((c) => html`<sw-camera-tile name=${c.name} meta=${`${c.floor} · ${this.stream === 'auto' ? (count > 4 ? tr('משני') : tr('ראשי')) : this.stream === 'main' ? tr('ראשי') : tr('משני')}`} state=${c.state} scene=${demoScene[c.id] ?? 'lobby'} ?compact=${count >= 9} @click=${() => navigate(`/live/cameras/${c.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${tr('נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.', { n: count })}</div>
    `;
  }

  // ---------- CAMWALL-SCALE-2590 (owner 08.12): pages, keyboard, swipe, the full-wall mode ----------

  /** Shows page `n` (0-based, wrapping). A new page is a new set of tiles: the observer of the old ones is dropped with them. */
  private setPage(n: number) {
    const next = Math.max(0, Math.floor(n) || 0);
    if (next === this.page) return;
    this.page = next;
    this.io?.disconnect();
    this.io = undefined;
    this.ioMargin = -1;
    this.observed = new WeakSet();
    this.inView.clear();
    // review 08.12: the refusals (and the lowered ceiling they set) belonged to the page left behind - the new page asks afresh
    for (const t of this.refused.values()) window.clearTimeout(t);
    this.refused.clear();
    this.ceiling = undefined;
  }

  private turnPage(dir: 1 | -1) {
    this.setPage(stepPage(this.pageInfo.page, this.pageInfo.pages, dir));
  }

  private get rtl(): boolean {
    try {
      return getComputedStyle(this).direction !== 'ltr';
    } catch {
      return true;
    }
  }

  /** The arrows (in the reading direction), Page Up / Down, Home / End turn the page; Escape leaves the full-wall mode. Never while
   * typing, inside a dialog or an open list, or with a modifier key. */
  private onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const path = e.composedPath();
    const busy = path.some((n) => n instanceof HTMLElement && (/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) || n.isContentEditable || n.tagName === 'SW-DIALOG' || n.getAttribute('role') === 'listbox'));
    if (busy || this.editingRows) return;
    if (e.key === 'Escape' && this.full) {
      e.preventDefault();
      this.setFull(false);
      return;
    }
    const pages = this.pageInfo.pages;
    if (pages <= 1) return;
    const step = keyPageStep(e.key, this.rtl);
    if (!step) return;
    e.preventDefault();
    if (step === 'first') this.setPage(0);
    else if (step === 'last') this.setPage(pages - 1);
    else this.turnPage(step);
  };

  private onSwipeStart = (e: PointerEvent) => {
    this.swiped = false;
    this.swipeFrom = e.pointerType === 'mouse' || this.pageInfo.pages <= 1 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private onSwipeEnd = (e: PointerEvent) => {
    const from = this.swipeFrom;
    this.swipeFrom = null;
    if (!from || from.id !== e.pointerId) return;
    const step = swipeStep(e.clientX - from.x, e.clientY - from.y, this.rtl);
    if (!step) return;
    this.swiped = true; // the release of a swipe is not a tile press
    window.setTimeout(() => (this.swiped = false), 400);
    this.turnPage(step);
  };

  private onSwipeCancel = () => {
    this.swipeFrom = null;
  };

  /** capture phase: the click that ends a swipe does not open the camera under the finger */
  private onSwipeClick = {
    handleEvent: (e: Event) => {
      if (!this.swiped) return;
      this.swiped = false;
      e.preventDefault();
      e.stopPropagation();
    },
    capture: true,
  };

  /** The full-wall mode on / off. On: the wall covers the window and asks the browser for full screen (a TV, a control-room screen);
   * where full screen is refused (an iPhone) the wall still covers the window. Off: back to the page, and out of full screen. */
  private setFull(on: boolean) {
    if (on) {
      this.full = true;
      try {
        void this.requestFullscreen?.()?.catch(() => undefined);
      } catch {
        /* no full screen here: the window-sized wall is enough */
      }
      return;
    }
    // review 08.12: <live-wall> sits in the app's shadow root, so document.fullscreenElement is the app, never the wall - the X left the
    // browser in full screen. Leave it whenever there is one.
    const step = fullscreenStep('exit', this.full, this.wallIsFullscreen(), !!document.fullscreenElement);
    if (step.leaveMode) this.full = false;
    if (step.exitBrowser) void document.exitFullscreen?.()?.catch(() => undefined);
  }

  /** The wall itself is the full-screen element (its own root's fullscreenElement: the shadow root it sits in retargets the document's). */
  private wallIsFullscreen(): boolean {
    const root = this.getRootNode() as Document | ShadowRoot;
    return root.fullscreenElement === this;
  }

  /** The browser left full screen (Escape, the system gesture): the wall leaves the full-wall mode with it. */
  private onFullscreenChange = () => {
    if (fullscreenStep('change', this.full, this.wallIsFullscreen(), !!document.fullscreenElement).leaveMode) this.full = false;
  };

  /** The pager: "‹ עמוד x מתוך y ›". In the toolbar on a desktop, its own row under the grid on a phone; nothing with one page. */
  private renderPager(place: 'toolbar' | 'below') {
    const { page, pages, from, to, total } = this.pageInfo;
    if (pages <= 1) return nothing;
    const range = tr('מצלמות {from}–{to} מתוך {total}', { from, to, total });
    return html`<div slot=${place === 'toolbar' ? 'actions' : nothing} class="pager ${place === 'toolbar' ? 'tb' : ''}" role="group" aria-label=${tr('עמודים')} data-wall-pager data-place=${place}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${tr('העמוד הקודם')} title=${tr('העמוד הקודם')} @click=${() => this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${range}>${tr('עמוד {page} מתוך {pages}', { page: page + 1, pages })}</span>
      <button type="button" class="pg" data-wall-page-next aria-label=${tr('העמוד הבא')} title=${tr('העמוד הבא')} @click=${() => this.turnPage(1)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`;
  }

  /** The full-wall mode's only chrome: a small floating bar - the pager (several pages) and the way back. */
  private renderFullBar() {
    const { page, pages } = this.pageInfo;
    return html`<div class="fullbar" role="toolbar" aria-label=${tr('קיר מלא')} data-wall-fullbar>
      ${pages > 1
        ? html`<button type="button" data-wall-page-prev aria-label=${tr('העמוד הקודם')} title=${tr('העמוד הקודם')} @click=${() => this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pgtext" data-wall-page aria-live="polite">${tr('עמוד {page} מתוך {pages}', { page: page + 1, pages })}</span>
          <button type="button" data-wall-page-next aria-label=${tr('העמוד הבא')} title=${tr('העמוד הבא')} @click=${() => this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>`
        : nothing}
      <button type="button" data-wall-full-exit aria-label=${tr('יציאה מקיר מלא')} title=${tr('יציאה מקיר מלא (Esc)')} @click=${() => this.setFull(false)}><sw-icon name="close" size=${20}></sw-icon></button>
    </div>`;
  }

  /** The layout (cameras a page) as one compact dropdown in the toolbar - it replaces the row of 16 number keys (owner 08.12). */
  private countDropdown(total: number) {
    // CAMWALL-SCALE-2590: up to the page maximum (ui.wall_layout_max); "all" only while every camera fits one page
    // CAMWALL-FILL-2620: and 56 / 64 above it while the page's live budget covers them
    const { max, extraMax } = this.pageLimits;
    const { steps, all } = pageChoices(total, max, extraMax);
    const items: DropdownItem[] = [
      ...steps.map((n) => ({ id: String(n), label: tr('{n} בעמוד', { n }) })),
      ...(all ? [{ id: COUNT_ALL_ID, label: tr('כל המצלמות ({n})', { n: total }) }] : []),
    ];
    const value = this.cameras ? '' : pageChoiceId(this.perPage, total, max, extraMax);
    return html`<sw-dropdown slot="actions" class="tb" data-wall-count-dd tall label=${tr('מצלמות בעמוד')} icon="grid" placeholder=${tr('נבחרו במפה')}
      dd-style=${this.tabsMode.ddStyle} dd-size=${DESK_DD_SIZE} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${items} .value=${value} @change=${(e: CustomEvent<DropdownChange>) => { this.pickCount(parseCountId(e.detail.id)); if (this.cameras) navigate('/live/wall'); }}></sw-dropdown>`;
  }

  /** Owner round 4 (5.1): a plain `href="#/kiosk/all"` opened a new tab that landed outside HA's Ingress path
   * (the token-bearing prefix comes only from the CURRENT document's own location, not from a bare hash link).
   * Reusing this page's own origin+path - proven to work, since it's what's rendering right now - keeps the
   * new tab under the same Ingress session instead of guessing at URL resolution. */
  private openKiosk() {
    // CAMWALL-SCALE-2590: the kiosk opens on what the wall shows - a saved view by its id, a map selection, the filter as references
    // (recorder / area id, the search words); never a list of every camera id
    const p = filterParams(this.filter);
    if (this.savedView) p.set('view', this.savedView);
    else if (this.cameras) p.set('cameras', this.cameras);
    const q = p.toString();
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#/kiosk/all${q ? `?${q}` : ''}`;
    window.open(url, '_blank', 'noopener');
  }

  /** LV1: the column count as the shared compact dropdown (0 = automatic best fit). */
  private columnsDropdown(phone: boolean, key = false) {
    const items: DropdownItem[] = COLUMN_CHOICES.map((n) => ({ id: String(n), label: n === 0 ? tr('עמודות אוטו') : n === 1 ? tr('עמודה אחת') : tr('{n} עמודות', { n }) }));
    const hint = key ? keyHint(tr('עמודות בקיר'), items.find((it) => it.id === String(this.colsOverride))?.label) : '';
    return html`<sw-dropdown slot=${phone ? '' : 'actions'} class=${phone ? '' : 'tb'} data-wall-cols-dd tall ?block=${phone && !key} ?icon-only=${key} badge=${key ? colsBadge(this.colsOverride) : ''} ?data-wall-key=${key} data-hint=${hint || nothing}
      label=${tr('עמודות בקיר')} icon="grid" dd-style=${this.tabsMode.ddStyle} dd-size=${phone ? this.tabsMode.ddSize : DESK_DD_SIZE} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${items} .value=${String(this.colsOverride)} @change=${(e: CustomEvent<DropdownChange>) => this.setCols(Number(e.detail.id) || 0)}></sw-dropdown>`;
  }

  /** DROPDOWNFIT-295: the toolbar's native selects wear the capsule dropdown's look (same height / ring / font / icon spacing, label fitted) whenever the dropdown style is the capsule. */
  private get capsuleField() {
    return this.tabsMode.ddStyle === 'capsule';
  }

  private qualityControl(title: string) {
    return html`<select aria-label=${tr('איכות')} data-wall-quality title=${title} @change=${(e: Event) => this.setQuality((e.target as HTMLSelectElement).value)}>
        <option value="auto" ?selected=${this.stream === 'auto'}>${tr('איכות: אוטו')}</option>
        ${(['sub', 'main'] as const).map((p) => html`<option value=${p} ?selected=${this.stream === p}>${tr('איכות: {q}', { q: p === 'sub' ? tr('רגילה') : tr('גבוהה') })}</option>`)}
      </select>`;
  }

  /** The phone's per-page options (the same ladder and maximum as the desktop dropdown). */
  private pageOptions(total: number) {
    const { max, extraMax } = this.pageLimits;
    const { steps, all } = pageChoices(total, max, extraMax);
    const id = pageChoiceId(this.perPage, total, max, extraMax);
    return html`${steps.map((n) => html`<option value=${n} ?selected=${String(n) === id && !this.cameras}>${tr('{n} מצלמות', { n })}</option>`)}
      ${all ? html`<option value=${COUNT_ALL_ID} ?selected=${id === COUNT_ALL_ID && !this.cameras}>${tr('כל המצלמות ({n})', { n: total })}</option>` : nothing}`;
  }

  private countControl(total: number, title = '') {
    return html`<select aria-label=${tr('מספר מצלמות')} data-wall-count-select title=${title || nothing} @change=${(e: Event) => { this.pickCount(parseCountId((e.target as HTMLSelectElement).value)); if (this.cameras) navigate('/live/wall'); }}>
        ${this.cameras ? html`<option value="" selected disabled>${tr('נבחרו במפה')}</option>` : nothing}
        ${this.pageOptions(total)}
      </select>`;
  }

  private kioskKey(hint: string) {
    return html`<button type="button" class="kiosk" data-open-kiosk aria-label=${tr('קיוסק')} title=${tr('פותח את הקיוסק בלשונית חדשה')} ?data-wall-key=${!!hint} data-hint=${hint || nothing} @click=${() => this.openKiosk()}><sw-icon name="expand" size=${hint ? 20 : 18}></sw-icon></button>`;
  }

  /** The phone's toolbar in the installation's mode (WALL-PHONE-TOOLBAR-2401, ui.wall_phone_bar): one row of icon keys (default) or the
   * labelled controls. The cap note lives in the footer line on a phone (renderApi). */
  private renderPhoneBar(api: boolean, total: number) {
    return this.phoneBarMode === 'labels' ? this.renderPhoneBarLabels(api, total) : this.renderPhoneBarIcons(api, total);
  }

  /** "שתי שורות עם שמות מלאים": quality, camera count and columns as labelled controls (a 150 px basis each, so two rows at 390 px; the label
   * fits, never an ellipsis), the recorder filter and the kiosk button - the toolbar as it was before 2.40.1. */
  private renderPhoneBarLabels(api: boolean, total: number) {
    return html`<div slot="actions" class="pbar" data-wall-phone-bar data-mode="labels">
      <sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="camera">${this.qualityControl(tr('איכות הקיר במכשיר הזה (נשמרת בדפדפן)'))}</sw-field>
      <sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.countControl(total)}</sw-field>
      ${api ? this.columnsDropdown(true) : nothing}
      ${api ? this.recorderSelect(true) : nothing}
      ${api ? this.areaSelect(true) : nothing}
      ${this.kioskKey('')}
    </div>`;
  }

  /** One key: the icon, an optional short number, and the native select over the whole key (invisible; a tap opens the phone's picker). The
   * select stays a child of sw-field, so it keeps the field's own focus treatment (no second ring); the key draws the ring (:focus-within). */
  private iconKey(icon: IconName, hint: string, badge: string, control: unknown) {
    return html`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${hint} title=${hint}><sw-icon name=${icon} size=${20} aria-hidden="true"></sw-icon>${badge ? html`<span class="kbadge" aria-hidden="true">${badge}</span>` : nothing}${control}</sw-field>`;
  }

  /** "שורה אחת עם אייקונים" (the default): quality, camera count, columns, the recorder filter (two or more recorders) and the kiosk as one row
   * of 44 px keys; each key's full name on a long press, as its tooltip and as its accessible name. */
  private renderPhoneBarIcons(api: boolean, total: number) {
    const quality = keyHint(tr('איכות'), this.stream === 'auto' ? tr('אוטו') : this.stream === 'sub' ? tr('רגילה') : tr('גבוהה'));
    const { max, extraMax } = this.pageLimits;
    const choice = pageChoiceId(this.perPage, total, max, extraMax);
    const count = keyHint(tr('מספר מצלמות'), this.cameras ? tr('נבחרו במפה') : choice === COUNT_ALL_ID ? tr('כל המצלמות ({n})', { n: total }) : tr('{n} מצלמות', { n: choice }));
    const recorder = keyHint(vt('videoCopy.recorder'), this.recorders.find((r) => r.id === this.recorderFilter)?.name ?? vt('videoCopy.recorderAll'));
    const area = keyHint(tr('אזור'), this.floors.find((f) => f.id === this.areaFilter)?.name ?? tr('כל האזורים'));
    return html`<div slot="actions" class="pbar" data-wall-phone-bar data-mode="icons"
      @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
      ${this.iconKey('aperture', quality, '', this.qualityControl(quality))}
      ${this.iconKey('camera', count, countBadge(this.perPage, total, !!this.cameras), this.countControl(total, count))}
      ${api ? this.columnsDropdown(true, true) : nothing}
      ${api && this.recorders.length >= 2 && !this.explicit ? this.iconKey('layers', recorder, '', this.recorderControl(true, recorder)) : nothing}
      ${api && this.floors.length >= 2 && !this.explicit ? this.iconKey('map', area, '', this.areaControl(true, area)) : nothing}
      ${this.kioskKey(tr('קיוסק: פותח את הקיוסק בלשונית חדשה'))}
      ${this.keyHintText ? html`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>` : nothing}
    </div>`;
  }

  render() {
    const api = isApi();
    const pool = this.filteredPool();
    const total = api ? (pool ? pool.length : 0) : demoWall.length;
    if (!api) this.pageInfo = { page: 0, pages: 1, from: 0, to: 0, total };
    const body = api ? this.renderApi() : this.renderDemo(); // first: it works out the budget note and the pager the toolbar shows
    // CAMWALL-SCALE-2590: the full-wall mode - the grid alone over the window, a small floating bar for the pages and the way back
    if (this.full) return html`<div class="full" data-wall-full>${body}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`;
    // CAMWALL-SCALE-2590 (owner 08.12, "the toolbar eats a quarter of the screen"): ONE slim row on a desktop - the pager, the layout and
    // the columns as compact dropdowns (the row of 16 number keys is gone), quality, recorder, the full-wall key and the kiosk key; the
    // live-budget note moved to the footer line; no subheading (the count is in the pager and the footer)
    // CAMWALL-ONE-ROW-2600 (owner 09.12, "all of them in one row"): the controls share the TITLE's row (sw-page actions-inline), compact
    // (the small dropdown size, 38 px), in the reading order recorder / area, cameras a page (+ the pager), columns, quality, the search,
    // the two keys; with too little room they wrap among themselves, the search shrinking first. The phone's bar is unchanged.
    const phone = this.phone.matches;
    return html`
      <sw-page heading=${tr('כל המצלמות')} subheading=${api ? '' : `${tr('{n} מצלמות', { n: total })} · ${tr('תצוגה: {view}', { view: VIEWS.find((v) => v.id === this.view)?.label ?? '' })} · ${tr('נתוני הדגמה')}`} wide ?actions-inline=${!phone} data-wall-head>
        ${phone ? this.renderPhoneBar(api, total) : this.renderDeskBar(api, total)}
        ${body}
        ${this.renderSettingsDialog()}
      </sw-page>
    `;
  }

  /** CAMWALL-ONE-ROW-2600: the desktop / tablet toolbar - the same controls as before, in the reading order, at the compact size. */
  private renderDeskBar(api: boolean, total: number) {
    return html`
      ${api ? this.recorderSelect(false) : nothing}
      ${api ? this.areaSelect(false) : nothing}
      ${this.countDropdown(total)}
      ${this.renderPager('toolbar')}
      ${api ? nothing : html`<sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${DESK_DD_SIZE} icon="grid"><select aria-label=${tr('תצוגה')} @change=${(e: Event) => (this.view = (e.target as HTMLSelectElement).value)}>${VIEWS.map((v) => html`<option value=${v.id} ?selected=${v.id === this.view}>${v.label}</option>`)}</select></sw-field>`}
      ${api ? this.columnsDropdown(false) : nothing}
      <sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${DESK_DD_SIZE} icon="camera"><select aria-label=${tr('איכות')} data-wall-quality title=${tr('איכות הקיר במכשיר הזה (נשמרת בדפדפן)')} @change=${(e: Event) => this.setQuality((e.target as HTMLSelectElement).value)}><option value="auto" ?selected=${this.stream === 'auto'}>${tr('איכות: אוטו ({q})', { q: this.stream === 'auto' ? (this.wallProfile() === 'sub' ? tr('רגילה') : tr('גבוהה')) : this.defaultProfile() === 'sub' ? tr('רגילה') : tr('גבוהה') })}</option>${(['sub', 'main'] as const).map((p) => html`<option value=${p} ?selected=${this.stream === p}>${tr('איכות: {q}', { q: p === 'sub' ? tr('רגילה') : tr('גבוהה') })}</option>`)}</select></sw-field>
      ${api ? this.searchField(this.cams ? wallCameras(this.cams).length : 0) : nothing}
      <button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${tr('קיר מלא')} title=${tr('קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)')} @click=${() => this.setFull(true)}><sw-icon name="fit" size=${18}></sw-icon></button>
      <button slot="actions" type="button" class="tbkey" data-open-kiosk aria-label=${tr('קיוסק')} title=${tr('פותח את הקיוסק בלשונית חדשה')} @click=${() => this.openKiosk()}><sw-icon name="expand" size=${18}></sw-icon></button>
    `;
  }
}
