import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { subscribeClock } from '../api/clock-ticker';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { keyed } from 'lit/directives/keyed.js';
import './automation-editors';
import '../components/sw-dialog';
import '../components/sw-page';
import '../components/sw-segmented';
import '../components/sw-tabs';
import type { TabItem } from '../components/sw-tabs';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-automation-card';
import '../components/sw-automation-row';
import '../components/sw-pager';
import { ReadBack } from '../components/read-back';
import { AUTOMATIONS_VIEW_DEFAULT, PAGE_SIZE_DEFAULT, clampPage, fittedPageSize, loadScreenDisplay, measureFitItems, pageCount, pageSlice, type AutomationsView } from '../api/screen-display';
import { LongListsController, perPageFor } from '../api/long-lists';
import { pl } from '../i18n/polish';
import './automation-drawer';
import './scenes-panel';
import './scripts-panel';
import './scenarios-panel';
import { aIcon } from '../components/automation-icons';
import { automationsStyles } from '../styles/automations-glass';
import { mediaPageStyles, measureHeaderBar } from '../styles/media-page';
import { autoApi, autoNow, autoReady, demoControl, demoLoading } from '../api/automations-demo';
import { applyAutomationsGlass } from '../styles/glass';
import { isApi } from '../api/session';
import { conflictSummary, extFlags } from '../api/automations-ext';
import { subscribeHa } from '../api/ha';
import { getScheduleStatus } from '../api/schedules';
import { scenariosStatus, type ScenariosStatus } from '../api/scenarios';
import { sct } from '../i18n/scenarios';
import type { KavarnitSegments } from '../shell/nav';
import { bidi } from '../i18n/bidi';
import { tr } from '../i18n/msg/devices';
import { decodeSegment, onRouteChange, navigate, pushRoute, replaceRoute, type RouteState } from '../router';
import { registerScreenEdit } from '../shell/screen-edit';
import {
  deleteMany, mapAutomationError, needsConfirmation, restoreMany, toggleAutomation, visibleKinds,
  type AnyDraft, type AutomationsStatus, type Item, type ItemDetail, type ItemKind, type ScriptDraft,
} from '../api/automations';
import {
  BASE, NO_FILTERS, STATE_FILTERS_OF, withConflicts, applyFilters, banners, countsOf, confirmLine, editPath, editTarget, filtersActive, filtersFromParams, filtersToParams, floorOptions, hiddenScenes, itemPath,
  neverSynced, newButton, newPath, offersEnableNow, parseAutomationsRoute, screenKind, segmentOf, segmentOfKind, stateCounts, trashPath, SEGMENTS,
  type AutomationsRoute, type ListFilters, type Segment, type StateFilter,
} from './automations-logic';
import type { DrawerResult } from './automation-drawer';
import type { AutomationDrawer } from './automation-drawer';
import type { CardAction } from '../components/sw-automation-card';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { chipSelected, chipSelectedCheck } from '../styles/chip-selected';

/** 0.1.154: the schedules screen, the first segment of "קברניט" (its address is unchanged). */
const SCHEDULES_PATH = '/devices/schedules';
/** POLISH-295 / POLISH2-295 (owner feedback 2026-10-25): this browser's choice of rows or the cards with their explanatory sentence, kept
 * the way the schedules keep theirs (JSON in localStorage, the view switch at the end of the title row); without a choice the
 * installation's default (`ui.automations_view`, הגדרות › אוטומציות; rows unless changed). */
const VIEW_KEY = 'sw.automations.view';
type AutoView = AutomationsView;
const VIEWS: AutoView[] = ['rows', 'cards'];
const VIEW_ICON: Record<AutoView, 'rows' | 'grid'> = { rows: 'rows', cards: 'grid' };
const VIEW_LABEL: Record<AutoView, () => string> = { rows: () => pl('rows'), cards: () => tr('כרטיסים') };
const parseView = (v: unknown): AutoView | null => (v === 'rows' || v === 'cards' ? v : null);
/** The stored choice, read as JSON (the way it is written) or raw (the first POLISH-295 build wrote it raw); null when none. */
function readView(): AutoView | null {
  try {
    const raw = localStorage.getItem(VIEW_KEY);
    if (!raw) return null;
    try {
      return parseView(JSON.parse(raw)) ?? parseView(raw);
    } catch {
      return parseView(raw);
    }
  } catch {
    return null;
  }
}
function writeView(v: AutoView) {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(v));
  } catch {
    /* storage unavailable: the choice lasts for this page */
  }
}

/** FIX-FE2-2570 (VD2-05): `warn` = the outcome of a run is not known (amber, never "failed"). */
interface Note { text: string; tone: 'ok' | 'error' | 'warn'; action?: { label: string; run: () => void } }
/** AUTOMATION-HA2612-2590: what a bulk delete did - the items it skipped are listed with their reason (never silently), and what it moved
 * to the recycle bin can be brought back from the same report. */
interface BulkReport { done: number; skipped: Array<{ name: string; message: string }>; trashed: Array<{ trash_id: string; name: string }> }
const pickKey = (i: Pick<Item, 'kind' | 'id'>) => `${i.kind}:${i.id}`;
/** Names per page in the bulk dialogs (the sizes of the paged settings-card lists, sw-legacy-import: 8 wide, 5 on a phone). */
const BULK_PAGE_WIDE = 8;
const BULK_PAGE_PHONE = 5;

/**
 * CR-017 "אוטומציות": the third tab of the home area (`#/devices/automations`, mockup `docs/design/mockups/automations/index.html`, always the glass
 * style of the multimedia area, light or dark by `devices.scheme`). One screen, three kinds in a segmented control (אוטומציות · סצנות · סקריפטים):
 * a large title, the floors as chips, the state filter (פעילות · כבויות · רגישות · דורשות תשומת לב) and the search, and "+ חדש". The phone folds the state
 * filter behind "סינון" or keeps its row, by the owner's setting `automations.phone_filter`; the sensitive chip is amber or red by
 * `automations.sensitive_chip`. Automations are `<automation-card>`s (the whole card opens the detail drawer, `<automation-drawer>`); scenes are
 * `<scenes-panel>`; scripts are `<scripts-panel>`. The builder is S4's `<automation-builder>` (the routes `.../<id>/edit` and `.../new/edit`, mounted by
 * the shell). The screen reads the address (filters, the open drawer, its view), loads through the typed client (`autoApi()`), refreshes on the push frame
 * `automations_changed`, and draws every state: loading, empty, no match, error, forbidden, switched off, not configured, offline / stale, view-only.
 * It names no product and carries no hint paragraph; the trash is in the user menu ("סל מחזור").
 */
