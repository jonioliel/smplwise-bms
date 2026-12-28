import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import './sw-sheet';
import './sw-icon';
import './sw-button';
import './sw-toggle';
import './sw-dropdown';
import './sw-state-panel';
import { loadFailed } from './load-state';
// CR-SHELL-LAZY-2436 (review 07:F4 a, 06:BUNDLE-1): <schedule-editor> and <ticket-create> are chunks of their own (loadPart below)
import { t, tf } from '../i18n/he';
import { bidi, ltrNum } from '../i18n/bidi';
import type { IconName } from './sw-icon';
import type { DropdownChange } from './sw-dropdown';
import { ActivityError, getDeviceActivity, type ActivityItem, type ActivityPage } from '../api/device-activity';
import { createSchedule, daysLabel, deleteSchedule, listSchedules, nextRunLabel, setScheduleEnabled, whenLabel, type Schedule } from '../api/schedules';
import { getEntityRows, type EntityRow } from '../api/devices';
import { runCommand } from '../api/device-commands';
import { DeviceControls, deviceControlStyles } from '../screens/devices-controls';
import { ApiError } from '../api/client';
import { can, isApi } from '../api/session';
import { OPEN_EVENT, type ActivityOpen, type ActivityTab, type ActivityTarget } from './device-activity-press';
import '../tickets/device-tickets-tab';
import type { TabStatus } from '../tickets/device-tickets-tab';
import { ticketsApi, type EntityTickets, type Meta, type NewTicketMode } from '../api/tickets';
import { dt } from '../tickets/device-text';
import { deviceTicketsOn, longPressMode, menuItems, sheetTabs, type MenuItem } from '../tickets/device-entry';
import { onTicketNames } from '../tickets/naming';
import {
  ACTOR_FILTERS, DEFAULT_FILTERS, EVENT_FILTERS, KIND_ICON, PERIODS, PERIOD_LABEL, VIEW_KEY, activeFilterCount, actorView, clockOf, describeEvent, eventTone, footnote, fullDate, gapText,
  groupByDay, isFiltered, parseView, queryOf, trackedSince, type ActivityView, type Filters, type Period,
} from './device-activity-logic';
import {
  AUTO_CLOSE_MINUTES, BOOST_MINUTES, HOLD_MS, VACUUM_ACTIONS, autoOffDraft, cardKindOf, domainOf, fanSpeedKey, findAutoOff, findAutoOffs, isMovingState, isOnState, lastCleaningAt,
  powerActions, stateKey, surelyNotMade, type CardAction, type CardKind,
} from './device-card-logic';

type Tab = ActivityTab;

/**
 * CR-SHELL-LAZY-2436 (review 07:F4 a, 06:BUNDLE-1, 08:F02): the schedule editor family and the new-ticket form open only from this popup,
 * so they are not in the entry chunk. `loadPart` fetches a part's chunk once (a failed fetch may be retried by the next press); the popup
 * sets the state that renders the tag only after the chunk landed (GATE2342: an element is never upgraded in place - its properties
 * arrive before connectedCallback, exactly as when the part was imported eagerly).
 */
type LazyPart = 'schedule-editor' | 'ticket-create';
const PART_LOADERS: Record<LazyPart, () => Promise<unknown>> = {
  'schedule-editor': () => import('../screens/schedule-editor'),
  'ticket-create': () => import('../tickets/ticket-create'),
};
const partLoads = new Map<LazyPart, Promise<unknown>>();
function loadPart(part: LazyPart): Promise<unknown> {
  if (customElements.get(part)) return Promise.resolve();
  let p = partLoads.get(part);
  if (!p) {
    p = PART_LOADERS[part]();
    partLoads.set(part, p);
    p.catch(() => partLoads.delete(part));
  }
  return p;
}

function readView(): ActivityView {
  try {
    return parseView(localStorage.getItem(VIEW_KEY));
  } catch {
    return parseView(null);
  }
}

function saveView(v: ActivityView) {
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {
    /* storage unavailable: the choice lives for this popup only */
  }
}
/** The first read of a device is "slow" after this long; the same pause protects the key that replaces the off key. */
const SLOW_ROW_MS = 700;
/** An auto-off that was not confirmed is given up after this many good reads of the list, one every 5 s: a minute and a half. A new schedule is in the list a
 * second or two after it was made (the scheduler's event and the server's 1 s pause); the rest is for a scheduler that is slow to make it. */
const GIVE_UP_READS = 18;
/** An auto-off that was sent and not confirmed: until when it matters, the good reads without it, whether it was given up, and whether an earlier one was. */
interface Sent { until: number; reads: number; missed: boolean; again: boolean }
type FeedStatus = 'loading' | 'ready' | 'forbidden' | 'unavailable';
type SchedStatus = 'loading' | 'ready' | 'forbidden' | 'unavailable';
/** CARD1: the equipment card's own row - loading, the server's row, or none (missing: no API / not visible - state from the tile only, no
 * controls). failed: the last read did not come, so the state is not known (LOAD-FAILED-REST-B-2830). */
type RowStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'failed';
/** What a command needs to know of the device; also known when its row was not read. */
type CardDevice = Pick<EntityRow, 'entity_id' | 'name'>;

/**
 * CR-032 device activity: the compact popup of an electrical device (opened by a long press, the context menu item or Alt+Enter - see
 * device-activity-press.ts) with the tabs "פעילות" and "תזמונים". One instance lives in the shell and listens for `sw-device-activity`.
 * Activity: filters (period, actor, event type), day groups, per-kind icon and Hebrew wording (device-activity-logic.ts), load more, the
 * states loading / empty / no permission / unavailable / partial and the "tracked since" note. Schedules: the device's schedules
 * (GET /schedules?entity=), enable switch, edit through the EXISTING schedule editor in a sheet, and "add a schedule for this device".
 * Everything the user may not do is the server's decision (`can`, `read_only`); the popup only shows it.
 *
 * CARD1 (2026-10-07): for a water heater, a tap / valve and a robot vacuum (the server's `activity_kind`) an equipment card sits between
 * the head and the tabs: the state at a glance (the device's own row, GET /devices/entities?ids=), one to three quick actions through
 * the SAME action envelope the area tiles use (api/device-commands.ts, shared DeviceControls - optimistic, confirmed by the reported
 * state, rolled back on timeout), a time-boxed run whose auto-off is a one-off schedule of the EXISTING scheduler (device-card-logic.ts),
 * and a hold-to-confirm for the one action that lets water flow. Controls render only with the server's `can_control`.
 */
@customElement('device-activity')
export class DeviceActivity extends LitElement {
  @state() private open = false;
  @state() private target: ActivityTarget | null = null;
  @state() private area = '';
  @state() private tab: Tab = 'activity';
  @state() private menu: { x: number; y: number } | null = null;
  @state() private filters: Filters = { ...DEFAULT_FILTERS };
  /** ACT-polish: cards (the default) or a dense list; the choice is kept per browser. */
  @state() private view: ActivityView = readView();
  @state() private feed: ActivityItem[] = [];
  @state() private page: ActivityPage | null = null;
  @state() private feedStatus: FeedStatus = 'loading';
  @state() private loadingMore = false;
  @state() private sched: Schedule[] = [];
  @state() private schedStatus: SchedStatus = 'loading';
  @state() private editing: { id: string } | null = null;
  @state() private busy = new Set<string>();
  // CARD1: the equipment card
  @state() private row: EntityRow | null = null;
  @state() private rowStatus: RowStatus = 'idle';
  @state() private holding = false;
  @state() private timerBusy = false;
  @state() private timerNote = '';
  @state() private schedNote = '';
  // CR-038 slice 3: the "{tickets}" tab (last), the D17 menu and the create sheet over the window
  @state() private menuSource: 'press' | 'context' = 'context';
  @state() private tdata: EntityTickets | null = null;
  @state() private tstatus: TabStatus = 'loading';
  @state() private creating = false;
  @state() private meta: Meta | null = null;
  @state() private newMode: NewTicketMode = 'sheet';
  @state() private ticketsOn = false;
  private openDevice: (() => void) | undefined;
  private ticketsToken = 0;
  private offNames: (() => void) | null = null;

