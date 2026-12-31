import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-field';
import '../components/sw-segmented';
import '../components/sw-place-tree';
import '../components/sw-table';
import '../components/sw-pager';
import '../components/sw-state-panel';
import '../components/sw-icon';
import { fitRows, type FitCap } from '../components/fit-rows';
import type { SegmentedChange } from '../components/sw-segmented';
import type { TableColumn } from '../components/sw-table';
import type { PlaceRow } from '../screens/wiskey-stations-logic';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import { buildAreaTree, countMeters, totalParts, type Meter } from '../api/electricity-meters';
import { saidOf, saidText, virtualLoad } from '../electricity/totals';
import { TotalsRead } from '../electricity/totals-read';
import { href } from '../electricity/elec-routes';
import { STATUS_CLASS, STATUS_LABEL } from '../electricity/meter-card';
import { toneOf } from '../electricity/table-tones';
import { fmtInt, fmtKwh } from '../electricity/format';
import './chart';
import { typesOf, type Control } from './data';
import { dayLine, peakOf, type Lines } from './lines';
import {
  ALERT_KINDS, PHASES, UNITS, feederOf, fixed, groupMeters, isLate, isLive, isOld, lookOf, matches, num, pageLines, read, show, showLoad, shown, spread, stands, tileGrid,
  type ControlMeter, type GroupBy, type Look, type MeterAlert, type MeterGroup, type ValueKey,
} from './model';
import { ALERT_ICON, BoxController, GROUPS, alertName, alertsText, calc, controlHref, go, meterHref, partSilent, readText, rem, sayState, spark, stateChip, unitOf, val, whyNot, type Group } from './parts';
import { cardLook, mcCss, seriesCss } from './styles';
import { TabRows } from './tabs';
import { now } from './time';
import { clock, sinceText } from './when';
import { isVirtual, type VirtualItem } from '../api/electricity-virtual';
import { vt } from '../i18n/virtual-meters';
import { countedMark, virtualMark } from '../virtual-meters/marks';
import { asMeter, isPart, linesOf } from '../virtual-meters/model';
import { VirtualData, virtualStore } from '../virtual-meters/store';
import { countedText, lackText, placeText } from '../virtual-meters/words';

/** The place that lists the virtual meters alone, and the group they stand in. */
const VIRTUAL = '_virtual';

type Row = Record<string, unknown> & { id: string; m: ControlMeter; head?: { label: string; count: string } };
const HEAD = 'font-variant-numeric:tabular-nums';
/** How many meters a group has, in words, and each of the two in a direction of its own: "floor 1" and "2 meters" must not be read as 12. */
const headCount = (l: { count: number; more: boolean }): string => (l.more ? mt('contd') : l.count === 1 ? mt('metersOne') : mt('metersN', { n: l.count }));

/** A value a sum of meters does not have. */
const NONE = (): TemplateResult => html`<span style="color:var(--sw-text-3)" title=${vt('onlyLoad')} role="img" aria-label=${vt('onlyLoad')}>–</span>`;

/**
 * METER-CONTROL-2780: all the meters - the load, the use and the state of the building (or of the chosen floor) on top, and under them
 * every meter with its values: a list in pages, or all of them at once as tiles. Never scrolls: the rows of a page and the size of a tile come
 * from the room there is.
 */
@customElement('mc-overview')
export class McOverview extends LitElement {
  @property({ attribute: false }) data: Control | null = null;
  @property({ attribute: false }) lines: Lines | null = null;
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';
  @property({ type: Boolean }) canManage = false;
  @state() private page = 1;
  /** The rows of a page of the table, by what is on the screen, and the count that holds while the box is no higher (components/fit-rows.ts). */
  @state() private rowsFit = 0;
  private rowsCap?: FitCap;
  /** A page has four rows at least, whatever its first row promised, until so few were drawn and still cut (a low box: large buttons, a tall row of tabs). */
  @state() private least = 4;
  private cutBy = '';
  @state() private headH = 37;
  /** What gave way in a table that is wider than its card, one step at a time: 1 the words of an alert (its mark says them), 2 the line of the
   * day and the hour of the reading, 3 the hour beside the state of a late meter. The language and the numbers decide it, so it is measured. */
  @state() private give = 0;
  private gave = '';
  private readonly box = new BoxController(this, '.list');
  private readonly side = new BoxController(this, '.main');
  /** The page of the floors; 0 = the one of the chosen floor. */
  @state() private treePage = 0;
  private readonly rows = new TabRows(this);

