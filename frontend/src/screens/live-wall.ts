import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-page';
import '../components/sw-camera-tile';
import type { SwCameraTile } from '../components/sw-camera-tile';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import type { IconName } from '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import type { DropdownChange, DropdownItem } from '../components/sw-dropdown';
import '../components/sw-segmented';
import type { SegmentOption, SegmentedChange } from '../components/sw-segmented';
import '../components/sw-place-tree';
import '../components/sw-card';
import '../components/sw-chip';
import '../components/sw-badge';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import '../components/sw-player-pop';
import { TabsModeController } from '../shell/tabs-mode';
import { COLUMN_CHOICES, COUNT_ALL, effectiveCount, pageSize, storeCount, viewCount } from './wall-count';
import { demoScene, demoWall, demoWallFloors, demoWallRooms, demoWallTreeCameras } from '../fixtures/catalog';
import { navigate } from '../router';
import { registerScreenEdit } from '../shell/screen-edit';
import { PhoneWidth, phoneRestricted } from '../shell/phone';
import { canAnywhere, isApi, webrtcServer } from '../api/session';
import { WEBRTC_REQUIRED_SHORT, WEBRTC_REQUIRED_TEXT, WEBRTC_SETTINGS_HREF, WEBRTC_SETTINGS_LABEL } from '../api/camera-visibility';
import { snapshotUrl, type ProductSettings, type Transport } from '../api/media';
import { listCameras, updateCamera } from '../api/maps';
import { effectiveTransport, productSettings } from '../api/prefs';
import { ApiError, describeError } from '../api/client';
import type { Camera } from '../api/types';
import { chooseAutoCols, simulateStrictRows, tileBox, tilePx as roundTile } from './wall-grid';
import { buildPatches, canMove, moveRow as moveLayoutRow, originalsOf, rowsFromCameras, setHidden as setRowHidden, setSpan as setRowSpan, wallCameras, wallFooterCount, type LayoutRow, type Original } from './wall-arrangement';
import { remoteVideo } from '../api/video-policy';
import { repeat } from 'lit/directives/repeat.js';
import { REFUSED_MS, RELEASE_MS, allocateLive, effectiveLiveCap, sameSet, snapshotRefreshMs } from '../api/live-budget';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { KEY_HINT_MOVE_PX, KEY_HINT_PRESS_MS, KEY_HINT_SHOW_MS, countBadge, keyHint, wallPhoneBarMode, type WallPhoneBarMode } from './wall-phone-bar';
import { PollController } from '../components/poll-controller';
import { CAMERA_REFRESH_MS, mergeById } from './wall-refresh';
import { tr } from '../i18n/msg/live';
import { camToolbarStyles } from './cam-toolbar-css';
import { stillTickIds } from '../components/still-retry';
import { DecodeShortage, StillBusts, fullscreenStep, keyPageStep, pageLiveCap, pageProfile, pageSlice, reserveBelow, shortageCarries, type ShortagePage, type ShortageVia, stepPage, swipeStep, viewRetryMs, wallFillScreen, wallTileFit, wallTransport } from './wall-paging';
import { SEARCH_DEBOUNCE_MS, SEARCH_FROM, areaStillListed, debounced, filterActive, filterParams, filterWallCameras, inArea, parseRoomKey, type WallFilter } from './wall-filter';
import { listViews } from '../api/views';
import { EVENT_LABEL, listEvents, thumbnailUrl, type VmsEvent } from '../api/events';
import { isoZ } from '../api/day-format';
import { WALL_PAGE_LIMIT, WIDE_MIN, defaultDensity, defaultFocus, densityKeyId, densityKeys, densityPageSize, eventMarkMinutes, flagSetting, floorBands, floorGroups, floorPages, floorsPerOf, floorsPerPage, focusKey, focusShape, FOCUS_PHONE, FOCUS_STEPS, freshMarks, listRowsFit, parseDensity, pickFocus, treeUseful, wallArrivalForm, wallMaxOf, wallModeOf, wallTreeRows, type FloorsPer, type WallMode } from './wall-layout';
import { rememberOrigin, returnPage } from './wall-context';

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
// WALL-PERF-2640: how often the wall asks whether a decode shortage has been quiet long enough for a step back up
const DECODE_RECOVER_POLL_MS = 15_000;
// WALL-PERF-2640 re-review (N10): the gap between two tiles of an MSE group that are asked to reconnect over WebRTC
const MSE_MOVE_GAP_MS = 150;
const COUNT_KEY = 'sw.wall.count';
/** CAMWALL-REDESIGN-2630: this device's own choices on the wall - the mode, tiles or list, the side tree folded or open, the focus page,
 * the floors a page, the events panel of the focus mode and the tile fill ("עוד"). Unset = the installation's setting / the screen's default. */