@customElement('devices-automations')
export class DevicesAutomations extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** 0.1.154: the segments of "קברניט" this user is offered (set by the shell); the schedules segment is the first button of the strip. */
  @property({ attribute: false }) kavarnit: KavarnitSegments = { schedules: true, automations: true };
  @state() private schedCount: number | null = null;
  /** XSCENARIO109-295: cross-module scenarios, a block family of this area (owner Q1 = 276 b); null = no server answer / not offered. */
  @state() private scen: ScenariosStatus | null = null;
  /** The address is `.../automations/scenarios[/<id>]`: the scenarios panel replaces the body (its own routes, never the HA automation path). */
  @state() private scenView = false;
  @state() private scenId = '';
  @state() private status: AutomationsStatus | null = null;
  @state() private items: Item[] | null = null;
  @state() private failed = '';
  @state() private noPerm = false;
  @state() private filters: ListFilters = { ...NO_FILTERS };
  @state() private route: AutomationsRoute = parseAutomationsRoute(['devices', 'automations'], new URLSearchParams());
  @state() private compactHeader = false;
  @state() private phone = window.matchMedia('(max-width: 767px)').matches;
  @state() private filtersOpen = false;
  @state() private note: Note | null = null;
  @state() private toggling = new Set<string>();
  @state() private confirm: { item: Item; op: 'enable' } | null = null;
  @state() private whenOpen = false;
  @state() private drawerUsed = false;
  @state() private fieldScripts: ReadonlySet<string> = new Set();
  @state() private now: Date = new Date();
  @state() private cardAction = '';
  /** AUTOMATION-HA2612-2590: picking automations for "מחק נבחרים" (the toolbar's selection bar replaces the search and "+ חדש"). */
  @state() private selecting = false;
  @state() private picked: ReadonlyMap<string, Item> = new Map();
  @state() private bulkAsk = false;
  @state() private bulkBusy = false;
  @state() private bulkReport: BulkReport | null = null;
  /** The page of the names list in the bulk dialog on screen (the list is paged, never scrolled). */
  @state() private bulkPage = 1;
  /** The automations of the page on screen (what "בחר הכל בעמוד" picks); written while the list draws, read on a press. */
  private pageItems: Item[] = [];
  /** The raw query of the address (the editor route reads `kind` / `template` from it). */
  @state() private rawParams = new URLSearchParams();
  /** A gallery template the editor route named (`?template= `): its draft once loaded, null while loading or when unknown. */
  @state() private tplDraft: { id: string; draft: AnyDraft | null; done: boolean } | null = null;
  /** POLISH-295: rows or cards, the rows per page (ui.page_size.automations*) and the page shown (control screens never scroll). */
  @state() private view: AutoView = readView() ?? AUTOMATIONS_VIEW_DEFAULT;
  /** POLISH2-295: the rows and the cards have their own page sizes (ui.page_size.automations* / automations_cards*). */
  @state() private perPage = { rows: PAGE_SIZE_DEFAULT.automations, cards: PAGE_SIZE_DEFAULT.automations_cards };
  @state() private page = 1;
  /** NOSCROLL-295: the automations that fit the screen's height (null: not measured); the page size setting stays the maximum. */
  @state() private fitRows: number | null = null;
  private rowShown = false;
  /** PAGING-SETTING-2439 (owner round 32, Q-SYS-5): the installation's long-lists setting - pages (the default) or every item drawn, the
   * screen's own scroller scrolling (api/long-lists.ts). A change starts again at page 1 and measures the fit anew. */
  private lists = new LongListsController(this, () => {
    this.page = 1;
    this.fitRows = null;
  });

  private phoneMq = window.matchMedia('(max-width: 767px)');
  private onPhone = () => (this.phone = this.phoneMq.matches);
  private offRoute: (() => void) | null = null;
  private offPush: (() => void) | null = null;
  private offClock: (() => void) | null = null;
  private offEdit: (() => void) | null = null;
  private noteTimer = 0;
  private urlTimer = 0;
  private pushTimer = 0;
  private lastWritten = '';
  private fieldsFor = '';

  static styles = [bubbleChrome, ...automationsStyles, mediaPageStyles, css`
    /* PAGING-SETTING-2439 (owner round 32, Q-SYS-4 a: the page itself never moves): with the long lists set to scroll (הגדרות › כללי) the
       screen keeps its box on a desktop - the title, the chips, the toolbar and the banner stay - and only the list panel (.lwrap) scrolls */
    @media (min-width: 1024px) {
      :host([data-list-panel]) {
        overflow: hidden;
      }
      :host([data-list-panel]) sw-page.page {
        block-size: 100%;
        min-block-size: 0;
      }
      :host([data-list-panel]) .lwrap {
        flex: 1 1 auto;
        min-block-size: 0;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }
    }
    /* ACCESS-NAMES-AUTOMATIONS-2780: the sentence under a state's title (what will happen, not only what is) */
    .statebox p {
      margin: 0;
      max-inline-size: 40ch;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-md);
      text-wrap: balance;
    }
    /* FIX2200: the pager's keys meet the touch dial in the bubble skin (30x30 in the 2.20.0 bubble guard) */
    :host([data-skin='bubble']) sw-pager {
      --sw-ctl-h-md: var(--sw-touch-desktop);
    }
    /* AUDIT30-I3 (owner Q9 option a): dialogs are opaque (was the media sheet surface and its blur) */
    sw-dialog {
      --sw-surface: var(--sw-surface-solid);
      --sw-glass-blur: none;
    }
    /* AUDIT30-I4 (#6, #8): the page frame is the product's <sw-page>; the floor chips and the toolbar are the first rows of its body */
    sw-page.page {
      padding-block-start: var(--sw-s-4);
      gap: var(--sw-s-3);
    }
    .dh {
      position: static;
      padding-block-start: 0;
    }
    .dh-row.fl {
      display: flex;
    }
    /* on a desktop the floor chips stay in the title row (sw-page's actions, as before the frame change: the list keeps its rows);
       a long floor list scrolls sideways inside its own strip */
    .dh-row.hdact {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .dh-row.hdact .rooms {
      max-inline-size: 50vw;
    }
    /* AUDIT30-I2 (#4, owner Q3 option a): the chosen floor chip is the Blue Wash pair (the shared media rule paints it --dv-text) */
    .rc[aria-pressed='true'] {
      ${chipSelected}
    }
    /* DOMUS-DEFAULT-2439: the check mark of the selected chip (hidden by the other looks of ui.chip_selected) */
    .rc[aria-pressed='true']::before {
      ${chipSelectedCheck}
    }
    /* the owner's setting automations.sensitive_chip: red instead of amber, for every chip below (custom properties inherit through the shadow roots) */
    :host([data-sens='red']) {
      --au-sens-bg: var(--dv-danger-soft);
      --au-sens-fg: var(--dv-danger);
    }
    .dh-det .grow {
      min-inline-size: 0;
    }
    .search {
      min-inline-size: 260px;
    }
    .newbtn[disabled] {
      opacity: 0.5;
    }
    /* AUTOMATION-HA2612-2590: the selection bar sits in the toolbar's line (where the search and "+ חדש" were) */
    /* "בחירה" is one icon key (named by its aria-label and tooltip): the toolbar keeps its width at every size */
    .pickbtn {
      flex: none;
      inline-size: var(--sw-s-10);
      padding: 0;
      justify-content: center;
    }
    .selbar {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
    }
    .selcount {
      font-weight: 700;
      color: var(--dv-text);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      padding-inline: var(--sw-s-1h);
    }
    /* the names in the two bulk dialogs are paged (BULK_PAGE_*, sw-pager), never scrolled: a control screen never scrolls */
    .bulklist {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1h);
    }
    .bulklist li {
      display: flex;
      flex-direction: column;
      gap: calc(var(--sw-s-1) / 2);
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
    }
    .bulklist small {
      color: var(--dv-text-2);
    }
    .cgrid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
      gap: var(--dv-gap-lg, 16px);
      align-items: stretch;
    }
    /* POLISH4-WP4 (D25): from 768 to 1199 px the cards take whole rows of three (two at 768) instead of two, a tighter gap, so the
       cards view shows more than two cards a page where the height allows (the NOSCROLL fit still counts the rows; no new scroll) */
    @media (min-width: 768px) and (max-width: 1199px) {
      .cgrid {
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 264px), 1fr));
        gap: var(--sw-s-3);
      }
    }
    /* POLISH4-WP4 (D25): below the width where the toolbar holds the kinds, the state filter, the search and "+ חדש" in one line (about
       1400 px), the state filter folds behind "סינון" as it does on a phone - by the same setting (automations.phone_filter: fold, the
       default; "rows" keeps the filter's own row) - so the header is two rows at 1024 / 1180 instead of three. The open filter takes its
       own line under the toolbar. */
    @media (min-width: 768px) and (max-width: 1399px) {
      :host([data-phone-filter='fold']) .dh-det .stf {
        display: none;
      }
      :host([data-phone-filter='fold']) .dh-det .stf[data-open] {
        display: inline-flex;
        order: 9;
      }
      :host([data-phone-filter='fold']) .dh-det .foldbtn {
        display: inline-flex;
      }
      .dh-det .search {
        min-inline-size: 200px;
      }
    }
    .tools {
      display: contents;
    }
    /* POLISH-295: the rows list (the approved preview) and its pager */
    .rlist {
      padding: 0;
      overflow: visible;
    }
    .lwrap {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
    }
    .lfoot {
      display: flex;
      justify-content: flex-end;
    }
    .foldbtn {
      display: none;
    }
    /* POLISH2-295: the view switch, as on the schedules screen */
    .vwrap {
      flex: none;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the view switch is sw-segmented (icon-only keys); its 40 / 44 px keys and the larger icon through the knobs */
    sw-segmented.views {
      --sw-seg-ico-pad: 12px;
      --sw-seg-key-min-w: 40px;
      --sw-seg-icon-size: var(--sw-fs-lg);
    }
    @media (pointer: coarse), (max-width: 1100px) {
      sw-segmented.views {
        --sw-seg-key-min-w: 44px;
      }
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-4h);
    }
    /* the note is a popover (top layer): a modal drawer or dialog is open while most notes appear, and must not dim them.
       DEVICES-POLISH-2331: the inverted-surface tokens (--sw-toast-*) instead of white literals - the same note as the undo bar */
    .toast[popover] {
      inset-block-start: auto;
      margin-block: 0;
      padding: 11px 20px 11px 16px;
      border: 1px solid color-mix(in srgb, var(--sw-toast-text) 10%, transparent);
      overflow: visible;
    }
    .toast .btn {
      min-block-size: 28px;
      padding-inline: var(--sw-s-3);
      background: color-mix(in srgb, var(--sw-toast-text) 14%, transparent);
      color: var(--sw-toast-action);
      border-color: transparent;
      box-shadow: none;
      margin-inline-start: var(--sw-s-1h);
    }
    .dlgform {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      padding-block-start: var(--sw-s-1);
    }
    /* DEVICES-POLISH-2331: the loading state has the shape of the view it waits for - the rows list (the default) or the cards -
       so nothing jumps when the list lands */
    .skl-card {
      padding: var(--sw-s-4h);
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      border-radius: var(--sw-r-2xl);
    }
    .skl-rows {
      display: flex;
      flex-direction: column;
      gap: 1px;
      padding: var(--sw-s-1h);
    }
    .skl-row {
      display: grid;
      grid-template-columns: 44px minmax(0, 1.1fr) minmax(0, 1.6fr) minmax(120px, 0.8fr);
      align-items: center;
      gap: var(--sw-s-3);
      min-block-size: 52px;
      padding-inline: var(--sw-s-3);
    }
    .skl-row .skl:first-child {
      block-size: 24px;
      border-radius: var(--sw-r-pill);
    }
    .skl-row .skl {
      block-size: 13px;
    }
    @media (max-width: 767px) {
      .skl-row {
        grid-template-columns: 44px minmax(0, 1fr) 30%;
      }
      .skl-row .skl:nth-child(3) {
        display: none;
      }
    }
    .dlgform p {
      margin: 0;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-md);
    }
    .dlgrow {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .when {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .when .btn {
      justify-content: flex-start;
      min-block-size: 52px;
      font-size: var(--sw-fs-lg);
    }
    @media (max-width: 767px) {
      .dh-row {
        grid-template-areas: 't .' 'r r';
        grid-template-columns: minmax(0, 1fr) var(--sw-float-reserve, 0px);
      }
      /* POLISH2-295: on a phone the view is one icon button in the toolbar row (no extra row on a screen that must not scroll) */
      .dh-det .vtog {
        order: 3;
        flex: none;
        inline-size: 44px;
        padding: 0;
        justify-content: center;
      }
      .dh-det {
        gap: 10px;
      }
      /* CR-CMP2-TABS-2460: the kind strip takes the first line of the phone toolbar (sw-tabs fill="phone" shares it equally) */
      .dh-det sw-tabs.kinds {
        order: 1;
      }
      .dh-det .stf {
        order: 2;
        inline-size: 100%;
      }
      .dh-det .grow {
        display: none;
      }
      .dh-det .search {
        order: 3;
        flex: 1 1 0;
        min-inline-size: 0;
      }
      .dh-det .newbtn {
        order: 3;
      }
      /* AUTOMATION-HA2612-2590: on a phone the selection keys keep their icons (named by aria-label) - the bar stays in one line */
      .dh-det .pickbtn,
      .dh-det .selbar {
        order: 3;
      }
      .dh-det .selbar {
        flex: 1 1 0;
        justify-content: flex-end;
      }
      .dh-det .selbar .lbl {
        display: none;
      }
      .dh-det .pickbtn {
        flex: none;
        inline-size: var(--sw-touch-desktop);
        padding: 0;
        justify-content: center;
      }
      :host([data-phone-filter='fold']) .stf {
        display: none;
      }
      :host([data-phone-filter='fold']) .stf[data-open] {
        display: inline-flex;
      }
      :host([data-phone-filter='fold']) .foldbtn {
        display: inline-flex;
        order: 3;
      }
      /* the strip stays one line and scrolls sideways (CR-CMP2-SEGMENTED-C-2450: sw-segmented keeps its keys on the line) */
      .dh-det .stf {
        overflow-x: auto;
        scrollbar-width: none;
        justify-content: flex-start;
        --sw-seg-wrap: nowrap;
      }
      .dh-det .stf::-webkit-scrollbar {
        display: none;
      }
    }
  `];

  // ------------------------------------------------------------------------------------------------ lifecycle

  connectedCallback() {
    super.connectedCallback();
    applyAutomationsGlass(this);
    this.phoneMq.addEventListener('change', this.onPhone);
    window.addEventListener('resize', this.onResize);
    this.addEventListener('scroll', this.onScroll, { passive: true });
    this.offEdit = registerScreenEdit({ id: 'automations-trash', label: tr('סל מחזור'), icon: 'trash', can: () => !!(this.status?.can.manage || this.status?.can.scene_manage || this.status?.can.script_manage), run: () => pushRoute(trashPath()) });
    this.offRoute = onRouteChange((r) => this.onRoute(r));
    // POLISH2-295: the installation's default view (when this browser has not chosen) and the rows per page
    const storedView = readView();
    void loadScreenDisplay().then((d) => {
      this.perPage = { rows: d.pageSize.automations, cards: d.pageSize.automations_cards };
      if (!storedView) this.view = d.automationsView;
    });
    void this.load();
    // CLOCK-293: "next run" / "last run" labels age while the page stays open (the demo clock is fixed and is read through autoNow)
    this.offClock = subscribeClock(() => (this.now = autoNow()));
    if (isApi()) {
      this.offPush = subscribeHa((m) => {
        if (m.type !== 'automations_changed') return;
        window.clearTimeout(this.pushTimer);
        this.pushTimer = window.setTimeout(() => void this.refresh(), 500);
      });
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.phoneMq.removeEventListener('change', this.onPhone);
    window.removeEventListener('resize', this.onResize);
    this.removeEventListener('scroll', this.onScroll);
    this.offRoute?.();
    this.offPush?.();
    this.offClock?.();
    this.offClock = null;
    this.offEdit?.();
    window.clearTimeout(this.noteTimer);
    window.clearTimeout(this.urlTimer);
    window.clearTimeout(this.pushTimer);
  }

  /** PAGING-SETTING-2439: the list panel scrolls, not the screen (the lists scroll; the automations and scripts lists). */
  protected willUpdate() {
    if (this.back.shown !== this.rowShown) { // the "sent, but not confirmed" row takes its height from the list
      this.rowShown = this.back.shown;
      this.fitRows = null;
    }
    const seg = this.scenView ? '' : this.segment();
    // AUTOMATION-HA2612-2590: picking belongs to the automations list; another kind, the scenarios, the drawer or the editor end it
    if (this.selecting && (seg !== 'automations' || !!this.route.id || this.route.trash || this.route.edit)) this.endSelect();
    this.toggleAttribute('data-list-panel', !this.lists.paged && (seg === 'automations' || seg === 'scripts') && !!this.items?.length);
  }

  protected updated(c: PropertyValues) {
    measureHeaderBar(this.renderRoot, this.phone);
    this.measureFit();
    const t = this.renderRoot.querySelector<HTMLElement>('.toast[popover]');
    if (t) {
      try { if (!t.matches(':popover-open')) t.showPopover(); } catch { /* no popover support: the note stays in the page */ }
    }
    if (c.has('status') && this.status) {
      this.setAttribute('data-phone-filter', this.status.ui.phone_filter === 'rows' ? 'rows' : 'fold');
      this.setAttribute('data-sens', this.status.ui.sensitive_chip === 'red' ? 'red' : 'amber');
    }
  }

  /** NOSCROLL-295 (the FIX2200 mechanism of the schedules list): the automations that fit between the top of the list and the bottom of
   * the screen, less the pager's band, in the rows and the cards views alike (a grid takes whole rows of cards). */
  private measureFit(): void {
    if (!this.lists.paged) return; // PAGING-SETTING-2439: every item is drawn, nothing to fit
    const seg = this.scenView ? '' : this.segment();
    const scripts = seg === 'scripts' ? this.renderRoot.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('scripts-panel') : null;
    const list = seg === 'automations' ? this.renderRoot.querySelector<HTMLElement>('[data-auto-grid]') : null;
    // the rows / cards (and the scripts panel) are elements of their own: measure once they have drawn
    const kids = scripts ? [scripts] : list ? ([...list.children].slice(0, 2) as unknown as { updateComplete?: Promise<unknown> }[]) : [];
    if (!kids.length) return;
    const row = this.renderRoot.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('[data-unverified]');
    void Promise.all([...kids, row].map((k) => k?.updateComplete)).then(() => {
      const target = scripts ? scripts.shadowRoot?.querySelector<HTMLElement>('[data-scripts-panel]') ?? null : list;
      if (!target?.isConnected) return;
      const fit = measureFitItems({ host: this, list: target, itemSelector: scripts ? ':scope > *' : ':scope > automation-row, :scope > automation-card', pager: this.renderRoot.querySelector<HTMLElement>('[data-auto-pager]'), padded: [this.renderRoot.querySelector<HTMLElement>('.page')] });
      if (fit !== null && (this.fitRows === null || fit < this.fitRows)) this.fitRows = fit; // only ever smaller until a reset (no oscillation)
    });
  }

  private onResize = () => {
    this.fitRows = null;
    this.requestUpdate();
  };

  private onScroll = () => {
    const compact = this.scrollTop > 40;
    if (compact !== this.compactHeader) this.compactHeader = compact;
  };

  // ------------------------------------------------------------------------------------------------ routing

  private onRoute(r: RouteState) {
    if (r.segments[0] !== 'devices' || r.segments[1] !== 'automations') return;
    const scen = r.segments[2] === 'scenarios';
    this.scenView = scen;
    this.scenId = scen ? decodeSegment(r.segments[3] ?? '') : ''; // FIX-FE-2570 (FE-05): a broken `%` link must not throw
    const next = parseAutomationsRoute(scen ? ['devices', 'automations'] : r.segments, r.params);
    const incoming = r.params.toString();
    if (incoming !== this.lastWritten) {
      const f = filtersFromParams(r.params);
      this.filters = f;
      this.lastWritten = incoming;
    }
    this.route = next;
    this.rawParams = new URLSearchParams(r.params);
    this.cardAction = r.params.get('do') ?? '';
    const et = editTarget(next, r.params);
    if (et?.template && this.tplDraft?.id !== et.template) void this.loadTemplate(et.template);
    if (next.id || next.trash) this.drawerUsed = true;
  }

  private segment(): Segment {
    const kinds = this.status ? visibleKinds(this.status) : [];
    const want = segmentOf(this.route.segment);
    return kinds.length && !kinds.includes(want.kind) ? segmentOfKind(kinds[0]).id : this.route.segment;
  }

  private extra(): Record<string, string> {
    const r = this.route;
    return { view: r.view === 'detail' ? '' : r.view, run: r.run };
  }
  private params(extra: Record<string, string> = this.extra()): URLSearchParams {
    return filtersToParams(this.filters, extra);
  }
  private hrefOf(segment: Segment, id: string, extra: Record<string, string> = {}): string {
    const q = filtersToParams(this.filters, extra).toString();
    return `#${itemPath(segment, id)}${q ? `?${q}` : ''}`;
  }
  private go(path: string, extra: Record<string, string> = {}) {
    const p = filtersToParams(this.filters, extra);
    this.lastWritten = p.toString();
    pushRoute(path, p);
  }
  private syncUrl(delay = 0) {
    window.clearTimeout(this.urlTimer);
    this.urlTimer = window.setTimeout(() => {
      const p = this.params();
      this.lastWritten = p.toString();
      replaceRoute(this.route.trash ? trashPath() : itemPath(this.route.segment, this.route.id), p);
    }, delay);
  }
  private setFilter(patch: Partial<ListFilters>, delay = 0) {
    this.filters = { ...this.filters, ...patch };
    this.page = 1;
    this.syncUrl(delay);
  }
  private setSegment(s: Segment) {
    if (s === this.segment() && !this.route.id) return;
    this.filters = { ...this.filters, state: 'all', floor: '' };
    this.page = 1;
    this.fitRows = null; // NOSCROLL-295: another list, another item height
    this.filtersOpen = false;
    this.go(itemPath(s));
  }

  // ------------------------------------------------------------------------------------------------ data

  /** The count of the schedules segment (best effort: a caller without schedule rights, or an old server, just gets no number). */
  private async loadScheduleCount() {
    try {
      this.schedCount = (await getScheduleStatus()).counts.visible;
    } catch {
      this.schedCount = null;
    }
  }

  private async load() {
    if (demoLoading()) return;
    if (this.kavarnit.schedules) void this.loadScheduleCount();
    if (isApi()) void scenariosStatus().then((s) => (this.scen = s)).catch(() => (this.scen = null));
    await autoReady();
    this.now = autoNow();
    try {
      this.status = await autoApi().status();
    } catch (err) {
      const f = mapAutomationError(err);
      if (f.status === 403) this.noPerm = true;
      else this.failed = f.message;
      return;
    }
    if (this.status.available === 'feature_disabled' || this.status.available === 'not_configured') { this.items = []; return; }
    await this.loadList();
  }

  private async loadList() {
    const failed = await this.readList();
    if (failed && this.items === null) this.failed = failed;
    else if (failed) this.say(failed, 'error');
  }

  /** TRUE-RESULTS-2780: deleted / restored / copied / saved are said when the list was read with it; the row above the list otherwise. */
  private readonly back = new ReadBack(this, () => this.readList());
  /** Nothing of these is in the list any more. */
  private gone(rows: readonly { kind: string; id: string }[]): boolean {
    return !this.items?.some((i) => rows.some((r) => r.kind === i.kind && r.id === i.id));
  }

  /** '' when the list was read, else why not (the list on the screen stays). */
  private async readList(): Promise<string> {
    try {
      const r = await autoApi().list({ limit: 500 });
      this.items = r.items;
      // KAV079-295: the possible conflicts (only while the pre-save checks are on; nothing changes otherwise)
      if (extFlags(this.status?.ui ?? null).precheck) void conflictSummary().then((c) => { if (this.items && c.enabled) this.items = withConflicts(this.items, c.items); }).catch(() => undefined);
      this.failed = '';
      this.now = autoNow();
      void this.loadFieldScripts();
      this.back.landed();
      return '';
    } catch (err) {
      return mapAutomationError(err).message;
    }
  }

  /** The scripts that have fields (the list does not say): their "הפעל…" opens the sheet with the form. */
  private async loadFieldScripts() {
    const scripts = (this.items ?? []).filter((i) => i.kind === 'script');
    const key = scripts.map((s) => `${s.id}:${s.revision ?? ''}`).join('|');
    if (!scripts.length || key === this.fieldsFor) return;
    this.fieldsFor = key;
    const withFields = new Set<string>();
    await Promise.all(scripts.map(async (s) => {
      try {
        const d: ItemDetail = await autoApi().get('script', s.id);
        if ((d.draft as ScriptDraft).fields?.some((f) => f.selector.kind !== 'locked')) withFields.add(s.id);
      } catch { /* a script that cannot be read has no form here */ }
    }));
    this.fieldScripts = withFields;
  }

  private async refresh() {
    try {
      this.status = await autoApi().status();
      if (this.status.available !== 'feature_disabled' && this.status.available !== 'not_configured') await this.loadList();
    } catch { /* keep the last answer */ }
    await this.drawer?.refresh();
  }

  private get drawer(): AutomationDrawer | null {
    return this.renderRoot.querySelector('automation-drawer');
  }

  // ------------------------------------------------------------------------------------------------ feedback

  private say(text: string, tone: Note['tone'] = 'ok', action?: Note['action']) {
    window.clearTimeout(this.noteTimer);
    this.note = { text, tone, action };
    this.noteTimer = window.setTimeout(() => (this.note = null), action ? 10000 : 4000);
  }
  private onResult = (e: CustomEvent<DrawerResult>) => this.say(e.detail.text, e.detail.tone, e.detail.action);

  // ------------------------------------------------------------------------------------------------ actions

  private patchItem(item: Item) {
    this.items = (this.items ?? []).map((x) => (x.kind === item.kind && x.id === item.id ? item : x));
  }

  private async toggle(item: Item, enabled: boolean, confirmed = false) {
    if (this.toggling.has(item.id)) return;
    if (enabled && !confirmed && item.unknown_effects) { this.confirm = { item, op: 'enable' }; return; }
    this.confirm = null;
    this.toggling = new Set([...this.toggling, item.id]);
    try {
      const r = await toggleAutomation(item.id, enabled, { confirm: confirmed || undefined });
      this.patchItem(r.item);
      void this.refreshStatus();
    } catch (err) {
      if (needsConfirmation(err) && !confirmed) this.confirm = { item, op: 'enable' };
      else this.say(mapAutomationError(err).message, 'error');
      await this.loadList();
    } finally {
      this.toggling = new Set([...this.toggling].filter((x) => x !== item.id));
    }
  }

  private async refreshStatus() {
    try { this.status = await autoApi().status(); } catch { /* keep */ }
  }

  private onAction = (e: CustomEvent<{ item: Item; action: CardAction }>) => {
    const { item, action } = e.detail;
    const seg = segmentOfKind(item.kind).id;
    switch (action) {
      case 'edit': navigate(editPath(item.kind, item.id)); break;
      case 'trace': this.go(itemPath(seg, item.id), { view: 'trace' }); break;
      case 'versions': this.go(itemPath(seg, item.id), { view: 'versions' }); break;
      case 'dryrun': this.go(itemPath(seg, item.id), { view: 'dryrun' }); break;
      case 'run': this.go(itemPath(seg, item.id), { do: 'run' }); break;
      case 'copy': this.go(itemPath(seg, item.id), { do: 'copy' }); break;
      case 'delete': this.go(itemPath(seg, item.id), { do: 'delete' }); break;
    }
  };

  private newItem() {
    const seg = this.segment();
    if (seg === 'scenes') return this.go(itemPath('scenes', 'new'));
    if (seg === 'automations' && this.status?.ui.ask_when_on_new) { this.whenOpen = true; return; }
    const n = newPath(segmentOf(seg).kind);
    navigate(n.path, n.params);
  }

  // drawer events
  private onDrawerClose = () => {
    const seg = this.route.trash ? this.segment() : this.route.segment;
    this.go(itemPath(seg));
  };
  private onViewChange = (e: CustomEvent<{ view: string; run: string }>) => {
    const { view, run } = e.detail;
    this.go(itemPath(this.route.segment, this.route.id), { view: view === 'detail' ? '' : view, run });
  };
  private onDeleted = (e: CustomEvent<{ trash_id: string; name: string; kind: string; id: string }>) => {
    const { trash_id, name } = e.detail;
    this.go(itemPath(this.route.segment));
    void this.refreshStatus();
    void this.back.confirm(() => this.say(tr('"{name}" נמחק', { name }), 'ok', { label: tr('שחזור'), run: () => void this.undoDelete(trash_id, name) }), () => this.gone([e.detail]));
  };
  private async undoDelete(trashId: string, name: string) {
    try {
      const r = await autoApi().restoreTrash(trashId, { client_request_id: `undo-${trashId}-${Date.now()}` });
      await this.back.confirm(() => {
        // FIX-AUTOMATION2-2570: a restored automation comes back switched off; the toast offers to turn it on through the normal enable path
        if (offersEnableNow(r.item)) this.say(tr('"{name}" שוחזר. הוא כבוי עד שתפעילו אותו.', { name }), 'ok', this.enableNowAction(r.item!));
        else this.say(tr('"{name}" שוחזר', { name }));
      });
    } catch (err) {
      this.say(mapAutomationError(err).message, 'error');
    }
  }
  private onCopied = (e: CustomEvent<{ item: ItemDetail }>) => {
    this.go(itemPath(segmentOfKind(e.detail.item.kind).id, e.detail.item.id));
    // FIX-AUTOMATION2-2570: the copy of an automation is written switched off - the toast says so; the drawer (modal, open on the copy)
    // carries the "turn on now" button (a toast button under a modal drawer cannot be pressed)
    void this.back.confirm(() => this.say(offersEnableNow(e.detail.item) ? tr('שוכפל. העותק כבוי עד שתפעילו אותו.') : tr('שוכפל')));
  };
  /** FIX-AUTOMATION2-2570: "turn on now" = the list switch's own path (`toggle`): its confirmation dialog when the server asks for one. */
  private enableNowAction(item: Item): NonNullable<Note['action']> {
    return { label: tr('הפעל עכשיו'), run: () => void this.toggle(item, true) };
  }

  /** The drawer changed an item and says so itself: the list behind it is read, or says it was not. */
  private onChanged = () => {
    void this.back.confirm(() => undefined);
    void this.refreshStatus();
  };
  private onActionDone = () => {
    if (!this.cardAction) return;
    const p = this.params();
    p.delete('do');
    this.cardAction = '';
    replaceRoute(itemPath(this.route.segment, this.route.id), p);
  };

  // ------------------------------------------------------------------------------------------------ the editors (S4) over the list (S3)

  private async loadTemplate(id: string) {
    this.tplDraft = { id, draft: null, done: false };
    try {
      const { templates } = await autoApi().templates();
      const t = templates.find((x) => x.id === id);
      if (this.tplDraft?.id === id) this.tplDraft = { id, draft: t ? (t.draft as AnyDraft) : null, done: true };
    } catch {
      if (this.tplDraft?.id === id) this.tplDraft = { id, draft: null, done: true }; // no gallery for this caller: the editor opens on its own start
    }
  }

  /** Where the editor returns: the item's drawer (automations and scripts have one), else the kind's list. */
  private editorExit(kind: ItemKind, id: string): string {
    const seg = segmentOfKind(kind).id;
    return id && kind !== 'scene' ? itemPath(seg, id) : itemPath(seg);
  }
  private onEditorSaved = (e: CustomEvent<{ kind: ItemKind; id: string; status: 'ok' | 'not_loaded' }>) => {
    const { kind, id, status } = e.detail;
    void this.refreshStatus();
    replaceRoute(this.editorExit(kind, status === 'ok' ? id : ''), filtersToParams(this.filters));
    void this.back.confirm(() => this.say(status === 'not_loaded' ? tr('נשמר, אך עדיין לא נטען') : tr('נשמר'), status === 'not_loaded' ? 'error' : 'ok'));
  };
  private onEditorCancel = (kind: ItemKind, id: string) => {
    replaceRoute(this.editorExit(kind, id), filtersToParams(this.filters));
  };
  private onEditorDeleted = (e: CustomEvent<{ kind: ItemKind; id: string; trash_id: string }>) => {
    const { kind, id, trash_id } = e.detail;
    const name = (this.items ?? []).find((x) => x.kind === kind && x.id === id)?.name ?? '';
    replaceRoute(itemPath(segmentOfKind(kind).id), filtersToParams(this.filters));
    void this.refreshStatus();
    void this.back.confirm(() => this.say(name ? tr('"{name}" נמחק', { name }) : tr('נמחק'), 'ok', { label: tr('שחזור'), run: () => void this.undoDelete(trash_id, name) }), () => this.gone([{ kind, id }]));
  };

  /** The editor of the route `.../<id>/edit` or `.../new/edit` (S4's sheets, mounted by tag over the list; keyed so another item is a fresh editor). */
  private editorSheet(): TemplateResult | typeof nothing {
    const et = editTarget(this.route, this.rawParams);
    if (!et) return nothing;
    if (et.template && !(this.tplDraft?.id === et.template && this.tplDraft.done)) return nothing;
    const draft0 = et.template ? this.tplDraft?.draft ?? null : null;
    const mode = et.id ? 'edit' : 'create';
    const cancel = () => this.onEditorCancel(et.kind, et.id);
    const changed = () => void this.loadList();
    const key = `${et.kind}:${et.id || 'new'}:${et.template}`;
    const scheme = isApi() ? '' : demoControl().scheme ?? ''; // the demo's scheme; with a backend the editors read devices.scheme like this screen
    if (et.kind === 'script') {
      return html`${keyed(key, html`<script-editor data-auto-editor="script" .itemId=${et.id || null} .mode=${mode} .scheme=${scheme} @saved=${this.onEditorSaved} @cancel=${cancel} @deleted=${this.onEditorDeleted} @item-changed=${changed}></script-editor>`)}`;
    }
    if (et.kind === 'scene') {
      return html`${keyed(key, html`<scene-editor data-auto-editor="scene" .itemId=${et.id || null} .mode=${mode} .scheme=${scheme} @saved=${this.onEditorSaved} @cancel=${cancel} @deleted=${this.onEditorDeleted} @item-changed=${changed}></scene-editor>`)}`;
    }
    return html`${keyed(key, html`<automation-builder data-auto-editor="automation" .itemId=${et.id || null} .mode=${mode} .scheme=${scheme} .draft0=${draft0} @saved=${this.onEditorSaved} @cancel=${cancel} @deleted=${this.onEditorDeleted} @item-changed=${changed}></automation-builder>`)}`;
  }

  // ------------------------------------------------------------------------------------------------ render pieces

  private segItems(seg: Segment): Item[] {
    const kind = segmentOf(seg).kind;
    return (this.items ?? []).filter((i) => i.kind === kind && !(kind === 'scene' && i.hidden));
  }

  /** CR-CMP2-TABS-2460: the kind strip (תזמונים · אוטומציות · סצנות · סקריפטים · תרחישים) is sw-tabs (pill, controlled): each tab keeps
   * its data-segment hook and its count (a `<small>`, the plain glass figure), the strip fills the phone row; תזמונים and תרחישים
   * navigate, a kind switches the segment (or opens it from the scenarios view). */
  private kindTabs(kinds: readonly ItemKind[], counts: ReturnType<typeof countsOf>, seg: Segment, sv: boolean, scenOk: boolean): TemplateResult {
    const items: TabItem[] = [
      ...(this.kavarnit.schedules ? [{ id: 'schedules', label: tr('תזמונים'), pill: this.schedCount ?? undefined, attrs: { 'data-segment': 'schedules' } }] : []),
      ...SEGMENTS.filter((s) => kinds.includes(s.kind)).map((s) => ({ id: s.id, label: s.label, pill: counts[s.kind], attrs: { 'data-segment': s.id } })),
      ...(scenOk ? [{ id: 'scenarios', label: sct('tab'), attrs: { 'data-segment': 'scenarios' } }] : []),
    ];
    const go = (id: string) => {
      if (id === 'schedules') navigate(SCHEDULES_PATH);
      else if (id === 'scenarios') navigate('/devices/automations/scenarios');
      else if (sv) navigate(itemPath(id as Segment));
      else this.setSegment(id as Segment);
    };
    return html`<sw-tabs controlled variant="pill" fill="phone" class="kinds" group-label=${tr('סוג')} .items=${items} .active=${sv ? 'scenarios' : seg}
      @change=${(e: CustomEvent<{ id: string }>) => { e.stopPropagation(); go(e.detail.id); }}></sw-tabs>`;
  }

  private header(seg: Segment): TemplateResult {
    const def = segmentOf(seg);
    const all = this.segItems(seg);
    const kinds = this.status ? visibleKinds(this.status) : [];
    const counts = countsOf(this.items ?? []);
    const floors = floorOptions(all);
    const f = this.filters;
    const sc = stateCounts(all);
    const nb = newButton(this.status, def.kind);
    const active = filtersActive({ ...f, floor: '', q: '' });
    const tools = this.items !== null && !this.failed && !this.noPerm && !!this.status && this.status.available !== 'feature_disabled' && this.status.available !== 'not_configured';
    const scenOk = !!this.scen?.enabled && this.scen.can.view;
    const sv = this.scenView;
    // POLISH2-295: rows · cards, where the schedules keep their view switch (the end of the title row; on a phone, in the toolbar)
    const showViews = tools && !sv && def.kind === 'automation' && all.length > 0;
    // AUTOMATION-HA2612-2590: "בחירה" where at least one automation may be deleted by this caller
    const canPick = tools && !sv && def.kind === 'automation' && all.some((i) => i.can.delete);
    const picking = canPick && this.selecting;
    const rooms = tools && floors.length && !sv ? html`<div class="rooms" role="group" aria-label=${tr('קומות')}>
          <button type="button" class="rc" aria-pressed=${String(!f.floor)} data-floor="" @click=${() => this.setFilter({ floor: '' })}>${tr('הכל')}</button>
          ${floors.map((x) => html`<button type="button" class="rc" aria-pressed=${String(f.floor === x.id)} data-floor=${x.id} @click=${() => this.setFilter({ floor: x.id })}>${bidi(x.name)}</button>`)}
        </div>` : nothing;
    return html`${!this.phone ? html`<div class="dh-row hdact" slot="actions">${rooms}${showViews ? html`<div class="vwrap">${this.viewSwitch()}</div>` : nothing}</div>` : nothing}
    <header class="dh" data-auto-header>
      ${this.phone && rooms !== nothing ? html`<div class="dh-row fl">${rooms}</div>` : nothing}
      ${tools || (sv && scenOk) ? html`<div class="dh-det">
        ${kinds.length > 1 || scenOk || (this.kavarnit.schedules && kinds.length) ? this.kindTabs(kinds, counts, seg, sv, scenOk) : nothing}
        ${def.kind === 'automation' && all.length && !sv && !picking ? html`<sw-segmented class="stf" radio size="sm" label=${tr('סינון לפי מצב')} ?data-open=${this.filtersOpen} value=${f.state} @change=${(e: CustomEvent<SegmentedChange>) => this.setFilter({ state: e.detail.value as StateFilter })}
          .options=${STATE_FILTERS_OF(extFlags(this.status?.ui ?? null).precheck).map((s) => ({ value: s.id, label: s.label, count: String(sc[s.id]), attrs: { 'data-state-filter': s.id } }))}></sw-segmented>` : nothing}
        ${def.kind === 'automation' && all.length && !sv && !picking ? html`<button type="button" class="btn foldbtn" data-fold-toggle aria-expanded=${String(this.filtersOpen)} @click=${() => (this.filtersOpen = !this.filtersOpen)}>${aIcon('filter')}${tr('סינון')}${active ? html` <small>${active}</small>` : nothing}</button>` : nothing}
        <span class="grow"></span>
        ${showViews && this.phone && !picking ? this.viewToggle() : nothing}
        ${picking ? this.selectBar() : sv ? (this.scen?.can.manage ? html`<button type="button" class="btn primary newbtn" data-scen-new @click=${() => navigate('/devices/automations/scenarios/new')}>${aIcon('plus')}${sct('new')}</button>` : nothing) : html`<label class="search">${aIcon('search')}<span class="sr-only">${tr('חיפוש')}</span><input type="search" data-search placeholder=${this.phone ? tr('חיפוש') : def.searchLabel} .value=${f.q} @input=${(e: Event) => this.setFilter({ q: (e.target as HTMLInputElement).value }, 250)} /></label>
        ${canPick ? html`<button type="button" class="btn pickbtn" data-bulk-start aria-label=${tr('בחירה')} title=${tr('בחירה')} @click=${() => (this.selecting = true)}>${aIcon('check')}</button>` : nothing}
        ${nb.shown ? html`<button type="button" class="btn primary newbtn" data-auto-new ?disabled=${nb.disabled} title=${nb.reason} @click=${() => this.newItem()}>${aIcon(seg === 'scenes' ? 'camera' : 'plus')}${def.newLabel}</button>` : nothing}`}
      </div>` : nothing}
    </header>`;
  }

  /** AUTOMATION-HA2612-2590: the selection bar - in the toolbar's own line, where the search and "+ חדש" were (no new row: a control
   * screen never scrolls). */
  private selectBar(): TemplateResult {
    const n = this.picked.size;
    const pageAll = this.pageItems.length > 0 && this.pageItems.every((i) => this.picked.has(pickKey(i)));
    return html`<div class="selbar" role="group" aria-label=${tr('בחירה מרובה')} data-bulk-bar>
      <span class="selcount" role="status" data-bulk-count>${tr('{n} נבחרו', { n })}</span>
      <button type="button" class="btn" data-bulk-page aria-label=${pageAll ? tr('בטל בחירה בעמוד') : tr('בחר הכל בעמוד')} title=${pageAll ? tr('בטל בחירה בעמוד') : tr('בחר הכל בעמוד')} ?disabled=${!this.pageItems.length} @click=${() => this.pickPage(!pageAll)}>${aIcon(pageAll ? 'minus' : 'check')}<span class="lbl">${pageAll ? tr('בטל בחירה בעמוד') : tr('בחר הכל בעמוד')}</span></button>
      <button type="button" class="btn danger" data-bulk-delete ?disabled=${!n || this.bulkBusy} @click=${() => { this.bulkPage = 1; this.bulkAsk = true; }}>${aIcon('trash')}${tr('מחק נבחרים')}</button>
      <button type="button" class="btn" data-bulk-cancel aria-label=${tr('סיום בחירה')} title=${tr('סיום בחירה')} @click=${() => this.endSelect()}>${aIcon('close')}<span class="lbl">${tr('ביטול')}</span></button>
    </div>`;
  }

  private endSelect() {
    this.selecting = false;
    this.bulkAsk = false;
    if (this.picked.size) this.picked = new Map();
  }
  private onSelect = (e: CustomEvent<{ item: Item; selected: boolean }>) => {
    const { item, selected } = e.detail;
    const next = new Map(this.picked);
    if (selected) next.set(pickKey(item), item);
    else next.delete(pickKey(item));
    this.picked = next;
  };
  private pickPage(on: boolean) {
    const next = new Map(this.picked);
    for (const i of this.pageItems) {
      if (on) next.set(pickKey(i), i);
      else next.delete(pickKey(i));
    }
    this.picked = next;
  }

  /** "מחק נבחרים": one bulk request (per 25), the same rules as one delete - to the recycle bin, audited, the caller's own permission per
   * item; what the server skipped is reported with its reason. */
  private async bulkDelete() {
    if (this.bulkBusy) return;
    const items = [...this.picked.values()];
    this.bulkBusy = true;
    try {
      const r = await deleteMany(autoApi(), items);
      const trashed = r.rows.filter((x) => x.ok && x.trash_id).map((x) => ({ trash_id: x.trash_id!, name: x.name }));
      this.bulkAsk = false;
      this.endSelect();
      void this.refreshStatus();
      if (r.skipped.length) { // what the server skipped, and why, is its own answer: shown whatever the list says
        this.bulkPage = 1;
        this.bulkReport = { done: r.done, skipped: r.skipped.map((x) => ({ name: x.name, message: x.message ?? '' })), trashed };
      }
      await this.back.confirm(() => {
        if (!r.skipped.length) this.say(tr('{n} פריטים הועברו לסל המחזור', { n: r.done }), 'ok', trashed.length ? { label: tr('שחזור'), run: () => void this.undoBulk(trashed) } : undefined);
      }, () => this.gone(r.rows.filter((x) => x.ok)));
    } finally {
      this.bulkBusy = false;
    }
  }
  private async undoBulk(trashed: BulkReport['trashed']) {
    this.bulkReport = null;
    const r = await restoreMany(autoApi(), trashed);
    void this.refreshStatus();
    // what was not restored, and why, is the server's own answer: said whatever the list says
    if (r.skipped.length) this.say(tr('שוחזרו {n}, {k} לא שוחזרו: {why}', { n: r.done, k: r.skipped.length, why: r.skipped[0].message ?? '' }), 'error');
    await this.back.confirm(() => {
      if (!r.skipped.length) this.say(tr('{n} פריטים שוחזרו. פריט משוחזר כבוי עד שמפעילים אותו.', { n: r.done }));
    });
  }

  /** POLISH2-295: rows · cards (the cards carry the explanatory sentence); the same segmented icons as the schedules' view switch. */
  private viewSwitch(): TemplateResult {
    // CR-CMP2-SEGMENTED-C-2450: sw-segmented with icon-only keys (each named by its label, which is also its tooltip)
    return html`<sw-segmented class="views" size="sm" labels="none" label=${tr('תצוגה')} data-auto-views value=${this.view} @change=${(e: CustomEvent<SegmentedChange>) => this.setView(e.detail.value as AutoView)}
      .options=${VIEWS.map((v) => ({ value: v, label: VIEW_LABEL[v](), icon: aIcon(VIEW_ICON[v]), attrs: { 'data-view-btn': v } }))}></sw-segmented>`;
  }

  /** On a phone one button in the toolbar row (it shows the other view's icon) - the segmented switch would add a row to a screen
   * that must not scroll. */
  private viewToggle(): TemplateResult {
    const other: AutoView = this.view === 'rows' ? 'cards' : 'rows';
    return html`<button type="button" class="btn vtog" data-auto-views data-view-btn=${other} aria-label=${VIEW_LABEL[other]()} title=${VIEW_LABEL[other]()} @click=${() => this.setView(other)}>${aIcon(VIEW_ICON[other])}</button>`;
  }

  private setView(v: AutoView) {
    if (v === this.view) return;
    this.view = v;
    this.page = 1;
    this.fitRows = null; // NOSCROLL-295: a card is taller than a row
    writeView(v);
  }

  /** DEVICES-POLISH-2331: the loading state in the shape of what it waits for - rows for the automations' rows view (the default),
   * cards for the cards view and for the other kinds' panels - so the list lands without a jump. */
  private skeleton(): TemplateResult {
    const label = html`<span class="sr-only">${tr('טוען…')}</span>`;
    if (this.view === 'rows' && !this.scenView && this.segment() === 'automations') {
      const row = (w: number) => html`<div class="skl-row"><span class="skl"></span><span class="skl" style=${`inline-size:${w}%`}></span><span class="skl" style="inline-size:80%"></span><span class="skl" style="inline-size:60%"></span></div>`;
      return html`<div data-auto-state="loading" aria-busy="true">${label}<div class="rlist glass skl-rows">${[62, 48, 70, 55, 40, 66, 52, 45].slice(0, this.phone ? 6 : 8).map(row)}</div></div>`;
    }
    const card = html`<div class="glass skl-card"><span class="skl" style="block-size:20px;inline-size:55%"></span><span class="skl" style="block-size:13px;inline-size:35%"></span><span class="skl" style="block-size:48px"></span><span class="skl" style="block-size:14px;inline-size:60%"></span></div>`;
    return html`<div data-auto-state="loading" aria-busy="true">${label}<div class="cgrid">${Array.from({ length: this.phone ? 3 : 6 }, () => card)}</div></div>`;
  }

  private stateBox(icon: Parameters<typeof aIcon>[0], title: string, kind: string, action?: TemplateResult, text = ''): TemplateResult {
    return html`<div class="statebox glass" role="status" data-auto-state=${kind}><span class="ring">${aIcon(icon)}</span><b>${title}</b>${text ? html`<p>${text}</p>` : nothing}${action ?? nothing}</div>`;
  }

  private bannerRow(seg: Segment): TemplateResult | typeof nothing {
    const list = banners(this.status, segmentOf(seg).kind);
    if (!list.length) return nothing;
    return html`<div class="stack">${list.map((b) => html`<div class=${`banner ${b.tone}`} role=${b.tone === 'bad' ? 'alert' : 'status'} data-auto-banner=${b.id}>${aIcon(b.id === 'offline' ? 'wifiOff' : b.id === 'delegation_off' ? 'info' : b.tone === 'info' ? 'info' : 'warning')}<div>${b.title ? html`<b>${b.title}</b><small>${b.text}</small>` : b.text}</div>${b.retry ? html`<button type="button" class="btn sm" data-banner-retry @click=${() => void this.refresh()}>${aIcon('refresh')}${tr('נסו שוב')}</button>` : nothing}</div>`)}</div>`;
  }

  private body(seg: Segment): TemplateResult | typeof nothing {
    const sk = screenKind(this.status, { failed: !!this.failed, noPermission: this.noPerm, loading: this.items === null });
    const settings = this.status?.can.configure ? html`<a class="btn sm" href="#/system/automations" data-open-settings>${tr('הגדרות האוטומציות')}</a>` : undefined;
    if (sk === 'loading') return this.skeleton();
    if (sk === 'error') return this.stateBox('warning', tr('לא ניתן לטעון את הרשימה'), 'error', html`<button type="button" class="btn sm" data-auto-retry @click=${() => { this.failed = ''; this.items = null; void this.load(); }}>${aIcon('refresh')}${tr('נסו שוב')}</button>`);
    if (sk === 'no_permission') return this.stateBox('lock', tr('אין הרשאה לצפות באוטומציות'), 'no_permission');
    if (sk === 'feature_disabled') return this.stateBox('settings', tr('האוטומציות כבויות'), 'feature_disabled', settings);
    if (sk === 'not_configured') return this.stateBox('settings', tr('האוטומציות עדיין לא הוגדרו'), 'not_configured', settings);
    const def = segmentOf(seg);
    const all = this.segItems(seg);
    const rows = applyFilters(this.items ?? [], this.filters, def.kind).filter((i) => !(def.kind === 'scene' && i.hidden));
    const nb = newButton(this.status, def.kind);
    let content: TemplateResult;
    if (!all.length && neverSynced(this.status)) {
      // ACCESS-NAMES-AUTOMATIONS-2780: "no automations yet" would be a guess - nothing was read from the home yet
      content = this.stateBox('refresh', tr('עוד לא סונכרן'), 'never-synced', html`<button type="button" class="btn sm" data-auto-retry @click=${() => void this.refresh()}>${aIcon('refresh')}${tr('נסו שוב')}</button>`, tr('הרשימה תופיע כאן אחרי הסנכרון הראשון.'));
    } else if (!all.length) {
      content = this.stateBox(seg === 'scenes' ? 'sparkle' : seg === 'scripts' ? 'script' : 'bolt', seg === 'scenes' ? tr('אין עדיין סצנות') : seg === 'scripts' ? tr('אין עדיין סקריפטים') : tr('אין עדיין אוטומציות'), 'empty', nb.shown && !nb.disabled ? html`<button type="button" class="btn primary" data-auto-new-empty @click=${() => this.newItem()}>${aIcon('plus')}${def.newLabel}</button>` : undefined);
    } else if (!rows.length) {
      content = this.stateBox('search', seg === 'scenes' ? tr('לא נמצאו סצנות') : seg === 'scripts' ? tr('לא נמצאו סקריפטים') : tr('לא נמצאו אוטומציות'), 'no-match', html`<button type="button" class="btn sm" data-clear-filters @click=${() => { this.filters = { ...NO_FILTERS }; this.syncUrl(); }}>${tr('נקה סינון')}</button>`);
    } else if (seg === 'scenes') {
      content = html`<scenes-panel .items=${rows} .hiddenItems=${hiddenScenes(this.items ?? [])} .status=${this.status} .now=${this.now} .sceneId=${this.route.segment === 'scenes' ? this.route.id : ''} @result=${this.onResult} @changed=${this.onChanged}
        @open-scene=${(e: CustomEvent<{ id: string }>) => this.go(itemPath('scenes', e.detail.id))} @close-scene=${() => this.go(itemPath('scenes'))}></scenes-panel>`;
    } else if (seg === 'scripts') {
      // NOSCROLL-295: the scripts take no more than fit the screen's height (measureFit), the rest behind the pager (no page size setting:
      // until measured, all of them)
      const per = perPageFor(this.lists.paged, fittedPageSize(Math.max(1, rows.length), this.fitRows), rows.length); // PAGING-SETTING-2439
      const pages = pageCount(rows.length, per);
      const page = clampPage(this.page, rows.length, per);
      const shownScripts = pageSlice(rows, page, per);
      const pager = pages > 1 ? html`<div class="lfoot" data-auto-pager><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager></div>` : nothing;
      content = html`<div class="lwrap"><scripts-panel .items=${shownScripts} .status=${this.status} .now=${this.now} .withFields=${this.fieldScripts} .sensitiveWarning=${this.status?.ui.sensitive_warning !== false} .hrefOf=${(id: string) => this.hrefOf('scripts', id)}
        @result=${this.onResult} @changed=${this.onChanged} @open-script=${(e: CustomEvent<{ id: string }>) => this.go(itemPath('scripts', e.detail.id))}></scripts-panel>${pager}</div>`;
    } else {
      // POLISH-295: one page at a time (control screens never scroll); rows by default (the approved preview), cards by this browser's choice
      // NOSCROLL-295: no more than fit the screen's height (measureFit); the page size setting is the maximum
      const sizes = this.view === 'cards' ? this.perPage.cards : this.perPage.rows;
      const per = perPageFor(this.lists.paged, fittedPageSize(this.phone ? sizes.phone : sizes.wide, this.fitRows), rows.length); // PAGING-SETTING-2439
      const pages = pageCount(rows.length, per);
      const page = clampPage(this.page, rows.length, per);
      const shown = pageSlice(rows, page, per);
      this.pageItems = shown;
      const sel = this.selecting;
      const onToggle = (e: CustomEvent<{ item: Item; enabled: boolean }>) => void this.toggle(e.detail.item, e.detail.enabled);
      const list = this.view === 'cards'
        ? html`<div class="cgrid" data-auto-grid>${repeat(shown, (i) => i.id, (i) => html`<automation-card .item=${i} .now=${this.now} .href=${this.hrefOf('automations', i.id)} .traceHref=${this.hrefOf('automations', i.id, { view: 'trace' })}
            .sensitiveWarning=${this.status?.ui.sensitive_warning !== false} .busy=${this.toggling.has(i.id)} .selecting=${sel} .selected=${this.picked.has(pickKey(i))} @select=${this.onSelect} @toggle=${onToggle} @action=${this.onAction}></automation-card>`)}</div>`
        : html`<div class="rlist glass" role="table" aria-label=${def.label} data-auto-grid data-auto-rows>${repeat(shown, (i) => i.id, (i) => html`<automation-row .item=${i} .now=${this.now} .href=${this.hrefOf('automations', i.id)} .busy=${this.toggling.has(i.id)} .selecting=${sel} .selected=${this.picked.has(pickKey(i))} @select=${this.onSelect} @toggle=${onToggle} @action=${this.onAction}></automation-row>`)}</div>`;
      content = html`<div class="lwrap">${list}${pages > 1 ? html`<div class="lfoot" data-auto-pager><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager></div>` : nothing}</div>`;
    }
    return html`${this.bannerRow(seg)}${content}`;
  }

  /** XSCENARIO109-295: the scenarios block family (its own switch, permissions and routes). */
  private scenBody(): TemplateResult {
    const s = this.scen;
    if (!s) return this.skeleton();
    if (!s.enabled) return this.stateBox('settings', sct('disabled'), 'feature_disabled', s.can.admin ? html`<a class="btn sm" href="#/system/automations" data-open-scen-settings>${sct('settingsLink')}</a>` : undefined);
    if (!s.can.view) return this.stateBox('lock', sct('noPermission'), 'no_permission');
    return html`<scenarios-panel .status=${s} .scenarioId=${this.scenId} @result=${this.onResult}
      @open-scenario=${(e: CustomEvent<{ id: string }>) => navigate(`/devices/automations/scenarios/${encodeURIComponent(e.detail.id)}`)} @close-scenario=${() => navigate('/devices/automations/scenarios')}></scenarios-panel>`;
  }

  /** AUTOMATION-HA2612-2590: the names of a bulk dialog (the ones skipped, or reported), paged with sw-pager - never a scrolling list
   * (owner rule: a control screen never scrolls). `data-bulk-total` carries the whole count; the list shows one page. */
  private bulkList(rows: ReadonlyArray<{ name: string; message?: string }>, attr: 'data-bulk-blocked' | 'data-bulk-skipped'): TemplateResult {
    const per = this.phone ? BULK_PAGE_PHONE : BULK_PAGE_WIDE;
    const pages = pageCount(rows.length, per);
    const page = clampPage(this.bulkPage, rows.length, per);
    return html`<ul class="bulklist" ?data-bulk-blocked=${attr === 'data-bulk-blocked'} ?data-bulk-skipped=${attr === 'data-bulk-skipped'} data-bulk-total=${rows.length}>${pageSlice(rows, page, per).map((x) => html`<li><b>${bidi(x.name)}</b>${x.message !== undefined ? html`<small>${x.message}</small>` : nothing}</li>`)}</ul>
      ${pages > 1 ? html`<div class="dlgrow" data-bulk-pager><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.bulkPage = e.detail.page)}></sw-pager></div>` : nothing}`;
  }

  private dialogs(): TemplateResult | typeof nothing {
    if (this.bulkReport) {
      const b = this.bulkReport;
      return html`<sw-dialog open heading=${tr('תוצאת המחיקה')} data-dialog="bulk-report" @close=${() => (this.bulkReport = null)}><div class="dlgform">
        <p>${tr('{n} פריטים הועברו לסל המחזור. {k} לא נמחקו:', { n: b.done, k: b.skipped.length })}</p>
        ${this.bulkList(b.skipped, 'data-bulk-skipped')}
        <div class="dlgrow">${b.trashed.length ? html`<button type="button" class="btn" data-bulk-undo @click=${() => void this.undoBulk(b.trashed)}>${aIcon('restore')}${tr('שחזור')}</button>` : nothing}<button type="button" class="btn primary" data-dialog-ok @click=${() => (this.bulkReport = null)}>${tr('סגירה')}</button></div></div></sw-dialog>`;
    }
    if (this.bulkAsk && this.picked.size) {
      const items = [...this.picked.values()];
      const blocked = items.filter((i) => !i.can.delete);
      const n = items.length - blocked.length;
      return html`<sw-dialog open heading=${tr('למחוק {n} פריטים?', { n })} data-dialog="bulk-delete" @close=${() => (this.bulkAsk = false)}><div class="dlgform">
        <p>${tr('הפריטים יישמרו בסל המחזור וניתן לשחזר אותם.')}</p>
        ${blocked.length ? html`<p>${tr('{k} פריטים ידולגו כי אין הרשאת מחיקה:', { k: blocked.length })}</p>${this.bulkList(blocked.map((i) => ({ name: i.name })), 'data-bulk-blocked')}` : nothing}
        <div class="dlgrow"><button type="button" class="btn" @click=${() => (this.bulkAsk = false)}>${tr('ביטול')}</button><button type="button" class="btn danger" data-dialog-ok ?disabled=${this.bulkBusy || !n} @click=${() => void this.bulkDelete()}>${tr('מחק נבחרים')}</button></div></div></sw-dialog>`;
    }
    if (this.confirm) {
      const c = this.confirm;
      return html`<sw-dialog open heading=${tr('להפעיל?')} data-dialog="enable" @close=${() => (this.confirm = null)}><div class="dlgform">${confirmLine(c.item) ? html`<p>${confirmLine(c.item)}</p>` : nothing}<div class="dlgrow"><button type="button" class="btn" @click=${() => (this.confirm = null)}>${tr('ביטול')}</button><button type="button" class="btn primary" data-dialog-ok @click=${() => void this.toggle(c.item, true, true)}>${tr('הפעל')}</button></div></div></sw-dialog>`;
    }
    if (this.whenOpen) {
      return html`<sw-dialog open heading=${tr('מתי?')} data-dialog="when" @close=${() => (this.whenOpen = false)}><div class="when">
        <button type="button" class="btn" data-when="time" @click=${() => { this.whenOpen = false; navigate('/devices/schedules/new/edit'); }}>${aIcon('calendar')}${tr('בשעות קבועות')}</button>
        <button type="button" class="btn" data-when="event" @click=${() => { this.whenOpen = false; const n = newPath('automation'); navigate(n.path, n.params); }}>${aIcon('bolt')}${tr('כשמשהו קורה')}</button></div></sw-dialog>`;
    }
    return nothing;
  }

  render() {
    const seg = this.segment();
    const r = this.route;
    const drawerKind = r.segment === 'scripts' ? 'script' : 'automation';
    const drawerOpen = ((!!r.id && r.id !== 'new' && r.segment !== 'scenes') || r.trash) && !r.edit; // the editor sheet replaces the drawer while it is open
    return html`<sw-page class="page" heading=${this.scenView ? sct('title') : segmentOf(seg).label} data-auto-title data-screen="devices-automations" data-segment=${this.scenView ? 'scenarios' : seg}>
      ${this.header(seg)}
      ${this.scenView ? this.scenBody() : html`${this.back.note()}${this.body(seg)}`}
    </sw-page>
    ${this.drawerUsed || drawerOpen
      ? html`<automation-drawer .kind=${drawerKind} .itemId=${r.segment === 'scenes' ? '' : r.id} .open=${drawerOpen} .trash=${r.trash} .view=${r.view} .runId=${r.run} .status=${this.status} .now=${this.now} .action=${this.cardAction}
          @drawer-close=${this.onDrawerClose} @view-change=${this.onViewChange} @edit=${(e: CustomEvent<{ kind: 'automation' | 'script' | 'scene'; id: string }>) => navigate(editPath(e.detail.kind, e.detail.id))}
          @changed=${this.onChanged} @deleted=${this.onDeleted} @copied=${this.onCopied} @result=${this.onResult} @action-done=${this.onActionDone}></automation-drawer>`
      : nothing}
    ${this.editorSheet()}
    ${this.dialogs()}
    ${this.note ? html`<div class=${`toast${this.note.tone === 'error' ? ' bad' : this.note.tone === 'warn' ? ' warn' : ''}`} popover="manual" role="status" data-auto-note data-tone=${this.note.tone}>${aIcon(this.note.tone === 'ok' ? 'check' : 'warning')}${this.note.text}${this.note.action ? html`<button type="button" class="btn sm" data-note-action @click=${() => { const a = this.note?.action; this.note = null; a?.run(); }}>${this.note.action.label}</button>` : nothing}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'devices-automations': DevicesAutomations;
  }
}

export { BASE };
