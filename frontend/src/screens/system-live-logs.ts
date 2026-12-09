import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { ApiError, describeError } from '../api/client';
import {
  COMPONENTS_SHOWN, LEVEL_CHOICES, MAX_SEARCHES, POLL_MS, ROWS_PER_PAGE, levelKind, loadLiveLogs, loadSearches, mergeNewer, pageOf, sameQuery, serverRestarted,
  saveSearches, withSearch, type LiveLogs, type LogLevel, type LogQuery, type LogRecord, type SavedSearch,
} from '../api/live-logs';
import { timeText, dayText } from '../api/day-format';
import { llt, lltLevel, type LiveLogsKey } from '../i18n/live-logs';
import { tr } from '../i18n/msg/system-a';
import { settingsStyles } from '../styles/settings';
import { SkinController } from '../design/skin';

const PHONE_ROWS = 6;
const SEARCH_DEBOUNCE_MS = 400;
const EMPTY: LogQuery = { level: 'INFO', q: '', component: '' };

/**
 * LIVE-LOGS-2610 (owner plan 2026-12-07 item 9): הגדרות › יומן חי (`#/system/logs`) - the system's recent log lines inside the product.
 *  - for a system administrator only: the server refuses everyone else (403, audited) and the screen shows the refusal;
 *  - every text arrives redacted by the server (the export's own redaction: tokens, passwords, addresses, serial numbers, personal
 *    details) and the search runs on the redacted text there, so nothing hidden can be searched for;
 *  - filters: the lowest level shown, a component (a click on the counts card), a search text; saved searches (the administrator's
 *    preference `logs.searches`, up to 12) apply in one click;
 *  - live: while on, every POLL_MS the screen asks only for the lines after the newest it has (`after`), and pauses while the tab is
 *    hidden; a pause keeps the page still for reading;
 *  - the per-component error / warning counts are over everything the system holds, whatever the filter;
 *  - a control screen: the lines are paged (10 a page, 6 on a phone), nothing grows the page.
 * Every element carries a data-* hook for the specs.
 */
@customElement('system-live-logs')
export class SystemLiveLogs extends LitElement {
  readonly skin = new SkinController(this);
  @state() private loadState: 'loading' | 'ready' | 'forbidden' | 'error' = 'loading';
  @state() private query: LogQuery = { ...EMPTY };
  @state() private doc: LiveLogs | null = null;
  @state() private rows: LogRecord[] = [];
  @state() private matched = 0;
  @state() private following = true;
  @state() private page = 1;
  @state() private open: number | null = null;
  @state() private searches: SavedSearch[] = [];
  @state() private naming = false;
  @state() private name = '';
  @state() private note: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private pollError = false;
  @state() private phone = false;
  private lastSeq: number | null = null;
  private applied: LogQuery = { ...EMPTY };
  private timer = 0;
  private debounce = 0;
  private noteTimer = 0;
  private inFlight = false;
  private generation = 0;
  private mq: MediaQueryList | null = null;
  private readonly onMq = () => { this.phone = !!this.mq?.matches; };

