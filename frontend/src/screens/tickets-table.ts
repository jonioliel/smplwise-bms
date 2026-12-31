import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { LiveRefresh } from '../tickets/live-refresh';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-dialog';
import '../tickets/table-toolbar';
import '../tickets/table-bulk';
import '../components/sw-pager';
import { PageFit } from '../components/page-fit';
import { automationsStyles } from '../styles/automations-glass';
import { applyAutomationsGlass } from '../styles/glass';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { bidi } from '../i18n/bidi';
import { ApiError, describeError } from '../api/client';
import { ticketsApi, type Handler, type Meta, type TicketDetail, type TicketStatus } from '../api/tickets';
import { assigneeRef, handlersOf, holdersOf, holds } from '../tickets/assignee-model';
import { boardPrefs, saveBoardPrefs, tableApi, type BulkAnswer, type ColumnKey, type SavedView, type TableRow } from '../api/tickets-table';
import { chipLabel, menuMoves, priorityTone, relTime, statusLabel } from '../tickets/model';
import { roleFor, rowSentence } from '../tickets/list-card-model';
import { statusChip as chipOf } from '../tickets/status-sentence';
import { lt } from '../tickets/list-text';
import '../tickets/elapsed-clock';
import { readSentenceChoice, writeSentenceOn } from '../tickets/list-prefs';
import {
  activeExtraCount, ageText, applyView, ariaSort, bulkSummary, columnLabel, keepAfterBulk, keepNewerRows, layoutFromPrefs, nextIndex, NO_TABLE_FILTERS, pageState, queryParams,
  rangeSelect, slaText, sortMark, sortText, stuckText, tableFilters, toggleOne, togglePage, toggleSort, viewDoc, type BaseFilters, type ExtraFilters, type TableLayout,
} from '../tickets/table-model';
import { tbt } from '../tickets/table-text';
import { tbIcon } from '../tickets/table-icons';
import { tIcon } from '../tickets/icons';
import { onTicketNames } from '../tickets/naming';
import { ticketTableStyles } from '../tickets/table-styles';
import { ticketDetailStyles, ticketFormStyles } from '../tickets/styles';
import { ticketsLang } from '../tickets/text';
import { dlt } from '../tickets/delete-text';
import { openOverlay, menuKey } from '../tickets/overlay-menu';
import { can, isApi } from '../api/session';
import { setCostColumns, monthlyParams, type MonthlyGroup, fitTable, parseTableMid, tableMinWidth, COLUMN_WIDTH_PX, SELECT_COL_PX, fillHeight } from '../tickets/table-model';
import { costCell, costStatusTone } from '../tickets/cost-model';
import { ct, type CostTextKey } from '../tickets/cost-text';

type Screen = 'loading' | 'ready' | 'error';
type CellMenu = { id: string; kind: 'status' | 'assignee' } | null;

/**
 * CR-038 slice 6b (D24, section 13.6) `<tickets-table>`: the board's first-class TABLE view, hosted by the tickets area
 * (screens/tickets-list.ts renders it instead of the cards when the user's `tickets.board.view` is `table`).
 *
 * The rows are the server's (GET tickets/table: its sort, its filters, its keyset pages - every row passed the single visible()
 * rule); this element never filters for security. It adds: sortable headers (click; Shift+click adds a second key; aria-sort), a
 * sticky header, the column chooser, saved filters, the table's own filters, the density toggle and the CSV export (the toolbar),
 * multi-select with the bulk bar (Shift ranges, the page), inline status (the moves this caller may make) and handler changes
 * (slice 1's single-ticket routes, with the revision the row showed), the keyboard (↑ ↓ Home End move the row focus, Enter opens,
 * Space selects, Ctrl/Cmd+A selects the page, Esc clears, `/` goes to the search box), polling every 30 s while visible (selection
 * and scroll kept), and below 768 px a compact list (number, title, state, age; no selection). The columns, their order, the sort,
 * the density and the page size are the user's `tickets.board` preference; the default saved view is applied when the table opens.
 *
 * Properties: `scope`, `base` (state / department / text from the area's address), `meta`, `hrefOf` (the address that opens a ticket
 * per D18 - the host's), `picked` (the ticket open in the drawer). Events (bubble, composed): `table-filters` {status, department, q}
 * when a saved view changes the address filters.
 */