  static styles = [
    seriesCss,
    mcCss,
    css`
      :host {
        display: grid;
        grid-template-columns: 15rem minmax(0, 1fr);
        gap: var(--sw-s-4);
        min-block-size: 0;
        block-size: 100%;
      }
      :host([layout='mid']),
      :host([layout='phone']) {
        grid-template-columns: minmax(0, 1fr);
      }
      .tree {
        min-block-size: 0;
        overflow: hidden;
        align-self: start;
        max-block-size: 100%;
        box-sizing: border-box;
        padding: var(--sw-s-3) var(--sw-s-2);
        ${cardLook}
        --sw-touch-desktop: 2.25rem;
      }
      .main {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        min-block-size: 0;
      }
      /* ---- the summary: one band, four readings */
      .band {
        flex: none;
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1.15fr) minmax(0, 1.3fr) minmax(0, 1.15fr);
        ${cardLook}
      }
      .cell {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-1);
        min-inline-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
      }
      .cell + .cell {
        border-inline-start: thin solid var(--sw-border);
      }
      .mains {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        padding: var(--sw-s-2) var(--sw-s-4);
        border-block-start: thin solid var(--sw-border);
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
      }
      .mains sw-icon {
        flex: none;
      }
      .mains .linkbtn {
        display: inline;
      }
      .lbl {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .big {
        align-self: flex-start;
        font-size: 2.25rem;
        font-weight: var(--sw-fw-semibold);
        line-height: 1.15;
        letter-spacing: -0.02em;
      }
      .big .u {
        font-size: var(--sw-fs-md);
        letter-spacing: 0;
      }
      .mid {
        font-size: 1.6rem;
      }
      .sub {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      /* what stands beside today's use: one line that adds nothing to the height of the band */
      .sub.beside {
        margin-block-start: calc(-1 * var(--sw-s-1));
        font-size: var(--sw-fs-xs);
        line-height: 1.25;
      }
      .sub.virtual {
        font-size: var(--sw-fs-xs);
        line-height: 1.25;
        color: var(--sw-text);
      }
      .mains.beside {
        padding-block: var(--sw-s-1);
        font-size: var(--sw-fs-xs);
      }
      .load {
        flex-direction: row;
        gap: var(--sw-s-4);
      }
      .load > div {
        flex: none;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-1);
      }
      .load .none {
        flex: 1;
        align-self: center;
        text-align: center;
      }
      .load mc-chart {
        flex: 1;
        min-block-size: 6.75rem;
        block-size: auto;
      }
      .pair {
        display: grid;
        gap: 0.3rem;
        margin-block-start: auto;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .pair i {
        display: block;
        block-size: 0.4rem;
        border-radius: var(--sw-r-pill);
        background: var(--mc-1);
      }
      .pair .prev {
        background: var(--mc-soft);
      }
      /* the wall: one cell for each meter, in the order of the building */
      .wall {
        display: grid;
        grid-template-columns: repeat(18, minmax(0, 1fr));
        gap: 0.15rem;
        margin-block-start: auto;
      }
      .wall a {
        block-size: 0.8rem;
        border-radius: 0.15rem;
        background: color-mix(in oklab, var(--sw-success) 62%, var(--sw-surface));
      }
      .wall a[data-s='alert'] {
        background: var(--sw-warning);
      }
      /* hollow = nothing was read */
      .wall a[data-s='silent'] {
        background: transparent;
        box-shadow: inset 0 0 0 0.13rem var(--sw-warning);
      }
      .wall a[data-s='never'],
      .wall a[data-s='paused'] {
        background: transparent;
        box-shadow: inset 0 0 0 0.09rem var(--sw-border-strong);
      }
      .wall a[data-off] {
        opacity: 0.22;
      }
      .wall a:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.1rem;
      }
      /* with the tiles below, the band is a line of readings: every meter is on the screen already */
      .band[data-slim] mc-chart {
        min-block-size: 4rem;
      }
      .band[data-slim] .kinds {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: var(--sw-s-4);
      }
      .band[data-slim] {
        grid-template-columns: minmax(0, 1.8fr) minmax(0, 0.95fr) minmax(0, 0.7fr) minmax(0, 1.75fr);
      }
      :host([layout='mid']) .band[data-slim] {
        grid-template-columns: minmax(0, 1.45fr) minmax(min-content, 0.95fr) minmax(0, 0.8fr) minmax(0, 1.9fr);
      }
      .kinds {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.1rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .kinds a {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        line-height: 1.45;
        text-decoration: none;
      }
      .kinds a b {
        margin-inline-start: auto;
        color: var(--sw-text);
        font-variant-numeric: tabular-nums;
      }
      .kinds sw-icon {
        flex: none;
        color: var(--sw-warning-text);
      }
      .kinds .silent sw-icon {
        color: var(--sw-warning-text);
      }
      .kinds .never sw-icon {
        color: var(--sw-text-3);
      }
      .kinds a:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        border-radius: var(--sw-r-2xs);
      }
      /* ---- the tools */
      .tools {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .tools sw-field {
        flex: 0 1 15rem;
        min-inline-size: 0;
      }
      /* the menus and the look of the list go to a second line together when the menus are large (the capsule look, the large size) */
      .menus {
        flex: 1 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
        max-inline-size: 100%;
      }
      .tools sw-dropdown {
        flex: none;
      }
      .tools .push {
        margin-inline-start: auto;
      }
      /* ---- the list */
      .card {
        flex: 1 1 0;
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        overflow: hidden;
        ${cardLook}
      }
      .card[data-plain] {
        padding: var(--sw-s-2);
      }
      .list {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      sw-table {
        --sw-table-cell-pad: 0.4rem 0.7rem;
        --sw-table-group-pad: 0.3rem 0.7rem;
        --sw-table-min: 0;
        --sw-table-fs: var(--sw-fs-md);
      }
      sw-table[data-tight] {
        --sw-table-cell-pad: 0.44rem 0.4rem;
        --sw-table-group-pad: 0.44rem 0.4rem;
      }
      .foot {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-3);
        min-block-size: 2.75rem;
        padding-inline: var(--sw-s-4);
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .card[data-plain] .foot {
        border: 0;
        min-block-size: 2.25rem;
        padding-block-start: var(--sw-s-2);
        padding-inline: var(--sw-s-2);
      }
      .scale {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .scale i {
        inline-size: 6rem;
        block-size: 0.55rem;
        border-radius: var(--sw-r-pill);
        background: linear-gradient(to right, color-mix(in oklab, var(--mc-1) 4%, var(--sw-surface)), color-mix(in oklab, var(--mc-1) 44%, var(--sw-surface)));
        box-shadow: inset 0 0 0 0.06rem var(--sw-border);
      }
      /* ---- the tiles */
      .tiles {
        display: grid;
        gap: 0.3rem;
        block-size: 100%;
      }
      .tile,
      .tlabel {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        min-inline-size: 0;
        overflow: hidden;
        padding: 0.1rem 0.5rem;
        border-radius: var(--sw-r-sm);
        line-height: 1.25;
      }
      .tlabel {
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
      }
      .tlabel small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-regular);
      }
      .tile {
        position: relative;
        background: color-mix(in oklab, var(--mc-1) var(--k, 4%), var(--sw-surface));
        box-shadow: inset 0 0 0 0.06rem var(--sw-border);
        color: var(--sw-text);
        text-decoration: none;
      }
      .tile small,
      .tlabel span {
        max-inline-size: 100%;
      }
      .tile small {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      /* a number is never cut, one without its first digit reads as another number: its unit, which the foot says too, falls to a second line that is not
         seen when the tile has no room for both. How many meters of a sum were counted stands beside the name, which gives way to it */
      .tile b {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        max-inline-size: 100%;
        block-size: 1.25em;
        row-gap: 0.5em; /* the second line begins under the edge, with no sliver of the unit left in sight */
        overflow: hidden;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .tile:dir(rtl) b {
        justify-content: flex-end;
      }
      .tile b[data-long] {
        font-size: var(--sw-fs-sm);
      }
      .tile b[data-long='2'] {
        font-size: var(--sw-fs-2xs);
      }
      .tile b .u {
        font-size: var(--sw-fs-2xs);
      }
      .tile[data-s='alert'] {
        box-shadow: inset 0 0 0 0.12rem var(--sw-warning);
      }
      .tile[data-s='silent'] {
        background: var(--sw-warning-soft);
        box-shadow: inset 0 0 0 0.12rem var(--sw-warning);
      }
      .tile[data-s='silent'] b {
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
      }
      /* a state is a word and not a number: it ends with dots where it does not fit, and the hint of the tile says all of it */
      .tile:is([data-s='silent'], [data-s='never'], [data-s='paused']) b {
        display: block;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tile[data-s='never'],
      .tile[data-s='paused'] {
        background: transparent;
      }
      .tile[data-s='never'] b,
      .tile[data-s='paused'] b {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-regular);
      }
      /* the last value of a meter that was read long ago: there, and not as a current one */
      .tile[data-s='old'] {
        background: transparent;
      }
      .tile[data-s='old'] b {
        color: var(--sw-text-3);
        font-weight: var(--sw-fw-regular);
      }
      .tile:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      @media (hover: hover) and (pointer: fine) {
        .kinds a:hover {
          color: var(--sw-text);
          text-decoration: underline;
          text-underline-offset: 0.2em;
        }
        .tile:hover {
          filter: brightness(0.97);
        }
      }
      /* ---- a phone's list */
      .rows {
        display: grid;
        align-content: start;
        padding-inline: var(--sw-s-3);
      }
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        column-gap: var(--sw-s-3);
        block-size: 3rem;
        box-sizing: border-box;
        border-block-end: thin solid var(--sw-border);
        color: var(--sw-text);
        text-decoration: none;
        line-height: 1.25;
      }
      .row .who {
        display: grid;
        min-inline-size: 0;
      }
      .row .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .row .v {
        display: flex;
        gap: var(--sw-s-3);
        text-align: end;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
      }
      .row .v.three {
        font-size: var(--sw-fs-md);
        gap: var(--sw-s-2);
      }
      .rhead {
        display: flex;
        align-items: flex-end;
        block-size: 1.75rem;
        box-sizing: border-box;
        padding-block-end: 0.2rem;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        gap: var(--sw-s-2);
      }
      /* ---- tablet and phone */
      :host([layout='mid']) .band {
        /* the use of today is never narrower than its number: a site of a hundred thousand kWh a day has six digits */
        grid-template-columns: minmax(0, 1.55fr) minmax(min-content, 1fr) minmax(0, 1.2fr) minmax(0, 1.3fr);
      }
      :host([layout='mid']) .cell {
        padding: var(--sw-s-3);
      }
      :host([layout='mid']) .big {
        font-size: 1.75rem;
      }
      :host([layout='mid']) .mid {
        font-size: 1.4rem;
      }
      :host([layout='mid']) .load > div {
        max-inline-size: 8.5rem;
      }
      /* a sum of meters is no meter of the wall of tiles: its edge is broken */
      .tile[data-virtual] {
        box-shadow: none;
        outline: 0.1rem dashed var(--sw-accent);
        outline-offset: -0.1rem;
      }
      .tile[data-virtual][data-s='alert'] {
        outline-color: var(--sw-warning);
      }
      .tile small:has(.part) {
        display: flex;
        align-items: baseline;
        gap: 0.4em;
      }
      .tile small .cut {
        min-inline-size: 0;
      }
      .tile small .part {
        flex: none;
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-xs);
      }
      .new {
        display: inline-flex;
        align-items: center;
        gap: 0.3em;
        min-block-size: 2.75rem;
        margin-block: -0.8rem;
        margin-inline-start: auto;
        padding: 0 0.75rem;
        border: 0;
        background: none;
        color: var(--sw-accent-text);
        font: inherit;
        font-weight: var(--sw-fw-semibold);
        cursor: pointer;
      }
      /* a tablet held upright: the line of the day under its number, not in a strip beside it */
      .band[data-tight] .load {
        flex-direction: column;
        gap: var(--sw-s-1);
      }
      :host([layout='mid']) .band[data-tight] .load > div {
        max-inline-size: none;
      }
      .band[data-tight] mc-chart {
        min-block-size: 4rem;
      }
      :host([layout='phone']) .band {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 0.85fr);
      }
      :host([layout='phone']) .cell {
        gap: 0;
        padding: var(--sw-s-2) var(--sw-s-3);
      }
      :host([layout='phone']) .big {
        font-size: 1.35rem;
      }
      :host([layout='phone']) .lbl {
        font-size: var(--sw-fs-xs);
        gap: var(--sw-s-1);
      }
      :host([layout='phone']) .foot {
        min-block-size: 3.25rem;
      }
      :host(:not([layout='wide'])) .tools {
        flex-wrap: wrap;
      }
      :host([layout='mid']) .tools sw-field {
        flex: 1 1 10rem;
      }
      :host([layout='phone']) .menus {
        display: contents;
      }
      :host([layout='phone']) .tools sw-field {
        flex: 1 1 8rem;
        order: 1;
      }
      :host([layout='phone']) .tools sw-dropdown {
        order: 2;
      }
      :host([layout='phone']) .tools .vals {
        flex: 1 1 100%;
      }
      :host([layout='phone']) .main {
        gap: var(--sw-s-2);
      }
    `,
  ];