  private opener: HTMLElement | null = null;
  /** CR-SHELL-LAZY-2436: bumped on every open and close, so a part chunk that lands after the popup moved on opens nothing. */
  private popupSeq = 0;
  private token = 0;
  private schedToken = 0;
  private rowToken = 0;
  private holdTimer: number | undefined;
  /** The first read of the device takes a while: the off key is offered meanwhile. Stays a moment after the read, so that a key that takes its
   * place is not pressed by mistake. */
  @state() private rowSlow = false;
  private slowTimer: number | undefined;
  /** Auto-offs that were sent and that the server has not confirmed, by device. Kept over a closed card, so that a second one is not offered. */
  private unconfirmed = new Map<string, Sent>();
  private recheckTimer: number | undefined;
  private rechecks = 0;
  /** The same command envelope as the area tiles (optimistic, confirmed, rolled back); a settled command refetches the row. */
  private ctl = new DeviceControls(this, () => void this.loadRow());

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener(OPEN_EVENT, this.onOpen as EventListener);
    this.offNames = onTicketNames(() => this.requestUpdate());
  }

  disconnectedCallback() {
    window.removeEventListener(OPEN_EVENT, this.onOpen as EventListener);
    this.offNames?.();
    window.clearTimeout(this.slowTimer);
    window.clearTimeout(this.recheckTimer);
    super.disconnectedCallback();
  }

  private onOpen = (e: CustomEvent<ActivityOpen>) => {
    const d = e.detail;
    this.opener = d.opener ?? null;
    this.target = d.target;
    this.area = d.area ?? '';
    this.ticketsOn = deviceTicketsOn();
    this.openDevice = d.openDevice;
    if (d.menu) {
      this.menuSource = d.source ?? 'context';
      this.menu = d.menu;
      this.open = false;
      this.tdata = null;
      if (this.ticketsOn) void this.loadTickets(); // the menu's "the device's {tickets}" shows the open count
      return;
    }
    this.tdata = null;
    this.openPopup(d.tab, d.create);
  };

  private get tracked(): boolean {
    return this.target?.tracked !== false;
  }

  /** The window's tabs (section 12.1): today's two for a tracked device, "{tickets}" last while the entry exists. */
  private tabs(): Tab[] {
    return sheetTabs({ tracked: this.tracked, on: this.ticketsOn });
  }

  private openPopup(tab: Tab, create = false) {
    const tabs = this.tabs();
    if (!tabs.length) return;
    if (!tabs.includes(tab)) tab = tabs[0];
    this.menu = null;
    this.popupSeq++;
    this.tab = tab;
    this.creating = false;
    if (this.ticketsOn) {
      if (!this.tdata || this.tdata.entity.entity_id !== this.target?.id) void this.loadTickets();
      if (create) void this.startCreate();
    } else {
      this.tdata = null;
    }
    if (!this.tracked) {
      this.open = true;
      this.editing = null;
      return;
    }
    this.filters = { ...DEFAULT_FILTERS };
    this.feed = [];
    this.page = null;
    this.editing = null;
    this.open = true;
    this.row = null;
    this.rowStatus = 'idle';
    this.timerNote = '';
    this.schedNote = '';
    this.cancelHold();
    this.rechecks = 0;
    this.setSlow(false);
    void this.loadFeed();
    void this.loadSched();
    if (this.target && cardKindOf(this.target.kind)) {
      this.slowTimer = window.setTimeout(() => (this.rowSlow = this.rowStatus === 'loading'), SLOW_ROW_MS);
      void this.loadRow();
    }
  }

  private closePopup() {
    this.popupSeq++;
    this.open = false;
    this.editing = null;
    this.token++;
    this.schedToken++;
    this.rowToken++;
    this.ticketsToken++;
    this.creating = false;
    this.cancelHold();
    this.setSlow(false);
    window.clearTimeout(this.recheckTimer);
    const back = this.opener;
    this.opener = null;
    if (back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }));
  }

  // ---------------------------------------------------------------------------------------------- CR-038 slice 3: the "{tickets}" tab

  /** GET tickets/by-entity: the tab's list, the open count (tab badge, menu) and what a new ticket would carry. */
  private async loadTickets() {
    const target = this.target;
    if (!target) return;
    const mine = ++this.ticketsToken;
    this.tstatus = 'loading';
    try {
      const d = await ticketsApi().byEntity(target.id);
      if (mine !== this.ticketsToken) return;
      this.tdata = d;
      this.tstatus = 'ready';
    } catch (e) {
      if (mine !== this.ticketsToken) return;
      this.tdata = null;
      this.tstatus = e instanceof ApiError && (e.status === 404 || e.status === 403) ? 'no_device' : 'error';
    }
  }

  /** "Open a {ticket}" (the tab's button or the menu item): the create form over the window, with the device (D22 decides sheet / dialog). */
  private async startCreate() {
    if (!customElements.get('ticket-create')) {
      // CR-SHELL-LAZY-2436: the form's chunk first (the popup stays as it is meanwhile); a popup closed or reopened meanwhile opens nothing
      const seq = this.popupSeq;
      try {
        await loadPart('ticket-create');
      } catch (err) {
        console.warn('ticket form chunk failed to load', err);
        return;
      }
      if (seq !== this.popupSeq) return;
    }
    this.creating = true;
    if (this.meta) return;
    try {
      const [meta, mod] = await Promise.all([ticketsApi().meta(), ticketsApi().module().catch(() => null)]);
      this.meta = meta;
      if (mod) this.newMode = mod.ui.new_ticket;
    } catch {
      this.meta = { departments: [], can: { view: false, create: false, manage: false, all_departments: false, external: false, configure: false } };
    }
  }

  private onCreated = () => {
    this.creating = false;
    this.meta = null; // the departments a user may open in can change between two openings
    this.tab = 'tickets';
    void this.loadTickets();
  };

  private onCreateClosed = () => {
    this.creating = false;
  };

  private renderCreate() {
    const tg = this.target;
    if (!this.creating || !tg || !customElements.get('ticket-create')) return nothing;
    return html`<ticket-create .open=${true} .meta=${this.meta} mode=${this.newMode} data-device-create
      .device=${{ id: tg.id, name: tg.name, data: this.tdata }} .mapElement=${{ pick: { resource: { type: 'ha_entity', id: tg.id } }, name: tg.name, floorName: '' }}
      @created=${this.onCreated} @close=${this.onCreateClosed}></ticket-create>`; // TKMAP1: the device's place on the map is attached too (when it has one)
  }

  private menuAction(item: MenuItem) {
    const tg = this.target;
    if (!tg) return;
    if (item === 'device') {
      const run = this.openDevice;
      this.menu = null;
      run?.();
      return;
    }
    if (item === 'ticket_new') return this.openPopup('tickets', true);
    if (item === 'tickets') return this.openPopup('tickets');
    this.openPopup(item);
  }

  // ---------------------------------------------------------------------------------------------- data

  private async loadFeed(more = false) {
    const target = this.target;
    if (!target) return;
    const mine = ++this.token;
    if (more) this.loadingMore = true;
    else this.feedStatus = 'loading';
    try {
      const page = await getDeviceActivity(target.id, queryOf(this.filters, Date.now(), more ? this.page?.next_cursor : null));
      if (mine !== this.token) return;
      this.feed = more ? [...this.feed, ...page.items] : page.items;
      this.page = page;
      this.feedStatus = page.availability === 'unavailable' && !page.items.length ? 'unavailable' : 'ready';
    } catch (e) {
      if (mine !== this.token) return;
      this.feedStatus = e instanceof ActivityError && e.reason === 'forbidden' ? 'forbidden' : 'unavailable';
    } finally {
      if (mine === this.token) this.loadingMore = false;
    }
  }

  private setSlow(on: boolean) {
    window.clearTimeout(this.slowTimer);
    this.rowSlow = on;
  }

  private awaitsAutoOff(id: string): boolean {
    const s = this.unconfirmed.get(id);
    return !!s && !s.missed && s.until > Date.now();
  }

  /** An auto-off that was not confirmed is looked for until it is in the list. After enough good reads without it the card says so and offers the minutes
   * again; it is still looked for, slowly, until its time passed: one that comes late is shown and can be cancelled. `live`: the list came, and the server
   * is in touch with the scheduler (false: it answered from what it kept; null: no answer). Only a live list tells that an auto-off is not there. */
  private recheckAutoOff(id: string, live: boolean | null, quiet: boolean) {
    window.clearTimeout(this.recheckTimer);
    const s = this.unconfirmed.get(id);
    if (!this.open || !s) return;
    const card = cardKindOf(this.target!.kind)!;
    const found = live !== null && !!findAutoOff(this.sched, id, powerActions(card, id)?.schedulableOff ?? null);
    const notFound = t(card === 'water_heater' ? 'deviceCard.autoOffNotFound' : 'deviceCard.autoCloseNotFound');
    this.requestUpdate();
    if (s.until <= Date.now() || (found && !s.missed && !s.again)) {
      this.unconfirmed.delete(id);
      return;
    }
    if (found) {
      s.missed = true; // which of the two it is cannot be told: the other one is still looked for
      if (this.timerNote === notFound) this.timerNote = '';
    } else if (!s.missed) {
      if (live === false) s.reads = 0;
      else if (live && quiet) s.reads += 1;
      if (s.reads >= GIVE_UP_READS) {
        s.missed = true;
        this.timerNote = notFound;
      }
    }
    this.recheckTimer = window.setTimeout(() => void this.loadSched(true), !s.missed && (live || this.rechecks++ < 12) ? 5_000 : 30_000);
  }

  private async loadSched(quiet = false) {
    const target = this.target;
    if (!target) return;
    const mine = ++this.schedToken;
    let live: boolean | null = null;
    if (!quiet) this.schedStatus = 'loading'; // a quiet read leaves what is shown, a failure too, until its answer
    try {
      const r = await listSchedules({ entity: target.id, limit: 50, sort: 'next_run' });
      if (mine !== this.schedToken) return;
      this.sched = r.items;
      this.schedStatus = 'ready';
      live = r.status?.available === 'ok' && !r.status.stale;
    } catch (e) {
      if (mine !== this.schedToken) return;
      this.schedStatus = e instanceof ApiError && e.status === 403 ? 'forbidden' : 'unavailable';
    }
    this.recheckAutoOff(target.id, live, quiet);
  }

  /** CARD1: the device's own card row (state, can_control, battery ...). No API session / not visible: the card shows the tile's state only. */
  private async loadRow() {
    const target = this.target;
    if (!target || !cardKindOf(target.kind)) return;
    const mine = ++this.rowToken;
    if (this.rowStatus !== 'ready' && this.rowStatus !== 'failed') this.rowStatus = 'loading';
    try {
      const r = await getEntityRows([target.id]);
      if (mine !== this.rowToken) return;
      const row = r.entities.find((e) => e.entity_id === target.id) ?? null;
      this.row = row;
      this.rowStatus = row ? 'ready' : 'missing';
    } catch (e) {
      if (mine !== this.rowToken) return;
      const refused = !isApi() || (e instanceof ApiError && [401, 403, 404].includes(e.status));
      if (refused) this.row = null;
      this.rowStatus = refused ? 'missing' : 'failed'; // the last row stays: who may turn the device off still may
    }
    window.clearTimeout(this.slowTimer);
    if (this.rowSlow) this.slowTimer = window.setTimeout(() => (this.rowSlow = false), SLOW_ROW_MS);
  }

  private setFilter(patch: Partial<Filters>) {
    this.filters = { ...this.filters, ...patch };
    void this.loadFeed();
  }

  private async toggle(s: Schedule, enabled: boolean) {
    if (this.busy.has(s.id)) return;
    this.busy = new Set(this.busy).add(s.id);
    this.schedNote = '';
    try {
      const r = await setScheduleEnabled(s.id, enabled);
      this.sched = this.sched.map((x) => (x.id === s.id ? r.schedule : x));
    } catch {
      this.schedNote = t('deviceActivity.schedNotSaved');
      await this.loadSched();
    } finally {
      const b = new Set(this.busy);
      b.delete(s.id);
      this.busy = b;
    }
  }

  private onSaved = () => {
    this.editing = null;
    void this.loadSched();
  };

  // ---------------------------------------------------------------------------------------------- render

  render() {
    const tg = this.target;
    return html`${this.renderMenu()}${tg ? this.renderPopup(tg) : nothing}${this.renderEditor()}${this.renderCreate()}`;
  }

  /** The menu of a right click / the menu key (and, CR-038 D17 mode "menu", of the long press): today's activity items, then - with the
   * tickets module - "open a {ticket}" and the device's list. Opaque (--sw-menu-surface in every skin), keyboard-operable, Escape / an
   * outside tap close it. */
  private renderMenu() {
    const m = this.menu;
    const tg = this.target;
    if (!m || !tg) return nothing;
    const items = menuItems({ tracked: this.tracked, on: this.ticketsOn, mode: longPressMode(), source: this.menuSource, canOpenDevice: !!this.openDevice });
    if (!items.length) return nothing;
    const rows = items.length + (items.some((i) => i === 'ticket_new' || i === 'tickets') && items.some((i) => i === 'activity' || i === 'device') ? 1 : 0);
    const x = Math.min(Math.max(8, m.x), Math.max(8, window.innerWidth - 228));
    const y = Math.min(Math.max(8, m.y), Math.max(8, window.innerHeight - 16 - rows * 46));
    // CR-038 D17: RTL-aligned to the press point - the menu's start (right) edge at the finger, growing towards the inline end
    const rtl = this.ticketsOn && getComputedStyle(this).direction === 'rtl';
    const right = Math.min(Math.max(8, window.innerWidth - m.x), Math.max(8, window.innerWidth - 236));
    const place = rtl ? `left:auto;right:${right}px;top:${y}px` : `inset-inline-start:auto;left:${x}px;top:${y}px`;
    const n = this.tdata?.open_count;
    const menuMode = this.ticketsOn && longPressMode() === 'menu';
    const go = (item: MenuItem) => () => this.menuAction(item);
    let ticketsStarted = false;
    return html`<div class="scrim" data-activity-menu-scrim @pointerdown=${() => (this.menu = null)} @contextmenu=${(e: Event) => { e.preventDefault(); this.menu = null; }}></div>
      <div class="menu" role="menu" aria-label=${this.ticketsOn ? dt('menuLabel') : t('deviceActivity.menuLabel')} style=${place} data-activity-menu data-menu-source=${this.menuSource} @keydown=${this.onMenuKey}>
        ${items.map((item) => {
          const ticketItem = item === 'ticket_new' || item === 'tickets';
          const sep = ticketItem && !ticketsStarted && items[0] !== item;
          if (ticketItem) ticketsStarted = true;
          const row = item === 'device'
            ? html`<button type="button" role="menuitem" data-activity-menu-device @click=${go(item)}><sw-icon name="expand" size=${16}></sw-icon><span class="ml">${dt('menuDevice')}</span></button>`
            : item === 'activity'
              ? html`<button type="button" role="menuitem" data-activity-menu-activity @click=${go(item)}><sw-icon name="history" size=${16}></sw-icon><span class="ml">${menuMode ? dt('menuHistory') : t('deviceActivity.menuActivity')}</span></button>`
              : item === 'schedules'
                ? html`<button type="button" role="menuitem" data-activity-menu-schedules @click=${go(item)}><sw-icon name="calendar" size=${16}></sw-icon><span class="ml">${t('deviceActivity.menuSchedules')}</span></button>`
                : item === 'ticket_new'
                  ? html`<button type="button" role="menuitem" data-activity-menu-ticket-new @click=${go(item)}><sw-icon name="ticket" size=${16}></sw-icon><span class="ml">${dt('menuNew')}</span></button>`
                  : html`<button type="button" role="menuitem" data-activity-menu-tickets @click=${go(item)}><sw-icon name="list" size=${16}></sw-icon><span class="ml">${dt('menuList')}</span>${n ? html`<span class="mc" data-menu-count>${n}</span>` : nothing}</button>`;
          return sep ? html`<hr aria-hidden="true" />${row}` : row;
        })}
      </div>`;
  }

  private onMenuKey = (e: KeyboardEvent) => {
    const items = [...this.renderRoot.querySelectorAll<HTMLButtonElement>('.menu button')];
    const i = items.indexOf((this.renderRoot as ShadowRoot).activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      this.menu = null;
      const back = this.opener;
      if (back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }
  };

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('menu') && this.menu) requestAnimationFrame(() => this.renderRoot.querySelector<HTMLButtonElement>('.menu button')?.focus());
    // CR-SHELL-LAZY-2436: the tab that offers a part fetches its chunk when it is first shown, so the press that opens it rarely waits
    if ((changed.has('tab') || changed.has('open')) && this.open) {
      const part: LazyPart | null = this.tab === 'schedules' ? 'schedule-editor' : this.tab === 'tickets' ? 'ticket-create' : null;
      if (part && !customElements.get(part)) loadPart(part).catch(() => undefined); // a failure is reported when the press waits for it
    }
  }

  private renderPopup(tg: ActivityTarget) {
    const card = cardKindOf(tg.kind);
    const on = card && this.rowStatus === 'failed' ? isOnState(card, this.cardState(card, tg).state) : card ? isOnState(card, this.row?.state ?? null) || (!this.row && !!tg.state && !/כבוי|סגור|לא זמין/.test(tg.state)) : !!tg.state && !/כבוי|סגור|לא זמין/.test(tg.state);
    const tabs = this.tabs();
    return html`<sw-sheet ?open=${this.open && !this.editing && !this.creating} heading=${`${t('deviceActivity.popupLabel')}: ${tg.name}`} data-device-activity style="--sw-sheet-w:430px" @close=${() => this.closePopup()}>
      <div slot="head" class="ph ${on ? '' : 'off'}">
        <span class="ic"><sw-icon name=${KIND_ICON[tg.kind] as IconName} size=${18}></sw-icon></span>
        <div class="tt"><h3>${bidi(tg.name)}</h3><div class="sub">${card
          ? html`${this.area ? bidi(this.area) : nothing}`
          : html`${this.area ? html`${bidi(this.area)} · ` : nothing}<span data-activity-state>${tg.state}</span>${this.powerText()}`}</div></div>
      </div>
      ${card ? this.renderCard(card, tg) : nothing}
      ${tabs.length > 1 ? html`<div class="segt" role="tablist" aria-label=${t('deviceActivity.tabs')}>
        ${tabs.map(
          (id) => html`<button type="button" role="tab" id=${`da-tab-${id}`} aria-selected=${String(this.tab === id)} aria-controls="da-panel" tabindex=${this.tab === id ? 0 : -1}
            class=${this.tab === id ? 'on' : ''} data-tab=${id} @click=${() => (this.tab = id)} @keydown=${this.onTabKey}>${this.tabLabel(id)}${this.tabCount(id)}</button>`,
        )}
      </div>` : nothing}
      <div id="da-panel" class="pbody" role=${tabs.length > 1 ? 'tabpanel' : 'region'} aria-labelledby=${ifDefined(tabs.length > 1 ? `da-tab-${this.tab}` : undefined)} aria-label=${ifDefined(tabs.length > 1 ? undefined : dt('tab'))} data-panel=${this.tab}>${this.renderPanel(tg)}</div>
    </sw-sheet>`;
  }

  private tabLabel(id: Tab): string {
    return id === 'activity' ? t('deviceActivity.tabActivity') : id === 'schedules' ? t('deviceActivity.tabSchedules') : dt('tab');
  }

  private tabCount(id: Tab) {
    if (id === 'schedules' && this.schedStatus === 'ready' && this.sched.length) return html`<span class="cnt">${this.sched.length}</span>`;
    if (id === 'tickets' && this.tstatus === 'ready' && this.tdata?.open_count) return html`<span class="cnt" data-tickets-count>${this.tdata.open_count}</span>`;
    return nothing;
  }

  private renderPanel(tg: ActivityTarget) {
    if (this.tab === 'tickets') {
      return html`<device-tickets-tab .data=${this.tdata} status=${this.tstatus} @create=${() => void this.startCreate()} @retry=${() => void this.loadTickets()}
        @leave=${() => this.closePopup()}></device-tickets-tab>`;
    }
    return this.tab === 'activity' ? this.renderActivity(tg) : this.renderSchedules();
  }

  /** An outlet's current power, only when the server linked a power sensor of the same device. */
  private powerText() {
    const p = this.page?.entity?.power;
    return p && p.value !== null && p.value !== undefined ? html` · <bdi data-activity-power>${Math.round(p.value).toLocaleString('en')} ${p.unit}</bdi>` : nothing;
  }

  private onTabKey = (e: KeyboardEvent) => {
    // the computed tab list (CR-038: "{tickets}" last); in RTL the left arrow moves forward, the right one back
    const tabs = this.tabs();
    const i = Math.max(0, tabs.indexOf(this.tab));
    let next: Tab | null = null;
    if (e.key === 'ArrowLeft') next = tabs[(i + 1) % tabs.length];
    else if (e.key === 'ArrowRight') next = tabs[(i - 1 + tabs.length) % tabs.length];
    else if (e.key === 'Home') next = tabs[0];
    else if (e.key === 'End') next = tabs[tabs.length - 1];
    if (!next) return;
    e.preventDefault();
    this.tab = next;
    requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>(`#da-tab-${this.tab}`)?.focus());
  };

  // ---------------------------------------------------------------------------------------------- CARD1: the equipment card

  /** The state the card shows: the server's row (live through the refetch), else the tile's own text. */
  private cardState(card: CardKind, tg: ActivityTarget): { state: string | null; text: string } {
    const row = this.row;
    if (this.rowStatus === 'failed') {
      const live = this.ctl.live<string>(tg.id, card === 'vacuum' ? 'vacuum' : 'power') ?? null;
      return { state: live, text: live ? t(stateKey(card, live)) : t('deviceCard.stateUnknown') };
    }
    if (row) {
      const live = this.ctl.live<string>(row.entity_id, card === 'vacuum' ? 'vacuum' : 'power');
      const st = live ?? row.state;
      return { state: st, text: t(stateKey(card, st)) };
    }
    const sent = this.rowStatus === 'loading' ? this.ctl.live<string>(tg.id, card === 'vacuum' ? 'vacuum' : 'power') ?? null : null;
    return { state: sent, text: sent ? t(stateKey(card, sent)) : tg.state || t('deviceCard.stateUnknown') };
  }

  private renderCard(card: CardKind, tg: ActivityTarget) {
    const row = this.row;
    const loading = this.rowStatus === 'loading' && !row;
    const failed = this.rowStatus === 'failed';
    const canControl = failed ? (row ? row.can_control : !!tg.control) : !!row && row.can_control && row.available && row.state !== 'unavailable';
    const dev: CardDevice = row ?? { entity_id: tg.id, name: tg.name };
    const { state, text } = this.cardState(card, tg);
    const on = isOnState(card, state);
    return html`<section class="card ${on ? 'on' : ''}" data-device-card=${card} data-card-state=${state ?? ''} ?data-can-control=${canControl} aria-label=${text}>
      ${loading
        ? html`<div class="skels tight" data-card-loading role="status" aria-label=${t('deviceCard.loading')}><div class="sk"><span><i class="skel a"></i><i class="skel b"></i></span><i class="skel d"></i></div></div>
            ${this.rowSlow && tg.control ? this.renderOffWhileLoading(card, dev) : nothing}`
        : html`<div class="st">
              <i class="cdot ${on ? 'on' : ''} ${isMovingState(state) || state === 'returning' ? 'moving' : ''} ${!state ? 'unknown' : ''}" aria-hidden="true"></i>
              <span class="big" data-card-big>${text}</span>
              <span class="meta" data-card-meta>${failed ? nothing : this.renderMeta(card, row, tg)}</span>
            </div>
            ${canControl ? this.renderActions(card, dev, state) : nothing}
            ${failed ? html`<div data-row-failed>${loadFailed({ heading: t('deviceCard.rowFailed'), retry: () => this.loadRow() })}</div>` : nothing}
            ${row || failed ? this.ctl.renderCmdStatus(dev.entity_id) : nothing}
            ${this.timerNote ? html`<div class="rollback-note" data-timer-note role="status">${this.timerNote}</div>` : nothing}`}
    </section>`;
  }

  /** The second line: power / since for a heater, position for a tap, battery · suction · last cleaning for a vacuum. */
  private renderMeta(card: CardKind, row: EntityRow | null, tg: ActivityTarget) {
    const parts: unknown[] = [];
    if (card === 'water_heater') {
      const p = this.page?.entity?.power ?? row?.power;
      if (p && p.value !== null && p.value !== undefined) parts.push(html`<bdi data-card-power>${Math.round(p.value).toLocaleString('en')} ${p.unit}</bdi>`);
      if (row?.current_temperature !== null && row?.current_temperature !== undefined) parts.push(tf('deviceCard.heaterCurrent', { n: ltrNum(row.current_temperature) }));
      if (row?.target_temperature !== null && row?.target_temperature !== undefined) parts.push(tf('deviceCard.heaterTarget', { n: ltrNum(row.target_temperature) }));
      if (row?.last_changed) parts.push(html`<span data-card-since>${tf('deviceCard.since', { t: whenLabel(row.last_changed) })}</span>`);
    } else if (card === 'valve') {
      if (row?.position !== null && row?.position !== undefined && row.position > 0 && row.position < 100 && !isMovingState(row.state)) parts.push(tf('deviceCard.valvePosition', { n: ltrNum(row.position) }));
      if (row?.last_changed) parts.push(html`<span data-card-since>${tf('deviceCard.since', { t: whenLabel(row.last_changed) })}</span>`);
    } else {
      if (row?.battery_level !== null && row?.battery_level !== undefined) parts.push(html`<span class="bat ${row.battery_level <= 20 ? 'low' : ''}" data-card-battery><sw-icon name="storage" size=${12}></sw-icon>${tf('deviceCard.vacBattery', { n: ltrNum(row.battery_level) })}</span>`);
      const fk = fanSpeedKey(row?.fan_speed);
      if (row?.fan_speed) parts.push(tf('deviceCard.vacFan', { v: fk ? t(fk) : row.fan_speed }));
      const last = lastCleaningAt(this.feed);
      if (this.feedStatus === 'ready') parts.push(html`<span data-card-last-clean>${last ? tf('deviceCard.vacLastClean', { t: whenLabel(last) }) : t('deviceCard.vacLastCleanNone')}</span>`);
    }
    void tg;
    return parts.length ? parts.map((p, i) => html`${i ? ' · ' : ''}${p}`) : nothing;
  }

  /** The state is still on its way: only what stops the device, for whoever the tile said may use it. */
  private renderOffWhileLoading(card: CardKind, dev: CardDevice) {
    const pa = card === 'vacuum' ? null : powerActions(card, dev.entity_id);
    if (card !== 'vacuum' && !pa) return nothing;
    const pending = this.ctl.rowPendingVisible(dev.entity_id);
    return html`<div class="acts" data-card-actions>${pa
      ? html`<sw-button size="lg" icon="power" data-card-off ?disabled=${pending} @click=${() => this.send(dev, pa.off, 'power')}>${t(pa.off.label)}</sw-button>`
      : html`<sw-button size="lg" icon="pause" data-card-vac-pause ?disabled=${pending} @click=${() => this.send(dev, VACUUM_ACTIONS.pause, 'vacuum')}>${t('deviceCard.vacPause')}</sw-button>
        <sw-button size="lg" icon="home" data-card-vac-dock ?disabled=${pending} @click=${() => this.send(dev, VACUUM_ACTIONS.dock, 'vacuum')}>${t('deviceCard.vacDock')}</sw-button>`}</div>
      ${this.ctl.renderCmdStatus(dev.entity_id)}`;
  }

  private renderActions(card: CardKind, row: CardDevice, state: string | null) {
    const unknown = this.rowStatus === 'failed' && state === null; // both ways are offered, and turning off comes first
    if (card === 'vacuum') return this.renderVacuumActions(row, state);
    const pa = powerActions(card, row.entity_id);
    if (!pa) return nothing;
    const on = isOnState(card, this.ctl.live<string>(row.entity_id, 'power') ?? state); // LAT1: the buttons follow the tap at once
    const pending = this.ctl.rowPendingVisible(row.entity_id);
    const autoOffs = findAutoOffs(this.sched, row.entity_id, pa.schedulableOff);
    const minutes = card === 'water_heater' ? BOOST_MINUTES : AUTO_CLOSE_MINUTES;
    // the time-boxed run: a heater offers it off (turn on + auto-off) and on (auto-off only); a tap only while open (auto-close) - opening
    // water stays behind the hold, never behind a chip
    const waiting = !autoOffs.length && this.awaitsAutoOff(row.entity_id);
    const timers = !unknown && can('schedule.manage') && pa.schedulableOff && !autoOffs.length && !waiting && this.schedStatus !== 'unavailable' && (card === 'water_heater' || on); // schedules that were not read: an auto-off may be set already
    const timersLabel = card === 'valve' ? 'deviceCard.autoClose' : on ? 'deviceCard.autoOffLabel' : 'deviceCard.boost';
    return html`<div class="acts" data-card-actions>
        ${on || unknown ? html`<sw-button size="lg" icon="power" data-card-off ?disabled=${pending} @click=${() => this.send(row, pa.off, 'power')}>${t(pa.off.label)}</sw-button>` : nothing}
        ${on
          ? nothing
          : pa.on.confirm
            ? this.renderHold(row, pa.on)
            : html`<sw-button size="lg" variant="primary" icon="power" data-card-on ?disabled=${pending || this.rowSlow} @click=${() => this.send(row, pa.on, 'power')}>${t(pa.on.label)}</sw-button>`}
        ${timers
          ? html`<span class="chips" role="group" aria-label=${t(timersLabel)} data-card-timers data-card-timers-mode=${on ? 'off-only' : 'boost'}>
              <span class="cl">${t(timersLabel)}</span>
              ${minutes.map((m) => html`<button type="button" class="chip" data-card-timer=${m} ?disabled=${pending || this.timerBusy || this.schedStatus === 'loading'} @click=${() => void this.startTimed(card, row, pa, m)}>${tf('deviceCard.boostFor', { n: ltrNum(m) })}</button>`)}
            </span>`
          : nothing}
      </div>
      ${autoOffs.length
        ? autoOffs.map((autoOff) => html`<div class="auto" data-card-auto-off>
            <sw-icon name="clock" size=${14}></sw-icon>
            <span>${tf(card === 'water_heater' ? 'deviceCard.autoOffAt' : 'deviceCard.autoCloseAt', { t: whenLabel(autoOff.next_run!.at) })}</span>
            ${autoOff.can.delete
              ? html`<sw-button iconOnly size="sm" variant="ghost" icon="close" label=${t(card === 'water_heater' ? 'deviceCard.autoOffCancel' : 'deviceCard.autoCloseCancel')} data-card-auto-off-cancel ?disabled=${this.timerBusy} @click=${() => void this.cancelTimed(autoOff)}></sw-button>`
              : nothing}
          </div>`)
        : waiting
          ? html`<div class="auto" role="status" data-card-auto-off-waiting><sw-icon name="clock" size=${14}></sw-icon><span>${t(card === 'water_heater' ? 'deviceCard.autoOffWaiting' : 'deviceCard.autoCloseWaiting')}</span></div>`
          : nothing}
      ${pa.schedulableOff && this.schedStatus === 'unavailable' ? loadFailed({ heading: t('deviceActivity.schedUnavailable'), retry: () => this.loadSched() }) : nothing}`;
  }

  private renderVacuumActions(row: CardDevice, state: string | null) {
    const unknown = this.rowStatus === 'failed' && state === null;
    const pending = this.ctl.rowPendingVisible(row.entity_id);
    const cleaning = state === 'cleaning';
    const away = state === 'cleaning' || state === 'paused' || state === 'returning' || state === 'idle' || state === 'error';
    return html`<div class="acts" data-card-actions>
      ${cleaning || unknown ? html`<sw-button size="lg" icon="pause" data-card-vac-pause ?disabled=${pending} @click=${() => this.send(row, VACUUM_ACTIONS.pause, 'vacuum')}>${t('deviceCard.vacPause')}</sw-button>` : nothing}
      ${cleaning
        ? nothing
        : html`<sw-button size="lg" variant="primary" icon="play" data-card-vac-start ?disabled=${pending || this.rowSlow} @click=${() => this.send(row, VACUUM_ACTIONS.start, 'vacuum')}>${t('deviceCard.vacStart')}</sw-button>`}
      ${away || unknown ? html`<sw-button size="lg" icon="home" data-card-vac-dock ?disabled=${pending || state === 'returning'} @click=${() => this.send(row, VACUUM_ACTIONS.dock, 'vacuum')}>${t('deviceCard.vacDock')}</sw-button>` : nothing}
    </div>`;
  }

  /** The hold-to-confirm button of the action that lets water flow: a HOLD_MS press fills it and sends with the grant; a release before cancels.
   * Keyboard: Enter / Space arm it ("לאשר?"), a second press within the window confirms (the shared arm-then-confirm rule). */
  private renderHold(row: CardDevice, act: CardAction) {
    const key = `${row.entity_id}:power`;
    const armed = this.ctl.isArmed(key);
    const pending = this.ctl.rowPendingVisible(row.entity_id);
    const fire = () => this.send(row, act, 'power');
    return html`<button type="button" class="hbtn ${this.holding ? 'holding' : ''} ${armed ? 'armed' : ''}" data-card-hold ?disabled=${pending} aria-label=${t('deviceCard.holdToOpen')}
        style=${`--hold:${HOLD_MS}ms`}
        @pointerdown=${(e: PointerEvent) => this.startHold(e, fire)} @pointerup=${this.cancelHold} @pointerleave=${this.cancelHold} @pointercancel=${this.cancelHold}
        @contextmenu=${(e: Event) => e.preventDefault()}
        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) this.ctl.tapArmed(key, fire); } }}
        @click=${(e: Event) => e.preventDefault()}>
      <i class="prog" aria-hidden="true"></i>
      <span class="lb"><sw-icon name="power" size=${15}></sw-icon>${armed ? t('deviceCard.armedConfirm') : this.holding ? t('deviceCard.holdHint') : t(act.label)}</span>
    </button>`;
  }

  private startHold(e: PointerEvent, fire: () => void) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.cancelHold();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* no capture */
    }
    this.holding = true;
    this.holdTimer = window.setTimeout(() => {
      this.holdTimer = undefined;
      this.holding = false;
      try {
        navigator.vibrate?.(10);
      } catch {
        /* no haptics */
      }
      fire();
    }, HOLD_MS);
  }

  private cancelHold = () => {
    if (this.holdTimer !== undefined) window.clearTimeout(this.holdTimer);
    this.holdTimer = undefined;
    if (this.holding) this.holding = false;
  };

  /** One allow-listed action through the shared envelope; an "attention" action carries the confirmation grant the hold just gave. */
  private send(row: CardDevice, act: CardAction, control: 'power' | 'vacuum') {
    const key = `${row.entity_id}:${control}`;
    if (this.ctl.commands[key]?.phase === 'pending') return;
    void runCommand(key, domainOf(row.entity_id), row.entity_id, act.action, {}, act.expect, (s) => this.ctl.setCmd(key, s), { confirmed: act.confirm, label: t(act.label), reached: (e) => e.state === act.expect });
  }

  /** The time-boxed run: turn it on now, and ask the scheduler for a one-off "off" `minutes` from now (the schedule shows in the tab too). */
  private async startTimed(card: CardKind, row: CardDevice, pa: NonNullable<ReturnType<typeof powerActions>>, minutes: number) {
    if (!pa.schedulableOff || this.timerBusy) return;
    this.timerBusy = true;
    this.timerNote = '';
    let made = false;
    let sent = false; // it may have been made: the server does not know yet, or its answer was lost
    const wasOn = isOnState(card, this.cardState(card, this.target!).state); // an auto-off for a device that is on turns nothing on, whatever is read meanwhile
    try {
      const name = tf(card === 'water_heater' ? 'deviceCard.autoOffScheduleName' : 'deviceCard.autoCloseScheduleName', { name: row.name });
      const draft = autoOffDraft(row.entity_id, pa.schedulableOff, name, new Date(), minutes);
      const r = await createSchedule(draft);
      sent = 'status' in r && r.status === 'unknown';
      made = !sent;
      if (made && !wasOn) this.send(row, pa.on, 'power'); // only after the auto-off exists: never an unbounded run by accident
    } catch (e) {
      sent = !(e instanceof ApiError && surelyNotMade(e.status, e.code, e.body.details as Record<string, unknown> | undefined));
    }
    if (sent) {
      const before = this.unconfirmed.get(row.entity_id);
      this.unconfirmed.set(row.entity_id, { until: Math.max(before?.until ?? 0, Date.now() + minutes * 60_000), reads: 0, missed: false, again: !!before });
      this.rechecks = 0;
    }
    await this.loadSched();
    this.timerBusy = false;
    if (made || sent || this.target?.id !== row.entity_id) return;
    if (this.schedStatus !== 'ready' || !findAutoOff(this.sched, row.entity_id, pa.schedulableOff)) this.timerNote = t('deviceCard.autoOffFailed');
  }

  private async cancelTimed(s: Schedule) {
    if (this.timerBusy) return;
    this.timerBusy = true;
    this.timerNote = '';
    const target = this.target;
    let refused = false;
    try {
      await deleteSchedule(s.id, s.revision);
      this.sched = this.sched.filter((x) => x.id !== s.id); // gone, also when the list below does not come
    } catch {
      refused = true;
    }
    await this.loadSched();
    this.timerBusy = false;
    if (refused && this.target === target && (this.schedStatus !== 'ready' || this.sched.some((x) => x.id === s.id))) this.timerNote = t('deviceCard.autoOffKept');
  }

  // ---------------------------------------------------------------------------------------------- activity tab

  private setView(v: ActivityView) {
    if (v === this.view) return;
    this.view = v;
    saveView(v);
  }

  private clearFilters() {
    this.filters = { ...DEFAULT_FILTERS };
    void this.loadFeed();
  }

  /** The two view buttons behave as one radio group: the arrow keys move between them, Home / End jump. */
  private onViewKey = (e: KeyboardEvent) => {
    const order: ActivityView[] = ['cards', 'list'];
    let next: ActivityView | null = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') next = this.view === 'cards' ? 'list' : 'cards';
    else if (e.key === 'Home') next = order[0];
    else if (e.key === 'End') next = order[1];
    if (!next) return;
    e.preventDefault();
    this.setView(next);
    requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>(`[data-view="${this.view}"]`)?.focus());
  };

  /** The toolbar: the three filters, a "clear" chip once any is narrowed, the view toggle and refresh at the end. */
  private renderFilters() {
    const f = this.filters;
    const n = activeFilterCount(f);
    const loading = this.feedStatus === 'loading';
    const dd = (label: string, items: { id: string; label: string }[], value: string, on: (id: string) => void, key: string) =>
      html`<sw-dropdown class="fchip" data-filter=${key} .items=${items} .value=${value} label=${label} @change=${(e: CustomEvent<DropdownChange>) => on(e.detail.id)}></sw-dropdown>`;
    const views: { id: ActivityView; icon: IconName; label: string }[] = [
      { id: 'cards', icon: 'grid', label: t('deviceActivity.viewCards') },
      { id: 'list', icon: 'list', label: t('deviceActivity.viewList') },
    ];
    return html`<div class="fl" role="group" aria-label=${t('deviceActivity.filterTools')}>
      <div class="fchips">
        ${dd(t('deviceActivity.filterPeriod'), PERIODS.map((p) => ({ id: p, label: PERIOD_LABEL[p] })), f.period, (id) => this.setFilter({ period: id as Period }), 'period')}
        ${dd(t('deviceActivity.filterActor'), ACTOR_FILTERS, f.actor, (id) => this.setFilter({ actor: id as Filters['actor'] }), 'actor')}
        ${dd(t('deviceActivity.filterKind'), EVENT_FILTERS, f.kind, (id) => this.setFilter({ kind: id as Filters['kind'] }), 'kind')}
        ${n
          ? html`<button type="button" class="clr" data-clear-filters @click=${() => this.clearFilters()}><sw-icon name="close" size=${12}></sw-icon>${t('deviceActivity.clearFilters')}<span class="n">${n}</span></button>`
          : nothing}
      </div>
      <div class="ftools">
        <span class="vw" role="radiogroup" aria-label=${t('deviceActivity.viewLabel')} data-view-toggle>
          ${views.map(
            (v) => html`<button type="button" role="radio" aria-checked=${String(this.view === v.id)} tabindex=${this.view === v.id ? 0 : -1} class=${this.view === v.id ? 'on' : ''} data-view=${v.id} aria-label=${v.label} title=${v.label}
                @click=${() => this.setView(v.id)} @keydown=${this.onViewKey}><sw-icon name=${v.icon} size=${15}></sw-icon></button>`,
          )}
        </span>
        <sw-button iconOnly size="sm" variant="ghost" icon="refresh" label=${t('deviceActivity.refresh')} data-feed-refresh ?disabled=${loading} @click=${() => void this.loadFeed()}></sw-button>
      </div>
    </div>`;
  }

  private renderSkeletons(n: number, tag: string | typeof nothing = nothing) {
    const list = this.view === 'list';
    return html`<div class="skels ${list ? 'list' : ''}" data-feed-state=${tag} role="status" aria-label=${t('deviceActivity.loading')}>
      ${Array.from({ length: n }, () => (list
        ? html`<div class="sk l"><i class="skel d"></i><i class="skel dot"></i><i class="skel a"></i><i class="skel b"></i></div>`
        : html`<div class="sk"><i class="skel c"></i><span><i class="skel a"></i><i class="skel b"></i></span><i class="skel d"></i></div>`))}
    </div>`;
  }

  private renderActivity(tg: ActivityTarget) {
    if (this.feedStatus === 'forbidden') {
      return html`<sw-state-panel state="forbidden" heading=${t('deviceActivity.forbiddenTitle')} hint=${t('deviceActivity.forbiddenHint')} compact data-feed-state="forbidden"></sw-state-panel>`;
    }
    const head = this.renderFilters();
    if (this.feedStatus === 'loading') return html`${head}${this.renderSkeletons(3, 'loading')}`;
    if (this.feedStatus === 'unavailable') {
      return html`${head}<sw-state-panel state="error" heading=${t('deviceActivity.unavailableTitle')} hint=${t('deviceActivity.unavailableHint')} actionLabel=${t('deviceActivity.retry')} compact data-feed-state="unavailable" @action=${() => void this.loadFeed()}></sw-state-panel>`;
    }
    const page = this.page;
    const gap = page?.coverage.gaps[0];
    const since = trackedSince(page?.tracked_since);
    const f = this.filters;
    // nothing matched: a narrowed actor / kind is cleared; only a short period is widened to 30 days
    const narrowed = f.actor !== '' || f.kind !== '';
    const body = this.feed.length
      ? html`${page?.availability === 'partial' || gap ? html`<div class="gap" role="note" data-feed-state="partial"><sw-icon name="warning" size=${14}></sw-icon><span>${gap ? gapText(gap) : t('deviceActivity.partialBanner')}</span></div>` : nothing}
          <div class="feed ${this.view}" role="list" aria-label=${t('deviceActivity.feedList')} data-feed-view=${this.view}>
            ${groupByDay(this.feed).map(
              (g) => html`<section class="dg" data-day-group>
                <div class="day" data-day><span class="dl">${g.label}</span><span class="dn" aria-label=${g.items.length === 1 ? t('deviceActivity.eventOne') : tf('deviceActivity.eventsCount', { n: g.items.length })}>${g.items.length}</span></div>
                <div class="dgb">${repeat(g.items, (i) => i.id, (i) => (this.view === 'list' ? this.renderRow(i, tg) : this.renderEvent(i, tg)))}</div>
              </section>`,
            )}
          </div>
          ${this.loadingMore ? this.renderSkeletons(2) : nothing}
          ${page?.next_cursor ? html`<div class="more"><sw-button size="sm" ?disabled=${this.loadingMore} data-load-more @click=${() => void this.loadFeed(true)}>${this.loadingMore ? t('deviceActivity.loadingMore') : t('deviceActivity.loadMore')}</sw-button></div>` : nothing}`
      : isFiltered(f)
        ? html`<sw-state-panel icon="activity" state="empty" heading=${t('deviceActivity.emptyTitle')} actionLabel=${narrowed ? t('deviceActivity.clearFilters') : t('deviceActivity.widen')} compact data-feed-state="empty-filtered"
            @action=${() => (narrowed ? this.clearFilters() : this.setFilter({ period: 'month' }))}></sw-state-panel>`
        : html`<sw-state-panel icon="activity" state="empty" heading=${page?.tracked_since ? t('deviceActivity.emptyTitle') : t('deviceActivity.emptyNone')} compact data-feed-state="empty"></sw-state-panel>`;
    return html`${head}${body}<div class="pf" data-foot>${since ? html`<span data-tracked-since>${since}</span> · ` : nothing}${footnote(page?.retention_days ?? 90, this.feed.some((x) => x.actor.type === 'device'))}</div>`;
  }

  /** The card row: avatar with a tone marker, who did what, before -> after, the clock (full date on hover). */
  private renderEvent(it: ActivityItem, tg: ActivityTarget) {
    const a = actorView(it);
    const d = describeEvent(it, tg.kind);
    const tone = eventTone(it, tg.kind);
    return html`<div class="ev" role="listitem" data-event=${it.id} data-actor=${a.type} data-tone=${tone}>
      <span class=${`av ${a.type}`} aria-hidden="true">${a.type === 'person' && a.initials ? a.initials : html`<sw-icon name=${a.glyph as IconName} size=${14}></sw-icon>`}<i class="tn"></i></span>
      <div class="c">
        <div class="l1">${a.prefix ? html`<span class="kd">${a.prefix}:</span> ` : nothing}<b>${bidi(a.name)}</b><span class="vb">${d.verb}</span>${a.qualifier ? html`<span class="mt">${a.qualifier}</span>` : nothing}</div>
        <div class="l2">${d.from || d.to ? html`<span class="ba">${d.from ? html`<i><bdi>${d.from}</bdi></i><span class="arr" aria-hidden="true">←</span>` : nothing}<b><bdi>${d.to}</bdi></b></span>` : nothing}${it.note ? html`<span class="mt">${it.note}</span>` : nothing}</div>
      </div>
      <time class="t" datetime=${it.at} title=${fullDate(it.at)}>${clockOf(it.at)}</time>
    </div>`;
  }

  /** The list row: one dense line - the clock, the tone dot, who, what, and the result. */
  private renderRow(it: ActivityItem, tg: ActivityTarget) {
    const a = actorView(it);
    const d = describeEvent(it, tg.kind);
    const tone = eventTone(it, tg.kind);
    return html`<div class="rw" role="listitem" data-event=${it.id} data-actor=${a.type} data-tone=${tone}>
      <time class="t" datetime=${it.at} title=${fullDate(it.at)}>${clockOf(it.at)}</time>
      <i class="tn" aria-hidden="true"></i>
      <span class="who">${a.prefix ? html`<span class="kd">${a.prefix}:</span> ` : nothing}<b>${bidi(a.name)}</b>${a.qualifier ? html` <span class="mt">${a.qualifier}</span>` : nothing}</span>
      <span class="what"><span class="vb">${d.verb}</span>${d.from || d.to ? html`<span class="ba">${d.from ? html`<i><bdi>${d.from}</bdi></i><span class="arr" aria-hidden="true">←</span>` : nothing}<b><bdi>${d.to}</bdi></b></span>` : nothing}</span>
    </div>`;
  }

  // ---------------------------------------------------------------------------------------------- schedules tab

  private renderSchedules() {
    const canManage = can('schedule.manage');
    const add = canManage || this.sched.some((s) => s.can.edit)
      ? html`<div class="addrow"><sw-button size="sm" icon="plus" data-sched-add @click=${() => this.openEditor('')}>${t('deviceActivity.schedAdd')}</sw-button></div>`
      : nothing;
    if (this.schedStatus === 'loading') return html`<div class="skels" data-sched-state="loading" role="status" aria-label=${t('deviceActivity.schedLoading')}>${[0, 1].map(() => html`<div class="sk"><span><i class="skel a"></i><i class="skel b"></i></span><i class="skel d"></i></div>`)}</div>`;
    if (this.schedStatus === 'forbidden') return html`<sw-state-panel state="forbidden" heading=${t('deviceActivity.schedForbidden')} compact data-sched-state="forbidden"></sw-state-panel>`;
    if (this.schedStatus === 'unavailable') return html`<sw-state-panel state="error" heading=${t('deviceActivity.schedUnavailable')} actionLabel=${t('deviceActivity.retry')} compact data-sched-state="unavailable" @action=${() => void this.loadSched()}></sw-state-panel>`;
    if (!this.sched.length) return html`<sw-state-panel icon="activity" state="empty" heading=${t('deviceActivity.schedEmpty')} compact data-sched-state="empty"></sw-state-panel>${add}`;
    return html`${this.schedNote ? html`<div class="rollback-note" data-sched-note role="status">${this.schedNote}</div>` : nothing}${this.sched.map((s) => this.renderSched(s))}${add}`;
  }

  private renderSched(s: Schedule) {
    const ro = !s.can.edit;
    const roTag = ro || s.read_only;
    const more = s.entities.length > 1;
    return html`<div class="sr" data-schedule=${s.id}>
      <div class="c"><div class="nm">${bidi(s.display_name)}${roTag ? html` <span class="tag" data-readonly><sw-icon name="lock" size=${11}></sw-icon>${t('deviceActivity.schedReadOnly')}</span>` : nothing}${more ? html` <span class="tag">${t('deviceActivity.schedMore')}</span>` : nothing}</div>
        <div class="nx"><span>${nextRunLabel(s)}</span><span class="dy"> · ${daysLabel(s.days.tokens)}</span></div></div>
      <sw-toggle controlled .checked=${s.enabled} ?disabled=${!s.can.toggle || this.busy.has(s.id)} label=${s.enabled ? t('deviceActivity.schedEnabled') : t('deviceActivity.schedDisabled')} labelHidden data-sched-toggle @change=${(e: CustomEvent<{ checked: boolean }>) => void this.toggle(s, e.detail.checked)}></sw-toggle>
      <sw-button iconOnly size="sm" variant="ghost" icon=${ro ? 'eye' : 'edit'} label=${ro ? t('deviceActivity.schedView') : t('deviceActivity.schedEdit')} data-sched-edit @click=${() => this.openEditor(s.id)}></sw-button>
    </div>`;
  }

  /** CR-SHELL-LAZY-2436: open the editor sheet - at once when <schedule-editor> is defined, else when its chunk landed (the popup
   * stays as it is meanwhile; a popup closed or reopened meanwhile opens nothing). */
  private openEditor(id: string) {
    if (customElements.get('schedule-editor')) {
      this.editing = { id };
      return;
    }
    const seq = this.popupSeq;
    loadPart('schedule-editor').then(
      () => {
        if (seq === this.popupSeq) this.editing = { id };
      },
      (err: unknown) => console.warn('schedule editor chunk failed to load', err),
    );
  }

  private renderEditor() {
    const e = this.editing;
    const tg = this.target;
    if (!e || !tg || !customElements.get('schedule-editor')) return nothing;
    return html`<sw-sheet open wide heading=${e.id ? t('deviceActivity.schedEditTitle') : t('deviceActivity.schedNewTitle')} data-device-activity-editor @close=${() => { this.editing = null; this.open = true; void this.loadSched(); }}>
      <schedule-editor .scheduleId=${e.id} .entity=${tg.id} @saved=${this.onSaved}></schedule-editor>
    </sw-sheet>`;
  }

  static styles = [deviceControlStyles, css`
    :host { display: contents; }

    /* CARD1: the equipment card between the head and the tabs */
    .card { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-3) var(--sw-s-3h); margin-block: 2px var(--sw-s-3); border-radius: var(--sw-r-lg); background: var(--sw-surface-2); border: 1px solid var(--sw-border); }
    .card.on { background: var(--sw-accent-soft); border-color: transparent; }
    .card .st { display: flex; align-items: baseline; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
    .cdot { flex: none; align-self: center; inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--sw-text-3); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sw-text-3) 18%, transparent); }
    .cdot.on { background: var(--sw-success); box-shadow: 0 0 0 3px var(--sw-success-soft); }
    .cdot.moving { background: var(--sw-stale); box-shadow: 0 0 0 3px var(--sw-stale-soft); animation: pulse 1.2s ease-in-out infinite; }
    .cdot.unknown { background: transparent; border: 1.5px dashed var(--sw-border-strong); box-shadow: none; }
    .card .big { font-size: var(--sw-fs-xl); font-weight: var(--sw-fw-semibold); color: var(--sw-heading, var(--sw-text)); }
    .card.on .big { color: var(--sw-accent-text); }
    .card .meta { color: var(--sw-text-2); font-size: var(--sw-fs-sm); display: inline-flex; flex-wrap: wrap; gap: 0 var(--sw-s-1); align-items: center; }
    .card .bat { display: inline-flex; align-items: center; gap: 3px; }
    .card .bat.low { color: var(--sw-danger-text); }
    .card .acts { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .card .acts sw-button { --sw-touch-desktop: 36px; }
    .chips { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .chips .cl { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .chip {
      min-block-size: 30px; padding: 0 10px; border-radius: var(--sw-r-pill); border: 1px solid var(--sw-border-strong); background: var(--sw-surface-solid); color: var(--sw-text);
      font: inherit; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-medium); cursor: pointer; font-variant-numeric: tabular-nums;
    }
    .chip:hover { background: var(--sw-surface-3); }
    .chip:disabled { opacity: .45; cursor: not-allowed; }
    .chip:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    .auto { display: flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-block-size: 28px; }
    .auto span { flex: 1; min-inline-size: 0; }
    /* the hold-to-confirm button: a bar fills it over HOLD_MS while the pointer is held */
    .hbtn {
      position: relative; overflow: hidden; isolation: isolate; display: inline-flex; align-items: center; justify-content: center; min-block-size: 36px; padding-inline: 16px;
      border-radius: var(--sw-r-sm); border: 1px solid var(--sw-accent); background: var(--sw-accent); color: var(--sw-text-inverse); font: inherit; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium);
      cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
    }
    .hbtn .lb { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 6px; }
    .hbtn .prog { position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: 0; background: rgba(255, 255, 255, .35); }
    .hbtn.holding .prog { inline-size: 100%; transition: inline-size var(--hold, 1100ms) linear; }
    .hbtn.armed { background: var(--sw-warning-soft); border-color: var(--sw-warning); color: var(--sw-warning-text); }
    .hbtn:disabled { opacity: .45; cursor: not-allowed; }
    .hbtn:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) { .hbtn.holding .prog { transition: none; inline-size: 100%; opacity: .5; } }
    .skels.tight { padding: 0; }
    .scrim { position: fixed; inset: 0; z-index: calc(var(--sw-z-modal) + 1); }
    .menu {
      position: fixed; z-index: calc(var(--sw-z-modal) + 2); min-inline-size: 176px; max-inline-size: calc(100vw - 16px); padding: var(--sw-s-1);
      background: var(--sw-menu-surface); color: var(--sw-text); border: 1px solid var(--sw-menu-border); border-radius: var(--sw-r-md); box-shadow: var(--sw-shadow-3);
      display: grid; gap: 2px;
    }
    .menu button {
      display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-touch-desktop); padding: 0 var(--sw-s-3);
      background: transparent; border: 0; border-radius: var(--sw-r-sm); color: inherit; font: inherit; font-size: var(--sw-fs-md); cursor: pointer; text-align: start;
    }
    .menu button:hover, .menu button:focus-visible { background: var(--sw-accent-soft); color: var(--sw-accent-text); outline: none; }
    .menu button:focus-visible { box-shadow: 0 0 0 2px var(--sw-focus); }
    /* CR-038 D17: the ticket items under a divider, the device's open count at the end of its row */
    .menu hr { border: 0; border-block-start: 1px solid var(--sw-menu-border); margin: var(--sw-s-1) var(--sw-s-2); }
    .menu .ml { flex: 1; }
    .menu .mc { min-inline-size: 20px; padding-inline: 6px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); font-size: var(--sw-fs-xs); text-align: center; font-variant-numeric: tabular-nums; }

    .ph { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; flex: 1; }
    .ic { display: grid; place-items: center; inline-size: 36px; block-size: 36px; border-radius: var(--sw-r-md); background: var(--sw-accent-soft); color: var(--sw-accent-text); flex: none; }
    .ph.off .ic { background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tt { min-inline-size: 0; }
    .tt h3 { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sub { color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .segt { display: flex; gap: 2px; padding: 3px; margin-block-end: var(--sw-s-2); background: var(--sw-surface-3); border-radius: var(--sw-r-pill); }
    .segt button {
      flex: 1; min-block-size: 36px; border: 0; border-radius: var(--sw-r-pill); background: transparent; color: var(--sw-text-2); font: inherit; font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: var(--sw-s-1h);
    }
    .segt button.on { background: var(--sw-seg-key, var(--sw-surface-solid)); color: var(--sw-seg-key-ink, var(--sw-accent-text)); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
    .segt button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    .cnt { font-size: var(--sw-fs-xs); background: var(--sw-accent-soft); color: var(--sw-accent-text); border-radius: var(--sw-r-pill); padding: 0 6px; }

    .pbody { min-block-size: 120px; max-block-size: min(60vh, 520px); overflow: auto; margin-inline: calc(var(--sw-s-1) * -1); padding-inline: var(--sw-s-1); scrollbar-width: thin; }
    /* a phone: the sheet itself scrolls, one scroller only (no list inside a list) */
    @media (max-width: 767px) { .pbody { max-block-size: none; overflow: visible; } }

    /* ---- the toolbar: filters at the start, the view toggle and refresh at the end; on a phone the chips scroll sideways in one row ---- */
    .fl { display: flex; align-items: center; gap: var(--sw-s-2); padding-block: var(--sw-s-1h) var(--sw-s-2); }
    .fchips { flex: 1 1 auto; min-inline-size: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .ftools { flex: none; display: inline-flex; align-items: center; gap: 2px; }
    @media (max-width: 767px) {
      .fl { align-items: flex-start; }
      .fchips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding-block: 2px; margin-inline: calc(var(--sw-s-1) * -1); padding-inline: var(--sw-s-1); }
      .fchips::-webkit-scrollbar { display: none; }
      .fchips > * { flex: none; }
    }
    .clr {
      display: inline-flex; align-items: center; gap: 4px; min-block-size: 32px; padding-inline: 10px; border-radius: var(--sw-r-pill); border: 1px dashed var(--sw-border-strong);
      background: transparent; color: var(--sw-text-2); font: inherit; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-medium); cursor: pointer; white-space: nowrap;
    }
    .clr:hover { background: var(--sw-surface-3); color: var(--sw-text); }
    .clr:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    .clr .n { min-inline-size: 16px; block-size: 16px; display: inline-grid; place-items: center; border-radius: var(--sw-r-pill); background: var(--sw-accent-soft); color: var(--sw-accent-text); font-size: 10px; font-variant-numeric: tabular-nums; }
    .vw { display: inline-flex; padding: 2px; gap: 2px; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); }
    .vw button { display: inline-grid; place-items: center; inline-size: 28px; block-size: 28px; border: 0; border-radius: calc(var(--sw-r-sm) - 2px); background: transparent; color: var(--sw-text-2); cursor: pointer; padding: 0; }
    .vw button.on { background: var(--sw-seg-key, var(--sw-surface-solid)); color: var(--sw-seg-key-ink, var(--sw-accent-text)); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
    .vw button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }

    /* ---- the day groups: a sticky day line (translucent, so the sheet's glass stays) with the count at its end ---- */
    .feed { display: grid; gap: var(--sw-s-2); }
    .dg { min-inline-size: 0; }
    .day {
      position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2);
      padding: var(--sw-s-2) 2px var(--sw-s-1); color: var(--sw-text-3); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold);
      /* the sheet's own colour, nearly opaque: no second backdrop blur inside the blurred sheet (a phone pays for nested blurs) */
      background: rgba(var(--sw-sheet-rgb), max(var(--sw-sheet-alpha, 1), 0.92));
    }
    .dn { min-inline-size: 18px; padding-inline: 5px; block-size: 18px; display: inline-grid; place-items: center; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); font-variant-numeric: tabular-nums; font-weight: var(--sw-fw-medium); }
    /* cards: the day's events sit in one soft card */
    .feed.cards .dgb { border: 1px solid var(--sw-border); border-radius: var(--sw-r-lg); background: var(--sw-surface-2); padding-inline: var(--sw-s-3); }
    .ev { display: grid; grid-template-columns: 28px 1fr auto; gap: var(--sw-s-3); align-items: center; min-block-size: 52px; border-block-end: 1px solid var(--sw-border); padding-block: var(--sw-s-1h); }
    .feed.cards .ev:last-child { border-block-end: 0; }
    .av { position: relative; display: grid; place-items: center; inline-size: 28px; block-size: 28px; border-radius: 50%; background: var(--sw-accent-soft); color: var(--sw-accent-text); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); }
    .av.unknown { background: transparent; border: 1px dashed var(--sw-border-strong); color: var(--sw-text-3); }
    .av.automation, .av.schedule, .av.scene, .av.device, .av.system { background: var(--sw-surface-3); color: var(--sw-text-2); }
    /* the tone marker: a small dot - on (success), off (muted), a value change (accent), availability lost (stale) / back (success ring) */
    .tn { display: block; inline-size: 8px; block-size: 8px; border-radius: 50%; background: var(--sw-text-3); box-sizing: border-box; }
    .av .tn { position: absolute; inset-inline-end: -2px; inset-block-end: -1px; inline-size: 10px; block-size: 10px; border: 2px solid var(--sw-surface-2); }
    [data-tone='on'] .tn { background: var(--sw-success); }
    [data-tone='off'] .tn { background: var(--sw-text-3); }
    [data-tone='value'] .tn { background: var(--sw-accent); }
    [data-tone='lost'] .tn { background: var(--sw-stale); }
    [data-tone='back'] .tn { background: var(--sw-success-soft); border-color: var(--sw-success); }
    .rw[data-tone='back'] .tn { border: 2px solid var(--sw-success); }
    .c { min-inline-size: 0; }
    .l1 { font-size: var(--sw-fs-md); display: flex; flex-wrap: wrap; gap: 0 var(--sw-s-1h); align-items: baseline; }
    .l1 .kd, .vb { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .l2 { display: flex; flex-wrap: wrap; gap: 0 var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); align-items: baseline; }
    .ba i { font-style: normal; } .ba b { color: var(--sw-text); font-weight: var(--sw-fw-medium); } .arr { margin-inline: var(--sw-s-1); }
    [data-tone='on'] .ba b { color: var(--sw-success); }
    [data-tone='lost'] .ba b { color: var(--sw-stale); }
    .mt { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .t { color: var(--sw-text-3); font-size: var(--sw-fs-sm); direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    /* list: one dense line per event - clock | dot | who | what */
    .rw { display: grid; grid-template-columns: auto 8px fit-content(42%) minmax(0, 1fr); gap: var(--sw-s-2); align-items: center; min-block-size: 36px; border-block-end: 1px solid var(--sw-border); padding-block: var(--sw-s-1); font-size: var(--sw-fs-sm); }
    .rw .t { min-inline-size: 38px; }
    .rw .tn { inline-size: 8px; block-size: 8px; }
    .rw .who, .rw .what { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rw .who b { font-weight: var(--sw-fw-medium); color: var(--sw-text); }
    .rw .what .vb { margin-inline-end: var(--sw-s-1h); }
    @media (max-width: 480px) {
      .rw { grid-template-columns: auto 8px minmax(0, 1fr); }
      .rw .what { grid-column: 3; }
    }
    .more { display: flex; justify-content: center; padding: var(--sw-s-3); }
    .pf { padding-block: var(--sw-s-2) 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .gap { display: flex; gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-2) var(--sw-s-3); margin-block: var(--sw-s-1h); border-radius: var(--sw-r-sm); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }

    .skels { display: grid; gap: var(--sw-s-3); padding: var(--sw-s-2) 0; }
    .sk { display: grid; grid-template-columns: auto 1fr 30px; gap: var(--sw-s-3); align-items: center; }
    .sk > span { display: grid; gap: 6px; }
    .sk.l { grid-template-columns: 38px 8px 1fr 1.2fr; gap: var(--sw-s-2); min-block-size: 28px; }
    .skel { display: block; block-size: 12px; border-radius: var(--sw-r-xs); background: var(--sw-surface-3); animation: pulse 1.2s ease-in-out infinite; }
    .skel.c { inline-size: 28px; block-size: 28px; border-radius: 50%; } .skel.a { inline-size: 60%; } .skel.b { inline-size: 35%; block-size: 10px; } .skel.d { block-size: 10px; }
    .skel.dot { inline-size: 8px; block-size: 8px; border-radius: 50%; }
    @keyframes pulse { 50% { opacity: .5; } }
    @media (prefers-reduced-motion: reduce) { .skel, .cdot.moving { animation: none; } }

    .sr { display: grid; grid-template-columns: 1fr auto auto; gap: var(--sw-s-3); align-items: center; min-block-size: 56px; border-block-end: 1px solid var(--sw-border); padding-block: var(--sw-s-1h); }
    .nm { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); } .nx { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .tag { display: inline-flex; align-items: center; gap: 3px; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-regular); color: var(--sw-text-2); background: var(--sw-surface-3); border-radius: var(--sw-r-pill); padding: 1px 7px; }
    .addrow { display: flex; padding-block: var(--sw-s-3) var(--sw-s-1); }
  `];
}

declare global {
  interface HTMLElementTagNameMap {
    'device-activity': DeviceActivity;
  }
}
