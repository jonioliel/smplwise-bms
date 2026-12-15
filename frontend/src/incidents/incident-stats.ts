import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import { ApiError, describeError } from '../api/client';
import { Latest } from '../api/latest';
import { dateInputLang, dayMonthText, dayText } from '../api/day-format';
import { MAX_DAYS, durText, pageOf, rangeProblem } from '../api/viewing-report';
import { LongListsController, perPageFor } from '../api/long-lists';
import {
  STATS_PRESETS, loadStats, lookReason, statsPerPage, statsPresetOf, statsRange, statsToday, toLookAt,
  type IncidentStats, type StatsArea, type StatsCounts, type StatsDetector, type StatsHandler, type StatsPreset, type StatsQuery, type StatsSpan, type StatsTab,
} from '../api/incident-stats';
import { docLang } from '../i18n/core';
import { ist, type StatsKey } from '../i18n/incident-stats';
import { RowFit, roomBetween } from './row-fit';

type Row = Record<string, unknown>;
const WIDE = 1200;
const PRESET_KEY: Record<StatsPreset, StatsKey> = { '7': 'p7', '30': 'p30', '90': 'p90', custom: 'pCustom' };
const SHORT_WARN = { wasOff: 'wasOffShort', autoOff: 'autoOffShort' } as const satisfies Record<string, StatsKey>;

/**
 * ALARM-STATS-2670 stage 3: the statistics of the live incidents - the third view of the incidents page (screens/investigate-incidents,
 * `#/investigate/incidents?view=stats`, while the alarm procedure is on). GET /incident-stats answers it for the reader's floors.
 *  - the question: the period (7 / 30 / 90 days or a range of local days in the installation's zone) and a place;
 *  - the answer in one line: which detector somebody should look at and why - or that there is not enough to say;
 *  - the figures, then one table at a time: by detector, by place, over time, by operator (only when the server sent the operators: for
 *    whoever manages people) - pages, never a scroll; with the long lists set to scroll (`ui.long_lists`, PAGING-SETTING-2439) every row
 *    is drawn and the table scrolls inside its panel, the page itself still does not;
 *  - the foot: since when there is data and classes, and what makes the numbers partial. What was not measured says so; it is never a 0.
 */
@customElement('incident-stats')
export class IncidentStatsView extends LitElement {
  @property({ type: Boolean }) phone = false;
  @state() private loadState: 'loading' | 'ready' | 'forbidden' | 'error' = 'loading';
  @state() private report: IncidentStats | null = null;
  @state() private q: StatsQuery = { from: '', to: '', area: '' };
  @state() private preset: StatsPreset = '30';
  @state() private draft = { from: '', to: '' };
  @state() private note = '';
  @state() private tab: StatsTab = 'detectors';
  @state() private page = 1;
  @state() private reading = false;
  @state() private height = typeof window === 'undefined' ? 900 : window.innerHeight;
  /** Room for the two last columns of the detectors' table (tests, the last alarm). */
  @state() private wide = typeof window === 'undefined' || window.innerWidth >= WIDE;
  /** The rows a page of the table holds, measured after the layout (the advice, the figures and the foot wrap to what their words need). */
  private readonly fit = new RowFit(this, {
    on: () => this.lists.paged,
    box: () => this.renderRoot.querySelector<HTMLElement>('.body'),
    rows: () => [...(this.tableEl()?.shadowRoot?.querySelectorAll<HTMLElement>('tbody tr') ?? [])],
    page: () => this.page,
    setPage: (p) => (this.page = p),
    ready: () => (this.tableEl() as (HTMLElement & { updateComplete?: Promise<unknown> }) | null)?.updateComplete,
    room: () => {
      const body = this.renderRoot.querySelector<HTMLElement>('.body');
      return roomBetween(this.tableEl(), body?.querySelector('.tail'), body ? parseFloat(getComputedStyle(body).rowGap) || 0 : 0);
    },
  });
  /** The installation's `ui.long_lists`: pages (the default), or every row with the table scrolling inside its panel. */
  private readonly lists = new LongListsController(this, () => { this.page = 1; this.fit.reset(); });
  private readonly reads = new Latest();
  private readonly onResize = () => { this.height = window.innerHeight; this.wide = window.innerWidth >= WIDE; };

