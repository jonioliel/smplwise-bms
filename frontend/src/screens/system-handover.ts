import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-pager';
import '../components/sw-table';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import { toggled } from '../components/sw-toggle';
import type { TableColumn } from '../components/sw-table';
import { ApiError, describeError } from '../api/client';
import { isApi } from '../api/session';
import {
  PHONE_ROWS, ROWS_PER_PAGE, SETTING_FIELDS, TAB_ROWS, changedSettings, copyIncludes, dayText, downloadHandoverPdf, draftOf, draftProblem, loadRegister, loadSummary,
  momentText, pageOf, saveDevice, saveSettings, serialInUse, visibleDevices, warrantyState,
  type HandoverCopy, type HandoverLang, type HandoverSettings, type HandoverSummary, type RegisterDevice, type RegisterDraft, type RegisterFilter, type RegisterList,
} from '../api/handover';
import { hot, type HandoverKey } from '../i18n/handover';
import { docLang } from '../i18n/core';
import { tr } from '../i18n/msg/system-a';
import { settingsStyles } from '../styles/settings';
import { SkinController } from '../design/skin';
import { readinessHeading, readinessTabStrip, readinessTabsOffered } from './readiness-tabs'; // SITE-HANDOVER-TABS-2640: the row's two tabs

const KIND_KEY: Record<string, HandoverKey> = { recorder: 'kindRecorder', camera: 'kindCamera', station: 'kindStation' };
const SETTING_KEY: Record<string, HandoverKey> = {
  'handover.site_name': 'sSiteName', 'handover.include_snapshots': 'sSnapshots', 'handover.refresh_snapshots': 'sRefresh', 'handover.snapshot_max_age_min': 'sMaxAge',
  'handover.snapshot_budget_s': 'sBudget', 'handover.serial_installer': 'sSerialInstaller', 'handover.serial_customer': 'sSerialCustomer', 'handover.show_network': 'sNetwork',
  'handover.include_register': 'sRegister', 'handover.include_issues': 'sIssues', 'handover.warranty_notice_days': 'sWarranty',
};
type Row = RegisterDevice & Record<string, unknown>;
/** RELEASE-2640-PREGATE-FIX: the two-column layout (`.layout`), where the page takes the height the shell gives it */
const WIDE_MQ = '(min-width: 64em)';
/** The register's steps while its table is wider than its card: 1 the supplier note steps out, 2 the long cells (name, serial) end
 * in their ellipsis earlier and the report column gives 20 px, 3 the serial steps out too. The edit dialog always shows every field. */
const FIT_STEPS = 3;

/**
 * SITE-HANDOVER-2640: הגדרות › מסירה (`#/system/handover`) - the site handover report and the equipment register.
 *  - the report card (REPORTS-ACCESS-2660: compact, the settings' fact rows): the site's readiness, the date of the last report, the copy
 *    the button downloads, and ONE download button (reports.handover). Everything else is one tap away in the "copy and details" dialog:
 *    what the PDF will hold (recorders, cameras, online / offline, the score, open issues), the copy (installer / customer), the document
 *    language and what this copy prints (serial numbers, network addresses, pictures, the register, the issues) - the server applies
 *    the same settings;
 *  - the register: every known recorder, camera and intercom station with its install date, warranty end, supplier note and (for whoever
 *    may edit) the serial number; a warranty ending within the notice days is marked; 8 rows a page (5 on a phone), no scrolling list;
 *  - the edit dialog and the settings dialog need system.configure (the server validates and audits; the serial's value never reaches
 *    the log).
 * Readable by `reports.handover` or `system.configure` at the installation.
 */
@customElement('system-handover')
export class SystemHandover extends LitElement {
  readonly skin = new SkinController(this);
  @state() private loadState: 'loading' | 'ready' | 'forbidden' | 'error' = 'loading';
  @state() private summary: HandoverSummary | null = null;
  @state() private register: RegisterList | null = null;
  @state() private copy: HandoverCopy = 'installer';
  @state() private pdfLang: HandoverLang = docLang(['en']) === 'en' ? 'en' : 'he';
  @state() private filter: RegisterFilter = 'all';
  @state() private page = 1;
  @state() private busy = false;
  @state() private note: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private editing: RegisterDevice | null = null;
  @state() private draft: RegisterDraft = { installed_on: '', warranty_until: '', supplier_note: '', serial: '' };
  @state() private editError = '';
  @state() private settingsOpen = false;
  @state() private settingsDraft: HandoverSettings = {};
  @state() private settingsError = '';
  @state() private invalid: string[] = [];
  @state() private phone = false;
  /** RELEASE-2640-PREGATE-FIX: the rows a register page holds on the filled page (null = not measured: TAB_ROWS / ROWS_PER_PAGE) */
  @state() private fitRows: number | null = null;
  /** the register's fit step (FIT_STEPS; measured: the table never scrolls sideways) */
  @state() private dropCols = 0;
  /** REPORTS-ACCESS-2660: the report's "copy and details" dialog */
  @state() private detailsOpen = false;
  private mq: MediaQueryList | null = null;
  private wideMq: MediaQueryList | null = null;
  private ro: ResizeObserver | null = null;
  private observed: Element | null = null;
  /** the register table's own box (inside sw-table): it grows past the card when a late font or a late cell widens it */
  private tro: ResizeObserver | null = null;
  private tableObserved: Element | null = null;
  private size = { w: 0, h: 0 };
  private per = ROWS_PER_PAGE;
  private fitRaf = 0;
  private noteTimer = 0;
  private readonly onMq = () => { this.phone = !!this.mq?.matches; this.refit(true); };
  private readonly onWideMq = () => this.refit(true);
  /** a web font (a weight the register draws first) landed after the measure: wider or narrower words, so measure again */
  private readonly onFonts = () => this.refit(true);

