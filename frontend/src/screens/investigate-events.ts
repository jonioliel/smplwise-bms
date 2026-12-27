import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { ingestReason } from '../i18n/ingest-reason';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-table';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-chip';
import '../components/sw-chip-choice';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import '../components/sw-drawer';
import '../components/sw-live-player';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-scene';
import '../components/sw-state-panel';
import type { TableColumn } from '../components/sw-table';
import { demoEvents, eventTypeLabel, type DemoEvent } from '../fixtures/catalog';
import { isApi } from '../api/session';
import { listCameras } from '../api/maps';
import { productSettings } from '../api/prefs';
import { navigate } from '../router';
import { describeError } from '../api/client';
import { EVENT_LABEL, EVENT_TONE, SOURCE_LABEL, WINDOW_GROUP_LABEL, ackEvent, ackMany, getEventFacets, groupWindowEvents, listEvents, listWindows, pollThumbnail, subscribeEvents, thumbnailUrl, ungroupWindow, type WindowGroup, type EventFacets, type EventKind, type EventWindow, type IngestState, type UnsupportedFilter, type VmsEvent } from '../api/events';
import { dateInZone, closePlayback, createPlayback, frameUrl, playbackWsUrl, type PlaybackSession } from '../api/recordings';
import type { Camera } from '../api/types';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { techDetailsStyles } from '../styles/tech-details';
import { INVESTIGATE_R5 } from './investigate-r5-css';
import { dateInputLang, timeText, dayMonthText, isoZ } from '../api/day-format';
import { describeDeviceText, precisionLabel, rawCodeLabel, spanText } from '../i18n/event-codes';
import { t as vt } from '../i18n/he';
import { Latest } from '../api/latest';
import { EVENTS_LIMIT, eventsRange, pushedAction, sevKind, ThumbPoller } from './investigate-events-logic';
import { tr } from '../i18n/msg/investigate';
import { ltrStyles } from '../styles/fragments';
import { PLAYBACK, canOpen, mayPlay } from '../shell/can-open';

/** EVENTS-POLISH-2331: a phone (the drawer is a full-screen modal sheet there) and a wide desktop (the drawer docks beside the list). */
const NARROW = '(max-width: 767px)';
const DOCK = '(min-width: 1280px)';
/** The cells render inside sw-table's shadow root, so the screen's stylesheet does not reach them: the few cell styles are inline. */
const C_TITLE = 'font-weight:var(--sw-fw-semibold);font-size:var(--sw-fs-md);color:var(--sw-heading);display:inline-flex;align-items:center;gap:7px';
const C_SUB = 'color:var(--sw-text-3);font-size:var(--sw-fs-xs);line-height:1.4';
const C_TIME = 'font-weight:var(--sw-fw-semibold);font-size:var(--sw-fs-md);font-variant-numeric:tabular-nums;color:var(--sw-heading)';
const C_DOT = 'inline-size:8px;block-size:8px;border-radius:50%;flex:none;background:';
/** CR-EVENTS-TABLE-2443 (06:EVT-3): the review-window column's spotlight label, inline for the same reason (was class="spot"). */
const C_SPOT = 'display:inline-flex;align-items:center;gap:4px;color:var(--sw-accent-text);font-size:var(--sw-fs-xs);font-weight:var(--sw-fw-semibold)';
/** CR-EVENTS-TABLE-2443 (06:EVT-3): the review-window picture, the size of its placeholder (88x56; the ready picture was 64x40). */
const C_WTHUMB = 'inline-size:88px;block-size:56px;border-radius:8px;display:block;background:var(--sw-surface-3)';
/** Where an event came from, in the operator's words (the raw source key stays in the technical details). */
const SOURCE_WORDS: Record<VmsEvent['source'], string> = { alertstream: tr('התראה מהמקליט'), recording: tr('נגזר מקובץ הקלטה'), ha: tr('חיישן התקן'), system: tr('מערכת') };
/** SYS-AUDIT-QUICKFIX-2437 (audit round 30, finding 15): the demo rows' source keys in plain Hebrew - never the home system's brand
 * (owner rule: no Home Assistant naming on an operator screen) nor the bare device acronym. */
const DEMO_SOURCE_WORDS: Record<string, string> = { HA: tr('מערכת הבית'), NVR: tr('מקליט') };

const TONE: Record<DemoEvent['type'], string> = { person: 'var(--sw-tl-person)', vehicle: 'var(--sw-tl-vehicle)', motion: 'var(--sw-tl-motion)', line: 'var(--sw-tl-line)', offline: 'var(--sw-tl-offline)', door: 'var(--sw-tl-door)' };
const SCENE: Record<string, string> = { 'כניסה ראשית': 'entrance', 'חצר אחורית': 'backyard', מחסן: 'warehouse', לובי: 'lobby', 'חניה מקורה': 'parking', 'מסדרון מזרחי': 'corridor' }; // i18n-keep: camera names matched against the demo events
const SEV_LABEL = { info: tr('מידע'), alert: tr('התראה'), critical: tr('קריטי') } as const;
type Severity = keyof typeof SEV_LABEL;
/** CR-EVENTS-TABLE-2443 (06:INFILE-1): the severity badge of the list, both drawers and the demo table, one mapping (sevKind).
 * Only an alert / critical is a filled field; information stays quiet (EVENTS-POLISH-2331). `alwaysFilled` keeps the demo table's
 * look, where every severity is a filled field (its baseline is unchanged). */
function sevBadge(sev: string, alwaysFilled = false) {
  return html`<sw-badge ?filled=${alwaysFilled || sev !== 'info'} kind=${sevKind(sev)} label=${SEV_LABEL[sev as Severity] ?? sev}></sw-badge>`;
}

/**
 * SC14 — event centre (board 1 screen 8): filters, thumbnail | event | camera | time | severity, drawer with
 * source, confidence and coverage. With a backend: the stored events (measured alerts + recording-derived,
 * both labelled), live updates over the push socket, acknowledge, jump to the recording. Without: the demo.
 */