const MODE_KEY = 'sw.wall.mode';
const VIEW_KEY = 'sw.wall.view';
const TREE_KEY = 'sw.wall.tree';
const FOCUS_N_KEY = 'sw.wall.focus_n';
const FLOORS_KEY = 'sw.wall.floors';
/** WALL-ROOMS-2630: the floors of the tree the viewer folded (ids, comma separated; this device) */
const TREE_FOLDED_KEY = 'sw.wall.tree_folded';
const EVENTS_KEY = 'sw.wall.events';
const FILL_KEY = 'sw.wall.fill';
const readKey = (k: string): string => {
  try {
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};
const writeKey = (k: string, v: string): void => {
  try {
    if (v) localStorage.setItem(k, v);
    else localStorage.removeItem(k);
  } catch {
    /* private mode: the choice lasts until the page closes */
  }
};
/** The events of the marks and the focus mode's panel are read again this often (and once when the wall opens). */
const EVENTS_POLL_MS = 20_000;
/** the band's own height around its tiles in the floors mode (its padding), the name column beside them and the line above them on a phone */
const BAND_PAD = 16;
const BAND_HEAD_W = 112;
const BAND_HEAD_H_PHONE = 26;
/** the list view's row and header heights (sw-table dense; a phone row is the two-line card) */
const LIST_ROW = 53;
const LIST_ROW_PHONE = 66;
const LIST_HEAD = 44;
const hashParam = (name: string): string => {
  try {
    return new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(name) ?? '';
  } catch {
    return '';
  }
};
const clock = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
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
  /** the per-page count this device chose (0 = none: the installation's ui.wall_count, else the screen's default - 42 / 30 / 12) */
  @state() private count = 0;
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
  /** WALL-PERF-2640: what this page does about a device that cannot decode its live tiles (`player-decode` `starved` from its
   * players) - the plain look, fewer live tiles, the way back, a tile marked for its own stream. The decisions are `DecodeShortage`'s
   * (wall-paging.ts); `shortageRev` redraws the wall after one, `shortageFor` is the page / layout / mode / camera set it belongs to. */
  private shortage = new DecodeShortage();
  @state() private shortageRev = 0;
  private shortageFor: ShortagePage | null = null;
  private decodeTickAt = 0;
  private moveTimers: number[] = [];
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
  private pageInfo: { page: number; pages: number; from: number; to: number; total: number; label?: string } = { page: 0, pages: 1, from: 0, to: 0, total: 0 };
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
  /** WALL-ROOMS-2630: the rooms the visible cameras sit in (GET /cameras `rooms`, the area registry's order); [] on an older server */
  @state() private rooms: { id: string; name: string; floor_id?: string | null }[] = [];
  /** the floors of the tree the viewer folded */
  @state() private treeFolded: ReadonlySet<string> = new Set(readKey(TREE_FOLDED_KEY).split(',').filter(Boolean));
  @state() private query = '';
  /** CAMWALL-REDESIGN-2630 (owner decision 3): the mode this device picked in "עוד" ('' = the installation's ui.wall_mode); `?mode=` wins */
  @state() private modeChoice = readKey(MODE_KEY);
  private urlMode = '';
  /** owner decision 10: tiles or a list */
  @state() private listView = readKey(VIEW_KEY) === 'list';
  /** owner decision 4: the side tree on a wide screen - true / false = this device folded or opened it, null = open from 1600 px */
  @state() private treeOpen: boolean | null = readKey(TREE_KEY) === 'open' ? true : readKey(TREE_KEY) === 'closed' ? false : null;
  /** the "עוד" menu */
  @state() private menuOpen = false;
  /** the phone's search row (its toolbar has a search key) */
  @state() private searchOpen = false;
  /** the focus mode: the camera in focus ('' = the latest event's, else the first online), the small tiles around it (0 = the screen's
   * default), the events panel shown and its kind filter */
  @state() private focusId = '';
  @state() private focusN = Number(readKey(FOCUS_N_KEY)) || 0;
  @state() private evOpen = readKey(EVENTS_KEY) !== 'closed';
  @state() private evKind: 'all' | 'motion' | 'line' | 'offline' = 'all';
  /** the floors mode: floors a page ('' = the screen's default) */
  @state() private floorsChoice = readKey(FLOORS_KEY);
  /** owner decision 7: "מילוי האריח" in "עוד" - this device's own choice ('' = the installation's ui.wall_fill_screen) */
  @state() private fillChoice = readKey(FILL_KEY);
  /** owner decision 8: the recent events (the marks on the tiles, the focus mode's panel); null = not read (or not allowed) */
  @state() private events: VmsEvent[] | null = null;
  private eventsDenied = false;
  /** what the "עוד" menu's technical line says (worked out by the body) */
  private tech: { shown: number; total: number; profile: 'sub' | 'main'; transport: Transport; cap: number; n: number } | null = null;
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

  static styles = [camToolbarStyles, css`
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
    .note .nlink {
      appearance: none;
      border: 0;
      padding: 0;
      background: none;
      font: inherit;
      font-weight: var(--sw-fw-medium);
      color: var(--sw-accent-text);
      cursor: pointer;
    }
    .note .nlink:focus-visible,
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
    /* CAMWALL-REDESIGN-2630 step 4: a labelled capsule is 160 px wide at least (it wraps instead) - at 320 px two of them (the area and
       the count) shared a row at about 150 px each and the count's label ("12 מצלמות") was 2 px wider than its capsule (crystal) */
    .pbar sw-field[capsule] {
      min-inline-size: min(calc(var(--sw-s-10) * 4), 100%);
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
    /* the pager and the icon keys (.pager, .pg, .pgtext, .tbkey) are shared with the single-camera screen: screens/cam-toolbar-css.ts */
    .fullbar button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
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
      --sw-tile-backdrop: var(--sw-video-bg); /* WALL-PERF-2640: what the tiles' corner caps repaint */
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
      /* the 38 px drawn key inside the touch-target hit box (REVIEW-2600C M4): screens/cam-toolbar-css.ts */
    }
    /* ---- CAMWALL-REDESIGN-2630 (owner approved the round-2 mockup, 10.12): the side tree, the focus and floors modes, the list, "עוד" ---- */
    :host {
      /* the side panels' width and a list / event row's height, built from existing tokens */
      --cw-side: calc(var(--sw-s-10) * 6.5);
      --cw-row: calc(var(--sw-s-10) + var(--sw-s-3));
    }
    .wbody {
      display: flex;
      gap: var(--sw-s-3);
      align-items: flex-start;
      min-inline-size: 0;
    }
    .wmain {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
    }
    .full .wbody,
    .full .wmain {
      flex: 1;
      min-block-size: 0;
    }
    sw-card.side {
      flex: none;
      /* the card's padding and border are inside the wall's height (the card is content-box by default: 30 px over the grid's room) */
      box-sizing: border-box;
      inline-size: var(--cw-side);
      block-size: var(--wall-h, auto);
      overflow: hidden;
    }
    .sidein {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      block-size: 100%;
      min-block-size: 0;
      overflow: hidden;
    }
    .sidehead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
    }
    .sidehead h2 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.01em;
    }
    .sidescroll {
      flex: 1;
      min-block-size: 0;
      overflow: hidden auto;
      overscroll-behavior: contain;
    }
    .lbl {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-medium);
      margin-block: var(--sw-s-2) var(--sw-s-1);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1);
    }
    a.all {
      display: block;
      text-align: center;
      padding: var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border);
      color: var(--sw-accent-text);
      text-decoration: none;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    a.all:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    sw-segmented.tb {
      flex: none;
    }
    /* the focus and floors modes: a grid that fills its room both ways (cells of minmax(0, 1fr)); a tile takes its whole cell */
    .cells {
      display: grid;
      gap: var(--sw-s-2);
      grid-template-columns: repeat(var(--c), minmax(0, 1fr));
      grid-template-rows: repeat(var(--r), minmax(0, 1fr));
      min-block-size: 0;
    }
    .cells sw-camera-tile {
      aspect-ratio: auto;
      inline-size: 100%;
      block-size: 100%;
      min-block-size: 0;
    }
    .cells .cell-sel {
      box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-accent);
    }
    /* WALL-PERF-2640 review (H4): in the floors mode a tile lies on its band's surface, not on the app's canvas - corner caps would
       repaint the wrong colour there, so band tiles keep the real rounded clip (renderTile: no caps) and only lose the shadow */
    .focus {
      position: relative;
      min-inline-size: 0;
      min-block-size: 0;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2);
    }
    .focus sw-camera-tile {
      position: absolute;
      inset: 0;
      border-radius: var(--sw-r-lg);
      --ct-r: var(--sw-r-lg); /* WALL-PERF-2640 review (M8): the corner caps follow the focus tile's larger radius */
    }
    /* re-review N7: the caps of a playing focus tile would cut a notch into the frame's shadow at each corner - a playing tile has
       no shadow anywhere on the wall, the focus frame included */
    .focus[data-live] {
      box-shadow: none;
    }
    /* the plain step: the focus tile is square and its frame has no shadow either */
    .focus[data-lean],
    .focus[data-lean] sw-camera-tile {
      border-radius: 0;
      box-shadow: none;
    }
    .vtop {
      position: absolute;
      inset-block-start: var(--sw-s-3);
      inset-inline-end: var(--sw-s-3);
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      max-inline-size: calc(100% - var(--sw-s-6));
      padding: var(--sw-s-1) var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-video-bg) 62%, transparent);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.25;
      pointer-events: none;
      overflow-wrap: anywhere;
    }
    .vtop small {
      font-weight: var(--sw-fw-regular);
      opacity: 0.85;
      font-size: var(--sw-fs-xs);
    }
    .vbar {
      position: absolute;
      inset-block-end: var(--sw-s-3);
      inset-inline: 0;
      margin-inline: auto;
      inline-size: max-content;
      max-inline-size: calc(100% - var(--sw-s-4));
      z-index: 3;
      display: flex;
      align-items: center;
      gap: calc(var(--sw-s-1) / 2);
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-video-bg) 72%, transparent);
      color: var(--sw-on-video);
      box-shadow: var(--sw-shadow-2);
    }
    .vbar button,
    .vbar a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-1);
      min-inline-size: var(--sw-s-10);
      block-size: var(--sw-s-10);
      padding: 0 var(--sw-s-2);
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: var(--sw-fs-sm);
      text-decoration: none;
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .vbar button:hover,
      .vbar a:hover {
        background: var(--sw-video-hover);
      }
    }
    .vbar button:focus-visible,
    .vbar a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .bands {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      min-block-size: 0;
    }
    .band {
      display: flex;
      gap: var(--sw-s-2);
      min-block-size: 0;
      padding: var(--sw-s-2);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-3);
      box-sizing: border-box;
    }
    .band .cells {
      flex: 1;
      min-inline-size: 0;
    }
    .band .bh {
      flex: none;
      inline-size: calc(var(--sw-s-10) * 2.6);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: calc(var(--sw-s-1) / 2);
      padding-inline: var(--sw-s-2);
      min-inline-size: 0;
    }
    .band .bh b {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.02em;
      color: var(--sw-heading);
      line-height: 1.15;
      overflow-wrap: anywhere;
    }
    .band .bh span {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-variant-numeric: tabular-nums;
    }
    .band .bh .bad {
      color: var(--sw-danger);
      font-weight: var(--sw-fw-semibold);
    }
    .band .bh .evn {
      color: var(--sw-warning-text, var(--sw-warning));
      font-weight: var(--sw-fw-semibold);
    }
    /* the events panel of the focus mode */
    .evlist {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    .evrow {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-block-size: var(--cw-row);
      padding: var(--sw-s-1);
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      font: inherit;
      color: inherit;
      cursor: pointer;
      text-align: start;
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--sw-t-fast) var(--sw-ease);
    }
    .evrow[aria-current='true'] {
      background: var(--sw-accent-soft);
    }
    @media (hover: hover) and (pointer: fine) {
      .evrow:hover:not([aria-current='true']) {
        background: var(--sw-surface-2);
      }
    }
    /* step 4: a pressed row answers at once (a finger has no hover) */
    .evrow:active:not([aria-current='true']) {
      background: var(--sw-surface-3);
    }
    .evrow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .evrow img,
    .evrow .noimg {
      flex: none;
      inline-size: calc(var(--sw-s-10) * 1.8);
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
    }
    .evrow > span {
      min-inline-size: 0;
      flex: 1;
    }
    .evrow .n {
      display: block;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      font-size: var(--sw-fs-sm);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .evrow .k {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
    }
    .evrow .k[data-kind='offline'] {
      color: var(--sw-danger);
    }
    .evnone {
      padding: var(--sw-s-3) var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    /* the list view */
    .listroom {
      min-block-size: 0;
      overflow: hidden;
    }
    .thumb {
      display: block;
      inline-size: calc(var(--sw-s-10) * 1.9);
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
    }
    .rowact {
      display: inline-flex;
      gap: var(--sw-s-1);
    }
    /* "עוד": the rows of the menu (inside sw-player-pop - a card beside the key, a sheet on a phone) */
    .menu {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .mrow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      min-block-size: var(--sw-s-10);
    }
    .mrow > span:first-child {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-medium);
      white-space: nowrap;
    }
    .menu hr {
      border: 0;
      border-block-start: thin solid var(--sw-border);
      margin: var(--sw-s-1) 0;
      inline-size: 100%;
    }
    .menu button.mrow {
      border: 0;
      background: transparent;
      font: inherit;
      color: inherit;
      cursor: pointer;
      padding: 0 var(--sw-s-2);
      margin-inline: calc(var(--sw-s-2) * -1);
      border-radius: var(--sw-r-md);
      text-align: start;
    }
    @media (hover: hover) and (pointer: fine) {
      .menu button.mrow:hover {
        background: var(--sw-surface-2);
      }
    }
    .menu button.mrow:active {
      background: var(--sw-surface-3);
    }
    .menu button.mrow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .menu sw-field {
      inline-size: auto;
      min-inline-size: calc(var(--sw-s-10) * 3);
    }
    .menu .note {
      padding-block-start: var(--sw-s-1);
    }
    /* the phone's toolbar: one row of keys - the area, the density, the search, tiles / list, "עוד" */
    .pbar2 {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      inline-size: 100%;
    }
    .pbar .sp {
      flex: 1;
      min-inline-size: 0;
    }
    /* the phone's keys are 44 px touch targets, shaped as the row's picker keys (.ikey) */
    .pbar .tbkey {
      flex: none;
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      border-radius: var(--sw-dd-radius, calc(var(--sw-s-2) + var(--sw-s-1) / 2));
    }
    .pbar2 sw-field.wsearch {
      flex: 1 1 100%;
      inline-size: auto;
    }
    /* a laptop / tablet: the one toolbar row a little tighter (see NARROW_BAR) */
    @media (min-width: 768px) and (max-width: 1279px) {
      sw-page {
        --sw-page-actions-gap: var(--sw-s-1h);
      }
      .pager.tb .pgtext {
        min-inline-size: calc(var(--sw-s-10) * 1.2);
      }
      /* step 4 (the design pass): the search starts from its smallest width here - with the focus mode's extra key (the events
         panel) the row was 8 px too wide at 1024 px and the full-wall key dropped to a second row */
      sw-field.tb.wsearch {
        flex-basis: calc(var(--sw-s-10) * 2.5);
        min-inline-size: calc(var(--sw-s-10) * 2.5);
      }
    }
    @media (max-width: 767px) {
      .wbody {
        flex-direction: column;
        gap: var(--sw-s-2);
      }
      .wmain {
        inline-size: 100%;
      }
      .band {
        flex-direction: column;
        padding: var(--sw-s-2);
      }
      .band .bh {
        inline-size: auto;
        flex-direction: row;
        align-items: baseline;
        justify-content: flex-start;
        gap: var(--sw-s-2);
        padding-inline: 0;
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
    // CAMWALL-REDESIGN-2630: the room is the grid, the list, the focus grid or the floor bands - whichever the wall shows
    const g = this.renderRoot.querySelector<HTMLElement>('[data-wall-room]');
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
    // (12 px 12 px 16 px on a phone)
    const hostBottomPad = this.full ? FULL_PAD : this.phone.matches ? 16 : 24;
    // CAMWALL-REDESIGN-2630 (no page scroll on a phone either): the shell's main area ends at the phone's bottom navigation - the wall and the
    // page's own bottom padding end above it (measured on a Pixel 7: the shell scrolled 5-8 px when the padding was not counted)
    const h = Math.round(window.innerHeight - gridBox.top - below - hostBottomPad - (this.full ? 0 : this.bottomNavReserve()));
    if (w !== this.box.w || h !== this.box.h) this.box = { w, h };
  };

  /** The height a floating bottom navigation (the phone shell) takes from the window's bottom; 0 on a desktop / tablet or without one. */
  private bottomNavReserve(): number {
    if (!this.phone.matches) return 0;
    const root = this.getRootNode() as ShadowRoot | Document;
    const under = root.elementsFromPoint?.(window.innerWidth / 2, window.innerHeight - 6) ?? [];
    const nav = under.find((el) => el !== this && !this.contains(el) && (el.localName === 'nav' || getComputedStyle(el).position === 'fixed'));
    return nav ? Math.max(0, window.innerHeight - nav.getBoundingClientRect().top) : 0;
  }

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
    return window.innerWidth >= 768 && this.fillOn;
  }

  /** CAMWALL-REDESIGN-2630 (owner decision 7): "מילוי האריח" - this device's switch in "עוד", else the installation's ui.wall_fill_screen. */
  private get fillOn(): boolean {
    return this.fillChoice === 'on' ? true : this.fillChoice === 'off' ? false : wallFillScreen(this.settings?.['ui.wall_fill_screen']);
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
    const cams = filterWallCameras(this.cams, this.filter, this.floorIdSet);
    if (!picked.length) return wallCameras(cams);
    if (this.cameras) return cams.filter((c) => picked.includes(c.id));
    const byId = new Map(cams.map((c) => [c.id, c]));
    return picked.map((id) => byId.get(id)).filter((c): c is Camera => !!c);
  }

  /** the listed floors' ids: a room key of "no floor" means none of THESE (wall-filter.ts inArea) */
  private get floorIdSet(): ReadonlySet<string> {
    return new Set(this.floors.map((f) => f.id));
  }

  private toggleTreeFloor(id: string) {
    const next = new Set(this.treeFolded);
    if (!next.delete(id)) next.add(id);
    this.treeFolded = next;
    writeKey(TREE_FOLDED_KEY, [...next].join(','));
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
    // WALL-PERF-2640: the plain step also turns the chrome's glass solid while this wall is shown (design/css.ts)
    document.documentElement.toggleAttribute('data-decode-lean', this.shortage.lean);
    this.measure();
    this.measureList();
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
    // WALL-PERF-2640 (MSE group): the starved MSE tiles that became stills are not live - and keep their slot (re-review N8: no
    // other tile opens a stream in their place; the page was short with them)
    const held = this.liveOrder.filter((id) => this.shortage.still.has(id)).length;
    const cap = Math.max(0, Math.min(this.liveCap, this.ceiling ?? this.liveCap, this.shortage.ceiling ?? this.liveCap) - held);
    const off = (id: string) => this.refused.has(id) || this.shortage.still.has(id);
    const wanted = new Set([...this.wanted].filter((id) => !off(id)));
    const next = typeof IntersectionObserver === 'undefined'
      ? new Set(this.liveOrder.filter((id) => !off(id)).slice(0, cap))
      : allocateLive(this.liveOrder, wanted, new Set([...this.liveSet].filter((id) => !off(id))), cap);
    if (!sameSet(next, this.liveSet)) this.liveSet = next;
  }

  /** N1: the relay refused this tile's stream for the remote cap (player-status code `remote_live_cap`). */
  private onPlayerStatus(e: Event) {
    const d = (e as CustomEvent<{ code?: string; status?: string; transport?: string }>).detail;
    const el = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.cam) as HTMLElement | undefined;
    const id = el?.dataset.cam;
    // WALL-PERF-2640 re-review (N15): a tile that plays again over another transport is a new connection for the shortage state
    if (id && d?.status === 'playing' && (d.transport === 'mse' || d.transport === 'webrtc')) this.shortage.played(id, d.transport);
    if (d?.code !== 'remote_live_cap') return;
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

  /** WALL-PERF-2640: a live tile says this device does not keep up with decoding (sw-live-player `player-decode`); `DecodeShortage`
   * weighs it. One log line per step. */
  private onPlayerDecode(e: Event) {
    const d = (e as CustomEvent<{ state?: string; share?: number | null; transport?: string }>).detail;
    if (d?.state !== 'starved') return;
    const el = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.cam) as HTMLElement | undefined;
    const id = el?.dataset.cam;
    if (!id) return;
    // re-review N4: the transport the tile says so over comes with the event (the tile may be reconnecting when the page is weighed)
    const via: ShortageVia = d.transport === 'mse' || d.transport === 'webrtc' ? d.transport : '';
    const step = this.shortage.report(id, this.liveSet, performance.now(), typeof d.share === 'number' ? d.share : null, this.mseTiles(), via);
    if (!step) return;
    if (step === 'mse-move') {
      // re-review N10: one after the other, not every socket of the group closed and opened in the same task
      this.shortage.moving.forEach((cam, i) => this.moveTimers.push(window.setTimeout(() => this.tileOf(cam)?.moveToWebrtc(), i * MSE_MOVE_GAP_MS)));
      console.warn('live wall: the MSE tiles of this page are not decoded well on this device;', this.shortage.moving.length, 'asked to play over WebRTC');
    } else if (step === 'mse-still') console.warn('live wall: the MSE tiles of this page are not decoded well on this device;', this.shortage.still.size, 'show stills, the WebRTC tiles stay live');
    else if (step === 'lean') console.warn('live wall: this device does not keep up with', this.liveSet.size, 'live tiles; plain tiles first');
    else if (step === 'shed') console.warn('live wall: this device does not keep up with', this.liveSet.size, 'live tiles; keeping', this.shortage.ceiling);
    else if (step === 'stream') console.warn('live wall: one stream is not decoded well on this device while the page is fine; nothing is taken off');
    else console.warn('live wall: fewer live tiles did not help twice; those steps are given back and the page stays as it is');
    this.shortageChanged();
  }

  private tileOf(id: string): SwCameraTile | null {
    return [...(this.renderRoot?.querySelectorAll<SwCameraTile>('sw-camera-tile[data-cam]') ?? [])].find((t) => t.dataset.cam === id) ?? null;
  }

  /** WALL-PERF-2640 (MSE group): the live tiles that play over MSE right now -> can this one play over WebRTC instead. The wall's own
   * transport choice decides first (an explicit MSE wall moves nothing). */
  private mseTiles(): Map<string, boolean> {
    const out = new Map<string, boolean>();
    const wall = this.tech?.transport ?? 'auto';
    for (const t of this.renderRoot?.querySelectorAll<SwCameraTile>('sw-camera-tile[data-cam]') ?? []) {
      const id = t.dataset.cam;
      if (id && this.liveSet.has(id) && t.playingTransport === 'mse') out.set(id, wall !== 'mse' && t.canMoveToWebrtc);
    }
    return out;
  }

  private shortageChanged() {
    this.shortageRev += 1;
    this.reallocate();
  }

  /** WALL-PERF-2640: "נסה שוב את כולן" on the note - the whole live budget and the usual look again (the device may have been busy
   * with something else). The note leaves with it, so the menu closes and the focus returns to its key. */
  private retryAllLive() {
    this.shortage.retry(performance.now());
    this.shortageChanged();
    this.menuOpen = false;
    this.menuAnchor?.focus();
  }

  /** (Re)start the snapshots' refresh with the period the settings give (called again once they are read). */
  private restartSnapTimer() {
    if (!this.isConnected) return; // 06:LW-1: never armed for an element that left the page
    this.poller.every('snap', snapshotRefreshMs(Number(this.settings?.['snapshots.max_age_s'] ?? 60)), () => this.stills.tick(stillTickIds(this.pageIds, this.inView, typeof IntersectionObserver !== 'undefined')));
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
    // CAMWALL-REDESIGN-2630: `?mode=focus|floors|grid` opens that mode (this visit); a camera screen's back button returns to the same page
    this.urlMode = hashParam('mode');
    this.page = returnPage(window.location.hash);
    this.offScreenEdit = registerScreenEdit({ id: 'wall-arrange', label: tr('סידור הקיר'), icon: 'grid', can: () => isApi() && this.canManage && !!this.cams?.length && !phoneRestricted('wall_arrange'), run: () => this.openSettings() }); // hidden on a phone with the option "הסתרת סידור קיר המצלמות בנייד" (UX guard, not security)
    void this.load();
    this.poller.every('poster', 60_000, () => {
      this.posterBust = Date.now();
    });
    // MEDIUM-REST-2540 (SCR-26): the wall stays open for days - a camera back online gets its player without a reload (not while the
    // arrangement dialog is open: it works on the list it was opened with)
    this.poller.every('cameras', CAMERA_REFRESH_MS, () => this.refreshCameras(), { when: () => this.cams !== null && !this.editingRows });
    // CAMWALL-REDESIGN-2630 (owner decision 8): the recent events - the marks on the tiles and the focus mode's panel
    this.poller.every('events', EVENTS_POLL_MS, () => this.loadEvents(), { when: () => this.wantEvents, fresh: false });
    // WALL-PERF-2640 review (H1): the way back from a decode shortage - one step up after a quiet wait (DecodeShortage.tick)
    // Re-review N3: nothing is observed while the tab is hidden (the poller does not run then), so a tick after a gap restarts the
    // quiet wait instead of counting the hidden time
    this.poller.every('decode', DECODE_RECOVER_POLL_MS, () => {
      const now = performance.now();
      if (document.hidden) return;
      if (this.decodeTickAt && now - this.decodeTickAt > DECODE_RECOVER_POLL_MS * 3) this.shortage.resume(now);
      this.decodeTickAt = now;
      if (this.shortage.tick(now)) this.shortageChanged();
    }, { fresh: false });
    this.restartSnapTimer();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.offScreenEdit?.();
    this.offScreenEdit = null;
    this.poller.cancel('poster');
    this.poller.cancel('snap');
    this.poller.cancel('cameras');
    this.poller.cancel('events');
    this.poller.cancel('decode');
    this.menuOpen = false;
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
    this.shortage.reset();
    this.shortageFor = null;
    this.decodeTickAt = 0;
    for (const t of this.moveTimers) window.clearTimeout(t);
    this.moveTimers = [];
    document.documentElement.removeAttribute('data-decode-lean');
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
    return this.savedView ? viewCount(this.viewChoice, this.viewCams?.cols ?? 0, this.viewCams?.rows ?? 0) : this.count || this.autoCount;
  }

  /** CAMWALL-REDESIGN-2630 (owner decision 5): the count a device starts with - the installation's ui.wall_count when it sets one, else by
   * the screen: 42 on a large screen (1600 px and up), 30 on a laptop or a tablet, 12 on a phone. */
  private get autoCount(): number {
    return parseDensity(this.settings?.['ui.wall_count'] as string | number | undefined) || defaultDensity(window.innerWidth, this.phone.matches);
  }

  /** The page maximum (ui.wall_layout_max, 100 by default). */
  private get layoutMax(): number {
    return wallMaxOf(this.settings?.['ui.wall_layout_max']);
  }

  /** The mode in force: the address's `?mode=`, else this device's choice, else the installation's (ui.wall_mode). A map selection is one
   * plain page. */
  private get mode(): WallMode {
    if (this.cameras) return 'grid';
    return wallModeOf(this.urlMode || this.modeChoice || this.settings?.['ui.wall_mode']);
  }

  private setMode(m: WallMode) {
    this.urlMode = '';
    this.modeChoice = m;
    writeKey(MODE_KEY, m);
    this.setPage(0);
    if (m === 'focus') void this.loadEvents();
  }

  private setListView(on: boolean) {
    this.listView = on;
    writeKey(VIEW_KEY, on ? 'list' : '');
    this.setPage(0);
  }

  private get marksMinutes(): number {
    return eventMarkMinutes(this.settings?.['ui.wall_event_marks']);
  }

  /** events.read somewhere (the server scopes the list to the caller's places); a refused read stops asking for this visit */
  private get eventsAllowed(): boolean {
    return isApi() && !this.eventsDenied && canAnywhere('events.read');
  }

  private get wantEvents(): boolean {
    return this.eventsAllowed && !!this.cams?.length && !this.full && (this.marksMinutes > 0 || this.mode === 'focus');
  }

  /** The recent events: the marks' minutes back, or the last 24 hours for the focus mode's panel. A failed read keeps what is shown. */
  private async loadEvents(): Promise<void> {
    if (!this.wantEvents) return;
    const now = Date.now();
    const back = this.mode === 'focus' ? 24 * 60 : this.marksMinutes;
    try {
      const r = await listEvents({ from: isoZ(now - back * 60_000), to: isoZ(now + 60_000), limit: 200 });
      if (!this.isConnected) return;
      this.events = r.events.filter((e) => !!e.camera_id);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        this.eventsDenied = true;
        this.events = null;
      }
    }
  }

  /** The tile marks: the latest fresh event of each camera (owner decision 8: an orange ring and a small tag). */
  private markMap(): Map<string, VmsEvent> {
    return this.events ? freshMarks(this.events, Date.now(), this.marksMinutes) : new Map();
  }

  private markText(e: VmsEvent | undefined): string {
    return e ? `${EVENT_LABEL[e.type] ?? EVENT_LABEL.other} ${clock(e.occurred_at)}` : '';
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
      this.rooms = list.rooms ?? [];
      // WALL-ROOMS-2630: a room filter stays while its room (and its floor, when it names one) is still listed
      if (!areaStillListed(this.areaFilter, this.floors, this.rooms)) {
        this.areaFilter = '';
        this.setPage(0); // review 08.12: the page index belonged to the narrower list
      }
      this.canManage = list.can_sync;
      this.settings = settings;
      this.restartSnapTimer();
      // CAMWALL-REDESIGN-2630: this device's last choice (any count 1-100 or "all"); none = the installation's / the screen's (autoCount)
      this.count = parseDensity(readKey(COUNT_KEY));
      void this.loadEvents();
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
      this.rooms = mergeById(this.rooms, list.rooms ?? []);
      if (!areaStillListed(this.areaFilter, this.floors, this.rooms)) {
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

  /** CAMWALL-SCALE-2590: the name search - from SEARCH_FROM cameras on (a small site needs none); every word must appear in the name. */
  private searchField(all: number, slot = true) {
    if (all < SEARCH_FROM && !this.query) return nothing;
    return html`<sw-field slot=${slot ? 'actions' : nothing} type="search" class="tb wsearch" data-wall-search placeholder=${tr('חיפוש מצלמה')} .value=${this.query}
      @input=${(e: Event) => this.typedQuery.call((e.target as HTMLElement & { value: string }).value ?? '')} @search-clear=${() => this.typedQuery.flush('')}></sw-field>`;
  }

  /** the wall's cameras in their order (the filter applied) when a tile opened a camera: the camera screen's previous / next */
  private orderIds: string[] = [];
  /** the cameras of the whole wall after the filter (the technical line's "of N") */
  private wallTotal = 0;
  /** the list view's measured row and header heights (sw-table draws them); 0 = not measured yet */
  private listRowPx = 0;
  private listHeadPx = 0;
  private menuAnchor: HTMLElement | null = null;

  private renderApi() {
    // CAMWALL-SCALE-2590: the filter (recorder, area, name search) narrows the wall and an explicit selection alike
    const enabled = this.cams ? filterWallCameras(this.cams, this.filter, this.floorIdSet) : this.cams;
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
    this.orderIds = pool.map((c) => c.id);
    this.wallTotal = cams.length;
    // CAMWALL-REDESIGN-2630 (owner, 10.12): one body for every mode - the side tree (a wide screen), the room (the grid, the focus grid, the
    // floor bands or the list), the events panel of the focus mode
    const marks = this.markMap();
    const mode = this.mode;
    const phone = this.phone.matches;
    const content = this.listView ? this.renderList(pool, marks) : mode === 'focus' ? this.renderFocus(pool, marks) : mode === 'floors' ? this.renderFloors(pool, marks) : this.renderGrid(pool, marks);
    const tree = !this.full && this.treeShown;
    const events = !this.full && mode === 'focus' && !this.listView && !phone && this.evOpen && this.eventsAllowed;
    return html`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0, this.box.h)}px`}>
      ${tree ? this.renderTree() : nothing}
      <div class="wmain" data-wall-main>
        ${content}
        ${phone && !this.full ? this.renderPager('below') : nothing}
        ${wanted.length ? html`<div class="note" data-wall-picked>${this.cameras ? tr('מפה: {n} מצלמות שנבחרו', { n: pool.length }) : tr('תצוגה שמורה "{name}": {n} מצלמות', { name: this.viewCams?.name ?? '', n: pool.length })}${pool.length < wanted.length && !filterActive(this.filter) ? ` ${tr('({n} לא זמינות)', { n: wanted.length - pool.length })}` : ''} ·<a href="#/live/wall">${tr('כל המצלמות')}</a>${this.fromMap ? html` · <a href="#" data-back-to-map @click=${(e: Event) => { e.preventDefault(); history.back(); }}>${tr('חזרה למפה')}</a>` : nothing}</div>` : nothing}
      </div>
      ${events ? this.renderEventsPanel(pool) : nothing}
    </div>`;
  }

  /** The live budget of a page of `shown` tiles (`n` = the page's size): the live order, the cap, the profile and the transport; the
   * technical line of "עוד" and the cap note follow it. */
  private budgetFor(shown: Camera[], n: number): { profile: 'sub' | 'main'; transport: Transport } {
    // hotfix: on the remote channel the budget is min(installation cap, remote.max_live_streams of this sign-in)
    const remoteCap = remoteVideo() ? Number(this.settings?.['remote.max_live_streams'] ?? 16) : null;
    const channelCap = effectiveLiveCap(this.settings?.['media.max_live_sessions'] ?? 16, remoteCap);
    // CAMWALL-SCALE-2590: and the per-page budget (media.wall_live_per_page); CAMWALL-REDESIGN-2630 (owner decision 6): a page of up to 100
    // plays live within that budget and shows refreshing stills beyond it (media.wall_stills_above, 0 = never, by default)
    const cap = pageLiveCap(channelCap, this.settings?.['media.wall_live_per_page'], n, this.settings?.['media.wall_stills_above']);
    this.pageIds = shown.map((c) => c.id);
    // WALL-PERF-2640 review (H1): what was learned about a decode shortage belongs to this page of this layout in this mode.
    // Re-review N6: a page that kept most of its cameras (the search box, a camera that dropped out) is the same page - the state
    // is kept and only clamped to it
    const shortageFor: ShortagePage = { mode: this.mode, full: this.full, layout: `${this.perPage}|${this.savedView ? 'view' : this.cameras ? 'pick' : ''}`, ids: this.pageIds };
    const was = this.shortageFor;
    if (!was || was.ids.length !== shortageFor.ids.length || was.ids.some((id, i) => id !== shortageFor.ids[i]) || was.mode !== shortageFor.mode || was.full !== shortageFor.full || was.layout !== shortageFor.layout) {
      if (was) {
        if (shortageCarries(was, shortageFor)) this.shortage.reclamp(new Set(shortageFor.ids));
        else this.shortage.reset();
      }
      this.shortageFor = shortageFor;
    }
    this.liveOrder = shown.filter((c) => streamable(c) && !isStill(c)).map((c) => c.id);
    this.liveCap = cap;
    // CAMWALL-SCALE-2590: a page of more than 16 tiles plays the sub profile whatever the choice (48 tiles are never 48 main streams)
    const profile = pageProfile(this.wallProfile(), n);
    // CAMWALL-SCALE-2590: an explicit WebRTC choice still moves to MSE on the wall when WebRTC gives no media (media.wall_mse_fallback)
    const transport: Transport = wallTransport(effectiveTransport(this.settings), this.settings?.['media.wall_mse_fallback']);
    const mediaCap = Number(this.settings?.['media.max_live_sessions'] ?? 16);
    this.capNote = this.liveOrder.length > cap
      ? { live: cap, of: this.liveOrder.length, where: remoteCap != null && remoteCap <= mediaCap && cap === remoteCap ? tr('גישה מרחוק') : tr('מדיה') }
      : null;
    this.tech = { shown: shown.length, total: this.wallTotal, profile, transport, cap, n };
    return { profile, transport };
  }

  /** One wall tile (every mode). `n` = the tiles of the page (compact from 9), `rowPx` the drawn row height (a short tile under 100 px). */
  private renderTile(c: Camera, o: { profile: 'sub' | 'main'; transport: Transport; n: number; rowPx: number; fit: 'contain' | 'cover' | 'fill'; style?: string; mark?: VmsEvent; onPick?: () => void; bare?: boolean; band?: boolean }) {
    const isLive = streamable(c) && !isStill(c) && this.liveSet.has(c.id);
    return html`<sw-camera-tile
      name=${o.bare ? '' : c.name}
      aria-label=${c.name}
      state=${c.status === 'online' ? 'live' : c.status === 'offline' ? 'offline' : 'unknown'}
      data-cam=${c.id}
      ?data-ev=${!!o.mark}
      ?live=${isLive}
      ?lean=${this.shortage.lean}
      flat
      ?caps=${!o.band}
      .decodeIssue=${this.shortage.own(c.id)}
      ?snapshotOnly=${streamable(c) && !isLive}
      .stillRefresh=${isStill(c) && streamable(c) ? c.still_refresh_s ?? 10 : 0}
      cameraId=${c.id}
      profile=${o.profile}
      ?autoProfile=${this.stream === 'auto'}
      fastFallback
      transport=${o.transport}
      .encoding=${c.encoding ?? null}
      poster=${c.status === 'offline' ? '' : snapshotUrl(c.id, isStill(c) ? undefined : streamable(c) && !isLive ? this.stills.bust(c.id, this.snapBust) : this.posterBust)}
      ?compact=${o.n >= 9}
      ?short=${o.n >= 9 && o.rowPx > 0 && o.rowPx < SHORT_TILE_PX}
      arrival=${wallArrivalForm(this.settings?.['ui.wall_arrival_badge'])}
      .mark=${this.markText(o.mark)}
      @player-status=${(e: Event) => this.onPlayerStatus(e)}
      @player-decode=${(e: Event) => this.onPlayerDecode(e)}
      fit=${o.fit}
      style=${o.style ?? ''}
      @click=${o.onPick ?? (() => this.openCamera(c.id))}></sw-camera-tile>`;
  }

  /** CAMWALL-REDESIGN-2630 (owner decisions 14, 18): a tile opens its camera; the camera screen returns to this wall (the same page and filter)
   * and steps through the wall's order. */
  private openCamera(id: string) {
    const label = this.savedView ? this.viewCams?.name || tr('תצוגה שמורה') : this.cameras ? tr('בחירה מהמפה') : tr('כל המצלמות');
    rememberOrigin({ href: window.location.hash || '#/live/wall', page: this.pageInfo.page, ids: this.orderIds, label });
    navigate(`/live/cameras/${id}`);
  }

  private floorName(c: Camera): string {
    const id = (c.floor_ids ?? []).find((f) => this.floors.some((x) => x.id === f));
    return id ? this.floors.find((f) => f.id === id)?.name ?? '' : '';
  }

  // ---------- the regular grid (A) ----------

  private renderGrid(pool: Camera[], marks: Map<string, VmsEvent>) {
    // CAMWALL-REDESIGN-2630 (owner decisions 5, 6): the density keys 12 / 20 / 30 / 42 / "all", up to 100 a page; a map selection is one page
    // (up to the maximum), a saved view follows its own cols x rows or the per-page choice made for it in this visit
    const max = this.layoutMax;
    const n = this.cameras ? Math.min(Math.max(1, pool.length), max) : this.savedView ? pageSize(this.perPage, pool.length, max, max) : densityPageSize(this.perPage, pool.length, max);
    // CAMWALL-SCALE-2590 (owner 08.12): a layout of N is N cameras a PAGE - every camera is reachable (pager, arrows, swipe); only the page
    // shown has tiles, so only its cameras stream (a page left behind closes its streams at once: its tiles leave the page)
    const paged = pageSlice(pool, n, this.page);
    const shown = paged.items;
    this.pageInfo = { page: paged.page, pages: paged.pages, from: paged.from, to: paged.to, total: pool.length };
    // A span is capped at 4 columns server-side already (CameraPatch), clamped again here defensively.
    const spanOf = (c: Camera) => Math.max(1, Math.min(c.grid_col_span, 4));
    // the fit is worked out for a FULL page (a short last page keeps the tile size of the others: nothing jumps between pages)
    const fitSpans = shown.map(spanOf);
    if (paged.pages > 1) while (fitSpans.length < n) fitSpans.push(1);
    // owner round 4 (1.7) / B2 review: columns are chosen first (override beats auto-fit beats the static ladder); fit only sizes the tiles
    // after, fed each camera's column span unclamped (fitTile() clamps each to the column count being tried)
    const fill = this.fillScreen;
    const narrow = window.innerWidth < 768;
    const autoFit = !narrow ? this.bestFit(fitSpans, fill) : null;
    const cols = this.colsOverride ? Math.min(this.colsOverride, Math.max(1, fitSpans.length)) : autoFit ? autoFit.cols : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 25 ? 5 : 6;
    // S1: below 768px without a manual override, the phone media query caps the RENDERED grid at min(cols, 2) columns
    const gridCols = !this.colsOverride && narrow ? Math.min(cols, 2) : cols;
    let fit: { cols: number; tile: number; tileH: number } | null = autoFit && !this.colsOverride ? autoFit : null;
    if (this.box.w && (this.colsOverride || !fit)) {
      // the same sizing as bestFit()'s own search (fitTile), only at the column count chosen above; a manual column choice on a phone is
      // sized by WIDTH only (owner 2026-09-30: a one-column wall of 11 cameras must not become a strip of small tiles)
      const tile = this.fitTile(fitSpans.map((s) => Math.min(s, gridCols)), cols, this.box.w, narrow ? 0 : this.box.h, fill);
      if (tile.w > 80 && Number.isFinite(tile.w)) fit = { cols, tile: roundTile(tile.w, fill && this.box.h > 120), tileH: roundTile(tile.h, fill && this.box.h > 120) };
    }
    // CAMWALL-REDESIGN-2630 (no page scroll on a control screen): on a phone the rows share the room's height too, while a row stays 48 px
    // or taller (a page of 12 in two columns); a manual column choice keeps its width-sized tiles
    let phoneRow = 0;
    if (narrow && !this.colsOverride && this.box.h > 120) {
      const rows = simulateStrictRows(fitSpans.map((s) => Math.min(s, gridCols)), gridCols);
      const th = Math.floor((this.box.h - (rows - 1) * wallGap()) / Math.max(1, rows));
      if (th >= PHONE_ROW_MIN) phoneRow = th;
    }
    // CAMWALL-FILL-2620: the tiles take their cells only where the fit is the one the browser draws (768 px and up, measured)
    const filled = (fill && !!fit && this.box.h > 120) || phoneRow > 0;
    const tilePx = fit && (this.colsOverride || !narrow) ? fit.tile : 0;
    const tileH = phoneRow || (fit ? fit.tileH : 0);
    const rowPx = phoneRow || (filled && fit ? fit.tileH : (tilePx * 9) / 16);
    const gapPx = wallGap();
    const { profile, transport } = this.budgetFor(shown, n);
    const fitSetting = this.settings?.['media.wall_fit'];
    return html`
      <div class="grid ${fit || phoneRow ? 'fit' : ''} ${filled ? 'fill' : ''}" data-wall-room style="--cols:${cols};--tile:${fit ? `${fit.tile}px` : 'auto'}${filled ? `;--tile-h:${tileH}px` : ''}" data-wall-cols=${cols} ?data-wall-cols-manual=${!!this.colsOverride} ?data-wall-fill=${filled}
        ?data-paged=${paged.pages > 1} data-wall-page-index=${paged.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${repeat(shown, (c) => c.id, (c) => {
          const span = Math.min(spanOf(c), gridCols);
          // A span-N tile is N columns wide at ONE row's height (owner decisions 2026-09-27: edge to edge, stretched rather than cropped);
          // CAMWALL-FILL-2620: with the tiles filling their cells the row height is the grid's own (grid-auto-rows) - no ratio at all
          const ratio = span > 1 && !filled ? (tilePx ? `${span * tilePx + (span - 1) * gapPx} / ${(tilePx * 9) / 16}` : `${16 * span} / 9`) : '';
          return this.renderTile(c, { profile, transport, n, rowPx, fit: wallTileFit(fitSetting, span), mark: marks.get(c.id), style: `grid-column: span ${span}${ratio ? `; aspect-ratio: ${ratio}` : ''}` });
        })}
      </div>
    `;
  }

  // ---------- the focus mode (B, "מוקד") ----------

  /** the camera of the latest fresh event on the list (the focus when none was picked) */
  private latestEventCamera(pool: Camera[]): string {
    const ids = new Set(pool.map((c) => c.id));
    let best: VmsEvent | null = null;
    for (const e of this.events ?? []) if (e.camera_id && ids.has(e.camera_id) && e.type !== 'offline' && (!best || Date.parse(e.occurred_at) > Date.parse(best.occurred_at))) best = e;
    return best?.camera_id ?? '';
  }

  private get focusCount(): number {
    return this.phone.matches ? FOCUS_PHONE : focusKey(this.focusN || defaultFocus(window.innerWidth, false));
  }

  private renderFocus(pool: Camera[], marks: Map<string, VmsEvent>) {
    const phone = this.phone.matches;
    const k = this.focusCount;
    const shape = focusShape(k, phone);
    const focus = pickFocus(pool, this.focusId, this.latestEventCamera(pool));
    const rest = focus ? pool.filter((c) => c.id !== focus.id) : pool;
    const paged = pageSlice(rest, k, this.page);
    this.pageInfo = { page: paged.page, pages: paged.pages, from: paged.from, to: paged.to, total: rest.length };
    const shown = focus ? [focus, ...paged.items] : paged.items;
    const { profile, transport } = this.budgetFor(shown, shown.length);
    const rowPx = this.box.h > 0 ? (this.box.h - (shape.rows - 1) * WALL_GAP) / shape.rows : 0;
    const fit = wallTileFit(this.settings?.['media.wall_fit'], 1);
    const place = focus ? this.floorName(focus) : '';
    return html`<div class="cells" data-wall-room data-wall-focus-grid style=${`--c:${shape.cols};--r:${shape.rows};block-size:${Math.max(0, this.box.h)}px`}
        ?data-paged=${paged.pages > 1} data-wall-page-index=${paged.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${focus
        ? html`<div class="focus" ?data-lean=${this.shortage.lean} ?data-live=${streamable(focus) && !isStill(focus) && this.liveSet.has(focus.id)} style=${`grid-column: 1 / span ${shape.fc}; grid-row: 1 / span ${shape.fr}`} data-wall-focus=${focus.id}>
            ${this.renderTile(focus, { profile: this.stream === 'sub' ? 'sub' : 'main', transport, n: 1, rowPx: 0, fit, mark: marks.get(focus.id), bare: true })}
            <span class="vtop">${focus.name}${place ? html`<small>· ${place}</small>` : nothing}</span>
            <div class="vbar" role="toolbar" aria-label=${tr('המצלמה במוקד')}>
              <a href=${`#/investigate/playback?camera=${encodeURIComponent(focus.id)}`} data-wall-focus-recordings title=${tr('הקלטות')} aria-label=${tr('הקלטות')}><sw-icon name="history" size=${18}></sw-icon></a>
              <button type="button" data-wall-focus-open title=${tr('פתיחת המצלמה')} @click=${() => this.openCamera(focus.id)}><sw-icon name="expand" size=${18}></sw-icon>${phone ? nothing : tr('פתיחה')}</button>
            </div>
          </div>`
        : nothing}
      ${repeat(paged.items, (c) => c.id, (c) => this.renderTile(c, { profile, transport, n: shown.length, rowPx, fit, mark: marks.get(c.id), onPick: () => (this.focusId = c.id) }))}
    </div>`;
  }

  /** The focus mode's events panel (owner decision 8, "ב"): the last day's events of the wall's cameras, newest first; a row puts its camera
   * in focus. Needs events.read; the recorders must send events. */
  private renderEventsPanel(pool: Camera[]) {
    const byId = new Map(pool.map((c) => [c.id, c]));
    const kinds: SegmentOption[] = [
      { value: 'all', label: tr('הכול') },
      { value: 'motion', label: tr('תנועה') },
      { value: 'line', label: tr('קו') },
      { value: 'offline', label: tr('ניתוק') },
    ];
    const match = (e: VmsEvent) => this.evKind === 'all' || (this.evKind === 'motion' ? e.type === 'motion' || e.type === 'person' || e.type === 'vehicle' : this.evKind === 'line' ? e.type === 'line' || e.type === 'field' : e.type === 'offline' || e.type === 'tamper');
    const list = (this.events ?? []).filter((e) => !!e.camera_id && byId.has(e.camera_id) && match(e)).sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at)).slice(0, 40);
    return html`<sw-card class="side" data-wall-events><div class="sidein">
      <div class="sidehead"><h2>${tr('אירועים')}</h2><span class="note">${tr('24 השעות האחרונות')}</span></div>
      <sw-segmented size="sm" block label=${tr('סוג אירוע')} data-wall-events-kind .options=${kinds} .value=${this.evKind} @change=${(e: CustomEvent<SegmentedChange>) => (this.evKind = e.detail.value as 'all' | 'motion' | 'line' | 'offline')}></sw-segmented>
      <div class="sidescroll">
        ${list.length
          ? html`<div class="evlist">${list.map((e) => {
              const c = byId.get(e.camera_id ?? '');
              if (!c) return nothing;
              return html`<button type="button" class="evrow" data-wall-event=${e.id} aria-current=${String(this.focusId === c.id)} @click=${() => (this.focusId = c.id)}>
                ${e.thumbnail ? html`<img alt="" loading="lazy" src=${thumbnailUrl(e.id)} />` : c.status === 'offline' ? html`<span class="noimg"></span>` : html`<img alt="" loading="lazy" src=${snapshotUrl(c.id, this.posterBust)} />`}
                <span><span class="n">${c.name}</span><span class="k" data-kind=${e.type}>${EVENT_LABEL[e.type] ?? EVENT_LABEL.other} · ${clock(e.occurred_at)}</span></span>
              </button>`;
            })}</div>`
          : html`<div class="evnone" data-wall-events-empty>${this.events === null ? tr('טוען אירועים…') : tr('אין אירועים ב־24 השעות האחרונות')}</div>`}
      </div>
      <a class="all" href="#/investigate/events">${tr('כל האירועים')}</a>
    </div></sw-card>`;
  }

  // ---------- the floors mode (C, the operator wall) ----------

  private renderFloors(pool: Camera[], marks: Map<string, VmsEvent>) {
    const phone = this.phone.matches;
    const groups = floorGroups(pool, this.floors, tr('בלי קומה'));
    const pages = floorPages(groups, floorsPerPage(this.floorsPer, groups.length), WALL_PAGE_LIMIT);
    const page = clampPage(this.page, pages.length);
    const shownGroups = pages[page] ?? [];
    const shown = shownGroups.flatMap((g) => g.cams);
    this.pageInfo = { page, pages: Math.max(1, pages.length), from: shown.length ? 1 : 0, to: shown.length, total: pool.length, label: shownGroups.map((g) => g.name).join(' · ') };
    const { profile, transport } = this.budgetFor(shown, shown.length);
    const headH = phone ? BAND_HEAD_H_PHONE : 0;
    const b = floorBands(shownGroups.map((g) => g.cams.length), this.box.w, this.box.h, { gap: WALL_GAP, bandGap: WALL_GAP, bandPad: BAND_PAD, headW: phone ? 0 : BAND_HEAD_W + WALL_GAP, headH, minCols: phone ? 2 : 3, maxCols: phone ? 2 : 18 });
    const totalRows = b.rows.reduce((a, r) => a + r, 0) || 1;
    const rowPx = (this.box.h - shownGroups.length * (BAND_PAD + headH) - (totalRows - 1) * WALL_GAP) / totalRows;
    const fit = wallTileFit(this.settings?.['media.wall_fit'], 1);
    return html`<div class="bands" data-wall-room data-wall-floors style=${`block-size:${Math.max(0, this.box.h)}px`}
        ?data-paged=${pages.length > 1} data-wall-page-index=${page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${shownGroups.map((g, i) => {
        const off = g.cams.filter((c) => c.status !== 'online').length;
        const evn = g.cams.filter((c) => marks.has(c.id)).length;
        return html`<section class="band" style=${`flex: ${b.rows[i] ?? 1} 1 0`} data-wall-floor=${g.id} aria-label=${g.name}>
          <div class="bh"><b>${g.name}</b><span>${tr('{n} מצלמות', { n: g.cams.length })}</span>${off ? html`<span class="bad">${tr('{n} מנותקות', { n: off })}</span>` : nothing}${evn ? html`<span class="evn">${tr('{n} עם אירוע', { n: evn })}</span>` : nothing}</div>
          <div class="cells" style=${`--c:${b.cols};--r:${b.rows[i] ?? 1}`}>${repeat(g.cams, (c) => c.id, (c) => this.renderTile(c, { profile, transport, n: shown.length, rowPx, fit, mark: marks.get(c.id), band: true }))}</div>
        </section>`;
      })}
    </div>`;
  }

  private get floorsPer(): FloorsPer {
    return floorsPerOf(this.floorsChoice, window.innerWidth, this.phone.matches);
  }

  // ---------- the list view (owner decision 10) ----------

  private renderList(pool: Camera[], marks: Map<string, VmsEvent>) {
    const phone = this.phone.matches;
    const size = listRowsFit(this.box.h, this.listRowPx || (phone ? LIST_ROW_PHONE : LIST_ROW), phone ? 0 : this.listHeadPx || LIST_HEAD);
    const paged = pageSlice(pool, size, this.page);
    this.pageInfo = { page: paged.page, pages: paged.pages, from: paged.from, to: paged.to, total: pool.length };
    // the list streams nothing: a still of each camera
    this.pageIds = paged.items.map((c) => c.id);
    this.liveOrder = [];
    this.capNote = null;
    this.tech = { shown: paged.items.length, total: this.wallTotal, profile: this.wallProfile(), transport: wallTransport(effectiveTransport(this.settings), this.settings?.['media.wall_mse_fallback']), cap: 0, n: size };
    const last = new Map<string, VmsEvent>();
    for (const e of this.events ?? []) if (e.camera_id && (!last.has(e.camera_id) || Date.parse(last.get(e.camera_id)!.occurred_at) < Date.parse(e.occurred_at))) last.set(e.camera_id, e);
    type Row = { id: string; cam: Camera };
    const rows: Row[] = paged.items.map((c) => ({ id: c.id, cam: c }));
    const stop = (e: Event) => e.stopPropagation();
    const columns: TableColumn<Row>[] = [
      { key: 'thumb', label: '', width: 'calc(var(--sw-s-10) * 2.4)', card: 'hide', render: (r) => (r.cam.status === 'offline' ? html`<span class="thumb"></span>` : html`<img class="thumb" alt="" loading="lazy" src=${snapshotUrl(r.cam.id, this.posterBust)} />`) },
      { key: 'name', label: tr('מצלמה'), card: 'title', kind: 'truncate', render: (r) => html`<b>${r.cam.name}</b>${marks.has(r.cam.id) ? html` <span class="note" data-wall-list-mark>· ${this.markText(marks.get(r.cam.id))}</span>` : nothing}` },
      { key: 'place', label: tr('קומה'), card: 'meta', render: (r) => this.floorName(r.cam) || '—' },
      { key: 'rec', label: tr('מקליט'), hideBelow: 'tablet', render: (r) => [r.cam.recorder_name, r.cam.channel ? tr('ערוץ {n}', { n: r.cam.channel }) : ''].filter(Boolean).join(' · ') || '—' },
      { key: 'state', label: tr('מצב'), card: 'badge', render: (r) => html`<sw-badge kind=${r.cam.status === 'online' ? 'live' : r.cam.status === 'offline' ? 'offline' : 'unknown'}></sw-badge>` },
      { key: 'ev', label: tr('אירוע אחרון'), card: 'meta', render: (r) => { const e = last.get(r.cam.id); return e ? `${EVENT_LABEL[e.type] ?? EVENT_LABEL.other} · ${clock(e.occurred_at)}` : '—'; } },
      { key: 'act', label: '', kind: 'actions', hideBelow: 'phone', render: (r) => html`<span class="rowact">
          <sw-button variant="ghost" size="sm" iconOnly icon="play" label=${tr('צפייה חיה')} data-wall-list-live=${r.cam.id} @click=${(e: Event) => { stop(e); this.openCamera(r.cam.id); }}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="history" label=${tr('הקלטות')} @click=${(e: Event) => { stop(e); navigate('/investigate/playback', { camera: r.cam.id }); }}></sw-button>
        </span>` },
    ];
    return html`<div class="listroom" data-wall-room data-wall-list style=${`block-size:${Math.max(0, this.box.h)}px`}>
      <sw-table dense .columns=${columns as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]} .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-wall-list-row': String(r.id) })} @row-select=${(e: CustomEvent<{ id: string }>) => this.openCamera(e.detail.id)}></sw-table>
    </div>`;
  }

  /** The list's real row and header heights (the table draws them; a phone row is a card): the rows a page holds follow them. */
  private measureList() {
    if (!this.listView) return;
    const table = this.renderRoot.querySelector('sw-table');
    const root = table?.shadowRoot;
    const row = root?.querySelector<HTMLElement>('tbody tr');
    if (!row) return;
    const rowPx = Math.ceil(row.getBoundingClientRect().height);
    const head = root?.querySelector<HTMLElement>('thead');
    const headPx = head ? Math.ceil(head.getBoundingClientRect().height) : 0;
    if (rowPx > 20 && (Math.abs(rowPx - this.listRowPx) > 1 || Math.abs(headPx - this.listHeadPx) > 1)) {
      this.listRowPx = rowPx;
      this.listHeadPx = headPx;
      this.requestUpdate();
    }
  }

  // ---------- the area tree (owner decision 4) ----------

  /** CAMWALL-FOLLOWUP-2631: what the tree, the area dropdown and the area filter read - the server's list, or (no backend) the demo wall's
   * cameras with their floors and rooms (fixtures/catalog.ts), so the demo shows the rooms too */
  private get placeData(): { cams: readonly { id: string; status: string; recorder_id: string; floor_ids?: string[]; room_id?: string | null }[]; floors: readonly { id: string; name: string }[]; rooms: readonly { id: string; name: string; floor_id?: string | null }[] } {
    if (!isApi()) return { cams: DEMO_TREE, floors: demoWallFloors, rooms: demoWallRooms };
    return { cams: this.cams ? wallCameras(this.cams) : [], floors: this.floors, rooms: this.rooms };
  }

  /** the area filter in force: the stored one, or in the demo only one that names a demo floor / room (a real site's key is ignored) */
  private get areaKey(): string {
    if (isApi()) return this.areaFilter;
    return areaStillListed(this.areaFilter, demoWallFloors, demoWallRooms) ? this.areaFilter : '';
  }

  /** the tree / the area dropdown are offered with two or more floors or recorders, never on an explicit selection */
  private get treeAvailable(): boolean {
    const p = this.placeData;
    return !this.explicit && treeUseful(p.floors.length, isApi() ? this.recorders.length : 0, p.rooms.length);
  }

  /** the side tree (owner decision 4): a large screen only (1600 px and up), ui.wall_tree on, and open (this device's choice, open by default);
   * a laptop, a tablet and a phone use the area dropdown */
  private get treeShown(): boolean {
    return !this.phone.matches && window.innerWidth >= WIDE_MIN && this.treeAvailable && this.treeSetting && (this.treeOpen ?? true);
  }

  private get treeSetting(): boolean {
    return flagSetting(this.settings?.['ui.wall_tree'], true);
  }

  private setTreeOpen(open: boolean) {
    this.treeOpen = open;
    writeKey(TREE_KEY, open ? 'open' : 'closed');
  }

  private renderTree() {
    const { cams: all, floors, rooms } = this.placeData;
    return html`<sw-card class="side" data-wall-tree><div class="sidein">
      <div class="sidehead"><h2>${tr('אזורים')}</h2><button type="button" class="tbkey" data-wall-tree-fold aria-label=${tr('קיפול העץ')} title=${tr('קיפול העץ')} @click=${() => this.setTreeOpen(false)}><sw-icon name="chevron" size=${16}></sw-icon></button></div>
      <div class="sidescroll">
        ${floors.length || rooms.length ? html`<sw-place-tree heading="" .rows=${wallTreeRows(all, floors, tr('כל הבניין'), rooms, this.treeFolded)} .selected=${this.areaKey || 'all'} data-wall-place-tree
          @place-select=${(e: CustomEvent<string>) => this.setArea(e.detail === 'all' ? '' : e.detail)}
          @place-toggle=${(e: CustomEvent<string>) => this.toggleTreeFloor(e.detail)}></sw-place-tree>` : nothing}
        ${isApi() && this.recorders.length >= 2
          ? html`<div class="lbl">${tr('מקליטים')}</div>
            <div class="chips">${this.recorders.map((r) => html`<sw-chip ?selected=${this.recorderFilter === r.id} icon="storage" .count=${all.filter((c) => c.recorder_id === r.id).length} data-wall-recorder-chip=${r.id} @click=${() => this.setRecorder(this.recorderFilter === r.id ? '' : r.id)}>${r.name}</sw-chip>`)}</div>`
          : nothing}
      </div>
    </div></sw-card>`;
  }

  /** the area dropdown (a laptop, a phone, or the tree folded): the building, its floors and the recorders - one choice */
  private areaItems(): DropdownItem[] {
    const { cams: all, floors: listed, rooms: roomList } = this.placeData;
    const floors = listed.map((f) => ({ id: `f:${f.id}`, label: f.name, group: tr('קומות'), count: all.filter((c) => (c.floor_ids ?? []).includes(f.id)).length })).filter((i) => i.count > 0);
    const recs = isApi() && this.recorders.length >= 2 ? this.recorders.map((r) => ({ id: `r:${r.id}`, label: r.name, group: tr('מקליטים'), count: all.filter((c) => c.recorder_id === r.id).length })) : [];
    // WALL-ROOMS-2630: the rooms, a group per floor (the tree's rows - every floor open); a room of cameras on no floor: its own group
    const rooms = wallTreeRows(all, listed, '', roomList)
      .filter((r) => parseRoomKey(r.id))
      .map((r) => {
        const floor = parseRoomKey(r.id)?.floor ?? '';
        return { id: `f:${r.id}`, label: r.name, group: floor ? `${listed.find((f) => f.id === floor)?.name ?? ''} · ${tr('חדרים')}` : tr('חדרים'), count: r.count ?? 0 };
      });
    return [{ id: 'all', label: tr('כל הבניין'), count: all.length }, ...floors, ...rooms, ...recs];
  }

  private get areaValue(): string {
    return isApi() && this.recorderFilter ? `r:${this.recorderFilter}` : this.areaKey ? `f:${this.areaKey}` : 'all';
  }

  private pickArea(id: string) {
    if (id.startsWith('f:')) {
      this.setRecorder('');
      this.setArea(id.slice(2));
    } else if (id.startsWith('r:')) {
      this.setArea('');
      this.setRecorder(id.slice(2));
    } else {
      this.setArea('');
      this.setRecorder('');
    }
  }

  private areaDropdown() {
    return html`<sw-dropdown slot="actions" class="tb" data-wall-area tall label=${tr('אזור')} icon="layers"
      dd-style=${this.tabsMode.ddStyle} dd-size=${DESK_DD_SIZE} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${this.areaItems()} .value=${this.areaValue} @change=${(e: CustomEvent<DropdownChange>) => this.pickArea(e.detail.id)}></sw-dropdown>`;
  }

  /** the phone's area picker: a native select (the phone's own picker) under an icon key */
  private areaSelectEl(title: string) {
    const items = this.areaItems();
    const v = this.areaValue;
    // the groups in the list's own order: the floors, (WALL-ROOMS-2630) the rooms of each floor, the recorders
    const groups = [...new Set(items.map((i) => i.group).filter((g): g is string => !!g))];
    return html`<select aria-label=${tr('אזור')} data-wall-area title=${title} @change=${(e: Event) => this.pickArea((e.target as HTMLSelectElement).value)}>
      <option value="all" ?selected=${v === 'all'}>${tr('כל הבניין')}</option>
      ${groups.map((g) => html`<optgroup label=${g}>${items.filter((i) => i.group === g).map((i) => html`<option value=${i.id} ?selected=${i.id === v}>${i.label}</option>`)}</optgroup>`)}
    </select>`;
  }

  // ---------- the density keys (owner decisions 5, 6) ----------

  /** the key a saved view's count marks: an exact key, else none (a 3 x 2 view shows 6 a page) */
  private densityValue(total: number): string {
    const keys = densityKeys(total, this.layoutMax);
    if (!this.savedView) return densityKeyId(this.perPage, total, this.layoutMax);
    return keys.find((k) => (k.all ? this.perPage >= total : k.n === this.perPage))?.id ?? '';
  }

  private setFocusN(n: number) {
    this.focusN = n;
    writeKey(FOCUS_N_KEY, String(n));
    this.setPage(0);
  }

  private setFloorsPer(v: FloorsPer) {
    this.floorsChoice = v;
    writeKey(FLOORS_KEY, v);
    this.setPage(0);
  }

  /** The toolbar's density: the regular grid's 12 / 20 / 30 / 42 / "all", the focus mode's 1+7 ... 1+46, the floors mode's floors a page. */
  private densityControl(total: number) {
    if (this.cameras || this.listView) return nothing;
    const mode = this.mode;
    if (mode === 'focus') {
      const options: SegmentOption[] = FOCUS_STEPS.map((n) => ({ value: String(n), label: `1+${n}`, attrs: { 'data-wall-focus-n': String(n) } }));
      return html`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${tr('מצלמות סביב המוקד')} .options=${options} .value=${String(this.focusCount)}
        @change=${(e: CustomEvent<SegmentedChange>) => this.setFocusN(Number(e.detail.value))}></sw-segmented>`;
    }
    if (mode === 'floors') {
      const options: SegmentOption[] = [
        { value: 'one', label: tr('קומה'), attrs: { 'data-wall-floors-per': 'one' } },
        { value: 'two', label: tr('שתי קומות'), attrs: { 'data-wall-floors-per': 'two' } },
        { value: 'all', label: tr('כל הבניין'), attrs: { 'data-wall-floors-per': 'all' } },
      ];
      return html`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${tr('קומות בעמוד')} .options=${options} .value=${this.floorsPer}
        @change=${(e: CustomEvent<SegmentedChange>) => this.setFloorsPer(e.detail.value as FloorsPer)}></sw-segmented>`;
    }
    const keys = densityKeys(total, this.layoutMax);
    if (keys.length < 2) return nothing;
    const options: SegmentOption[] = keys.map((k) => ({ value: k.id, label: k.all ? (window.innerWidth < NARROW_BAR ? tr('הכול') : tr('הכול {n}', { n: total })) : String(k.n), title: k.all ? tr('כל המצלמות ({n})', { n: total }) : tr('{n} בעמוד', { n: k.n }), attrs: { 'data-wall-density-key': k.id } }));
    return html`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${tr('מצלמות בעמוד')} .options=${options} .value=${this.densityValue(total)}
      @change=${(e: CustomEvent<SegmentedChange>) => this.pickCount(e.detail.value === 'all' ? COUNT_ALL : Number(e.detail.value))}></sw-segmented>`;
  }

  /** the phone's density picker (a native select under an icon key) */
  private densitySelect(total: number, title: string) {
    const keys = densityKeys(total, this.layoutMax);
    const id = this.densityValue(total);
    return html`<select aria-label=${tr('מספר מצלמות')} data-wall-count-select title=${title} @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; this.pickCount(v === 'all' ? COUNT_ALL : Number(v)); }}>
      ${id ? nothing : html`<option value="" selected disabled>${tr('{n} מצלמות', { n: this.perPage })}</option>`}
      ${keys.map((k) => html`<option value=${k.id} ?selected=${k.id === id}>${k.all ? tr('כל המצלמות ({n})', { n: total }) : tr('{n} מצלמות', { n: k.n })}</option>`)}
    </select>`;
  }

  // ---------- pages, keyboard, swipe, the full-wall mode (CAMWALL-SCALE-2590) ----------

  /** CAMWALL-FOLLOWUP-2631: the demo wall's cameras after the area filter (a demo floor or room of the tree / the area dropdown) */
  private demoCams() {
    const area = this.areaKey;
    if (!area) return demoWall;
    const inIt = new Set(DEMO_TREE.filter((c) => inArea(c, area, DEMO_FLOOR_IDS)).map((c) => c.id));
    return demoWall.filter((c) => inIt.has(c.id));
  }

  private renderDemo() {
    const pool = this.demoCams();
    const count = effectiveCount(this.count || 9, pool.length);
    const cams = pool.slice(0, count);
    // NOSCROLL-297: the demo wall is sized like the real one (bestFit: the tiles as big as fit the window, no page scroll on a desktop)
    // CAMWALL-FILL-2620: and filled like it ("מילוי המסך באריחים")
    const fill = this.fillScreen;
    const fit = window.innerWidth >= 768 ? this.bestFit(cams.map(() => 1), fill) : null;
    const filled = fill && !!fit;
    const cols = fit ? fit.cols : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
    const wall = html`
      <div class="grid ${fit ? 'fit' : ''} ${filled ? 'fill' : ''}" data-wall-room style="--cols:${cols};--tile:${fit ? `${fit.tile}px` : 'auto'}${filled && fit ? `;--tile-h:${fit.tileH}px` : ''}" ?data-wall-fill=${filled}>
        ${cams.map((c) => html`<sw-camera-tile name=${c.name} data-demo-cam=${c.id} meta=${`${c.floor} · ${this.stream === 'auto' ? (count > 4 ? tr('משני') : tr('ראשי')) : this.stream === 'main' ? tr('ראשי') : tr('משני')}`} state=${c.state} scene=${demoScene[c.id] ?? 'lobby'} ?compact=${count >= 9} @click=${() => navigate(`/live/cameras/${c.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${tr('נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.', { n: count })}</div>
    `;
    // CAMWALL-FOLLOWUP-2631: the area tree beside the demo wall on a large screen, as on a real site (floors, their rooms, a room off the map)
    if (this.full || !this.treeShown) return wall;
    return html`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0, this.box.h)}px`}>${this.renderTree()}<div class="wmain" data-wall-main>${wall}</div></div>`;
  }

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
   * typing, inside a dialog, the "עוד" menu or an open list, or with a modifier key. */
  private onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const path = e.composedPath();
    const busy = path.some((n) => n instanceof HTMLElement && (/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) || n.isContentEditable || n.tagName === 'SW-DIALOG' || n.tagName === 'SW-PLAYER-POP' || n.getAttribute('role') === 'listbox'));
    if (busy || this.editingRows || this.menuOpen) return;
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
      this.menuOpen = false;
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

  /** The pager: "‹ עמוד x מתוך y ›" (the floors mode: the floors shown). In the toolbar on a desktop, its own row under the grid on a phone;
   * nothing with one page. */
  private renderPager(place: 'toolbar' | 'below') {
    const { page, pages, from, to, total, label } = this.pageInfo;
    if (pages <= 1) return nothing;
    const range = label || tr('מצלמות {from}–{to} מתוך {total}', { from, to, total });
    return html`<div slot=${place === 'toolbar' ? 'actions' : nothing} class="pager ${place === 'toolbar' ? 'tb' : ''}" role="group" aria-label=${tr('עמודים')} data-wall-pager data-place=${place}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${tr('העמוד הקודם')} title=${tr('העמוד הקודם')} @click=${() => this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${range}>${place === 'toolbar' && window.innerWidth < NARROW_BAR ? `${page + 1} / ${pages}` : tr('עמוד {page} מתוך {pages}', { page: page + 1, pages })}</span>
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

  // ---------- the toolbar's keys and "עוד" (owner decision 9) ----------

  private setFill(on: boolean) {
    this.fillChoice = on ? 'on' : 'off';
    writeKey(FILL_KEY, this.fillChoice);
  }

  private toggleEvents() {
    this.evOpen = !this.evOpen;
    writeKey(EVENTS_KEY, this.evOpen ? '' : 'closed');
  }

  private get canArrange(): boolean {
    return isApi() && this.canManage && !!this.cams?.length && !phoneRestricted('wall_arrange');
  }

  private key(attr: string, icon: IconName, label: string, pressed: boolean | null, click: (e: Event) => void, slot = true) {
    return html`<button slot=${slot ? 'actions' : nothing} type="button" class="tbkey" data-wall-key-name=${attr} aria-label=${label} title=${label} aria-pressed=${pressed === null ? nothing : String(pressed)} @click=${click}><sw-icon name=${icon} size=${18}></sw-icon></button>`;
  }

  private viewSeg(slot: boolean, iconsOnly: boolean) {
    const options: SegmentOption[] = [
      { value: 'tiles', label: tr('אריחים'), icon: html`<sw-icon name="grid" size=${15}></sw-icon>`, attrs: { 'data-wall-view-key': 'tiles' } },
      { value: 'list', label: tr('רשימה'), icon: html`<sw-icon name="list" size=${15}></sw-icon>`, attrs: { 'data-wall-view-key': 'list' } },
    ];
    return html`<sw-segmented slot=${slot ? 'actions' : nothing} class="tb" size="sm" data-wall-view label=${tr('תצוגה')} labels=${iconsOnly ? 'none' : 'all'} .options=${options} .value=${this.listView ? 'list' : 'tiles'}
      @change=${(e: CustomEvent<SegmentedChange>) => this.setListView(e.detail.value === 'list')}></sw-segmented>`;
  }

  private moreKey(slot = true) {
    return html`<button slot=${slot ? 'actions' : nothing} type="button" class="tbkey" data-wall-more aria-label=${tr('עוד')} title=${tr('עוד')} aria-haspopup="dialog" aria-expanded=${String(this.menuOpen)}
      @click=${(e: Event) => { this.menuAnchor = e.currentTarget as HTMLElement; this.menuOpen = !this.menuOpen; }}><sw-icon name="more" size=${18}></sw-icon></button>`;
  }

  /** "עוד": the wall's mode, quality, columns, tile fill; the kiosk, the wall arrangement, the saved views; the technical line. The ⋯ menu
   * never offers "הוסף מצלמה" (owner decision 1: the user menu only). */
  private renderMenu(api: boolean) {
    const modes: SegmentOption[] = [
      { value: 'grid', label: tr('רשת'), attrs: { 'data-wall-mode-key': 'grid' } },
      { value: 'focus', label: tr('מוקד'), attrs: { 'data-wall-mode-key': 'focus' } },
      { value: 'floors', label: tr('קומות'), attrs: { 'data-wall-mode-key': 'floors' } },
    ];
    const quality: SegmentOption[] = [
      { value: 'auto', label: tr('אוטו'), title: tr('איכות: אוטו ({q})', { q: this.defaultProfile() === 'sub' ? tr('רגילה') : tr('גבוהה') }), attrs: { 'data-wall-quality-key': 'auto' } },
      { value: 'sub', label: tr('רגילה'), attrs: { 'data-wall-quality-key': 'sub' } },
      { value: 'main', label: tr('גבוהה'), attrs: { 'data-wall-quality-key': 'main' } },
    ];
    const close = () => (this.menuOpen = false);
    const go = (icon: IconName, label: string, attr: string, run: () => void) => html`<button type="button" class="mrow" data-wall-menu-item=${attr} @click=${() => { close(); run(); }}><span><sw-icon name=${icon} size=${16}></sw-icon>${label}</span><sw-icon name="chevron" size=${14}></sw-icon></button>`;
    return html`<sw-player-pop .open=${this.menuOpen} .anchor=${this.menuAnchor} heading=${tr('עוד')} data-wall-menu @pop-close=${close}>
      ${this.menuOpen
        ? html`<div class="menu">
            ${api && !this.cameras ? html`<div class="mrow"><span><sw-icon name="layers" size=${16}></sw-icon>${tr('מצב הקיר')}</span><sw-segmented size="sm" label=${tr('מצב הקיר')} data-wall-mode .options=${modes} .value=${this.mode} @change=${(e: CustomEvent<SegmentedChange>) => this.setMode(wallModeOf(e.detail.value))}></sw-segmented></div>` : nothing}
            <div class="mrow"><span><sw-icon name="aperture" size=${16}></sw-icon>${tr('איכות')}</span><sw-segmented size="sm" label=${tr('איכות')} data-wall-quality .options=${quality} .value=${this.stream} @change=${(e: CustomEvent<SegmentedChange>) => this.setQuality(e.detail.value)}></sw-segmented></div>
            ${api && !this.listView && this.mode === 'grid'
              ? html`<div class="mrow"><span><sw-icon name="grid" size=${16}></sw-icon>${tr('עמודות')}</span><sw-field><select data-wall-cols-select aria-label=${tr('עמודות בקיר')} @change=${(e: Event) => this.setCols(Number((e.target as HTMLSelectElement).value) || 0)}>
                  ${COLUMN_CHOICES.map((n) => html`<option value=${n} ?selected=${n === this.colsOverride}>${n === 0 ? tr('עמודות אוטו') : n === 1 ? tr('עמודה אחת') : tr('{n} עמודות', { n })}</option>`)}
                </select></sw-field></div>`
              : nothing}
            <div class="mrow"><span><sw-icon name="fit" size=${16}></sw-icon>${tr('מילוי האריח')}</span><sw-toggle size="sm" labelHidden label=${tr('מילוי האריח')} data-wall-fill-toggle .checked=${this.fillOn} @change=${(e: Event) => this.setFill(toggled(e))}></sw-toggle></div>
            <hr />
            <button type="button" class="mrow" data-open-kiosk @click=${() => { close(); this.openKiosk(); }}><span><sw-icon name="screen" size=${16}></sw-icon>${tr('קיוסק בלשונית חדשה')}</span><sw-icon name="chevron" size=${14}></sw-icon></button>
            ${this.canArrange ? go('grip', tr('סידור הקיר'), 'arrange', () => this.openSettings()) : nothing}
            ${api ? go('bookmark', tr('תצוגות שמורות'), 'views', () => navigate('/live/views')) : nothing}
            <hr />
            ${this.techNote()}
          </div>`
        : nothing}
    </sw-player-pop>`;
  }

  /** The technical line (owner decision 9: at the bottom of "עוד"): cameras shown, profile, transport, the live quota and its note. */
  private techNote() {
    const t = this.tech;
    if (!t) return html`<div class="note" data-wall-note>${tr('נתוני הדגמה')}</div>`;
    return html`<div class="note" data-wall-note>${wallFooterCount(t.shown, t.total)} · ${tr('פרופיל {profile}', { profile: t.profile === 'sub' ? tr('משני') : tr('ראשי') })} · ${tr('תעבורה {transport}', { transport: t.transport })} · ${tr('מכסת זרמים {n}', { n: t.cap })}${t.shown > t.cap ? ` — ${tr('מעבר למכסה מוצג צילום בלבד')}` : ''} · ${tr('צילומים מתרעננים כל דקה')}${this.capNote ? html`<br /><span data-wall-cap-note>${this.capNote.live === 0 ? tr('עמוד של {n} אריחים: צילומים מתרעננים בלבד', { n: t.n }) : tr('מוצגות {live} מצלמות חיות מתוך {of}', { live: this.capNote.live, of: this.capNote.of })} · ${tr('המכסה: הגדרות ‹ {where}', { where: this.capNote.where })}</span>` : nothing}${this.shedNote()}</div>`;
  }

  /** WALL-PERF-2640: the line of "עוד" while the page answers a decode shortage - the plain look alone, or fewer live tiles (the REAL
   * number playing on this page, review M7) - and the key that asks for everything again (a button: review L4). */
  private shedNote() {
    void this.shortageRev;
    // re-review N11: the cameras marked for their own stream are named here too (a chip's tooltip does not exist on touch)
    const own = this.shortage.ownIds.map((id) => this.cams?.find((c) => c.id === id)?.name ?? '').filter(Boolean);
    const ownNote = own.length ? html`<br /><span data-wall-own-note>${tr('לא מוצגות חלק במכשיר הזה: {names}', { names: own.join(', ') })}</span>` : nothing;
    if (!this.shortage.active) return ownNote;
    const ceiling = this.shortage.ceiling;
    const fewer = (ceiling != null && this.liveOrder.length > ceiling) || this.shortage.still.size > 0;
    return html`<br /><span data-wall-shed-note data-wall-shed=${fewer ? 'fewer' : 'plain'}>${fewer
      ? tr('המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: {live} חיות, השאר תמונות מתרעננות', { live: this.liveSet.size })
      : tr('המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: האריחים מוצגים במראה פשוט')} · <button type="button" class="nlink" data-wall-shed-retry @click=${() => this.retryAllLive()}>${tr('נסה שוב את כולן')}</button></span>${ownNote}`;
  }

  /** the demo wall's views (no installation behind it) */
  private demoViewSelect(title: string) {
    return html`<select aria-label=${tr('תצוגה')} data-wall-demo-view title=${title || nothing} @change=${(e: Event) => (this.view = (e.target as HTMLSelectElement).value)}>${VIEWS.map((v) => html`<option value=${v.id} ?selected=${v.id === this.view}>${v.label}</option>`)}</select>`;
  }

  /** DROPDOWNFIT-295: the toolbar's native selects wear the capsule dropdown's look whenever the dropdown style is the capsule. */
  private get capsuleField() {
    return this.tabsMode.ddStyle === 'capsule';
  }

  /** One phone key: the icon, an optional short number, and the native select over the whole key (invisible; a tap opens the phone's picker). */
  private iconKey(icon: IconName, hint: string, badge: string, control: unknown) {
    return html`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${hint} title=${hint}><sw-icon name=${icon} size=${20} aria-hidden="true"></sw-icon>${badge ? html`<span class="kbadge" aria-hidden="true">${badge}</span>` : nothing}${control}</sw-field>`;
  }

  /** CAMWALL-REDESIGN-2630: the phone's toolbar - the area (a key with the phone's picker), the density, the search key, tiles / list and
   * "עוד" in one row (ui.wall_phone_bar `icons`, the default), or the same controls with their full labels (`labels`). */
  private renderPhoneBar(api: boolean, total: number) {
    const labels = this.phoneBarMode === 'labels';
    const areaName = this.areaItems().find((i) => i.id === this.areaValue)?.label ?? tr('כל הבניין');
    const area = keyHint(tr('אזור'), areaName);
    const densityId = this.densityValue(total);
    const count = keyHint(tr('מספר מצלמות'), densityId === 'all' ? tr('כל המצלמות ({n})', { n: total }) : tr('{n} מצלמות', { n: densityId || this.perPage }));
    const showArea = this.treeAvailable; // CAMWALL-FOLLOWUP-2631: the demo too (its floors and rooms)
    const showDensity = !this.cameras && !this.listView && this.mode === 'grid' && densityKeys(total, this.layoutMax).length > 1;
    const searchable = api && ((this.cams ? wallCameras(this.cams).length : 0) >= SEARCH_FROM || !!this.query);
    const searchOn = this.searchOpen || !!this.query;
    return html`<div slot="actions" class="pbar" data-wall-phone-bar data-mode=${labels ? 'labels' : 'icons'}
        @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
        ${showArea ? (labels ? html`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="layers">${this.areaSelectEl(area)}</sw-field>` : this.iconKey('layers', area, '', this.areaSelectEl(area))) : nothing}
        ${showDensity ? (labels ? html`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.densitySelect(total, count)}</sw-field>` : this.iconKey('grid', count, countBadge(this.savedView ? this.perPage : densityPageSize(this.perPage, total, this.layoutMax), total, !!this.cameras), this.densitySelect(total, count))) : nothing}
        ${searchable ? this.key('search', 'search', tr('חיפוש מצלמה'), searchOn, () => (this.searchOpen = !searchOn), false) : nothing}
        ${api ? nothing : (() => {
          const hint = keyHint(tr('תצוגה'), VIEWS.find((v) => v.id === this.view)?.label ?? '');
          return labels ? html`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.demoViewSelect(hint)}</sw-field>` : this.iconKey('grid', hint, '', this.demoViewSelect(hint));
        })()}
        <span class="sp"></span>
        ${api ? this.viewSeg(false, true) : nothing}
        ${this.moreKey(false)}
        ${this.keyHintText ? html`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>` : nothing}
      </div>
      ${searchable && searchOn ? html`<div slot="actions" class="pbar2">${this.searchField(SEARCH_FROM, false)}</div>` : nothing}`;
  }

  render() {
    const api = isApi();
    const pool = this.filteredPool();
    const total = api ? (pool ? pool.length : 0) : this.demoCams().length;
    if (!api) this.pageInfo = { page: 0, pages: 1, from: 0, to: 0, total };
    const body = api ? this.renderApi() : this.renderDemo(); // first: it works out the budget note and the pager the toolbar shows
    // CAMWALL-SCALE-2590: the full-wall mode - the grid alone over the window, a small floating bar for the pages and the way back
    if (this.full) return html`<div class="full" data-wall-full>${body}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`;
    // CAMWALL-REDESIGN-2630 (owner, 10.12): the toolbar is ONE row under the title (sw-page `actions-stack`, the header order of 2.62.1) -
    // the area (a key that opens the side tree, and the area dropdown), the density keys, the pager, the search, the focus key, tiles /
    // list, "עוד" and the full wall. The phone: one row of keys, the pager under the tiles.
    const phone = this.phone.matches;
    return html`
      <sw-page heading=${tr('כל המצלמות')} subheading=${api ? '' : `${tr('{n} מצלמות', { n: total })} · ${tr('תצוגה: {view}', { view: VIEWS.find((v) => v.id === this.view)?.label ?? '' })} · ${tr('נתוני הדגמה')}`} wide ?actions-inline=${!phone} ?actions-stack=${!phone} data-wall-head data-wall-mode=${this.mode} ?data-wall-list=${this.listView}>
        ${phone ? this.renderPhoneBar(api, total) : this.renderDeskBar(api, total)}
        ${body}
        ${this.renderSettingsDialog()}
        ${this.renderMenu(api)}
      </sw-page>
    `;
  }

  /** CAMWALL-REDESIGN-2630: the desktop / tablet toolbar, in the reading order. */
  private renderDeskBar(api: boolean, total: number) {
    const folded = this.treeAvailable && !this.treeShown;
    const treeKey = folded && this.treeSetting && window.innerWidth >= WIDE_MIN ? html`<button slot="actions" type="button" class="tbkey" data-wall-tree-open aria-pressed="false" aria-label=${tr('עץ האזורים')} title=${tr('עץ האזורים')} @click=${() => this.setTreeOpen(true)}><sw-icon name="building" size=${18}></sw-icon></button>` : nothing;
    if (!api) {
      // CAMWALL-FOLLOWUP-2631: the demo's area (its floors and rooms) - the side tree on a large screen, else the area dropdown
      return html`
        ${treeKey}
        ${folded ? this.areaDropdown() : nothing}
        <sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${DESK_DD_SIZE} icon="grid">${this.demoViewSelect('')}</sw-field>
        ${this.moreKey()}
        ${this.key('full', 'fit', tr('קיר מלא'), null, () => this.setFull(true))}
      `;
    }
    const mode = this.mode;
    return html`
      ${treeKey}
      ${folded ? this.areaDropdown() : nothing}
      ${this.densityControl(total)}
      ${this.renderPager('toolbar')}
      ${this.searchField(this.cams ? wallCameras(this.cams).length : 0)}
      ${this.cameras ? nothing : html`<button slot="actions" type="button" class="tbkey" data-wall-focus-key aria-pressed=${String(mode === 'focus')} aria-label=${tr('מצב מוקד')} title=${mode === 'focus' ? tr('חזרה לרשת') : tr('מצב מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד')} @click=${() => this.setMode(mode === 'focus' ? 'grid' : 'focus')}><sw-icon name="target" size=${18}></sw-icon></button>`}
      ${mode === 'focus' && !this.listView && this.eventsAllowed ? html`<button slot="actions" type="button" class="tbkey" data-wall-events-key aria-pressed=${String(this.evOpen)} aria-label=${tr('לוח האירועים')} title=${tr('לוח האירועים')} @click=${() => this.toggleEvents()}><sw-icon name="bell" size=${18}></sw-icon></button>` : nothing}
      ${this.viewSeg(true, window.innerWidth < 1700)}
      ${this.moreKey()}
      <button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${tr('קיר מלא')} title=${tr('קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)')} @click=${() => this.setFull(true)}><sw-icon name="fit" size=${18}></sw-icon></button>
    `;
  }
}

/** CAMWALL-FOLLOWUP-2631: the demo wall's cameras in the shape the tree and the filter read, and its floors' ids */
const DEMO_TREE = demoWallTreeCameras();
const DEMO_FLOOR_IDS: ReadonlySet<string> = new Set(demoWallFloors.map((f) => f.id));
const streamable = (c: Camera) => c.status !== 'offline' && c.can_view_live !== false;
const isStill = (c: Camera) => c.live_kind === 'still'; // NN5-F1B: a refreshing snapshot, never a stream, never counted in the live budget
/** CAMWALL-REDESIGN-2630: below this window width the toolbar's one row is tight (a laptop, a tablet): the pager says "2 / 5", the "all" key
 * has no count (both are in the key's title), the keys sit a little closer */
const NARROW_BAR = 1280;
/** CAMWALL-REDESIGN-2630: a phone row of the wall's grid never gets shorter than this (else the page scrolls, as before) */
const PHONE_ROW_MIN = 48;
const clampPage = (page: number, pages: number): number => (pages > 0 ? ((page % pages) + pages) % pages : 0);
