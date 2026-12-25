import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-tabs';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-icon';
import { pictureFills, type TenantsStructurePicture } from './structure-picture';
import './structure-types';
import './tenants-import';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import {
  addTreeFloor, addUnit, changeUnit, copyFloor, mergeUnit, removeTreeFloor, removeUnit, structureBuildings, structureEditor, structureWizard,
  type TenantsStructureEditor, type TenantsStructurePlan, type TenantsSummary, type UnitChange,
} from '../api/tenants-structure';
import { unitTypes, type TenantUnitTypes } from '../api/tenants-unit-types';
import {
  ONE_PAGE, STEPPER_MAX, STEPS_MQ, defaultNumbering, fitRestarts, floorFitStep, looseFit, moveTargets, nextLevel, numberingExample, planEmpty, planRows, planTags, storedRows,
  wizardInput, type FitRestart, type FloorFit, type FloorFitRead, type Ground, type PicFloor, type PicUnit, type WizardForm,
} from './structure-logic';
import { typeWord } from './unit-types-logic';
import { unitPeople } from './people-count';
import { TENANTS_STRUCTURE_PAGES } from './shell';
import { customersOn } from '../customer-card/switch';
import { configureTabs, onTabsConfig, tabStyleOf } from '../shell/nav';
import { TabsModeController } from '../shell/tabs-mode';
import { siteKindOf, tw, unitsW, type SiteKind, type TsKey } from '../i18n/tenants-structure';
import { inLang, unitName } from '../i18n/unit-name';
import { areaOf, areaText } from './payments-logic';
import { docLang, docLangRaw } from '../i18n/core';
import { PHONE_MQ } from '../design/mobile-polish-css';
import { scrollParentOf } from '../screens/devices-shared';

/** Up to this many buildings the chooser is a segmented control; more go in a list field. */
const SEGMENTED_MAX = 4;
/**
 * The floor editor's unit list pages (a control screen never scrolls), two units a row. The most rows a page shows at a width: 4 (8
 * units) on a computer, 2 (4) on a phone (TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750), 3 (6) on a tablet
 * (TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750). TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750: how many of them a page shows - and whether
 * the panels stand side by side, and the floor step's list and card together - is measured against the height the screen is given
 * (structure-logic.ts `floorFitStep`), never a fixed height.
 */
const ROWS_DESKTOP = 4;
const ROWS_PHONE = 2;
const ROWS_TABLET = 3;
/** A tablet: wider than a phone and narrower than 1280 px (768-1279 px; the tablet evidence size is 1024x768). */
const TABLET_MQ = '(min-width: 48em) and (max-width: 79.9375em)';
/** The pages of this screen (tenants/shell.ts TENANTS_STRUCTURE_PAGES). UNIT-TYPES-2780: `types` - the type of new units and the change of
 * many units (structure-types.ts). */
type Mode = 'edit' | 'types' | 'import';
type Step = 'wizard' | 'building' | 'floor';
/** `held`: the server said whose unit it is (`who`); a yes removes it and ends his stay there. `why`: the server did not do what was asked;
 * it is said where the question was, because a phone does not show the note beside it. */
type Ask = { what: 'remove' | 'merge' | 'drop' | 'floor' | 'held'; key: string; who?: string; why?: string } | null;
/** What held the focus before a new layout: the element, the shadow root it is in (this screen's or the picture's), a selector to find it
 * drawn anew, and a field's caret. */
type FocusMark = { el: HTMLElement; root: ShadowRoot; sel: string | null; range: [number, number] | null };

/** STRUCTURE-SAVE-LOST-2820: one field of one unit to save: its value, the text as it was typed, and what was stored in the field when that was asked. */
type FieldChange = Pick<UnitChange, 'label' | 'area_centi'>;
type FieldSave = { key: string; change: FieldChange; typed: string; seen: string | number | null };
const storedIn = (u: PicUnit, change: FieldChange): string | number | null => ('label' in change ? u.label : (u.area ?? null));

/**
 * TENANTS-STRUCT-2690: the "מבנה הבניין" view of Tenant Relations (#/tenants/structure; docs/changes/TENANTS-STRUCT-2690.md) - where
 * the floors and the units of a building are defined. Buildings and floors are the site's own tree (never a second list): a missing
 * floor is added to that tree. Units are per floor, each floor with its own count. Three panels: the quick start (a default per floor,
 * the top floor and the ground floor, the numbering) shown as a dry run on the picture before it is applied; the building picture; the
 * floor editor (add at the end with a letter, rename, type, merge with the next unit, remove - a unit with cards only with a move of its
 * cards - and copy the floor's layout to other floors, also as a dry run first). The file import is the second mode
 * (tenants/tenants-import.ts). Wide screens show the three panels side by side; a phone shows one at a time (no scrolling anywhere:
 * the picture pages its floors, the unit list pages). Editing: the management company and the system administrator (the server
 * decides; a reader sees the picture only). Every save is audited and logged by the server.
 */
@customElement('tenants-structure')
export class TenantsStructure extends LitElement {
  @property({ attribute: false }) route: unknown = null;
  @state() private summary: TenantsSummary | null = null;
  @state() private bid = '';
  @state() private view: TenantsStructureEditor | null = null;
  @state() private picked: Mode = 'edit';
  /** UNIT-TYPES-2780: the row of the pages follows the tabs settings (order, hidden pages, bar, hybrid or dropdown) */
  private tabsMode = new TabsModeController(this, 'area');
  private stopTabs?: () => void;
  /** UNIT-TYPES-2780: what a unit can be here, read with the building */
  @state() private types: TenantUnitTypes | null = null;
  @state() private stepShown: Step = 'building';
  /** The panel shown when they stand one at a time. Setting it is an action on that panel (review F-1: `lastPanel`), even to the same. */
  private get step(): Step {
    return this.stepShown;
  }
  private set step(v: Step) {
    this.stepShown = v;
    this.lastPanel = v;
  }
  @state() private floorKey = '';
  @state() private unitKey = '';
  @state() private unitPage = 0;
  @state() private error = '';
  @state() private note = '';
  @state() private busy = false;
  @state() private form: WizardForm = { perFloor: 4, topCount: null, ground: 'same', numbering: 'run', addFloors: [] };
  @state() private plan: TenantsStructurePlan | null = null;
  @state() private planOf: 'wizard' | 'copy' | null = null;
  @state() private copyTo: ReadonlySet<string> = new Set();
  @state() private ask: Ask = null;
  @state() private blocked: { key: string; n: number } | null = null;
  @state() private moveTo = '';
  @state() private nameDraft = '';
  /** TENANTS-PAY-BY-SIZE-2730: the chosen unit's area as typed (m2) */
  @state() private areaDraft = '';
  @state() private floorDraft: { level: number; name: string } | null = null;
  /** TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750: a phone (the shared phone query): the unit list pages by 2 rows at most, its keys at its sides */
  @state() private phone = typeof matchMedia === 'function' && matchMedia(PHONE_MQ).matches;
  private phoneMq: MediaQueryList | null = null;
  private onPhone = (e: MediaQueryListEvent) => {
    this.phone = e.matches;
  };
  /** TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750: a tablet (TABLET_MQ): the unit list pages by 3 rows at most */
  @state() private tablet = typeof matchMedia === 'function' && matchMedia(TABLET_MQ).matches;
  private tabletMq: MediaQueryList | null = null;
  private onTablet = (e: MediaQueryListEvent) => {
    this.tablet = e.matches;
  };
  /**
   * TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750: the layout measured for the height the screen is given (`floorFitStep`): the rows a page
   * of the unit list shows, the panels one at a time (`steps`), the floor step's list and card one at a time (`one`; formerly a phone
   * lower than 700 px, TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750). There `detail` says which of the two is shown (choosing a unit opens
   * its card, the back key returns to the list); elsewhere `detail` has no effect.
   */
  @state() private fit: FloorFit = looseFit('', ROWS_DESKTOP);
  @state() private detail = false;
  /** The scroller and the panels' grid are watched: a change of their size measures again (the next frame). */
  private fitRo: ResizeObserver | null = null;
  private fitWatched: Element[] = [];
  private fitFrame = 0;
  private fitting = false;
  /** The page size the list was last drawn with: when it changes, the page that holds the chosen unit is shown. */
  private drawnPer = 0;
  /** A font that finished loading (its text may now be taller or shorter) measures again: tighter if it no longer fits. */
  private onFonts = () => this.fitSoon();
  /** FLAKY-TENANTS-2790: a new size of the scroller (the window, the shell's bars) is fitted at once - the browser tells of it after the
   * layout and before the frame is painted. Measured a frame later, the layout of the old size was painted once in the new one and
   * scrolled (5 to 16 px for some 50 ms; over half a second on a slow computer). A new size of the panels alone is measured in the next
   * frame: it is this screen's own drawing. */
  private onSize = (entries: ResizeObserverEntry[]) => {
    if (entries.some((e) => !this.renderRoot.contains(e.target))) void this.fitNow();
    else this.fitSoon();
  };
  /** The fit's recent restarts (review F-3: a key that keeps coming back holds the tight layout, `fitRestarts`). */
  private fitLog: FitRestart[] = [];
  /**
   * The panel last worked on (review F-1) - a pointer or the focus in it, or the step chosen after (a unit picked in the building's
   * picture is the floor's, though the focus stays in the picture): when the measure turns the panels one at a time, it is the one shown,
   * not the step chosen before (the building, at first) while all three stood side by side.
   */
  private lastPanel: Step | null = null;
  private onWork = (e: Event) => {
    const panel = e.composedPath().find((n): n is HTMLElement => n instanceof HTMLElement && n.matches('.cols > [data-step]'));
    if (panel) this.lastPanel = panel.dataset.step as Step;
  };
  /** Where the focus goes once the list-or-card view is drawn: the card's back key, or the chosen unit of the list. */
  private focusAfter: 'back' | 'cell' | null = null;
  /**
   * TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760: the part of the quick start shown where both do not fit (measured, `fit.parts`): the counts
   * of the floors, or the numbering, the ground floor and the keys that show and apply it.
   */
  @state() private wizPart: 'counts' | 'naming' = 'counts';
  /** The floors of the picture with their names and counts of units: another building shape is measured anew (`fitKey`). */
  private shape = '';
  private seq = 0;
  /** The building the quick start's form was set up for (a later save keeps the user's choices). */
  private formFor = '';

