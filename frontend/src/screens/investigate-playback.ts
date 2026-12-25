import { LitElement, html, css, nothing } from 'lit';
import { cameraLabel, sameRecorder } from '../api/recorders';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-chip';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import type { DropdownChange, DropdownItem } from '../components/sw-dropdown';
import { extraFromParam, limitNotice, toggleCapped } from '../components/multi-select';
import { TabsModeController } from '../shell/tabs-mode';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-scene';
import '../components/sw-timeline';
import '../components/sw-live-player';
import '../components/sw-state-panel';
import '../components/sw-case-picker';
import '../components/sw-recorded-month';
import type { MonthLoader } from '../components/sw-recorded-month';
import { BOOKMARK_LABEL, clipAround, listBookmarks, type Bookmark, type NewCaseItem } from '../api/cases';
import { minuteLabel, secondLabel } from '../components/sw-timeline';
import type { SwLivePlayer } from '../components/sw-live-player';
import type { DemoSegment } from '../fixtures/catalog';
import { demoEvents, demoScene, demoSegments, demoWall } from '../fixtures/catalog';
import { isApi } from '../api/session';
import { listCameras } from '../api/maps';
import { productSettings } from '../api/prefs';
import { onPlaybackDisplay, showPlaybackItem } from '../api/playback-display';
import { navigate } from '../router';
import { describeError, ApiError } from '../api/client';
import { closeGroup, closePlayback, createGroup, createPlayback, dateInZone, frameUrl, instantInZone, minuteInZone, playbackWsUrl, recordingsForDay, seekGroup, seekPlayback, wallRanges, type PlaybackGroup, type PlaybackSession, type RecordingsResponse } from '../api/recordings';
import { foldOf, keptFold, repeatedHourChoice, type Fold } from './repeated-hour';
import { recordedDays, reportGroupSync, retryLostSession, type SyncStats } from '../api/recordings';
import { Latest } from '../api/latest';
import { RefMemo } from '../map/memo';
import { createExport, estimateExport, formatBytes, type ExportEstimate, type ExportJob } from '../api/exports';
import { cameraEvents, markerKind, EVENT_LABEL, type VmsEvent } from '../api/events';
import type { TimelineBookmark, TimelineEvent } from '../components/sw-timeline';
import type { Camera } from '../api/types';
import { StallWatch, stallOptionsFromSettings, type StallPhase } from '../api/playback-stall';
import { FramePreviewLoader, fetchFrameHttp, frameBucket, type PreviewState } from '../api/frame-preview';
import { SeekCoalescer } from '../api/seek-coalescer';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { INVESTIGATE_R5 } from './investigate-r5-css';
import { dayToFollow, stampDate, standingInstant } from './playback-day';
import { dateInputLang, timeText, isoZ } from '../api/day-format';
import { t as vt } from '../i18n/he';
import { tr } from '../i18n/msg/investigate';
import { exportCoverageText } from './export-coverage';
import { ltrStyles } from '../styles/fragments';
import { EXPORTS, canOpen, mayUseCases } from '../shell/can-open';

type Filter = 'all' | 'motion' | 'person' | 'vehicle' | 'door';
const FINISHED = ['closed', 'expired', 'failed'];
/** 2.0.0: player close codes / relay errors that are NOT a lost connection - a denial, a superseded generation (another seek owns
 * the session now) or a quota refusal. Anything else (a network close, go2rtc down, an expired session, no video) may be resumed. */
// PLAYER-ERROR-TEXT-2530: `presence_required` / `service_account` - the socket refused for its caller (a denial, as 4403)
const FINAL_CODES: (number | string)[] = [4401, 4403, 4410, 4429, 'access_lost', 'remote_live_cap', 'presence_required', 'service_account'];
type PlayerDetail = { status: string; transport?: string; error?: string; code?: number | string };
/** PLAYBACK-SCRUB-2341: how long the pointer rests on the timeline before its picture is asked for (requests are de-duplicated). */
const PREVIEW_REST_MS = 120;

/** The demo skeleton's month (no backend): recorded every day up to the demo date except two quiet days. */
const DEMO_MONTH: MonthLoader = async (month) => ({
  days: month === '2026-09' ? Array.from({ length: 14 }, (_, i) => `2026-09-${String(i + 1).padStart(2, '0')}`).filter((d) => d !== '2026-09-06' && d !== '2026-09-07') : [],
  coverage: 'complete',
});

function hms(minute: number): string {
  return secondLabel(Math.max(0, Math.min(1439.983, minute)));
}
function parseHms(v: string): number {
  const [h = 0, m = 0, s = 0] = v.split(':').map(Number);
  return h * 60 + m + s / 60;
}

/**
 * SC12 — playback & timeline (board 1 screen 7). With a backend: the NVR's recordings for a local day
 * (search with honest coverage), a playback session through the relay (seek = new generation) or a
 * playback group of up to four cameras (chapter 25, best effort), the blue timeline with day→minute zoom
 * whose bubble follows the media clock, and export of a range as a durable job (chapter 27).
 * Time precision is labelled from the session; a gap is shown as a gap, never replaced by live.
 * Without a backend: the demo skeleton.
 */
/** 95th percentile of |values| (T042): the number the sync quality is judged by, never the mean. */
function p95Abs(values: number[]): number {
  const s = values.map((v) => Math.abs(v)).sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(0.95 * s.length) - 1))];
}

/** Why a read of the bookmarks gave none: a refusal (without events.read the track simply carries no flags), or a failure. */
const unreadBookmarks = (e: unknown): 'failed' | 'refused' => (e instanceof ApiError && e.status === 403 ? 'refused' : 'failed');