@customElement('investigate-events')
export class InvestigateEvents extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** Route params (#/investigate/events?camera=&date=) */
  @property() cameraId = '';
  @property() date = '';
  /** 'windows' when opened from the Review tab (F4): the day's events grouped per camera. */
  @property() initialMode = '';

  @state() private selected: string | null = null;
  @state() private filter: 'all' | 'unacked' | 'acked' = 'all';
  // api
  @state() private cams: Camera[] | null = null;
  @state() private tz = 'Asia/Jerusalem';
  @state() private type = '';
  @state() private events: VmsEvent[] | null = null;
  @state() private ingest: IngestState | null = null;
  @state() private live = false;
  @state() private error = '';
  @state() private busy = false;
  @state() private thumbVersion = new Map<string, number>();
  @state() private player: { eventId: string; session: PlaybackSession | null; error: string } | null = null;
  @state() private mode: 'raw' | 'windows' = 'raw';
  @state() private windows: EventWindow[] | null = null;
  @state() private windowGap = 180;
  @state() private windowBy: WindowGroup = 'camera';
  @state() private selectedWindow: string | null = null;
  @state() private windowsBusy = false;
  /** M047: only the lit windows; how many are lit in the day (before the filter). */
  @state() private spotlightOnly = false;
  @state() private spotlightCount = 0;
  /** M047: the drawer's raw events are behind the summary until asked for; the ticked ones can be split off. */
  @state() private showRaw = false;
  @state() private ticked = new Set<string>();
  /** Spatial metadata search (T062): place + source filters, facets and unsupported-filter reasons. */
  @state() private facets: EventFacets | null = null;
  @state() private placeFloor = '';
  @state() private placeZone = '';
  @state() private source = '';
  /** CR-024: the recorder filter ('' = every source); offered only when the cameras span two or more recorders. */
  @state() private recorderId = '';
  @state() private recorders: { id: string; name: string }[] = [];
  @state() private unsupported: UnsupportedFilter[] = [];
  /** T062 (open corner): free text over the camera name and the event's own details, and a range wider than one
   * day. `date` stays the anchor (its own end); `rangeDays` picks how many days end there. */
  @state() private q = '';
  @state() private rangeDays = 1;
  /** EVENTS-POLISH-2331: layout (phone sheet / docked drawer), the relative times' clock, the technical details' open state. */
  @state() private narrow = typeof window !== 'undefined' && window.matchMedia(NARROW).matches;
  @state() private dock = typeof window !== 'undefined' && window.matchMedia(DOCK).matches;
  @state() private now = Date.now();
  @state() private techOpen = false;
  private mqNarrow?: MediaQueryList;
  private mqDock?: MediaQueryList;
  private clock = 0;
  private qTimer = 0;
  private unsubscribe: (() => void) | undefined;
  /** CR-INV-EVENTS-2440 (06:RACE-3): every filter control reads the list; only the newest read's answer is drawn. */
  private reads = new Latest();
  /** 06:EVT-2: the filters the list was last read for - a route that changes `cameraId` / `date` on a mounted screen reads again. */
  private loadedFor: { cameraId: string; date: string } | null = null;
  /** 06:EVT-1: one read for a burst of pushes that only the server can match against the place / text filters. */
  private pushReloadTimer = 0;
  /** The events that were told while the list is on its way (null: no reading). */
  private toldMeanwhile: VmsEvent[] | null = null;
  /** 06:EVT-2: the pending thumbnails' polls; the count belongs to the event, not to the render (investigate-events-logic.ts). */
  private thumbs = new ThumbPoller({
    poll: (id) => pollThumbnail(id),
    alive: (id) => this.isConnected && !!this.events?.some((e) => e.id === id),
    done: (id, st) => this.setThumb(id, st),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (h) => window.clearTimeout(h as number),
  });
  private thumbWanted = new Set<string>();

  static styles = [techDetailsStyles, css`
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .filters sw-field {
      inline-size: 150px;
    }
    .filters sw-field:has(input[type='search']) {
      inline-size: 210px;
    }
    .filters .grow {
      flex: 1;
    }
    .rangepick {
      display: inline-flex;
      gap: 2px;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-sm);
      padding: 2px;
    }
    .rangepick button {
      font: inherit;
      font-size: var(--sw-fs-xs);
      border: 0;
      background: transparent;
      color: var(--sw-text-2);
      border-radius: var(--sw-r-xs);
      padding: 4px 8px;
      cursor: pointer;
    }
    .rangepick button.on {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text));
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
    }
    /* EVENTS-POLISH-2331 (owner: the panel's actions sat at the bottom of the PAGE): from a tablet up the screen takes exactly the height the
       shell leaves it and never scrolls; the list scrolls inside its own box (sticky header) and the drawer - absolute in that box - is as
       tall as the box, so its footer actions are always in view. A phone keeps the page scroll (the rows are cards there) and gets a
       full-screen modal sheet. Embedded in a page that does not bound the height (the reviews tab), the box just grows as before. */
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      min-inline-size: 0;
    }
    sw-page {
      flex: 1;
      min-block-size: 0;
    }
    .stage {
      position: relative;
      min-block-size: 280px;
      display: flex;
      flex-direction: column;
    }
    .stage > sw-table {
      --sw-table-cell-pad: 9px 14px;
      flex: 0 1 auto;
      min-block-size: 0;
    }
    @media (min-width: 768px) {
      sw-page {
        block-size: 100%;
        padding-block-end: 16px;
      }
      .stage {
        flex: 1;
        min-block-size: 240px;
      }
    }
    /* a wide desktop: the drawer docks beside the list (the list narrows), so the selected row and its neighbours stay readable */
    .stage {
      --sw-drawer-w: clamp(360px, 28vw, 440px);
    }
    .stage.docked {
      padding-inline-start: calc(var(--sw-drawer-w) + 12px);
    }
    .stage.docked > sw-drawer {
      --sw-shadow-3: var(--sw-shadow-2);
    }
    sw-drawer.evdrawer {
      /* the phone's sheet covers the screen (TKUI1 hooks), the desktop panel is unchanged */
      --sw-drawer-sheet-h: 100dvh;
      --sw-drawer-sheet-max-h: 100dvh;
      --sw-drawer-modal-w: 100vw;
    }
    .acts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      inline-size: 100%;
    }
    .keys {
      margin-inline-start: auto;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs);
      white-space: nowrap;
    }
    .keys kbd {
      font: inherit;
      font-family: var(--sw-font-mono);
      padding: 0 4px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      margin-inline-end: 2px;
    }
    @media (max-width: 1100px), (pointer: coarse) {
      .keys {
        display: none;
      }
    }
    /* a phone: the sheet's bottom bar - the primary action across, the others two by two, each a full 44 px target */
    @media (max-width: 767px) {
      .acts {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
      .acts > sw-button[variant='primary'] {
        grid-column: 1 / -1;
      }
      .acts > sw-button:last-of-type:nth-of-type(even) {
        grid-column: 1 / -1;
      }
      /* the fields two by two (the search and the range across): the filters took a whole screen of single rows */
      .filters {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
      .filters sw-field.q,
      .filters .rangepick {
        grid-column: 1 / -1;
      }
      .filters .rangepick button {
        flex: 1;
      }
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-start: 6px;
    }
    /* the filter bar: the fields on one wrapping row, then the status / view segments, the active filters with a reset, and the bulk action */
    .fbar {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: none;
    }
    .filters sw-field.q {
      inline-size: 240px;
    }
    .tools {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }
    /* CR-CMP2-TABS-2460: the handling-state and view rows are sw-chip-choice, at this toolbar's 28 px chip (the sw-chip size they had) */
    /* CMP2-POLISH-2480 (owner N48): on a phone too the chips stay 28 px tall (as before 2.46.0); a finger still gets a 44 px hit area */
    sw-chip-choice.evc {
      --sw-chipc-gap: 4px;
      --sw-chipc-h: 28px;
      --sw-chipc-touch-h: 28px;
      --sw-chipc-pad: 11px;
      --sw-chipc-fs: var(--sw-fs-sm);
    }
    /* the "mark all handled" key sits at the row's end. CMP2-POLISH-2480: pushed there by its own auto margin, not by a spacer item -
       a spacer is one more flex item and one more 12 px gap, which on a 390 px phone sent the key to a third line under the 28 px
       chip rows (the page grew); without it the key shares the view row as it did in 2.47.0 */
    .tools .ackall {
      margin-inline-start: auto;
    }
    .active {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      padding-inline-start: 12px;
      border-inline-start: 1px solid var(--sw-border);
    }
    .fchip,
    .reset {
      font: inherit;
      font-size: var(--sw-fs-xs);
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-block-size: 28px;
      padding: 2px 8px 2px 10px;
      border-radius: var(--sw-r-pill);
      border: 1px solid transparent;
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease-out), background-color var(--sw-t-hover) var(--sw-ease);
    }
    .fchip {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    .fchip span {
      max-inline-size: 180px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .reset {
      background: transparent;
      color: var(--sw-text-2);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .fchip:active,
    .reset:active {
      transform: scale(var(--sw-press-scale));
    }
    .fchip:focus-visible,
    .reset:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    @media (hover: hover) and (pointer: fine) {
      .fchip:hover {
        background: color-mix(in srgb, var(--sw-accent-soft) 70%, var(--sw-accent) 12%);
      }
      .reset:hover {
        color: var(--sw-text);
      }
    }
    /* the data sources / technical line: one quiet summary; the details on demand - the look is the shared techDetailsStyles
       (styles/tech-details.ts, SHARED-POLISH-2342); only its place in the column stays here */
    details.tech {
      flex: none;
    }
    .warnnote {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-semibold);
    }
    .warntext {
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-semibold);
    }
    /* inside the drawer: the raw values as a quiet key / value list */
    details.evtech {
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      padding: 2px 8px;
    }
    details.evtech summary .chev {
      margin-inline-start: auto;
    }
    dl.kv {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 4px 12px;
      margin: 4px 0 8px;
      font-size: var(--sw-fs-xs);
    }
    dl.kv dd.ltr {
      text-align: end;
    }
    dl.kv dt {
      color: var(--sw-text-3);
    }
    dl.kv dd {
      margin: 0;
      color: var(--sw-text);
      overflow-wrap: anywhere;
    }
    .mono {
      font-family: var(--sw-font-mono);
    }
    /* CR-EVENTS-TABLE-2443 (06:EVT-3): the .thumb rules (88x56 box, pending shimmer) were removed - every thumbnail renders inside
       sw-table's shadow root, where this stylesheet never reached them; the cells carry their size inline. */
    .big {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2);
      margin-block-end: 12px;
      overflow: hidden;
      background: var(--sw-surface-3);
      display: grid;
      place-items: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      text-align: center;
    }
    .big img,
    .big sw-live-player {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      display: block;
    }
    .big .hint {
      padding: 10px;
    }
    .big .err {
      position: absolute;
      inset-inline: 8px;
      inset-block-end: 8px;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-xs);
      padding: 4px 8px;
    }
    .ty {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading);
    }
    .ty i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--tone);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--tone) 22%, transparent);
      flex: none;
    }
    .sub {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .preview {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2);
      margin-block-end: 12px;
      overflow: hidden;
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      display: grid;
      place-items: center;
      font-size: var(--sw-fs-xs);
      text-align: center;
      padding: 10px;
    }
    .preview sw-scene {
      position: absolute;
      inset: 0;
    }
    .preview .demo {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 1px 6px;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 6px 12px;
      margin: 0;
      font-size: var(--sw-fs-sm);
    }
    dt {
      color: var(--sw-text-3);
    }
    dd {
      margin: 0;
    }
    /* the ingest status strip: one quiet line - the dot says connected, the rest is secondary */
    .banner {
      font-size: var(--sw-fs-xs);
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      border: 1px solid var(--sw-border);
      color: var(--sw-text-2);
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      line-height: 1.5;
    }
    .banner.warn {
      background: var(--sw-warning-soft);
      border-color: color-mix(in srgb, var(--sw-warning) 40%, transparent);
      color: var(--sw-warning-text);
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-offline);
      display: inline-block;
      box-shadow: 0 0 0 2px var(--sw-offline-soft);
      flex: none;
    }
    .dot.on {
      background: var(--sw-live);
      box-shadow: 0 0 0 2px var(--sw-live-soft);
    }
    .rangepick button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .rangepick button:hover:not(.on) {
      color: var(--sw-text);
      background: var(--sw-hover-wash);
    }
    .kpis {
      display: none;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-block-end: 10px;
    }
    .kpi {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 14px;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
    }
    .kpi .n {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-semibold);
      line-height: 1;
    }
    .kpi .l {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .kpi .ic {
      inline-size: 36px;
      block-size: 36px;
      border-radius: var(--sw-r-md);
      display: grid;
      place-items: center;
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .kpi.hot .ic {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .kpi.hot .n {
      color: var(--sw-warning-text);
    }
    /* UXFIX-A11Y-295: the range toggle was 30 x 25 / 46 x 25 on a phone */
    @media (max-width: 767px), (pointer: coarse) {
      .rangepick button {
        min-block-size: 44px;
        min-inline-size: 44px;
      }
    }
    @media (max-width: 767px) {
      .kpis {
        display: grid;
      }
      .filters sw-field {
        inline-size: 100%;
      }
    }
    .wlist {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .wrow {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 10px;
      align-items: center;
      padding: 6px 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      text-decoration: none;
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    /* R5-INVESTIGATE-297 loop 2: hover only under a fine pointer; the row sinks on pointer-down */
    @media (hover: hover) and (pointer: fine) {
      .wrow:hover {
        background: var(--sw-hover-wash);
      }
    }
    .wrow {
      transition: transform var(--sw-t-press) var(--sw-ease-out);
    }
    .wrow:active {
      transform: scale(var(--sw-press-scale));
    }
    .wrow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    /* M047: a ticked raw event (for a split) and the spotlight rules of the window */
    .wrow.tick {
      grid-template-columns: auto 1fr auto auto;
    }
    .wrow input[type='checkbox'] {
      margin: 0;
      accent-color: var(--sw-accent);
    }
    .spot {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
    .rules {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 0 0 10px;
      padding: 0;
      list-style: none;
    }
    .rules li {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 8px;
      align-items: baseline;
      font-size: var(--sw-fs-sm);
    }
    .rules li .why {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .wsum {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-block-end: 8px;
    }
    .wfix {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-start: 8px;
    }
    /* hover preview over an event row (T044): the event's frame and the frames 5 s before / after it */
    .rowpreview {
      position: fixed;
      z-index: var(--sw-z-popover, 40);
      inline-size: 372px;
      max-inline-size: calc(100vw - 32px);
      /* a floating preview over the list is a popover: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3, var(--sw-shadow-2));
      padding: 8px;
      pointer-events: none;
    }
    .rowpreview .strip {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }
    .rowpreview .cell {
      aspect-ratio: 16 / 9;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-xs);
      overflow: hidden;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      position: relative;
    }
    .rowpreview .cell.main {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .rowpreview img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      display: block;
    }
    .rowpreview .t {
      position: absolute;
      inset-block-end: 3px;
      inset-inline-end: 5px;
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-2xs);
      color: var(--sw-on-video);
      background: var(--sw-video-scrim);
      padding: 0 4px;
      border-radius: 3px;
    }
    .rowpreview .cap {
      margin-block-start: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    ${ltrStyles}
  `, bubbleChrome, INVESTIGATE_R5];

  connectedCallback() {
    super.connectedCallback();
    this.mqNarrow = window.matchMedia(NARROW);
    this.mqDock = window.matchMedia(DOCK);
    this.mqNarrow.addEventListener('change', this.onMedia);
    this.mqDock.addEventListener('change', this.onMedia);
    this.onMedia();
    window.addEventListener('keydown', this.onKey);
    this.clock = window.setInterval(() => {
      this.now = Date.now();
      // the list's cells read `now` (how long ago) inside sw-table, which re-renders only when asked
      (this.renderRoot.querySelector('.stage sw-table') as { requestUpdate?: () => void } | null)?.requestUpdate?.();
    }, 30_000);
    try {
      this.techOpen = localStorage.getItem('sw.events.tech') === '1';
    } catch {
      /* ignore */
    }
    if (isApi()) {
      void this.init();
      this.unsubscribe = subscribeEvents(
        (ev) => this.onPushed(ev),
        (state, connected) => {
          this.live = connected;
          if (state) this.ingest = state;
        },
        undefined,
        () => this.reloadSoon(),
      );
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.mqNarrow?.removeEventListener('change', this.onMedia);
    this.mqDock?.removeEventListener('change', this.onMedia);
    window.removeEventListener('keydown', this.onKey);
    window.clearInterval(this.clock);
    this.unsubscribe?.();
    this.thumbs.stop();
    this.thumbWanted.clear();
    // 06:EVT-2: the search debounce, the hover preview and the push reload were left armed on a screen that left the page
    window.clearTimeout(this.qTimer);
    window.clearTimeout(this.rowPreviewTimer);
    window.clearTimeout(this.pushReloadTimer);
    this.reads.cancel();
    void this.stopPlayer();
  }

  /** 06:EVT-2: `cameraId` and `date` are route properties - when the address changes them on a mounted screen (another camera's
   * events from a link) the list is read again. The screen's own controls read at once and are not read twice (loadedFor). */
  protected willUpdate(changed: PropertyValues) {
    if (!(changed.has('cameraId') || changed.has('date')) || !this.loadedFor || !isApi()) return;
    if (this.loadedFor.cameraId !== this.cameraId || this.loadedFor.date !== this.date) void this.load();
  }

  private onMedia = () => {
    this.narrow = !!this.mqNarrow?.matches;
    this.dock = !!this.mqDock?.matches;
  };

  /** EVENTS-POLISH-2331: with a drawer open (desktop / tablet), Esc closes it, Up / Down move to the previous / next row of the list
   * and Enter opens the full review. Typing in a field, a modifier, or a focused button / link keeps its own keys. On a phone the
   * drawer is a modal sheet that handles Escape itself. */
  private onKey = (e: KeyboardEvent) => {
    const path = e.composedPath() as HTMLElement[];
    // RELEASE-2450-TRAIN: the list is the shared sw-table (CR-CMP2-TABLES-2450), whose focused row walks the rows on Up / Down and
    // marks the key handled; with a drawer open the same key still moves to the previous / next event (focus and selection move together)
    const listWalk = (e.key === 'ArrowDown' || e.key === 'ArrowUp') && path.some((el) => el instanceof HTMLElement && el.tagName === 'SW-TABLE');
    if (this.narrow || e.altKey || e.ctrlKey || e.metaKey || (e.defaultPrevented && !listWalk)) return;
    const windows = this.mode === 'windows';
    const id = windows ? this.selectedWindow : this.selected;
    if (!id) return;
    const typing = path.some((el) => el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
    if (typing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (windows) this.closeWindowDrawer();
      else this.closeDrawer();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const ids = windows ? (this.windows ?? []).map((w) => w.id) : (this.events ?? []).map((ev) => ev.id);
      const i = ids.indexOf(id);
      const next = ids[e.key === 'ArrowDown' ? i + 1 : i - 1];
      if (i < 0 || !next) return;
      e.preventDefault();
      if (windows) {
        this.selectedWindow = next;
        this.showRaw = false;
        this.ticked = new Set();
      } else this.select(next);
      void this.revealRow(next);
      return;
    }
    if (e.key === 'Enter') {
      if (path.some((el) => el instanceof HTMLElement && (el.tagName === 'BUTTON' || el.tagName === 'A' || el.tagName === 'SW-BUTTON' || el.tagName === 'SUMMARY'))) return;
      e.preventDefault();
      if (windows) {
        const w = this.windows?.find((x) => x.id === id);
        if (w) navigate(`/investigate/events/${w.first_event_id}`);
      } else navigate(`/investigate/events/${id}`);
    }
  };

  /** A row picked in the list (a click, or Enter / Space on the focused row - the rows are tab stops since CR-UI-CONTROLLERS-2440).
   * The table's own Enter answers the key before `onKey` sees it, so the EVENTS-POLISH-2331 rule "Enter on the open event goes to its
   * full review" is kept here: Enter on the row whose drawer is already open (desktop / tablet) navigates, anything else selects. */
  private onRowSelect(d: { id: string; key?: string }) {
    const windows = this.mode === 'windows';
    if (d.key === 'Enter' && !this.narrow && d.id === (windows ? this.selectedWindow : this.selected)) {
      const target = windows ? this.windows?.find((x) => x.id === d.id)?.first_event_id : d.id;
      if (target) navigate(`/investigate/events/${target}`);
      return;
    }
    if (windows) this.selectedWindow = d.id;
    else this.select(d.id);
  }

  /** The selected row scrolls into the list's own view (never the page), clear of the sticky header. When the keyboard focus sits on a
   * row of the list (the operator clicked or tabbed to one, then moved with Up / Down) it moves with the selection, so Enter still
   * acts on the event the drawer shows. */
  private async revealRow(id: string) {
    await this.updateComplete;
    const table = this.renderRoot.querySelector('.stage sw-table') as HTMLElement | null;
    await (table as unknown as { updateComplete?: Promise<unknown> } | null)?.updateComplete;
    const row = table?.shadowRoot?.querySelector(`tr[data-row-id="${CSS.escape(id)}"]`) as HTMLElement | null;
    if (!row) return;
    row.style.scrollMarginBlock = '48px 12px';
    row.scrollIntoView({ block: 'nearest' });
    if (table?.shadowRoot?.activeElement?.matches('tr[data-row-id]')) row.focus({ preventScroll: true });
  }

  private closeWindowDrawer() {
    this.selectedWindow = null;
    this.showRaw = false;
    this.ticked = new Set();
  }

  /** "11:39 · לפני 12 דק׳" style: a short distance from now for the list and the drawer (the absolute time stays beside it). */
  private ago(iso: string): string {
    const diff = this.now - new Date(iso).getTime();
    if (!Number.isFinite(diff)) return '';
    if (diff < 60_000) return tr('עכשיו');
    const m = Math.floor(diff / 60_000);
    if (m < 60) return tr('לפני {n} דק׳', { n: m });
    const h = Math.floor(m / 60);
    if (h < 24) return tr('לפני {n} שע׳', { n: h });
    const d = Math.floor(h / 24);
    return d === 1 ? tr('אתמול') : tr('לפני {n} ימים', { n: d });
  }

  /** An event's name: the recorder's code in Hebrew when known (VMD -> זיהוי תנועה), else the product kind. */
  private kindLabel(ev: Pick<VmsEvent, 'raw_type' | 'type'>): string {
    return rawCodeLabel(ev.raw_type) ?? EVENT_LABEL[ev.type] ?? ev.type;
  }

  private camLabel(ev: Pick<VmsEvent, 'camera_name' | 'channel'>): string {
    return ev.camera_name ?? (ev.channel ? tr('ערוץ {n}', { n: ev.channel }) : tr('מערכת'));
  }

  // ---- thumbnails (grabbed lazily from the recording; the list marks pending rows, we poll them) ----

  // ---- hover preview (T044): after 250 ms over a row's thumbnail, the frames 5 s before, at and 5 s after the event ----

  @state() private rowPreview: { id: string; x: number; y: number; frames: { at: string; url: string; label: string; failed: boolean }[]; camera: string } | null = null;
  private rowPreviewTimer = 0;

  private hoverStart(ev: VmsEvent, e: { clientX: number; clientY: number; pointerType?: string }) {
    if (!ev.camera_id || e.pointerType === 'touch' || !mayPlay()) return; // the three pictures come out of the recording
    window.clearTimeout(this.rowPreviewTimer);
    const x = e.clientX;
    const y = e.clientY;
    this.rowPreviewTimer = window.setTimeout(() => {
      const t0 = new Date(ev.occurred_at).getTime();
      const frames = [-5, 0, 5].map((d) => {
        const at = isoZ(t0 + d * 1000);
        return { at, url: frameUrl(ev.camera_id!, at), label: d === 0 ? this.fmt(ev.occurred_at) : tr('{n} ש׳', { n: `${d > 0 ? '+' : ''}${d}` }), failed: false };
      });
      this.rowPreview = { id: ev.id, x, y, frames, camera: ev.camera_name ?? '' };
    }, 250);
  }

  private hoverEnd() {
    window.clearTimeout(this.rowPreviewTimer);
    this.rowPreview = null;
  }

  private renderRowPreview() {
    const p = this.rowPreview;
    if (!p) return nothing;
    const left = Math.max(16, Math.min(window.innerWidth - 388, p.x - 186));
    const top = p.y + 18 + 230 > window.innerHeight ? p.y - 18 - 230 : p.y + 18;
    return html`<div class="rowpreview" data-row-preview style="left:${left}px;top:${top}px">
      <div class="strip">
        ${p.frames.map((f, i) => html`<div class="cell ${i === 1 ? 'main' : ''}">
          ${f.failed ? html`<span>${tr('אין פריים')}</span>` : html`<img src=${f.url} alt="" @error=${() => { f.failed = true; this.rowPreview = { ...p }; }} />`}
          <span class="t">${f.label}</span>
        </div>`)}
      </div>
      <div class="cap"><span>${p.camera}</span><span>${tr('פריימים מההקלטה · 5 שניות לפני ואחרי')}</span></div>
    </div>`;
  }

  /** Rendered inside sw-table's shadow root, so the box is styled inline (the screen's stylesheet does not reach it). */
  private renderThumb(ev: VmsEvent) {
    const box = 'inline-size:64px;block-size:40px;border-radius:6px;overflow:hidden;background:var(--sw-surface-3);display:grid;place-items:center;color:var(--sw-text-3)';
    if (ev.thumbnail === 'ready') {
      return html`<img class="thumb" src=${thumbnailUrl(ev.id, this.thumbVersion.get(ev.id) ?? 0)} alt="" loading="lazy" data-thumb=${ev.id} style="inline-size:64px;block-size:40px;object-fit:cover;border-radius:6px;display:block;background:var(--sw-surface-3);cursor:zoom-in" />`;
    }
    if ((ev.thumbnail === 'pending' || ev.thumbnail === 'none') && ev.camera_id) {
      this.wantThumb(ev.id);
      return html`<div class="thumb pending" style=${box} title=${tr('מכין תמונה מההקלטה…')}><sw-icon name="camera" size=${14} style="opacity:.45"></sw-icon></div>`;
    }
    return html`<div class="thumb none" style=${box}><sw-icon name=${ev.type === 'offline' || ev.type === 'coverage_gap' ? 'offline' : ev.type === 'person' ? 'user' : ev.type === 'vehicle' ? 'route' : ev.type === 'door' || ev.type === 'io' ? 'door' : 'bell'} size=${14}></sw-icon></div>`;
  }

  /** Every unreviewed event in the current list becomes "טופל" (chunks of 500, the API's limit) - the owner's ask (3.1). */
  private async ackAll() {
    const ids = (this.events ?? []).filter((e) => !e.acked_at).map((e) => e.id);
    if (!ids.length || this.busy) return;
    this.busy = true;
    try {
      for (let i = 0; i < ids.length; i += 500) await ackMany(ids.slice(i, i + 500));
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** 06:EVT-2: a row with a pending thumbnail was drawn (inside sw-table's render). Nothing is scheduled from the render itself: the
   * ids of one paint are handed to the poller together, right after it. */
  private wantThumb(id: string) {
    if (!this.thumbWanted.size) {
      queueMicrotask(() => {
        const ids = [...this.thumbWanted];
        this.thumbWanted.clear();
        if (this.isConnected) for (const x of ids) this.thumbs.want(x);
      });
    }
    this.thumbWanted.add(id);
  }

  private setThumb(id: string, st: 'ready' | 'unavailable') {
    if (st === 'ready') this.thumbVersion = new Map(this.thumbVersion).set(id, Date.now());
    this.events = (this.events ?? []).map((e) => (e.id === id ? { ...e, thumbnail: st } : e));
  }

  // ---- inline playback from the event time (a playback session; closed with the drawer) ----

  private select(id: string | null) {
    if (id !== this.player?.eventId) void this.stopPlayer();
    this.selected = id;
  }

  private closeDrawer() {
    this.select(null);
  }

  private async play(ev: VmsEvent) {
    if (this.player?.eventId === ev.id) {
      await this.stopPlayer();
      return;
    }
    await this.stopPlayer();
    if (!ev.camera_id) return;
    this.player = { eventId: ev.id, session: null, error: '' };
    try {
      const startAt = isoZ(new Date(ev.occurred_at).getTime() - 2000);
      const session = await createPlayback(ev.camera_id, startAt);
      if (this.player?.eventId === ev.id) this.player = { eventId: ev.id, session, error: '' };
      else await closePlayback(session.id).catch(() => undefined);
    } catch (err) {
      this.player = { eventId: ev.id, session: null, error: describeError(err) };
    }
  }

  private async stopPlayer() {
    const p = this.player;
    this.player = null;
    if (p?.session) await closePlayback(p.session.id).catch(() => undefined);
  }

  private async init() {
    try {
      try {
        if (localStorage.getItem('sw.events.mode') === 'windows') this.mode = 'windows';
      } catch {
        /* ignore */
      }
      if (this.initialMode === 'windows' || this.initialMode === 'raw') this.mode = this.initialMode;
      const [settings, list] = await Promise.all([productSettings(), listCameras()]);
      this.tz = settings['time.zone'] ?? 'Asia/Jerusalem';
      this.cams = list.cameras;
      this.recorders = list.recorders ?? [];
      void this.loadFacets();
      if (!this.date) this.date = dateInZone(new Date(), this.tz);
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async loadFacets() {
    try {
      this.facets = await getEventFacets();
    } catch {
      this.facets = null;
    }
  }

  private get facetFloors() {
    const f = this.facets;
    if (!f) return [] as { id: string; name: string; cameras: number; sensors: number; zones: { id: string; name: string; kind: string; cameras: number; sensors: number }[] }[];
    return f.places.flatMap((s) => s.buildings.flatMap((b) => b.floors.map((fl) => ({ ...fl, name: `${b.name} · ${fl.name}` }))));
  }

  /** `date` (or today, in the installation's zone) as the range's last day; `rangeDays` days ending there. Day 1 = the plain
   * `date` filter the backend resolves in the installation's own time zone; LOWS-FRONTEND-2550 (review SCR-55): wider ranges use the
   * same zone's day edges (`eventsRange`) - they used UTC day edges. */
  private searchWindow(): { date?: string; from?: string; to?: string } {
    if (this.rangeDays <= 1) return { date: this.date || undefined };
    return eventsRange(this.date || dateInZone(new Date(), this.tz), this.rangeDays, this.tz);
  }

  private async load() {
    const current = this.reads.begin(); // 06:RACE-3: a slower answer for an earlier filter never overwrites this one
    const told: VmsEvent[] = (this.toldMeanwhile = []);
    this.loadedFor = { cameraId: this.cameraId, date: this.date };
    window.clearTimeout(this.pushReloadTimer);
    try {
      const r = await listEvents({ ...this.searchWindow(), cameraId: this.cameraId || undefined, type: this.type || undefined, unacked: this.filter === 'unacked', acked: this.filter === 'acked', limit: EVENTS_LIMIT, floorId: this.placeFloor || undefined, zoneId: this.placeZone || undefined, source: this.source || undefined, query: this.q.trim() || undefined, recorderId: this.recorderId || undefined });
      if (!current()) return;
      this.events = r.events;
      this.toldMeanwhile = null;
      for (const ev of told) this.onPushed(ev); // STREAM-HEARTBEAT-2820: told while the list was on its way, so its answer may not have them
      this.thumbs.prune(new Set(this.events.map((e) => e.id)));
      this.unsupported = (r as { filters?: { unsupported: UnsupportedFilter[] } }).filters?.unsupported ?? [];
      this.ingest = r.ingest;
      this.error = '';
      if (this.mode === 'windows') await this.loadWindows();
    } catch (err) {
      if (!current()) return;
      this.toldMeanwhile = null;
      this.error = describeError(err);
    }
  }

  private onSearchInput(value: string) {
    this.q = value;
    window.clearTimeout(this.qTimer);
    this.qTimer = window.setTimeout(() => void this.load(), 350);
  }

  private setRange(days: number) {
    this.rangeDays = days;
    void this.load();
  }

  // ---- review windows (M26): adjacent events of one camera shown as one row; raw events stay ----

  private async loadWindows() {
    this.windowsBusy = true;
    try {
      const r = await listWindows({ date: this.date || undefined, cameraId: this.cameraId || undefined, gap: this.windowGap, by: this.windowBy, limit: 300, spotlight: this.spotlightOnly });
      this.windows = r.windows;
      this.spotlightCount = r.spotlights ?? r.windows.filter((w) => w.spotlight?.on).length;
      if (this.selectedWindow && !r.windows.some((w) => w.id === this.selectedWindow)) this.selectedWindow = null;
    } catch (err) {
      this.error = describeError(err);
      this.windows = [];
    } finally {
      this.windowsBusy = false;
    }
  }

  private setMode(mode: 'raw' | 'windows') {
    this.mode = mode;
    this.select(null);
    this.selectedWindow = null;
    try {
      localStorage.setItem('sw.events.mode', mode);
    } catch {
      /* ignore */
    }
    if (mode === 'windows' && this.windows === null) void this.loadWindows();
  }

  private async ackWindow(w: EventWindow) {
    this.busy = true;
    try {
      const r = await ackMany(w.event_ids);
      const done = new Set(r.acked);
      this.events = (this.events ?? []).map((e) => (done.has(e.id) && !e.acked_at ? { ...e, acked_at: new Date().toISOString(), acked_by_username: tr('אני') } : e));
      await this.loadWindows();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private windowTitle(w: EventWindow) {
    const cam = w.camera_name ?? (w.channel ? tr('ערוץ {n}', { n: w.channel }) : tr('מערכת'));
    return `${EVENT_LABEL[w.dominant_type] ?? w.dominant_type} · ${cam}`;
  }

  /** M047: the window's place in the list; windows of the same camera / group that touch it in time are its neighbours. */
  private neighbourWindow(w: EventWindow, dir: 'older' | 'newer'): EventWindow | null {
    const list = this.windows ?? [];
    const i = list.findIndex((x) => x.id === w.id);
    if (i < 0) return null;
    const same = (x: EventWindow) => !x.manual_group_id && !w.manual_group_id && x.camera_id === w.camera_id && x.group_label === w.group_label && x.group === w.group;
    for (let j = dir === 'older' ? i + 1 : i - 1; j >= 0 && j < list.length; j += dir === 'older' ? 1 : -1) {
      if (same(list[j])) return list[j];
    }
    return null;
  }

  private async regroup(ids: string[], note: string) {
    this.busy = true;
    try {
      await groupWindowEvents(ids, note);
      this.ticked = new Set();
      this.selectedWindow = null;
      this.showRaw = false;
      await this.loadWindows();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async dissolve(w: EventWindow) {
    if (!w.manual_group_id) return;
    this.busy = true;
    try {
      await ungroupWindow(w.manual_group_id);
      this.selectedWindow = null;
      this.showRaw = false;
      await this.loadWindows();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private tick(id: string, on: boolean) {
    const next = new Set(this.ticked);
    if (on) next.add(id);
    else next.delete(id);
    this.ticked = next;
  }

  private windowColumns: TableColumn[] = [
    { key: 'thumb', label: '', width: '104px', render: (r) => this.renderWindowThumb(r as unknown as EventWindow) },
    { key: 'title', label: tr('חלון אירוע'), render: (r) => { const w = r as unknown as EventWindow; return html`<span style=${C_TITLE}><i style=${`${C_DOT}${EVENT_TONE[w.dominant_type] ?? 'var(--sw-tl-offline)'}`}></i>${EVENT_LABEL[w.dominant_type] ?? w.dominant_type}${w.count > 1 ? html`<span style=${C_SUB}>×${String(w.count)}</span>` : nothing}</span><div style=${C_SUB}>${Object.entries(w.types).map(([t, n]) => `${EVENT_LABEL[t as EventKind] ?? t} ${n}`).join(' · ')} · ${w.confidence === 'inferred' ? tr('נגזר מהקלטה') : tr('התראות מהמקליט')}</div>`; } },
    { key: 'spotlight', label: tr('זרקור'), width: '150px', render: (r) => { const w = r as unknown as EventWindow; const s = w.spotlight; return s?.on ? html`<span style=${C_SPOT} data-window-spotlight title=${s.rules.map((x) => x.why).join(' · ')}><sw-icon name="target" size=${12}></sw-icon>${s.rules.map((x) => x.label).join(' · ')}</span>` : w.manual_group_id ? html`<span style=${C_SUB} data-window-manual>${tr('קיבוץ ידני')}</span>` : nothing; } },
    { key: 'camera_name', label: tr('מצלמה / קבוצה'), render: (r) => { const w = r as unknown as EventWindow; return html`${w.camera_name ?? (w.channel ? tr('ערוץ {n}', { n: w.channel }) : tr('מערכת'))}${w.group && w.group !== 'camera' && w.group !== 'manual' && w.camera_names?.length ? html`<div style=${C_SUB}>${w.camera_names.join(' · ')}</div>` : nothing}`; } },
    { key: 'start', label: tr('זמן'), render: (r) => { const w = r as unknown as EventWindow; return html`<span style=${C_TIME}>${this.fmt(w.start)}${w.end !== w.start ? html` – ${this.fmt(w.end)}` : nothing}</span><div style=${C_SUB}>${this.fmtDate(w.start)}</div>`; } },
    { key: 'acked', label: tr('מצב'), render: (r) => { const w = r as unknown as EventWindow; return html`<sw-badge kind=${w.acked ? 'live' : w.acked_count ? 'stale' : 'neutral'} label=${w.acked ? tr('טופל') : w.acked_count ? tr('בטיפול {n}/{total}', { n: w.acked_count, total: w.count }) : tr('חדש')}></sw-badge>`; } },
  ];

  private renderWindowThumb(w: EventWindow) {
    if (w.thumbnail === 'ready') return html`<img class="thumb" src=${thumbnailUrl(w.thumbnail_event_id, this.thumbVersion.get(w.thumbnail_event_id) ?? 0)} alt="" loading="lazy" style=${`${C_WTHUMB};object-fit:cover`} />`;
    return html`<div style=${`${C_WTHUMB};display:grid;place-items:center;color:var(--sw-text-3)`}><sw-icon name=${w.camera_id ? 'image' : 'info'} size=${14}></sw-icon></div>`;
  }

  private renderWindowDrawer(w: EventWindow) {
    const evs = (this.events ?? []).filter((e) => w.event_ids.includes(e.id));
    const s = w.spotlight;
    const ticked = [...this.ticked].filter((id) => w.event_ids.includes(id));
    const older = this.neighbourWindow(w, 'older');
    const newer = this.neighbourWindow(w, 'newer');
    const camsLine = w.camera_names?.length ? w.camera_names.join(' · ') : w.camera_name ?? '';
    return html`<sw-drawer open class="evdrawer" ?modal=${this.narrow} heading=${this.windowTitle(w)} subheading=${`${this.fmtDate(w.start)} · ${this.fmt(w.start)} – ${this.fmt(w.end)} · ${tr('{n} אירועים', { n: w.count })}`} @close=${() => this.closeWindowDrawer()}>
      <div class="wsum" data-window-summary>
        ${sevBadge(w.severity)}
        <sw-badge kind=${w.confidence === 'measured' ? 'recorded' : 'unknown'} label=${w.confidence === 'measured' ? tr('נמדד') : tr('נגזר מהקלטה')}></sw-badge>
        ${s?.sources?.length ? html`<span class="sub">${s.sources.map((x) => SOURCE_LABEL[x] ?? x).join(' · ')}</span>` : nothing}
        ${camsLine ? html`<span class="sub">${camsLine}</span>` : nothing}
        ${w.manual_group_id ? html`<sw-badge kind="partial" label=${tr('קיבוץ ידני')} data-window-manual-badge></sw-badge>` : nothing}
      </div>
      ${s?.on
        ? html`<ul class="rules" data-spotlight-rules>${s.rules.map((r) => html`<li><span class="spot"><sw-icon name="target" size=${12}></sw-icon>${r.label}</span><span class="why">${r.why}</span></li>`)}</ul>`
        : html`<div class="sub" style="margin-block-end:8px" data-spotlight-none>${tr('ללא זרקור:')} ${Object.entries(w.types).map(([t, n]) => `${EVENT_LABEL[t as EventKind] ?? t} ${n}`).join(' · ')}</div>`}
      <sw-button size="sm" variant="ghost" icon=${this.showRaw ? 'chevron' : 'list'} data-window-raw-toggle aria-expanded=${this.showRaw} @click=${() => (this.showRaw = !this.showRaw)}>${this.showRaw ? tr('הסתר את האירועים') : tr('{n} אירועים מקוריים', { n: w.count })}</sw-button>
      ${this.showRaw
        ? html`<div class="wlist" data-window-events>
            ${evs.map((e) => html`<a class="wrow ${w.count > 1 ? 'tick' : ''}" href=${`#/investigate/events/${e.id}`}>${w.count > 1 ? html`<input type="checkbox" aria-label=${tr('בחר אירוע לפיצול')} data-window-tick=${e.id} .checked=${this.ticked.has(e.id)} @click=${(ev: Event) => ev.stopPropagation()} @change=${(ev: Event) => this.tick(e.id, (ev.target as HTMLInputElement).checked)} />` : nothing}<span class="ty" style="--tone:${EVENT_TONE[e.type] ?? 'var(--sw-tl-offline)'}"><i></i>${EVENT_LABEL[e.type] ?? e.type}</span><span class="ltr">${this.fmt(e.occurred_at)}</span><span class="sub">${e.acked_at ? tr('טופל') : tr('ממתין')}</span></a>`)}
            ${evs.length < w.count ? html`<div class="sub">${tr('{n} אירועים נוספים אינם בסינון הנוכחי.', { n: w.count - evs.length })}</div>` : nothing}
          </div>
          <div class="wfix" data-window-fix>
            ${w.count > 1 ? html`<sw-button size="sm" icon="move" ?disabled=${!ticked.length || ticked.length >= w.count || this.busy} data-window-split @click=${() => this.regroup(ticked, tr('פוצל מחלון'))}>${tr('הפרד לחלון נפרד')}${ticked.length ? ` (${ticked.length})` : ''}</sw-button>` : nothing}
            ${older ? html`<sw-button size="sm" icon="layers" ?disabled=${this.busy} data-window-join-older @click=${() => this.regroup([...w.event_ids, ...older.event_ids], tr('אוחד עם החלון הקודם'))}>${tr('אחד עם הקודם ({time})', { time: this.fmt(older.start) })}</sw-button>` : nothing}
            ${newer ? html`<sw-button size="sm" icon="layers" ?disabled=${this.busy} data-window-join-newer @click=${() => this.regroup([...w.event_ids, ...newer.event_ids], tr('אוחד עם החלון הבא'))}>${tr('אחד עם הבא ({time})', { time: this.fmt(newer.start) })}</sw-button>` : nothing}
            ${w.manual_group_id ? html`<sw-button size="sm" variant="ghost" icon="refresh" ?disabled=${this.busy} data-window-ungroup @click=${() => this.dissolve(w)}>${tr('בטל קיבוץ ידני')}</sw-button>` : nothing}
          </div>`
        : nothing}
      <div slot="footer" class="acts">
        <sw-button variant="primary" size="sm" ?block=${this.narrow} icon="expand" data-review-window @click=${() => navigate(`/investigate/events/${w.first_event_id}`)}>${tr('סקירה מלאה')}</sw-button>
        <sw-button size="sm" ?block=${this.narrow} icon="check" ?disabled=${w.acked || this.busy} @click=${() => this.ackWindow(w)}>${w.acked ? tr('טופל') : tr('סמן הכל כטופל')}</sw-button>
        ${this.renderKeys()}
      </div>
    </sw-drawer>`;
  }

  private onPushed(ev: VmsEvent) {
    this.toldMeanwhile?.push(ev);
    if (!this.events) return;
    const cam = this.cams?.find((c) => c.id === ev.camera_id);
    const idx = this.events.findIndex((e) => e.id === ev.id);
    // 06:EVT-1: every filter decides, not only the date, the camera, the recorder and the type (investigate-events-logic.ts)
    const action = pushedAction(
      ev,
      { date: this.date, cameraId: this.cameraId, recorderId: this.recorderId, type: this.type, source: this.source, filter: this.filter, placeFloor: this.placeFloor, placeZone: this.placeZone, q: this.q },
      { day: dateInZone(new Date(ev.occurred_at), this.tz), cameraRecorder: cam?.recorder_id ?? null, known: idx >= 0 },
    );
    if (action === 'drop') return;
    if (action === 'reload') {
      // a place or a text filter is set: only the server can say whether the new event belongs - one read for a burst of pushes
      this.reloadSoon();
      return;
    }
    const row = { ...ev, camera_name: ev.camera_name ?? cam?.name ?? null };
    if (ev.thumbnail === 'ready' || ev.thumbnail === 'unavailable') {
      this.thumbs.cancel(ev.id);
      if (ev.thumbnail === 'ready') this.thumbVersion = new Map(this.thumbVersion).set(ev.id, Date.now());
    }
    // "handled" is not pushed and never taken back: a message from before it does not clear it
    const was = idx >= 0 ? this.events[idx] : null;
    const handled = was?.acked_at && !row.acked_at ? { acked_at: was.acked_at, acked_by_username: was.acked_by_username } : {};
    this.events = was ? this.events.map((e, i) => (i === idx ? { ...e, ...row, ...handled } : e)) : [row, ...this.events];
  }

  private reloadSoon() {
    window.clearTimeout(this.pushReloadTimer);
    this.pushReloadTimer = window.setTimeout(() => void this.load(), 1000);
  }

  private fmt(iso: string): string {
    return timeText(new Date(iso), { timeZone: this.tz, seconds: true });
  }

  private fmtDate(iso: string): string {
    return dayMonthText(new Date(iso), { timeZone: this.tz });
  }

  private async ack(ev: VmsEvent) {
    this.busy = true;
    try {
      const updated = await ackEvent(ev.id);
      this.events = (this.events ?? []).map((e) => (e.id === ev.id ? { ...e, ...updated } : e));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** EVENTS-POLISH-2331: picture | event (Hebrew name, the device code on hover; where it came from) | camera | time (clock, how long
   * ago, day, span) | severity (only an alert / critical is a filled field; information stays quiet) | handling. */
  private apiColumns: TableColumn[] = [
    { key: 'thumb', label: '', width: '80px', render: (r) => this.renderThumb(r as unknown as VmsEvent) },
    { key: 'type', label: tr('אירוע'), render: (r) => { const ev = r as unknown as VmsEvent; return html`<span style=${C_TITLE} title=${tr('קוד המכשיר: {code}', { code: ev.raw_type })} data-raw-type=${ev.raw_type}><i style=${`${C_DOT}${EVENT_TONE[ev.type] ?? 'var(--sw-tl-offline)'}`}></i>${this.kindLabel(ev)}${ev.count > 1 ? html`<span style=${C_SUB}>×${ev.count}</span>` : nothing}</span><div style=${C_SUB}>${SOURCE_WORDS[ev.source] ?? ev.source}${ev.confidence === 'inferred' && ev.source !== 'recording' ? ` · ${tr('נגזר')}` : ''}</div>`; } },
    { key: 'camera_name', label: tr('מצלמה'), render: (r) => { const ev = r as unknown as VmsEvent; return html`<span style="color:var(--sw-text)">${this.camLabel(ev)}</span>${ev.camera_name && ev.channel ? html`<div style=${C_SUB}>${tr('ערוץ {n}', { n: ev.channel })}</div>` : nothing}`; } },
    { key: 'occurred_at', label: tr('זמן'), width: '190px', render: (r) => { const ev = r as unknown as VmsEvent; const span = spanText(ev.occurred_at, ev.ended_at); return html`<span style=${C_TIME}>${this.fmt(ev.occurred_at)}</span><div style=${C_SUB}>${this.ago(ev.occurred_at)} · ${this.fmtDate(ev.occurred_at)}${span ? ` · ${span}` : ''}</div>`; } },
    { key: 'severity', label: tr('חומרה'), width: '96px', render: (r) => sevBadge(String(r.severity)) },
    { key: 'acked_at', label: tr('טיפול'), width: '140px', render: (r) => { const ev = r as unknown as VmsEvent; return ev.acked_at ? html`<span style="color:var(--sw-text-2)">${tr('טופל')}</span><div style=${C_SUB}>${ev.acked_by_username ?? ''}${ev.acked_by_username ? ' · ' : ''}${this.fmt(ev.acked_at)}</div>` : html`<span style="color:var(--sw-warning-text);font-weight:var(--sw-fw-semibold)" data-pending>${tr('ממתין')}</span>`; } },
  ];

  private columns: TableColumn[] = [
    // rendered inside sw-table's shadow root (like renderThumb): the box is styled inline, or the demo thumbnail filled a phone card
    { key: 'thumb', label: '', width: '104px', render: (r) => (r.type === 'offline' || r.type === 'door' ? html`<div class="thumb none" style="inline-size:88px;block-size:56px;border-radius:8px;background:var(--sw-surface-3);display:grid;place-items:center;color:var(--sw-text-3)"><sw-icon name=${r.type === 'offline' ? 'offline' : 'door'} size=${14}></sw-icon></div>` : html`<sw-scene class="thumb" style="display:block;inline-size:88px;block-size:56px;border-radius:8px;overflow:hidden;box-shadow:var(--sw-shadow-thumb)" kind=${(SCENE[String(r.camera)] ?? 'lobby') as 'lobby'}></sw-scene>`) },
    { key: 'title', label: tr('אירוע'), render: (r) => html`<span class="ty" style="--tone:${TONE[r.type as DemoEvent['type']]}"><i></i>${eventTypeLabel[r.type as DemoEvent['type']]}</span><div class="sub">${String(r.title)} · ${r.acked ? tr('טופל') : html`<span style="color:var(--sw-warning-text);font-weight:var(--sw-fw-semibold)">${tr('ממתין לטיפול')}</span>`}</div>` },
    { key: 'camera', label: tr('מצלמה'), render: (r) => html`${String(r.camera)}<div class="sub">${String(r.floor)}</div>` },
    { key: 'time', label: tr('זמן'), render: (r) => html`<span style="font-weight:700;font-size:var(--sw-fs-md);font-variant-numeric:tabular-nums;color:var(--sw-heading)">${String(r.time)}</span><div class="sub">${DEMO_SOURCE_WORDS[String(r.source)] ?? String(r.source)}</div>` },
    { key: 'severity', label: tr('חומרה'), render: (r) => sevBadge(String(r.severity), true) },
    { key: 'more', label: '', width: '40px', render: () => html`<sw-button variant="ghost" size="sm" iconOnly icon="more" label=${tr('עוד')}></sw-button>` },
  ];

  private renderApi() {
    if (this.error && !this.events) return html`<sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.init()}></sw-state-panel>`;
    if (!this.events) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const ev = this.events.find((e) => e.id === this.selected) ?? null;
    const ing = this.ingest;
    const unacked = this.events.filter((e) => !e.acked_at).length;
    const noAlerts = !!(ing?.connected && this.facets && !this.facets.sources.some((s) => s.source === 'alertstream'));
    const down = !!ing && !ing.connected;
    const active = this.activeFilters();
    return html`
      ${down ? html`<div class="banner warn" data-ingest-down><span class="dot"></span><span>${tr('הקליטה מהמקליט מנותקת')}${ing!.last_error ? ` (${ingestReason(ing!.last_error)})` : ''} · ${tr('אירועים חדשים לא יגיעו עד שהחיבור יחזור')}</span></div>` : nothing}
      <div class="kpis" data-kpis>
        <div class="kpi ${unacked ? 'hot' : ''}"><div><div class="n">${unacked}</div><div class="l">${tr('לבדיקה')}</div></div><div class="ic"><sw-icon name="bell" size=${18}></sw-icon></div></div>
        <div class="kpi"><div><div class="n">${this.events.length - unacked}</div><div class="l">${tr('טופלו היום')}</div></div><div class="ic"><sw-icon name="check" size=${18}></sw-icon></div></div>
      </div>
      <div class="fbar" data-filter-bar>
      <div class="filters">
        <sw-field class="q"><input type="search" data-events-q placeholder=${tr('חיפוש: מצלמה, התקן, פרטי אירוע')} aria-label=${tr('חיפוש חופשי')} .value=${this.q} @input=${(e: Event) => this.onSearchInput((e.target as HTMLInputElement).value)} /></sw-field>
        ${this.recorders.length > 1
          ? html`<sw-field><select aria-label=${vt('videoCopy.recorder')} data-filter-recorder @change=${(e: Event) => { this.recorderId = (e.target as HTMLSelectElement).value; this.cameraId = ''; void this.load(); }}><option value="" ?selected=${!this.recorderId}>${vt('videoCopy.recorderAll')}</option>${this.recorders.map((r) => html`<option value=${r.id} ?selected=${r.id === this.recorderId}>${r.name}</option>`)}</select></sw-field>`
          : nothing}
        <sw-field><select aria-label=${tr('מצלמה')} @change=${(e: Event) => { this.cameraId = (e.target as HTMLSelectElement).value; void this.load(); }}><option value="" ?selected=${!this.cameraId}>${tr('כל המצלמות')}</option>${(this.cams ?? []).filter((c) => !this.recorderId || c.recorder_id === this.recorderId).map((c) => html`<option value=${c.id} ?selected=${c.id === this.cameraId}>${c.name}</option>`)}</select></sw-field>
        <sw-field><select aria-label=${tr('סוג')} @change=${(e: Event) => { this.type = (e.target as HTMLSelectElement).value; void this.load(); }}><option value="" ?selected=${!this.type}>${tr('כל סוגי האירועים')}</option>${(Object.keys(EVENT_LABEL) as EventKind[]).map((t) => html`<option value=${t} ?selected=${t === this.type}>${EVENT_LABEL[t]}</option>`)}</select></sw-field>
        <sw-field><input type="date" lang=${dateInputLang()} .value=${this.date} max=${dateInZone(new Date(), this.tz)} data-ltr aria-label=${tr('תאריך')} @change=${(e: Event) => { this.date = (e.target as HTMLInputElement).value; void this.load(); }} /></sw-field>
        <span class="rangepick" role="group" aria-label=${tr('טווח ימים')} data-events-range>
          ${[[1, tr('יום')], [7, tr('7 ימים')], [30, tr('30 יום')]].map(([n, label]) => html`<button class=${this.rangeDays === n ? 'on' : ''} data-events-range-set=${n} @click=${() => this.setRange(n as number)}>${label}</button>`)}
        </span>
        <sw-field><select aria-label=${tr('מקום')} data-filter-floor @change=${(e: Event) => { this.placeFloor = (e.target as HTMLSelectElement).value; this.placeZone = ''; void this.load(); }}><option value="" ?selected=${!this.placeFloor}>${tr('כל המקומות')}</option>${this.facetFloors.map((fl) => html`<option value=${fl.id} ?selected=${fl.id === this.placeFloor}>${fl.name} · ${tr('{n} מצלמות', { n: fl.cameras })}${fl.sensors ? ` · ${tr('{n} חיישנים', { n: fl.sensors })}` : ''}</option>`)}</select></sw-field>
        ${this.placeFloor && this.facetFloors.find((fl) => fl.id === this.placeFloor)?.zones.length
          ? html`<sw-field><select aria-label=${tr('חדר / אזור')} data-filter-zone @change=${(e: Event) => { this.placeZone = (e.target as HTMLSelectElement).value; void this.load(); }}><option value="" ?selected=${!this.placeZone}>${tr('כל הקומה')}</option>${(this.facetFloors.find((fl) => fl.id === this.placeFloor)?.zones ?? []).map((z) => html`<option value=${z.id} ?selected=${z.id === this.placeZone}>${z.name} · ${tr('{n} מצלמות', { n: z.cameras })}${z.sensors ? ` · ${tr('{n} חיישנים', { n: z.sensors })}` : ''}</option>`)}</select></sw-field>`
          : nothing}
        <sw-field><select aria-label=${tr('מקור')} data-filter-source @change=${(e: Event) => { this.source = (e.target as HTMLSelectElement).value; void this.load(); }}><option value="" ?selected=${!this.source}>${tr('כל המקורות')}</option>${Object.entries(SOURCE_LABEL).map(([k, v]) => html`<option value=${k} ?selected=${k === this.source}>${v}</option>`)}</select></sw-field>
      </div>
      <div class="tools">
        <sw-chip-choice class="evc" label=${tr('מצב טיפול')} value=${this.filter} data-events-ack-filter
          .options=${[
            { value: 'all', label: tr('הכל'), count: this.filter === 'all' ? this.events.length : undefined, attrs: { 'data-ack-filter': 'all' } },
            { value: 'unacked', label: tr('לבדיקה'), count: unacked, attrs: { 'data-ack-filter': 'unacked' } },
            { value: 'acked', label: tr('טופלו'), attrs: { 'data-ack-filter': 'acked' } },
          ]}
          @change=${(e: CustomEvent<ChipChoiceChange>) => { e.stopPropagation(); this.filter = e.detail.value as 'all' | 'unacked' | 'acked'; void this.load(); }}></sw-chip-choice>
        <sw-chip-choice class="evc" label=${tr('תצוגה')} value=${this.mode} data-events-view
          .options=${[
            { value: 'raw', label: tr('אירועים'), icon: html`<sw-icon name="list" size=${13}></sw-icon>`, attrs: { 'data-mode-raw': '' } },
            { value: 'windows', label: tr('חלונות'), icon: html`<sw-icon name="layers" size=${13}></sw-icon>`, count: this.windows?.length, attrs: { 'data-mode-windows': '' } },
          ]}
          @change=${(e: CustomEvent<ChipChoiceChange>) => { e.stopPropagation(); this.setMode(e.detail.value as 'raw' | 'windows'); }}></sw-chip-choice>
        ${active.length
          ? html`<span class="active" data-active-filters>
              ${active.map((f) => html`<button type="button" class="fchip" data-active-filter=${f.key} aria-label=${tr('הסר מסנן: {label}', { label: f.label })} @click=${f.clear}><span>${f.label}</span><sw-icon name="close" size=${12}></sw-icon></button>`)}
              <button type="button" class="reset" data-filter-reset @click=${() => this.resetFilters()}>${tr('איפוס')}</button>
            </span>`
          : nothing}
        <sw-button class="ackall" size="sm" icon="check" ?disabled=${!unacked || this.busy} data-ack-all title=${tr('מסמן כטופלו את כל האירועים ברשימה שעדיין לבדיקה (לפי הסינון הנוכחי)')} @click=${() => this.ackAll()}>${tr('סמן הכול כטופל ({n})', { n: unacked })}</sw-button>
      </div>
      </div>
      ${this.renderTech(noAlerts)}
      ${this.unsupported.length ? html`<div class="banner warn" data-unsupported>${tr('המסנן אינו נתמך כאן, לא "אין תוצאות":')} ${this.unsupported.map((u) => u.reason).join(' · ')}</div>` : nothing}
      ${this.error ? html`<div class="banner warn" role="alert">${this.error}</div>` : nothing}
      ${this.mode !== 'windows' && this.events.length >= EVENTS_LIMIT
        ? html`<div class="banner" data-events-capped><sw-icon name="info" size=${14}></sw-icon><span>${tr('מוצגים {n} האירועים האחרונים בלבד. צמצמו את הסינון או את טווח הימים כדי לראות אירועים מוקדמים יותר; "סמן הכול כטופל" חל רק על המוצגים.', { n: EVENTS_LIMIT })}</span></div>`
        : nothing}
      <div class="stage ${(ev || (this.mode === 'windows' && this.selectedWindow)) && this.dock ? 'docked' : ''}">
        ${this.mode === 'windows'
          ? this.windows === null || (this.windowsBusy && !this.windows.length)
            ? html`<sw-state-panel state="loading"></sw-state-panel>`
            : this.windows.length
              ? html`<div class="banner" style="margin-block-end:8px"><sw-icon name="info" size=${14}></sw-icon><span>${tr('{what} הופכות לחלון אירוע אחד (מרווח עד {n} דק׳). האירועים המקוריים נשמרים לצפייה.', { what: this.windowBy === 'camera' ? tr('התראות סמוכות באותה מצלמה') : this.windowBy === 'all' ? tr('התראות סמוכות מכל המצלמות') : this.windowBy === 'zone' ? tr('התראות סמוכות באותו חדר') : tr('התראות סמוכות באותה קומה'), n: Math.round(this.windowGap / 60) })}</span><span class="grow"></span>
                  <sw-chip icon="target" ?selected=${this.spotlightOnly} data-window-spotlight-only count=${this.spotlightCount} @click=${() => { this.spotlightOnly = !this.spotlightOnly; void this.loadWindows(); }}>${tr('זרקורים')}</sw-chip>
                  <sw-field><select aria-label=${tr('קיבוץ')} data-window-by @change=${(e: Event) => { this.windowBy = (e.target as HTMLSelectElement).value as WindowGroup; void this.loadWindows(); }}>${(Object.keys(WINDOW_GROUP_LABEL) as WindowGroup[]).map((k) => html`<option value=${k} ?selected=${this.windowBy === k}>${WINDOW_GROUP_LABEL[k]}</option>`)}</select></sw-field>
                  <sw-field><select aria-label=${tr('מרווח קיבוץ')} data-window-gap @change=${(e: Event) => { this.windowGap = Number((e.target as HTMLSelectElement).value); void this.loadWindows(); }}>${[60, 180, 300, 600, 900, 1800, 3600].map((g) => html`<option value=${g} ?selected=${this.windowGap === g}>${tr('{n} דק׳', { n: g / 60 })}</option>`)}</select></sw-field></div>
                <sw-table .columns=${this.windowColumns} .rows=${this.windows as unknown as Record<string, unknown>[]} .selected=${this.selectedWindow} @row-select=${(e: CustomEvent<{ id: string; key?: string }>) => this.onRowSelect(e.detail)}></sw-table>`
              : this.spotlightOnly
                ? html`<sw-state-panel icon="history" state="empty" heading=${tr('אין זרקורים ביום הזה')}><div style="margin-block-start:10px"><sw-button size="sm" data-window-spotlight-off @click=${() => { this.spotlightOnly = false; void this.loadWindows(); }}>${tr('כל החלונות')}</sw-button></div></sw-state-panel>`
                : html`<sw-state-panel icon="history" state="empty" heading=${tr('אין חלונות אירוע ביום הזה')} hint=${tr('חלון נוצר מאירועים סמוכים של אותה מצלמה.')}></sw-state-panel>`
          : this.events.length
            ? html`<sw-table .columns=${this.apiColumns} .rows=${this.events as unknown as Record<string, unknown>[]} .selected=${this.selected} @row-hover=${(e: CustomEvent<{ id: string; clientX: number; clientY: number; pointerType?: string }>) => { const ev2 = this.events?.find((x) => x.id === e.detail.id); if (ev2) this.hoverStart(ev2, e.detail); }} @row-leave=${() => this.hoverEnd()} @row-select=${(e: CustomEvent<{ id: string; key?: string }>) => this.onRowSelect(e.detail)}></sw-table>`
            : html`<sw-state-panel icon="history" state="empty" heading=${tr('אין אירועים ביום הזה')} hint=${tr('התראות מגיעות מהמקליט רק כשהטריגר מוגדר עם \'Notify Surveillance Center\'; אירועי תנועה נגזרים מקובצי ההקלטה בהפעלה ובכל 10 דקות.')}></sw-state-panel>`}
        ${this.renderRowPreview()}
        ${this.mode === 'windows' && this.selectedWindow && this.windows ? (() => { const w = this.windows.find((x) => x.id === this.selectedWindow); return w ? this.renderWindowDrawer(w) : nothing; })() : nothing}
        ${ev ? this.renderEventDrawer(ev) : nothing}
      </div>
    `;
  }

  /** EVENTS-POLISH-2331: the event's panel. The panel is as tall as the list's own box (the viewport's remaining height), its body
   * scrolls by itself and the actions sit in its footer, always in view; a phone gets a full-screen modal sheet with the actions in a
   * bottom bar. The facts read in Hebrew; the raw values (device code, device text, time-precision tag, ids) wait behind "פרטים טכניים". */
  private renderEventDrawer(ev: VmsEvent) {
    const desc = typeof ev.details.description === 'string' ? ev.details.description.trim() : '';
    const descHe = describeDeviceText(desc);
    const kind = this.kindLabel(ev);
    const span = spanText(ev.occurred_at, ev.ended_at);
    const prec = typeof ev.details.time_precision === 'string' ? ev.details.time_precision : '';
    const devTime = typeof ev.details.device_time === 'string' ? ev.details.device_time : '';
    const coalesced = typeof ev.details.coalesced === 'number' ? ev.details.coalesced : 0;
    return html`<sw-drawer open class="evdrawer" ?modal=${this.narrow} heading=${kind} subheading=${`${this.camLabel(ev)} · ${this.fmt(ev.occurred_at)} · ${this.ago(ev.occurred_at)}`} @close=${() => this.closeDrawer()}>
              <div class="chips" slot="sub" data-event-chips>
                ${sevBadge(ev.severity)}
                <sw-badge kind=${ev.acked_at ? 'live' : 'neutral'} label=${ev.acked_at ? tr('טופל') : tr('ממתין לטיפול')}></sw-badge>
              </div>
              <div class="big">
                ${this.player?.eventId === ev.id && this.player.session
                  ? html`<sw-live-player .wsUrl=${playbackWsUrl(this.player.session)} mode="mse" .retry=${false}></sw-live-player>`
                  : ev.thumbnail === 'ready'
                    ? html`<img src=${thumbnailUrl(ev.id, this.thumbVersion.get(ev.id) ?? 0)} alt=${tr('תמונת האירוע מההקלטה')} />`
                    : html`<div class="hint">${!ev.camera_id ? tr('אירוע ללא מצלמה') : ev.thumbnail === 'unavailable' ? tr('אין פריים זמין בהקלטה בזמן האירוע') : this.player?.eventId === ev.id ? tr('פותח את ההקלטה…') : tr('מכין תמונה מההקלטה…')}</div>`}
                ${this.player?.eventId === ev.id && this.player.error ? html`<div class="err">${this.player.error}</div>` : nothing}
              </div>
              <dl class="r5-facts">
                <div class="wide"><dt>${tr('זמן אירוע')}</dt><dd><span class="ltr">${this.fmtDate(ev.occurred_at)} ${this.fmt(ev.occurred_at)}</span>${ev.ended_at ? html` ${tr('עד')} <span class="ltr">${this.fmt(ev.ended_at)}</span>` : nothing}${span ? html` <span class="r5-sub">· ${span}</span>` : nothing}</dd></div>
                <div><dt>${tr('מצלמה')}</dt><dd>${this.camLabel(ev)}</dd></div>
                <div><dt>${tr('מקור')}</dt><dd>${SOURCE_WORDS[ev.source] ?? ev.source}</dd></div>
                <div><dt>${tr('ודאות')}</dt><dd>${ev.confidence === 'measured' ? tr('נמדד במכשיר') : tr('נגזר מההקלטה')}</dd></div>
                <div><dt>${tr('חזרות')}</dt><dd>${ev.count} · ${ev.state === 'active' ? tr('פעיל') : ev.state === 'inactive' ? tr('הסתיים') : '—'}</dd></div>
                <div class="wide"><dt>${tr('טיפול')}</dt><dd>${ev.acked_at ? html`${tr('טופל')}${ev.acked_by_username ? ` ${tr('בידי {name}', { name: ev.acked_by_username })}` : ''} · <span class="ltr">${this.fmt(ev.acked_at)}</span>` : tr('ממתין לטיפול')}</dd></div>
                ${descHe && descHe !== /* i18n-keep: compared with the server's default description */ `התראת ${kind}` ? html`<div class="wide"><dt>${tr('תיאור')}</dt><dd>${descHe}</dd></div>` : nothing}
                ${typeof ev.details.seconds === 'number' ? html`<div><dt>${tr('משך ההקלטה')}</dt><dd>${tr('{n} שנ׳', { n: String(ev.details.seconds) })}</dd></div>` : nothing}
              </dl>
              <details class="tech evtech" data-event-tech>
                <summary><sw-icon name="info" size=${14}></sw-icon><span>${tr('פרטים טכניים')}</span><sw-icon class="chev" name="chevron" size=${14}></sw-icon></summary>
                <dl class="kv">
                  <dt>${tr('קוד המכשיר')}</dt><dd class="ltr">${ev.raw_type}</dd>
                  ${desc ? html`<dt>${tr('טקסט המכשיר')}</dt><dd class="ltr">${desc}</dd>` : nothing}
                  ${prec ? html`<dt>${tr('דיוק הזמן')}</dt><dd>${precisionLabel(prec) ?? ''} <span class="ltr mono">${prec}</span></dd>` : nothing}
                  ${devTime ? html`<dt>${tr('שעון המכשיר')}</dt><dd class="ltr mono">${devTime}</dd>` : nothing}
                  <dt>${tr('נקלט')}</dt><dd><span class="ltr">${this.fmtDate(ev.received_at)} ${this.fmt(ev.received_at)}</span></dd>
                  <dt>${tr('מקור (מפתח)')}</dt><dd class="ltr mono">${ev.source} · ${ev.confidence}</dd>
                  ${ev.recorder_id ? html`<dt>${tr('מקליט')}</dt><dd class="ltr mono">${ev.recorder_id}${ev.channel ? ` · ch ${ev.channel}` : ''}</dd>` : nothing}
                  ${coalesced ? html`<dt>${tr('אוחדו')}</dt><dd>${tr('{n} התראות קודמות', { n: coalesced })}</dd>` : nothing}
                  <dt>${tr('מזהה')}</dt><dd class="ltr mono">${ev.id}</dd>
                </dl>
              </details>
              <div slot="footer" class="acts">
                <sw-button variant="primary" size="sm" ?block=${this.narrow} icon="expand" data-review @click=${() => navigate(`/investigate/events/${ev.id}`)}>${tr('סקירה מלאה')}</sw-button>
                ${ev.camera_id && mayPlay() ? html`<sw-button size="sm" ?block=${this.narrow} icon="play" data-play @click=${() => this.play(ev)}>${this.player?.eventId === ev.id ? tr('עצור') : tr('נגן כאן')}</sw-button>` : nothing}
                ${ev.camera_id && canOpen(PLAYBACK) ? html`<sw-button size="sm" ?block=${this.narrow} icon="history" data-to-recording @click=${() => navigate('/investigate/playback', { camera: ev.camera_id!, t: ev.occurred_at })}>${tr('להקלטה')}</sw-button>` : nothing}
                <sw-button variant="ghost" size="sm" ?block=${this.narrow} icon="check" data-ack ?disabled=${!!ev.acked_at || this.busy} @click=${() => this.ack(ev)}>${ev.acked_at ? tr('טופל') : tr('סמן טופל')}</sw-button>
                ${this.renderKeys()}
              </div>
            </sw-drawer>`;
  }

  /** The keyboard's reminder at the footer's end: desktop / tablet only (a phone has no keys, the sheet is modal there). */
  private renderKeys() {
    if (this.narrow) return nothing;
    return html`<span class="keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> ${tr('מעבר')} · <kbd>Enter</kbd> ${tr('סקירה')} · <kbd>Esc</kbd> ${tr('סגירה')}</span>`;
  }

  /** The data-sources line (ingest, live updates, what each source means, which fields have data) behind one quiet summary. */
  private renderTech(noAlerts: boolean) {
    const ing = this.ingest;
    const f = this.facets;
    const missing = f ? f.unavailable_types.filter((u) => ['person', 'vehicle', 'line', 'field', 'door'].includes(u.type)) : [];
    const state = !ing ? tr('בודק את הקליטה…') : ing.connected ? tr('קליטה מחוברת') : tr('קליטה מנותקת');
    return html`<details class="tech" data-tech-details ?open=${this.techOpen} @toggle=${(e: Event) => this.onTechToggle((e.target as HTMLDetailsElement).open)}>
      <summary>
        <span class="dot ${ing?.connected ? 'on' : ''}" aria-hidden="true"></span>
        <span data-ingest-line title=${ing?.last_error ?? ''}>${state}</span>
        <span class="sub">· ${tr('עדכונים חיים {state}', { state: this.live ? tr('פעילים') : tr('מתחברים…') })}</span>
        ${noAlerts ? html`<span class="warnnote" data-no-alerts-flag><sw-icon name="warning" size=${13}></sw-icon>${tr('המקליט לא שולח התראות')}</span>` : nothing}
        <span class="grow"></span>
        <span class="sub">${tr('פרטים טכניים')}</span>
        <sw-icon class="chev" name="chevron" size=${14}></sw-icon>
      </summary>
      <div class="techbody">
        <div>${tr('קליטה מהמקליט:')} ${ing ? (ing.connected ? tr('מחובר') : `${tr('מנותק')}${ing.last_error ? ` (${ingestReason(ing.last_error)})` : ''}`) : '—'}${ing?.last_heartbeat_at ? ` · ${tr('פעימה אחרונה {time}', { time: this.fmt(ing.last_heartbeat_at) })}` : ''} · ${tr('עדכונים חיים:')} ${this.live ? tr('פעיל') : tr('מתחבר…')} · ${tr('אזור זמן')} <span class="ltr">${this.tz}</span></div>
        <div>${tr('אירועים "נגזר מהקלטה" הם עדות מקובץ ההקלטה, לא התראה שנמדדה במכשיר.')}</div>
        ${noAlerts ? html`<div data-no-alerts class="warntext">${tr('המקליט לא שלח התראות ב־{n} הימים האחרונים. כדי לקבל אותן: במקליט, בהגדרות הקישור (linkage) של זיהוי התנועה, להפעיל "Notify Surveillance Center".', { n: f!.days })}</div>` : nothing}
        ${f
          ? html`<div data-facets><strong>${tr('שדות עם נתונים ({n} ימים):', { n: f.days })}</strong> ${f.types.map((t) => `${EVENT_LABEL[t.type as EventKind] ?? t.type} (${t.count})`).join(' · ') || tr('אין אירועים')} · <strong>${tr('מקורות:')}</strong> ${f.sources.map((s) => `${SOURCE_LABEL[s.source] ?? s.source} (${s.count})`).join(' · ') || '—'}
              ${missing.length ? html`<br /><strong>${tr('לא זמין:')}</strong> ${missing.map((u, i) => html`${i ? ' · ' : ''}<span title=${u.reason}>${EVENT_LABEL[u.type as EventKind] ?? u.type}</span>`)} <span class="sub">${tr('(ריחוף מסביר למה)')}</span>` : nothing}
              ${f.notes.map((n) => html`<br />${n}`)}</div>`
          : nothing}
      </div>
    </details>`;
  }

  private onTechToggle(open: boolean) {
    if (open === this.techOpen) return;
    this.techOpen = open;
    try {
      localStorage.setItem('sw.events.tech', open ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  /** The filters that differ from the screen's defaults, each with its own "remove"; empty = nothing to reset. */
  private activeFilters(): { key: string; label: string; clear: () => void }[] {
    const out: { key: string; label: string; clear: () => void }[] = [];
    const reload = () => void this.load();
    const today = dateInZone(new Date(), this.tz);
    if (this.q.trim()) out.push({ key: 'q', label: `"${this.q.trim()}"`, clear: () => { this.q = ''; reload(); } });
    if (this.recorderId) out.push({ key: 'recorder', label: this.recorders.find((r) => r.id === this.recorderId)?.name ?? vt('videoCopy.recorder'), clear: () => { this.recorderId = ''; reload(); } });
    if (this.cameraId) out.push({ key: 'camera', label: this.cams?.find((c) => c.id === this.cameraId)?.name ?? tr('מצלמה'), clear: () => { this.cameraId = ''; reload(); } });
    if (this.type) out.push({ key: 'type', label: EVENT_LABEL[this.type as EventKind] ?? this.type, clear: () => { this.type = ''; reload(); } });
    if (this.date && this.date !== today) out.push({ key: 'date', label: tr('עד {date}', { date: this.date.split('-').reverse().join('.') }), clear: () => { this.date = today; reload(); } });
    if (this.rangeDays > 1) out.push({ key: 'range', label: tr('{n} ימים', { n: this.rangeDays }), clear: () => this.setRange(1) });
    if (this.placeFloor) out.push({ key: 'floor', label: this.facetFloors.find((fl) => fl.id === this.placeFloor)?.name ?? tr('מקום'), clear: () => { this.placeFloor = ''; this.placeZone = ''; reload(); } });
    if (this.placeZone) out.push({ key: 'zone', label: this.facetFloors.flatMap((fl) => fl.zones).find((z) => z.id === this.placeZone)?.name ?? tr('אזור'), clear: () => { this.placeZone = ''; reload(); } });
    if (this.source) out.push({ key: 'source', label: SOURCE_LABEL[this.source] ?? this.source, clear: () => { this.source = ''; reload(); } });
    return out;
  }

  private resetFilters() {
    this.q = '';
    this.recorderId = '';
    this.cameraId = '';
    this.type = '';
    this.date = dateInZone(new Date(), this.tz);
    this.rangeDays = 1;
    this.placeFloor = '';
    this.placeZone = '';
    this.source = '';
    this.filter = 'all';
    void this.load();
  }

  private renderDemo() {
    const rows = demoEvents.filter((e) => this.filter === 'all' || !e.acked);
    const ev = demoEvents.find((e) => e.id === this.selected);
    return html`
      <div class="filters">
        <sw-field><select aria-label=${tr('אתר')}><option>${tr('כל האתרים')}</option><option>${tr('אתר הדגמה')}</option></select></sw-field>
        <sw-field><select aria-label=${tr('מצלמה')}><option>${tr('כל המצלמות')}</option></select></sw-field>
        <sw-field><select aria-label=${tr('סוג')}><option>${tr('כל סוגי האירועים')}</option><option>${tr('אדם')}</option><option>${tr('רכב')}</option><option>${tr('תנועה')}</option><option>${tr('ניתוק')}</option></select></sw-field>
        <sw-field><input type="date" lang=${dateInputLang()} value="2026-09-14" data-ltr aria-label=${tr('תאריך')} /></sw-field>
        <span class="grow"></span>
        <sw-chip ?selected=${this.filter === 'all'} @click=${() => (this.filter = 'all')} count=${demoEvents.length}>${tr('הכל')}</sw-chip>
        <sw-chip ?selected=${this.filter === 'unacked'} @click=${() => (this.filter = 'unacked')} count=${demoEvents.filter((e) => !e.acked).length}>${tr('ללא טיפול')}</sw-chip>
      </div>
      <div class="stage">
        <sw-table .columns=${this.columns} .rows=${rows} .selected=${this.selected} @row-select=${(e: CustomEvent<{ id: string }>) => (this.selected = e.detail.id)}></sw-table>
        ${ev
          ? html`<sw-drawer open class="evdrawer" ?modal=${this.narrow} heading=${eventTypeLabel[ev.type]} subheading=${`${ev.camera} · ${ev.time}`} @close=${() => (this.selected = null)}>
              <div class="preview">${ev.type === 'offline' || ev.type === 'door' ? tr('אין תמונה לאירוע זה') : html`<sw-scene kind=${(SCENE[ev.camera] ?? 'lobby') as 'lobby'}></sw-scene><span class="demo">${tr('דמו · תמונת אירוע מהמקליט (T044)')}</span>`}</div>
              <dl class="r5-facts">
                <div><dt>${tr('זמן אירוע')}</dt><dd>${ev.time} <span class="r5-sub">· ${tr('נקלט +1.2s')}</span></dd></div>
                <div><dt>${tr('טיפול')}</dt><dd>${ev.acked ? tr('טופל בידי יוני, 09:50') : tr('ממתין')}</dd></div>
                <div><dt>${tr('קומה')}</dt><dd>${ev.floor}</dd></div>
                <div><dt>${tr('כיסוי הקלטה')}</dt><dd>${ev.type === 'offline' ? tr('אין') : tr('קיים · 10 שנ׳ לפני/אחרי')}</dd></div>
                <div class="wide"><dt>${tr('מקור')}</dt><dd>${DEMO_SOURCE_WORDS[ev.source] ?? ev.source} · raw: <span class="ltr">${ev.type}</span></dd></div>
              </dl>
              <div slot="footer" class="acts">
                <a href="#/investigate/playback"><sw-button variant="primary" size="sm" icon="history">${tr('להקלטה')}</sw-button></a>
                <a href="#/investigate/floors/f0/history"><sw-button size="sm" icon="map">${tr('במפה')}</sw-button></a>
                <sw-button variant="ghost" size="sm" icon="check" ?disabled=${ev.acked}>${tr('סמן טופל')}</sw-button>
              </div>
            </sw-drawer>`
          : ''}
      </div>
    `;
  }

  render() {
    const api = isApi();
    return html`
      <sw-page heading=${tr('מרכז אירועים')} subheading=${api ? tr('חיפוש, סינון וסקירה של אירועי המצלמות והחיישנים') : tr('חיפוש, סינון וסקירה של כל האירועים · מקור וזמן קליטה נשמרים · נתוני הדגמה')}>
        ${api ? nothing : html`<sw-button slot="actions" icon="download">${tr('ייצוא')}</sw-button>`}
        ${api ? this.renderApi() : this.renderDemo()}
      </sw-page>
    `;
  }
}