  static styles = css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-2); min-inline-size: 0; min-block-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    /* TENANTS-EN-LAYOUT-PHONE-2750: the title and its lead keep a readable column beside the mode switch (and the building chooser);
       where they would get less than three --sw-s-10, the switch moves to its own line under them instead of squeezing the lead (the
       English phone's old "Edit the structure / Import from a file" left it some 90 px and eight lines; the English keys are short
       now). Where the column is wider - every screen of the evidence, Hebrew and English - nothing moves. */
    .top .t { flex: 1 1 calc(var(--sw-s-10) * 3); min-inline-size: 0; }
    /* UNIT-TYPES-2780: a phone's row of pages takes its own line (beside it the explanation broke into four); a dropdown still fits beside */
    @media (max-width: 30em) { .top .t { flex-basis: calc(var(--sw-s-10) * 5); } }
    /* TENANTS-EN-LAYOUT-PHONE-2750: a segmented key is never narrower than its label (the English quick start drew "Running 1, 2, 3"
       over "By floor 51, 52" in the tablet's narrow column): the keys still share the track equally while every label fits, and a key
       that does not fit moves to the track's next line (the control's own wrapped look) instead of drawing over its neighbour. */
    sw-segmented::part(key) { min-inline-size: max-content; }
    h2 { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .sub { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cols { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--sw-gap-lg); align-items: stretch; min-block-size: 0; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-2); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3); min-inline-size: 0; }
    .panel h3 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .panel h3 small { color: var(--sw-text-2); font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); }
    .panel h3 .sp, .foot .sp { flex: 1; }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    .line > .k { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    .line > .k small, .stack > .k small { display: block; font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .stack { display: grid; gap: var(--sw-s-1); }
    /* the numbering's example stands beside its label: choosing a numbering does not make the quick start a line taller */
    .stack > .k { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--sw-s-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    .num { display: inline-flex; align-items: center; gap: var(--sw-s-1); flex: none; }
    .num b { min-inline-size: var(--sw-s-6); text-align: center; font-size: var(--sw-fs-lg); font-variant-numeric: tabular-nums; color: var(--sw-heading); }
    .grow { flex: 1; }
    /* TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760: with the panels one at a time on a wide screen (the fit's steps; the quick start was 8 px
       taller than a 1280x600 window) its two parts stand beside each other, so a label is no longer a screen's width from its key;
       elsewhere they are one column, as if the parts' boxes were not there. */
    .wz, .wzp { display: contents; }
    :host([data-fit-steps]) .wz { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: var(--sw-s-10); align-items: start; }
    :host([data-fit-steps]) .wzp { display: flex; flex-direction: column; gap: var(--sw-s-2); min-inline-size: 0; }
    .who, .hint { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .tags { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); }
    .tag { display: inline-flex; align-items: center; min-block-size: var(--sw-s-6); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-surface-3);
      color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); }
    .tag[data-tone='acc'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .tag[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .box { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    /* UNIT-TYPES-2780: the neighbour's full name (type and label) may be longer than the tablet's narrow column: cut, whole in the hint */
    .cut { max-inline-size: calc(var(--sw-s-10) * 5); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .box.stop { background: var(--sw-danger-soft); }
    .box.stop p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); line-height: var(--sw-lh-tight); }
    .box h4 { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    /* TENANTS-EN-LAYOUT-PHONE-2750: the quick start's two buttons sit at the two ends without a spacer between them - the spacer cost
       one more gap, so "Preview" and "Apply to all floors" took two lines in the tablet's narrow column with room for one (36 px of a
       control screen that may not scroll). Wrapped, each line starts at the start, as before. */
    .foot.ends { justify-content: space-between; }
    /* a plan's words stand beside its keys, on two lines where they must, instead of on a line of their own above them */
    .foot > .hint { flex: 1 1 0; min-inline-size: calc(var(--sw-s-10) * 2); }
    .ulist { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-1); }
    .ucell { font: inherit; display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; min-inline-size: 0; text-align: start; }
    .ucell[aria-current='true'] { border-color: var(--sw-accent); box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-accent-soft); }
    .ucell b { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-heading); }
    .ucell small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); white-space: nowrap; }
    /* UNIT-TYPES-2780: the unit's name is a word and a number now. In a narrow cell (the tablet's column) the name stays whole and the note
       beside it goes: the building picture marks the units with cards, the vacant ones keep their broken line here too */
    .ucell { container-type: inline-size; }
    .ucell[data-empty] { border-style: dashed; }
    @container (max-width: 9rem) { .ucell small { display: none; } }
    .ucell:focus-visible, .pill:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .pill { font: inherit; display: inline-flex; align-items: center; justify-content: center; min-block-size: var(--sw-ctl-h-sm); min-inline-size: var(--sw-ctl-h-sm);
      padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text);
      font-size: var(--sw-fs-sm); cursor: pointer; font-variant-numeric: tabular-nums; }
    .pill[aria-pressed='true'] { background: var(--sw-accent); border-color: transparent; color: var(--sw-text-inverse); }
    .pill[disabled] { opacity: var(--sw-disabled-opacity, 0.4); cursor: default; }
    input.in { font: inherit; min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md); border: thin solid var(--sw-border-strong);
      background: var(--sw-surface); color: var(--sw-text); min-inline-size: 0; inline-size: 100%; box-sizing: border-box; }
    .row2 { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2); align-items: end; }
    /* TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750: the phone's paged list - "previous" and "next" stand beside the two rows of two (a row
       of keys under them would cost the step more height than the third row of apartments it saves), as tall as the two rows, never
       under 44 px; an empty slot keeps the second row on a short last page, so the keys and the card under the list never move.
       TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750: every width pages so - the computer's row of keys under the list cost a row of
       apartments, which a low window does not have */
    .paged { display: flex; align-items: stretch; gap: var(--sw-s-1); min-inline-size: 0; position: relative; }
    .paged > .ulist { flex: 1; min-inline-size: 0; align-content: start; }
    .pgkey { font: inherit; flex: none; display: inline-flex; align-items: center; justify-content: center; padding: 0;
      min-inline-size: max(var(--sw-touch-desktop), var(--sw-touch)); min-block-size: max(var(--sw-touch-desktop), var(--sw-touch));
      border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text-2); cursor: pointer; }
    .pgkey:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .pgkey[disabled] { opacity: var(--sw-disabled-opacity, 0.4); cursor: default; }
    /* TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750: the tablet's keys (and since TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 the
       computer's), one above the other at the list's end, sharing its height */
    .pgcol { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: none; }
    .pgcol > .pgkey { flex: 1; }
    .uslot { min-block-size: var(--sw-ctl-h-md); }
    /* TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750: the card alone in the list-or-card view (a low screen, measured since
       TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750). Its head: the back key in the page keys' look (never under 44 px), with the floor's
       name it returns to, and the unit the card is about. The panel is the card there, so the card's fields stand on the panel itself
       instead of a second box inside it (a card in a card, and 16 px the short phone has not got); a question (remove, merge, a move
       of cards) keeps its box. */
    .dhead { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .dhead h3 { flex: 1; min-inline-size: 0; }
    .dhead h3 span { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .backkey { gap: var(--sw-s-1); padding-inline: var(--sw-s-1) var(--sw-s-2); max-inline-size: 50%; font-size: var(--sw-fs-sm); }
    .backkey span { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .panel[data-view='card'] .box[data-cell-edit] { background: none; padding: 0; }
    /* the page's place, for a screen reader (the cells say it on screen): read out when the page changes */
    .sr { position: absolute; inset-block-start: 0; inset-inline-start: 0; max-inline-size: 100%; clip-path: inset(50%); white-space: nowrap; pointer-events: none; }
    .cols[data-ro] { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); }
    .steps { display: none; }
    @media (max-width: 63.9375em) {
      .steps { display: block; }
      .cols, .cols[data-ro] { grid-template-columns: minmax(0, 1fr); }
      .cols > [data-step]:not([data-on]) { display: none; }
      /* TENANTS-PAY-BY-SIZE-2730: with the area row the phone's unit card still does not scroll - the name's hint stays the field's
         title there (the input's tooltip and description) instead of a line of its own */
      .name-field::part(hint) { display: none; }
    }
    /* TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750: a screen wide enough for the panels side by side but too low for them (measured; the
       quick start alone scrolled 1024x700 by 9 / 40 px) shows them one at a time with the steps, as below 1024 px - each panel then has
       the whole width, so the quick start's choices stand on one line and the floor step's list and card fit together again */
    :host([data-fit-steps]) .steps { display: block; }
    :host([data-fit-steps]) .cols { grid-template-columns: minmax(0, 1fr); }
    :host([data-fit-steps]) .cols > [data-step]:not([data-on]) { display: none; }
    /* a low phone, where the building chooser (a site of several buildings) or a dry run's box takes the height: the title goes without its
       line of explanation */
    @media (max-width: 30em) and (max-height: 44em) { .top[data-brief] .sub { display: none; } }
    /* UNIT-TYPES-2780: a phone's row of pages stands on its own line; the line of explanation gives it the height, except on a tall phone */
    @media (max-width: 30em) and (max-height: 54em) { .top[data-paged] .sub { display: none; } }
    /* and on a low phone the title is heard, not drawn: the tab above and the row of pages say where this is, and the building needs the line */
    @media (max-width: 30em) and (max-height: 44em) {
      .top[data-paged] .t { position: absolute; inline-size: 0.0625rem; block-size: 0.0625rem; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    }
    @media (pointer: coarse) { .pill, .ucell, .uslot { min-block-size: var(--sw-touch); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (typeof matchMedia === 'function') {
      this.phoneMq = matchMedia(PHONE_MQ);
      this.phone = this.phoneMq.matches;
      this.phoneMq.addEventListener('change', this.onPhone);
      this.tabletMq = matchMedia(TABLET_MQ);
      this.tablet = this.tabletMq.matches;
      this.tabletMq.addEventListener('change', this.onTablet);
    }
    if (typeof ResizeObserver === 'function') this.fitRo = new ResizeObserver(this.onSize);
    document.fonts?.addEventListener?.('loadingdone', this.onFonts);
    this.addEventListener('pointerdown', this.onWork);
    this.addEventListener('focusin', this.onWork);
    this.stopTabs = onTabsConfig(() => this.requestUpdate());
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stopTabs?.();
    this.phoneMq?.removeEventListener('change', this.onPhone);
    this.phoneMq = null;
    this.tabletMq?.removeEventListener('change', this.onTablet);
    this.tabletMq = null;
    this.fitRo?.disconnect();
    this.fitRo = null;
    this.fitWatched = [];
    cancelAnimationFrame(this.fitFrame);
    document.fonts?.removeEventListener?.('loadingdone', this.onFonts);
    this.removeEventListener('pointerdown', this.onWork);
    this.removeEventListener('focusin', this.onWork);
  }

  /** The pages this reader has here, in the installation's order and without the ones it hides; none for a reader of the picture alone. */
  private get pages() {
    if (!this.view || !(this.view.can_edit || this.view.can_manage)) return [];
    return configureTabs('tenants.structure', TENANTS_STRUCTURE_PAGES.filter((p) => p.id !== 'types' || this.view!.can_edit));
  }

  private get mode(): Mode {
    const pages = this.pages;
    return !pages.length || pages.some((p) => p.id === this.picked) ? this.picked : (pages[0].id as Mode);
  }

  private pageRow() {
    const pages = this.pages;
    if (pages.length < 2) return nothing;
    const m = this.tabsMode.props(tabStyleOf('tenants.structure'));
    return html`<sw-tabs controlled data-structure-mode group-label=${this.t('mode')} .variant=${m.variant} ?adaptive=${m.adaptive}
      dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${pages.map((p) => ({ id: p.id, label: p.label, attrs: { 'data-mode': p.id } }))} .active=${this.mode}
      @change=${(e: CustomEvent<{ id: string }>) => { this.picked = e.detail.id as Mode; this.clearPlan(); this.note = ''; }}></sw-tabs>`;
  }

  protected willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has('view') || changed.has('plan')) this.shape = this.rows.map((f) => `${f.name}:${f.units.length}`).join(',');
    // a new page size (the measure, a turned phone, a resized window): show the page that holds the chosen unit
    const per = this.perPage;
    if (per !== this.drawnPer) {
      if (this.drawnPer) this.keepPage();
      this.drawnPer = per;
    }
    this.toggleAttribute('data-fit-steps', this.fit.steps);
  }

  protected updated() {
    this.watchFit();
    this.fitSoon();
    // the list-or-card view drawn for the layout measured for this screen: the focus moves now; otherwise after the measure, which may
    // still turn that view on (fitNow)
    if (this.focusAfter && this.fit.one && this.fit.key === this.fitKey()) this.moveFocus();
  }

  /** The list-or-card view: the focus on the card's back key when the card opened, on the chosen unit when the list came back. */
  private moveFocus() {
    const to = this.focusAfter;
    this.focusAfter = null;
    if (!to || !this.oneAtATime) return;
    const el = to === 'back' ? this.renderRoot.querySelector<HTMLElement>('[data-unit-back]')
      : this.renderRoot.querySelector<HTMLElement>('[data-unit-list] .ucell[aria-current="true"]') ?? this.renderRoot.querySelector<HTMLElement>('[data-unit-list] .ucell');
    el?.focus();
  }

  /** What a measured layout holds for: the scroller's size (its border box: a scroll bar that comes and goes changes nothing), the
   * building, its floors (their names and counts of units), the chosen floor, who edits, a dry run, the language. Not the fonts: a face
   * loads when its first glyph is drawn (the Hebrew floor name on the English card's back key), and a new key would draw the loosest
   * layout again, the focused key replaced - a font that finished loading measures again instead, tightening only (onFonts). */
  private fitKey(sc = scrollParentOf(this)): string {
    const r = sc?.getBoundingClientRect();
    return [Math.round(r?.width ?? 0), Math.round(r?.height ?? 0), this.bid, this.floorKey, this.floor?.units.length ?? 0, this.canEdit,
      !!this.plan, docLangRaw(), this.tabsMode.value, this.shape].join('|');
  }

  /** Watch the scroller and the panels' grid: a new size of either (the window, the shell's bars, a late layout) measures again. The
   * scroller by its border box, as in `fitKey`: the fit it starts may take a scroll bar away, which is not a new size. */
  private watchFit() {
    const els = [scrollParentOf(this), this.renderRoot.querySelector('.cols')].filter((e): e is HTMLElement => !!e);
    if (!this.fitRo || (els.length === this.fitWatched.length && els.every((e, i) => e === this.fitWatched[i]))) return;
    this.fitRo.disconnect();
    this.fitWatched = els;
    for (const e of els) this.fitRo.observe(e, { box: this.renderRoot.contains(e) ? 'content-box' : 'border-box' });
  }

  /** Measure in the next frame, after every element of this render (and of its children) is drawn and laid out. */
  private fitSoon() {
    cancelAnimationFrame(this.fitFrame);
    this.fitFrame = requestAnimationFrame(() => void this.fitNow());
  }

  /**
   * TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750: measure and tighten until the screen fits (structure-logic.ts `floorFitStep`). Every
   * step is drawn and measured again in the same frame, before it is painted (the step's update runs in the microtasks of this frame),
   * so the user sees only the layout that fits. The layout only tightens for a key, so this ends within a few steps; a key that keeps
   * coming back holds the tight layout (review F-3). The panels turned one at a time show the one worked on (review F-1); the list or the
   * card turned one at a time shows the card when the focus is in it, and the quick start's parts the part that holds the focus. The focus
   * stays where it was - the element, or the one drawn anew in its place, with a field's caret (review F-5) - and a pending list-or-card
   * focus moves once the layout holds.
   */
  private async fitNow() {
    if (this.fitting) return;
    this.fitting = true;
    const had = this.focusMark();
    try {
      for (let i = 0; i < 16; i++) {
        if (this.isUpdatePending) await this.updateComplete;
        await this.picture?.updateComplete;
        const read = this.fitRead();
        if (!read) break;
        let hold = false;
        if (read.key !== this.fit.key) {
          const r = fitRestarts(this.fitLog, read.key, performance.now());
          this.fitLog = r.log;
          hold = r.hold;
        }
        const next = floorFitStep(this.fit, read, hold);
        if (!next) break;
        if (next.steps && !this.fit.steps) {
          const panel = this.workingPanel();
          if (panel && (panel !== 'wizard' || this.canEdit)) this.step = panel;
        }
        if (next.one && !this.fit.one && had?.el.closest('[data-cell-edit], [data-blocked], [data-ask]')) this.detail = true;
        if (next.parts && !this.fit.parts) this.wizPart = (had?.el.closest<HTMLElement>('[data-wiz-part]')?.dataset.wizPart as 'counts' | 'naming' | undefined) ?? this.wizPart;
        this.fit = next;
        await this.updateComplete;
      }
    } finally {
      this.fitting = false;
    }
    if (had) this.restoreFocus(had);
    this.moveFocus();
  }

  /** The panel being worked on (review F-1): the last action's - touched, focused or chosen - else the one that holds the focus. */
  private workingPanel(): Step | null {
    const own = this.shadowRoot?.activeElement?.closest('.cols > [data-step]')?.getAttribute('data-step') as Step | null | undefined;
    return this.lastPanel ?? own ?? null;
  }

  private get picture(): TenantsStructurePicture | null {
    return this.renderRoot.querySelector('tenants-structure-picture');
  }

  /** What the screen measures for a step of the fit; null while there is nothing to fit (loading, the file import, no floor drawn). */
  private fitRead(): FloorFitRead | null {
    const sc = scrollParentOf(this);
    const panel = this.renderRoot.querySelector<HTMLElement>('[data-structure-floor]');
    if (!sc || !panel || !this.view || this.mode !== 'edit') return null;
    const shown = panel.getClientRects().length > 0;
    // side by side, the floor panel sets the height when its spacer is empty (the others are not taller)
    const spare = panel.querySelector<HTMLElement>(':scope > .grow')?.getBoundingClientRect().height ?? 0;
    const list = this.renderRoot.querySelector<HTMLElement>('[data-unit-list]');
    const cell = list?.querySelector<HTMLElement>('.ucell');
    const wide = !matchMedia(STEPS_MQ).matches;
    const over = sc.scrollHeight - sc.clientHeight;
    return {
      key: this.fitKey(sc), cap: this.cap, wide, over,
      floor: shown && spare < 1, list: shown && !!cell, canOne: this.canOne,
      step: (cell?.getBoundingClientRect().height ?? 0) + (list ? parseFloat(getComputedStyle(list).rowGap) || 0 : 0),
      picture: over > 0 && pictureFills(this.renderRoot.querySelector('[data-structure-building]')) ? this.picture?.measure() : undefined,
      wizard: (!wide || this.fit.steps) && this.canEdit && this.step === 'wizard',
    };
  }

  /**
   * What holds the focus in the screen, to keep it there after a new layout (null: the focus is elsewhere): the element; a selector by
   * its data attributes, to find the one drawn anew in its place (an apartment, the back or a page key, the card's name or area field);
   * and a field's caret (review F-5). In the building picture it is the key inside it: every floor is drawn to be measured, then the
   * floors of one page (TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760).
   */
  private focusMark(): FocusMark | null {
    const pic = this.picture?.shadowRoot;
    const root = pic?.activeElement ? pic : this.shadowRoot;
    const a = root?.activeElement;
    if (!root || !(a instanceof HTMLElement)) return null;
    let range: [number, number] | null = null;
    if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) {
      try {
        if (a.selectionStart !== null) range = [a.selectionStart, a.selectionEnd ?? a.selectionStart];
      } catch {
        // a field without a caret (a number)
      }
    }
    // its own data attributes: not those a design-system component puts on it (sw-field's data-sw-field-*, set after it is drawn)
    const data = a.getAttributeNames().filter((n) => n.startsWith('data-') && !n.startsWith('data-sw-'));
    return { el: a, root, sel: data.length ? a.localName + data.map((n) => `[${n}="${CSS.escape(a.getAttribute(n) ?? '')}"]`).join('') : null, range };
  }

  /** The focus lost to a new layout goes back: to the element, or to the one drawn anew in its place, with a field's caret. A key of the
   * picture that is not on the page shown (or a page key that turned off): to a floor of that page. */
  private restoreFocus(m: FocusMark) {
    if (m.root.activeElement) return;
    // drawn anew: the one element its selector finds (several - a plus key of three steppers - is no answer)
    const found = !m.el.isConnected && m.sel ? m.root.querySelectorAll<HTMLElement>(m.sel) : null;
    const el = m.el.isConnected ? m.el : found?.length === 1 ? found[0] : null;
    if (m.root !== this.shadowRoot && (!el || el.matches('[disabled]'))) return this.picture?.focusFloor();
    if (!el || !el.getClientRects().length) return;
    el.focus({ preventScroll: true });
    if (m.range && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
      try {
        el.setSelectionRange(m.range[0], m.range[1]);
      } catch {
        // a field without a caret
      }
    }
  }

  /** An editor on a floor with units, no dry run: the floor step can show the list or the chosen unit's card one at a time. */
  private get canOne(): boolean {
    return this.canEdit && !this.plan && !!this.floor?.units.length;
  }

  /**
   * The list-or-card view (measured: the list and the card do not fit the height together): the floor step shows the list or the chosen
   * unit's card (its question, its move of cards), never both. A reader, a dry run and an empty floor keep the one view (nothing to open).
   */
  private get oneAtATime(): boolean {
    return this.fit.one && this.canOne;
  }

  /** The card's back key: the list again, on the chosen unit's page with the unit still chosen (and focused); an open question is dropped. */
  private backToList() {
    this.detail = false;
    this.ask = null;
    this.blocked = null;
    this.moveTo = '';
    const i = this.floor?.units.findIndex((u) => u.key === this.unitKey) ?? -1;
    if (i >= 0) this.unitPage = Math.floor(i / this.perPage);
    this.focusAfter = 'cell';
  }

  /** The most rows a page of the floor editor's list shows at this width. */
  private get cap(): number {
    return this.phone ? ROWS_PHONE : this.tablet ? ROWS_TABLET : ROWS_DESKTOP;
  }

  /** How many units a page of the floor editor's list shows: two a row, the rows the measure leaves (never more than the width's). */
  private get perPage(): number {
    return 2 * Math.max(1, Math.min(this.cap, this.fit.rows));
  }

  /** The page size changed (the measure, a turned phone, a resized window): show the page that holds the chosen unit. */
  private keepPage() {
    const i = this.floor?.units.findIndex((u) => u.key === this.unitKey) ?? -1;
    this.unitPage = i >= 0 ? Math.floor(i / this.perPage) : 0;
  }

  /**
   * Turn the unit list's page. The chosen unit stays chosen (its card stays open). When the key that was pressed turns off (the first
   * or the last page), the focus moves to the first unit of the page shown instead of falling to the document.
   */
  private async turn(to: number, e: Event) {
    const key = e.currentTarget as HTMLButtonElement;
    const had = this.shadowRoot?.activeElement === key;
    this.unitPage = to;
    await this.updateComplete;
    if (had && key.disabled) this.renderRoot.querySelector<HTMLElement>('[data-unit-list] .ucell')?.focus();
  }

  private get kind(): SiteKind {
    return siteKindOf(this.summary?.buildings.find((b) => b.id === this.bid)?.kind ?? this.summary?.kind);
  }
  private t(key: TsKey, vars?: Record<string, string | number>) {
    return tw(key, this.kind, { units: unitsW(this.view?.floors.flatMap((f) => f.units) ?? [], this.kind), ...vars });
  }
  /** The same for what speaks of the chosen floor alone: a floor of apartments says apartments, whatever the garage below holds. */
  private tf(key: TsKey) {
    return this.t(key, { units: unitsW(this.floor?.units ?? [], this.kind) });
  }
  private get rows(): PicFloor[] {
    return this.plan ? planRows(this.plan) : storedRows(this.view?.floors ?? []);
  }
  private get stored(): PicFloor[] {
    return storedRows(this.view?.floors ?? []);
  }
  private get floor(): PicFloor | undefined {
    return this.stored.find((f) => f.key === this.floorKey);
  }
  private get canEdit(): boolean {
    return !!this.view?.can_edit;
  }

  private async load() {
    this.error = '';
    try {
      this.summary = await structureBuildings();
      if (!this.summary.buildings.some((b) => b.id === this.bid)) this.bid = this.summary.buildings[0]?.id ?? '';
      if (this.bid) await this.openBuilding(this.bid);
    } catch (err) {
      this.error = describeError(err) || this.t('loadError');
    }
  }

  private async openBuilding(id: string) {
    const mine = ++this.seq;
    this.bid = id;
    this.view = null;
    this.kept = [];
    this.wizPart = 'counts';
    this.clearPlan();
    this.note = '';
    try {
      const [v, types] = await Promise.all([structureEditor(id), unitTypes()]);
      if (mine !== this.seq) return;
      this.types = types;
      this.show(v);
    } catch (err) {
      if (mine === this.seq) this.error = describeError(err) || this.t('loadError');
    }
  }

  /** Draw a stored structure (every write answers one): keep the chosen floor and unit when they still exist.
   * STRUCTURE-SAVE-LOST-2820: also what is typed in a field of the unit and was not saved. The answer to the area used to write the stored name over a
   * new name that waited for its own save, and the other way round. A field that somebody else changed says what is stored, and the screen says so: the
   * next Enter would write over a value that nobody here saw. `own`: the save that this structure answers; its field is drawn as it is stored. `mine`:
   * the person here changed the unit in another way (a merge adds the areas), so a new value in it is nobody else's. */
  private show(v: TenantsStructureEditor, own?: FieldSave, mine = false) {
    const was = this.unit();
    const name = was && this.nameDraft.trim() !== was.label ? this.nameDraft : null;
    const area = was && this.typedArea() !== (was.area ?? null) ? this.areaDraft : null;
    this.view = v;
    const floors = storedRows(v.floors);
    if (!floors.some((f) => f.key === this.floorKey)) this.floorKey = floors.find((f) => f.units.length)?.key ?? floors[0]?.key ?? '';
    const f = floors.find((x) => x.key === this.floorKey);
    if (!f?.units.some((u) => u.key === this.unitKey)) this.unitKey = f?.units[0]?.key ?? '';
    const u = f?.units.find((x) => x.key === this.unitKey);
    this.nameDraft = u?.label ?? '';
    this.areaDraft = this.areaOfUnit(u);
    if (u && u.key === was?.key) {
      const saved = own?.key === u.key ? own.change : {};
      let theirs = false;
      if (name !== null && !('label' in saved) && name.trim() !== u.label) {
        if (u.label === was.label) this.nameDraft = name;
        else theirs = true;
      }
      if (area !== null && !('area_centi' in saved)) {
        const stored = this.areaDraft;
        this.areaDraft = area;
        if (this.typedArea() === (u.area ?? null)) this.areaDraft = stored;
        else if ((u.area ?? null) !== (was.area ?? null)) {
          this.areaDraft = stored;
          theirs = true;
        }
      }
      if (theirs && !mine) this.note = this.overtaken = this.t('moved');
    }
    if (f) this.unitPage = Math.min(this.unitPage, Math.max(0, Math.ceil(f.units.length / this.perPage) - 1));
    if (this.formFor !== v.building_id) {
      // a newly opened building: the quick start starts from the usual count of its floors (the median), 4 on an empty building
      this.formFor = v.building_id;
      const counts = floors.filter((x) => x.units.length).map((x) => x.units.length).sort((a, b) => a - b);
      const usual = counts.length ? counts[Math.floor((counts.length - 1) / 2)] : 4;
      this.form = { perFloor: Math.max(1, Math.min(STEPPER_MAX, usual)), topCount: null, ground: 'same', numbering: defaultNumbering(v.floors), addFloors: [] };
    }
  }

  /** What keeps a unit in place, in the site's word: its cards, and while customers are on also a customer. */
  private get stays(): Record<string, string> {
    return customersOn() ? { cards: this.t('cardsOrCustomer') } : {};
  }

  private clearPlan() {
    this.plan = null;
    this.planOf = null;
  }

  /** A write: busy while it runs, and the fields of the unit are read-only (its answer writes them again); a moved structure reloads the view and says
   * so; any other refusal is the note. `job`: the field that it saves; `chained`: it waited for the write before it. */
  private async write(fn: () => Promise<void>, job?: FieldSave, chained = false) {
    if (this.busy) return;
    this.busy = true;
    if (!chained) this.overtaken = '';
    let done = false;
    try {
      await fn();
      done = true;
      if (this.overtaken) this.note = this.overtaken;
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      if (code === 'tenants_structure_moved' || code === 'tenants_plan_changed' || code === 'tenants_unit_moved') {
        this.clearPlan();
        this.show(await structureEditor(this.bid));
        this.note = this.t('moved');
      } else if (code === 'tenants_unit_has_cards' && err instanceof ApiError) {
        this.blocked = { key: this.unitKey, n: Number((err.body.details as { cards?: number } | undefined)?.cards ?? 0) };
        this.ask = null;
      } else if (code === 'tenants_unit_held' && err instanceof ApiError) {
        // where the cards go (`moveTo`) is kept: the yes sends it again
        this.ask = { what: 'held', key: this.unitKey, who: ((err.body.details as { customers?: string[] } | undefined)?.customers ?? []).join(', ') };
        this.blocked = null;
      } else if (!job && this.ask && this.ask.what !== 'floor') {
        this.ask = { ...this.ask, why: describeError(err) };
      } else {
        this.note = this.whose(job, describeError(err));
      }
    } finally {
      this.busy = false;
      this.goOn(done, job);
    }
  }

  /** STRUCTURE-SAVE-LOST-2820: what Enter in a field asked to save while another write ran, in its order. It was dropped without a word. */
  private waiting: FieldSave[] = [];
  /** What was typed in a unit that is not on the screen, and was not saved: it is in its field again when the unit is chosen. */
  private kept: FieldSave[] = [];
  /** The words when somebody else changed a field that was typed in here; they hold until the saves that wait have ended, so that none of them takes
   * the words away. */
  private overtaken = '';

  /** Another unit may be on the screen by the time a save ends: the words say whose save it was. */
  private whose(job: FieldSave | undefined, words: string): string {
    const of = job && job.key !== this.unitKey ? this.anyUnit(job.key) : undefined;
    return of ? `${unitName(of)}: ${words}` : words;
  }

  private anyUnit(key: string): PicUnit | undefined {
    return this.stored.flatMap((f) => f.units).find((x) => x.key === key);
  }

  /** One field of one unit. During a write it waits for the end of that write, with its unit and its value: another unit may be chosen by then. */
  private saveField(key: string, change: FieldChange, typed: string) {
    const u = this.anyUnit(key);
    if (!u?.id) return;
    const job: FieldSave = { key, change, typed, seen: storedIn(u, change) };
    const others = (w: FieldSave) => w.key !== key || 'label' in w.change !== 'label' in change;
    this.kept = this.kept.filter(others);
    if (this.busy) {
      this.waiting = [...this.waiting.filter(others), job];
      return;
    }
    return this.send(job);
  }

  private send(job: FieldSave, chained = false) {
    return this.write(async () => {
      const u = this.anyUnit(job.key);
      // of the answer before it: the revision, whether there is still something to save, and whether the field is as it was seen
      const now = u && storedIn(u, job.change);
      if (!u?.id || now === ('label' in job.change ? job.change.label : job.change.area_centi)) return;
      if (now !== job.seen) {
        this.overtaken = this.whose(job, this.t('moved'));
        return;
      }
      this.show((await changeUnit(u.id, u.revision, job.change)).structure, job);
      this.note = '';
    }, job, chained);
  }

  /** The next save that waits. After a refusal nothing more is sent: the words of the refusal stay, and what was not saved is in its field again. */
  private goOn(done: boolean, job?: FieldSave) {
    const [next, ...rest] = this.waiting;
    this.waiting = done ? rest : [];
    if (done) return void (next && this.send(next, true));
    this.putBack([...(job ? [job] : []), ...(next ? [next, ...rest] : [])]);
  }

  /** Typed text back in its field: now, or when its unit is chosen (the person stays where they are). Not over a value of somebody else. */
  private putBack(jobs: FieldSave[]) {
    for (const j of jobs) {
      const u = this.anyUnit(j.key);
      if (!u || storedIn(u, j.change) !== j.seen) continue;
      if (j.key !== this.unitKey) this.kept = [...this.kept, j];
      else if ('label' in j.change) this.nameDraft = j.typed;
      else this.areaDraft = j.typed;
    }
  }

  private takeBack() {
    const mine = this.kept.filter((j) => j.key === this.unitKey);
    if (!mine.length) return;
    this.kept = this.kept.filter((j) => j.key !== this.unitKey);
    this.putBack(mine);
  }

  private setForm(part: Partial<WizardForm>) {
    this.form = { ...this.form, ...part };
    if (this.planOf === 'wizard') this.clearPlan();
  }

  private wizardBody() {
    return wizardInput(this.form, this.view?.floors ?? []);
  }

  private previewWizard() {
    return this.write(async () => {
      this.plan = await structureWizard(this.bid, this.wizardBody());
      this.planOf = 'wizard';
      this.note = '';
      this.step = 'building';
      // back in the quick start the key that applies the plan is the next one, also where its parts show one at a time
      this.wizPart = 'naming';
    });
  }

  private applyPlan() {
    const plan = this.plan;
    if (!plan) return;
    return this.write(async () => {
      const token = { revision: plan.revision, plan: plan.plan };
      const done = this.planOf === 'copy' ? await copyFloor(this.floorKey, [...this.copyTo], token) : await structureWizard(this.bid, this.wizardBody(), token);
      this.clearPlan();
      this.copyTo = new Set();
      if (done.structure) this.show(done.structure);
      this.note = this.t('saved');
    });
  }

  /** Remove the chosen floor - only an empty one this screen added (the server checks again: nothing else may use it). */
  private dropFloor(f: PicFloor) {
    if (!f.id) return;
    return this.write(async () => {
      const r = await removeTreeFloor(f.id as string);
      this.ask = null;
      this.floorKey = '';
      this.show(r.structure);
      this.note = this.t('floorRemoved', { name: f.name });
    });
  }

  private addFloor() {
    const d = this.floorDraft;
    if (!d || !d.name.trim()) return;
    return this.write(async () => {
      const r = await addTreeFloor(this.bid, d.name.trim(), d.level);
      this.floorDraft = null;
      this.clearPlan();
      this.floorKey = r.floor.id;
      this.show(r.structure);
      this.note = '';
    });
  }

  private pickUnit(key: string, floor?: string) {
    if (this.plan) return;
    if (floor && floor !== this.floorKey) {
      this.floorKey = floor;
      this.unitPage = 0;
      this.copyTo = new Set();
    }
    this.unitKey = key;
    const f = this.floor;
    const i = f?.units.findIndex((u) => u.key === key) ?? -1;
    if (i >= 0) this.unitPage = Math.floor(i / this.perPage);
    this.nameDraft = f?.units[i]?.label ?? '';
    this.areaDraft = this.areaOfUnit(f?.units[i]);
    this.takeBack();
    this.ask = null;
    this.blocked = null;
    this.step = 'floor';
    // TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750: a chosen unit opens its card (the list-or-card view shows it in the list's place)
    this.detail = true;
    this.focusAfter = 'back';
  }

  /** TENANTS-PAY-BY-SIZE-2730: a unit's stored area as the field shows it ('' for none). */
  private areaOfUnit(u: PicUnit | undefined): string {
    return areaText(u?.area ?? null, docLang(['en']));
  }

  /** The typed area: null to clear, a number of hundredths, or undefined when it is not an area (the save stays off). */
  private typedArea(): number | null | undefined {
    const t = this.areaDraft.trim();
    if (!t) return null;
    return areaOf(t) ?? undefined;
  }

  private saveArea() {
    const u = this.unit();
    const area = this.typedArea();
    if (!u?.id || area === undefined || area === (u.area ?? null)) return;
    return this.saveField(u.key, { area_centi: area }, this.areaDraft);
  }

  private pickFloor(key: string) {
    if (this.plan) return;
    this.floorKey = key;
    this.unitPage = 0;
    this.copyTo = new Set();
    this.unitKey = this.floor?.units[0]?.key ?? '';
    this.nameDraft = this.floor?.units[0]?.label ?? '';
    this.areaDraft = this.areaOfUnit(this.floor?.units[0]);
    this.takeBack();
    this.ask = null;
    this.blocked = null;
    this.step = 'floor';
    // a chosen floor opens on its list (the list-or-card view): the unit is chosen there
    this.detail = false;
  }

  private unit(key = this.unitKey): PicUnit | undefined {
    return this.floor?.units.find((u) => u.key === key);
  }

  private grow() {
    const f = this.floor;
    if (!f?.id) return;
    return this.write(async () => {
      const r = await addUnit(f.id as string);
      this.unitKey = r.unit.id;
      this.show(r.structure);
      this.nameDraft = r.unit.label;
      this.unitPage = Math.floor(Math.max(0, (this.floor?.units.length ?? 1) - 1) / this.perPage);
      this.note = '';
    });
  }

  private rename() {
    const u = this.unit();
    const label = this.nameDraft.trim();
    if (!u?.id || !label || label === u.label) return;
    return this.saveField(u.key, { label }, this.nameDraft);
  }

  /** UNIT-TYPES-2780: what the unit is called, or whether it is vacant (it keeps its type): written at once. */
  private setType(change: Pick<UnitChange, 'type' | 'vacant'>) {
    const u = this.unit();
    if (!u?.id) return;
    return this.write(async () => {
      this.show((await changeUnit(u.id as string, u.revision, change)).structure);
      this.note = '';
    });
  }

  private dropUnit(key: string, moveTo?: string, customerLeaves = false) {
    const u = this.unit(key);
    if (!u?.id) return;
    this.moveTo = moveTo ?? '';
    return this.write(async () => {
      const r = await removeUnit(u.id as string, u.revision, moveTo, customerLeaves);
      const to = moveTo ? unitName(this.stored.flatMap((f) => f.units).find((x) => x.id === moveTo)) : '';
      this.ask = null;
      this.blocked = null;
      this.moveTo = '';
      this.show(r.structure);
      this.note = moveTo ? this.t('movedDone', { n: r.moved, to, unit: unitName(u) }) : this.t('removeDone', { unit: unitName(u) });
      // the unit is gone: the list-or-card view returns to the list (on the unit chosen in its place)
      this.detail = false;
      this.focusAfter = 'cell';
    });
  }

  /** "Merge with the next": the next unit's cards move into this one and the next unit closes; this one keeps its name. */
  private merge(key: string) {
    const f = this.floor;
    const i = f?.units.findIndex((u) => u.key === key) ?? -1;
    const keep = f?.units[i];
    const gone = f?.units[i + 1];
    if (!keep?.id || !gone?.id) return;
    return this.write(async () => {
      const r = await mergeUnit(gone.id as string, gone.revision, keep.id as string, keep.revision);
      this.ask = null;
      this.unitKey = keep.key;
      this.show(r.structure, undefined, true);
      this.note = this.t('mergeDone', { a: unitName(gone), b: unitName(keep), n: r.moved ?? 0 });
      // the question is gone: the list-or-card view puts the focus back on the card (its back key)
      this.focusAfter = 'back';
    });
  }

  private previewCopy() {
    if (!this.floorKey || !this.copyTo.size) return;
    return this.write(async () => {
      this.plan = await copyFloor(this.floorKey, [...this.copyTo]);
      this.planOf = 'copy';
      this.note = '';
      this.step = 'building';
    });
  }

  private stepper(value: number, min: number, max: number, set: (n: number) => void, label: string, hook: string) {
    return html`<span class="num" role="group" aria-label=${label} data-stepper=${hook}>
      <sw-button size="sm" icon="minus" iconOnly round label=${this.t('less', { label })} ?disabled=${value <= min || this.busy} data-less @click=${() => set(value - 1)}></sw-button>
      <b>${value}</b>
      <sw-button size="sm" icon="plus" iconOnly round label=${this.t('more', { label })} ?disabled=${value >= max || this.busy} data-more @click=${() => set(value + 1)}></sw-button></span>`;
  }

  private chooser() {
    const list = this.summary?.buildings ?? [];
    if (list.length < 2) return nothing;
    if (list.length <= SEGMENTED_MAX) {
      return html`<sw-segmented size="sm" label=${this.t('building')} value=${this.bid} ?disabled=${this.busy} data-building-chooser
        .options=${list.map((b) => ({ value: b.id, label: b.name, attrs: { 'data-building': b.id } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => void this.openBuilding(String(e.detail.value))}></sw-segmented>`;
    }
    return html`<sw-field label=${this.t('building')}><select data-building-chooser ?disabled=${this.busy} .value=${this.bid} @change=${(e: Event) => void this.openBuilding((e.target as HTMLSelectElement).value)}>
      ${list.map((b) => html`<option value=${b.id} ?selected=${b.id === this.bid}>${b.name}</option>`)}</select></sw-field>`;
  }

  private wizard() {
    const v = this.view!;
    const tree = v.floors.length;
    const ex = numberingExample(this.form.numbering, 5, this.form.perFloor, this.form.perFloor * 4);
    const ground = v.floors.some((f) => f.level === 0);
    const top = this.form.topCount ?? this.form.perFloor;
    const d = this.floorDraft;
    // TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760: too low for all of it (measured), one part at a time - the counts, then the naming
    const parts = !!this.fit.parts;
    const naming = parts && this.wizPart === 'naming' && !d;
    const line = html`<div class="line"><span class="k">${this.t('floors')}<small>${this.t('floorsHint', { n: tree })}</small></span>
        <sw-button size="sm" icon="plus" ?disabled=${this.busy || !!d} data-add-floor title=${this.t('addFloorTitle')}
          @click=${() => (this.floorDraft = { level: nextLevel(v.floors.map((f) => f.level)), name: this.t('floorNameDefault', { n: nextLevel(v.floors.map((f) => f.level)) }) })}>${this.t('addFloor')}</sw-button></div>`;
    return html`<section class="panel" data-step="wizard" ?data-on=${this.step === 'wizard'} data-structure-wizard>
      ${naming ? html`<div class="dhead"><button type="button" class="pgkey backkey" data-wiz-back aria-label=${this.t('unitBack', { floor: this.t('step.wizard') })}
          @click=${() => void this.toPart('counts')}><sw-icon name="chevronBack" size="18"></sw-icon><span>${this.t('step.wizard')}</span></button>
        <h3><span>${this.t('wizMore')}</span></h3></div>` : html`<h3>${this.t('step.wizard')}</h3>`}
      ${d ? html`${parts ? nothing : line}<div class="box" data-floor-draft>
        <h4>${this.t('addFloorTitle')}</h4>
        <div class="row2"><sw-field label=${this.t('floorName')}><input class="in" dir="auto" data-floor-name .value=${d.name} maxlength="120"
            @input=${(e: Event) => (this.floorDraft = { ...d, name: (e.target as HTMLInputElement).value })} /></sw-field>
          <sw-field label=${this.t('floorLevel')}><input class="in" type="number" inputmode="numeric" data-floor-level .value=${String(d.level)} min=${v.limits.level_min} max=${v.limits.level_max}
            @input=${(e: Event) => (this.floorDraft = { ...d, level: Number((e.target as HTMLInputElement).value) || 0 })} /></sw-field></div>
        <p class="hint">${this.t('addFloorHint')}</p>
        <div class="foot"><sw-button size="sm" variant="primary" ?disabled=${this.busy || !d.name.trim()} data-add-floor-save @click=${() => void this.addFloor()}>${this.t('add')}</sw-button>
          <sw-button size="sm" variant="ghost" @click=${() => (this.floorDraft = null)}>${this.t('cancel')}</sw-button></div></div>` : html`
      <div class="wz">${naming ? nothing : html`<div class="wzp" data-wiz-part="counts">
        ${line}
        <div class="line"><span class="k">${this.t('perFloor')}<small>${this.t('perFloorHint', { type: typeWord(this.types?.types ?? [], v.default_type ?? v.fallback_type, 'many') })}</small></span>${this.stepper(this.form.perFloor, 0, Math.min(STEPPER_MAX, v.limits.per_floor), (n) => this.setForm({ perFloor: n }), this.t('perFloor'), 'per')}</div>
        <div class="line"><span class="k">${this.t('topFloor')}</span>${this.stepper(top, 0, Math.min(STEPPER_MAX, v.limits.per_floor), (n) => this.setForm({ topCount: n }), this.t('topFloor'), 'top')}</div></div>`}
        ${parts && !naming ? nothing : html`<div class="wzp" data-wiz-part="naming">
        <div class="stack"><span class="k">${this.t('numbering')}${ex ? html`<small dir="auto">${this.t('numExample', { ex })}</small>` : nothing}</span>
          <sw-segmented size="sm" block label=${this.t('numbering')} data-numbering .value=${this.form.numbering}
            .options=${(['run', 'floor', 'keep'] as const).map((n) => ({ value: n, label: this.t(`num.${n}`) }))}
            @change=${(e: CustomEvent<SegmentedChange>) => this.setForm({ numbering: e.detail.value as WizardForm['numbering'] })}></sw-segmented></div>
        ${ground ? html`<div class="stack"><span class="k">${this.t('ground')}</span>
          <sw-segmented size="sm" block label=${this.t('ground')} data-ground .value=${this.form.ground}
            .options=${(['same', 'shops', 'none'] as const).map((g) => ({ value: g, label: g === 'shops' ? typeWord(this.types?.types ?? [], 'shop', 'many') : this.t(`ground.${g}`) }))}
            @change=${(e: CustomEvent<SegmentedChange>) => this.setForm({ ground: e.detail.value as Ground })}></sw-segmented></div>` : nothing}</div>`}</div>
      <div class="grow"></div>
      ${parts && !naming ? html`<div class="foot"><span class="sp"></span><sw-button size="sm" variant="primary" data-wiz-next @click=${() => void this.toPart('naming')}>${this.t('wizNext')}</sw-button></div>`
        : html`<div class="foot ends" data-wiz-part="naming">
        <sw-button size="sm" ?disabled=${this.busy || !tree} data-wizard-preview @click=${() => void this.previewWizard()}>${this.t('preview')}</sw-button>
        <sw-button size="sm" variant="primary" ?disabled=${this.busy || this.planOf !== 'wizard' || !this.plan || planEmpty(this.plan.totals)} data-wizard-apply
          @click=${() => void this.applyPlan()}>${this.t('applyAll')}</sw-button></div>`}`}
      ${parts && !naming ? nothing : html`<p class="who">${this.t('wizWho', this.stays)}</p>`}
    </section>`;
  }

  /** The quick start's other part (one at a time), with the focus on the key that leads back or on. */
  private async toPart(part: 'counts' | 'naming') {
    this.wizPart = part;
    await this.updateComplete;
    const key = this.renderRoot.querySelector<HTMLElement>(part === 'naming' ? '[data-wiz-back]' : '[data-wiz-next]');
    (key?.shadowRoot?.querySelector<HTMLElement>('button') ?? key)?.focus({ preventScroll: true });
  }

  private buildingPanel() {
    const v = this.view!;
    const b = this.summary?.buildings.find((x) => x.id === this.bid);
    const rows = this.rows;
    const n = rows.reduce((s, f) => s + f.units.length, 0);
    return html`<section class="panel" data-step="building" ?data-on=${this.step === 'building'} data-structure-building>
      <h3>${b?.name ?? ''}<small data-structure-counts>${this.t('picTitle', { n, floors: rows.length, units: unitsW(rows.flatMap((f) => f.units), this.kind) })}</small></h3>
      ${this.plan ? html`<div class="box" data-plan=${this.planOf ?? ''}>
        <div class="tags" data-plan-tags>${planEmpty(this.plan.totals) ? html`<span class="tag">${this.t('plan.none')}</span>`
          : planTags(this.plan.totals).map((g) => html`<span class="tag" data-tone=${g.tone} data-tag=${g.key}>${this.t(g.key, { n: g.n, ...this.stays })}</span>`)}</div>
        <div class="foot"><span class="hint" role="status">${this.t('planNote')}</span>
          <sw-button size="sm" variant="ghost" data-plan-cancel @click=${() => { this.clearPlan(); this.note = ''; }}>${this.t('cancel')}</sw-button>
          ${this.planOf === 'copy' ? html`<sw-button size="sm" variant="primary" ?disabled=${this.busy || planEmpty(this.plan.totals)} data-copy-apply @click=${() => void this.applyPlan()}>${this.t('confirm')}</sw-button>` : nothing}
        </div></div>` : nothing}
      ${v.floors.length ? html`<tenants-structure-picture .rows=${rows} .types=${this.types?.types ?? []} .pages=${this.fit.pages ?? ONE_PAGE} kind=${this.kind} current=${this.plan ? '' : this.floorKey} active=${this.plan ? '' : this.unitKey}
          ?interactive=${!this.plan} label=${b?.name ?? ''} @floor-pick=${(e: CustomEvent<{ key: string }>) => this.pickFloor(e.detail.key)}
          @unit-pick=${(e: CustomEvent<{ key: string; floor: string }>) => this.pickUnit(e.detail.key, e.detail.floor)}></tenants-structure-picture>`
        : html`<sw-state-panel icon="floor" state="empty" compact heading=${this.t('noFloors')} hint=${this.t('noFloorsHint')} data-structure-state="no-floors"></sw-state-panel>`}
      ${this.note ? html`<p class="note" role="status" data-structure-note>${this.note}</p>` : nothing}
    </section>`;
  }

  private floorPanel() {
    const f = this.floor;
    if (!f) return html`<section class="panel" data-step="floor" ?data-on=${this.step === 'floor'} data-structure-floor></section>`;
    const cards = this.view!.floors.find((x) => x.id === f.id)?.cards ?? 0; // each person once (the units' counts are not added up)
    const u = this.unit();
    // by key: `this.floor` builds the rows afresh on every read, so the unit from this.unit() is never the same object as f's (an
    // indexOf here found nothing and left "merge" disabled for every unit - RELEASE-2690-TRAIN)
    const i = u ? f.units.findIndex((x) => x.key === u.key) : -1;
    const next = i >= 0 ? f.units[i + 1] : undefined;
    const per = this.perPage;
    const pages = Math.max(1, Math.ceil(f.units.length / per));
    const page = Math.min(this.unitPage, pages - 1);
    const shown = f.units.slice(page * per, page * per + per);
    const edit = this.canEdit && !this.plan;
    const targets = this.blocked ? moveTargets(this.stored, u?.id ?? '') : [];
    const others = this.stored.filter((x) => x.key !== f.key && x.id);
    // TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750: the list-or-card view (measured) shows the list (with the copy box and the note) or
    // the card alone
    const one = this.oneAtATime;
    const alone = one && this.detail;
    const cardArea = one && !alone ? nothing : !edit ? html`<p class="hint" data-structure-readonly>${this.canEdit ? this.t('planNote') : this.t('readOnly')}</p>`
        : this.blocked && u ? html`<div class="box stop" role="alert" data-blocked=${u.label}>
            <p>${this.t('blocked', { unit: unitName(u), n: this.blocked.n })}</p>
            <sw-field label=${this.t('moveTo')}><select data-move-to .value=${this.moveTo} @change=${(e: Event) => (this.moveTo = (e.target as HTMLSelectElement).value)}>
              <option value="" ?selected=${!this.moveTo}>—</option>
              ${targets.map((x) => html`<option value=${x.id} ?selected=${x.id === this.moveTo}>${x.floor} · ${x.unit}</option>`)}</select></sw-field>
            <div class="foot"><sw-button size="sm" variant="danger" ?disabled=${this.busy || !this.moveTo} data-move-remove @click=${() => void this.dropUnit(u.key, this.moveTo)}>${this.t('moveAndRemove')}</sw-button>
              <sw-button size="sm" variant="ghost" @click=${() => { this.blocked = null; this.moveTo = ''; }}>${this.t('cancel')}</sw-button></div></div>`
        : this.ask?.what === 'floor' ? html`<div class="box" role="alertdialog" aria-label=${this.t('floorRemoveAsk', { name: f.name })} data-ask="floor">
            <p class="note">${this.t('floorRemoveAsk', { name: f.name })}</p>
            <div class="foot"><sw-button size="sm" variant="danger" ?disabled=${this.busy} data-ask-yes @click=${() => void this.dropFloor(f)}>${this.t('floorRemove')}</sw-button>
              <sw-button size="sm" variant="ghost" @click=${() => (this.ask = null)}>${this.t('cancel')}</sw-button></div></div>`
        : this.ask ? this.askBox(f, this.ask)
        : u ? html`<div class="box" data-cell-edit=${u.label}>
            <div class="row2"><sw-field class="name-field" label=${this.t('unitName')} hint=${this.t('unitNameHint')}><input class="in" dir="auto" data-unit-name
                title=${this.t('unitNameHint')} maxlength=${this.view!.limits.label_max} ?readonly=${this.busy}
                .value=${this.nameDraft} @input=${(e: Event) => (this.nameDraft = (e.target as HTMLInputElement).value)}
                @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') void this.rename(); }} /></sw-field>
              <sw-button size="sm" ?disabled=${this.busy || !this.nameDraft.trim() || this.nameDraft.trim() === u.label} data-rename @click=${() => void this.rename()}>${this.t('saveName')}</sw-button></div>
            <div class="row2"><sw-field inline label=${this.t('unitArea')} unit=${this.t('sqm')}><input class="in" dir="ltr" inputmode="decimal" data-unit-area maxlength="10"
                title=${this.t('unitAreaHint')} .value=${this.areaDraft} ?readonly=${this.busy}
                @input=${(e: Event) => (this.areaDraft = (e.target as HTMLInputElement).value)}
                @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') void this.saveArea(); }} /></sw-field>
              <sw-button size="sm" ?disabled=${this.busy || this.typedArea() === undefined || this.typedArea() === (u.area ?? null)} data-area-save @click=${() => void this.saveArea()}>${this.t('saveArea')}</sw-button></div>
            <div class="row2"><sw-field inline label=${this.t('kind')}><select data-unit-type ?disabled=${this.busy} .value=${live(u.type ?? '')}
                @change=${(e: Event) => void this.setType({ type: (e.target as HTMLSelectElement).value })}>
                ${u.type ? nothing : html`<option value="" selected disabled>—</option>`}
                ${(this.types?.types ?? []).map((x) => html`<option value=${x.key} ?selected=${x.key === u.type}>${inLang(x.one)}</option>`)}</select></sw-field>
              <button type="button" class="pill" aria-pressed=${u.kind === 'vacant' ? 'true' : 'false'} data-vacant ?disabled=${this.busy}
                @click=${() => void this.setType({ vacant: u.kind !== 'vacant' })}>${this.t('k.vacant')}</button></div>
            <div class="foot"><sw-button size="sm" ?disabled=${this.busy || !next} data-merge title=${next ? this.t('mergeWith', { unit: unitName(next) }) : ''}
              @click=${() => (this.ask = { what: 'merge', key: u.key })}><span class="cut">${next ? this.t('mergeWith', { unit: unitName(next) }) : this.t('merge')}</span></sw-button>
              <span class="sp"></span><sw-button size="sm" variant="danger" icon="trash" ?disabled=${this.busy} data-remove
                @click=${() => (u.cards ? (this.blocked = { key: u.key, n: u.cards }) : (this.ask = { what: 'remove', key: u.key }))}>${this.t('remove')}</sw-button></div></div>`
        : html`<p class="hint">${this.t('pickUnit')}</p>`;
    const view = one ? (alone ? 'card' : 'list') : nothing;
    if (alone) {
      return html`<section class="panel" data-step="floor" ?data-on=${this.step === 'floor'} data-structure-floor=${f.key} data-view=${view}>
        ${this.cardHead(f, u)}${cardArea}</section>`;
    }
    return html`<section class="panel" data-step="floor" ?data-on=${this.step === 'floor'} data-structure-floor=${f.key} data-view=${view}>
      <h3><span>${f.name}</span><small>${this.t('floorCards', { n: cards })}</small><span class="sp"></span>
        ${edit ? this.stepper(f.units.length, 0, this.view!.limits.per_floor, (n) => (n > f.units.length ? void this.grow() : this.shrink(f)),
          this.tf('unitsOnFloor'), 'floor') : nothing}</h3>
      ${f.units.length ? this.unitList(shown, page, pages, f.units.length)
        : html`<p class="hint" data-structure-state="no-units">${this.t('noUnitsOnFloor')}</p>
          ${edit && f.removable && this.ask?.what !== 'floor' ? html`<div class="foot"><span class="sp"></span><sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.busy}
            data-floor-remove @click=${() => { this.blocked = null; this.ask = { what: 'floor', key: f.key }; }}>${this.t('floorRemove')}</sw-button></div>` : nothing}`}
      ${cardArea}
      ${edit && others.length ? html`<div class="box" data-copy-box><h4>${this.t('copyTitle')}</h4>
        <div class="tags">${others.slice(0, 12).map((x) => html`<button type="button" class="pill" aria-pressed=${this.copyTo.has(x.key) ? 'true' : 'false'} data-copy-to=${x.level}
          aria-label=${x.name} @click=${() => { const s = new Set(this.copyTo); if (s.has(x.key)) s.delete(x.key); else s.add(x.key); this.copyTo = s; }}>${x.level}</button>`)}
          <sw-button size="sm" icon="copy" ?disabled=${this.busy || !this.copyTo.size} data-copy @click=${() => void this.previewCopy()}>${this.t('copy')}</sw-button></div></div>` : nothing}
      <div class="grow"></div>
      <p class="who">${this.t('who')}</p>
    </section>`;
  }

  /**
   * TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750: the head of the card shown alone in the list-or-card view - the back key (the floor's
   * name beside a back chevron that turns with the reading direction; its name says where it goes) and the unit the card is about.
   */
  private cardHead(f: PicFloor, u: PicUnit | undefined) {
    return html`<div class="dhead"><button type="button" class="pgkey backkey" data-unit-back aria-label=${this.t('unitBack', { floor: f.name })}
        @click=${() => this.backToList()}><sw-icon name="chevronBack" size="18"></sw-icon><span>${f.name}</span></button>
      ${u ? html`<h3 data-unit-title><span>${unitName(u)}</span>${
        u.cards ? html`<small>${unitPeople(u.cards, u, this.kind)}</small>` : nothing}</h3>` : nothing}</div>`;
  }

  /**
   * The floor editor's unit list, one page of it (as many rows as the measure leaves, never more than the width's). A phone: "previous"
   * and "next" at the list's two sides, as tall as its rows. A tablet and a computer: the two keys one above the other at the list's
   * end, together as tall as its rows (TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750; the computer's row of keys under the list cost a row
   * of apartments, TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750). Beside the list, the page's place for a screen reader, and a short last
   * page keeps the rows of a full one.
   */
  private unitList(shown: PicUnit[], page: number, pages: number, total: number) {
    const per = this.perPage;
    const list = html`<div class="ulist" role="group" aria-label=${this.tf('unitsOnFloor')} data-unit-list>${shown.map((x) => html`<button type="button" class="ucell"
        aria-current=${x.key === this.unitKey ? 'true' : 'false'} data-cell=${x.label} ?data-empty=${x.kind === 'vacant'} @click=${() => this.pickUnit(x.key)}>
        <b title=${unitName(x)}>${unitName(x)}</b>${x.cards ? html`<small>${unitPeople(x.cards, x, this.kind)}</small>` : x.kind === 'vacant' ? html`<small>${this.t('k.vacant')}</small>` : nothing}</button>`)}${
      pages > 1 ? Array.from({ length: per - shown.length }, () => html`<span class="uslot" aria-hidden="true"></span>`) : nothing}</div>`;
    if (pages <= 1) return list;
    // the phone's keys read in the page's direction: "previous" at the start, "next" at the end (the chevrons turn with the direction);
    // the wider screens' stand one above the other at the end, up and down (a key at either side took two cells' width of the tablet's
    // narrow column)
    const prev = (icon: 'chevronBack' | 'chevronUp') => html`<button type="button" class="pgkey" data-unit-prev ?disabled=${page === 0}
      aria-label=${this.tf('unitsPrev')} @click=${(e: Event) => void this.turn(page - 1, e)}><sw-icon name=${icon} size="18"></sw-icon></button>`;
    const next = (icon: 'chevron' | 'chevronDown') => html`<button type="button" class="pgkey" data-unit-next ?disabled=${page >= pages - 1}
      aria-label=${this.tf('unitsNext')} @click=${(e: Event) => void this.turn(page + 1, e)}><sw-icon name=${icon} size="18"></sw-icon></button>`;
    const from = page * per + 1;
    const place = html`<span class="sr" role="status" data-unit-page>${this.t('unitsPage', { from, to: Math.min(total, from + per - 1), n: total })}</span>`;
    return this.phone ? html`<div class="paged" data-unit-pager>${prev('chevronBack')}${list}${next('chevron')}${place}</div>`
      : html`<div class="paged" data-unit-pager>${list}<div class="pgcol">${prev('chevronUp')}${next('chevronDown')}</div>${place}</div>`;
  }

  /** "One fewer" on a floor: the last unit is chosen; it is removed after a confirmation, or - holding cards - only with a move. */
  private shrink(f: PicFloor) {
    const last = f.units[f.units.length - 1];
    if (!last) return;
    this.unitKey = last.key;
    this.nameDraft = last.label;
    this.unitPage = Math.floor((f.units.length - 1) / this.perPage);
    this.moveTo = '';
    // the question about the last unit stands in the card's place (the list-or-card view shows it instead of the list)
    this.detail = true;
    this.focusAfter = 'back';
    if (last.cards) {
      this.ask = null;
      this.blocked = { key: last.key, n: last.cards };
    } else {
      this.blocked = null;
      this.ask = { what: 'drop', key: last.key };
    }
  }

  private askBox(f: PicFloor, ask: NonNullable<Ask>) {
    const u = f.units.find((x) => x.key === ask.key);
    if (!u) return nothing;
    const i = f.units.indexOf(u);
    const next = f.units[i + 1];
    const no = html`<sw-button size="sm" variant="ghost" data-ask-no @click=${() => { this.ask = null; this.moveTo = ''; }}>${this.t('cancel')}</sw-button>`;
    if (ask.why) return html`<div class="box stop" role="alert" data-ask-why><p>${ask.why}</p><div class="foot">${no}</div></div>`;
    const text = ask.what === 'merge' && next ? this.t(customersOn() ? 'mergeAskCustomer' : 'mergeAsk', { a: unitName(next), b: unitName(u) })
      : ask.what === 'held' ? this.t('heldAsk', { unit: unitName(u), who: ask.who ?? '' }) : this.t('removeAsk', { unit: unitName(u) });
    const yes = () => (ask.what === 'merge' ? this.merge(u.key) : ask.what === 'held' ? this.dropUnit(u.key, this.moveTo || undefined, true) : this.dropUnit(u.key));
    return html`<div class="box" role="alertdialog" aria-label=${text} data-ask=${ask.what}>
      <p class="note">${text}</p>
      <div class="foot"><sw-button size="sm" variant=${ask.what === 'merge' ? 'primary' : 'danger'} ?disabled=${this.busy} data-ask-yes
          @click=${() => void yes()}>${ask.what === 'merge' ? this.t('merge') : this.t('remove')}</sw-button>
        ${no}</div></div>`;
  }

  render() {
    if (this.error && !this.summary) return html`<sw-state-panel state="error" heading=${this.t('loadError')} hint=${this.error} actionLabel=${this.t('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.summary) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!this.summary.buildings.length) return html`<sw-state-panel icon="building" state="empty" heading=${this.t('noBuildings')} hint=${this.t('noBuildingsHint')} data-structure-state="no-buildings"></sw-state-panel>`;
    const head = html`<div class="top" ?data-brief=${this.summary.buildings.length > 1 || !!this.plan} ?data-paged=${this.pages.length > 1}><div class="t"><h2>${this.t('title')}</h2><p class="sub">${this.t('sub')}</p></div>${this.chooser()}
      ${this.pageRow()}</div>`;
    if (this.error) return html`${head}<sw-state-panel state="error" heading=${this.t('loadError')} hint=${this.error} actionLabel=${this.t('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.view) return html`${head}<sw-state-panel state="loading"></sw-state-panel>`;
    if (this.mode === 'import') {
      const b = this.summary.buildings.find((x) => x.id === this.bid);
      return html`${head}<tenants-import .view=${this.view} .types=${this.types} building-name=${b?.name ?? ''} kind=${this.kind}
        @types=${(e: CustomEvent<{ types: TenantUnitTypes }>) => (this.types = e.detail.types)}
        @imported=${(e: CustomEvent<{ structure: TenantsStructureEditor }>) => this.show(e.detail.structure)}></tenants-import>`;
    }
    if (this.mode === 'types' && this.types) {
      return html`${head}<tenants-structure-types .view=${this.view} .types=${this.types} kind=${this.kind}
        @structure=${(e: CustomEvent<{ structure: TenantsStructureEditor }>) => this.show(e.detail.structure)}></tenants-structure-types>`;
    }
    const steps = (['wizard', 'building', 'floor'] as const).filter((s) => s !== 'wizard' || this.canEdit);
    return html`${head}
      <sw-segmented class="steps" size="sm" block label=${this.t('steps')} data-structure-steps .value=${this.step}
        .options=${steps.map((s) => ({ value: s, label: this.t(`step.${s}`), attrs: { 'data-step-key': s } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => (this.step = e.detail.value as Step)}></sw-segmented>
      <div class="cols" ?data-ro=${!this.canEdit} data-structure-edit>${this.canEdit ? this.wizard() : nothing}${this.buildingPanel()}${this.floorPanel()}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-structure': TenantsStructure;
  }
}