@customElement('investigate-playback')
export class InvestigatePlayback extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** 2.0.1: the comparison picker is a dropdown in the security group's style (re-rendered when the installation / the user changes it). */
  private tabsMode = new TabsModeController(this, 'security');
  /** Route params (#/investigate/playback?camera=<id>&t=<utc iso>) */
  @property() cameraId = '';
  @property() at = '';
  /** Comma-separated extra camera ids for a synchronized group (from the floor map, T043). */
  @property() extraParam = '';
  /** M043: opened from the map's selection (`from=map`) - "חזרה למפה" is the browser's Back: the map restores its picks and place. */
  @property({ type: Boolean }) fromMap = false;

  // demo
  @state() private demoCamera = 'cam-10';
  @state() private cursor = 615;
  /** PLAYBACK-DST-2580: which occurrence of the hour the autumn change repeats the cursor is on (0 = the first; ordinary time: 0). */
  @state() private fold: Fold = 0;
  /** PLAYBACK-DST-2580: the server's `clock_change_note` of the last start / seek (a start inside the repeated hour), else ''. */
  @state() private clockNote = '';
  @state() private generation = 3;
  @state() private playing = true;
  @state() private speed = 1;
  @state() private filter: Filter = 'all';

  // api
  @state() private cams: Camera[] | null = null;
  /** CR-024: the experimental cross-recorder synchronized playback setting (off: extra tiles of the same recorder only). */
  @state() private crossSync = false;
  @state() private tz = 'Asia/Jerusalem';
  @state() private date = '';
  @state() private rec: RecordingsResponse | null = null;
  @state() private dayEvents: VmsEvent[] = [];
  /** LOAD-FAILED-2820: the day's events were not read: a bar without marks is not a day without events. */
  @state() private dayEventsUnread = false;
  @state() private dayEventsBusy = false;
  /** LOAD-FAILED-REST-A-2830: 'failed' - the bookmarks did not load; 'refused' - they are closed to this person, so the bar says nothing of them. */
  @state() private bookmarksUnread: '' | 'failed' | 'refused' = '';
  @state() private bookmarksBusy = false;
  /** The day's case items of this camera, shown as flags on the timeline (T049); the one last clicked. */
  @state() private bookmarks: Bookmark[] = [];
  @state() private activeBookmark: Bookmark | null = null;
  @state() private loadingRec = false;
  @state() private session: PlaybackSession | null = null;
  @state() private group: PlaybackGroup | null = null;
  @state() private extra: string[] = [];
  @state() private casePick: NewCaseItem | null = null;
  /** Hover preview over the timeline (T044): a frame from the recording at the hovered instant. */
  @state() private preview: { minute: number; x: number; width: number; frame: PreviewState } | null = null;
  private previewTimer = 0;
  /** PLAYBACK-SCRUB-2341: hover pictures - de-duplicated, stale requests cancelled, the last good picture kept while one loads. */
  private frames = new FramePreviewLoader({
    fetchFrame: fetchFrameHttp,
    onChange: (frame) => {
      if (this.preview) this.preview = { ...this.preview, frame };
    },
  });
  /** PLAYBACK-SCRUB-2341: only the last seek within 250 ms is sent; one seek in flight and at most one pending (api/seek-coalescer.ts). */
  private seeker = new SeekCoalescer<Date>(async (at) => {
    const r = await this.startAt(at);
    return r === 'skipped' && this.busy ? 'busy' : 'done';
  });
  @state() private busy = false;
  @state() private error = '';
  @state() private notice = '';
  @state() private tileStatus: Record<string, string> = {};
  @state() private drifts: Record<string, number> = {};
  /** T042: the group's master clock — set once the barrier passes, then driven by the wall clock, never by a tile. */
  @state() private clock: { baseMs: number; startedAt: number } | null = null;
  @state() private barrier: 'none' | 'waiting' | 'passed' = 'none';
  @state() private syncStats: SyncStats | null = null;
  private clockPausedAt = 0;
  private driftSamples: Record<string, number[]> = {};
  private lateSince: Record<string, number> = {};
  private resyncAt: Record<string, number> = {};
  private resyncs: Record<string, number> = {};
  private nudges: Record<string, number> = {};
  private groupStartedAt = 0;
  private lastReport = 0;
  /** Per tile: when the last seek was sent and when it first rendered, so a re-seek can aim ahead by the measured start-up latency. */
  private seekSentAt: Record<string, number> = {};
  private firstPlayAt: Record<string, number> = {};
  private startLatency: Record<string, number> = {};
  @state() private paused = false;
  @state() private scrubbing = false;
  @state() private position: Date | null = null; // media clock → source time
  @state() private exportOpen = false;
  @state() private exportFrom = '';
  @state() private exportTo = '';
  @state() private estimate: ExportEstimate | null = null;
  @state() private exportJob: ExportJob | null = null;
  @state() private exportBusy = false;
  @state() private exportError = '';
  private ticker: number | undefined;
  /** CR-INV-PLAYBACK-2440 (06:RACE-5): the camera selectCamera / init last applied - `updated()` saw their own assignment of `cameraId`
   * as a route change and selected the camera a second time (a second endSession, the day read twice). */
  private appliedCamera = '';
  /** 06:RACE-5: the day's reads (recordings, events, bookmarks) - only the newest one's answer is drawn. */
  private recReads = new Latest();
  /** STALE-ANSWERS-2540 (SCR-24): the newest camera pick and the newest day pick win. Each pick waits for the running session to close;
   * a pick overtaken by a newer one while it waits is dropped (the select / date input already show the newer one). */
  private cameraPicks = new Latest();
  private datePicks = new Latest();
  /** 06:PERF-1: the timeline's three lists keep their identity while the day's data is the same (the cursor moves twice a second). */
  private memo = new RefMemo();
  private stopDisplay?: () => void;
  /** 2.0.0 stall detection (api/playback-stall.ts): sampled every tick; options from playback.stall_s / playback.auto_resume_attempts. */
  private stall = new StallWatch(stallOptionsFromSettings({}));
  /** What the picture says: ok (nothing), stalled / reconnecting ("מתחבר מחדש"), gave_up ("הניגון נעצר" + retry). gave_up stays
   * until the operator retries or moves (seek, camera, day); the session is released then, so nothing keeps pulling from the NVR. */
  @state() private stallPhase: StallPhase = 'ok';
  /** Where playback stopped when the screen gave up: the retry button starts there. */
  private stoppedAt: Date | null = null;

  static styles = [css`
    .pick {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .pick sw-field {
      inline-size: 150px;
    }
    /* R5-INVESTIGATE-297: the stage is the hero (shadow 3) */
    .video {
      box-shadow: var(--sw-shadow-3);
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      color: var(--sw-on-video);
      background: var(--sw-video-bg);
      box-shadow: var(--sw-shadow-2);
      /* 0.1.68: the whole page (controls + timeline) fits the window - no scrolling to reach the timeline (owner 3.5) */
      /* RELEASE-2440-TRAIN: minus the diagnostics row under the player when it is shown (--pb-diag-h, measured; 0 when hidden) */
      max-block-size: max(200px, calc(100dvh - 560px - var(--pb-diag-h, 0px)));
      margin-inline: auto;
      inline-size: 100%;
    }
    .video sw-scene,
    .video sw-live-player {
      position: absolute;
      inset: 0;
    }
    .video.gap {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      box-shadow: none;
      border: 1px solid var(--sw-border);
    }
    .grid {
      display: grid;
      gap: 6px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      background: var(--sw-video-bg);
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      box-shadow: var(--sw-shadow-2);
      padding: 6px;
    }
    .grid.one {
      grid-template-columns: 1fr;
    }
    /* PAGING-SETTING-2439 (code review 06:PLAY-2, owner O12 a / round 32 Q-SYS-4 a): the comparison grid had no height cap, so two rows of
       16:9 tiles pushed the timeline below the window while the single video keeps the 0.1.68 budget. The grid takes the same budget:
       its width is capped so that its rows (16:9 tiles, the 6 px gaps and padding) end within it, centred like the single video. */
    .grid {
      --pb-stage-h: max(200px, calc(100dvh - 560px - var(--pb-diag-h, 0px)));
      /* RELEASE-2439-TRAIN (layout-playback-grid-2443): the caps below count the 6 px padding (the +12 / +18), so they are border-box
         widths - as content-box the 2x2 grid came out 7 px over the budget (12 px of padding x 9/16) */
      box-sizing: border-box;
      margin-inline: auto;
      inline-size: 100%;
      max-inline-size: calc(2 * (var(--pb-stage-h) - 12px) * 16 / 9 + 18px);
    }
    .grid.one {
      max-inline-size: calc((var(--pb-stage-h) - 12px) * 16 / 9 + 12px);
    }
    .grid.rows2 {
      max-inline-size: calc((var(--pb-stage-h) - 18px) * 16 / 9 + 18px);
    }
    .tile {
      position: relative;
      aspect-ratio: 16 / 9;
      background: var(--sw-video-bg);
      border-radius: var(--sw-r-xs);
      overflow: hidden;
      color: var(--sw-on-video);
    }
    .tile sw-live-player {
      position: absolute;
      inset: 0;
    }
    .tile.master {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .tile .name {
      position: absolute;
      inset-inline-start: 8px;
      inset-block-start: 6px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      text-shadow: 0 1px 2px var(--sw-video-scrim);
      z-index: 2;
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .tile .drift {
      font-family: var(--sw-font-mono);
      font-weight: var(--sw-fw-regular);
      direction: ltr;
      background: var(--sw-video-scrim);
      border-radius: var(--sw-r-2xs);
      padding: 0 5px;
    }
    .tile .drift.bad {
      background: color-mix(in srgb, var(--sw-danger) 70%, transparent);
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, color-mix(in srgb, var(--sw-video-scrim) 22%, transparent) 0%, transparent 25%, transparent 60%, color-mix(in srgb, var(--sw-video-scrim) 90%, transparent) 100%);
      pointer-events: none;
    }
    .tag {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 10px;
      display: flex;
      gap: 6px;
      align-items: center;
      z-index: 2;
    }
    .tag .nm {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
      text-shadow: 0 1px 3px var(--sw-video-scrim);
    }
    .video.gap .tag .nm {
      text-shadow: none;
    }
    .demo {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-start: 10px;
      font-size: var(--sw-fs-2xs);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 2px 7px;
    }
    .stamp {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 58px;
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      direction: ltr;
      text-shadow: 0 1px 2px var(--sw-video-scrim);
      z-index: 2;
    }
    .video.gap .stamp {
      text-shadow: none;
    }
    .center {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      text-align: center;
      font-size: var(--sw-fs-sm);
      z-index: 1;
    }
    .center > div {
      display: grid;
      justify-items: center;
      gap: 6px;
      max-inline-size: 420px;
    }
    .tile .center {
      font-size: var(--sw-fs-xs);
      color: var(--sw-on-video-2);
    }
    .bar {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 10px;
      display: flex;
      justify-content: center;
      pointer-events: none;
      z-index: 3;
    }
    .bar .inner {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 4px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-scrim-strong);
      backdrop-filter: var(--sw-perf-blur, blur(8px));
      color: var(--sw-on-video);
      box-shadow: var(--sw-shadow-2);
    }
    .bar sw-button {
      --sw-text-2: var(--sw-on-video);
      --sw-text: var(--sw-on-video);
      --sw-surface-3: var(--sw-video-hover);
    }
    .bar .q {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      border: 1px solid color-mix(in srgb, var(--sw-on-video) 35%, transparent);
      border-radius: var(--sw-r-pill);
      padding: 3px 9px;
      margin-inline: 2px;
      background: transparent;
      color: var(--sw-on-video);
      font-family: inherit;
      cursor: pointer;
    }
    .bar .q.on {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      /* A11Y-AUDIT-2490: the ink of an accent fill (white on the dark scheme's light accent read 2.5:1) */
      color: var(--sw-text-inverse);
    }
    .bar .sep {
      inline-size: 1px;
      block-size: 18px;
      background: color-mix(in srgb, var(--sw-on-video) 25%, transparent);
      margin-inline: 4px;
    }
    /* The transport controls are ONE bar under the picture, never over it (owner 2026-10-02: on a phone the floating pill covered
       more than half of the video). Row 1 is the picture (the single video or the comparison grid), the time stamp sits on its
       bottom corner, row 2 is the bar. */
    .stage {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
    }
    .stage > :not(.bar):not(.stamp) {
      grid-row: 1;
      grid-column: 1;
    }
    .stage .stamp {
      position: static;
      grid-row: 1;
      grid-column: 1;
      align-self: end;
      justify-self: start;
      margin: 0 12px 10px;
      pointer-events: none;
      z-index: 2;
    }
    .stage .bar {
      position: static;
      grid-row: 2;
      grid-column: 1;
      justify-content: stretch;
    }
    .stage .bar .inner {
      inline-size: 100%;
      box-sizing: border-box;
      justify-content: center;
      border-radius: var(--sw-r-md);
      background: var(--sw-video-bg);
      backdrop-filter: none;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .stage .bar sw-button {
      min-inline-size: 44px;
      min-block-size: 44px;
    }
    .stage .bar .q {
      min-block-size: 44px;
      min-inline-size: 44px;
    }
    /* 2.0.0 stall states over the picture (single video or the comparison grid): one short line, white on the video's own dark
       shade in every skin and scheme; never covers the controls bar under the picture. */
    .stage .stall {
      align-self: stretch;
      justify-self: stretch;
      display: grid;
      place-items: center;
      z-index: 4;
      border-radius: var(--sw-r-lg);
      background: color-mix(in srgb, var(--sw-video-bg) 55%, transparent);
      color: var(--sw-on-video);
      min-inline-size: 0;
    }
    .stall .box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px 10px;
      padding: 8px 14px;
      max-inline-size: calc(100% - 16px);
      box-sizing: border-box;
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-scrim-strong);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-align: center;
    }
    .stall sw-button {
      min-block-size: 44px;
    }
    .stall .spin {
      inline-size: 16px;
      block-size: 16px;
      border: 2px solid color-mix(in srgb, var(--sw-on-video) 35%, transparent);
      border-block-start-color: var(--sw-on-video);
      border-radius: 50%;
      animation: sw-stall-spin 0.9s linear infinite;
      flex: none;
    }
    @keyframes sw-stall-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .stall .spin {
        animation: none;
      }
    }
    .filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .filters .grow {
      flex: 1;
    }
    .session {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .warn {
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    /* PLAYBACK-DST-2580: the two occurrences of the repeated autumn hour */
    .dst {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) * 1.5); /* RELEASE-2580-TRAIN: 6 px on the scale (design ratchet) */
      flex-wrap: wrap;
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    .err {
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    .tlwrap {
      position: relative;
    }
    /* R5-INVESTIGATE-297: the timeline is the second object of the page (radius lg, shadow 2, a light line); the stage keeps shadow 3 */
    sw-timeline {
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
    }
    .filters sw-chip {
      --sw-fs-sm: var(--sw-fs-base);
    }
    .tlpreview {
      position: absolute;
      inset-block-end: calc(100% + 6px);
      transform: translateX(-50%);
      inline-size: 200px;
      /* the hover preview over the timeline is a popover: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      padding: 4px;
      pointer-events: none;
      z-index: var(--sw-z-map-ui);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      text-align: center;
      direction: ltr;
    }
    .tlpreview img {
      display: block;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
    }
    .tlpreview img.stale {
      /* PLAYBACK-SCRUB-2341: the last good picture while the one under the pointer loads */
      opacity: 0.72;
    }
    .tlpreview .none {
      display: grid;
      place-items: center;
      aspect-ratio: 16 / 9;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-sm);
      direction: rtl;
    }
    .compare {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* 2.0.1: the comparison picker is one dropdown (the chips of 2.0.0 took a row per camera on the phone); it never grows past the row */
    .compare sw-dropdown {
      max-inline-size: 100%;
    }
    .dlg {
      display: grid;
      gap: 10px;
      font-size: var(--sw-fs-sm);
      min-inline-size: min(420px, 80vw);
    }
    .dlg .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .est {
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-md);
      padding: 8px 10px;
      font-size: var(--sw-fs-xs);
      display: grid;
      gap: 4px;
    }
    ${ltrStyles}
    /* full-system sweep: on a phone the floating control pill (frame step, speeds, skip) was wider than the
       screen and its end buttons were clipped; it wraps now, and speeds the relay refuses anyway (2×/4×) are
       dropped there instead of taking room as disabled buttons. */
    @media (max-width: 767px) {
      .bar .inner {
        flex-wrap: nowrap;
        justify-content: center;
        row-gap: 4px;
        max-inline-size: calc(100% - 16px);
      }
      /* one row: the frame-step buttons only exist while paused */
      .stage .bar .inner {
        flex-wrap: nowrap;
        max-inline-size: none;
        padding-inline: 4px;
      }
      .bar .q[disabled],
      .bar .q[data-frame-step][disabled] {
        display: none;
      }
      .bar .q {
        flex: none;
      }
    }
  `, bubbleChrome, INVESTIGATE_R5];

  connectedCallback() {
    super.connectedCallback();
    this.stopDisplay = onPlaybackDisplay(() => this.requestUpdate()); // the diagnostics block follows its setting at once
    if (isApi()) {
      void this.init();
      this.ticker = window.setInterval(() => this.tick(), 500);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.diagObs?.disconnect();
    this.diagObs = undefined;
    this.diagRow = null;
    this.stopDisplay?.();
    window.clearInterval(this.ticker);
    window.clearTimeout(this.previewTimer);
    this.frames.dispose();
    this.cameraPicks.cancel(); // SCR-24: a pick still waiting for its session to close applies nothing on a screen that left
    this.datePicks.cancel();
    void this.endSession();
  }

  /**
   * RELEASE-2440-TRAIN (the open item of RELEASE-2439-TRAIN): the 0.1.68 stage budget (100dvh - 560px) is defined without the
   * diagnostics row under the player, which is shown by default (`playback.diagnostics`) - with it the page scrolled by 6 px. The
   * row's height plus the gap before it (it wraps on narrow windows) is kept in `--pb-diag-h`, and both stage budgets subtract it.
   */
  private diagObs?: ResizeObserver;
  private diagRow: Element | null = null;
  private measureDiagRow() {
    const row = this.shadowRoot?.querySelector('[data-playback-diagnostics]') ?? null;
    if (row !== this.diagRow) {
      this.diagObs?.disconnect();
      this.diagRow = row;
      if (row && typeof ResizeObserver !== 'undefined') {
        this.diagObs ??= new ResizeObserver(() => this.applyDiagRow());
        this.diagObs.observe(row);
      }
    }
    this.applyDiagRow();
  }
  private applyDiagRow() {
    const row = this.diagRow as HTMLElement | null;
    const h = row?.isConnected ? row.getBoundingClientRect().height : 0;
    const gap = h > 0 && row?.parentElement ? parseFloat(getComputedStyle(row.parentElement).rowGap) || 0 : 0;
    const v = h > 0 ? `${Math.ceil(h + gap)}px` : '';
    if (this.style.getPropertyValue('--pb-diag-h') !== v) {
      if (v) this.style.setProperty('--pb-diag-h', v);
      else this.style.removeProperty('--pb-diag-h');
    }
  }

  protected updated(changed: Map<string, unknown>) {
    this.measureDiagRow();
    if (isApi() && changed.has('cameraId') && changed.get('cameraId') !== undefined && this.cams && this.cameraId !== this.appliedCamera) {
      void this.selectCamera(this.cameraId, true); // the address named another camera (not the one this screen just applied itself)
    }
  }

  // ---------- API mode: data ----------

  private get members(): string[] {
    return [this.cameraId, ...this.extra.filter((c) => c !== this.cameraId)];
  }

  private get groupMode(): boolean {
    return this.extra.filter((c) => c !== this.cameraId).length > 0;
  }

  /** The session whose media clock drives the timeline. */
  private get masterSession(): PlaybackSession | null {
    if (this.groupMode) return this.group?.sessions.find((s) => s.camera_id === this.cameraId) ?? this.group?.sessions[0] ?? null;
    return this.session;
  }

  private get live(): boolean {
    const s = this.masterSession;
    return !!s && !FINISHED.includes(s.state) && (this.groupMode ? !!this.group : true);
  }

  private async init() {
    try {
      const [settings, list] = await Promise.all([productSettings(), listCameras()]);
      this.tz = settings['time.zone'] ?? 'Asia/Jerusalem';
      this.cams = list.cameras.filter((c) => c.enabled && c.recorder_enabled !== false && !c.standalone); // CAMERA-STREAM-SOURCES-2410: nothing recorded
      this.crossSync = String(settings['playback.cross_recorder_sync'] ?? 'false') === 'true';
      this.stall = new StallWatch(stallOptionsFromSettings(settings as unknown as Record<string, unknown>));
      const first = this.cams.find((c) => c.id === this.cameraId) ?? this.cams[0];
      const at = this.at ? new Date(this.at) : null;
      const validAt = !!at && !Number.isNaN(at.getTime());
      this.date = dateInZone(validAt ? at! : new Date(), this.tz);
      if (first) {
        this.cameraId = first.id;
        this.appliedCamera = first.id;
        if (this.extraParam) this.extra = extraFromParam(this.extraParam, first.id, this.cams.map((c) => c.id));
        await this.loadRecordings();
        if (validAt) {
          this.placeCursor(at!);
          await this.startAt(at!);
        } else {
          const last = this.rec?.segments.at(-1);
          this.cursor = last ? this.insideLast(last) : Math.max(0, minuteInZone(new Date(), this.tz) - 5);
        }
      }
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private onTlHover = (e: CustomEvent<{ minute: number; x: number; width: number }>) => {
    if (!this.cameraId || !isApi()) return;
    window.clearTimeout(this.previewTimer);
    const d = e.detail;
    // PLAYBACK-SCRUB-2341: the popover follows the pointer at once and keeps the last good picture; the picture request itself waits
    // for the pointer to rest briefly, is de-duplicated per 10-second bucket and a stale one is cancelled (api/frame-preview.ts)
    if (this.preview) this.preview = { ...this.preview, minute: d.minute, x: d.x, width: d.width };
    this.previewTimer = window.setTimeout(() => {
      const { key, atIso } = frameBucket(this.cameraId, instantInZone(this.date, d.minute, this.tz));
      if (!this.preview) this.preview = { minute: d.minute, x: d.x, width: d.width, frame: this.frames.state };
      this.frames.want(key, frameUrl(this.cameraId, atIso));
    }, PREVIEW_REST_MS);
  };

  private onTlHoverEnd = () => {
    window.clearTimeout(this.previewTimer);
    this.frames.clear();
    this.preview = null;
  };

  private async selectCamera(id: string, fromRoute = false) {
    const current = this.cameraPicks.begin(); // before the "same camera" check: A -> B -> A again drops the pending B
    if (!id || (!fromRoute && id === this.cameraId)) return;
    this.clearStall();
    await this.endSession();
    if (!current()) return; // SCR-24: a newer camera was picked while this one waited for the session to close
    this.frames.dispose();
    this.cameraId = id;
    this.appliedCamera = id;
    this.extra = this.extra.filter((c) => c !== id);
    this.error = '';
    this.notice = '';
    await this.loadRecordings();
  }

  /** RECORDED-DAYS-MONTH-2407: the month view's loader, one per camera (a new camera = a new loader = a fresh month cache). */
  private monthLoaderFor = '';
  private monthLoaderFn: MonthLoader | null = null;
  private get monthLoader(): MonthLoader | null {
    if (!this.cameraId) return null;
    if (this.monthLoaderFor !== this.cameraId || !this.monthLoaderFn) {
      const cam = this.cameraId;
      this.monthLoaderFor = cam;
      this.monthLoaderFn = async (month) => {
        try {
          const r = await recordedDays(cam, month);
          return { days: r.days, coverage: r.coverage };
        } catch (err) {
          throw new Error(describeError(err));
        }
      };
    }
    return this.monthLoaderFn;
  }

  private async setDate(date: string) {
    const current = this.datePicks.begin(); // before the "same day" check: D -> E -> D again drops the pending E
    if (!date || date === this.date) return;
    this.clearStall();
    await this.endSession();
    if (!current()) return; // SCR-24: a newer day was picked while this one waited for the session to close
    this.date = date;
    this.position = null; // SCR-02: the old day's position no longer stands for anything on the new day
    await this.loadRecordings();
    if (!current()) return; // the newer day sets its own opening position
    const last = this.rec?.segments.at(-1);
    this.cursor = last ? this.insideLast(last) : 540;
  }

  /** Where a day opens: five minutes before the last segment ends, but never before that segment starts - cameras
   * that record on motion only have short segments, and "end - 5 min" used to land in a gap (0.1.59). */
  private insideLast(last: { start_at: string; end_at: string }): number {
    const start = minuteInZone(new Date(last.start_at), this.tz);
    const end = minuteInZone(new Date(last.end_at), this.tz);
    return Math.max(0, start, end - 5);
  }

  /** SCR-02: the playing position crossed into another local day (past midnight, or the server started a late seek in a next-day
   * segment): the screen follows it - the date, that day's recordings, events and bookmarks - without ending the session, so the
   * stamp, "add to case", the export and the next timeline click are on the day that is actually playing. */
  private followDay(at: Date | null) {
    const next = dayToFollow(this.date, at, this.tz);
    if (!next) return;
    this.date = next;
    void this.loadRecordings();
  }

  /** The events alone are read again: the recordings on the screen, and what plays, stay. */
  private async retryDayEvents() {
    const id = this.cameraId;
    const date = this.date;
    this.dayEventsBusy = true; // the click is seen, also when the answer is a failure again
    const ev = await cameraEvents(id, date).catch(() => null);
    this.dayEventsBusy = false;
    if (!ev || id !== this.cameraId || date !== this.date) return;
    this.dayEvents = ev.events;
    this.dayEventsUnread = false;
  }

  private async loadRecordings() {
    if (!this.cameraId || !this.date) return;
    const current = this.recReads.begin(); // 06:RACE-5: a slower answer for the camera or day that was left is dropped
    this.loadingRec = true;
    this.rec = null;
    try {
      // the day's events and the case bookmarks are local data: they stay on the bar even when the NVR search
      // fails (0.1.79 sweep with the NVR unreachable: the failure used to drop them together with the recordings)
      const [rec, ev, bm] = await Promise.all([
        recordingsForDay(this.cameraId, this.date).then((r) => ({ ok: true as const, r }), (e: unknown) => ({ ok: false as const, e })),
        cameraEvents(this.cameraId, this.date).catch(() => null),
        listBookmarks(this.cameraId, this.date).catch((e: unknown) => unreadBookmarks(e)),
      ]);
      if (!current()) return;
      this.dayEvents = ev?.events ?? [];
      this.dayEventsUnread = !ev;
      this.bookmarks = typeof bm === 'string' ? [] : bm.bookmarks;
      this.bookmarksUnread = typeof bm === 'string' ? bm : '';
      this.activeBookmark = null;
      if (!rec.ok) throw rec.e;
      this.rec = rec.r;
      this.error = '';
    } catch (err) {
      if (!current()) return;
      this.error = describeError(err);
    } finally {
      if (current()) this.loadingRec = false;
    }
  }

  /** Event markers for the timeline (measured alerts and recording-derived, inferred ones). */
  private get markers(): TimelineEvent[] {
    const { dayEvents, tz } = this;
    return this.memo.get('markers', [dayEvents, tz], () => dayEvents.map((e) => ({
      minute: minuteInZone(new Date(e.occurred_at), tz),
      kind: markerKind(e.type),
      label: `${EVENT_LABEL[e.type] ?? e.type}${e.confidence === 'inferred' ? ` ${tr('(מהקלטה)')}` : ''}${e.count > 1 ? ` ×${e.count}` : ''}`,
    })));
  }

  /** Bookmarks of the day as timeline flags (T049). */
  private get bookmarkMarkers(): TimelineBookmark[] {
    const { bookmarks, tz } = this;
    return this.memo.get('bookmarks', [bookmarks, tz], () => bookmarks.map((b) => ({
      id: b.id,
      minute: minuteInZone(new Date(b.from_at), tz),
      endMinute: minuteInZone(new Date(b.to_at), tz),
      label: `${tr('תיק „{title}”', { title: b.case_title })}${b.note ? ` · ${b.note}` : ''} · ${BOOKMARK_LABEL[b.preservation]}`,
      preservation: b.preservation,
    })));
  }

  private async loadBookmarks() {
    const id = this.cameraId;
    const date = this.date;
    if (!id || !date) return;
    this.bookmarksBusy = true;
    const bm = await listBookmarks(id, date).catch((e: unknown) => unreadBookmarks(e));
    this.bookmarksBusy = false;
    if (id !== this.cameraId || date !== this.date) return;
    this.bookmarksUnread = typeof bm === 'string' ? bm : '';
    if (typeof bm !== 'string') this.bookmarks = bm.bookmarks;
    else if (bm === 'refused') this.bookmarks = []; // a failure keeps the flags that did come, a refusal does not
  }

  /** Alt + click on the track bookmarks that instant: the case picker opens with a short clip around it. */
  private bookmarkAt(minute: number) {
    if (!this.cameraId || !mayUseCases()) return;
    this.casePick = { kind: 'clip', camera_id: this.cameraId, ...clipAround(instantInZone(this.date, minute, this.tz), 10, 20), note: tr('סימנייה') };
  }

  private get segmentsMin(): DemoSegment[] {
    const { rec, tz } = this;
    return this.memo.get('segments', [rec, tz], (): DemoSegment[] => {
      if (!rec) return [];
      // ends at local midnight = to 1440; PLAYBACK-DST-2580: across the autumn change = two wall ranges, not a range to midnight
      return rec.segments.flatMap((s) => wallRanges(new Date(s.start_at), new Date(s.end_at), tz).map(([a, b]): DemoSegment => ({ startMin: a, endMin: b, kind: s.kind === 'continuous' ? 'continuous' : 'motion' })));
    });
  }

  private inRecording(minute: number): boolean {
    return this.segmentsMin.some((s) => minute >= s.startMin && minute <= s.endMin);
  }

  private get limitMinute(): number {
    return this.date === dateInZone(new Date(), this.tz) ? minuteInZone(new Date(), this.tz) : 1440;
  }

  private cameraName(id: string): string {
    return this.cams?.find((c) => c.id === id)?.name ?? id;
  }

  // ---------- API mode: sessions ----------

  /** Create the session/group at an instant, or seek the existing one (new generation). `auto`: the stall watch's own "resume from
   * here" (2.0.0) - it keeps the watch's attempt count and says nothing in the error line (the picture says "מתחבר מחדש"). */
  private async startAt(at: Date, opts: { auto?: boolean; retried?: boolean } = {}): Promise<'ok' | 'no_recording' | 'error' | 'skipped'> {
    if (!this.cameraId || this.busy) return 'skipped';
    const hadSession = !!(this.session || this.group); // 06:PLAY-2: only a session that existed can be "over"
    if (!opts.auto) this.clearStall();
    this.busy = true;
    this.error = '';
    this.notice = '';
    this.clockNote = '';
    this.scrubbing = false;
    try {
      const iso = isoZ(at);
      if (this.groupMode) {
        const sent = performance.now();
        const g = this.group && this.group.sessions.some((s) => !FINISHED.includes(s.state)) ? await seekGroup(this.group.id, iso) : await createGroup(this.members, iso);
        this.group = g;
        for (const s of g.sessions) {
          this.seekSentAt[s.camera_id] = sent;
          delete this.firstPlayAt[s.camera_id];
        }
        this.session = null;
        this.position = new Date(g.requested_at);
        this.clockNote = g.sessions.find((x) => x.clock_change_note)?.clock_change_note ?? '';
        const missing = Object.keys(g.missing);
        if (missing.length) this.notice = tr('ללא הקלטה בזמן הזה: {cameras}', { cameras: missing.map((id) => this.cameraName(id)).join(', ') });
      } else {
        const session = this.session && !FINISHED.includes(this.session.state) ? await seekPlayback(this.session.id, iso) : await createPlayback(this.cameraId, iso);
        this.session = session;
        this.group = null;
        this.position = new Date(session.requested_at);
        if (session.moved_to_next_segment) this.notice = tr('אין הקלטה בזמן שנבחר; הניגון התחיל בקטע הבא ({time}).', { time: this.fmt(new Date(session.requested_at)) });
        // PLAYBACK-DST-2580: a start inside the repeated autumn hour - the recorder takes wall-clock time only and may play the other
        // occurrence; the server's own words (in the reader's language) are shown as they are, nothing is done about it automatically
        this.clockNote = session.clock_change_note ?? '';
      }
      this.followDay(this.position);
      this.placeCursor(this.position!);
      this.paused = false;
      this.tileStatus = {};
      this.drifts = {};
      this.resetClock();
      if (!this.isConnected) {
        // the screen went away while the session was being created (route change): release it, never leak it
        await this.endSession();
        return 'skipped';
      }
      return 'ok';
    } catch (err) {
      if (err instanceof ApiError && err.body.code === 'no_recording') {
        this.notice = tr('אין הקלטה בזמן הזה ובשש השעות שאחריו: פער בכיסוי, לא מדלגים ל־Live.');
        this.position = at;
        return 'no_recording';
      } else if (err instanceof ApiError && (err.body.code === 'seek_rate' || err.body.code === 'seek_busy')) {
        // PLAYBACK-SCRUB-2341: the server's per-session seek cap - the current picture keeps playing, the notice says when to retry
        this.notice = err.body.user_message || tr('יותר מדי קפיצות בזמן; המתן מעט ונסה שוב.');
        const cur = this.currentInstant();
        if (cur) this.placeCursor(cur); // the cursor goes back to what is actually playing
        return 'error';
      } else if (err instanceof ApiError && retryLostSession(err.body.code, hadSession, !!opts.retried)) {
        // the session ended under the seek: once more, as a new session (06:PLAY-2: once - a create that answers the same is an error)
        this.session = null;
        this.group = null;
        this.busy = false;
        return this.startAt(at, { ...opts, retried: true });
      } else if (!opts.auto) {
        this.error = describeError(err);
      }
      return 'error';
    } finally {
      this.busy = false;
    }
  }

  // ---- 2.0.0: stall detection and automatic resume (api/playback-stall.ts, docs/changes/PLAYBACK-STALL-RESUME.md) ----

  /** The operator moved (seek, camera, day, retry): the watch starts over and the picture's state goes away. */
  private clearStall() {
    this.stall.reset(performance.now());
    this.stallPhase = 'ok';
    this.stoppedAt = null;
  }

  /** Every tick: sample every tile's media clock; resume the session (or the whole group - all or none) when the watch says so. */
  private watchStall() {
    if (this.stallPhase === 'gave_up') return; // released; only the operator restarts
    const sessions = this.groupMode ? (this.group?.sessions ?? []) : this.session ? [this.session] : [];
    const live = new Set(sessions.filter((s) => !FINISHED.includes(s.state)).map((s) => s.camera_id));
    const tracks = this.players()
      .filter((p) => live.has(p.dataset.camera ?? ''))
      .map((p) => ({ key: p.dataset.camera ?? '', mediaTime: p.mediaTime, playing: p.status === 'playing' }));
    const expect = live.size > 0 && !this.paused && !this.scrubbing;
    const answer = this.stall.step(performance.now(), tracks, { expect, canAct: !this.busy });
    if (this.stall.phase === 'gave_up') {
      void this.giveUp();
      return;
    }
    this.stallPhase = this.stall.phase;
    if (answer === 'resume') void this.autoResume();
  }

  /** "Resume from here": the same mechanism as a seek - a new generation of the same session (or every member of the group) at the
   * position the picture froze on; the server deletes the old generation's go2rtc stream. At the end of the range: the next instant. */
  private async autoResume() {
    const cur = this.currentInstant() ?? this.position;
    if (!cur) {
      this.stall.attemptFailed(performance.now());
      return;
    }
    let target = cur;
    const end = this.masterSession ? new Date(this.masterSession.playback_end_at).getTime() : NaN;
    if (Number.isFinite(end) && end - cur.getTime() < 3000) target = new Date(end + 1000);
    const result = await this.startAt(target, { auto: true });
    if (this.stallPhase === 'ok' && this.stall.phase === 'ok') return; // the operator moved meanwhile: the watch was reset
    if (result === 'ok') this.stall.attemptSent(performance.now());
    else if (result === 'no_recording') this.clearStall(); // a real gap: the notice says so, nothing to resume
    else this.stall.attemptFailed(performance.now());
    if (this.stall.phase === 'gave_up') void this.giveUp();
    else this.stallPhase = this.stall.phase;
  }

  /** The attempts are used up: release the session (no stream left pulling from the recorder) and say so; the retry starts here. */
  private async giveUp() {
    if (this.stallPhase === 'gave_up') return;
    this.stoppedAt = this.currentInstant() ?? this.position;
    this.stallPhase = 'gave_up';
    await this.endSession();
  }

  private async retryStalled() {
    const at = this.stoppedAt ?? this.position ?? instantInZone(this.date, this.cursor, this.tz, this.fold);
    await this.startAt(at);
  }

  /** A tile's player lost its connection, or ended away from the end of its range: a stall without waiting for the frozen picture. */
  private onTileLost(cameraId: string, d: PlayerDetail) {
    if (d.status === 'error' && d.code !== undefined && FINAL_CODES.includes(d.code)) return;
    if (d.status === 'ended') {
      const sess = this.groupMode ? this.group?.sessions.find((s) => s.camera_id === cameraId) : this.session;
      const p = this.players().find((x) => x.dataset.camera === cameraId);
      if (!sess || !p) return;
      const at = new Date(sess.requested_at).getTime() + p.mediaTime * 1000;
      if (new Date(sess.playback_end_at).getTime() - at < 5000) return; // the real end of the range: handled as before
    }
    this.stall.lost();
  }

  private async endSession() {
    this.seeker.cancel(); // PLAYBACK-SCRUB-2341: a pending seek belongs to the session that is going away
    const s = this.session;
    const g = this.group;
    this.session = null;
    this.group = null;
    this.tileStatus = {};
    this.drifts = {};
    this.resetClock();
    this.stall.reset(performance.now());
    try {
      if (g) await closeGroup(g.id);
      else if (s && !FINISHED.includes(s.state)) await closePlayback(s.id);
    } catch {
      /* the janitor expires it */
    }
  }

  /**
   * The comparison set changed (2.0.1: the dropdown's `change`, one toggle or "נקה"): the running session / group ends and a new one
   * opens at the same instant with the new members, exactly as a chip press did. The dropdown itself keeps the limit (3 extras + the
   * lead = 4) and refuses the 5th; the ids are trusted only after the same filter the route parameter gets.
   */
  private async applyExtra(ids: string[]) {
    const next = extraFromParam(ids.join(','), this.cameraId, this.cams?.map((c) => c.id) ?? []);
    if (next.join(',') === this.extra.join(',')) return;
    const cur = this.currentInstant();
    // the new set is shown at once (the picker is re-rendered while the old session closes); endSession() reads only the session / group
    this.extra = next;
    await this.endSession();
    if (cur) await this.startAt(cur);
  }

  /** The comparison picker's options: every other camera; one of another recorder cannot join (CR-024) unless the experimental setting
   * allows it - it is listed with the short reason (2.0.2: "מקליט אחר", drawn after the name and as the tooltip). */
  private compareItems(): DropdownItem[] {
    const lead = this.cameraId ? [this.cameraId] : [];
    return (this.cams ?? []).filter((c) => c.id !== this.cameraId).map((c) => {
      const other = !this.extra.includes(c.id) && !sameRecorder(lead, this.cams ?? [], c.id, this.crossSync);
      return { id: c.id, label: cameraLabel(c), icon: 'camera' as const, disabled: other, note: other ? tr('מקליט אחר') : undefined };
    });
  }

  /** 2.0.2 (`ui.dd_picker` = chips): the 2.0.0 look, a button per camera; the limit disables the rest (the dropdown refuses the pick the same way). */
  private renderCompareChips() {
    const full = this.extra.length >= 3;
    return html`<span>${tr('השוואה (עד 4):')}</span>${this.compareItems().map((it) => {
      const on = this.extra.includes(it.id);
      const why = it.note ?? (!on && full ? limitNotice(3, 1) : '');
      return html`<sw-chip data-compare-chip=${it.id} ?selected=${on} ?disabled=${!on && (it.disabled || full)} title=${why || nothing} @click=${() => void this.applyExtra(toggleCapped(this.extra, it.id, 3).ids)}>${it.label}</sw-chip>`;
    })}`;
  }

  private players(): SwLivePlayer[] {
    return Array.from(this.renderRoot.querySelectorAll('sw-live-player')) as SwLivePlayer[];
  }

  private masterPlayer(): SwLivePlayer | undefined {
    const players = this.players(); // 06:PERF-1: one query, not two
    return players.find((p) => p.dataset.camera === this.cameraId) ?? players[0];
  }

  private currentInstant(): Date | null {
    const s = this.masterSession;
    if (!s) return this.position;
    if (this.groupMode && this.clock) return new Date(this.clockNow());
    const base = new Date(s.requested_at).getTime();
    return new Date(base + (this.masterPlayer()?.mediaTime ?? 0) * 1000);
  }

  private tick() {
    this.watchStall();
    const s = this.masterSession;
    if (!s || this.paused || this.scrubbing) return;
    if (this.groupMode && this.group) {
      this.tickGroup();
      return;
    }
    const master = this.masterPlayer();
    if (!master || master.status !== 'playing') return;
    const now = this.currentInstant();
    if (now) {
      this.position = now;
      this.followDay(now);
      this.placeCursor(now);
      // slow motion consumed the bounded look-ahead and later media was dropped: re-seek to where we are (T066)
      if (master.stale && master.bufferAhead < 0.4 && !this.busy) void this.startAt(now);
    }
  }

  // ---- T042: master clock, barrier, measured drift ----

  private resetClock() {
    this.clock = null;
    this.clockPausedAt = 0;
    this.barrier = this.groupMode ? 'waiting' : 'none';
    this.driftSamples = {};
    this.lateSince = {};
    this.resyncAt = {};
    this.resyncs = {};
    this.nudges = {};
    for (const p of this.players()) p.rate = 1;
    if (this.groupMode) this.speed = 1;
    this.syncStats = null;
    this.groupStartedAt = performance.now();
    this.lastReport = 0;
  }

  private clockNow(): number {
    const c = this.clock!;
    return c.baseMs + ((this.paused && this.clockPausedAt ? this.clockPausedAt : performance.now()) - c.startedAt);
  }

  /** Every tick in group mode: pass the barrier once, then measure each tile's rendered time against the clock. */
  private tickGroup() {
    const g = this.group!;
    const nowMs = performance.now();
    const tiles = this.players()
      .map((p) => {
        const cid = p.dataset.camera ?? '';
        const sess = g.sessions.find((x) => x.camera_id === cid);
        return { cid, p, sess, at: sess ? new Date(sess.requested_at).getTime() + p.mediaTime * 1000 : NaN };
      })
      .filter((t) => t.sess && !FINISHED.includes(t.sess.state));
    const playing = tiles.filter((t) => t.p.status === 'playing');
    if (!this.clock) {
      // barrier: every member with a session renders, or 6 s passed since the (re)start — late members are then reported, not waited for
      const allPlaying = tiles.length > 0 && playing.length === tiles.length;
      const timedOut = nowMs - this.groupStartedAt > 12000 && playing.length > 0;
      if (!allPlaying && !timedOut) {
        this.barrier = 'waiting';
        return;
      }
      const lead = playing.find((t) => t.cid === this.cameraId) ?? playing[0];
      this.clock = { baseMs: lead.at, startedAt: nowMs };
      this.barrier = 'passed';
      this.driftSamples = {};
      this.lateSince = {};
    }
    // consensus clock: the median rendered time of the playing tiles (three or more), else the lead's; the wall clock only carries it between ticks
    let masterMs = this.clockNow();
    if (playing.length >= 3) {
      const sorted = playing.map((t) => t.at).sort((a, b) => a - b);
      masterMs = sorted[Math.floor(sorted.length / 2)];
    } else if (playing.length) {
      masterMs = (playing.find((t) => t.cid === this.cameraId) ?? playing[0]).at;
    }
    this.clock = { baseMs: masterMs, startedAt: nowMs };
    const now = new Date(masterMs);
    this.position = now;
    this.followDay(now);
    this.placeCursor(now);
    const drifts: Record<string, number> = {};
    for (const t of tiles) {
      if (t.p.status !== 'playing') {
        drifts[t.cid] = NaN;
        if (!this.lateSince[t.cid]) this.lateSince[t.cid] = nowMs;
        continue;
      }
      delete this.lateSince[t.cid];
      const d = (t.at - masterMs) / 1000;
      drifts[t.cid] = d;
      const arr = (this.driftSamples[t.cid] ??= []);
      arr.push(d);
      if (arr.length > 40) arr.shift();
      // small drifts are closed by playing the tile a little faster (behind) or slower (ahead); no re-seek, no buffer loss
      if (arr.length >= 2 && Math.abs(d) > 0.25 && Math.abs(d) <= 3) {
        const rate = d < 0 ? (Math.abs(d) > 1 ? 1.15 : 1.05) : Math.abs(d) > 1 ? 0.85 : 0.95;
        if (t.p.rate !== rate) this.nudges[t.cid] = (this.nudges[t.cid] ?? 0) + 1;
        t.p.rate = rate;
      } else if (Math.abs(d) <= 0.25 || Math.abs(d) > 3) {
        t.p.rate = 1;
      }
      // out by more than 3 s for four consecutive samples: re-seek this tile alone (never the lead, at most twice per start, 20 s apart);
      // every re-seek costs a stream start, so beyond that the drift is shown rather than chased. The clock and the other tiles stay put.
      if (t.cid !== this.cameraId && arr.length >= 4 && arr.slice(-4).every((x) => Math.abs(x) > 3) && (this.resyncs[t.cid] ?? 0) < 2 && nowMs - (this.resyncAt[t.cid] ?? 0) > 20000) void this.resyncMember(t.cid, masterMs);
    }
    this.drifts = drifts;
    this.syncStats = this.computeSync(tiles.map((t) => t.cid), nowMs);
    if (nowMs - this.lastReport > 5000 && this.syncStats.samples >= 4) {
      this.lastReport = nowMs;
      void reportGroupSync(g.id, this.syncStats).catch(() => undefined);
    }
  }

  private computeSync(cids: string[], nowMs: number): SyncStats {
    const members: SyncStats['members'] = {};
    let worst: number | null = null;
    let samples = 0;
    for (const cid of cids) {
      const arr = this.driftSamples[cid] ?? [];
      const p95 = arr.length ? p95Abs(arr) : null;
      const late = this.lateSince[cid] ? nowMs - this.lateSince[cid] > 8000 : false;
      members[cid] = { p95, samples: arr.length, last: arr.length ? arr[arr.length - 1] : null, resyncs: this.resyncs[cid] ?? 0, state: late ? 'late' : arr.length ? 'measured' : 'waiting', latency_ms: this.startLatency[cid] ?? null, nudges: this.nudges[cid] ?? 0 };
      samples += arr.length;
      if (p95 !== null) worst = worst === null ? p95 : Math.max(worst, p95);
    }
    const missing = Object.keys(this.group?.missing ?? {});
    const anyLate = Object.values(members).some((m) => m.state === 'late');
    const quality: SyncStats['quality'] = this.barrier !== 'passed' || worst === null ? 'waiting' : worst <= 0.5 ? 'synced' : worst <= 2 ? 'slight' : 'out_of_sync';
    return { p95: worst, quality, samples, partial: missing.length > 0 || anyLate, missing, members };
  }

  /** One tile back to the master clock; never the whole group and never the clock itself. */
  private async resyncMember(cid: string, masterMs: number) {
    const g = this.group;
    const sess = g?.sessions.find((x) => x.camera_id === cid);
    if (!g || !sess || FINISHED.includes(sess.state)) return;
    this.resyncAt[cid] = performance.now();
    this.resyncs[cid] = (this.resyncs[cid] ?? 0) + 1;
    this.stall.disarm(cid, performance.now()); // a deliberate restart of one tile is not a stall
    this.driftSamples[cid] = [];
    // aim ahead by this tile's measured start-up latency, so it lands on the clock instead of behind it again
    const ahead = Math.min(this.startLatency[cid] ?? 4000, 15000);
    try {
      const next = await seekPlayback(sess.id, isoZ(masterMs + ahead));
      if (this.group === g) this.group = { ...g, sessions: g.sessions.map((x) => (x.id === next.id ? next : x)) };
      // the tile reconnects only now (new generation in its socket URL): measure the start-up latency from here
      this.seekSentAt[cid] = performance.now();
      delete this.firstPlayAt[cid];
    } catch {
      /* the next samples decide again */
    }
  }

  private syncLabel(): string {
    const st = this.syncStats;
    if (this.barrier === 'waiting' || !st || st.quality === 'waiting') return tr('סנכרון: ממתין לחסם הפתיחה');
    const p95 = st.p95 === null ? '—' : tr('{n} ש׳', { n: st.p95.toFixed(2) });
    const q = { synced: tr('מסונכרן'), slight: tr('סטייה קלה'), out_of_sync: tr('לא מסונכרן'), waiting: '' }[st.quality];
    return `${tr('סנכרון: {quality}', { quality: q })} · p95 ${p95}${st.partial ? ` · ${tr('חלקי')}` : ''}`;
  }

  /** PLAYBACK-DST-2580: the cursor to an instant (its wall minute AND its occurrence of a repeated hour). */
  private placeCursor(at: Date) {
    this.cursor = minuteInZone(at, this.tz);
    this.fold = foldOf(at, this.tz);
  }

  /** PLAYBACK-DST-2580: the choice between the two occurrences of the repeated hour, shown only while the cursor is inside it; a
   * pick moves the cursor there and, like a timeline click, plays from it when something is playing. */
  private renderFold() {
    const c = repeatedHourChoice(this.date, this.cursor, this.tz, this.fold);
    if (!c) return nothing;
    const pick = (f: Fold) => {
      if (f === this.fold) return;
      this.fold = f;
      this.position = instantInZone(this.date, this.cursor, this.tz, f);
      if (this.session || this.group) this.seeker.request(this.position);
    };
    return html`<span class="dst" role="group" data-repeated-hour data-fold-now=${c.fold} aria-label=${tr('השעה הזו חוזרת היום (מעבר לשעון חורף)')}>
      <span>${tr('השעה חוזרת היום:')}</span>
      ${c.options.map((o) => html`<sw-chip data-fold=${o.fold} ?selected=${c.fold === o.fold} @click=${() => pick(o.fold)}>${o.fold === 0 ? tr('ראשונה') : tr('שנייה')} · <span class="ltr">${o.offset}</span></sw-chip>`)}
    </span>`;
  }

  private async onSeek(e: CustomEvent<{ minute: number; alt?: boolean }>) {
    const minute = e.detail.minute;
    const fold = keptFold(this.date, minute, this.tz, this.fold); // PLAYBACK-DST-2580: the chosen occurrence stays inside the repeated hour
    const at = instantInZone(this.date, minute, this.tz, fold);
    if (at.getTime() > Date.now()) {
      this.notice = tr('לא ניתן לנגן זמן עתידי.');
      this.scrubbing = false;
      return;
    }
    this.cursor = minute;
    this.fold = fold;
    if (e.detail.alt) this.bookmarkAt(minute);
    this.seeker.request(at); // PLAYBACK-SCRUB-2341: coalesced - the cursor moves now, the last position within 250 ms is played
  }

  private onScrub(e: CustomEvent<{ minute: number }>) {
    this.scrubbing = true;
    this.cursor = e.detail.minute;
    this.fold = keptFold(this.date, e.detail.minute, this.tz, this.fold);
    this.position = instantInZone(this.date, e.detail.minute, this.tz, this.fold);
  }

  private async nudge(seconds: number) {
    const cur = this.currentInstant();
    if (!cur) return;
    this.seeker.request(new Date(cur.getTime() + seconds * 1000)); // PLAYBACK-SCRUB-2341: repeated nudges coalesce like timeline seeks
  }

  /** T066: a rate the source can honour — slow motion consumes the real-time buffer slower, so the rendered time
   * (and the position derived from it) stays the source time. Faster than 1× is never offered on this path. */
  private setSpeed(s: number) {
    if (this.groupMode || s > 1) return;
    this.speed = s;
    const p = this.masterPlayer();
    if (p) p.rate = s;
  }

  /** T066: one frame back or forward inside the buffered media (paused); a real seek is needed beyond the buffer. */
  private stepFrame(frames: number) {
    const p = this.masterPlayer();
    const cam = this.cams?.find((c) => c.id === this.cameraId);
    const fps = cam?.stream?.fps && cam.stream.fps > 0 ? cam.stream.fps : 25;
    if (!p) return;
    if (!p.stepFrame(frames, fps)) {
      this.notice = tr('הפריים המבוקש מחוץ למאגר שכבר הגיע מהמקליט — השתמש בקפיצה של 10 שניות או בציר הזמן.');
      return;
    }
    this.notice = '';
    const now = this.currentInstant();
    if (now) {
      this.position = now;
      this.followDay(now);
      this.placeCursor(now);
    }
  }

  private togglePause() {
    const players = this.players();
    if (!players.length) return;
    if (this.paused) {
      const master = this.masterPlayer();
      if (!this.groupMode && master?.stale && this.position) {
        // the look-ahead buffer filled up while paused and later media was dropped: resume from where we stand
        void this.startAt(this.position);
        return;
      }
      players.forEach((p) => p.resume());
      if (this.clock && this.clockPausedAt) this.clock = { ...this.clock, startedAt: this.clock.startedAt + (performance.now() - this.clockPausedAt) };
      this.clockPausedAt = 0;
    } else {
      players.forEach((p) => p.pause());
      this.clockPausedAt = performance.now();
    }
    this.paused = !this.paused;
  }

  private onTilePlayer(cameraId: string, e: CustomEvent<PlayerDetail>) {
    this.tileStatus = { ...this.tileStatus, [cameraId]: e.detail.status };
    if (e.detail.status === 'playing' && this.seekSentAt[cameraId] && !this.firstPlayAt[cameraId]) {
      this.firstPlayAt[cameraId] = performance.now();
      this.startLatency[cameraId] = this.firstPlayAt[cameraId] - this.seekSentAt[cameraId];
    }
    if (e.detail.status === 'error' || e.detail.status === 'ended') this.onTileLost(cameraId, e.detail);
    if (cameraId !== this.cameraId) return;
    if (this.masterSession && e.detail.status === 'playing') {
      if (this.session) this.session = { ...this.session, state: 'playing' };
      // a fresh media element starts at 1×: keep the chosen slow-motion rate across reconnects and seeks (T066)
      if (!this.groupMode && this.speed !== 1) {
        const p = this.masterPlayer();
        if (p && p.rate !== this.speed) p.rate = this.speed;
      }
    }
    if (e.detail.status === 'ended') {
      // The NVR reached the end of the requested range: continue from there if the day has more.
      const cur = this.currentInstant();
      const s = this.masterSession;
      if (cur && s && new Date(s.playback_end_at).getTime() - cur.getTime() < 5000) {
        void this.startAt(new Date(new Date(s.playback_end_at).getTime() + 1000));
      }
    }
  }

  private fmt(d: Date): string {
    return timeText(d, { timeZone: this.tz, seconds: true });
  }

  // ---------- export ----------

  private openExport() {
    const c = Math.floor(this.cursor * 60) / 60;
    this.exportFrom = hms(Math.max(0, c - 1));
    this.exportTo = hms(Math.min(this.limitMinute, c + 1));
    this.estimate = null;
    this.exportJob = null;
    this.exportError = '';
    this.exportOpen = true;
  }

  private exportRange(): [string, string] | null {
    const a = instantInZone(this.date, parseHms(this.exportFrom), this.tz);
    const b = instantInZone(this.date, parseHms(this.exportTo), this.tz);
    if (b.getTime() <= a.getTime()) {
      this.exportError = tr('זמן הסיום חייב להיות אחרי ההתחלה.');
      return null;
    }
    return [isoZ(a), isoZ(b)];
  }

  private async runEstimate() {
    const r = this.exportRange();
    if (!r) return;
    this.exportBusy = true;
    this.exportError = '';
    try {
      this.estimate = await estimateExport(this.cameraId, r[0], r[1]);
    } catch (err) {
      this.exportError = describeError(err);
    } finally {
      this.exportBusy = false;
    }
  }

  private async runExport() {
    const r = this.exportRange();
    if (!r) return;
    this.exportBusy = true;
    this.exportError = '';
    try {
      // owner round 4 (5.10): "צור ייצוא" used to stay disabled until "חשב נפח" had been clicked first, with
      // nothing on screen explaining why - it looked broken. One button now does both: estimate if needed, then
      // create, so the export the user asked for is the only click that has to land.
      const est = this.estimate ?? (await estimateExport(this.cameraId, r[0], r[1]));
      this.estimate = est;
      if (!est.files) {
        this.exportError = tr('אין קבצים מוקלטים בטווח שנבחר.');
        return;
      }
      this.exportJob = await createExport(this.cameraId, r[0], r[1]);
    } catch (err) {
      this.exportError = describeError(err);
    } finally {
      this.exportBusy = false;
    }
  }

  private renderExportDialog() {
    const est = this.estimate;
    const job = this.exportJob;
    return html`<sw-dialog ?open=${this.exportOpen} heading=${tr('ייצוא קטע')} subheading=${`${this.cameraName(this.cameraId)} · ${this.date} · ${this.tz}`} @close=${() => (this.exportOpen = false)}>
      <div class="dlg">
        ${job
          ? html`<div class="est"><strong>${tr('עבודת הייצוא נוצרה')}</strong><span>${tr('{n} קבצים', { n: job.files.length })} · ${tr('משוער {size}', { size: formatBytes(job.estimate_bytes) })} · ${tr('מצב: {state}', { state: job.state })}</span><span>${tr('המקליט עדיין מכין את הקובץ; "מעקב והורדה" למטה עובר למסך שבו כפתור ההורדה יופיע ברגע שהוא מוכן.')}</span></div>`
          : html`
              <div class="row">
                <sw-field label=${tr('מ־')}><input type="time" lang=${dateInputLang()} step="1" data-ltr .value=${this.exportFrom} @change=${(e: Event) => { this.exportFrom = (e.target as HTMLInputElement).value; this.estimate = null; }} /></sw-field>
                <sw-field label=${tr('עד')}><input type="time" lang=${dateInputLang()} step="1" data-ltr .value=${this.exportTo} @change=${(e: Event) => { this.exportTo = (e.target as HTMLInputElement).value; this.estimate = null; }} /></sw-field>
              </div>
              ${est
                ? html`<div class="est">
                    <span>${tr('{n} קבצי מקליט בטווח', { n: est.files })} · ${tr('נפח משוער {size} (מקסימום {max})', { size: formatBytes(est.estimate_bytes), max: formatBytes(est.max_bytes) })} · ${exportCoverageText(est).label}</span>
                    ${exportCoverageText(est).reason ? html`<span class="warn" data-export-coverage-reason=${est.coverage_reason ?? ''}>${exportCoverageText(est).reason}</span>` : nothing}
                    ${est.first_file_at ? html`<span class="ltr">${this.fmt(new Date(est.first_file_at))} → ${this.fmt(new Date(est.last_file_end_at ?? est.first_file_at))}</span>` : nothing}
                    <span>${est.note}</span>
                    ${est.ffmpeg ? nothing : html`<span class="warn">${tr('ffmpeg לא זמין בשרת: הקובץ יימסר במיכל המקורי (Hikvision PS) ללא חיתוך.')}</span>`}
                  </div>`
                : html`<div class="session">${tr('הייצוא מוריד את הקבצים המקוריים מהמקליט (לפי קובץ, כך המכשיר תומך) ואז חותך לטווח ב־keyframe. חשב נפח לפני היצירה.')}</div>`}
            `}
        ${this.exportError ? html`<div class="err">${this.exportError}</div>` : nothing}
      </div>
      <div slot="footer" style="display:flex;gap:8px;justify-content:flex-end">
        ${job
          ? html`${canOpen(EXPORTS) ? html`<sw-button variant="primary" icon="download" @click=${() => navigate('/investigate/exports')}>${tr('מעקב והורדה')}</sw-button>` : nothing}<sw-button @click=${() => (this.exportOpen = false)}>${tr('סגור')}</sw-button>`
          : html`<sw-button ?disabled=${this.exportBusy} @click=${() => this.runEstimate()}>${tr('חשב נפח')}</sw-button>
              <sw-button variant="primary" icon="download" ?disabled=${this.exportBusy} @click=${() => this.runExport()}>${tr('צור ייצוא')}</sw-button>
              <sw-button variant="ghost" @click=${() => (this.exportOpen = false)}>${tr('ביטול')}</sw-button>`}
      </div>
    </sw-dialog>`;
  }

  // ---------- API mode: render ----------

  private renderStage(cam: Camera) {
    const live = this.live;
    const inGap = !live && !this.inRecording(this.cursor);
    if (this.groupMode) {
      const members = this.members;
      return html`<div class="grid ${members.length === 1 ? 'one' : members.length > 2 ? 'rows2' : ''}" data-pb-grid=${members.length}>
        ${members.map((cid) => {
          const sess = this.group?.sessions.find((s) => s.camera_id === cid);
          const missing = this.group?.missing[cid];
          const drift = this.drifts[cid];
          const st = this.tileStatus[cid];
          return html`<div class="tile ${cid === this.cameraId ? 'master' : ''}">
            ${sess && !FINISHED.includes(sess.state)
              ? html`<sw-live-player data-camera=${cid} .wsUrl=${playbackWsUrl(sess)} mode="mse" .retry=${false} recorded compact @player-status=${(e: CustomEvent<{ status: string }>) => this.onTilePlayer(cid, e)}></sw-live-player>`
              : this.stallPhase === 'gave_up'
                ? nothing
                : html`<div class="center"><div><sw-icon name="offline" size=${20}></sw-icon><span>${missing === 'gap' || missing === 'no_recording' ? tr('אין הקלטה בזמן הזה') : missing === 'playback_quota' ? tr('מכסת הניגון מלאה') : this.busy ? tr('מכין…') : this.group ? tr('לא זמין') : tr('לחץ על ציר הזמן')}</span></div></div>`}
            <span class="name" data-tile=${cid} data-tile-state=${this.syncStats?.members[cid]?.state ?? ''}>${this.cameraName(cid)}${cid === this.cameraId ? html` · ${tr('מוביל')}` : nothing}${sess && st === 'playing' && Number.isFinite(drift) ? html`<span class="drift ${Math.abs(drift) > 2 ? 'bad' : ''}" title=${tr('סטייה מהשעון־אב, נמדדת מהפריים המוצג')}>${drift >= 0 ? '+' : ''}${drift.toFixed(1)}s</span>` : nothing}${this.syncStats?.members[cid]?.state === 'late' ? html`<span class="drift bad">${tr('מאחרת')}</span>` : nothing}${(this.syncStats?.members[cid]?.resyncs ?? 0) > 0 ? html`<span class="drift">${tr('סונכרן מחדש ×{n}', { n: this.syncStats!.members[cid].resyncs })}</span>` : nothing}</span>
          </div>`;
        })}
      </div>`;
    }
    const session = this.session;
    return html`<div class="video ${inGap ? 'gap' : ''}">
      ${live && session
        ? html`<sw-live-player data-camera=${cam.id} .wsUrl=${playbackWsUrl(session)} mode="mse" .retry=${false} recorded @player-status=${(e: CustomEvent<{ status: string }>) => this.onTilePlayer(cam.id, e)}></sw-live-player>`
        : this.stallPhase === 'gave_up'
          ? nothing // "הניגון נעצר" + retry is the only thing on the picture
          : inGap
          ? html`<div class="center"><div><sw-icon name="offline" size=${32}></sw-icon><span>${this.notice || tr('אין הקלטה בזמן הזה: פער בכיסוי, לא מדלגים ל־Live')}</span></div></div>`
          : html`<div class="center"><div><sw-icon name="play" size=${32}></sw-icon><span>${this.busy ? tr('מכין ניגון…') : tr('לחץ על ציר הזמן (או על נגן) כדי להתחיל מהזמן שנבחר')}</span>${this.busy ? nothing : html`<sw-button variant="primary" size="sm" icon="play" @click=${() => this.startAt(instantInZone(this.date, this.cursor, this.tz, this.fold))}>${tr('נגן מ־{time}', { time: hms(this.cursor) })}</sw-button>`}</div></div>`}
      <div class="tag"><sw-badge kind=${live ? 'recorded' : 'unknown'} ?onImage=${!!live}></sw-badge><span class="nm">${cam.name}</span></div>
    </div>`;
  }

  /** 2.0.0: the stall state over the picture - "מתחבר מחדש" while waiting / resuming, "הניגון נעצר" + retry after the last attempt. */
  private renderStall() {
    if (this.stallPhase === 'ok') return nothing;
    if (this.stallPhase === 'gave_up') {
      return html`<div class="stall" data-stall="gave_up" role="status"><div class="box"><span>${tr('הניגון נעצר')}</span><sw-button variant="primary" size="sm" icon="refresh" data-stall-retry ?disabled=${this.busy} @click=${() => this.retryStalled()}>${tr('נסה שוב')}</sw-button></div></div>`;
    }
    return html`<div class="stall" data-stall=${this.stallPhase} role="status"><div class="box"><span class="spin" aria-hidden="true"></span><span>${tr('מתחבר מחדש')}</span></div></div>`;
  }

  private renderApi() {
    if (this.error && !this.cams) return html`<sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.init()}></sw-state-panel>`;
    if (!this.cams) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!this.cams.length) return html`<sw-state-panel icon="history" state="empty" heading=${tr('אין מצלמות')} hint=${tr('סנכרן מצלמות מהמקליט או בקש הרשאת ניגון.')}></sw-state-panel>`;
    const cam = this.cams.find((c) => c.id === this.cameraId) ?? this.cams[0];
    const master = this.masterSession;
    const live = this.live;
    const precision = master?.time_precision ?? 'unknown';
    const pos = this.position ?? instantInZone(this.date, this.cursor, this.tz, this.fold);
    const masterStatus = this.tileStatus[this.cameraId] ?? '';
    const mse = this.masterPlayer()?.transport === 'mse'; // 06:PERF-1: asked once per render, not once per speed button
    return html`
      <div class="filters">
        ${this.rec ? html`<sw-chip icon="history">${tr('{n} מקטעים', { n: this.rec.segments.length })} · ${tr('{n} קבצים', { n: this.rec.matches })}</sw-chip>` : nothing}
        ${this.dayEvents.length ? html`<sw-chip icon="bell" @click=${() => canOpen('#/investigate/events') && navigate('/investigate/events', { camera: this.cameraId, date: this.date })}>${tr('{n} אירועים', { n: this.dayEvents.length })}${this.dayEvents.every((e) => e.confidence === 'inferred') ? ` ${tr('(מהקלטות)')}` : ''}</sw-chip>` : nothing}
        ${this.dayEventsUnread ? html`<span class="warn" role="status" data-load-failed>${tr('האירועים לא נטענו')}</span><sw-button size="sm" data-events-again ?disabled=${this.dayEventsBusy} @click=${() => void this.retryDayEvents()}>${tr('לנסות שוב')}</sw-button>` : nothing}
        ${this.bookmarks.length
          ? html`<sw-chip icon="case" data-bookmarks-count title=${tr('סימניות מתיקי חקירה על ציר הזמן · Alt+לחיצה על הציר מוסיפה סימנייה')}>${tr('{n} סימניות', { n: this.bookmarks.length })}</sw-chip>`
          : this.bookmarksUnread ? nothing : html`<span class="session" data-bookmarks-hint>${tr('אין עדיין סימניות · "הוסף לתיק" מסמן את הרגע הנוכחי, או Alt+לחיצה על הציר מסמנת נקודה אחרת')}</span>`}
        ${this.bookmarksUnread === 'failed' ? html`<span class="warn" role="status" data-load-failed data-bookmarks-unread>${tr('הסימניות לא נטענו')}</span><sw-button size="sm" data-bookmarks-again ?disabled=${this.bookmarksBusy} @click=${() => void this.loadBookmarks()}>${tr('לנסות שוב')}</sw-button>` : nothing}
        ${this.activeBookmark ? html`<sw-chip selected icon="case" data-bookmark-active @click=${() => canOpen('#/investigate/cases') && navigate(`/investigate/cases/${this.activeBookmark!.case_id}`)}>${tr('תיק „{title}”', { title: this.activeBookmark.case_title })}${this.activeBookmark.note ? ` · ${this.activeBookmark.note}` : ''} · ${BOOKMARK_LABEL[this.activeBookmark.preservation]} · ${tr('פתח')}</sw-chip>` : nothing}
        ${this.rec?.coverage === 'partial' ? html`<span class="warn">${tr('כיסוי חלקי:')} ${this.rec.note}</span>` : nothing}
        ${this.loadingRec ? html`<span class="session">${tr('מחפש הקלטות…')}</span>` : nothing}
        ${this.notice ? html`<span class="warn">${this.notice}</span>` : nothing}
        ${this.clockNote ? html`<span class="warn" role="status" data-clock-change-note>${this.clockNote}</span>` : nothing}
        ${this.renderFold()}
        ${this.error ? html`<span class="err">${this.error}</span>` : nothing}
        <span class="grow"></span>
        ${mayUseCases() ? html`<sw-button size="sm" icon="case" data-add-to-case title=${tr('סימנייה בנקודה הנוכחית · Alt+לחיצה על הציר מסמנת נקודה אחרת')} ?disabled=${!this.cameraId} @click=${() => (this.casePick = { kind: 'clip', camera_id: this.cameraId, ...clipAround(standingInstant(this.position, this.date, this.cursor, this.tz)) })}>${tr('הוסף לתיק')}</sw-button>` : nothing}
        ${canOpen(EXPORTS) ? html`<sw-button size="sm" icon="download" data-export ?disabled=${!this.rec?.segments.length} @click=${() => this.openExport()}>${tr('ייצוא')}</sw-button>` : nothing}
        <a href="#/explore/floors/f0"><sw-button size="sm" icon="map">${tr('במפה')}</sw-button></a>
      </div>
      <div class="compare" data-compare data-picker=${this.tabsMode.ddPicker}>
        ${this.tabsMode.ddPicker === 'chips'
          ? this.renderCompareChips()
          : html`<sw-dropdown multiple camera-picker data-compare-pick label=${tr('השוואה')} icon="grid" placeholder=${tr('השוואה (עד 4)')} max="3" count-base="1" dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
              .items=${this.compareItems()} .values=${this.extra} @change=${(e: CustomEvent<DropdownChange>) => void this.applyExtra(e.detail.ids ?? [])}></sw-dropdown>`}
      </div>
      <div class="stage" data-stall-phase=${this.stallPhase} data-stall-attempts=${this.stall.attempts} data-stall-resumes=${this.stall.resumes}>
        ${this.renderStage(cam)}
        ${this.renderStall()}
        <span class="stamp">${stampDate(pos, this.date, this.cursor, this.tz)} ${this.fmt(pos)} · ${{ verified: tr('מאומת'), keyframe_limited: tr('דיוק לפי keyframe'), estimated: tr('משוער'), unknown: '—' }[precision]}${!this.groupMode && this.speed !== 1 ? html` · <span data-speed-active=${this.speed}>${tr('{n}× הילוך איטי', { n: this.speed })}</span>` : nothing}${this.paused && !this.groupMode ? html` · <span data-paused>${tr('מושהה · צעד־פריים')}</span>` : nothing}${this.groupMode ? html` · <span data-sync-quality=${this.syncStats?.quality ?? 'waiting'} data-sync-p95=${this.syncStats?.p95 ?? ''} data-sync-samples=${this.syncStats?.samples ?? 0}>${this.syncLabel()}</span>` : ''}</span>
        <div class="bar"><div class="inner">
          <sw-button variant="ghost" size="sm" iconOnly icon=${this.paused ? 'play' : 'pause'} label=${this.paused ? tr('המשך') : tr('השהה')} data-pause ?disabled=${!live || masterStatus !== 'playing'} @click=${() => this.togglePause()}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="back10" label=${tr('10 שניות אחורה')} ?disabled=${!live || this.busy} @click=${() => this.nudge(-10)}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="forward10" label=${tr('10 שניות קדימה')} ?disabled=${!live || this.busy} @click=${() => this.nudge(10)}></sw-button>
          <span class="sep"></span>
          ${[0.25, 0.5, 1, 2, 4].map((s) => {
            const supported = (master?.capabilities.supported_speeds ?? [1]).includes(s);
            const ok = s === 1 || (!this.groupMode && supported && (s > 1 || mse));
            const why = ok ? (s < 1 ? tr('הילוך איטי: המאגר מתמלא בזמן אמת ונצרך לאט יותר — זמן המקור נשאר מדויק') : '') : this.groupMode ? tr('בסנכרון רב־מצלמות נתמך רק 1×') : s > 1 ? tr('לא נתמך במסלול הזה: הזרם מגיע מהמקליט בזמן אמת; מהירות מוגברת דורשת מקור ששולח מהר מזמן אמת') : tr('הילוך איטי זמין רק בנתיב MSE');
            return html`<button class="q ${this.speed === s ? 'on' : ''}" data-speed=${s} ?disabled=${!ok} title=${why} @click=${() => this.setSpeed(s)}>${s}×</button>`;
          })}
          <span class="sep"></span>
          <button class="q" data-frame-step="-1" ?disabled=${!live || this.groupMode || !this.paused} title=${this.groupMode ? tr('צעד־פריים זמין במצלמה בודדת') : this.paused ? tr('פריים אחד אחורה (בתוך המאגר)') : tr('צעד־פריים זמין בהשהיה')} @click=${() => this.stepFrame(-1)}>${tr('‹ פריים')}</button>
          <button class="q" data-frame-step="1" ?disabled=${!live || this.groupMode || !this.paused} title=${this.groupMode ? tr('צעד־פריים זמין במצלמה בודדת') : this.paused ? tr('פריים אחד קדימה (בתוך המאגר)') : tr('צעד־פריים זמין בהשהיה')} @click=${() => this.stepFrame(1)}>${tr('פריים ‹')}</button>
          <span class="sep"></span>
          <sw-button variant="ghost" size="sm" iconOnly icon="expand" label=${tr('מסך מלא')} ?disabled=${!live} @click=${() => this.masterPlayer()?.fullscreen()}></sw-button>
        </div></div>
      </div>
      <div class="tlwrap">
        <sw-timeline .segments=${this.segmentsMin} .events=${this.markers} .bookmarks=${this.bookmarkMarkers} .cursor=${this.cursor} .limit=${this.limitMinute} precision=${precision} @seek=${this.onSeek} @bookmark-click=${(e: CustomEvent<{ id: string }>) => (this.activeBookmark = this.bookmarks.find((b) => b.id === e.detail.id) ?? null)} @scrub=${this.onScrub} @hover=${this.onTlHover} @hover-end=${this.onTlHoverEnd}></sw-timeline>
        ${this.preview
          ? html`<div class="tlpreview" data-tl-preview style="left:${Math.max(104, Math.min(this.preview.width - 104, this.preview.x))}px">
              ${this.preview.frame.none
                ? html`<div class="none">${tr('אין הקלטה בזמן זה')}</div>`
                : this.preview.frame.url
                  ? html`<img src=${this.preview.frame.url} alt="" class=${this.preview.frame.loading ? 'stale' : ''} />`
                  : html`<div class="none">${this.preview.frame.loading ? tr('טוען תמונה…') : tr('אין פריים בזמן זה')}</div>`}
              <span>${secondLabel(this.preview.minute)}</span>
            </div>`
          : nothing}
      </div>
      <sw-case-picker .item=${this.casePick} subheading=${`${this.cams?.find((c) => c.id === this.cameraId)?.name ?? ''} · ${this.date} ${secondLabel(this.cursor)}`} @added=${() => void this.loadBookmarks()} @close=${() => (this.casePick = null)}></sw-case-picker>
      ${showPlaybackItem('diagnostics') ? html`<div class="session" data-playback-diagnostics>
        <span>Session: ${master ? `${master.id} · ${tr('דור {n}', { n: this.groupMode ? this.group?.generation ?? master.generation : master.generation })} · ${master.state}` : tr('אין')}</span>
        <span>${tr('נגן:')} ${masterStatus || '—'}${this.paused ? ` ${tr('(מושהה)')}` : ''}</span>
        <span data-stall-diag>${tr('חיבור מחדש:')} ${this.stall.attempts}/${this.stall.options.maxAttempts} · ${tr('הצליחו {n}', { n: this.stall.resumes })}</span>
        <span>${tr('אזור זמן:')} <span class="ltr">${this.tz}</span></span>
        <span>${tr('כיסוי:')} ${this.rec ? (this.rec.coverage === 'complete' ? tr('מלא') : this.rec.coverage === 'partial' ? tr('חלקי') : tr('לא ידוע')) : '—'}</span>
        ${master ? html`<span>${tr('סוף הטווח:')} ${this.fmt(new Date(master.playback_end_at))}</span>` : nothing}
        ${this.groupMode
          ? /* RELEASE-2439-TRAIN (layout-playback-grid-2443): the method's long explanation wrapped to three lines under a 2x2 grid and
               scrolled the page; the row shows its name, the explanation is the hover / long-press text */
            html`<span data-sync-method title=${tr('סנכרון: שעון־אב אחד לכל האריחים (חסם פתיחה, ואז חציון זמני הפריימים המוצגים; מתחת לשלושה אריחים — המוביל); הסטייה של כל אריח נמדדת מול השעון, p95 על החלון האחרון; אריח מאחר מסונכרן לבד ואינו מזיז את האחרים (best effort, ללא עוגן זמן מאומת); מהירויות שונות מ־1× כבויות; מקור בלי הקלטה בזמן הזה מוצג כ"אין הקלטה", לא כמסונכרן')}>${tr('סנכרון: שעון־אב אחד')}</span>`
          : nothing}
      </div>` : nothing}
      ${this.renderExportDialog()}
    `;
  }

  // ---------- demo mode ----------

  private seekDemo(e: CustomEvent<{ minute: number }>) {
    this.cursor = e.detail.minute;
    this.generation += 1;
  }

  private renderDemo() {
    const cam = demoWall.find((c) => c.id === this.demoCamera) ?? demoWall[0];
    const inGap = !demoSegments.some((s) => this.cursor >= s.startMin && this.cursor <= s.endMin);
    const events = demoEvents.filter((e) => e.minuteOfDay < 1440).filter((e) => this.filter === 'all' || e.type === this.filter).map((e) => ({ minute: e.minuteOfDay, kind: e.type, label: e.title }));
    return html`
      <div class="video ${inGap ? 'gap' : ''}">
        ${inGap
          ? html`<div class="center"><div><sw-icon name="offline" size=${32}></sw-icon><span>${tr('אין הקלטה בזמן הזה: פער בכיסוי, לא מדלגים ל־Live')}</span></div></div>`
          : html`<sw-scene kind=${demoScene[cam.id] ?? 'lobby'}></sw-scene><div class="shade"></div><span class="demo">${tr('דמו · אין שרת מחובר')}</span>`}
        <div class="tag"><sw-badge kind=${inGap ? 'unknown' : 'recorded'} ?onImage=${!inGap}></sw-badge><span class="nm">${cam.name}</span></div>
        <span class="stamp">2026-09-14 ${minuteLabel(this.cursor)}:00 · actual: ${inGap ? '—' : minuteLabel(this.cursor)}</span>
        <div class="bar"><div class="inner">
          <sw-button variant="ghost" size="sm" iconOnly icon=${this.playing ? 'pause' : 'play'} label=${this.playing ? tr('השהה') : tr('נגן')} @click=${() => (this.playing = !this.playing)}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="back10" label=${tr('10 שניות אחורה')}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="forward10" label=${tr('10 שניות קדימה')}></sw-button>
          <span class="sep"></span>
          ${[1, 2, 4].map((s) => html`<button class="q ${this.speed === s ? 'on' : ''}" @click=${() => (this.speed = s)}>${s}×</button>`)}
          <span class="sep"></span>
          <sw-button variant="ghost" size="sm" iconOnly icon="aperture" label=${tr('צילום מהקלטה')}></sw-button>
          <button class="q on">1080p</button>
          <sw-button variant="ghost" size="sm" iconOnly icon="expand" label=${tr('מסך מלא')}></sw-button>
        </div></div>
      </div>
      <sw-timeline .segments=${demoSegments} .events=${events} .cursor=${this.cursor} precision="estimated" @seek=${this.seekDemo}></sw-timeline>
      <div class="filters">
        <sw-chip ?selected=${this.filter === 'all'} @click=${() => (this.filter = 'all')}>${tr('הכל')}</sw-chip>
        <sw-chip dot="var(--sw-tl-motion)" ?selected=${this.filter === 'motion'} @click=${() => (this.filter = 'motion')}>${tr('תנועה')}</sw-chip>
        <sw-chip dot="var(--sw-tl-person)" ?selected=${this.filter === 'person'} @click=${() => (this.filter = 'person')}>${tr('אדם')}</sw-chip>
        <sw-chip dot="var(--sw-tl-vehicle)" ?selected=${this.filter === 'vehicle'} @click=${() => (this.filter = 'vehicle')}>${tr('רכב')}</sw-chip>
        <sw-chip dot="var(--sw-tl-door)" ?selected=${this.filter === 'door'} @click=${() => (this.filter = 'door')}>${tr('דלת')}</sw-chip>
        <span class="grow"></span>
        <sw-button size="sm" icon="case">${tr('הוסף לתיק')}</sw-button>
        <a href="#/investigate/floors/f0/history"><sw-button size="sm" icon="map">${tr('במפה בזמן הזה')}</sw-button></a>
      </div>
      ${showPlaybackItem('diagnostics') ? html`<div class="session" data-playback-diagnostics>
        <span>Session: ${this.playing ? 'playing' : 'paused'} · ${this.speed}×</span>
        <span>${tr('דור {n}', { n: this.generation })}</span>
        <span>${tr('דיוק זמן: משוער')}</span>
        <span>${tr('כיסוי:')} ${inGap ? tr('פער') : tr('מלא')} · ${tr('6 מקטעים ביום')}</span>
        <span>WebRTC → MSE</span>
        ${inGap ? nothing : html`<span>${tr('מצלמה:')} ${cam.name}</span>`}
      </div>` : nothing}
    `;
  }

  render() {
    const api = isApi();
    const cam = api ? this.cams?.find((c) => c.id === this.cameraId) : demoWall.find((c) => c.id === this.demoCamera) ?? demoWall[0];
    const heading = cam?.name ?? tr('הקלטות');
    // AUDIT30-G-VIDEO (finding 15): the clock is the site's own time; the zone id is not operator copy
    const sub = api ? `${this.date} ${hms(this.cursor)}` : `14.09.2026 ${minuteLabel(this.cursor)} · ${vt('videoCopy.playbackDemoSub')}`;
    const crumbs = api ? tr('הקלטות') : `${tr('הקלטות')} | ${(cam as { floor?: string })?.floor ?? ''}`;
    const today = api ? dateInZone(new Date(), this.tz) : '2026-09-14';
    return html`
      <sw-page heading=${heading} subheading=${sub} crumbs=${crumbs} wide>
        ${this.fromMap ? html`<sw-button slot="actions" size="sm" variant="ghost" icon="map" data-back-to-map @click=${() => history.back()}>${tr('חזרה למפה')}</sw-button>` : nothing}
        <div slot="actions" class="pick">
          ${api
            ? html`<sw-field><select aria-label=${tr('מצלמה')} @change=${(e: Event) => this.selectCamera((e.target as HTMLSelectElement).value)}>${(this.cams ?? []).map((c) => html`<option value=${c.id} ?selected=${c.id === this.cameraId}>${cameraLabel(c)}</option>`)}</select></sw-field>`
            : html`<sw-field><select aria-label=${tr('מצלמה')} @change=${(e: Event) => (this.demoCamera = (e.target as HTMLSelectElement).value)}>${demoWall.map((c) => html`<option value=${c.id} ?selected=${c.id === this.demoCamera}>${c.name}</option>`)}</select></sw-field>`}
          <sw-field><input type="date" lang=${dateInputLang()} .value=${api ? this.date : '2026-09-14'} max=${today} data-ltr aria-label=${tr('תאריך')} @change=${(e: Event) => api && this.setDate((e.target as HTMLInputElement).value)} /></sw-field>
          <sw-recorded-month data-recorded-month .value=${api ? this.date : '2026-09-14'} .today=${today} .loader=${api ? this.monthLoader : DEMO_MONTH} ?disabled=${api && !this.cameraId} @pick=${(e: CustomEvent<{ date: string }>) => api && void this.setDate(e.detail.date)}></sw-recorded-month>
          <sw-field style="inline-size:132px"><input type="time" lang=${dateInputLang()} step="1" .value=${api ? hms(this.cursor) : minuteLabel(this.cursor)} data-ltr aria-label=${tr('שעה')} @change=${(e: Event) => { const v = (e.target as HTMLInputElement).value; if (api) void this.onSeek(new CustomEvent('seek', { detail: { minute: parseHms(v) } })); else { const [h, m] = v.split(':').map(Number); this.cursor = h * 60 + m; this.generation += 1; } }} /></sw-field>
        </div>
        ${api ? nothing : html`<sw-button slot="actions" variant="ghost" iconOnly icon="download" label=${tr('ייצוא קטע')}></sw-button><sw-button slot="actions" variant="ghost" iconOnly icon="link" label=${tr('שיתוף')}></sw-button><sw-button slot="actions" variant="ghost" iconOnly icon="more" label=${tr('עוד')}></sw-button>`}
        ${api ? this.renderApi() : this.renderDemo()}
      </sw-page>
    `;
  }
}