  static styles = css`
    :host { flex: 1; min-block-size: 0; min-inline-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); padding: 0 var(--sw-s-4) var(--sw-s-2); }
    :host > sw-state-panel { flex: 1; min-block-size: 0; }
    .bar, .head, .tail { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); flex: none; }
    .bar sw-field { inline-size: calc(var(--sw-s-10) * 3.4); }
    .note { margin: 0; color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .advice { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text-2); font-size: var(--sw-fs-md); line-height: 1.4; }
    .advice[data-state='look'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .advice[data-state='fine'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .advice sw-icon { flex: none; }
    .advice p { margin: 0; min-inline-size: 0; overflow-wrap: anywhere; }
    .advice b { display: inline-block; max-inline-size: 20vw; overflow: hidden; font-weight: var(--sw-fw-bold); text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
    .figs { flex: none; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .fig { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: 'label label' 'value detail'; align-items: baseline; column-gap: var(--sw-s-2); min-inline-size: 0; padding: var(--sw-s-1) var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); }
    .fig span { grid-area: label; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .fig b { grid-area: value; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; white-space: nowrap; }
    .fig b.no { color: var(--sw-text-3); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); direction: inherit; }
    .fig small { grid-area: detail; min-inline-size: 0; overflow: hidden; color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; text-overflow: ellipsis; }
    .body { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); transition: opacity 160ms ease-out; }
    .body[aria-busy='true'] { opacity: 0.6; }
    sw-table { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-cell-pad: var(--sw-s-1h) var(--sw-s-2); --_cut: 34vw; }
    sw-table[data-stats-table='detectors'] { --_cut: 16vw; }
    /* a name is cut at its own reading end (dir auto); the cell's tooltip has it whole */
    sw-table::part(st-cut) { display: inline-block; max-inline-size: var(--_cut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
    /* PAGING-SETTING-2439: the long lists scroll - every row, the table scrolls inside the panel, the page does not */
    :host([data-long-lists='scroll']) .body sw-table { flex: 0 1 auto; min-block-size: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
    .tail { justify-content: space-between; margin-block-start: auto; }
    .small { flex: 1; min-inline-size: 0; margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); line-height: 1.4; }
    .small .warn { color: var(--sw-warning-text); }
    @media (max-width: 63.9375em) {
      .figs { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      /* the tablet: the place steps out, the name keeps room for six English headers beside it (768 px) */
      sw-table[data-stats-table='detectors'] { --_cut: 26vw; }
    }
    /* the phone: the two choices share a row, the figures are one wrapping line, a table of a few short columns */
    @media (max-width: 47.9375em) {
      :host { gap: var(--sw-s-1h); padding: 0 var(--sw-s-3) var(--sw-s-2); }
      .bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .bar sw-field { inline-size: auto; min-inline-size: 0; }
      .advice { padding: var(--sw-s-1h) var(--sw-s-2); font-size: var(--sw-fs-sm); }
      .figs { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); }
      .fig { display: flex; flex-direction: row-reverse; justify-content: flex-end; gap: var(--sw-s-1); padding: 0; border: 0; }
      .fig b { font-size: var(--sw-fs-sm); }
      .fig small, .small .base { display: none; }
      .advice b { max-inline-size: 44vw; }
      sw-table { --sw-table-cell-pad: var(--sw-s-1h) var(--sw-s-1); }
      sw-table, sw-table[data-stats-table='detectors'] { --_cut: 34vw; }
      /* a long English header ("Responded first") may take two lines rather than push the table past a 375 px phone; it stays on one
         line wherever it fits */
      sw-table::part(head) { white-space: normal; }
    }
    @media (prefers-reduced-motion: reduce) { .body { transition: none; } }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('resize', this.onResize);
    void this.load(this.q);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.onResize);
    this.reads.cancel();
  }

  // ---------------------------------------------------------------- the page holds what fits

  protected willUpdate(changed: PropertyValues): void {
    // whatever changes the height of the lines around the table measures again from the guess
    if (['height', 'wide', 'phone', 'tab', 'preset', 'report', 'note', 'loadState'].some((k) => changed.has(k))) this.fit.reset();
  }

  private tableEl(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.body sw-table');
  }

  // ---------------------------------------------------------------- the question

  /** One read; the newest question wins. The first one asks without a period (the server's default) and keeps the days it answered with. */
  private async load(q: StatsQuery): Promise<void> {
    const current = this.reads.begin();
    this.reading = true;
    try {
      const r = await loadStats(q);
      if (!current()) return;
      this.report = r;
      this.q = { from: r.period.from, to: r.period.to, area: q.area };
      this.draft = { from: r.period.from, to: r.period.to };
      if (this.preset !== 'custom') this.preset = statsPresetOf(r.period.from, r.period.to, this.today());
      if (this.tab === 'people' && !r.handlers) this.tab = 'detectors';
      this.loadState = 'ready';
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && (err.status === 422 || err.status === 429) && this.report) {
        // a question the server refused (or asked to wait with: review L2): the last answer stays, the server's words say why
        this.note = describeError(err);
        if (this.preset !== 'custom') this.preset = statsPresetOf(this.q.from, this.q.to, this.today());
      } else this.loadState = err instanceof ApiError && err.status === 403 ? 'forbidden' : 'error';
    } finally {
      if (current()) this.reading = false;
    }
  }

  /** The installation zone's day now (the zone of the last answer; every caller runs after the first one). */
  private today(): string {
    return statsToday(this.report, new Date());
  }

  private ask(change: Partial<StatsQuery>): void {
    this.note = '';
    this.page = 1;
    void this.load({ ...this.q, ...change });
  }

  private choosePreset(p: StatsPreset): void {
    this.preset = p;
    this.note = '';
    if (p !== 'custom') this.ask(statsRange(p, this.today()));
  }

  private chooseDay(which: 'from' | 'to', value: string): void {
    this.draft = { ...this.draft, [which]: value };
    const problem = rangeProblem(this.draft.from, this.draft.to, this.today());
    if (!problem) this.ask(this.draft);
    else this.note = ist(({ order: 'errOrder', future: 'errFuture', long: 'errLong', date: 'errDate' } as const)[problem], { days: MAX_DAYS });
  }

  private renderFilters(r: IncidentStats): TemplateResult {
    const presets = STATS_PRESETS.map((value) => ({ value, label: ist(PRESET_KEY[value]), attrs: { 'data-stats-preset': value } }));
    const day = (which: 'from' | 'to') => html`<sw-field><input type="date" lang=${dateInputLang()} data-ltr aria-label=${ist(which === 'from' ? 'fromDay' : 'toDay')} max=${this.today()}
      .value=${this.draft[which]} data-stats-day=${which} @change=${(e: Event) => this.chooseDay(which, (e.target as HTMLInputElement).value)} /></sw-field>`;
    return html`<div class="bar" data-stats-filters>
      ${this.phone
        ? html`<sw-field><select aria-label=${ist('period')} data-stats-period .value=${live(this.preset)} @change=${(e: Event) => this.choosePreset((e.target as HTMLSelectElement).value as StatsPreset)}>
            ${presets.map((p) => html`<option value=${p.value} ?selected=${p.value === this.preset}>${p.label}</option>`)}</select></sw-field>`
        : html`<sw-segmented size="sm" radio label=${ist('period')} .value=${this.preset} .options=${presets} data-stats-period
            @change=${(e: CustomEvent<{ value: StatsPreset }>) => this.choosePreset(e.detail.value)}></sw-segmented>`}
      <sw-field><select aria-label=${ist('place')} data-stats-area .value=${live(this.q.area)} @change=${(e: Event) => this.ask({ area: (e.target as HTMLSelectElement).value })}>
        <option value="" ?selected=${!this.q.area}>${ist('allPlaces')}</option>
        ${r.options.areas.map((a) => html`<option value=${a.id} ?selected=${a.id === this.q.area}>${'  '.repeat(a.level)}${a.name}</option>`)}
      </select></sw-field>
      ${this.preset === 'custom' ? [day('from'), day('to')] : nothing}
    </div>`;
  }

  // ---------------------------------------------------------------- the answer

  private renderAdvice(r: IncidentStats): TemplateResult {
    const list = toLookAt(r);
    const first = list[0];
    if (!first) {
      const key = !r.totals?.incidents ? 'nothing' : r.advice.state === 'fine' ? 'fine' : 'notEnough';
      return html`<div class="advice" data-state=${key === 'fine' ? 'fine' : 'none'} data-stats-advice=${key}><sw-icon name=${key === 'fine' ? 'check' : 'info'} size=${18}></sw-icon><p>${ist(key, { min: r.rule.min })}</p></div>`;
    }
    const why = (d: StatsDetector) => {
      const w = lookReason(d.counts);
      return ist(w.key, { n: w.n, of: w.of });
    };
    const shown = this.phone ? [first] : list;
    const more = r.detectors.filter((d) => d.look).length - shown.length;
    return html`<div class="advice" data-state="look" data-stats-advice="look"><sw-icon name="warning" size=${18}></sw-icon>
      <p>${ist('look')} ${shown.map((d, i) => html`${i ? ' · ' : ''}<b dir="auto">${d.name}</b> (${why(d)})`)}${more > 0 ? ` ${ist('lookMore', { n: more })}` : ''}</p></div>`;
  }

  private renderFigures(r: IncidentStats): TemplateResult {
    const t = r.totals;
    const fig = (hook: string, label: string, value: string | number | null, detail = '') => html`<div class="fig" data-stats-fig=${hook}><span>${label}</span>
      <b class=${value === null ? 'no' : ''}>${value ?? ist('none')}</b>${detail ? html`<small title=${detail}>${detail}</small>` : nothing}</div>`;
    const time = (hook: string, label: string, s: number | null | undefined, n: number, extra = '') =>
      fig(hook, label, s === null || s === undefined ? null : durText(s), [n ? ist('dMeasured', { n }) : '', extra].filter(Boolean).join(' · '));
    return html`<div class="figs" data-stats-figures>
      ${fig('incidents', ist('kIncidents'), t ? t.incidents : null, t?.open ? ist('dOpen', { n: t.open }) : '')}
      ${fig('false', ist('kFalse'), t && t.rated ? t.false_alarm : null, t && t.false_share !== null ? ist('dShare', { share: t.false_share }) : '')}
      ${time('seen', ist(this.phone ? 'cSeen' : 'kSeen'), t?.seen_s, t?.seen_n ?? 0, t?.unseen ? ist('dUnseen', { n: t.unseen }) : '')}
      ${time('close', ist(this.phone ? 'cClose' : 'kClose'), t?.close_s, t?.close_n ?? 0)}
      ${fig('unclassified', ist('kUnclassified'), t ? t.unclassified : null)}
    </div>`;
  }

  // ---------------------------------------------------------------- the tables

  /** A local day; `short` without its year (the phone's table over time: the period above says the year, the cell's title has it). */
  private day(d: string, short = false): string {
    const o = { timeZone: 'UTC', lang: docLang(['en']) };
    return short ? dayMonthText(`${d}T12:00:00Z`, o) : dayText(`${d}T12:00:00Z`, o);
  }

  private spanText(s: StatsSpan, short = false): string {
    const days = s.from === s.to ? this.day(s.from, short) : `${this.day(s.from, short)} – ${this.day(s.to, short)}`;
    return s.measured === 'part' ? `${days} ${ist('partly')}` : days;
  }

  /** The columns of a table of counts: what it is about, then the figures; `counts` null = nothing was recorded then, and it says so. */
  private countColumns<T extends { counts: StatsCounts | null }>(first: TableColumn<T>[]): TableColumn<T>[] {
    const n = (key: string, label: StatsKey, value: (c: StatsCounts) => string | number | null, hideBelow?: 'phone' | 'tablet'): TableColumn<T> =>
      ({ key, label: ist(label), kind: 'num', hideBelow, render: (r) => html`<span class="num">${r.counts ? value(r.counts) ?? '–' : key === 'incidents' ? ist('notMeasured') : '–'}</span>` });
    const share = (c: StatsCounts) => (c.false_share === null ? null : `${c.false_share}%`);
    if (this.tab === 'detectors') {
      return [...first, n('incidents', 'cIncidents', (c) => c.incidents), n('false', 'cFalse', (c) => c.false_alarm), n('fault', 'cFault', (c) => c.technical_fault, 'phone'),
        n('real', 'cReal', (c) => c.real, 'phone'), ...(this.wide ? [n('test', 'cTest', (c) => c.test)] : []), n('share', 'cShare', share),
        ...(this.wide ? [n('last', 'cLast', (c) => (c.last_at ? dayText(c.last_at, { timeZone: this.report?.period.zone, lang: docLang(['en']) }) : null))] : [])];
    }
    return [...first, n('incidents', 'cIncidents', (c) => c.incidents), n('false', 'cFalse', (c) => c.false_alarm), n('share', 'cShare', share, 'phone'),
      n('seen', 'cSeen', (c) => (c.seen_s === null ? null : durText(c.seen_s))), n('close', 'cClose', (c) => (c.close_s === null ? null : durText(c.close_s)), 'phone')];
  }

  private table(r: IncidentStats): { key: string; columns: TableColumn[]; rows: Row[]; empty: StatsKey } {
    const cut = (text: string) => html`<span part="st-cut" dir="auto">${text}</span>`;
    const out = (key: string, columns: unknown, rows: unknown, empty: StatsKey = 'empty') => ({ key, columns: columns as TableColumn[], rows: rows as Row[], empty });
    if (this.tab === 'people') {
      const n = (key: string, label: StatsKey, hideBelow?: 'phone'): TableColumn<StatsHandler> => ({ key, label: ist(label), kind: 'num', hideBelow, render: (h) => {
        const v = h[key as keyof StatsHandler] as number | null;
        return html`<span class="num">${key.endsWith('_s') ? (v === null ? '–' : durText(v)) : v}</span>`;
      } });
      const name = (h: StatsHandler) => `${h.name || ist('unknownPerson')}${h.active ? '' : ` ${ist('inactive')}`}`;
      return out('user_id', [{ key: 'name', label: ist('cPerson'), cellTitle: name, render: (h: StatsHandler) => cut(name(h)) }, n('first', 'cFirst'), n('first_s', 'cSeen', 'phone'),
        n('assigned', 'cAssigned'), n('closed', 'cClosed'), n('close_s', 'cClose', 'phone')], r.handlers ?? []);
    }
    if (this.tab === 'areas') {
      const name = (a: StatsArea) => a.name ?? ist('noPlace');
      return out('floor_id', this.countColumns<StatsArea>([{ key: 'name', label: ist('cPlace'), cellTitle: name, render: (a) => cut(name(a)) }]), r.areas);
    }
    if (this.tab === 'time') {
      return out('from', this.countColumns<StatsSpan>([{ key: 'from', label: ist('cPeriod'), cellTitle: (s) => this.spanText(s),
        render: (s) => html`<span class="num">${this.spanText(s, this.phone)}</span>` }]), r.spans);
    }
    const name = (d: StatsDetector) => `${d.name}${d.removed ? ` ${ist('removed')}` : ''}`;
    const where = (d: StatsDetector) => (d.kind === 'panel' ? ist('kindPanel') : d.place ?? ist('noPlace'));
    return out('key', this.countColumns<StatsDetector>([
      { key: 'name', label: ist('cDetector'), cellTitle: (d) => `${name(d)} · ${where(d)}${d.look ? ` · ${ist('lookChip')}` : ''}`,
        render: (d) => html`${this.phone && d.look ? html`<span class="chip" data-tone="warn" role="img" aria-label=${ist('lookChip')} data-stats-look></span> ` : nothing}${cut(name(d))}` },
      { key: 'place', label: ist('cPlace'), hideBelow: 'tablet', cellTitle: where, render: (d) => cut(where(d)) },
      { key: 'look', label: ist('cState'), kind: 'status', hideBelow: 'phone', render: (d) => (d.look ? html`<span class="chip" data-tone="warn" data-stats-look>${ist('lookChip')}</span>` : '') },
    ]), r.detectors, 'emptyDetectors');
  }

  private renderFoot(r: IncidentStats): TemplateResult {
    const d = r.data;
    const day = (at: string) => dayText(at, { timeZone: r.period.zone, lang: docLang(['en']) });
    // the phone: the short words of what makes the numbers partial (the title has the whole sentence), no classes line
    const warn = [d.off.length ? 'wasOff' : '', d.auto_open ? '' : 'autoOff'].filter((k): k is 'wasOff' | 'autoOff' => !!k);
    const about = this.tab === 'people' ? [ist('peopleNote')] : this.tab === 'time' ? [ist('timeNote')]
      : this.tab === 'detectors' ? [ist('rule', { min: r.rule.min, share: r.rule.share }), r.no_detector ? ist('noDetector', { n: r.no_detector }) : ''] : [];
    return html`<p class="small" data-stats-foot>
      <span class=${d.measured === 'full' ? '' : 'warn'} data-stats-since>${d.incidents_from ? ist('since', { day: day(d.incidents_from) }) : ist('sinceNever')}</span>
      ${this.phone ? nothing : html` · <span>${d.classified_from ? ist('classes', { day: day(d.classified_from) }) : ist('classesNever')}</span>`}
      ${warn.map((w) => html` · <span class="warn" title=${this.phone ? ist(w) : nothing} data-stats-warn>${ist(this.phone ? SHORT_WARN[w] : w)}</span>`)}
      ${about.filter(Boolean).map((w) => html`<span class="base"> · ${w}</span>`)}
    </p>`;
  }

  private renderBody(r: IncidentStats): TemplateResult {
    const t = this.table(r);
    const p = pageOf(t.rows, this.page, perPageFor(this.lists.paged, this.fit.take(statsPerPage(this.height, this.phone, this.preset === 'custom')), t.rows.length));
    const tabs = [{ value: 'detectors', label: ist('tDetectors') }, { value: 'areas', label: ist('tAreas') }, { value: 'time', label: ist('tTime') }, ...(r.handlers ? [{ value: 'people', label: ist('tPeople') }] : [])]
      .map((o) => ({ ...o, attrs: { 'data-stats-tab': o.value } }));
    return html`<div class="body" aria-busy=${this.reading ? 'true' : 'false'}>
      <div class="head"><sw-segmented size="sm" label=${ist('tabs')} .value=${this.tab} .options=${tabs}
        @change=${(e: CustomEvent<{ value: StatsTab }>) => { this.tab = e.detail.value; this.page = 1; }}></sw-segmented></div>
      ${t.rows.length ? html`<sw-table bare keep-columns static-rows .columns=${t.columns} .rows=${p.rows} rowKey=${t.key} data-stats-table=${this.tab}
          .rowAttrs=${(row: Row) => ({ 'data-stats-row': String(row[t.key] ?? ''), ...(row.measured ? { 'data-measured': String(row.measured) } : {}) })}></sw-table>`
        : html`<sw-state-panel icon="list" state="empty" compact quiet heading=${ist(t.empty)} data-stats-empty></sw-state-panel>`}
      <div class="tail">${this.renderFoot(r)}
        ${p.pages > 1 ? html`<sw-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : nothing}</div>
    </div>`;
  }

  render() {
    const r = this.report;
    if (this.loadState === 'error' || this.loadState === 'forbidden') {
      const no = this.loadState === 'forbidden';
      return html`<sw-state-panel icon="list" state=${no ? 'forbidden' : 'error'} heading=${ist(no ? 'forbiddenTitle' : 'errorTitle')} hint=${no ? '' : ist('errorHint')} actionLabel=${no ? '' : ist('retry')}
        data-stats-state=${this.loadState} @action=${() => { this.loadState = 'loading'; void this.load(this.q); }}></sw-state-panel>`;
    }
    if (!r || this.loadState === 'loading') return html`<sw-state-panel state="loading" heading=${ist('loading')} data-stats-state="loading"></sw-state-panel>`;
    return html`${this.renderFilters(r)}
      ${this.note ? html`<p class="note" role="alert" data-stats-note>${this.note}</p>` : nothing}
      ${this.renderAdvice(r)}${this.renderFigures(r)}${this.renderBody(r)}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'incident-stats': IncidentStatsView;
  }
}