  private get meters(): readonly ControlMeter[] {
    return this.data?.meters ?? [];
  }
  /** The list of the meters page: its totals and its floors are the ones shown here. */
  private get source(): readonly Meter[] {
    return this.data?.list ?? [];
  }
  private get alerts(): ReadonlyMap<string, readonly MeterAlert[]> {
    return this.data?.alerts ?? new Map();
  }
  /** Meters that were connected with their counter alone open on the energy. */
  private get live(): boolean {
    return this.meters.some(isLive);
  }

  private get q() {
    const p = this.params;
    const pick = <T extends string>(k: string, all: readonly T[]): T => (all.includes(p.get(k) as T) ? (p.get(k) as T) : (all[0] as T));
    return { place: p.get('place') ?? 'all', values: p.has('values') || this.live ? pick<Group>('values', GROUPS) : ('energy' as Group), by: pick<GroupBy>('by', ['floor', 'type', 'board']), only: p.get('only') ?? '', text: p.get('q') ?? '', dense: p.get('dense') === '1' };
  }

  /** The numbers of a chosen place; those of the whole building come with the page. */
  private readonly totals = new TotalsRead(this, () => (this.data && this.where !== 'all' ? { building: this.data.building || null, area: this.where } : null));

  willUpdate(changed: Map<string, unknown>) {
    this.virtual = this.virtuals();
    if (changed.get('data')) void this.totals.again(); // a round of the page
    if (changed.has('params')) {
      const wanted = Number(this.params.get('page'));
      this.page = wanted > 0 ? wanted : 1;
    }
    // another width, page or language starts from everything again
    const what = `${this.box.w} ${document.documentElement.lang} ${this.params}`;
    const list = new URLSearchParams(this.params);
    list.delete('page'); // every page of one list is cut by one count, or a row would be on none of them
    const cutBy = `${this.box.w} ${document.documentElement.lang} ${list}`;
    if (cutBy !== this.cutBy) {
      this.cutBy = cutBy;
      this.rowsCap = undefined;
      this.rowsFit = 0;
      this.least = 4;
    }
    if (what !== this.gave) {
      this.gave = what;
      this.give = 0;
    }
  }

  // ---- VIRTUAL-METER-UI-2810: the virtual meters stand on top of the list with what they have, a load and a use, and are in no number of the page
  protected readonly virtualData = new VirtualData(this, true);
  private virtual: readonly ControlMeter[] = [];
  /** The place the numbers on top speak of: the list of the virtual meters is no place in the building. */
  private get where(): string {
    return this.q.place === VIRTUAL ? 'all' : this.q.place;
  }
  private get several(): boolean {
    return (this.data?.buildings?.buildings.length ?? 0) > 1;
  }
  private virtuals(): readonly ControlMeter[] {
    const { place, text, values, only } = this.q;
    if (only || (values !== 'power' && values !== 'energy')) return [];
    const here = (v: VirtualItem): boolean => place === 'all' || place === VIRTUAL || place === `floor:${v.place?.floor_id ?? ''}`;
    const list = virtualStore.of(this.data?.building ?? '').map((v) => ({ v, where: placeText(v.place, this.several) }));
    return list.filter(({ v, where }) => here(v) && (!text.trim() || matches([v.name, where, vt('virtual')], text))).map(({ v, where }) => asMeter(v, where));
  }
  private virtualOf(m: ControlMeter): VirtualItem | undefined {
    return isVirtual(m.id) ? virtualStore.get(m.id) : undefined;
  }
  /** What is counted in the number on the screen: the load, or the use of today. */
  private sumOf(v: VirtualItem) {
    return this.q.values === 'energy' ? v.today : v.now;
  }
  /** On the heading of their group: making another one. */
  private addVirtual(): TemplateResult | typeof nothing {
    if (!virtualStore.canManage) return nothing;
    // the heading of the shared table is drawn with its styles, so the button brings its look along
    const style = this.layout === 'phone' ? nothing : 'float:inline-end;display:inline-flex;align-items:center;gap:0.3em;min-block-size:1.5rem;margin-block:-0.15rem;padding:0 0.4rem;border:0;background:none;color:var(--sw-accent-text);font:inherit;font-weight:600;cursor:pointer';
    return html`<button type="button" class="new" data-virtual-new style=${style} aria-label=${vt('makeNew')} title=${vt('makeNew')} @click=${() => go(this, { dlg: 'virtual' }, true)}><sw-icon name="plus" size="14"></sw-icon>${vt('addShort')}</button>`;
  }