  static styles = [settingsStyles, css`
    :host {
      display: block;
    }
    .rtabs {
      flex: none;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, calc(var(--sw-s-10) * 7)) minmax(0, 1fr);
      gap: var(--sw-gap);
      align-items: start;
    }
    @media (max-width: 63.9375em) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    /* RELEASE-2640-PREGATE-FIX: with the two columns the page takes the height the shell gives it, as the row's readiness tab - the
       document and the shell never scroll (fit(): the register pages what its card holds; the report card is a few fact rows and fits
       every screen, REPORTS-ACCESS-2660) */
    @media (min-width: 64em) {
      :host {
        block-size: 100%;
        min-block-size: 0;
        overflow: hidden;
      }
      sw-page {
        block-size: 100%;
        min-block-size: 0;
        overflow: hidden;
      }
      .layout {
        flex: 1 1 0;
        min-block-size: 0;
        grid-template-rows: minmax(0, 1fr);
      }
      /* the fit's second step also gives the register 20 px of the report column */
      .layout[data-tight] {
        grid-template-columns: minmax(0, calc(var(--sw-s-10) * 6.5)) minmax(0, 1fr);
      }
    }
    .site {
      margin: 0 0 var(--sw-s-1);
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-3);
    }
    .kpi {
      display: grid;
      gap: var(--sw-s-1);
      padding: var(--sw-s-2);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .kpi span {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .kpi b {
      font-size: var(--sw-fs-lg);
      font-variant-numeric: tabular-nums;
    }
    .kpi.warn b {
      color: var(--sw-warning-text);
    }
    .choices {
      display: grid;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-3);
    }
    .choice {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .incl {
      display: grid;
      gap: var(--sw-s-1);
      margin: var(--sw-s-1) 0 var(--sw-s-3);
      padding: 0;
      list-style: none;
      font-size: var(--sw-fs-sm);
    }
    .incl li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
    }
    .incl li::before {
      content: '';
      inline-size: var(--sw-s-2);
      block-size: var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-text-3);
      flex: none;
    }
    .incl li[data-on='true']::before {
      background: var(--sw-accent);
    }
    .small {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .small a {
      color: var(--sw-accent-text);
    }
    .val .small {
      display: block;
      font-weight: var(--sw-fw-regular);
    }
    .dl {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin: var(--sw-s-2) 0 0;
    }
    .dl + .small {
      margin-block-start: var(--sw-s-2);
    }
    .filters {
      margin: 0 0 var(--sw-s-2);
    }
    .note {
      margin-block-end: var(--sw-s-2);
    }
    /* the register's long texts (a device name, a supplier note) end in an ellipsis early enough for every column to fit the card */
    sw-table {
      --sw-table-trunc: calc(var(--sw-s-10) * 4);
      /* RELEASE-2640-PREGATE-FIX: no fixed 560 px floor under the table (sw-table's default): on the 1024 px tablet the register card is
         narrower than that, so the floor alone scrolled the table sideways whatever columns it showed. The columns' own widths decide,
         and fit() steps them down while they are wider than the card */
      --sw-table-min: 0px;
    }
    /* RELEASE-2640-PREGATE-FIX: the fit's second step on a narrow card (fit()): the long cells end in their ellipsis earlier */
    .layout[data-tight] sw-table {
      --sw-table-trunc: calc(var(--sw-s-10) * 2.5);
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
    }
    .form {
      display: grid;
      gap: var(--sw-s-3);
    }
    .form .two {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-3);
    }
    @media (max-width: 47.9375em) {
      .form .two {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .sw-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
    }
    .dfoot {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      justify-content: end;
    }
    .err {
      margin: 0;
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    this.mq = window.matchMedia('(max-width: 47.9375em)');
    this.phone = this.mq.matches;
    this.mq.addEventListener('change', this.onMq);
    this.wideMq = window.matchMedia(WIDE_MQ);
    this.wideMq.addEventListener('change', this.onWideMq);
    document.fonts?.addEventListener('loadingdone', this.onFonts);
    void this.load();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.mq?.removeEventListener('change', this.onMq);
    this.wideMq?.removeEventListener('change', this.onWideMq);
    document.fonts?.removeEventListener('loadingdone', this.onFonts);
    this.ro?.disconnect();
    this.tro?.disconnect();
    this.observed = null;
    this.tableObserved = null;
    cancelAnimationFrame(this.fitRaf);
    window.clearTimeout(this.noteTimer);
  }

  // ---------------------------------------------------------------- the fit (RELEASE-2640-PREGATE-FIX)
  // From 1024 px the two cards stand side by side and the page takes the height the shell gives it (as the row's readiness tab): the
  // document and the shell never scroll. Measured, not guessed - the room differs between 1440x900, 1366x768 and a 1024x768 tablet
  // (where the shell stacks the settings column above the page): the register's optional columns step out while its table is wider
  // than the card, and the register pages as many rows as the card holds (at most TAB_ROWS / ROWS_PER_PAGE). The report card is a few
  // fact rows (REPORTS-ACCESS-2660): it fits every screen, so nothing is measured for it.

  protected updated(): void {
    const layout = this.renderRoot.querySelector('.layout');
    if (layout !== this.observed) {
      this.ro ??= new ResizeObserver((entries) => {
        const r = entries[entries.length - 1]?.contentRect;
        if (!r) return;
        const w = Math.round(r.width), h = Math.round(r.height);
        const first = !this.size.w, widthChanged = w !== this.size.w;
        if (!widthChanged && h === this.size.h) return;
        this.size = { w, h };
        // the room changed (not its first measure: updated() fitted that one): the measures start again from every column and the full
        // page (a page that grew back included); in the next frame, never inside the observer's own callback
        if (!first) requestAnimationFrame(() => this.refit(widthChanged));
      });
      this.ro.disconnect();
      this.observed = layout;
      this.size = { w: 0, h: 0 };
      if (layout) this.ro.observe(layout);
    }
    // in the same task as the render (the table's own update is a microtask): what the page shows next is already fitted
    void this.fit();
  }

  /** Watch the register table's own box (a late cell or font can widen it without changing the layout's size). */
  private watchTable(table: HTMLElement | null | undefined): void {
    const inner = table?.shadowRoot?.querySelector('table') ?? null;
    if (inner === this.tableObserved) return;
    this.tro ??= new ResizeObserver(() => this.scheduleFit());
    this.tro.disconnect();
    this.tableObserved = inner;
    if (inner) this.tro.observe(inner);
  }

  /** Measure again from the full page (and from every column when `columns`). */
  private refit(columns: boolean): void {
    if (columns) this.dropCols = 0;
    this.fitRows = null;
    this.scheduleFit();
  }

  private scheduleFit(): void {
    cancelAnimationFrame(this.fitRaf);
    this.fitRaf = requestAnimationFrame(() => void this.fit());
  }

  private async fit(): Promise<void> {
    const layout = this.renderRoot.querySelector<HTMLElement>('.layout');
    const reg = this.renderRoot.querySelector<HTMLElement>('[data-handover-register]');
    const table = reg?.querySelector<HTMLElement>('sw-table');
    if (!layout || !reg) return;
    const step = this.dropCols, per = this.per;
    await (table as unknown as { updateComplete?: Promise<unknown> } | null)?.updateComplete;
    // a measure for a state that already moved on (another pass stepped, a render is on its way) is dropped: that render fits again
    if (this.isUpdatePending || step !== this.dropCols || per !== this.per) return;
    this.watchTable(table);
    // 1. sideways: one fit step more while the table is wider than its card (one per pass; the next pass measures again)
    if (table && table.scrollWidth - table.clientWidth > 1 && this.dropCols < FIT_STEPS) {
      this.dropCols += 1;
      return;
    }
    const filled = !!this.wideMq?.matches && !this.phone;
    // 2. the register pages what its card holds: fewer rows while the card runs past the layout's bottom edge
    if (!filled || !table) return;
    const over = reg.getBoundingClientRect().bottom - layout.getBoundingClientRect().bottom;
    if (over <= 1) return;
    const rows = [...(table.shadowRoot?.querySelectorAll<HTMLElement>('[data-register-row]') ?? [])];
    const rowH = Math.max(1, ...rows.map((r) => r.offsetHeight));
    const next = Math.max(1, Math.min(rows.length, this.per) - Math.ceil(over / rowH));
    if (next >= this.per) return;
    // keep the first row of the page in view, so a page is never skipped
    this.page = Math.floor(((this.page - 1) * this.per) / next) + 1;
    this.fitRows = next;
  }

  private async load(): Promise<void> {
    try {
      const [summary, register] = await Promise.all([loadSummary(), loadRegister()]);
      this.summary = summary;
      this.register = register;
      this.loadState = 'ready';
    } catch (err) {
      this.loadState = err instanceof ApiError && err.status === 403 ? 'forbidden' : 'error';
    }
  }

  private flash(tone: 'ok' | 'err', text: string): void {
    this.note = { tone, text };
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => { this.note = null; }, 6000);
  }

  private async download(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await downloadHandoverPdf(this.copy, this.pdfLang);
      this.flash('ok', hot('downloaded'));
      void this.refreshSummary(); // the card's "last report" row
    } catch (err) {
      this.flash('err', hot('downloadFailed', { error: describeError(err) }));
    } finally {
      this.busy = false;
    }
  }

  // ---------------------------------------------------------------- the register dialog

  private openEdit(d: RegisterDevice): void {
    this.editing = d;
    this.draft = draftOf(d);
    this.editError = '';
  }

  private setDraft(key: keyof RegisterDraft, value: string): void {
    this.draft = { ...this.draft, [key]: value };
    this.editError = '';
  }

  private async saveEdit(clear = false): Promise<void> {
    const d = this.editing;
    if (!d || this.busy) return;
    const draft = clear ? { installed_on: '', warranty_until: '', supplier_note: '', serial: '' } : this.draft;
    const problem = draftProblem(draft);
    if (problem) {
      this.editError = hot(problem.reason === 'order' ? 'errOrder' : problem.reason === 'long' ? 'errLong' : 'errDate');
      return;
    }
    this.busy = true;
    try {
      const saved = await saveDevice(d.kind, d.device_id, draft);
      if (this.register) {
        this.register = { ...this.register, devices: this.register.devices.map((x) => (x.kind === d.kind && x.device_id === d.device_id ? { ...x, ...saved.device } : x)) };
      }
      this.editing = null;
      this.flash('ok', hot('saved'));
      void this.refreshSummary();
    } catch (err) {
      this.editError = hot('saveFailed', { error: describeError(err) });
    } finally {
      this.busy = false;
    }
  }

  private async refreshSummary(): Promise<void> {
    try {
      this.summary = await loadSummary();
    } catch {
      // the header keeps its last answer; the next visit reads it again
    }
  }

  // ---------------------------------------------------------------- the settings dialog

  private openSettings(): void {
    if (!this.summary) return;
    this.settingsDraft = { ...this.summary.settings };
    this.settingsError = '';
    this.invalid = [];
    this.settingsOpen = true;
  }

  private async saveSettingsDraft(): Promise<void> {
    if (!this.summary || this.busy) return;
    const { changes, invalid } = changedSettings(this.summary.settings, this.settingsDraft);
    this.invalid = invalid;
    if (invalid.length) {
      this.settingsError = hot('settingsInvalid');
      return;
    }
    if (!Object.keys(changes).length) {
      this.settingsOpen = false;
      return;
    }
    this.busy = true;
    try {
      const answer = await saveSettings(changes);
      this.summary = { ...this.summary, settings: answer.settings };
      this.settingsOpen = false;
      this.flash('ok', hot('settingsSaved'));
      const [summary, register] = await Promise.all([loadSummary(), loadRegister()]);
      this.summary = summary;
      this.register = register;
    } catch (err) {
      this.settingsError = hot('settingsFailed', { error: describeError(err) });
    } finally {
      this.busy = false;
    }
  }

  // ---------------------------------------------------------------- render

  private copyText(copy: string): string {
    return hot(copy === 'customer' ? 'copyCustomer' : 'copyInstaller');
  }

  private copyLine(copy: string, lang: string): string {
    return `${this.copyText(copy)} · ${hot(lang === 'en' ? 'langEn' : 'langHe')}`;
  }

  private noteLine(): TemplateResult | typeof nothing {
    return this.note ? html`<div class="msg ${this.note.tone} note" role=${this.note.tone === 'err' ? 'alert' : 'status'} data-handover-note>${this.note.text}</div>` : nothing;
  }

  private downloadButton(s: HandoverSummary): TemplateResult {
    return html`<sw-button variant="primary" icon="download" ?disabled=${this.busy || !s.can_generate} data-handover-download @click=${() => void this.download()}>
      ${this.busy ? hot('downloading') : hot('download')}</sw-button>`;
  }

  /** REPORTS-ACCESS-2660: the compact card - the state, the last report, the copy the button gives, the button; the rest is one tap away. */
  private renderReport(s: HandoverSummary, tabbed: boolean): TemplateResult {
    const r = s.readiness, last = s.last_report;
    return html`<sw-card heading=${hot('reportTitle')} data-handover-report>
      <p class="site" data-handover-site>${s.site_name || hot('siteUnnamed')}${tabbed && !isApi() ? ` · ${hot('demo')}` : ''}</p>
      <div class="facts">
        <div class="check"><span>${hot('kState')}</span><span class="val ${r.advice_met ? 'ok' : 'warn'}" data-handover-state>${r.level_text} · ${r.score}/100</span></div>
        <div class="check"><span>${hot('kLast')}</span><span class="val" data-handover-last>${last
          ? html`${momentText(last.at).slice(0, 10)}<span class="small">${this.copyText(last.copy)}</span>`
          : html`<span class="small">${hot('lastNone')}</span>`}</span></div>
        <div class="check"><span>${hot('kCopy')}</span><span class="val" data-handover-chosen>${this.copyLine(this.copy, this.pdfLang)}</span></div>
      </div>
      <div class="dl">
        ${this.downloadButton(s)}
        <sw-button variant="ghost" aria-haspopup="dialog" data-handover-open-details @click=${() => { this.detailsOpen = true; }}>${hot('details')}</sw-button>
      </div>
      ${s.can_generate ? nothing : html`<p class="small">${hot('noGenerate')}</p>`}
    </sw-card>`;
  }

  /** What the PDF holds, the copy and the language, and what this copy prints (the card's one tap away). */
  private renderDetails(s: HandoverSummary): TemplateResult {
    const inc = copyIncludes(s.settings, this.copy);
    const r = s.readiness;
    const kpi = (label: string, value: string | number, warn = false, hook = '') => html`<div class="kpi ${warn ? 'warn' : ''}" data-handover-kpi=${hook}><span>${label}</span><b>${value}</b></div>`;
    const line = (on: boolean, onKey: HandoverKey, offKey: HandoverKey, hook: string, vars?: Record<string, number>) =>
      html`<li data-on=${on ? 'true' : 'false'} data-handover-includes=${hook}>${hot(on ? onKey : offKey, vars)}</li>`;
    return html`<sw-dialog wide ?open=${this.detailsOpen} heading=${hot('reportTitle')} subheading=${s.site_name || hot('siteUnnamed')}
        @close=${() => { this.detailsOpen = false; }} data-handover-details>
      ${this.detailsOpen ? this.noteLine() : nothing}
      <div class="kpis">
        ${kpi(hot('kRecorders'), s.counts.recorders, false, 'recorders')}${kpi(hot('kCameras'), s.counts.cameras, false, 'cameras')}
        ${kpi(hot('kOnline'), s.counts.online, false, 'online')}${kpi(hot('kOffline'), s.counts.offline, s.counts.offline > 0, 'offline')}
        ${kpi(hot('kScore'), `${r.score}/100`, !r.advice_met, 'score')}${kpi(hot('kIssues'), s.issues, s.issues > 0, 'issues')}
      </div>
      <p class="small" data-handover-advice>${hot(r.advice_met ? 'adviceMet' : 'adviceNotMet', { advice: r.advice_score })} <a href="#/system/readiness">${hot('readinessLink')}</a></p>
      ${s.counts.disabled ? html`<p class="small" data-handover-disabled>${hot('disabledNote', { n: s.counts.disabled })}</p>` : nothing}
      ${s.partial ? html`<p class="small" data-handover-partial>${hot('partialNote')}</p>` : nothing}
      <div class="choices">
        <div class="choice"><span>${hot('copyLabel')}</span>
          <sw-segmented size="sm" radio label=${hot('copyLabel')} .value=${this.copy} data-handover-copy
            .options=${[{ value: 'installer', label: hot('copyInstaller') }, { value: 'customer', label: hot('copyCustomer') }]}
            @change=${(e: CustomEvent<{ value: HandoverCopy }>) => { this.copy = e.detail.value; }}></sw-segmented></div>
        <div class="choice"><span>${hot('langLabel')}</span>
          <sw-segmented size="sm" radio label=${hot('langLabel')} .value=${this.pdfLang} data-handover-lang
            .options=${[{ value: 'he', label: hot('langHe') }, { value: 'en', label: hot('langEn') }]}
            @change=${(e: CustomEvent<{ value: HandoverLang }>) => { this.pdfLang = e.detail.value; }}></sw-segmented></div>
      </div>
      <p class="small">${hot('inThisCopy')}</p>
      <ul class="incl" data-handover-includes-list>
        ${line(inc.pictures, 'incPicturesOn', 'incPicturesOff', 'pictures')}
        ${line(inc.serials, 'incSerialOn', 'incSerialOff', 'serials')}
        ${line(inc.network, 'incNetworkOn', 'incNetworkOff', 'network')}
        ${line(inc.register, 'incRegisterOn', 'incRegisterOff', 'register', { n: s.equipment.recorded })}
        ${line(inc.issues, 'incIssuesOn', 'incIssuesOff', 'issues')}
      </ul>
      <p class="small">${s.can_generate ? hot('downloadHint') : hot('noGenerate')}</p>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" @click=${() => { this.detailsOpen = false; }}>${hot('close')}</sw-button>
        ${this.downloadButton(s)}
      </div>
    </sw-dialog>`;
  }

  private columns(canEdit: boolean, noticeDays: number): TableColumn[] {
    const cols: TableColumn<Row>[] = [
      // the shared two-line cell of sw-table (t1 over t2, each with its own ellipsis): this screen's own classes do not reach its shadow root
      { key: 'name', label: hot('colDevice'), kind: 'truncate', card: 'title', cellTitle: (d) => d.name, render: (d) => html`<span class="t1">${d.name}</span><span class="t2">${[hot(KIND_KEY[d.kind] ?? 'kindCamera'), d.model].filter(Boolean).join(' · ')}</span>` },
      { key: 'installed_on', label: hot('colInstalled'), kind: 'num', card: 'meta', render: (d) => dayText(d.installed_on) || hot('notRecorded') },
      {
        key: 'warranty_until', label: hot('colWarranty'), card: 'badge', render: (d) => {
          const st = warrantyState(d.warranty_days_left, noticeDays);
          if (st === 'none') return hot('notRecorded');
          const days = d.warranty_days_left ?? 0;
          // the date, then (ending soon / ended) a short chip on a second line: the register fits its card without a sideways scroll
          if (st === 'soon') return html`<span class="num">${dayText(d.warranty_until)}</span><br><sw-badge kind="stale" data-warranty="soon" label=${days === 0 ? hot('warrantyToday') : hot('warrantySoon', { n: days })}></sw-badge>`;
          if (st === 'ended') return html`<span class="num">${dayText(d.warranty_until)}</span><br><sw-badge kind="offline" data-warranty="ended" label=${hot('warrantyEnded')}></sw-badge>`;
          return html`<span class="num" data-warranty="ok">${dayText(d.warranty_until)}</span>`;
        },
      },
      { key: 'supplier_note', label: hot('colSupplier'), kind: 'truncate', hideBelow: 'tablet', card: 'meta', render: (d) => d.supplier_note || hot('notRecorded') },
    ];
    if (canEdit) {
      // the serial in use, and (second line) where it came from: read from the device (with its time) or typed - the typed one wins
      cols.push({
        key: 'serial', label: hot('colSerial'), kind: 'truncate', hideBelow: 'tablet', card: 'hide', cellTitle: (d) => serialInUse(d).value, render: (d) => {
          const s = serialInUse(d);
          if (s.source === 'none') return hot('notRecorded');
          // the day only here (the column stays narrow); the edit dialog says the full read time
          const from = s.source === 'typed' ? hot('serialTyped') : s.readAt ? hot('serialFromDeviceAt', { at: s.readAt.slice(0, 10) }) : hot('serialFromDevice');
          return html`<span class="t1" dir="ltr">${s.value}</span><span class="t2" data-serial-source=${s.source}>${from}</span>`;
        },
      });
      // an editor opens a row by tapping it (the phone's compact row has no button); the pencil keeps the action visible on wider screens
      cols.push({ key: 'actions', label: '', kind: 'actions', card: 'hide', render: (d) => html`<sw-button size="sm" variant="ghost" icon="edit" iconOnly label=${`${hot('edit')} · ${d.name}`} data-register-edit=${`${d.kind}:${d.device_id}`} @click=${(e: Event) => { e.stopPropagation(); this.openEdit(d); }}></sw-button>` });
    }
    // RELEASE-2640-PREGATE-FIX: the optional columns that stepped out on a narrow card (the edit dialog still shows every field)
    const out = [...(this.dropCols >= 1 ? ['supplier_note'] : []), ...(this.dropCols >= 3 ? ['serial'] : [])];
    return cols.filter((c) => !out.includes(c.key)) as unknown as TableColumn[];
  }

  private renderRegister(reg: RegisterList, tabbed: boolean): TemplateResult {
    const days = reg.warranty_notice_days;
    const rows = visibleDevices(reg.devices, this.filter, days);
    // tabbed: under the readiness tab strip; on the filled page at most what the card holds (RELEASE-2640-PREGATE-FIX, measured in fit())
    const cap = this.phone ? PHONE_ROWS : tabbed ? TAB_ROWS : ROWS_PER_PAGE;
    this.per = this.phone ? cap : Math.min(cap, this.fitRows ?? cap);
    const p = pageOf(rows, this.page, this.per);
    const soon = visibleDevices(reg.devices, 'soon', days).length;
    const count = (k: RegisterFilter) => visibleDevices(reg.devices, k, days).length;
    const opts = (['all', 'recorder', 'camera', 'station', 'soon'] as RegisterFilter[])
      .filter((k) => k === 'all' || k === this.filter || count(k) > 0)
      .map((k) => ({ value: k, label: hot(k === 'all' ? 'filterAll' : k === 'recorder' ? 'filterRecorders' : k === 'camera' ? 'filterCameras' : k === 'station' ? 'filterStations' : 'filterSoon'), count: k === 'all' ? 0 : count(k) }));
    return html`<sw-card heading=${hot('registerTitle')} subheading=${hot('registerSub')} data-handover-register>
      ${this.detailsOpen ? nothing : this.noteLine()}
      ${soon && days ? html`<div class="msg warn note" role="status" data-handover-soon>${hot('soonNote', { n: soon, days })}</div>` : nothing}
      ${reg.devices.length ? html`<sw-segmented class="filters" size="sm" label=${hot('registerTitle')} .value=${this.filter} .options=${opts} data-register-filter
          @change=${(e: CustomEvent<{ value: RegisterFilter }>) => { this.filter = e.detail.value; this.page = 1; }}></sw-segmented>` : nothing}
      ${p.rows.length
        ? html`<sw-table dense .columns=${this.columns(reg.can_edit, days)} .rows=${p.rows as Row[]} rowKey="device_id" ?static-rows=${!reg.can_edit}
            .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-register-row': `${String(r.kind)}:${String(r.device_id)}` })}
            @row-select=${(e: CustomEvent<{ row: Row }>) => { if (reg.can_edit) this.openEdit(e.detail.row); }}></sw-table>`
        : html`<sw-state-panel icon="check" compact bare state="empty" heading=${hot('registerEmpty')} data-register-empty></sw-state-panel>`}
      <div class="foot">
        <p class="small">${reg.can_edit ? hot('privacyNote') : hot('readOnlyNote')}</p>
        ${p.pages > 1 ? html`<sw-pager data-register-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
      </div>
    </sw-card>`;
  }

  /** The edit dialog's serial hint: what the device reported (and when) - the field is the typed override, empty = the device's. */
  private serialHint(d: RegisterDevice | null): string {
    if (!d?.device_serial) return hot('fSerialHint');
    return hot('fSerialDeviceHint', { serial: d.device_serial, at: serialInUse(d).readAt || hot('notRecorded') });
  }

  private renderEditDialog(): TemplateResult {
    const d = this.editing;
    const input = (key: keyof RegisterDraft, type: string, max: number) => html`<input type=${type} .value=${this.draft[key]} maxlength=${max} data-register-field=${key}
      dir=${type === 'date' || key === 'serial' ? 'ltr' : 'auto'} @input=${(e: Event) => this.setDraft(key, (e.target as HTMLInputElement).value)} />`;
    return html`<sw-dialog ?open=${!!d} heading=${hot('editTitle')} subheading=${d ? `${d.name} · ${hot(KIND_KEY[d.kind] ?? 'kindCamera')}` : ''} ?locked=${this.busy}
        @close=${() => { this.editing = null; }} data-register-dialog>
      <div class="form">
        <div class="two">
          <sw-field label=${hot('fInstalled')}>${input('installed_on', 'date', 10)}</sw-field>
          <sw-field label=${hot('fWarranty')}>${input('warranty_until', 'date', 10)}</sw-field>
        </div>
        <sw-field label=${hot('fSupplier')} hint=${hot('fSupplierHint')}>${input('supplier_note', 'text', 200)}</sw-field>
        <sw-field label=${hot('fSerial')} hint=${this.serialHint(d)}>${input('serial', 'text', 64)}</sw-field>
        ${this.editError ? html`<p class="err" role="alert" data-register-error>${this.editError}</p>` : nothing}
      </div>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" ?disabled=${this.busy} data-register-clear @click=${() => void this.saveEdit(true)}>${hot('clearAll')}</sw-button>
        <sw-button variant="ghost" @click=${() => { this.editing = null; }}>${hot('cancel')}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy} data-register-save @click=${() => void this.saveEdit()}>${this.busy ? hot('saving') : hot('save')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderSettingsDialog(): TemplateResult {
    const set = (key: string, value: boolean | number | string) => { this.settingsDraft = { ...this.settingsDraft, [key]: value }; this.settingsError = ''; };
    return html`<sw-dialog ?open=${this.settingsOpen} wide heading=${hot('settings')} subheading=${hot('settingsSub')} ?locked=${this.busy}
        @close=${() => { this.settingsOpen = false; }} data-handover-settings>
      <div class="form">
        ${SETTING_FIELDS.map((f) => {
          const label = hot(SETTING_KEY[f.key]);
          const bad = this.invalid.includes(f.key);
          if (f.type === 'bool') {
            return html`<div class="sw-row"><span>${label}</span><sw-toggle size="sm" labelHidden label=${label} .checked=${this.settingsDraft[f.key] === true}
              data-handover-setting=${f.key} @change=${(e: Event) => set(f.key, toggled(e))}></sw-toggle></div>`;
          }
          if (f.type === 'num') {
            return html`<sw-field label=${label} unit=${hot(f.unit)} hint=${f.key === 'handover.warranty_notice_days' ? hot('sWarrantyHint') : ''}>
              <input inputmode="numeric" dir="ltr" .value=${String(this.settingsDraft[f.key] ?? '')} aria-invalid=${bad ? 'true' : 'false'} data-handover-setting=${f.key}
                @input=${(e: Event) => { const raw = (e.target as HTMLInputElement).value.trim(); set(f.key, /^\d+$/.test(raw) ? Number(raw) : raw); }} /></sw-field>`;
          }
          return html`<sw-field label=${label} hint=${hot('sSiteNameHint')}><input type="text" maxlength=${f.max} .value=${String(this.settingsDraft[f.key] ?? '')}
            aria-invalid=${bad ? 'true' : 'false'} data-handover-setting=${f.key} @input=${(e: Event) => set(f.key, (e.target as HTMLInputElement).value)} /></sw-field>`;
        })}
        <p class="small">${hot('privacyNote')}</p>
        ${this.settingsError ? html`<p class="err" role="alert" data-handover-settings-error>${this.settingsError}</p>` : nothing}
      </div>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" @click=${() => { this.settingsOpen = false; }}>${hot('cancel')}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy} data-handover-settings-save @click=${() => void this.saveSettingsDraft()}>${this.busy ? hot('saving') : hot('save')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  render(): TemplateResult {
    // SITE-HANDOVER-TABS-2640 (lead decision 13.12, owner rule 402): the second tab of הגדרות › מוכנות ומסירה (`#/system/readiness?tab=handover`)
    const offered = readinessTabsOffered();
    const heading = readinessHeading(offered, hot('title'));
    const tabs = readinessTabStrip('handover', offered, this.phone); // the screen's own phone flag (its register rows) gives the short labels
    // with the strip the header is the row's: no crumbs line (the readiness page has none) and no description line (as the calendars
    // row; the report card lists what the document holds, the demo marker moves to its site line) - with TAB_ROWS the page fits 1440x900
    const tabbed = offered.length > 1;
    const crumbs = tabbed ? '' : tr('הגדרות');
    if (this.loadState === 'loading') {
      return html`<sw-page crumbs=${crumbs} heading=${heading} subheading=${tabbed ? '' : hot('sub')} data-handover data-state="loading">${tabs}
        <sw-state-panel state="loading" heading=${hot('loading')}></sw-state-panel></sw-page>`;
    }
    if (this.loadState !== 'ready' || !this.summary || !this.register) {
      const forbidden = this.loadState === 'forbidden';
      return html`<sw-page crumbs=${crumbs} heading=${heading} data-handover data-state=${this.loadState}>${tabs}
        <sw-state-panel icon="list" state=${forbidden ? 'forbidden' : 'error'} heading=${forbidden ? hot('forbiddenTitle') : hot('errorTitle')}
          hint=${forbidden ? hot('forbiddenHint') : hot('errorHint')} actionLabel=${forbidden ? '' : hot('retry')} @action=${() => { this.loadState = 'loading'; void this.load(); }}></sw-state-panel></sw-page>`;
    }
    const s = this.summary;
    const sub = tabbed ? '' : `${hot('sub')}${isApi() ? '' : ` · ${hot('demo')}`}`;
    return html`<sw-page wide crumbs=${crumbs} heading=${heading} subheading=${sub} data-handover data-state="ready">
      ${s.can_configure ? html`<span slot="actions"><sw-button icon="wrench" data-handover-open-settings @click=${() => this.openSettings()}>${hot('settings')}</sw-button></span>` : nothing}
      ${tabs}
      <div class="layout" ?data-tight=${this.dropCols >= 2}>${this.renderReport(s, tabbed)}${this.renderRegister(this.register, tabbed)}</div>
      ${this.renderDetails(s)}${this.renderEditDialog()}${s.can_configure ? this.renderSettingsDialog() : nothing}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-handover': SystemHandover;
  }
}