  static styles = [settingsStyles, css`
    :host {
      display: block;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--sw-s-10) * 7));
      gap: var(--sw-gap);
      align-items: start;
    }
    @media (max-width: 63.9375em) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .side {
      display: grid;
      gap: var(--sw-gap);
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    .fld {
      min-inline-size: 0;
    }
    .fld.grow {
      flex: 1;
      min-inline-size: calc(var(--sw-s-10) * 4);
    }
    @media (max-width: 47.9375em) {
      .bar {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        align-items: center;
      }
      .fld.grow {
        grid-column: 1 / -1;
        min-inline-size: 0;
      }
    }
    .state {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .dot {
      inline-size: var(--sw-s-2);
      block-size: var(--sw-s-2);
      border-radius: 50%;
      background: var(--sw-unknown);
    }
    .state[data-live] .dot {
      background: var(--sw-live);
      box-shadow: 0 0 0 var(--sw-s-1) color-mix(in srgb, var(--sw-live) 22%, transparent);
    }
    .saved {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-1h);
      margin-block-start: var(--sw-s-3);
    }
    .saved .lbl {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      margin-inline-end: var(--sw-s-1);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      font-size: var(--sw-fs-sm);
      overflow: hidden;
    }
    .chip[data-on] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .chip button {
      all: unset;
      cursor: pointer;
      padding: var(--sw-s-1) var(--sw-s-2);
    }
    .chip button.x {
      padding-inline: var(--sw-s-1h);
      color: var(--sw-text-3);
      border-inline-start: thin solid var(--sw-border);
    }
    .chip button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(-1 * var(--sw-focus-w));
    }
    .naming {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
    }
    .rows {
      display: grid;
      gap: 0;
    }
    .row {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: grid;
      grid-template-columns: auto auto minmax(0, calc(var(--sw-s-10) * 3)) minmax(0, 1fr);
      gap: var(--sw-s-2);
      align-items: baseline;
      padding: var(--sw-s-1) var(--sw-s-2);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .row:hover {
      background: var(--sw-hover-wash);
    }
    .row:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(-1 * var(--sw-focus-w));
    }
    .row[data-level='ERROR'],
    .row[data-level='CRITICAL'] {
      background: color-mix(in srgb, var(--sw-danger) 5%, transparent);
    }
    .row[data-level='WARNING'] {
      background: color-mix(in srgb, var(--sw-stale) 5%, transparent);
    }
    .t {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
      direction: ltr;
    }
    .comp {
      color: var(--sw-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      direction: ltr;
      text-align: start;
    }
    .msg-text {
      direction: ltr;
      text-align: start;
      unicode-bidi: plaintext;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 1;
      -webkit-box-orient: vertical;
      word-break: break-word;
      font-family: var(--sw-font-mono);
    }
    .row[data-open] {
      background: var(--sw-accent-soft);
    }
    .row[data-open] .msg-text {
      -webkit-line-clamp: 6;
    }
    .cid {
      grid-column: 1 / -1;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    @media (max-width: 47.9375em) {
      .row {
        grid-template-columns: auto auto minmax(0, 1fr);
      }
      .row .comp {
        grid-column: 3;
      }
      .row .msg-text {
        grid-column: 1 / -1;
      }
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .comps {
      display: grid;
      gap: var(--sw-s-1);
    }
    .crow {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      padding: var(--sw-s-1) var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .crow:hover {
      background: var(--sw-hover-wash);
    }
    .crow[data-on] {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .crow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(-1 * var(--sw-focus-w));
    }
    .crow .n {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      direction: ltr;
      text-align: start;
    }
    .totals {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin-block-end: var(--sw-s-2);
    }
    .small {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      margin: var(--sw-s-2) 0 0;
    }
    .note {
      margin-block-start: var(--sw-s-2);
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    this.mq = window.matchMedia('(max-width: 47.9375em)');
    this.phone = this.mq.matches;
    this.mq.addEventListener('change', this.onMq);
    void this.reload();
    void this.loadSaved();
    this.timer = window.setInterval(() => void this.tick(), POLL_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.mq?.removeEventListener('change', this.onMq);
    window.clearInterval(this.timer);
    window.clearTimeout(this.debounce);
    window.clearTimeout(this.noteTimer);
  }

  /** A full read with the current filters (an opening or a filter change: the server audits it once). */
  private async reload(): Promise<void> {
    const gen = ++this.generation;
    const q = { ...this.query };
    try {
      const r = await loadLiveLogs(q);
      if (gen !== this.generation) return;
      this.applied = q;
      this.doc = r;
      this.rows = r.records;
      this.matched = r.matched;
      this.lastSeq = r.last_seq;
      this.page = 1;
      this.open = null;
      this.pollError = false;
      this.loadState = 'ready';
    } catch (err) {
      if (gen !== this.generation) return;
      this.loadState = err instanceof ApiError && err.status === 403 ? 'forbidden' : 'error';
    }
  }

  /** The live poll: only the lines after the newest one the screen has (never audited on the server). After an add-on restart (the
   *  newest line number went down) it reloads instead of merging (review finding 6). */
  private async tick(): Promise<void> {
    if (!this.following || this.loadState !== 'ready' || this.inFlight || document.hidden || this.lastSeq == null) return;
    if (!sameQuery(this.applied, this.query)) return; // a filter change is on its way (the debounce)
    this.inFlight = true;
    const gen = this.generation;
    try {
      const r = await loadLiveLogs(this.applied, this.lastSeq);
      if (gen !== this.generation) return;
      if (serverRestarted(this.lastSeq, r.last_seq)) {
        // the add-on restarted: its line numbers start again, so the kept lines cannot be merged with the new ones - read afresh
        void this.reload();
        return;
      }
      if (r.records.length) {
        this.rows = mergeNewer(this.rows, r.records);
        this.matched += r.matched;
      }
      this.doc = r;
      this.lastSeq = r.last_seq;
      this.pollError = false;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) this.loadState = 'forbidden';
      else this.pollError = true;
    } finally {
      this.inFlight = false;
    }
  }

  private async loadSaved(): Promise<void> {
    try {
      this.searches = await loadSearches();
    } catch {
      this.searches = [];
    }
  }

  private setQuery(patch: Partial<LogQuery>, now = true): void {
    this.query = { ...this.query, ...patch };
    window.clearTimeout(this.debounce);
    if (now) void this.reload();
    else this.debounce = window.setTimeout(() => void this.reload(), SEARCH_DEBOUNCE_MS);
  }

  private flash(tone: 'ok' | 'err', text: string): void {
    this.note = { tone, text };
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => { this.note = null; }, 5000);
  }

  private async storeSearches(next: SavedSearch[], ok: string): Promise<void> {
    try {
      this.searches = await saveSearches(next);
      this.flash('ok', ok);
    } catch (err) {
      this.flash('err', llt('saveFailed', { error: describeError(err) }));
    }
  }

  private async saveCurrent(): Promise<void> {
    const name = this.name.trim();
    if (!name) return;
    this.naming = false;
    this.name = '';
    await this.storeSearches(withSearch(this.searches, { name: name.slice(0, 40), ...this.query, q: this.query.q.trim(), component: this.query.component.trim() }),
      llt('savedOk', { name }));
  }

  private renderBar(): TemplateResult {
    const q = this.query;
    const comps = this.doc?.components ?? [];
    const compChoices = q.component && !comps.some((c) => c.component === q.component) ? [q.component, ...comps.map((c) => c.component)] : comps.map((c) => c.component);
    const filtered = !sameQuery(q, EMPTY);
    return html`<sw-card data-logs-filters>
      <div class="bar">
        <sw-field class="fld" label=${llt('level')}>
          <select data-logs-level @change=${(e: Event) => this.setQuery({ level: (e.target as HTMLSelectElement).value as LogLevel })}>
            ${(q.level === 'DEBUG' ? (['DEBUG', ...LEVEL_CHOICES] as LogLevel[]) : LEVEL_CHOICES).map((l) => html`<option value=${l} .selected=${l === q.level}>${llt(`lv${l}` as LiveLogsKey)}</option>`)}
          </select></sw-field>
        <sw-field class="fld" label=${llt('component')}>
          <select data-logs-component @change=${(e: Event) => this.setQuery({ component: (e.target as HTMLSelectElement).value })}>
            <option value="" .selected=${!q.component}>${llt('allComponents')}</option>
            ${compChoices.map((c) => html`<option value=${c} .selected=${c === q.component}>${c}</option>`)}
          </select></sw-field>
        <sw-field class="fld grow" label=${llt('search')}>
          <input type="search" data-logs-search maxlength="200" placeholder=${llt('searchPh')} .value=${live(q.q)}
            @input=${(e: Event) => this.setQuery({ q: (e.target as HTMLInputElement).value }, false)} /></sw-field>
        <span class="state" ?data-live=${this.following} data-logs-state=${this.following ? 'live' : 'paused'} title=${this.following ? llt('liveHint') : llt('pausedHint')}>
          <span class="dot"></span>${this.following ? llt('live') : llt('paused')}</span>
        <sw-button size="sm" variant="secondary" icon=${this.following ? 'pause' : 'play'} data-logs-follow
          @click=${() => { this.following = !this.following; if (this.following) void this.tick(); }}>${this.following ? llt('pause') : llt('follow')}</sw-button>
        ${filtered ? html`<sw-button size="sm" variant="ghost" data-logs-clear @click=${() => this.setQuery({ ...EMPTY })}>${llt('clear')}</sw-button>` : nothing}
      </div>
      <div class="saved" data-logs-saved>
        <span class="lbl">${llt('saved')}</span>
        ${this.searches.length ? this.searches.map((s) => html`<span class="chip" ?data-on=${sameQuery(s, q)} data-logs-saved-item=${s.name}>
            <button type="button" data-logs-saved-apply @click=${() => this.setQuery({ level: s.level, q: s.q, component: s.component })}>${s.name}</button>
            <button type="button" class="x" data-logs-saved-remove aria-label=${llt('remove', { name: s.name })} title=${llt('remove', { name: s.name })}
              @click=${() => void this.storeSearches(this.searches.filter((x) => x !== s), llt('removedOk', { name: s.name }))}>×</button></span>`)
          : html`<span class="small" style="margin:0">${llt('noSaved')}</span>`}
        ${this.naming ? nothing : html`<sw-button size="sm" variant="ghost" icon="bookmark" data-logs-save-open title=${this.searches.length >= MAX_SEARCHES ? llt('savedFull', { n: MAX_SEARCHES }) : ''}
          @click=${() => { this.naming = true; }}>${llt('save')}</sw-button>`}
      </div>
      ${this.naming ? html`<form class="naming" data-logs-save-form @submit=${(e: Event) => { e.preventDefault(); void this.saveCurrent(); }}>
          <sw-field class="fld grow" label=${llt('saveName')}><input data-logs-save-name maxlength="40" placeholder=${llt('saveNamePh')} .value=${live(this.name)}
            @input=${(e: Event) => { this.name = (e.target as HTMLInputElement).value; }} /></sw-field>
          <sw-button size="sm" type="submit" data-logs-save-go ?disabled=${!this.name.trim()} @click=${() => void this.saveCurrent()}>${llt('saveGo')}</sw-button>
          <sw-button size="sm" variant="ghost" data-logs-save-cancel @click=${() => { this.naming = false; this.name = ''; }}>${llt('cancel')}</sw-button>
        </form>` : nothing}
      ${this.note ? html`<div class="msg ${this.note.tone} note" role=${this.note.tone === 'err' ? 'alert' : 'status'} data-logs-note>${this.note.text}</div>` : nothing}
    </sw-card>`;
  }

  private renderRow(r: LogRecord): TemplateResult {
    const isOpen = this.open === r.seq;
    const at = new Date(r.at);
    return html`<button type="button" class="row" data-log-row=${r.seq} data-level=${r.level} ?data-open=${isOpen} aria-expanded=${isOpen ? 'true' : 'false'}
        title=${isOpen ? '' : r.message} @click=${() => { this.open = isOpen ? null : r.seq; }}>
      <span class="t" title=${dayText(at)}>${timeText(at, { seconds: true })}</span>
      <sw-badge kind=${levelKind(r.level)} label=${lltLevel(r.level)}></sw-badge>
      <span class="comp">${r.component}</span>
      <span class="msg-text">${r.message}</span>
      ${isOpen && r.correlation_id ? html`<span class="cid" data-log-cid>${llt('request', { id: r.correlation_id })}</span>` : nothing}
    </button>`;
  }

  private renderLines(): TemplateResult {
    const per = this.phone ? PHONE_ROWS : ROWS_PER_PAGE;
    const p = pageOf(this.rows, this.page, per);
    return html`<sw-card heading=${llt('lines')} subheading=${llt('linesSub', { shown: this.matched })} data-logs-lines>
      ${p.rows.length ? html`<div class="rows" role="list">${p.rows.map((r) => this.renderRow(r))}</div>`
        : html`<sw-state-panel icon="search" compact bare state="empty" heading=${llt('noLines')} hint=${llt('noLinesHint')} data-logs-empty></sw-state-panel>`}
      <div class="foot">
        <span>${this.pollError ? html`<span role="status" data-logs-poll-error>${llt('pollFailed')}</span>` : nothing}</span>
        ${p.pages > 1 ? html`<sw-pager data-logs-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; this.open = null; }}></sw-pager>` : nothing}
      </div>
    </sw-card>`;
  }

  private renderSide(): TemplateResult {
    const d = this.doc;
    const comps = d?.components ?? [];
    const shown = comps.slice(0, COMPONENTS_SHOWN);
    return html`<div class="side">
      <sw-card heading=${llt('byComponent')} subheading=${llt('byComponentSub')} data-logs-components>
        ${d ? html`<div class="totals">
            <sw-badge kind=${d.totals.errors ? 'error' : 'neutral'} label=${llt('nErrors', { n: d.totals.errors })} data-logs-total-errors></sw-badge>
            <sw-badge kind=${d.totals.warnings ? 'stale' : 'neutral'} label=${llt('nWarnings', { n: d.totals.warnings })} data-logs-total-warnings></sw-badge></div>` : nothing}
        ${shown.length ? html`<div class="comps">${shown.map((c) => html`<button type="button" class="crow" data-logs-comp=${c.component} ?data-on=${this.query.component === c.component}
              aria-pressed=${this.query.component === c.component ? 'true' : 'false'} title=${c.component}
              @click=${() => this.setQuery({ component: this.query.component === c.component ? '' : c.component })}>
              <span class="n">${c.component}</span>
              ${c.errors ? html`<sw-badge kind="error" label=${String(c.errors)} title=${llt('errors')}></sw-badge>` : nothing}
              ${c.warnings ? html`<sw-badge kind="stale" label=${String(c.warnings)} title=${llt('warnings')}></sw-badge>` : nothing}
            </button>`)}</div>
            ${comps.length > shown.length ? html`<p class="small">${llt('more', { n: comps.length - shown.length })}</p>` : nothing}`
          : html`<p class="small" data-logs-no-issues>${llt('noIssues')}</p>`}
      </sw-card>
      <sw-card data-logs-about>
        <p class="small" style="margin:0" data-logs-hidden>${llt('hidden')}</p>
        ${d ? html`<p class="small" data-logs-ring>${llt('ring', { capacity: d.ring.capacity, held: d.ring.held })}${d.ring.dropped_since_start ? ` ${llt('dropped', { n: d.ring.dropped_since_start })}` : ''}</p>` : nothing}
      </sw-card>
    </div>`;
  }

  render(): TemplateResult {
    const heading = llt('title');
    if (this.loadState === 'loading') {
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${heading} subheading=${llt('sub')} data-live-logs data-state="loading">
        <sw-state-panel state="loading" heading=${llt('loading')}></sw-state-panel></sw-page>`;
    }
    if (this.loadState !== 'ready') {
      const forbidden = this.loadState === 'forbidden';
      return html`<sw-page crumbs=${tr('הגדרות')} heading=${heading} data-live-logs data-state=${this.loadState}>
        <sw-state-panel icon="lock" state=${forbidden ? 'forbidden' : 'error'} heading=${forbidden ? llt('forbiddenTitle') : llt('errorTitle')}
          hint=${forbidden ? '' : llt('errorHint')} actionLabel=${forbidden ? '' : llt('retry')} @action=${() => { this.loadState = 'loading'; void this.reload(); }}></sw-state-panel></sw-page>`;
    }
    return html`<sw-page wide crumbs=${tr('הגדרות')} heading=${heading} subheading=${llt('sub')} data-live-logs data-state="ready" data-following=${this.following ? 'on' : 'off'}>
      ${this.renderBar()}
      <div class="layout" style="margin-block-start: var(--sw-gap)">${this.renderLines()}${this.renderSide()}</div>
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-live-logs': SystemLiveLogs;
  }
}