  private st(m: ControlMeter): Look {
    const v = this.virtualOf(m);
    if (v) return isPart(this.sumOf(v)) ? 'alert' : 'ok';
    return lookOf(m, this.alerts.get(m.id) ?? []);
  }
  /** A place of the tree: everything, a floor (`floor:<id>`, the key of the meters page), or one kind of units on it. */
  private inPlace(m: ControlMeter, place: string): boolean {
    if (place === 'all') return true;
    if (place === VIRTUAL) return false;
    const [floor, type] = place.replace(/^floor:/, '').split('|');
    return m.floor === floor && (type === undefined || m.type === type); // '' = the units nobody gave a kind
  }
  private is(m: ControlMeter, only: string): boolean {
    return only === 'alert' ? (this.alerts.get(m.id) ?? []).some((a) => a.kind !== 'silent' && a.kind !== 'never') : only === 'never' ? this.st(m) === 'never' : m.status === only;
  }
  private filtered(): ControlMeter[] {
    const { place, only, text } = this.q;
    const boards = new Map(this.meters.map((m) => [m.id, m.name]));
    return this.meters.filter((m) => this.inPlace(m, place) && (!only || this.is(m, only))
      && (!text.trim() || matches([m.name, m.customer, m.floorName, m.spot, m.typeName, m.parent ? (boards.get(m.parent) ?? '') : ''], text)));
  }

  render() {
    const list = [...this.virtual, ...this.filtered()];
    return html`${this.layout === 'wide' ? this.tree() : nothing}
      <div class="main">${this.band()}${this.tools(list)}
        <div class="card" ?data-plain=${this.q.dense && this.layout !== 'phone'}><div class="list">${this.box.h ? (list.length ? this.list(list) : this.q.place === VIRTUAL && !this.q.text.trim() && (this.q.values === 'phases' || this.q.values === 'quality') ? html`<sw-state-panel state="empty" icon="bolt" data-mc-only-load heading=${vt(this.q.values === 'phases' ? 'noPhases' : 'noQuality')} hint=${vt('onlyLoad')} actionLabel=${vt('showLoad')} @action=${() => go(this, { values: null })}></sw-state-panel>` : html`<sw-state-panel state="empty" icon="search" heading=${mt('noMatch')} actionLabel=${mt('clearFilters')} @action=${() => go(this, { place: null, only: null, q: null })}></sw-state-panel>`) : nothing}</div>
        ${this.foot(list)}</div></div>`;
  }

