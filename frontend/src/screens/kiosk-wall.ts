import { uiLocale } from '../i18n/locale';
import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-camera-tile';
import '../components/sw-badge';
import '../components/sw-icon';
import '../components/sw-incoming-call';
import { demoScene, demoWall } from '../fixtures/catalog';
import { isApi, onSession, session } from '../api/session';
import { snapshotUrl, type ProductSettings } from '../api/media';
import { listCameras } from '../api/maps';
import { effectiveTransport, productSettings } from '../api/prefs';
import { healthSummary, STATUS_LABEL, type HealthSummary } from '../api/health';
import { parseRoute } from '../router';
import type { Camera } from '../api/types';
import { PhoneWidth, isPhoneWidth } from '../shell/phone';
import { isOnWall } from './wall-arrangement';
import { timeText } from '../api/day-format';
import '../components/sw-brand';
import { tr } from '../i18n/msg/media';
import { PollController } from '../components/poll-controller';
import { CAMERA_REFRESH_MS, backOnline, mergeById, systemTile } from './wall-refresh';
import { liveWaits } from '../api/live-waits';
import { KIOSK_START_GAP_MS, StillBusts, clampPage, keyPageStep, kioskRotateS, pageCount, pageLiveCap, pageSlice, rotationArmed, stepPage, swipeStep, viewRetryMs, wallTileFit, wallTransport } from './wall-paging';
import { filterActive, filterFromParams, filterParams, filterWallCameras, resolveArea, type WallFilter } from './wall-filter';
import type { CameraRoomRef } from '../api/generated/wire-cameras';
import { listViews, wallHref } from '../api/views';
import { effectiveLiveCap, snapshotRefreshMs } from '../api/live-budget';
import { DisplayShortage } from './wall-shortage';
import { remoteVideo } from '../api/video-policy';
import { addressOpen } from '../shell/page-gate';
import { WallAlarm, alarmBar, alarmChip, alarmStyles } from '../wall/alarm-state';

/** Saved view = the URL: #/kiosk/all?cameras=a,b,c&cols=3&rows=2&rotate=30 (seconds per page; 0 = no rotation).
 * CAMWALL-SCALE-2590 (owner 08.12): or by reference - `view=<id>` (a saved view: its cameras and layout come from the server),
 * `recorder=<id>`, `area=<floor id>`, `q=<words>` (the wall's filter) - so a kiosk of 120 cameras never carries 120 ids; without `rotate`
 * the installation's ui.kiosk_rotate_s applies.
 * Default 3×2: with nine sub streams at once the lab NVR / relay let the last tiles stall (live review F15). */