@customElement('tickets-table')
export class TicketsTable extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property() scope: BaseFilters['scope'] = 'mine';
  @property({ attribute: false }) base: Omit<BaseFilters, 'scope'> = { status: 'open', department: '', q: '' };
  @property({ attribute: false }) meta: Meta | null = null;
  @property({ attribute: false }) hrefOf: (id: string) => string = (id) => `#/tickets/${id}`;
  @property() picked = '';
  @property({ reflect: true, attribute: 'data-density' }) density: 'comfortable' | 'compact' = 'comfortable';
  /** TICKETS-POLISH-2331: the host gives the table a fixed region (tablet / desktop): the card fills it and its rows scroll under the sticky head */
  @property({ type: Boolean, reflect: true }) fill = false;
  @state() private rows: TableRow[] | null = null;
  @state() private next: string | null = null;
  @state() private screen: Screen = 'loading';
  @state() private failed = '';
  @state() private loadingMore = false;
  @state() private layout: TableLayout = layoutFromPrefs(null);
  /** POLISH-LEFTOVERS-2341: the table's own filters, owned by the host when it sets `hostFilters` (its "סינון" panel edits them and
   * hands them back here); every change the table makes itself (a saved view, the empty state's clear) is told with `table-extra` */
  @property({ attribute: false }) extra: ExtraFilters = { ...NO_TABLE_FILTERS };
  @property({ type: Boolean }) hostFilters = false;
  @state() private selected: Set<string> = new Set();
  @state() private focusIdx = -1;
  @state() private menu: CellMenu = null;
  /** TKSTAFF2: the handler menu's list - account holders and staff contacts without an account (tickets/assignee-model.ts) */
  @state() private eligible: Handler[] | null = null;
  @state() private move: { id: string; to: TicketStatus } | null = null;
  @state() private moveNote = '';
  @state() private moveError = '';
  @state() private busy = false;
  @state() private toast: { head: string; rest?: string; tone: 'ok' | 'bad' } | null = null;
  @state() private phone = window.matchMedia('(max-width: 767px)').matches;
  @state() private now = new Date();
  @state() private exporting = false;
  @state() private defaultView = '';
  /** TKUI4: the "what is happening" column (the status sentence); a client-only choice, kept in this browser */
  @state() private sentenceChoice = readSentenceChoice();
  /** TICKETS-1440-COLUMN-SETTING-2360: the module setting `ui.table_mid_width` (the host passes it from GET tickets/module; '' = not known = sentence). */
  @property() midWidth = '';
  private anchor: string | null = null;
  private seq = 0;
  private pages = 0;
  private key = '';
  private booted = false;
  private phoneMq = window.matchMedia('(max-width: 767px)');
  private onPhone = () => {
    this.phone = this.phoneMq.matches;
    if (this.phone) this.menu = null; // the phone shows the compact list: no cell menus
  };
  /** SMALL-UI-BUGS-2343: the width the table has (px, the card's inside); the default columns fit it (tickets/table-model.ts fitColumns) */
  @state() private fitWidth = 0;
  private fitObs = new ResizeObserver(([e]) => {
    const w = Math.floor(e?.contentRect.width ?? 0) - 2; // the card's 1px border on both sides
    if (Math.abs(w - this.fitWidth) >= 1) this.fitWidth = w;
  });
  private live = new LiveRefresh(() => this.tick()); // 2.5.4: the one shared poller (20 s, visible, focus)
  /**
   * TICKETS-PAGING-2490 (owner rule 2026-10-24: a control screen never scrolls; owner decision Q20: the tickets table pages): while the
   * host gives the table a fixed region (`fill`: from a tablet up; a phone shows the compact list and its page scrolls, as before - at
   * 390x844 the screen's header leaves room for one compact row) the loaded rows are cut into pages that fit that region - measured
   * from the real rows (components/page-fit.ts: whole rows, the sticky head counted on every page), so a page fills the card and
   * nothing scrolls. The pager (and "load more" on the last page while the server has more)
   * sits at the end of the toolbar row. The installation's long-lists setting `scroll` keeps the old inner scroll. The operator's place
   * is kept (`keep`): a resize, the bulk bar, a poll, "load more" (its first new row) and a deleted row stay on the page that holds the
   * row first on screen; a new filter, sort, density or view starts at page 1.
   * Selection across pages (explicit): a row's box, Space and Shift ranges work in list order across pages; the header box and Ctrl+A
   * take the rows of THIS page only (the other pages keep their state); the bulk bar says how many selected rows are on other pages and
   * offers "select all N" = every LOADED row (the rows the server has not sent yet are never selected).
   */
  private fit = new PageFit(this, () => this.fitRegion(), () => this.fill && this.screen === 'ready' && !!this.rows?.length, 'all', { content: true });
  /** the shown columns the pages were measured with (other columns can change the rows' height: measure again) */
  private fitCols = '';
  /** the row height that filled the last full page (the last page's rows take it too, so every page's rows look alike) */
  private fillH = 0;
  private fillRaf = 0;
  private toastTimer = 0;
  private offNames: (() => void) | null = null;

  static styles = [bubbleChrome, ...automationsStyles, ticketDetailStyles, ticketFormStyles, ticketTableStyles, css`
    :host {
      display: block;
    }
    :host([fill]) {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }
    :host([fill]) > [data-screen] {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-block-size: 0;
    }
    :host([fill]) .tw {
      flex: 0 1 auto;
      min-block-size: 0;
      max-block-size: none;
    }
    sw-dialog {
      --sw-surface: var(--dv-surface-solid);
      --sw-glass-blur: none;
    }
    .statebox {
      padding-block: 40px;
    }
    /* TICKETS-PAGING-2490: the pages (the fit controller). While they are in force the region clips (it never scrolls); while there
       is more than one page it keeps the whole room (every page ends at the same edge; the measure saw the same height). A toast floats
       over the screen instead of pushing the rows down (a moving edge would re-cut the pages), above the bulk bar while it shows. */
    :host([data-pages-on]) .tw {
      overflow-y: hidden;
    }
    :host([data-pages-many]) .tw {
      flex: 1 1 0;
    }
    :host([data-pages-many]) tbody tr[data-fit-item] {
      block-size: var(--fit-row-h, auto);
    }
    .tpager {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex: none;
    }
    :host([data-pages-on]) .toast {
      position: fixed;
      inset-block-end: var(--toast-lift, var(--sw-s-6));
      inset-inline: 0;
      z-index: 40;
      inline-size: fit-content;
      max-inline-size: calc(100% - var(--sw-s-8));
      box-sizing: border-box;
      margin: 0 auto;
      box-shadow: var(--dv-shadow-2);
    }
    /* TKUI4: the bulk bar floats at the bottom of the screen over the rows (sticky: the selection is always one tap from its actions) */
    tickets-table-bulk {
      display: block;
      position: sticky;
      inset-block-end: 16px;
      z-index: 12;
      margin-block-start: 12px;
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    applyAutomationsGlass(this);
    this.phoneMq.addEventListener('change', this.onPhone);
    this.offNames = onTicketNames(() => this.requestUpdate());
    window.addEventListener('pointerdown', this.onOutside, true);
    window.addEventListener('resize', this.placeMenu);
    window.addEventListener('scroll', this.placeMenu, true);
    this.fitObs.observe(this);
    this.live.start();
    // CR-038 slice 9 (11A.9): the cost columns, sort and filter only for tickets.costs.view at the installation (the server's 403 rule)
    setCostColumns(!isApi() || can('tickets.costs.view'));
    void this.boot();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.phoneMq.removeEventListener('change', this.onPhone);
    this.offNames?.();
    window.removeEventListener('pointerdown', this.onOutside, true);
    window.removeEventListener('resize', this.placeMenu);
    window.removeEventListener('scroll', this.placeMenu, true);
    this.fitObs.disconnect();
    this.live.stop();
    window.clearTimeout(this.toastTimer);
    cancelAnimationFrame(this.fillRaf);
  }

  /** 2.5.5: the open cell menu lives in the top layer, outside the table's scroll box: put it next to its trigger after every render. */
  protected updated(changed: PropertyValues<this>): void {
    const cols = this.phone ? '' : this.shownColumns().join(',');
    if (cols !== this.fitCols) {
      this.fitCols = cols;
      this.fit.refit();
    }
    this.fillRows();
    // the floating toast clears the bulk bar (its actions stay reachable while the toast is up)
    const bulk = this.fit.on ? this.renderRoot.querySelector('tickets-table-bulk') : null;
    if (bulk) this.style.setProperty('--toast-lift', `${Math.ceil(window.innerHeight - bulk.getBoundingClientRect().top) + 8}px`);
    else this.style.removeProperty('--toast-lift');
    this.placeMenu();
    if ((changed as Map<PropertyKey, unknown>).has('rows')) this.tellHolders();
  }

  private placeMenu = (): void => {
    if (!this.menu) return;
    const pop = this.renderRoot.querySelector('.pop[data-overlay]') as HTMLElement | null;
    const btn = this.renderRoot.querySelector(`[data-menu-for="${this.menu.kind}:${this.menu.id}"]`) as HTMLElement | null;
    if (pop && btn) openOverlay(pop, btn);
  };

  private onMenuKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      const btn = this.menu ? (this.renderRoot.querySelector(`[data-menu-for="${this.menu.kind}:${this.menu.id}"]`) as HTMLElement | null) : null;
      this.menu = null;
      btn?.focus();
      return;
    }
    if (e.key === 'Tab') {
      this.menu = null;
      return;
    }
    menuKey(e, e.currentTarget as HTMLElement);
  };

  protected willUpdate(changed: PropertyValues<this>): void {
    if (this.booted && (changed.has('scope') || changed.has('base') || changed.has('extra'))) this.reloadIfNeeded();
    // PAGE-KEEPS-ROW-2880: the marked row is a ticket and not a place in the list: when a ticket came in above it, Enter and Space still act on the one that is marked
    const was = (changed as Map<string, TableRow[] | null | undefined>).get('rows')?.[this.focusIdx];
    const at = was ? (this.rows ?? []).findIndex((r) => r.id === was.id) : -1;
    if (at >= 0) this.focusIdx = at;
    // TICKETS-PAGING-2490: the set the pages are measured for (a new query, density or layout starts at page 1), then what the CSS reads
    this.fit.sync(this.rows?.length ?? 0, `${this.key}|${this.density}|${this.fill ? 1 : 0}`);
    this.toggleAttribute('data-pages-on', this.fit.on);
    this.toggleAttribute('data-pages-many', this.fit.on && this.fit.pages > 1);
  }

  /** TICKETS-PAGING-2490: the region the pages fit - the table card. */
  private fitRegion(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('[data-table-wrap]');
  }

  /**
   * TICKETS-PAGING-2490: a page's rows reach the card's bottom edge (owner, the alarm comparison 2026-11-22: a page that stops a row
   * short looks unfinished). The pages are cut on the rows' own heights; after each draw the rows go back to them and, before the
   * frame is painted, the rows of a page that is not the last are stretched over the room left (`--fit-row-h`: a row's minimum
   * height); the last page takes the same height when it has the room. One page: the card follows its rows, as before.
   */
  private fillRows(): void {
    this.style.removeProperty('--fit-row-h');
    cancelAnimationFrame(this.fillRaf);
    if (!this.fit.on || this.fit.pages <= 1) return;
    this.fillRaf = requestAnimationFrame(() => {
      const r = this.fitRegion();
      const rows = r ? [...r.querySelectorAll<HTMLElement>('tbody tr[data-fit-item]')] : [];
      if (!r || !rows.length || !this.fit.on || this.fit.pages <= 1) return;
      const room = r.getBoundingClientRect().top + r.clientTop + r.clientHeight - rows[rows.length - 1].getBoundingClientRect().bottom;
      const h = fillHeight(rows.map((x) => x.getBoundingClientRect().height), room - 1); // a pixel spare: rounding never overflows
      const last = this.fit.page === this.fit.pages;
      if (!last) this.fillH = h;
      const use = last ? Math.min(this.fillH, h) : h;
      if (use > 0) this.style.setProperty('--fit-row-h', `${use}px`);
    });
  }

  /** The rows drawn now with their index in the loaded list (every row while the pages are not in force). */
  private drawn(rows: readonly TableRow[]): [TableRow, number][] {
    const out: [TableRow, number][] = [];
    rows.forEach((r, i) => {
      if (this.fit.shows(i)) out.push([r, i]);
    });
    return out;
  }

  /** The ids of the rows on this page (the header box and Ctrl+A act on them). */
  private pageIds(): string[] {
    return this.drawn(this.rows ?? []).map(([r]) => r.id);
  }

  /** POLISH-LEFTOVERS-2341: the handler filter's people (whoever holds a loaded row) for the host's panel, when they change */
  private holdersKey = '';
  private tellHolders(): void {
    const holders = holdersOf(this.rows ?? []);
    const key = holders.map((h) => `${h.key}=${h.name}`).join('|');
    if (key === this.holdersKey) return;
    this.holdersKey = key;
    this.dispatchEvent(new CustomEvent('table-holders', { detail: { holders }, bubbles: true, composed: true }));
  }

  private tellExtra(): void {
    this.dispatchEvent(new CustomEvent('table-extra', { detail: { extra: this.extra }, bubbles: true, composed: true }));
  }

  // ---------------------------------------------------------------- data

  private async boot(): Promise<void> {
    const prefs = await boardPrefs();
    this.layout = layoutFromPrefs(prefs);
    this.density = this.layout.density;
    if (prefs.default_view) {
      this.defaultView = prefs.default_view;
      try {
        const v = (await tableApi().views()).items.find((x) => x.id === prefs.default_view);
        if (v) {
          this.booted = true;
          this.applySaved(v);
          return;
        }
      } catch {
        /* the table opens with the layout alone */
      }
    }
    this.booted = true;
    this.reloadIfNeeded(true);
  }

  private filters() {
    return tableFilters({ scope: this.scope, ...this.base }, this.extra);
  }

  private reloadIfNeeded(force = false): void {
    const k = JSON.stringify([this.filters(), sortText(this.layout.sort), this.layout.limit]);
    if (!force && k === this.key) return;
    this.key = k;
    void this.load(false);
  }

  /** `auto` (REVIEW-2490-FIXES-2500): the table's own follow-up load after a short page, not a pressed "load more" - it keeps the page
   * the operator is on instead of jumping to its first new row. */
  private async load(more: boolean, silent = false, auto = false): Promise<void> {
    const seq = ++this.seq;
    if (more) this.loadingMore = true;
    else if (!silent) {
      this.screen = 'loading';
      this.rows = null;
      this.focusIdx = -1;
    }
    try {
      const page = await tableApi().page(queryParams(this.filters(), this.layout.sort, { limit: this.layout.limit, cursor: more ? this.next : null }));
      if (seq !== this.seq) return;
      const prev = more ? this.rows ?? [] : [];
      const seen = new Set(prev.map((r) => r.id));
      // LOWS-FRONTEND-2550 (review SCR-56): a row changed on screen after this read began keeps its newer revision
      this.rows = keepNewerRows(this.rows, [...prev, ...page.items.filter((r) => !seen.has(r.id))]);
      // TICKETS-PAGING-2490: a pressed "load more" shows the page of its first new row (REVIEW-2490-FIXES-2500: the automatic follow-up
      // load does not - the table opened on page 1 stays on page 1)
      if (more && !auto) this.fit.reveal(prev.length);
      this.next = page.next_cursor;
      this.pages = more ? this.pages + 1 : 1;
      // the selection keeps what is still on the screen (a poll, a filter change)
      const ids = new Set(this.rows.map((r) => r.id));
      if ([...this.selected].some((id) => !ids.has(id))) this.selected = new Set([...this.selected].filter((id) => ids.has(id)));
      this.screen = 'ready';
      // a short page with a cursor (the server's scan budget under the visibility check): keep loading until the page is full
      if (page.next_cursor && page.items.length < Math.min(10, this.layout.limit) && !silent) void this.load(true, false, true);
    } catch (e) {
      if (seq !== this.seq) return;
      if (!more && !silent) {
        this.failed = describeError(e);
        this.screen = 'error';
      } else if (!silent) this.say(describeError(e), undefined, 'bad');
    } finally {
      if (seq === this.seq) this.loadingMore = false;
    }
  }

  /** 2.5.4: a quiet re-read after a change made elsewhere on the screen (the drawer). */
  refresh(): void {
    if (this.screen === 'ready' && this.pages <= 1) void this.load(false, true);
  }

  /** The 20 s refresh while the table is visible and nothing is open (one page loaded: it is re-read in place). */
  private tick(): void {
    this.now = new Date();
    if (document.visibilityState !== 'visible' || this.screen !== 'ready' || this.menu || this.move || this.pages > 1 || this.busy) return;
    if (this.renderRoot.querySelector('tickets-table-bulk')?.shadowRoot?.querySelector('sw-dialog[open]')) return;
    void this.load(false, true);
  }

  private say(head: string, rest?: string, tone: 'ok' | 'bad' = 'ok'): void {
    this.toast = { head, rest, tone };
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), tone === 'bad' ? 8000 : 4000);
  }

  /** A ticket changed elsewhere (the drawer): its row follows (the host calls this). */
  /** Owner 14.10: a ticket was deleted from its drawer - its row leaves at once and the page reloads quietly. */
  dropTicket(id: string): void {
    if (this.rows) this.rows = this.rows.filter((r) => r.id !== id);
    const sel = new Set(this.selected);
    if (sel.delete(id)) this.selected = sel;
    void this.load(false, true);
  }

  patchTicket(d: TicketDetail): void {
    if (!this.rows) return;
    this.rows = this.rows.map((r) => (r.id === d.id ? this.merged(r, d) : r));
  }

  private merged(r: TableRow, d: TicketDetail): TableRow {
    return {
      ...r, status: d.status, revision: d.revision, assignee: d.assignee, last_assignee_name: d.last_assignee_name, last_activity_at: d.last_activity_at,
      waiting_on: d.waiting_on, waiting_reason: d.waiting_reason, priority: d.priority, department: d.department, title: d.title, eta_at: d.eta_at, closed_at: d.closed_at,
      transitions: d.transitions, can: { ...r.can, manage: d.can.manage, assign: d.can.assign },
    };
  }

  // ---------------------------------------------------------------- layout, views, export

  private setLayout(layout: TableLayout, persist = true): void {
    const was = this.layout;
    const sortChanged = sortText(layout.sort) !== sortText(was.sort) || layout.limit !== was.limit;
    this.layout = layout;
    this.density = layout.density;
    // LOAD-FAILED-2820: only what this person changed - after a preferences read that failed the rest of the layout is the defaults, not theirs
    if (persist) {
      void saveBoardPrefs({
        ...(layout.columns.join() !== was.columns.join() ? { columns: layout.columns } : {}), ...(sortText(layout.sort) !== sortText(was.sort) ? { sort: sortText(layout.sort) } : {}),
        ...(layout.density !== was.density ? { density: layout.density } : {}), ...(layout.limit !== was.limit ? { limit: layout.limit } : {}),
      });
    }
    if (sortChanged) this.reloadIfNeeded();
  }

  private setExtra(extra: ExtraFilters): void {
    this.extra = extra;
    this.tellExtra();
    this.reloadIfNeeded();
  }

  private applySaved(v: SavedView): void {
    const next = applyView(v.view, this.layout);
    this.extra = next.extra;
    this.tellExtra();
    this.setLayout(next.layout);
    this.dispatchEvent(new CustomEvent('table-filters', { detail: next.base, bubbles: true, composed: true }));
    this.reloadIfNeeded(true);
  }

  private download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  private async monthlyReport(d: { from: string; to: string; group: MonthlyGroup }): Promise<void> {
    this.exporting = true;
    try {
      const res = await tableApi().monthlyReport(monthlyParams(d.from, d.to, d.group, ticketsLang()));
      this.download(res.blob, res.filename);
      this.say(tbt('monthlyDone', { n: res.rows ?? 0 }));
    } catch (e) {
      const code = e instanceof ApiError ? e.body.code : '';
      this.say(code === 'export_too_large' ? tbt('exportTooLarge') : code === 'export_rate' ? tbt('exportRate') : describeError(e), undefined, 'bad');
    } finally {
      this.exporting = false;
    }
  }

  private async exportCsv(): Promise<void> {
    this.exporting = true;
    try {
      const res = await tableApi().exportCsv(queryParams(this.filters(), this.layout.sort, { columns: this.layout.columns, lang: ticketsLang() }));
      this.download(res.blob, res.filename);
      this.say(tbt('exported', { n: res.rows ?? 0 }));
    } catch (e) {
      const code = e instanceof ApiError ? e.body.code : '';
      this.say(code === 'export_too_large' ? tbt('exportTooLarge') : code === 'export_rate' ? tbt('exportRate') : describeError(e), undefined, 'bad');
    } finally {
      this.exporting = false;
    }
  }

  // ---------------------------------------------------------------- selection, keyboard, opening

  private ids(): string[] {
    return (this.rows ?? []).map((r) => r.id);
  }

  private canSelect(): boolean {
    return !this.phone && !!this.meta?.can.manage;
  }

  private open(id: string): void {
    window.location.hash = this.hrefOf(id);
  }

  private onRowClick(e: MouseEvent, r: TableRow): void {
    const path = e.composedPath();
    if (path.some((n) => n instanceof HTMLElement && (n.matches('button, input, label, a, .pop') || n.classList.contains('ckb')))) return;
    this.open(r.id);
  }

  private onCheck(e: Event, id: string): void {
    const shift = (e as MouseEvent).shiftKey;
    this.selected = shift ? rangeSelect(this.ids(), this.selected, this.anchor, id) : toggleOne(this.selected, id);
    this.anchor = id;
  }

  private focusRow(i: number): void {
    this.fit.reveal(i); // TICKETS-PAGING-2490: the arrows, Home and End cross the pages
    this.focusIdx = i;
    void this.updateComplete.then(() => (this.renderRoot.querySelector(`tbody tr[data-row-index="${i}"]`) as HTMLElement | null)?.focus());
  }

  private onKey = (e: KeyboardEvent) => {
    const rows = this.rows ?? [];
    const inField = e.composedPath().some((n) => n instanceof HTMLElement && n.matches('input, textarea, select, .pop'));
    if (e.key === '/' && !inField) {
      const search = (this.getRootNode() as ShadowRoot | Document).querySelector?.('input[data-search]') as HTMLInputElement | null;
      if (search) {
        e.preventDefault();
        search.focus();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (this.menu) {
        this.menu = null;
        e.stopPropagation();
      } else if (this.selected.size) {
        this.selected = new Set();
        e.stopPropagation();
      }
      return;
    }
    if (inField) return;
    if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey) && this.canSelect()) {
      e.preventDefault();
      this.selected = new Set([...this.selected, ...this.pageIds()]); // TICKETS-PAGING-2490: the page; other pages keep their state
      return;
    }
    const rowEl = e.composedPath().find((n) => n instanceof HTMLElement && n.matches('tbody tr')) as HTMLElement | undefined;
    const onRow = !!rowEl && e.target === rowEl;
    const n = nextIndex(this.focusIdx, e.key, rows.length);
    if (n !== null && (onRow || e.composedPath().some((x) => x instanceof HTMLElement && x.matches('table')))) {
      e.preventDefault();
      this.focusRow(n);
      return;
    }
    if (!onRow || this.focusIdx < 0 || !rows[this.focusIdx]) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.open(rows[this.focusIdx].id);
    } else if (e.key === ' ' && this.canSelect()) {
      e.preventDefault();
      const id = rows[this.focusIdx].id;
      this.selected = e.shiftKey ? rangeSelect(this.ids(), this.selected, this.anchor, id) : toggleOne(this.selected, id);
      this.anchor = id;
    }
  };

  private onOutside = (e: PointerEvent) => {
    if (!this.menu) return;
    const pop = this.renderRoot.querySelector('.pop[data-overlay]');
    const btn = this.renderRoot.querySelector(`[data-menu-for="${this.menu.kind}:${this.menu.id}"]`);
    const path = e.composedPath();
    if ((pop && path.includes(pop)) || (btn && path.includes(btn))) return;
    this.menu = null;
  };

  // ---------------------------------------------------------------- inline status and handler

  private async openMenu(r: TableRow, kind: 'status' | 'assignee'): Promise<void> {
    if (this.menu?.id === r.id && this.menu.kind === kind) {
      this.menu = null;
      return;
    }
    this.menu = { id: r.id, kind };
    void this.updateComplete.then(() => (this.renderRoot.querySelector('.pop[data-overlay] button') as HTMLElement | null)?.focus());
    if (kind === 'assignee') {
      this.eligible = null;
      try {
        this.eligible = r.department ? handlersOf(await ticketsApi().assignees(r.department.id, r.id)) : [];
      } catch (e) {
        this.eligible = [];
        this.say(describeError(e), undefined, 'bad');
      }
    }
  }

  private async act(r: TableRow, fn: () => Promise<TicketDetail>): Promise<void> {
    this.busy = true;
    try {
      const d = await fn();
      this.patchTicket(d);
      this.say(tbt('changed'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.body.code === 'ticket_stale') {
        try {
          this.patchTicket(await ticketsApi().get(r.id));
        } catch {
          /* the next poll reads it */
        }
        this.say(tbt('staleReloaded'), undefined, 'bad');
      } else this.say(describeError(e), undefined, 'bad');
    } finally {
      this.busy = false;
    }
  }

  private pickMove(r: TableRow, to: TicketStatus, noteRequired: boolean): void {
    this.menu = null;
    if (noteRequired) {
      this.move = { id: r.id, to };
      this.moveNote = '';
      this.moveError = '';
      return;
    }
    void this.act(r, () => ticketsApi().status(r.id, { to, revision: r.revision }));
  }

  private async submitMove(): Promise<void> {
    const m = this.move;
    const r = this.rows?.find((x) => x.id === m?.id);
    if (!m || !r) return;
    if (!this.moveNote.trim()) {
      this.moveError = tbt('required');
      return;
    }
    this.move = null;
    await this.act(r, () => ticketsApi().status(r.id, { to: m.to, note: this.moveNote.trim(), revision: r.revision }));
  }

  private pickAssignee(r: TableRow, h: Handler): void {
    this.menu = null;
    if (holds(r.assignee, h)) return;
    void this.act(r, () => ticketsApi().assign(r.id, { assignee: assigneeRef(h), revision: r.revision }));
  }

  /** 2.5.5: one selected row deleted through the bulk bar ends as `ticket-deleted`, not `bulk-done`: its row leaves at once as well. */
  private onOneDeleted = (e: CustomEvent<{ id: string }>) => {
    this.say(dlt('deletedOne'));
    this.dropTicket(e.detail?.id ?? '');
  };

  private onBulkDone = (e: CustomEvent<{ answer: BulkAnswer }>) => {
    const a = e.detail.answer;
    const s = bulkSummary(a);
    this.say(s.head, s.rest || undefined, s.tone);
    if (a.action === 'delete' && this.rows) {
      const gone = new Set(a.results.filter((r) => r.result === 'ok' || r.result === 'not_found').map((r) => r.id)); // the deleted rows (and the ones already gone) leave at once
      this.rows = this.rows.filter((r) => !gone.has(r.id));
    }
    this.selected = keepAfterBulk(a, this.ids());
    void this.load(false, true);
  };

  // ---------------------------------------------------------------- render: cells

  private statusChip(s: TicketStatus): TemplateResult {
    const c = chipOf({ status: s });
    return html`<span class=${`chip ${c.tone}`} aria-label=${c.text} title=${c.text}><i class=${`dot ${c.tone === 'ok' ? 'ok' : c.tone === 'info' ? 'run' : ''}`}></i>${c.label}${c.sub ? html`<span class="subst"> · ${c.sub}</span>` : nothing}</span>`;
  }

  /** TKUI4: the sentence cell - the drawer's own words for this row, resolved for the reader (the role of the row's department). */
  private sentenceOf(r: TableRow): string {
    return rowSentence(r, roleFor(r, this.meta), this.now, !isApi() || can('tickets.costs'));
  }

  /** The shown columns: the sentence follows the title when it is on (a client-only column - the server knows nothing about it). */
  private shownColumns(): (ColumnKey | 'sentence')[] {
    const fitted = this.fittedColumns();
    if (!this.fittedTable().sentence || this.phone) return fitted;
    const i = fitted.indexOf('title');
    const cols: (ColumnKey | 'sentence')[] = [...fitted];
    cols.splice(i < 0 ? 0 : i + 1, 0, 'sentence');
    return cols;
  }

  /** SMALL-UI-BUGS-2343: the user's columns, less the low-priority default ones that do not fit the table's width (only while the user
   * keeps the default set; the chooser shows these, so a column added there always shows and the table scrolls sideways instead). */
  private fittedColumns(): ColumnKey[] {
    if (this.phone) return this.layout.columns;
    return this.fittedTable().columns;
  }

  /** TICKETS-1440-COLUMN-SETTING-2360: columns and sentence together (tickets/table-model.ts fitTable, with `ui.table_mid_width` of the module settings). */
  private fittedTable() {
    return fitTable(this.layout.columns, this.phone ? 0 : this.fitWidth, this.canSelect(), this.sentenceChoice, parseTableMid(this.midWidth));
  }

  /** The fixed widths of the shown columns (table-layout: fixed): the title takes the rest. */
  private colgroup(cols: readonly (ColumnKey | 'sentence')[], select: boolean): TemplateResult {
    return html`<colgroup>${select ? html`<col style=${`width:${SELECT_COL_PX}px`} />` : nothing}${cols.map((c) => (c === 'title' ? html`<col data-colw="title" />` : html`<col data-colw=${c} style=${`width:${COLUMN_WIDTH_PX[c]}px`} />`))}</colgroup>`;
  }

  private onSentenceToggle = (e: CustomEvent<{ on: boolean }>) => {
    this.sentenceChoice = e.detail.on ? 'on' : 'off';
    writeSentenceOn(e.detail.on);
  };

  private cell(r: TableRow, c: ColumnKey): TemplateResult {
    switch (c) {
      case 'number':
        return html`<td class="c-number">#${r.number}</td>`;
      case 'title':
        return html`<td class="c-title"><span class="cv" title=${r.title}>${r.title}</span>${r.category ? html`<span class="sub" title=${r.category.name}>${bidi(r.category.name)}</span>` : nothing}</td>`;
      case 'department':
        return html`<td><span class="cv" title=${r.department?.name || nothing}>${r.department ? bidi(r.department.name) : ''}</span></td>`;
      case 'priority': {
        const tone = priorityTone(r.priority);
        return html`<td>${r.priority ? html`<span class=${`chip ${tone}`} title=${r.priority.name}><i class=${`dot ${tone === 'bad' ? 'bad' : tone === 'info' ? 'run' : ''}`}></i>${r.priority.name}</span>` : nothing}</td>`;
      }
      case 'status': {
        const open = this.menu?.id === r.id && this.menu.kind === 'status';
        if (!r.transitions.length) return html`<td>${this.statusChip(r.status)}</td>`;
        return html`<td class="cellmenu"><button type="button" class="cbtn" aria-haspopup="menu" aria-expanded=${String(open)} data-menu-for=${`status:${r.id}`}
            aria-label=${tbt('statusMenu', { status: chipLabel(r.status) })} ?disabled=${this.busy} @click=${() => void this.openMenu(r, 'status')}>${this.statusChip(r.status)}${tbIcon('chevron', 'chev')}</button>
          </td>`;
      }
      case 'assignee': {
        const name = r.assignee?.name || '';
        const who = html`<span class=${`who${name ? '' : ' none'}`} title=${name || nothing}>${name ? bidi(name) : tbt('unassigned')}</span>`;
        if (!r.can.assign) return html`<td>${who}</td>`;
        const open = this.menu?.id === r.id && this.menu.kind === 'assignee';
        return html`<td class="cellmenu"><button type="button" class="cbtn" aria-haspopup="menu" aria-expanded=${String(open)} data-menu-for=${`assignee:${r.id}`}
            aria-label=${tbt('assigneeMenu', { name: name || tbt('unassigned') })} ?disabled=${this.busy} @click=${() => void this.openMenu(r, 'assignee')}>${who}${tbIcon('chevron', 'chev')}</button>
          </td>`;
      }
      case 'place':
        return html`<td><span class="cv" title=${r.place_text || nothing}>${r.place_text ? bidi(r.place_text) : ''}</span></td>`;
      case 'device':
        return html`<td><span class="cv" title=${r.device_name || nothing}>${r.device_name ? bidi(r.device_name) : ''}</span></td>`;
      case 'created':
        return html`<td class="c-created"><ticket-elapsed .item=${r} data-row-elapsed></ticket-elapsed></td>`;
      case 'activity':
        return html`<td class="c-activity">${relTime(r.last_activity_at, this.now)}</td>`;
      case 'stuck': {
        const t = stuckText(r.stuck, this.now);
        return html`<td><span class=${`cv${r.stuck ? ' warn' : ''}`} title=${t || nothing}>${t}</span></td>`;
      }
      case 'sla': {
        const s = slaText(r.sla, this.now);
        return html`<td class="c-sla"><span class=${s.tone}>${s.text}</span></td>`;
      }
      case 'cost': {
        const k = costCell(r.cost, ticketsLang());
        return html`<td class="c-cost" data-cost=${r.cost ? (r.cost.approved ? 'approved' : 'submitted') : ''}><span class=${k.muted ? 'muted' : ''}>${k.text}</span></td>`;
      }
      case 'cost_status':
        return html`<td>${r.cost_status && r.cost_status !== 'not_required' ? html`<span class=${`chip ${costStatusTone(r.cost_status)}`} data-cost-status=${r.cost_status}>${ct(`cs_${r.cost_status}` as CostTextKey)}</span>` : nothing}</td>`;
    }
  }

  private header(): TemplateResult {
    const sort = this.layout.sort;
    const ids = this.pageIds(); // TICKETS-PAGING-2490: the rows of this page
    const ps = pageState(ids, this.selected);
    return html`<thead><tr>
      ${this.canSelect() ? html`<th class="ck" scope="col"><label class="ckb"><span class="vh">${tbt('selectPage')}</span><input type="checkbox" data-select-page .checked=${ps === 'all'} .indeterminate=${ps === 'some'}
        @change=${() => { this.selected = togglePage(ids, this.selected); }} /></label></th>` : nothing}
      ${this.shownColumns().map((c) => {
        if (c === 'sentence') return html`<th scope="col" class="c-sentence" data-col="sentence">${lt('ltSentence')}</th>`;
        const mark = sortMark(sort, c);
        return html`<th scope="col" aria-sort=${ariaSort(sort, c)} data-col=${c}>
          <button type="button" class=${`sh${mark && mark.order > 1 ? ' second' : ''}`} data-sort=${c} aria-label=${tbt('sortBy', { col: columnLabel(c) })}
            @click=${(e: MouseEvent) => this.setLayout({ ...this.layout, sort: toggleSort(sort, c, e.shiftKey) })}>${columnLabel(c)}${mark ? html`${tbIcon(mark.dir === 'asc' ? 'arrowUp' : 'arrowDown')}${sort.length > 1 ? html`<small>${mark.order}</small>` : nothing}` : nothing}</button>
        </th>`;
      })}
    </tr></thead>`;
  }

  /** 2.5.5: the open status / handler menu - a sibling of the scroll box, in the top layer, so the box can never clip it. */
  private cellMenu(): TemplateResult | typeof nothing {
    const m = this.menu;
    const r = m ? this.rows?.find((x) => x.id === m.id) : undefined;
    if (!m || !r) return nothing;
    if (m.kind === 'status') {
      return html`<div class="pop ov" popover="manual" role="menu" data-overlay="status" aria-label=${tbt('statusMenu', { status: chipLabel(r.status) })} @keydown=${this.onMenuKey}>
        ${menuMoves(r.status, r.transitions).map(({ move: t, label }) => html`<button type="button" role="menuitem" data-move-to=${t.to} @click=${() => this.pickMove(r, t.to, t.note_required)}>${label}</button>`)}
      </div>`;
    }
    const name = r.assignee?.name || '';
    return html`<div class="pop ov" popover="manual" role="menu" data-overlay="assignee" aria-label=${tbt('assigneeMenu', { name: name || tbt('unassigned') })} @keydown=${this.onMenuKey}>
      ${this.eligible === null ? html`<span class="skl" style="block-size:44px"></span>` : this.eligible.length
        ? this.eligible.map((h) => html`<button type="button" role="menuitemradio" aria-checked=${String(holds(r.assignee, h))} data-assign-to=${h.id} data-handler=${h.key} @click=${() => this.pickAssignee(r, h)}>${tIcon('user')}${bidi(h.name)}</button>`)
        : html`<div class="note">${tbt('noAssignees')}</div>`}
    </div>`;
  }

  private table(rows: TableRow[]): TemplateResult {
    const select = this.canSelect();
    const cols = this.shownColumns();
    // the row Tab reaches: the focused one while it is on this page, else the first row of the page
    const tabAt = this.focusIdx >= 0 && this.fit.shows(this.focusIdx) ? this.focusIdx : this.fit.first;
    // TICKETS-PAGING-2490: the <section> lets the pages count the sticky head above the rows of every page (page-fit.ts: a section's heading)
    return html`<div class="tw" data-table-wrap><section class="tsec">
      <table class="tt" style=${`min-inline-size:${tableMinWidth(cols, select)}px`} data-min-width=${tableMinWidth(cols, select)} role="grid" aria-label=${tbt('tableLabel')} aria-rowcount=${rows.length + 1} aria-multiselectable=${String(select)} aria-describedby="kbhelp" data-tickets-table @keydown=${this.onKey}>
        ${this.colgroup(cols, select)}
        ${this.header()}
        <tbody>${repeat(this.drawn(rows), ([r]) => r.id, ([r, i]) => {
          const sel = this.selected.has(r.id);
          return html`<tr data-row=${r.id} data-row-index=${i} data-status=${r.status} aria-rowindex=${i + 2} aria-selected=${select ? String(sel) : nothing} ?data-picked=${this.picked === r.id} data-fit-item
              tabindex=${i === tabAt ? '0' : '-1'} @focus=${() => (this.focusIdx = i)} @click=${(e: MouseEvent) => this.onRowClick(e, r)}>
            ${select ? html`<td class="ck"><label class="ckb"><span class="vh">${tbt('selectRow', { n: r.number })}</span><input type="checkbox" tabindex="-1" data-select=${r.id} .checked=${sel}
              @click=${(e: MouseEvent) => this.onCheck(e, r.id)} /></label></td>` : nothing}
            ${this.shownColumns().map((c) => (c === 'sentence' ? html`<td class="c-sentence"><span class="cv" title=${this.sentenceOf(r)} data-row-sentence>${this.sentenceOf(r)}</span></td>` : this.cell(r, c)))}
          </tr>`;
        })}</tbody>
      </table></section>
      <span class="vh" id="kbhelp">${tbt('keyboardHelp')}</span>
      ${this.next && !this.fit.on ? html`<div class="more"><button type="button" class="btn" data-load-more ?disabled=${this.loadingMore} @click=${() => void this.load(true)}>${tbt('loadMore')}</button></div>` : nothing}
    </div>`;
  }

  private compact(rows: TableRow[]): TemplateResult {
    return html`<nav class="cl" aria-label=${tbt('compactList')} data-compact-list>
      ${repeat(rows, (r) => r.id, (r) => html`<a class="ci" href=${this.hrefOf(r.id)} data-row=${r.id} data-status=${r.status}>
        <span class="ci-t">${r.title}</span>
        <span class="ci-s">${this.statusChip(r.status)}</span>
        <span class="ci-x" data-row-sentence>${this.sentenceOf(r)}</span>
        <span class="ci-m">#${r.number}${r.assignee?.name ? html` · ${bidi(r.assignee.name)}` : nothing}</span>
        <span class="ci-a">${ageText(r, this.now)}</span>
      </a>`)}
    </nav>
    ${this.next ? html`<div class="more"><button type="button" class="btn" data-load-more ?disabled=${this.loadingMore} @click=${() => void this.load(true)}>${tbt('loadMore')}</button></div>` : nothing}`;
  }

  /** TICKETS-PAGING-2490: the pages of the rows and, on the last page while the server has more, "load more" - at the end of the toolbar row. */
  private pagerSlot(): TemplateResult | typeof nothing {
    if (!this.fit.on) return nothing;
    const pages = this.fit.pages;
    const at = this.fit.page;
    const more = !!this.next && at === pages;
    if (pages <= 1 && !more) return nothing;
    return html`<span slot="pager" class="tpager">
      ${more ? html`<button type="button" class="btn sm" data-load-more ?disabled=${this.loadingMore} @click=${() => void this.load(true)}>${tbt('loadMore')}</button>` : nothing}
      ${pages > 1 ? html`<sw-pager data-table-pager .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => this.fit.go(e.detail.page)}></sw-pager>` : nothing}
    </span>`;
  }

  private skeleton(): TemplateResult {
    const cols = this.phone ? this.layout.columns : this.fittedColumns();
    return html`<div class="tw" aria-busy="true" data-table-state="loading"><table class="tt" style=${`min-inline-size:${tableMinWidth(cols, false)}px`}>${this.colgroup(cols, false)}<thead><tr>${cols.map((c) => html`<th scope="col">${columnLabel(c)}</th>`)}</tr></thead>
      <tbody>${Array.from({ length: this.phone ? 4 : 8 }, () => html`<tr class="sk">${cols.map(() => html`<td><span class="skl"></span></td>`)}</tr>`)}</tbody></table></div>`;
  }

  private body(): TemplateResult {
    if (this.screen === 'loading') return this.skeleton();
    if (this.screen === 'error') {
      return html`<div class="statebox glass" role="status" data-table-state="error"><span class="ring">${tIcon('warning')}</span><b>${tbt('loadFailed')}</b>
        <span class="vh" data-error-detail>${this.failed}</span><button type="button" class="btn sm" data-retry @click=${() => this.reloadIfNeeded(true)}>${tIcon('refresh')}${tbt('retry')}</button></div>`;
    }
    const rows = this.rows ?? [];
    if (!rows.length) {
      const filtered = activeExtraCount(this.extra) > 0;
      return html`<div class="statebox glass" role="status" data-table-state=${filtered ? 'no-match' : 'empty'}><span class="ring">${tIcon(filtered ? 'search' : 'ticket')}</span><b>${filtered ? tbt('emptyFiltered') : tbt('empty')}</b>
        ${filtered ? html`<button type="button" class="btn sm" data-clear-extra @click=${() => this.setExtra({ ...NO_TABLE_FILTERS })}>${tbt('fClear')}</button>` : nothing}</div>`;
    }
    return this.phone ? this.compact(rows) : this.table(rows);
  }

  render() {
    const rows = this.rows ?? [];
    const picked = rows.filter((r) => this.selected.has(r.id));
    const showBulk = this.canSelect() && picked.length > 0;
    const onPage = new Set(this.pageIds());
    return html`<div data-screen="tickets-table" data-view="table">
      ${html`<tickets-table-toolbar .layout=${this.layout} .extra=${this.extra} .meta=${this.meta} .holders=${holdersOf(rows)} .current=${viewDoc({ scope: this.scope, ...this.base }, this.extra, this.layout)}
            .count=${this.screen === 'ready' ? rows.length : null} ?more=${!!this.next} ?phone=${this.phone} ?canExport=${!!this.meta?.can.manage} ?exporting=${this.exporting} .defaultView=${this.defaultView} ?hostFilters=${this.hostFilters} .fitted=${this.fittedColumns()}
            @layout-change=${(e: CustomEvent<{ layout: TableLayout }>) => this.setLayout(e.detail.layout)} @extra-change=${(e: CustomEvent<{ extra: ExtraFilters }>) => this.setExtra(e.detail.extra)}
            @view-apply=${(e: CustomEvent<{ view: SavedView }>) => this.applySaved(e.detail.view)} @default-view=${(e: CustomEvent<{ id: string | null }>) => (this.defaultView = e.detail.id ?? '')}
            .sentence=${this.fittedTable().sentence} .sentenceFitted=${this.fittedTable().sentenceFitted} @sentence-change=${this.onSentenceToggle}
            @export-csv=${() => void this.exportCsv()} @monthly-report=${(e: CustomEvent<{ from: string; to: string; group: MonthlyGroup }>) => void this.monthlyReport(e.detail)}>${this.pagerSlot()}</tickets-table-toolbar>`}
      ${this.toast ? html`<div class=${`banner toast ${this.toast.tone === 'bad' ? 'bad' : 'info'}`} role="status" data-table-toast>${tIcon(this.toast.tone === 'bad' ? 'warning' : 'check')}<div><b>${this.toast.head}</b>${this.toast.rest ? html`<small>${this.toast.rest}</small>` : nothing}</div></div>` : nothing}
      ${this.body()}
      ${showBulk ? html`<tickets-table-bulk .rows=${picked} .meta=${this.meta} .offPage=${picked.length - picked.filter((r) => onPage.has(r.id)).length} .allCount=${this.fit.pages > 1 ? rows.length : 0}
        @bulk-all=${() => (this.selected = new Set(this.ids()))} @bulk-done=${this.onBulkDone} @ticket-deleted=${this.onOneDeleted} @bulk-clear=${() => (this.selected = new Set())}></tickets-table-bulk>` : nothing}
    </div>
    ${this.cellMenu()}
    ${this.move ? html`<sw-dialog open heading=${tbt('moveTitle', { status: statusLabel(this.move.to) })} data-dialog="table-move" @close=${() => (this.move = null)}>
      <div class="form"><label class="fld"><span>${tbt('moveReason')} <b class="req">*</b></span>
        <textarea class="inp" maxlength="2000" data-move-note .value=${this.moveNote} @input=${(e: Event) => { this.moveNote = (e.target as HTMLTextAreaElement).value; this.moveError = ''; }}></textarea></label>
        ${this.moveError ? html`<div class="err" role="alert">${this.moveError}</div>` : nothing}</div>
      <div slot="footer" class="sheetfoot"><button type="button" class=${`btn ${this.move.to === 'cancelled' ? 'danger' : 'primary'}`} data-move-ok @click=${() => void this.submitMove()}>${tbt('confirm')}</button>
        <button type="button" class="btn" @click=${() => (this.move = null)}>${tbt('cancel')}</button></div>
    </sw-dialog>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-table': TicketsTable;
  }
}