  // ---- the tree of floors and areas
  /** More floors than the screen is high go in pages, with "everything" on top of each; the page of the chosen (or open) floor comes first. */
  private tree(): TemplateResult {
    const rows = this.places();
    const room = Math.floor((this.side.h - 5.5 * rem()) / (2.25 * rem() + 2));
    const per = !this.side.h || rows.length <= room ? rows.length : Math.max(3, room - 2);
    const pages = Math.max(1, Math.ceil((rows.length - 1) / per));
    const at = rows.findIndex((r) => r.id === (this.q.place === 'all' ? this.openFloor() : this.q.place));
    const page = Math.min(pages, this.treePage || Math.floor(Math.max(0, at - 1) / per) + 1);
    return html`<div class="tree"><sw-place-tree .rows=${[...rows.slice(0, 1), ...rows.slice(1 + (page - 1) * per, 1 + page * per)]} .selected=${this.q.place} heading=${mt('places')} foldLabel=${mt('fold')} unfoldLabel=${mt('unfold')}
        @place-select=${(e: CustomEvent<string>) => this.choose(e.detail)}
        @place-toggle=${(e: CustomEvent<string>) => { this.treePage = page; go(this, { open: this.openFloor() === e.detail ? '-' : e.detail }); }}></sw-place-tree>
      ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.treePage = e.detail.page)}></sw-pager>` : nothing}</div>`;
  }
  /** A state is a state of meters: it is not asked of the virtual ones. */
  private choose(place: string): void {
    go(this, { place: place === 'all' ? null : place, page: null, ...(place === VIRTUAL ? { only: null } : {}) });
  }
  private openFloor(): string {
    const o = this.params.get('open');
    return o ?? this.q.place.split('|')[0] ?? '';
  }
  /** The floors of the meters page's own tree; a floor opens to its kinds of units (its units are the list beside it). */
  private places(): PlaceRow[] {
    const open = this.openFloor();
    const dot = (list: readonly ControlMeter[]): PlaceRow['dot'] => (list.some((m) => ['silent', 'alert'].includes(this.st(m))) ? 'warn' : 'ok');
    const rows: PlaceRow[] = [{ id: 'all', kind: 'all', name: mt('allPlaces'), depth: 0, count: this.meters.length, dot: null }];
    const virtual = virtualStore.of(this.data?.building ?? '');
    if (virtual.length) rows.push({ id: VIRTUAL, kind: 'area', name: vt('group'), depth: 0, count: virtual.length, dot: virtual.some((v) => isPart(v.now)) ? 'warn' : 'ok' });
    for (const f of buildAreaTree([...this.source])) {
      const id = `floor:${f.floor_id}`;
      const here = this.meters.filter((m) => this.inPlace(m, id));
      rows.push({ id, kind: 'floor', name: f.name, depth: 0, count: f.count, dot: dot(here), open: open === id });
      if (open === id) for (const t of typesOf(here)) {
        const l = here.filter((m) => m.type === t);
        rows.push({ id: `${id}|${t}`, kind: 'area', name: l[0]?.typeName ?? '', depth: 1, count: l.length, dot: dot(l) });
      }
    }
    return rows;
  }

  // ---- the summary
  /** The chosen place in numbers. Today's use is the server's sum, the one every screen says (docs/changes/METER-TOTALS-2790.md). The
   * load of the whole building is the server's (from its main meter, or added up when it has none); the load of a place is the sum of its
   * meters that no other meter of the place feeds. */
  private scope() {
    const place = this.where;
    const here = this.meters.filter((m) => this.inPlace(m, place));
    const ids = new Set(here.map((m) => m.id));
    const src = this.source.filter((m) => ids.has(m.id));
    const feeder = feederOf(this.meters);
    const total = totalParts(src, feeder);
    const counted = new Set(total?.map((m) => m.id));
    const parts = here.filter((m) => counted.has(m.id));
    const sum = (list: readonly ControlMeter[], f: (m: ControlMeter) => number | null) => {
      const v = list.map(f).filter((x): x is number => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) : null;
    };
    const s = this.data?.summary;
    const whole = place === 'all' && !!s;
    const said = place === 'all' ? (this.data?.totals ?? null) : this.totals.page;
    const use = said ? saidOf(said, said.today) : null;
    // several main meters and nobody said which feeds which: no load, no peak and no line of the day
    const mains = whole ? s.power_reason === 'several_mains' : !total;
    const counts = countMeters(src);
    const under = (m: ControlMeter): boolean => {
      const up = parts.find((x) => x.id === m.parent);
      return !!up && isLive(up);
    };
    const top = mains ? [] : whole ? here.filter((m) => s.meter_ids.includes(m.id)) : parts.filter((m) => !under(m));
    const line = dayLine(this.lines, top.map((m) => m.id));
    // one main meter whose reading is on its way: its last value stands, with its hour
    const one = top.length === 1 ? top[0] : undefined;
    const last = one && stands(read(one, 'power')) ? read(one, 'power') : null;
    return {
      mains, byMain: top.some((m) => said?.main_ids.includes(m.id) && num(m, 'power') !== null), computed: whole ? s.source === 'meters' : top.length > 1, list: here, counts, load: mains ? null : whole ? s.power_kw : sum(top, (m) => num(m, 'power')), last, said, use, today: use?.value ?? null, before: use?.virtual ? null : (said?.yesterday.total ?? null), several: said?.reason === 'several_mains',
      silent: mains ? 0 : whole ? s.missing : top.filter((m) => m.status !== 'paused' && num(m, 'power') === null).length, measured: top.some(isLive), line, prev: dayLine(this.lines, top.map((m) => m.id), true),
      peak: mains ? null : whole && s.peak_kw !== null && s.peak_at ? { v: s.peak_kw, t: Date.parse(s.peak_at) } : peakOf(line),
    };
  }

  private band(): TemplateResult {
    const s = this.scope();
    const kinds = ALERT_KINDS.map((k) => ({ k, n: s.list.filter((m) => (this.alerts.get(m.id) ?? []).some((a) => a.kind === k)).length })).filter((x) => x.n);
    const phone = this.layout === 'phone';
    // one line beside today's use, so the table under the band keeps its rows; what is not whole in the number is its hint
    const below = s.use?.below ?? '';
    const hint = s.use ? saidText(s.use) : '';
    const virtual = s.use?.virtual ? `${s.use.virtual.name}\u00a0· ${s.use.virtual.text}` : '';
    const diff = s.before ? Math.round((((s.today ?? 0) - s.before) / s.before) * 100) : null;
    const max = Math.max(s.today ?? 0, s.before ?? 0, 0.001);
    const reporting = html`<span class="big ${phone ? '' : 'mid'}"><span class="num">${s.counts.reporting}</span><span class="u">${phone ? `/ ${s.counts.total}` : mt('outOf', { n: s.counts.total })}</span></span>`;
    const slim = this.q.dense && !phone;
    // METER-SUM-SETTINGS-2800: no main meter is in the load, and there is one: a dash, and the sum of the units by its name
    const summed = s.load !== null && s.said && !s.byMain ? virtualLoad(s.said, showLoad(s.load)) : null;
    const load = summed ? null : (s.load ?? s.last?.last ?? null);
    const say = s.mains ? '' : !s.measured ? mt('noPower') : s.load === null && s.last ? whyNot({ ...s.last, last: null }, 'power') : s.silent ? partSilent(s.silent) : s.peak ? mt('peakAt', { v: showLoad(s.peak.v), time: clock(s.peak.t) }) : '';
    const to = now();
    // one cell for every meter, in the order of the building; a site of hundreds says the number alone
    const wall = this.meters.length <= 240;
    return html`<section class="band" ?data-tight=${this.layout === 'mid' && this.narrow} ?data-slim=${slim} aria-label=${mt('summary')} data-mc-band>
      <div class="cell load"><div><span class="lbl">${mt('loadNow')}${s.computed && load !== null ? calc(phone) : nothing}</span>
          <span class="num big ${s.load === null && load !== null ? 'mut' : ''}">${load === null ? '–' : showLoad(load)}<span class="u">kW</span></span>
          ${phone ? nothing : summed ? html`<span class="sub virtual" data-virtual-load title=${say}>${summed.text}</span>` : html`<span class="sub">${say}</span>`}</div>
        ${phone ? nothing : s.line.some((p) => p.v !== null) ? html`<mc-chart small zero label=${mt('load24')} unit="kW" digits="1" .from=${to - 86_400_000} .to=${to}
          .lines=${[{ id: 'now', name: mt('today'), tone: 1 as const, points: s.line }, { id: 'prev', name: mt('yesterday'), tone: 'soft' as const, points: s.prev }]}></mc-chart>` : html`<span class="sub none">${s.measured && this.lines ? mt('noHistory') : ''}</span>`}</div>
      <div class="cell"><span class="lbl">${mt('useToday')}</span>
        <span class="big ${phone ? '' : 'mid'}"><span class="num" data-mc-today>${s.today === null ? '–' : fmtInt(s.today)}</span><span class="u">${mt('kwh')}</span></span>
        ${s.said && s.today === null && !below ? html`<span class="sub">${mt('noToday')}</span>` : nothing}${!phone && below ? html`<span class="sub beside" data-below title=${hint}>${below}</span>${virtual ? html`<span class="sub virtual" data-virtual>${virtual}</span>` : nothing}` : nothing}
        ${phone || diff === null ? nothing : html`<div class="pair"><i style="inline-size:${((s.today ?? 0) / max) * 100}%"></i><i class="prev" style="inline-size:${((s.before ?? 0) / max) * 100}%"></i>${slim ? nothing : html`<span>${diff ? mt(diff > 0 ? 'moreThan' : 'lessThan', { n: Math.abs(diff) }) : mt('sameAs')}</span>`}</div>`}</div>
      ${phone ? html`<div class="cell"><span class="lbl">${mt('answering')}</span>${reporting}</div>`
        : html`<div class="cell"><span class="lbl">${mt('answering')}</span>${reporting}
          ${slim || !wall ? html`<span class="sub">${this.updatedAt()}</span>` : html`<div class="wall" role="group" aria-label=${mt('wall')} style=${this.meters.length > 108 ? 'grid-template-columns:repeat(30,minmax(0,1fr))' : nothing}>${this.meters.map((m) => html`<a href=${meterHref(m.id)} data-s=${this.st(m)} ?data-off=${!this.inPlace(m, this.where)} title=${`${m.name}: ${sayState(m, this.alerts.get(m.id) ?? [])}`} aria-label=${`${m.name}: ${sayState(m, this.alerts.get(m.id) ?? [])}`} tabindex="-1"></a>`)}</div>`}</div>
        <div class="cell"><span class="lbl">${mt('alerts')}</span>
          ${kinds.length ? html`<ul class="kinds">${kinds.map(({ k, n }) => html`<li><a class=${k} href=${controlHref({ view: 'alerts', kind: k })}><sw-icon name=${ALERT_ICON[k]} size="15"></sw-icon><span class="cut" title=${alertName(k)}>${alertName(k)}</span><b>${n}</b></a></li>`)}</ul>` : html`<span class="sub">${mt('noAlerts')}</span>`}</div>`}
      ${phone && below && !(s.several && s.said?.today.of === 'units' && !virtual) ? html`<p class="mains beside" data-below title=${hint}><span>${mt('useToday')}: ${below}${virtual ? html`<br /><span data-virtual>${virtual}</span>` : nothing}${summed ? (virtual ? html`<span data-virtual-load>, ${mt('nowIs', { v: summed.kw })}</span>` : html`<br /><span data-virtual-load>${mt('loadNow')}: ${summed.text}</span>`) : nothing}</span></p>` : nothing}
      ${s.mains || s.several ? html`<p class="mains" role="status" data-mc-mains><sw-icon name="route" size="16"></sw-icon><span>${mt(s.said?.unplaced_dash && s.today === null ? 'severalMainsDash' : 'severalMains')}${this.canManage ? html` <a class="linkbtn" href=${href.settings('meter-tree')}>${mt('arrange')}</a>` : nothing}</span></p>` : nothing}
    </section>`;
  }
  /** When the server last answered: the page says it instead of promising a pace. */
  private updatedAt(): string {
    return this.data ? mt('updated', { t: sinceText(this.data.at) }) : '';
  }

  // ---- the tools
  private tools(list: readonly ControlMeter[]): TemplateResult {
    const { values, by, only, text, dense, place } = this.q;
    const phone = this.layout === 'phone';
    const count = (s: string) => this.meters.filter((m) => this.inPlace(m, place) && this.is(m, s)).length;
    return html`<div class="tools">
      <sw-field type="search" .value=${text} placeholder=${mt(this.layout === 'wide' ? 'search' : 'searchShort')} @input=${(e: Event) => go(this, { q: (e.target as HTMLElement & { value: string }).value || null, page: null })}></sw-field>
      <sw-segmented class="vals" size="sm" ?block=${phone} label=${mt('values')} .value=${values} .options=${GROUPS.map((g) => ({ value: g, label: mt(`g_${g}` as MeterControlKey) }))}
        @change=${(e: CustomEvent<SegmentedChange>) => go(this, { values: e.detail.value })}></sw-segmented>
      <div class="menus">${this.layout === 'wide' ? nothing : this.rows.menu({ icon: 'pin', label: mt('places'), value: place, items: this.placeItems(), pick: (id) => this.choose(id) })}
      ${phone || place === VIRTUAL ? nothing : this.rows.menu({ icon: 'layers', label: mt('groupBy'), value: by, items: (['floor', 'type', 'board'] as const).map((g) => ({ id: g, label: mt(`by_${g}` as MeterControlKey) })), pick: (id) => go(this, { by: id, page: null }) })}
      ${phone || place === VIRTUAL ? nothing : this.rows.menu({ icon: 'filter', label: mt('stateFilter'), value: only || 'any', pick: (id) => go(this, { only: id === 'any' ? null : id, page: null }),
        items: [{ id: 'any', label: mt('anyState') }, ...(['reporting', 'stale', 'paused'] as const).map((s) => ({ id: s, label: STATUS_LABEL[s], count: count(s) })), ...(['alert', 'never'] as const).map((s) => ({ id: s, label: mt(`st_${s}`), count: count(s) }))] })}
      ${phone ? nothing : html`<sw-segmented class="push" size="sm" labels="none" label=${mt('look')} .value=${dense ? 'tiles' : 'list'} .options=${[{ value: 'list', label: mt('asList'), icon: html`<sw-icon name="list" size="16"></sw-icon>` }, { value: 'tiles', label: mt('asTiles'), icon: html`<sw-icon name="grid" size="16"></sw-icon>` }]}
        @change=${(e: CustomEvent<SegmentedChange>) => go(this, { dense: e.detail.value === 'tiles' ? '1' : null, page: null })}></sw-segmented>`}</div>
      <span class="sr" role="status">${mt('found', { n: list.length })}</span></div>`;
  }
  private placeItems() {
    const n = virtualStore.of(this.data?.building ?? '').length;
    return [{ id: 'all', label: mt('allPlaces'), count: this.meters.length }, ...(n ? [{ id: VIRTUAL, label: vt('group'), count: n }] : []), ...buildAreaTree([...this.source]).map((f) => ({ id: `floor:${f.floor_id}`, label: f.name, count: f.count }))];
  }

  private groups(all: readonly ControlMeter[]): MeterGroup[] {
    const virtual = all.filter((m) => isVirtual(m.id));
    return [...(virtual.length ? [{ id: VIRTUAL, label: vt('group'), meters: virtual }] : []), ...this.meterGroups(all.filter((m) => !isVirtual(m.id)))];
  }
  private meterGroups(list: readonly ControlMeter[]): MeterGroup[] {
    const { by } = this.q;
    if (by === 'type') return groupMeters(list, (m) => m.type, (id) => list.find((m) => m.type === id)?.typeName ?? '', typesOf(list));
    // a meter stands under the meter that feeds it; one that feeds others and is fed by none heads its own group
    if (by === 'board') return groupMeters(list, (m) => m.parent ?? (this.meters.some((x) => x.parent === m.id) ? m.id : ''), (id) => (id ? (this.meters.find((m) => m.id === id)?.name ?? '') : mt('notPlaced')), this.boards());
    const floors = buildAreaTree([...this.source]);
    return groupMeters(list, (m) => m.floor, (id) => floors.find((f) => f.floor_id === id)?.name ?? '', floors.map((f) => f.floor_id));
  }

  /** The meters that feed others, from the top of the building down. */
  private boards(): string[] {
    const under = (id: string | null): string[] => this.meters.filter((m) => m.parent === id && this.meters.some((x) => x.parent === m.id)).flatMap((m) => [m.id, ...under(m.id)]);
    return under(null);
  }

  // ---- the list
  private list(list: readonly ControlMeter[]): TemplateResult {
    if (this.layout === 'phone') return this.phoneRows(list);
    return this.q.dense ? this.tiles(list) : this.table(list);
  }
  private pages(list: readonly ControlMeter[]): number {
    if (!this.box.h) return 1;
    if (this.layout === 'phone') return this.phonePages(list).length;
    if (this.q.dense) {
      const n = list.length + this.groups(list).length;
      return Math.ceil(n / this.grid(n).per);
    }
    return pageLines(this.groups(list), this.per()).length;
  }
  private per(): number {
    return Math.max(this.least, this.rowsFit || Math.floor((this.box.h - this.headH - 2) / 37));
  }
  private grid(n: number) {
    return tileGrid(n, this.box.w, this.box.h, this.layout === 'mid' ? 74 : this.virtual.length ? 78 : 82, 45, 62);
  }

  /** When the values on the screen were read: the load has its own read, everything else comes with the full one. */
  private when(m: ControlMeter): string {
    return readText(m, this.q.values === 'power' ? m.powerReadAt : m.detailReadAt);
  }

  /** The width of a tablet held upright. */
  private get narrow(): boolean {
    return this.box.w > 0 && this.box.w < 840;
  }
  private get tight(): boolean {
    return this.narrow || this.give > 1;
  }
  private columns(): TableColumn[] {
    const { values } = this.q;
    const wide = this.layout === 'wide';
    // a tablet held upright: the values stay, the little line of the day goes, and the hour of the reading is written only beside a meter whose reading is not fresh
    const { tight, give } = this;
    const sign = (text: string, icon: string, ink: string) => html`<span role="img" aria-label=${text} title=${text} style="display:inline-flex;color:var(${ink})"><sw-icon name=${icon} size="14"></sw-icon></span>`;
    const m = (r: Record<string, unknown>) => (r as Row).m;
    const sums = linesOf(virtualStore.lines);
    // what is still too wide after everything else gave way (long words of a state, large numbers) is taken from the name, which has its hint
    const room = wide ? '17rem' : tight ? `${10 - Math.max(0, give - 3)}rem` : values === 'energy' ? '10.5rem' : '12rem';
    const v = (key: ValueKey, slot: '' | '1' | '2' | '3' = '', label = '') => ({ key: `${key}${slot}`, label: label || `${mt(`s_${key}` as MeterControlKey)}${UNITS[key] ? `, ${unitOf(key)}` : ''}`, kind: 'num' as const, render: (r: Record<string, unknown>) => (key !== 'power' && isVirtual(m(r).id) ? NONE() : val(read(m(r), key, slot), key)) });
    const n = (id: string, label: string, f: (x: ControlMeter) => number | null, text: (x: number) => string, why: ValueKey) => ({
      key: id, label, kind: 'num' as const,
      render: (r: Record<string, unknown>) => {
        const x = f(m(r));
        return x === null && isVirtual(m(r).id) ? NONE() : x === null ? html`<span style="color:var(--sw-text-3)" title=${whyNot(read(m(r), why), why)} role="img" aria-label=${whyNot(read(m(r), why), why)}>–</span>` : html`<span style="direction:ltr;unicode-bidi:isolate;${HEAD}${x === 0 ? ';color:var(--sw-text-3);font-weight:400' : ''}">${text(x)}</span>`;
      },
    });
    const mid: TableColumn[] = values === 'power'
      ? [v('power'), v('reactive_power'), v('apparent_power'), ...(tight ? [] : [{ key: 'spark', label: mt('last24'), width: '7rem', render: (r) => (isVirtual(m(r).id) ? spark(dayLine(sums, [m(r).id])) : isLive(m(r)) ? spark(dayLine(this.lines, [m(r).id])) : nothing) } satisfies TableColumn])]
      : values === 'phases'
        ? [...PHASES.map((s) => v('voltage', s, `L${s} V`)), ...PHASES.map((s) => v('current', s, `L${s} A`))]
        : values === 'energy'
          ? [...(this.q.place === VIRTUAL ? [] : [n('reading', `${mt('counterNow')}, ${mt('kwh')}`, (x) => x.reading, fmtKwh, 'energy_import')]), n('today', `${mt('today')}, ${mt('kwh')}`, (x) => x.today, fmtKwh, 'energy_import'), n('month', `${mt('month')}, ${mt('kwh')}`, (x) => x.month, fmtKwh, 'energy_import')]
          : [{ key: 'pf', label: mt('v_power_factor'), kind: 'num', render: (r) => this.pf(m(r)) },
              // one supply, one frequency: the first value to go where there is no room
              ...(tight ? [] : [v('frequency')]),
              n('sv', mt('spreadV'), (x) => spread(x, 'voltage'), (x) => `${fixed(x, 1)}%`, 'voltage'), n('sa', mt('spreadA'), (x) => (num(x, 'power') ? spread(x, 'current') : null), (x) => `${fixed(x, 0)}%`, 'current')];
    return [
      { key: 'name', label: mt('meter'), card: 'title', cellTitle: (r) => [m(r).name, m(r).customer].filter(Boolean).join(', '), render: (r) => isVirtual(m(r).id) ? html`<a href=${meterHref(m(r).id)} style="display:flex;align-items:center;gap:0.6em;max-inline-size:${tight && give ? room : `calc(${room} + 1.5rem)`};color:inherit;text-decoration:none"><b style="min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600">${m(r).name}</b>${virtualMark()}</a>` : html`<a href=${meterHref(m(r).id)} style="display:block;max-inline-size:${room};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;text-decoration:none"><b style="font-weight:600">${m(r).name}</b>${m(r).customer ? html`<span style="color:var(--sw-text-3);margin-inline-start:0.6em">${m(r).customer}</span>` : nothing}</a>` },
      ...mid,
      { key: 'state', label: mt('state'), kind: 'status', render: (r) => {
        const sum = this.virtualOf(m(r));
        if (sum) return countedMark(this.sumOf(sum), { table: true, short: tight });
        const alert = alertsText(this.alerts.get(m(r).id) ?? []);
        const s = m(r).status;
        return html`<span style="display:inline-flex;align-items:center;gap:0.5em;white-space:nowrap"><span class="chip" data-tone=${toneOf(STATUS_CLASS[s])}>${STATUS_LABEL[s]}</span>${alert && give ? sign(alert, 'warning', '--sw-warning-text') : alert ? html`<span style="display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text)"><sw-icon name="warning" size="14"></sw-icon>${tight ? html`<span style="max-inline-size:8rem;overflow:hidden;text-overflow:ellipsis" title=${alert}>${alert}</span>` : alert}</span>` : nothing}${tight && (isLate(m(r)) || isOld(m(r))) ? (give > 2 ? sign(this.when(m(r)), 'clock', '--sw-text-3') : html`<span style="color:var(--sw-text-3)">${this.when(m(r))}</span>`) : nothing}</span>`;
      } },
      ...(tight ? [] : [{ key: 'read', label: mt('readAt'), kind: 'muted', render: (r) => html`<span style="white-space:nowrap" title=${isLate(m(r)) || isOld(m(r)) ? whyNot(read(m(r), 'power'), 'power') : nothing}>${isVirtual(m(r).id) && values !== 'power' ? nothing : this.when(m(r))}</span>` } satisfies TableColumn]),
    ];
  }
  private pf(m: ControlMeter): TemplateResult {
    const r = read(m, 'power_factor');
    if (r.value === null || num(m, 'apparent_power') === 0) return r.value === null ? val(r, 'power_factor') : html`<span style="color:var(--sw-text-3)" title=${mt('pfNoLoad')} role="img" aria-label=${mt('pfNoLoad')}>–</span>`;
    return html`<span style="direction:ltr;${HEAD}">${show('power_factor', r.value)}</span><span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);margin-inline-start:0.5em">${mt(r.value < 0 ? 'cap' : 'ind')}</span>`;
  }

  private table(list: readonly ControlMeter[]): TemplateResult {
    const pages = pageLines(this.groups(list), this.per());
    const lines = pages[Math.min(this.page, pages.length) - 1] ?? [];
    const rows = lines.map((l): Row => (l.kind === 'head' ? { id: `group:${l.id}`, m: list[0] as ControlMeter, head: { label: l.label, count: headCount(l) } } : { id: l.meter.id, m: l.meter }));
    return html`<sw-table bare ?dense=${!this.tight} .columns=${this.columns()} .rows=${rows} .groupHeading=${(r: Record<string, unknown>) => {
      const h = (r as Row).head;
      return h ? html`<bdi style="font-weight:600">${h.label}</bdi><bdi style="color:var(--sw-text-3);font-weight:400;margin-inline-start:0.6em">${h.count}</bdi>${r.id === `group:${VIRTUAL}` ? this.addVirtual() : nothing}` : null;
    }} @row-select=${(e: CustomEvent<{ id: string }>) => go(this, { meter: e.detail.id }, true)} data-mc-table ?data-tight=${this.tight}></sw-table>`;
  }

  updated() {
    // the real height of a line and of the header row (a skin may draw them taller): the page is cut by what is on the screen
    const root = this.renderRoot.querySelector('sw-table')?.shadowRoot;
    if (!root) return;
    void (this.renderRoot.querySelector('sw-table') as LitElement).updateComplete.then(() => {
      const wide = root.querySelector('table')?.offsetWidth ?? 0;
      if (this.give < 6 && wide > root.host.clientWidth + 1) {
        this.give += 1;
        return; // the width first: a row that gave way can have another height
      }
      const rows = [...root.querySelectorAll('tbody tr')].map((r) => r.getBoundingClientRect());
      const head = root.querySelector('thead')?.getBoundingClientRect().height ?? 0;
      const first = root.querySelector('tbody tr:not(.group)')?.getBoundingClientRect().height ?? 0;
      if (first > 10 && this.box.h) {
        const room = this.box.h - head - 2;
        const end = (rows[0]?.top ?? 0) + room + 1;
        const whole = rows.filter((r) => r.bottom <= end).length;
        if (whole < rows.length && rows.length <= this.least) this.least = Math.max(1, whole);
        const fit = fitRows({ height: room, gap: 0, first, drawn: rows.length, whole }, this.rowsCap);
        this.rowsCap = fit.cap;
        this.rowsFit = fit.per;
      }
      if (head > 10 && Math.abs(head - this.headH) > 0.6) this.headH = head;
    });
  }

  // ---- all the meters at once
  private lead(m: ControlMeter): { text: string; unit: string; v: number } | null {
    const { values } = this.q;
    if (values === 'energy') return m.status === 'paused' ? null : { text: showLoad(m.today), unit: m.today === null ? '' : mt('kwh'), v: m.today ?? 0 };
    if (m.status === 'paused' || shown(m, 'power') === null) return null;
    if (values === 'phases') {
      const a = Math.max(...PHASES.map((s) => shown(m, 'current', s) ?? 0));
      return { text: fixed(a, a >= 100 ? 0 : 1), unit: 'A', v: a };
    }
    if (values === 'quality') return shown(m, 'apparent_power') ? { text: show('power_factor', shown(m, 'power_factor')), unit: '', v: 0 } : { text: '–', unit: '', v: 0 };
    return { text: showLoad(shown(m, 'power')), unit: 'kW', v: shown(m, 'power') ?? 0 };
  }
  /** The top of the colour scale: the busiest unit (boards are far above it and take the full colour). */
  private top(): number {
    const units = this.meters.filter((m) => m.role === 'unit');
    return Math.max(...(units.length ? units : this.meters).map((m) => this.lead(m)?.v ?? 0), 0.001);
  }
  private tiles(list: readonly ControlMeter[]): TemplateResult {
    const cells = this.groups(list).flatMap((g) => [{ g, m: null as ControlMeter | null }, ...g.meters.map((m) => ({ g, m: m as ControlMeter | null }))]);
    const grid = this.grid(cells.length);
    const from = (Math.min(this.page, Math.ceil(cells.length / grid.per)) - 1) * grid.per;
    const top = this.top();
    const heat = this.q.values !== 'quality';
    return html`<div class="tiles" style="grid-template-columns:repeat(${Math.max(grid.cols, Math.floor(this.box.w / 180))},minmax(0,1fr));grid-template-rows:repeat(${grid.rows},minmax(0,3.9rem))" data-mc-tiles>
      ${cells.slice(from, from + grid.per).map(({ g, m }) => {
        if (!m) return html`<div class="tlabel"><span class="cut" title=${g.label}>${g.id === VIRTUAL ? vt('groupShort') : g.label}</span><small>${mt('metersN', { n: g.meters.length })}</small></div>`;
        const s = this.st(m);
        const l = this.lead(m);
        const k = heat && l ? 4 + 40 * Math.sqrt(Math.max(0, Math.min(1, l.v / top))) : 4;
        const size = l?.text.length ?? 0;
        const long = size > 8 ? '2' : size > 6 ? '' : nothing;
        const sum = this.virtualOf(m);
        if (sum) {
          const now = this.sumOf(sum);
          const part = isPart(now);
          return html`<a class="tile" href=${meterHref(m.id)} data-s=${s} data-virtual title=${`${m.name}, ${vt('virtual')}: ${lackText(now)}`} style="--k:${k.toFixed(0)}%">${part ? html`<small><span class="cut">${m.name}</span><span class="part num">${`${now.counted}/${now.of}`}</span></small>` : html`<small class="cut">${m.name}</small>`}<b class="num" data-long=${long}>${l?.text ?? '–'}<span class="u">${l?.unit ?? ''}</span></b></a>`;
        }
        const say = `${m.name}${m.customer ? `, ${m.customer}` : ''}: ${sayState(m, this.alerts.get(m.id) ?? [])}. ${!isLive(m) ? mt('noLive') : isLate(m) || isOld(m) || !l ? whyNot(read(m, 'power'), 'power') : mt('readAgo', { t: this.when(m) })}`;
        return html`<a class="tile" href=${meterHref(m.id)} data-s=${s} title=${say} style="--k:${k.toFixed(0)}%"><small class="cut">${m.name}</small><b class="num" data-long=${long}>${s === 'silent' || s === 'paused' ? STATUS_LABEL[m.status] : s === 'never' ? mt('ph_never') : html`${l?.text ?? '–'}${l?.unit ? html`<span class="u">${l.unit}</span>` : nothing}`}</b></a>`;
      })}</div>`;
  }

  // ---- a phone's rows
  private phonePages(list: readonly ControlMeter[]) {
    // a heading is shorter than a row: counted in rows, it takes one
    return pageLines(this.groups(list), Math.max(3, Math.floor((this.box.h + 1.25 * rem()) / (3 * rem()))));
  }
  private phoneRows(list: readonly ControlMeter[]): TemplateResult {
    const pages = this.phonePages(list);
    const { values } = this.q;
    return html`<div class="rows" data-mc-rows>${(pages[Math.min(this.page, pages.length) - 1] ?? []).map((l) => {
      if (l.kind === 'head') return html`<div class="rhead"><bdi>${l.label}</bdi><bdi class="mut">${headCount(l)}</bdi>${l.id === VIRTUAL ? this.addVirtual() : nothing}</div>`;
      const m = l.meter;
      const s = this.st(m);
      const lead = this.lead(m);
      const sum = this.virtualOf(m);
      const more = sum ? `${vt('virtual')}, ${countedText(this.sumOf(sum))}` : [s === 'alert' ? alertsText(this.alerts.get(m.id) ?? []) : m.customer, this.when(m)].filter(Boolean).join(', ');
      const v = s === 'silent' || s === 'paused' ? stateChip(m) : s === 'never' ? html`<span class="chip">${mt('ph_never')}</span>`
        : values === 'phases' ? html`<span class="v three">${PHASES.map((p) => val(read(m, 'current', p), 'current'))}<span class="u">A</span></span>`
          : html`<span class="v ${s === 'alert' ? 'bad' : s === 'old' ? 'mut' : ''}"><span class="num">${lead?.text ?? '–'}${lead?.unit ? html`<span class="u">${lead.unit}</span>` : nothing}</span></span>`;
      return html`<a class="row" href=${meterHref(m.id)}><span class="who"><b class="cut" title=${m.name}>${m.name}</b><small class="cut" title=${more}>${more}</small></span>${v}</a>`;
    })}</div>`;
  }

  private foot(all: readonly ControlMeter[]): TemplateResult | typeof nothing {
    if (!all.length) return nothing;
    const pages = this.pages(all);
    // the count is of meters; alone on the screen, the virtual ones are counted by their own name
    const list = all.filter((m) => !isVirtual(m.id));
    const { dense, values } = this.q;
    const heat = dense && this.layout !== 'phone' && values !== 'quality';
    return html`<div class="foot">${heat ? html`<span class="scale"><span>${mt(`tl_${values}` as MeterControlKey)}</span><span class="num">0</span><i></i><span class="num">${showLoad(this.top())}</span></span>` : html`<span>${!list.length ? vt(all.length === 1 ? 'footOne' : 'footN', { n: all.length }) : list.length === this.meters.length ? mt('metersN', { n: list.length }) : mt('ofMeters', { n: list.length, all: this.meters.length })}${this.layout === 'phone' ? nothing : html`<span style="margin-inline-start:1.25em">${this.updatedAt()}</span>`}</span>`}
      ${pages > 1 ? html`<sw-pager .page=${Math.min(this.page, pages)} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => go(this, { page: String(e.detail.page) })}></sw-pager>` : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-overview': McOverview;
  }
}