const LAYOUT_KEY = 'sw.kiosk.layout';
// CAMWALL-SCALE-2590: up to 8 x 6 (48 tiles) on a large TV
const LAYOUTS = [[2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [7, 5], [8, 5], [8, 6]] as const;
/** The choices on a phone (mobile audit 2026-09-30): a single column at the tile's own 16:9 height is the natural phone view. */
const PHONE_LAYOUTS = [[1, 1], [1, 2], [1, 3], [1, 4], [2, 2], [2, 3]] as const;
/** What a phone opens with when this browser has not chosen a layout and the address carries none: one column, three tiles
 * a page. The installation's default (ui.kiosk_cols x ui.kiosk_rows) is for a wall display, not for a phone. */
const PHONE_DEFAULT = { cols: 1, rows: 3 };
/** Idle minutes before the header and the counters recede (the video never dims). */
const IDLE_DIM_MS = 10 * 60_000;

/** cols x rows for a kiosk page: the URL wins, then this browser's last pick, then the owner's default (0.1.61). */
function defaultLayout(settings?: { 'ui.kiosk_cols'?: number | string; 'ui.kiosk_rows'?: number | string } | null): { cols: number; rows: number } {
  try {
    const s = localStorage.getItem(LAYOUT_KEY);
    if (s) {
      const [c, r] = s.split('x').map(Number);
      if (c >= 1 && r >= 1) return { cols: c, rows: r };
    }
  } catch {
    /* private mode */
  }
  if (isPhoneWidth()) return { ...PHONE_DEFAULT };
  const c = Number(settings?.['ui.kiosk_cols'] ?? 0);
  const r = Number(settings?.['ui.kiosk_rows'] ?? 0);
  return { cols: c >= 1 ? c : 3, rows: r >= 1 ? r : 2 };
}

/** The address: cols x rows (the address, then a saved view's own layout, then this browser's / the installation's), the cameras (ids, a
 * saved view or the filter's references) and the rotation (the address, else ui.kiosk_rotate_s). */
function viewParams(def = defaultLayout(), settings?: ProductSettings | null, saved?: { cols: number; rows: number } | null) {
  const p = parseRoute().params;
  const base = saved ?? def;
  const cols = Math.min(8, Math.max(1, Number(p.get('cols') ?? base.cols) || base.cols));
  const rows = Math.min(6, Math.max(1, Number(p.get('rows') ?? base.rows) || base.rows));
  return {
    cameras: (p.get('cameras') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    cols,
    rows,
    rotate: kioskRotateS(p.get('rotate'), settings?.['ui.kiosk_rotate_s']),
    view: (p.get('view') ?? '').trim(),
    filter: filterFromParams(p) as WallFilter,
  };
}

/** SC31 — wall display / kiosk (board 3 screen 24): dark navy, 3×3 tiles (real sub streams when a backend exists), big stat tiles, no admin controls. */
@customElement('kiosk-wall')
export class KioskWall extends LitElement {
  private readonly phone = new PhoneWidth(this);
  /** WALL-ALARM-STATE-2870: only the user of a wall display has one */
  private readonly alarm = new WallAlarm(this, () => isApi() && !!session.me?.wall);
  @state() private cams: Camera[] | null = null;
  /** CAMWALL-FOLLOWUP-2631: the floors and rooms of the same camera list - an `area=` address (a floor, `room:<floor>:<room>`,
   * `room::<room>`) is read against them exactly as the wall reads its filter (wall-filter.ts `resolveArea`) */
  @state() private floors: { id: string; name: string }[] = [];
  @state() private rooms: CameraRoomRef[] = [];
  @state() private settings: ProductSettings | null = null;
  @state() private clock = { time: '', date: '' };
  /** The last touch / click on the screen: after IDLE_DIM_MS the chrome recedes (data-idle), never the video. */
  private touchedAt = Date.now();
  private readonly onTouch = () => {
    this.touchedAt = Date.now();
    this.removeAttribute('data-idle');
  };
  @state() private page = 0; // restored per view in connectedCallback / onHash (T057)
  @state() private health: HealthSummary | null = null;
  @state() private disconnected = false;
  @state() private view = viewParams();
  private timer: number | undefined;
  private rotateTimer: number | undefined;
  private healthTimer: number | undefined;
  private failures = 0;
  private unsubscribe: (() => void) | undefined;
  /** MEDIUM-REST-2540 (SCR-26): the kiosk runs for days - the camera list is re-read through the shared poll (visible page only) */
  private poller = new PollController(this);
  /** KIOSK-WALL-2641: a device that cannot decode its page - the main wall's answer (the plain look, then fewer live tiles and stills, and
   * the way back), kept over the pages of the rotation. Nothing on the screen says so (owner question 1): the counter of live streams is
   * the real one, `data-decode` on the grid and one log line per step are for whoever looks for the reason. */
  private readonly shed = new DisplayShortage(this, { name: 'kiosk wall', transport: () => wallTransport(effectiveTransport(this.settings), this.settings?.['media.wall_mse_fallback']) });
  /** CAMWALL-SCALE-2590: the saved view named by the address (`view=<id>`), read from the server; null while none / not loaded. */
  @state() private saved: { id: string; name: string; cameras: string[]; cols: number; rows: number } | null = null;
  @state() private savedMissing = false;
  private onHash = () => {
    const before = this.view.view;
    this.view = viewParams(defaultLayout(this.settings), this.settings, this.view.view && this.saved?.id === this.view.view ? this.saved : null);
    if (this.view.view !== before) void this.loadView();
    this.page = this.restorePage();
    this.startRotation();
  };

  /** Review 08.12: a read that FAILED (server busy, network) is not "not found" - the wall keeps what it shows and reads the view again
   * after 2, 4, 8 ... s; the cameras poll re-reads it too (`again`), and only a view that changed re-lays the wall. */
  private async loadView(again = false) {
    const id = this.view.view;
    window.clearTimeout(this.viewRetry);
    if (!again) {
      this.savedMissing = false;
      this.viewTries = 0;
    }
    if (!id || !isApi()) {
      this.saved = null;
      return;
    }
    let next: { id: string; name: string; cameras: string[]; cols: number; rows: number } | null;
    try {
      const v = (await listViews()).views.find((x) => x.id === id);
      if (this.view.view !== id || !this.isConnected) return;
      this.viewTries = 0;
      next = v ? { id: v.id, name: v.name, cameras: v.cameras, cols: v.cols, rows: v.rows } : null;
      this.savedMissing = !v;
    } catch {
      if (this.view.view !== id || !this.isConnected) return;
      this.viewRetry = window.setTimeout(() => void this.loadView(true), viewRetryMs(this.viewTries++));
      return;
    }
    if (again && JSON.stringify(next) === JSON.stringify(this.saved)) return;
    this.saved = next;
    this.view = viewParams(defaultLayout(this.settings), this.settings, this.saved);
    this.page = this.restorePage();
    this.startRotation();
  }

  private viewRetry = 0;
  private viewTries = 0;

  /** The page shown for this exact view (cameras + layout), kept in the browser so a reload, a power cycle or a
   * reconnect brings the wall back to the same page (T057). */
  /** The picker writes the layout into the URL (a kiosk view is its URL) and remembers it for this browser. */
  private setLayout(v: string) {
    const [c, r] = v.split('x').map(Number);
    if (!(c >= 1 && r >= 1)) return;
    try {
      localStorage.setItem(LAYOUT_KEY, `${c}x${r}`);
    } catch {
      /* private mode */
    }
    const p = new URLSearchParams(parseRoute().params);
    p.set('cols', String(c));
    p.set('rows', String(r));
    window.location.replace(`#/kiosk/all?${p.toString()}`);
  }

  private get pageKey(): string {
    const ref = this.view.view ? `view:${this.view.view}` : this.view.cameras.join(',');
    return `sw.kiosk.page:${ref}${filterActive(this.view.filter) ? `|${filterParams(this.view.filter).toString()}` : ''}|${this.view.cols}x${this.view.rows}`;
  }

  private restorePage(): number {
    try {
      const n = Number(localStorage.getItem(this.pageKey) ?? '0');
      return Number.isFinite(n) && n >= 0 ? n : 0;
    } catch {
      return 0;
    }
  }

  private setPage(n: number) {
    this.page = clampPage(n, this.pages);
    try {
      localStorage.setItem(this.pageKey, String(this.page));
    } catch {
      /* private mode */
    }
  }

  /**
   * KIOSK polish (2026-10-11): the route is read from across a room, so the clock is the largest text (3xl, tabular) with the
   * date under it, the counters are one tier up, every control is a 44 px target at every size, and the page keeps clear of the
   * device's safe areas on every side. Colours are the product's on-video family and state tokens with `color-mix` washes - the
   * kiosk is dark in both schemes (video is), and nothing on it is a literal any more. After ten idle minutes the chrome (header,
   * counters) recedes to 70 % - the video itself never dims - and a touch brings it back; the tiles fade in when they appear.
   * Nothing on the screen explains itself (clean operator screens): the former footnote is gone.
   */
  static styles = [alarmStyles, css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
      background: var(--sw-video-bg);
      color: var(--sw-on-video);
      padding-block: max(14px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-bottom, 0px));
      padding-inline: max(20px, env(safe-area-inset-right, 0px)) max(20px, env(safe-area-inset-left, 0px));
      --k-gap: 12px;
      gap: var(--k-gap);
      --k-wash: var(--sw-video-hover);
      --k-line: var(--sw-video-line);
      --sw-tile-backdrop: var(--sw-video-bg); /* KIOSK-WALL-2641: what the painted corners of a live tile repaint */
    }
    /* CALL-ON-WALL-KIOSK-2830: a call starts where the header ends, so the state of the system stays in sight; it takes no room of its own.
       When the page is taller than the screen and was scrolled, it stays at the top edge (sticky makes a layer, so the layer is the card's own) */
    .call {
      position: sticky;
      inset-block-start: 0;
      z-index: 2147482000;
      flex: none;
      block-size: 0;
      margin-block-end: calc(-1 * var(--k-gap));
      --call-position: absolute;
      --call-top: 0;
    }
    header,
    .stats {
      transition: opacity 3s ease;
    }
    :host([data-idle]) header,
    :host([data-idle]) .stats {
      opacity: 0.7;
    }
    :host([data-idle]) :is(header, .stats):has([data-al='alarm']) {
      opacity: 1;
    }
    /* WALL-ANSWERS-2400 (owner 04.11, round 18 question 19): the header and the counters never shrink. The kiosk is a flex item of the
       shell's 100dvh <main> with min-block-size: 100%, so when its content is taller (a phone: wrapped header + 16:9 tiles packed
       from the top + counters) the host is held at 100dvh and its flex items shrink. The header's explicit min-block-size (48 px)
       replaced the automatic content minimum, so it was squeezed to 48 px while its wrapped rows (the title row, the layout select,
       the clock row) spilled out of it - drawn over the first camera tile. With flex: none the header keeps its content height and
       the grid starts under it; the page scrolls inside <main> as it already did. */
    /* WALL-FOLLOWUPS-2660: what does not fit one row goes on to the next (a wall tablet with pages never had the room; the clock and the exit
       left the screen). The system's state, the clock and the exit stay together at the end of their row. */
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      min-block-size: 48px;
      flex: none;
    }
    .end {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-inline-size: 0;
      max-inline-size: 100%;
      margin-inline-start: auto;
    }
    .pill[data-kiosk-health],
    .pill > .words {
      min-inline-size: 0;
    }
    .pill > .words {
      display: flex;
      gap: 0.5ch;
    }
    .what {
      min-inline-size: 0;
      max-inline-size: 32ch;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .stats {
      flex: none;
    }
    header sw-brand[kind='product'] {
      opacity: 0.9; /* NOTICEPUSH-295: the approved mockup mark (sw-brand draws it inline, 24 px), as before the mint PNG it replaces */
    }
    h1 {
      margin: 0;
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .spacer {
      flex: 1;
    }
    .clock {
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      direction: ltr;
    }
    .clock b {
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: 0.02em;
    }
    .clock span {
      font-size: var(--sw-fs-sm);
      color: var(--sw-on-video-2);
      direction: rtl;
    }
    .overlay {
      position: fixed;
      inset: 0;
      display: grid;
      place-content: center;
      gap: 8px;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      z-index: var(--sw-z-modal);
      text-align: center;
      animation: k-in 0.6s var(--sw-ease) both;
    }
    .overlay b {
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
    }
    .overlay span {
      font-size: var(--sw-fs-lg);
      color: var(--sw-on-video-2);
    }
    /* CAMWALL-FOLLOWUP-2631: an address whose area is gone - said in the grid's place (the header and its exit stay usable) */
    .gone {
      flex: 1;
      display: grid;
      place-content: center;
      gap: var(--sw-s-2);
      text-align: center;
    }
    .gone b {
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
    }
    .gone span:not(.mark) {
      font-size: var(--sw-fs-lg);
      color: var(--sw-on-video-2);
    }
    .grid[hidden] {
      display: none;
    }
    .overlay .mark,
    .gone .mark {
      inline-size: 56px;
      block-size: 56px;
      margin: 0 auto 8px;
      display: grid;
      place-content: center;
      border-radius: 50%;
      background: color-mix(in srgb, var(--sw-danger) 24%, transparent);
      color: var(--sw-danger);
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 36px;
      padding: 0 14px;
      border-radius: var(--sw-r-pill);
      background: var(--k-wash);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      animation: k-rise 0.4s var(--sw-ease) both;
    }
    .pill::before {
      content: '';
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-live);
      flex: none;
    }
    .pill[data-status='warn'] {
      background: color-mix(in srgb, var(--sw-warning) 24%, transparent);
    }
    .pill[data-status='warn']::before {
      background: var(--sw-warning);
    }
    .pill[data-status='error'] {
      background: color-mix(in srgb, var(--sw-danger) 28%, transparent);
    }
    .pill[data-status='error']::before {
      background: var(--sw-danger);
      animation: k-breathe 2.4s ease-in-out infinite;
    }
    .pill[data-kiosk-page]::before {
      display: none;
    }
    /* CAMWALL-SCALE-2590 (owner 08.12): every page is reachable by hand - a 44 px key on each side of the page pill (and the arrow keys,
       a swipe); the rotation keeps running and restarts its count from the page chosen */
    .kpager {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) * 1.5);
    }
    .kpager button {
      display: grid;
      place-items: center;
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      padding: 0;
      border: thin solid var(--k-line);
      border-radius: var(--sw-r-md);
      background: var(--k-wash);
      color: var(--sw-on-video);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition: background-color var(--sw-t-fast) ease, transform var(--sw-t-press) var(--sw-ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .kpager button:hover {
        background: color-mix(in srgb, var(--sw-on-video) 16%, transparent);
      }
    }
    .kpager button:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    .kpager button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .grid[data-paged] {
      touch-action: pan-y;
    }
    header select.layout {
      min-block-size: 44px;
      background: var(--k-wash);
      color: var(--sw-on-video);
      border: 1px solid var(--k-line);
      border-radius: var(--sw-r-md);
      padding: 0 12px;
      font: inherit;
      font-size: var(--sw-fs-md);
      cursor: pointer;
    }
    header select.layout option {
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    header a.exit {
      display: inline-flex;
      align-items: center;
      min-block-size: 44px;
      min-inline-size: 44px;
      padding-inline: 16px;
      color: var(--sw-on-video);
      text-decoration: none;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      border: 1px solid var(--k-line);
      border-radius: var(--sw-r-md);
      transition: background-color var(--sw-t-fast) ease;
    }
    @media (hover: hover) and (pointer: fine) {
      header a.exit:hover {
        background: var(--k-wash);
      }
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
      gap: 10px;
    }
    /* a cell centres its 16:9 picture (container units): a page of three rows fits the tablet's height with the counters under
       it instead of pushing them off the screen; where the units are missing the picture fills the cell's width as before */
    .cell {
      display: grid;
      place-items: center;
      min-block-size: 0;
      min-inline-size: 0;
      container-type: size;
    }
    .grid sw-camera-tile {
      inline-size: 100%;
      inline-size: min(100%, calc(100cqh * 16 / 9)); /* the radius is the tile's own: a rule here would win over its plain look (KIOSK-WALL-2641) */
      animation: k-in 0.6s var(--sw-ease) both;
    }
    /* a portrait tablet cannot fill its height with 16:9 pictures: the rows pack from the top and the counters follow them */
    @media (orientation: portrait) and (min-width: 768px) {
      .grid {
        flex: none;
        align-content: start;
        grid-auto-rows: max-content;
      }
      .cell {
        container-type: normal;
      }
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    /* WALL-ALARM-STATE-2870: the bar of the alarm leads the counters; where five do not fit it has a row of its own */
    .stats[data-alarm-bar] {
      grid-template-columns: minmax(max-content, 1.7fr) repeat(4, minmax(0, 1fr));
    }
    .albar bdi {
      max-inline-size: 16ch;
    }
    @media (max-width: 75em) {
      .stats[data-alarm-bar] {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      .albar {
        grid-column: 1 / -1;
      }
      .albar bdi {
        max-inline-size: none;
      }
    }
    .stat {
      background: var(--k-wash);
      border: 1px solid var(--k-line);
      border-radius: var(--sw-r-lg);
      padding: 12px 16px;
      display: flex;
      align-items: center;
      gap: 14px;
      min-inline-size: 0;
    }
    .stat .ic {
      display: grid;
      place-items: center;
      flex: none;
      inline-size: 40px;
      block-size: 40px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--sw-recorded) 24%, transparent);
      color: var(--sw-recorded);
    }
    .stat .ic.red {
      background: color-mix(in srgb, var(--sw-danger) 22%, transparent);
      color: var(--sw-danger);
    }
    .stat .ic.green {
      background: color-mix(in srgb, var(--sw-live) 22%, transparent);
      color: var(--sw-live);
    }
    .stat > div:last-child {
      min-inline-size: 0;
    }
    .stat b {
      display: block;
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .stat b[data-word] {
      font-size: var(--sw-fs-xl);
    }
    .stat span {
      display: block;
      color: var(--sw-on-video-2);
      font-size: var(--sw-fs-sm);
      overflow-wrap: break-word; /* a longer language takes a second line on a tablet: a label is never cut */
      text-wrap: balance;
    }
    @keyframes k-in {
      from {
        opacity: 0;
      }
    }
    @keyframes k-rise {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
    }
    @keyframes k-breathe {
      50% {
        opacity: 0.45;
      }
    }
    /* the reference tablets (820 x 1280, 1280 x 800): the counters stay four across in landscape and become two rows in portrait */
    @media (max-width: 1023px) {
      .stats {
        grid-template-columns: repeat(2, 1fr);
      }
      .stats[data-alarm-bar] {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    /* the phone (mobile audit 2026-09-30): the header wraps instead of running off the screen, the tiles keep their own 16:9
       height and pack from the top (no dead space between rows), the summary tiles become one scrolling row, the targets
       are 44 px and the page keeps clear of the device's safe areas */
    @media (max-width: 767px) {
      :host {
        padding-block: max(10px, env(safe-area-inset-top, 0px)) max(14px, env(safe-area-inset-bottom, 0px));
        padding-inline: max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-left, 0px));
        --k-gap: 10px;
      }
      .end {
        display: contents; /* the clock has a row of its own here, the state and the exit go where there is room */
      }
      .pill[data-kiosk-health] {
        max-inline-size: 100%;
      }
      h1 {
        font-size: var(--sw-fs-xl);
      }
      header select.layout {
        flex: 1 1 150px;
        min-inline-size: 0;
      }
      .clock {
        order: 10;
        flex: 1 1 100%;
        flex-direction: row;
        justify-content: center;
        gap: 10px;
        align-items: baseline;
      }
      .clock b {
        font-size: var(--sw-fs-2xl);
      }
      .grid {
        flex: none;
        align-content: start;
        grid-auto-rows: max-content;
      }
      .cell {
        container-type: normal;
      }
      .stats {
        display: flex;
        overflow-x: auto;
        gap: 8px;
        scrollbar-width: none;
        padding-block-end: 2px;
      }
      .stat {
        flex: 0 0 auto;
        min-inline-size: 150px;
        padding: 8px 12px;
        gap: 10px;
      }
      .stat .ic {
        inline-size: 32px;
        block-size: 32px;
      }
      .stat b {
        font-size: var(--sw-fs-xl);
      }
      .stat b[data-word] {
        font-size: var(--sw-fs-lg);
      }
    }
    /* R5-LIVE-297 (the HOMEFABLE type scale on the wall display, read from across the room): the title 800, the clock a 32 px / 800
       display numeral, the counters 34 px / 800 tight over a 14 px label; a counter that needs someone (open alerts) is a filled danger
       field, a healthy one keeps the quiet wash; the exit is a key that tints on hover only under a fine pointer and sinks on press */
    h1 {
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .clock b {
      font-size: var(--sw-fs-4xl);
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .stat {
      padding: 14px 18px;
      border-color: transparent;
    }
    .stat:has(.ic.red) {
      background: color-mix(in srgb, var(--sw-danger) 26%, var(--sw-video-bg));
    }
    .stat .ic {
      inline-size: 44px;
      block-size: 44px;
    }
    .stat .ic.red {
      background: var(--sw-danger);
      color: var(--sw-text-inverse);
    }
    .stat b {
      font-size: var(--sw-fs-4xl); /* the kiosk's display numeral, read at three metres */
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .stat b[data-word] {
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
    }
    .stat span {
      font-size: var(--sw-fs-md);
    }
    header a.exit {
      font-weight: var(--sw-fw-semibold);
      background: var(--k-wash);
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--sw-t-fast) ease, transform var(--sw-t-press) var(--sw-ease-out);
    }
    header a.exit:hover {
      background: var(--k-wash);
    }
    @media (hover: hover) and (pointer: fine) {
      header a.exit:hover {
        background: color-mix(in srgb, var(--sw-on-video) 16%, transparent);
      }
    }
    header a.exit:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    @media (max-width: 767px) {
      .stats[data-alarm-bar] {
        flex-wrap: wrap;
      }
      .albar {
        flex: 1 0 100%;
      }
      .stats[data-alarm-bar] .stat {
        flex: 1 1 40%;
      }
      .stat {
        padding: 8px 12px;
      }
      .stat .ic {
        inline-size: 34px;
        block-size: 34px;
      }
      .stat b {
        font-size: var(--sw-fs-2xl);
      }
      .stat b[data-word] {
        font-size: var(--sw-fs-lg);
      }
      .clock b {
        font-size: var(--sw-fs-2xl);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
      }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    liveWaits.clear(); // WALL-FOLLOWUPS-2660: a wall that is opened asks for every camera
    this.page = this.restorePage();
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 1000);
    // The kiosk renders outside the session gate, so wait for the backend answer instead of assuming demo.
    this.unsubscribe = onSession((s) => {
      if (s.mode === 'api') void this.alarm.refresh();
      if (s.mode === 'api' && this.cams === null) void this.load();
      else if (s.mode !== 'loading') this.requestUpdate();
    });
    window.addEventListener('hashchange', this.onHash);
    window.addEventListener('keydown', this.onKeyDown); // CAMWALL-SCALE-2590: the page keys
    this.addEventListener('pointerdown', this.onTouch);
    this.startRotation();
    void this.pollHealth();
    this.healthTimer = window.setInterval(() => void this.pollHealth(), 15000);
    this.poller.every('cameras', CAMERA_REFRESH_MS, () => this.refreshCameras(), { when: () => this.cams !== null && !this.disconnected });
    this.restartSnapTimer();
  }

  /** CAMWALL-SCALE-2590: the stills of the tiles beyond the live budget refresh every max(10 s, snapshots.max_age_s) - never a frozen
   * picture on a wall that runs for days (the shared poll: nothing while the page is hidden). Review 08.12: spread over a few seconds per
   * camera (StillBusts), not one tick for the whole page. */
  private readonly snapBust = Date.now();
  private stills = new StillBusts(() => this.requestUpdate());
  private pageIds: string[] = [];
  private restartSnapTimer() {
    if (!this.isConnected) return;
    this.poller.every('snap', snapshotRefreshMs(Number(this.settings?.['snapshots.max_age_s'] ?? 60)), () => this.stills.tick(this.pageIds));
  }

  /** CAMWALL-SCALE-2590: a page chosen by hand (key, swipe, arrow key): it shows at once, its streams start one after another, and the
   * rotation counts its interval again from here. */
  private turnPage(dir: 1 | -1 | 'first' | 'last') {
    const next = dir === 'first' ? 0 : dir === 'last' ? this.pages - 1 : stepPage(clampPage(this.page, this.pages), this.pages, dir);
    this.setPage(next);
    liveWaits.clear(); // WALL-FOLLOWUPS-2660: a person asked for this page
    this.startRotation();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || this.pages <= 1) return;
    if (e.composedPath().some((n) => n instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName))) return;
    const step = keyPageStep(e.key, getComputedStyle(this).direction !== 'ltr');
    if (!step) return;
    e.preventDefault();
    this.turnPage(step);
  };

  private swipeFrom: { x: number; y: number; id: number } | null = null;
  private onSwipeStart = (e: PointerEvent) => {
    this.swipeFrom = e.pointerType === 'mouse' || this.pages <= 1 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  private onSwipeEnd = (e: PointerEvent) => {
    const from = this.swipeFrom;
    this.swipeFrom = null;
    if (!from || from.id !== e.pointerId) return;
    const step = swipeStep(e.clientX - from.x, e.clientY - from.y, getComputedStyle(this).direction !== 'ltr');
    if (step) this.turnPage(step);
  };

  disconnectedCallback() {
    window.clearTimeout(this.staggerTimer);
    super.disconnectedCallback();
    window.clearInterval(this.timer);
    window.clearInterval(this.rotateTimer);
    this.rotateTimer = undefined;
    this.rotateArmedFor = 0;
    window.clearInterval(this.healthTimer);
    this.stills.cancel();
    window.clearTimeout(this.viewRetry);
    window.removeEventListener('hashchange', this.onHash);
    window.removeEventListener('keydown', this.onKeyDown);
    this.removeEventListener('pointerdown', this.onTouch);
    this.unsubscribe?.();
  }

  /** The page's streams start again (one after another) and the rotation counts its interval from now. */
  private startRotation() {
    this.armRotation();
    this.stagger();
  }

  /** Review 08.12: the interval is armed only with more than one page - a single page used to restart every stream on each interval.
   * Re-evaluated after every render (updated), so a list that grows to two pages starts rotating and one that shrinks to one stops. */
  private armRotation() {
    window.clearInterval(this.rotateTimer);
    this.rotateTimer = undefined;
    this.rotateArmedFor = 0;
    if (!rotationArmed(this.view.rotate, this.pages)) return;
    this.rotateArmedFor = this.view.rotate;
    this.rotateTimer = window.setInterval(() => {
      if (this.pages <= 1) return this.armRotation();
      this.setPage(stepPage(this.page, this.pages, 1));
      this.stagger();
    }, this.view.rotate * 1000);
  }

  private rotateArmedFor = 0;

  protected updated() {
    const want = rotationArmed(this.view.rotate, this.pages) ? this.view.rotate : 0;
    if (want !== this.rotateArmedFor && this.isConnected) this.armRotation();
  }

  /** The wall never shows a dead feed as live: three failed health polls dim the wall; the first success reloads it. */
  private async pollHealth() {
    if (!isApi()) return;
    try {
      this.health = await healthSummary();
      if (this.disconnected || this.failures >= 3) {
        liveWaits.clear(); // WALL-FOLLOWUPS-2660: the server is back
        void this.load();
      }
      this.failures = 0;
      this.disconnected = false;
    } catch {
      this.failures += 1;
      if (this.failures >= 3) this.disconnected = true;
    }
  }

  /** The layout choices: the phone's own list on a phone; the layout in force is always one of them (an address may carry another). */
  private layoutChoices(): readonly (readonly [number, number])[] {
    const base: readonly (readonly [number, number])[] = this.phone.matches ? PHONE_LAYOUTS : LAYOUTS;
    return base.some(([c, r]) => c === this.view.cols && r === this.view.rows) ? base : [[this.view.cols, this.view.rows], ...base];
  }

  private get pageSize() {
    return this.view.cols * this.view.rows;
  }

  /** Streams start one after another (KIOSK_START_GAP_MS apart) so the relay is not hit by a page of requests at once. */
  @state() private started = 0;
  private staggerTimer = 0;

  private stagger() {
    window.clearTimeout(this.staggerTimer);
    this.started = 0;
    const step = () => {
      if (this.started < this.pageSize) {
        this.started += 1;
        this.staggerTimer = window.setTimeout(step, KIOSK_START_GAP_MS);
      }
    };
    step();
  }

  private get selected(): Camera[] {
    // the address's own camera list (a saved view, a map selection) is an explicit choice and shows a camera hidden in the wall
    // ("לא להציג" in סידור הקיר); "all" follows the wall arrangement and leaves those out
    // CAMWALL-SCALE-2590: a saved view (`view=`) is such a list too, read from the server; the filter (recorder / area / words) narrows any
    const ids = this.view.view ? this.saved?.cameras ?? [] : this.view.cameras;
    const cams = filterWallCameras(this.cams ?? [], this.view.filter, this.area.floorIds, this.rooms);
    if (this.view.view && !this.saved) return [];
    if (!ids.length) return cams.filter((c) => isOnWall(c));
    const byId = new Map(cams.map((c) => [c.id, c]));
    return ids.map((id) => byId.get(id)).filter((c): c is Camera => !!c);
  }

  /** CAMWALL-FOLLOWUP-2631: the address's area against the list (its floors for "on no floor", its name, whether it is still there) */
  private get area() {
    return resolveArea(this.view.filter.area, this.floors, this.rooms);
  }

  private get pages() {
    return pageCount(this.selected.length, this.pageSize);
  }

  private tick() {
    const d = new Date();
    this.clock = {
      time: timeText(d),
      date: d.toLocaleDateString(uiLocale(), { weekday: 'long', day: 'numeric', month: 'long' }),
    };
    if (Date.now() - this.touchedAt >= IDLE_DIM_MS) this.setAttribute('data-idle', '');
  }

  private async load() {
    if (!isApi()) return;
    try {
      const [list, settings] = await Promise.all([listCameras(), productSettings()]);
      this.cams = list.cameras.filter((c) => c.enabled && c.recorder_enabled !== false); // CR-024: a disabled recorder leaves the kiosk wall too
      this.floors = list.floors ?? [];
      this.rooms = list.rooms ?? [];
      this.settings = settings;
      this.restartSnapTimer();
      this.view = viewParams(defaultLayout(settings), settings, this.saved);
      if (this.view.view && this.saved?.id !== this.view.view) await this.loadView();
      else this.startRotation();
    } catch {
      this.cams = [];
    }
  }

  /** SCR-26: a camera that came back (or went down) since the kiosk opened gets its player (or its offline tile) without a reload; an
   * unchanged camera keeps its object, so its tile and its stream are left alone. A failed read keeps what is shown. */
  private async refreshCameras(): Promise<void> {
    if (!isApi()) return;
    try {
      const list = await listCameras();
      if (!this.isConnected) return;
      liveWaits.clear(backOnline(this.cams, list.cameras));
      this.cams = mergeById(this.cams, list.cameras.filter((c) => c.enabled && c.recorder_enabled !== false));
      // CAMWALL-FOLLOWUP-2631: the list as it is now (a room that was removed is gone: the kiosk then says so)
      this.floors = mergeById(this.floors, list.floors ?? []);
      this.rooms = mergeById(this.rooms, list.rooms ?? []);
    } catch {
      /* the next tick tries again; the health poll shows a lost server */
    }
    if (this.view.view && this.isConnected) void this.loadView(true);
  }

  /** WALL-FOLLOWUPS-2660: what is wrong, short enough for a header: the worst one by its name (a recorder's own name, not the sentence about
   * it) and how many more there are; the sentences are on the main system. WALL-MORE-2670 (review 15.12, finding 8): the name takes its
   * own direction (`dir="auto"`), so a long name in the other language is cut at its end, not at its first letters; and the pill tells a
   * screen reader the state and every sentence (`role="status"`, `aria-label`) - a touch kiosk and a keyboard never see `title`. */
  private renderHealth(h: HealthSummary) {
    const bad = h.items.filter((i) => i.status !== 'ok');
    const names = [...new Set([...bad.filter((i) => i.status === 'error'), ...bad].map((i) => i.recorder_name || i.label))];
    const state = `${tr('מערכת:')} ${STATUS_LABEL[h.status]}`;
    return html`<span class="pill" data-kiosk-health data-status=${h.status} role="status" aria-label=${[state, ...bad.map((i) => i.label)].join(' · ')} title=${bad.map((i) => i.label).join(' · ') || nothing}
      ><span class="words"><span>${state}${names.length ? ' ·' : ''}</span>${names.length ? html`<span class="what" dir="auto" data-kiosk-health-first>${names[0]}</span>` : nothing}${names.length > 1 ? html`<span data-kiosk-health-more>${tr('ועוד {n}', { n: names.length - 1 })}</span>` : nothing}</span></span>`;
  }

  /** SCR-26: the system tile follows the health summary (it said "active" whatever the header said, and named vendor components). */
  private renderSystemTile() {
    const t = systemTile(this.health?.status ?? null, this.disconnected);
    const word = t.key === 'offline' ? tr('אין קשר') : t.key === 'unknown' ? '—' : STATUS_LABEL[t.key];
    return html`<div class="stat" data-kiosk-system=${t.key}><div class=${`ic ${t.tone}`}><sw-icon name=${t.icon} size=${16}></sw-icon></div><div><b data-word>${word}</b><span>${tr('מצב מערכת')}</span></div></div>`;
  }

  render() {
    const api = isApi();
    const pageIndex = clampPage(this.page, this.pages);
    const real = api ? this.selected.slice(pageIndex * this.pageSize, (pageIndex + 1) * this.pageSize) : [];
    this.pageIds = real.map((c) => c.id);
    const demo = demoWall.filter((c) => c.state !== 'forbidden').slice(0, 9);
    const online = api ? real.filter((c) => c.status === 'online').length : 7;
    const off = api ? real.filter((c) => c.status === 'offline').length : 3; // CAMERAS-OFF-ZERO-2850: red only while there is one
    const streams = (c: Camera) => !this.disconnected && c.status !== 'offline' && c.live_kind !== 'still';
    // CAMWALL-SCALE-2590: the same budget as the wall - on the remote channel also the sign-in's remote.max_live_streams
    const remoteCap = remoteVideo() ? Number(this.settings?.['remote.max_live_streams'] ?? 16) : null;
    // and the per-page budget (media.wall_live_per_page); a page of more tiles than media.wall_stills_above shows refreshing stills only
    const cap = pageLiveCap(effectiveLiveCap(Number(this.settings?.['media.max_live_sessions'] ?? 16), remoteCap), this.settings?.['media.wall_live_per_page'], this.pageSize, this.settings?.['media.wall_stills_above']);
    const transport = wallTransport(effectiveTransport(this.settings), this.settings?.['media.wall_mse_fallback']);
    const fit = wallTileFit(this.settings?.['media.wall_fit'], 1);
    // KIOSK-WALL-2641: of the page's live budget, the tiles this device can decode
    const order = real.filter(streams).slice(0, cap).map((c) => c.id); // an offline camera holds no place
    const all = api ? this.selected : [];
    const largest = Math.min(cap, Math.max(0, ...Array.from({ length: pageCount(all.length, this.pageSize) }, (_, p) => pageSlice(all, this.pageSize, p).items.filter(streams).length)));
    const live = this.shed.show({ layout: this.pageKey, page: String(pageIndex), all: all.map((c) => c.id), order, largest });
    const still = (c: Camera) => streams(c) && !live.has(c.id);
    const decode = this.shed.level(order.length);
    const running = decode === 'fewer' ? live.size : null; // the numbers on the screen that say "live" stay true
    // CAMWALL-FOLLOWUP-2631: an `area=` address names its floor / room in the title; one that names nothing of the list says so
    const area = api && this.cams !== null ? this.area : null;
    const areaGone = !!area?.missing;
    const alarm = this.alarm.now;
    return html`
      <header>
        <sw-brand kind="product" scheme="dark" .h=${24} data-kiosk-product-logo></sw-brand>
        <h1 data-kiosk-title>${this.saved?.name || (area?.name ? `${tr('ניטור חי')} · ${area.name}` : tr('ניטור חי'))}</h1>
        <sw-brand kind="company" scheme="dark" .h=${24} .maxw=${120} data-kiosk-company-logo></sw-brand>
        <span class="spacer"></span>
        <sw-badge kind="live" label=${tr('{n} מצלמות · {online} חיות', { n: api ? this.selected.length : demo.length, online: running ?? online })}></sw-badge>
        ${api && this.pages > 1 ? html`<span class="kpager" role="group" aria-label=${tr('עמודים')} data-kiosk-pager>
          <button type="button" data-kiosk-page-prev aria-label=${tr('העמוד הקודם')} title=${tr('העמוד הקודם')} @click=${() => this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pill" data-kiosk-page>${tr('עמוד {page}/{pages}', { page: pageIndex + 1, pages: this.pages })}${this.view.rotate ? tr(' · כל {rotate} שנ׳', { rotate: this.view.rotate }) : ''}</span>
          <button type="button" data-kiosk-page-next aria-label=${tr('העמוד הבא')} title=${tr('העמוד הבא')} @click=${() => this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>
        </span>` : nothing}
        ${api ? html`<select class="layout" data-kiosk-layout aria-label=${tr('פריסה')} @change=${(e: Event) => this.setLayout((e.target as HTMLSelectElement).value)}>
          ${this.layoutChoices().map(([c, r]) => html`<option value=${`${c}x${r}`} .selected=${c === this.view.cols && r === this.view.rows}>${c}×${r} · ${tr('{n} מצלמות בעמוד', { n: c * r })}</option>`)}
        </select>` : nothing}
        <div class="end">
          ${alarmChip(alarm)}
          ${api && this.health ? this.renderHealth(this.health) : nothing}
          <span class="clock" data-kiosk-clock><b>${this.clock.time || '—'}</b><span>${this.clock.date}</span></span>
          <a class="exit" href=${addressOpen('#/live/wall') || !this.view.view ? '#/live/wall' : wallHref({ id: this.view.view })} data-kiosk-exit title=${tr('חזרה למערכת (משתמש קיוסק בלבד נשאר כאן)')}>${tr('יציאה')}</a>
        </div>
      </header>
      <div class="call"><sw-incoming-call screen></sw-incoming-call></div>
      ${api && this.savedMissing ? html`<div class="overlay" data-kiosk-view-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${tr('התצוגה השמורה לא נמצאה')}</b><span>${tr('ייתכן שנמחקה, או שאינה משותפת איתך.')}</span></div>` : nothing}
      ${this.disconnected ? html`<div class="overlay" data-kiosk-disconnected><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${tr('אין קשר לשרת Arx')}</b><span>${tr('הזרמים אינם חיים · מנסה להתחבר מחדש')}</span></div>` : nothing}
      ${areaGone ? html`<div class="gone" role="status" data-kiosk-area-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${tr('האזור לא נמצא')}</b><span>${tr('ייתכן שהחדר או הקומה הוסרו, או שאינם משותפים איתך.')}</span></div>` : nothing}
      <div class="grid" style=${`--cols:${api ? this.view.cols : 3}`} ?hidden=${areaGone} ?data-paged=${api && this.pages > 1} data-decode=${decode || nothing} @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${() => (this.swipeFrom = null)}>
        ${api
          ? real.map((c, i) => html`<div class="cell"><sw-camera-tile dark data-kiosk-tile data-cam=${c.id} name=${c.name} state=${this.disconnected ? 'unknown' : c.status === 'online' ? 'live' : c.status === 'offline' ? 'offline' : 'unknown'} ?live=${live.has(c.id) && i < this.started} ?data-kiosk-still=${still(c)} flat caps ?lean=${this.shed.state.lean} @player-status=${this.shed.onPlayerStatus} @player-decode=${this.shed.onPlayerDecode} .stillRefresh=${c.live_kind === 'still' && c.status !== 'offline' ? c.still_refresh_s ?? 10 : 0} cameraId=${c.id} profile="sub" autoProfile fastFallback patient transport=${transport} fit=${fit} poster=${c.status === 'offline' ? '' : snapshotUrl(c.id, still(c) ? this.stills.bust(c.id, this.snapBust) : undefined)} noDemo></sw-camera-tile></div>`)
          : demo.map((c) => html`<div class="cell"><sw-camera-tile dark name=${c.name} state=${c.state} scene=${demoScene[c.id] ?? 'lobby'} noDemo></sw-camera-tile></div>`)}
      </div>
      <div class="stats" ?data-alarm-bar=${alarm?.show === 'bar'}>
        ${alarmBar(alarm)}
        <div class="stat"><div class="ic"><sw-icon name="camera" size=${16}></sw-icon></div><div><b>${api ? `${online}/${real.length}` : '7/9'}</b><span>${tr('מצלמות מחוברות')}</span></div></div>
        <div class="stat"><div class=${`ic ${off ? 'red' : ''}`}><sw-icon name="warning" size=${16}></sw-icon></div><div><b>${off}</b><span>${api ? tr('מצלמות מנותקות') : tr('התראות פתוחות')}</span></div></div>
        <div class="stat"><div class="ic"><sw-icon name="building" size=${16}></sw-icon></div><div><b data-kiosk-live-count>${api ? running ?? Math.min(real.length, cap) : 2}</b><span>${api ? tr('זרמים חיים במקביל') : tr('מבנים')}</span></div></div>
        ${api ? this.renderSystemTile() : html`<div class="stat"><div class="ic green"><sw-icon name="check" size=${16}></sw-icon></div><div><b data-word>${tr('חלקי')}</b><span>${tr('מצב מערכת · גשר לא רענן')}</span></div></div>`}
      </div>
    `;
  }
}
