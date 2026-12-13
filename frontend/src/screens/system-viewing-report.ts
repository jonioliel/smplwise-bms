import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-chip';
import '../components/sw-field';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import type { StateKind } from '../components/sw-badge';
import { ApiError, describeError } from '../api/client';
import { Latest } from '../api/latest';
import { isApi } from '../api/session';
import { dateInputLang, dayMonthTimeText, dayText, dayTimeText, timeText } from '../api/day-format';
import {
  KINDS, MAX_DAYS, ROWS_PER_PAGE, csvViewOf, downloadReport, durText, filtered, loadReport, pageOf, phoneRows, presetOf, presetRange, rangeProblem, toggleKind, zoneDay,
  type DocLang, type Preset, type ViewingCamera, type ViewingKind, type ViewingLine, type ViewingQuery, type ViewingReport, type ViewingTab, type ViewingUser,
} from '../api/viewing-report';
import { vrt, type ViewingKey } from '../i18n/viewing-report';
import { docLang } from '../i18n/core';
import { settingsStyles } from '../styles/settings';
import { SkinController } from '../design/skin';

const KIND_BADGE: Record<string, StateKind> = { live: 'live', playback: 'recorded', export: 'neutral', refused: 'error' };
const KIND_CHIP: Record<ViewingKind, ViewingKey> = { live: 'fLive', playback: 'fPlayback', export: 'fExport', refused: 'fRefused' };
const REFUSED_KEY: Record<string, ViewingKey> = { 'video.live': 'refusedLive', 'video.playback': 'refusedPlayback', 'video.export': 'refusedExport' };
const EXPORT_KEY: Record<string, ViewingKey> = { create: 'create', download: 'download', delete: 'delete', cancel: 'cancel' };
const ALL: ViewingQuery = { from: '', to: '', user: '', camera: '', area: '', kinds: KINDS };
type Row = Record<string, unknown>;

/**
 * VIEWING-REPORT-2640: הגדרות › יומן אודיט › דוח צפייה (`#/system/audit/viewing`) - who watched which camera, when, for how long, live or
 * recorded, and what was exported, read from the audit log (GET /reports/viewing; audit.read at the installation, system administrators).
 *  - the filters: the period (today / 7 / 30 days / a range of local days in the installation's zone), a person, a camera, a place and the
 *    kinds (live, recordings, exports, refusals); each change is one read (and one audit row on the server);
 *  - the figures: views, watching time (one person's overlapping windows on one camera count once, live and recorded alike), people,
 *    cameras (the same counts as the two tabs: the server's one rule), exports, refusals;
 *  - one card, three tabs: by person, by camera, every view - 8 rows a page (4 on a phone, 3 while it shows a range of days), no scrolling list; a person's or a camera's
 *    row opens its views;
 *  - CSV of the table on screen and the printable PDF (both audited on the server).
 *  "Today" is the installation zone's day of the browser's clock, checked every minute: past midnight a rolling period (today / 7 / 30
 *  days) reads again, so the screen never offers yesterday as today.
 */
@customElement('system-viewing-report')
export class SystemViewingReport extends LitElement {
  readonly skin = new SkinController(this);
  @state() private loadState: 'loading' | 'ready' | 'forbidden' | 'error' = 'loading';
  @state() private report: ViewingReport | null = null;
  @state() private q: ViewingQuery = ALL;
  @state() private preset: Preset = '7';
  @state() private draft = { from: '', to: '' };
  @state() private rangeError = '';
  @state() private tab: ViewingTab = 'people';
  @state() private page = 1;
  @state() private reading = false;
  @state() private fileBusy: '' | 'csv' | 'pdf' = '';
  @state() private note = '';
  @state() private phone = false;
  private reads = new Latest();
  private mq: MediaQueryList | null = null;
  private dayTimer: ReturnType<typeof setInterval> | undefined;
  private shownDay = '';
  private readonly onMq = () => { this.phone = !!this.mq?.matches; };

  static styles = [settingsStyles, css`
    :host {
      display: block;
    }
    .bar {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
    }
    .bar sw-field,
    .bar sw-field.day {
      inline-size: calc(var(--sw-s-10) * 3.4);
    }
    sw-table::part(vr-cut) {
      display: inline-block;
      vertical-align: bottom;
      max-inline-size: var(--sw-table-trunc, 260px);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .kinds {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1);
    }
    /* in the gap under the filters: a refused range moves nothing (the report keeps its place and still fits the screen) */
    .range-err {
      position: absolute;
      inset-block-start: calc(100% + 2px);
      inset-inline-start: 0;
      margin: 0;
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
    }
    .figs {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
    }
    .fig {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas: 'label label' 'value detail';
      align-items: baseline;
      column-gap: var(--sw-s-2);
      min-inline-size: 0;
      padding: var(--sw-s-1) var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .fig span {
      grid-area: label;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .fig b {
      grid-area: value;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      text-align: start;
    }
    .fig small {
      grid-area: detail;
      overflow: hidden;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .fig.warn b {
      color: var(--sw-warning-text);
    }
    .report {
      transition: opacity 160ms ease-out;
    }
    .report[aria-busy='true'] {
      opacity: 0.6;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
    }
    sw-table {
      --sw-table-trunc: calc(var(--sw-s-10) * 5);
    }
    .tail {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-1);
    }
    .tail sw-pager {
      margin: 0;
    }
    .small {
      margin: 0;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .small {
      flex: 1;
      min-inline-size: 0;
    }
    .small .warn {
      color: var(--sw-warning-text);
    }
    .note {
      margin: 0 0 var(--sw-s-2);
    }
    @media (max-width: 74.9375em) {
      .figs {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    /* the phone: the four choices two to a row, four figures on one line (people and cameras are the tabs' counts), a one-line grid of
       three or four short columns, the pager without the foot line - the report fits the screen above the bottom bar */
    @media (max-width: 47.9375em) {
      .bar {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .bar sw-field,
      .bar sw-field.day {
        inline-size: auto;
        min-inline-size: 0;
      }
      .bar,
      .figs {
        margin: 0;
      }
      .figs {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-3);
      }
      .fig.dup,
      .fig small,
      .small .base {
        display: none;
      }
      .fig {
        display: flex;
        flex-direction: row-reverse;
        justify-content: flex-end;
        align-items: baseline;
        gap: var(--sw-s-1);
        padding: 0;
        border: 0;
        background: none;
      }
      .fig b {
        font-size: var(--sw-fs-sm);
      }
      .head {
        margin-block-end: var(--sw-s-1);
      }
      /* the four kind chips wrap: a longer language takes a second row of chips - nothing scrolls, nothing is hidden (owner rule: no
         scrolling in a control screen) */
      .kinds {
        flex-wrap: wrap;
        max-inline-size: 100%;
      }
      .report {
        --sw-card-pad: var(--sw-s-2);
      }
      sw-table {
        --sw-table-min: 0;
        --sw-table-cell-pad: 7px 5px;
        --sw-table-trunc: calc(var(--sw-s-10) * 2.3);
      }
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    this.mq = window.matchMedia('(max-width: 47.9375em)');
    this.phone = this.mq.matches;
    this.mq.addEventListener('change', this.onMq);
    this.shownDay = this.today();
    this.dayTimer = setInterval(() => this.onMinute(), 60_000);
    void this.load(this.q);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.mq?.removeEventListener('change', this.onMq);
    clearInterval(this.dayTimer);
    this.reads.cancel();
  }

  /** Past midnight in the installation's zone: a rolling period reads its new days; a range keeps its days (the date fields' latest day
   *  moves on). */
  private onMinute(): void {
    const day = this.today();
    if (day === this.shownDay) return;
    this.shownDay = day;
    if (this.loadState === 'ready' && this.preset !== 'custom' && !this.reading) this.ask(presetRange(this.preset, day));
    else this.requestUpdate();
  }

  /** One read of the report for a question; the newest question wins. The first read asks without a period (the server's default week
   *  in the installation's zone) and keeps the days it answered with. */
  private async load(q: ViewingQuery): Promise<void> {
    const current = this.reads.begin();
    this.reading = true;
    try {
      const r = await loadReport(q);
      if (!current()) return;
      this.report = r;
      this.q = { ...q, from: r.period.from, to: r.period.to };
      this.draft = { from: r.period.from, to: r.period.to };
      this.preset = this.preset === 'custom' ? 'custom' : presetOf(r.period.from, r.period.to, this.today());
      this.loadState = 'ready';
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && this.report && ((err.status === 403 && (q.camera || q.user || q.area)) || err.status === 422)) {
        // a choice the reader may not see, or a period the server will not read (too many records): the report stays as it was, its
        // period choice with it, and the server's words say why
        this.note = describeError(err);
        if (this.preset !== 'custom') this.preset = presetOf(this.q.from, this.q.to, this.today());
      } else {
        this.loadState = err instanceof ApiError && err.status === 403 ? 'forbidden' : 'error';
      }
    } finally {
      if (current()) this.reading = false;
    }
  }

  /** The installation zone's day now (the browser's clock; never the last answer's, which ages while the screen stays open). */
  private today(): string {
    return zoneDay(new Date(), this.report?.period.zone ?? 'Asia/Jerusalem');
  }

  private ask(change: Partial<ViewingQuery>, tab?: ViewingTab): void {
    this.note = '';
    this.page = 1;
    if (tab) this.tab = tab;
    void this.load({ ...this.q, ...change });
  }

  private choosePreset(p: Preset): void {
    this.preset = p;
    this.rangeError = '';
    if (p === 'custom') return;
    this.ask(presetRange(p, this.today()));
  }

  private chooseDay(which: 'from' | 'to', value: string): void {
    this.draft = { ...this.draft, [which]: value };
    const problem = rangeProblem(this.draft.from, this.draft.to, this.today());
    this.rangeError = problem === null ? '' : vrt(problem === 'order' ? 'errOrder' : problem === 'future' ? 'errFuture' : problem === 'long' ? 'errLong' : 'errDate', { days: MAX_DAYS });
    if (!problem) this.ask({ from: this.draft.from, to: this.draft.to });
  }

  private async download(what: 'csv' | 'pdf'): Promise<void> {
    if (this.fileBusy || this.reading) return;
    this.fileBusy = what;
    this.note = '';
    try {
      await downloadReport(this.q, what, (docLang(['en']) === 'en' ? 'en' : 'he') as DocLang, csvViewOf(this.tab));
    } catch (err) {
      this.note = vrt('fileFailed', { error: describeError(err) });
    } finally {
      this.fileBusy = '';
    }
  }

  // ---------------------------------------------------------------- cells

  private zoneOpts(): { timeZone: string; lang: string } {
    return { timeZone: this.report?.period.zone ?? 'Asia/Jerusalem', lang: docLang(['en']) };
  }

  private when(at: string | null): string {
    return at ? dayTimeText(at, this.zoneOpts()) : '';
  }

  /** A line's start; a playback stop whose start was never recorded says so (no start is invented). */
  private lineStart(l: ViewingLine, text: (at: string) => string): string {
    return l.start ? text(l.start) : vrt('startUnknown');
  }

  private lineEnd(l: ViewingLine): string {
    if (!l.end) return vrt('unclosed');
    const o = this.zoneOpts();
    return l.start && dayText(l.end, o) === dayText(l.start, o) ? timeText(l.end, o) : dayMonthTimeText(l.end, o);
  }

  /** The person of a line or a row: the name, "the system" for a row no person acted in, marked when no longer a user. */
  private who(name: string, id: string, removed = false): string {
    const base = name || (id ? vrt('unknownPerson') : vrt('system'));
    return removed ? `${base} ${vrt('removedPerson')}` : base;
  }

  private camName(name: string, removed: boolean, id: string): string {
    return name || (removed ? vrt('removedCamera') : id);
  }

  private detail(l: ViewingLine): string {
    const parts: string[] = [];
    if (l.kind === 'export') {
      parts.push(vrt(EXPORT_KEY[l.action ?? ''] ?? 'export'));
      if (l.media_from && l.media_to) parts.push(vrt('range', { from: dayMonthTimeText(l.media_from, this.zoneOpts()), to: timeText(l.media_to, this.zoneOpts()) }));
    } else if (l.kind === 'refused') {
      parts.push(vrt(REFUSED_KEY[l.action ?? ''] ?? 'refused'));
    } else {
      if (l.state === 'open' || l.state === 'unclosed' || l.state === 'estimated') parts.push(vrt(l.state));
      if (l.reason === 'access_lost') parts.push(vrt('accessLost'));
      if (l.reason === 'upstream_failure') parts.push(vrt('upstreamFailure'));
      if (l.group) parts.push(vrt('group'));
      if (l.media_from) parts.push(vrt('recordingAt', { at: dayMonthTimeText(l.media_from, this.zoneOpts()) }));
    }
    if (l.remote) parts.push(vrt('remote'));
    return parts.join(' · ');
  }

  private kindBadge(kind: string): TemplateResult {
    return html`<sw-badge kind=${KIND_BADGE[kind] ?? 'neutral'} label=${vrt((kind in KIND_BADGE ? kind : 'live') as ViewingKey)} data-vr-kind=${kind}></sw-badge>`;
  }

  private columns(): TableColumn[] {
    const n = (v: unknown) => html`<span class="num">${String(v)}</span>`;
    // a name or a place is cut at its own reading end (dir auto): a Hebrew name in English, or a Latin one in Hebrew, keeps its start
    const cut = (text: string) => html`<span part="vr-cut" dir="auto">${text}</span>`;
    const t = (v: unknown) => durText(v as number);
    if (this.tab === 'people') {
      const cols: TableColumn<ViewingUser & Row>[] = this.phone
        ? [
            { key: 'name', label: vrt('cPerson'), cellTitle: (u) => this.who(u.name, u.user_id, u.removed), render: (u) => cut(this.who(u.name, u.user_id, u.removed)) },
            { key: 'sessions', label: vrt('cViews'), kind: 'num', render: (u) => n(u.sessions) },
            { key: 'watch_seconds', label: vrt('cTotal'), kind: 'num', render: (u) => html`<b>${t(u.watch_seconds)}</b>` },
          ]
        : [
            { key: 'name', label: vrt('cPerson'), cellTitle: (u) => [this.who(u.name, u.user_id, u.removed), u.username].filter(Boolean).join(' · '),
              render: (u) => cut(`${this.who(u.name, u.user_id, u.removed)}${u.active || u.removed ? '' : ` ${vrt('inactive')}`}`) },
            { key: 'sessions', label: vrt('cViews'), kind: 'num', render: (u) => n(u.sessions) },
            { key: 'live_seconds', label: vrt('cLive'), kind: 'num', hideBelow: 'tablet', render: (u) => t(u.live_seconds) },
            { key: 'playback_seconds', label: vrt('cPlayback'), kind: 'num', hideBelow: 'tablet', render: (u) => t(u.playback_seconds) },
            { key: 'watch_seconds', label: vrt('cTotal'), kind: 'num', render: (u) => html`<b>${t(u.watch_seconds)}</b>` },
            { key: 'cameras', label: vrt('cCameras'), kind: 'num', render: (u) => n(u.cameras) },
            { key: 'exports', label: vrt('cExports'), kind: 'num', render: (u) => n(u.exports) },
            { key: 'refused', label: vrt('cRefused'), kind: 'num', render: (u) => n(u.refused) },
            { key: 'last_at', label: vrt('cLast'), kind: 'num', hideBelow: 'tablet', render: (u) => this.when(u.last_at) },
          ];
      return cols as unknown as TableColumn[];
    }
    if (this.tab === 'cameras') {
      const label = (c: ViewingCamera) => this.camName(c.name, c.removed, c.camera);
      const cols: TableColumn<ViewingCamera & Row>[] = this.phone
        ? [
            { key: 'name', label: vrt('cCamera'), cellTitle: (c) => label(c), render: (c) => cut(label(c)) },
            { key: 'sessions', label: vrt('cViews'), kind: 'num', render: (c) => n(c.sessions) },
            { key: 'watch_seconds', label: vrt('cTotal'), kind: 'num', render: (c) => html`<b>${t(c.watch_seconds)}</b>` },
          ]
        : [
            { key: 'name', label: vrt('cCamera'), cellTitle: (c) => label(c), render: (c) => cut(label(c)) },
            { key: 'place', label: vrt('cPlace'), hideBelow: 'tablet', cellTitle: (c) => c.place, render: (c) => cut(c.place) },
            { key: 'sessions', label: vrt('cViews'), kind: 'num', render: (c) => n(c.sessions) },
            { key: 'live_seconds', label: vrt('cLive'), kind: 'num', hideBelow: 'tablet', render: (c) => t(c.live_seconds) },
            { key: 'playback_seconds', label: vrt('cPlayback'), kind: 'num', hideBelow: 'tablet', render: (c) => t(c.playback_seconds) },
            { key: 'watch_seconds', label: vrt('cTotal'), kind: 'num', render: (c) => html`<b>${t(c.watch_seconds)}</b>` },
            { key: 'users', label: vrt('cPeople'), kind: 'num', render: (c) => n(c.users) },
            { key: 'exports', label: vrt('cExports'), kind: 'num', render: (c) => n(c.exports) },
            { key: 'refused', label: vrt('cRefused'), kind: 'num', render: (c) => n(c.refused) },
            { key: 'last_at', label: vrt('cLast'), kind: 'num', hideBelow: 'tablet', render: (c) => this.when(c.last_at) },
          ];
      return cols as unknown as TableColumn[];
    }
    const cam = (l: ViewingLine) => this.camName(l.camera_name, l.removed, l.camera);
    const cols: TableColumn<ViewingLine & Row>[] = this.phone
      ? [
          { key: 'start', label: vrt('cWhen'), kind: 'num', render: (l) => this.lineStart(l, (at) => dayMonthTimeText(at, this.zoneOpts())) },
          { key: 'kind', label: vrt('cKind'), render: (l) => this.kindBadge(l.kind) },
          { key: 'user', label: vrt('cWho'), cellTitle: (l) => `${this.who(l.user, l.user_id)} · ${cam(l)}`, render: (l) => cut(`${this.who(l.user, l.user_id)} · ${cam(l)}`) },
          { key: 'seconds', label: vrt('cLength'), kind: 'num', render: (l) => t(l.seconds) },
        ]
      : [
          { key: 'start', label: vrt('cWhen'), kind: 'num',
            cellTitle: (l) => (l.kind === 'live' || l.kind === 'playback' ? `${this.lineStart(l, (at) => this.when(at))} - ${this.lineEnd(l)}` : this.when(l.start)),
            render: (l) => this.lineStart(l, (at) => this.when(at)) },
          { key: 'kind', label: vrt('cKind'), render: (l) => this.kindBadge(l.kind) },
          { key: 'user', label: vrt('cPerson'), cellTitle: (l) => this.who(l.user, l.user_id), render: (l) => cut(this.who(l.user, l.user_id)) },
          { key: 'camera', label: vrt('cCamera'), cellTitle: (l) => [cam(l), l.place].filter(Boolean).join(' · '), render: (l) => cut(cam(l)) },
          { key: 'seconds', label: vrt('cLength'), kind: 'num', render: (l) => t(l.seconds) },
          { key: 'detail', label: vrt('cDetail'), hideBelow: 'tablet', cellTitle: (l) => this.detail(l), render: (l) => cut(this.detail(l)) },
        ];
    return cols as unknown as TableColumn[];
  }

  // ---------------------------------------------------------------- render

  private renderFilters(r: ViewingReport): TemplateResult {
    const q = this.q;
    const presets: { value: Preset; label: string }[] = [
      { value: 'today', label: vrt('pToday') }, { value: '7', label: vrt('p7') }, { value: '30', label: vrt('p30') }, { value: 'custom', label: vrt('pCustom') },
    ];
    const o = r.options;
    return html`<div class="bar" data-vr-filters>
      ${this.phone
        ? html`<sw-field><select aria-label=${vrt('period')} data-vr-period-select @change=${(e: Event) => this.choosePreset((e.target as HTMLSelectElement).value as Preset)}>
            ${presets.map((o) => html`<option value=${o.value} ?selected=${o.value === this.preset}>${o.label}</option>`)}
          </select></sw-field>`
        : html`<sw-segmented size="sm" radio label=${vrt('period')} .value=${this.preset} .options=${presets} data-vr-period
            @change=${(e: CustomEvent<{ value: Preset }>) => this.choosePreset(e.detail.value)}></sw-segmented>`}
      ${this.preset === 'custom' ? html`
        <sw-field class="day"><input type="date" lang=${dateInputLang()} data-ltr aria-label=${vrt('fromDay')} max=${this.today()} .value=${this.draft.from} data-vr-from
          @change=${(e: Event) => this.chooseDay('from', (e.target as HTMLInputElement).value)} /></sw-field>
        <sw-field class="day"><input type="date" lang=${dateInputLang()} data-ltr aria-label=${vrt('toDay')} max=${this.today()} .value=${this.draft.to} data-vr-to
          @change=${(e: Event) => this.chooseDay('to', (e.target as HTMLInputElement).value)} /></sw-field>` : nothing}
      <sw-field><select aria-label=${vrt('person')} data-vr-user @change=${(e: Event) => this.ask({ user: (e.target as HTMLSelectElement).value })}>
        <option value="" ?selected=${!q.user}>${vrt('allPeople')}</option>
        ${o.users.map((u) => html`<option value=${u.id} ?selected=${u.id === q.user}>${u.name}${u.active ? '' : ` ${vrt('inactive')}`}</option>`)}
      </select></sw-field>
      <sw-field><select aria-label=${vrt('camera')} data-vr-camera @change=${(e: Event) => this.ask({ camera: (e.target as HTMLSelectElement).value })}>
        <option value="" ?selected=${!q.camera}>${vrt('allCameras')}</option>
        ${o.cameras.map((c) => html`<option value=${c.id} ?selected=${c.id === q.camera}>${c.name}${c.place ? ` · ${c.place}` : ''}</option>`)}
      </select></sw-field>
      ${o.areas.length ? html`<sw-field><select aria-label=${vrt('place')} data-vr-area @change=${(e: Event) => this.ask({ area: (e.target as HTMLSelectElement).value })}>
        <option value="" ?selected=${!q.area}>${vrt('allPlaces')}</option>
        ${o.areas.map((a) => html`<option value=${a.id} ?selected=${a.id === q.area}>${'  '.repeat(a.level)}${a.name}</option>`)}
      </select></sw-field>` : nothing}
      ${this.rangeError ? html`<p class="range-err" role="alert" data-vr-range-error>${this.rangeError}</p>` : nothing}
    </div>`;
  }

  /** The kinds the figures and the table count (live, recordings, exports, refusals; never all off) - on the table's header line, so the
   *  period, the choices and the two days of a range share one line above. */
  private renderKinds(): TemplateResult {
    const q = this.q;
    return html`<span class="kinds" role="group" aria-label=${vrt('kinds')} data-vr-kinds>
      ${KINDS.map((k) => html`<sw-chip ?selected=${q.kinds.includes(k)} aria-pressed=${q.kinds.includes(k) ? 'true' : 'false'} data-vr-kind-chip=${k}
        @click=${() => this.ask({ kinds: toggleKind(q.kinds, k) })}>${vrt(KIND_CHIP[k])}</sw-chip>`)}
    </span>`;
  }

  private renderKpis(r: ViewingReport): TemplateResult {
    const t = r.totals;
    const kpi = (hook: string, label: string, value: string | number, detail = '', warn = false) =>
      html`<div class="fig ${warn ? 'warn' : ''} ${hook === 'people' || hook === 'cameras' ? 'dup' : ''}" data-vr-kpi=${hook}><span>${label}</span><b>${value}</b>${detail ? html`<small title=${detail}>${detail}</small>` : nothing}</div>`;
    const watchDetail = t.open ? vrt('dNow', { n: t.open }) : t.unclosed ? vrt('dUnclosed', { n: t.unclosed }) : '';
    return html`<div class="figs" data-vr-kpis>
      ${kpi('views', vrt('kViews'), t.sessions, vrt('dLiveRec', { live: t.live_sessions, rec: t.playback_sessions }))}
      ${kpi('watch', vrt('kWatch'), durText(t.watch_seconds), watchDetail)}
      ${kpi('people', vrt('kPeople'), t.users)}
      ${kpi('cameras', vrt('kCameras'), t.cameras)}
      ${kpi('exports', vrt('kExports'), t.exports, t.downloads ? vrt('dDownloads', { n: t.downloads }) : t.deletions ? vrt('dDeleted', { n: t.deletions }) : '')}
      ${kpi('refused', vrt('kRefused'), t.refused, '', t.refused > 0)}
    </div>`;
  }

  private rowsOfTab(r: ViewingReport): Row[] {
    if (this.tab === 'people') return r.by_user as unknown as Row[];
    if (this.tab === 'cameras') return r.by_camera as unknown as Row[];
    return r.lines as unknown as Row[];
  }

  /** A person's or a camera's row opens its views; a row without an id (the system) opens nothing - an empty id would clear the filter. */
  private openRow(row: Row): void {
    const id = String((this.tab === 'people' ? row.user_id : row.camera) ?? '');
    if (!id) return;
    if (this.tab === 'people') this.ask({ user: id }, 'lines');
    else if (this.tab === 'cameras') this.ask({ camera: id }, 'lines');
  }

  private renderTable(r: ViewingReport): TemplateResult {
    const tabs: { value: ViewingTab; label: string; count: number }[] = [
      { value: 'people', label: vrt('tPeople'), count: r.by_user.length },
      { value: 'cameras', label: vrt('tCameras'), count: r.by_camera.length },
      { value: 'lines', label: vrt('tLines'), count: r.lines_total },
    ];
    const rows = this.rowsOfTab(r);
    const p = pageOf(rows, this.page, this.phone ? phoneRows(this.preset) : ROWS_PER_PAGE);
    const p0 = r.period;
    const key = this.tab === 'people' ? 'user_id' : this.tab === 'cameras' ? 'camera' : 'start';
    const opens = this.tab !== 'lines';
    const foot = [vrt('footZone', { zone: p0.zone }), vrt('footKept', { days: p0.retention_days }), vrt('footLogged')].join(' · ');
    return html`<sw-card class="report" aria-busy=${this.reading ? 'true' : 'false'} data-vr-report>
      <div class="head">
        <sw-segmented size="sm" label=${vrt('title')} .value=${this.tab} .options=${tabs} data-vr-tabs
          @change=${(e: CustomEvent<{ value: ViewingTab }>) => { this.tab = e.detail.value; this.page = 1; }}></sw-segmented>
        ${this.renderKinds()}
      </div>
      ${this.note ? html`<div class="msg err note" role="alert" data-vr-note>${this.note}</div>` : nothing}
      ${r.totals.lines === 0
        ? html`<sw-state-panel icon="eye" compact bare state="empty" heading=${vrt('emptyTitle')} hint=${vrt('emptyHint')} data-vr-empty
            actionLabel=${filtered(this.q) ? vrt('clearFilters') : ''} @action=${() => this.ask({ user: '', camera: '', area: '', kinds: KINDS })}></sw-state-panel>`
        : html`<sw-table ?dense=${!this.phone} bare keep-columns .columns=${this.columns()} .rows=${p.rows} rowKey=${key} ?static-rows=${!opens} data-vr-table=${this.tab}
            .rowAttrs=${(row: Row) => ({ 'data-vr-row': String(row[key] ?? ''), ...(opens && (row.user_id || row.camera) ? { title: vrt('showLines', { name: String(row.name || row.camera || '') }) } : {}) })}
            @row-select=${(e: CustomEvent<{ row: Row }>) => { if (opens) this.openRow(e.detail.row); }}></sw-table>`}
      <div class="tail">
        <p class="small" data-vr-foot>
          ${p0.clamped ? html`<span class="warn" data-vr-clamped>${vrt('clamped', { days: p0.retention_days, day: dayText(p0.earliest, { lang: docLang(['en']) }) })}</span> · ` : nothing}
          ${this.tab === 'lines' && r.truncated ? html`<span data-vr-truncated>${vrt('truncated', { shown: r.lines.length, total: r.lines_total })}</span> · ` : nothing}
          <span class="base">${foot}</span>
        </p>
        ${p.pages > 1 ? html`<sw-pager data-vr-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
      </div>
    </sw-card>`;
  }

  render(): TemplateResult {
    const heading = vrt('title');
    const sub = this.phone ? (isApi() ? '' : vrt('demo')) : `${vrt('sub')}${isApi() ? '' : ` · ${vrt('demo')}`}`;
    if (this.loadState === 'loading' || (this.loadState === 'ready' && !this.report)) {
      return html`<sw-page crumbs=${vrt('crumbs')} backHref="#/system/audit" heading=${heading} subheading=${sub} data-vr data-state="loading">
        <sw-state-panel state="loading" heading=${vrt('loading')}></sw-state-panel></sw-page>`;
    }
    if (this.loadState !== 'ready' || !this.report) {
      const forbidden = this.loadState === 'forbidden';
      return html`<sw-page crumbs=${vrt('crumbs')} backHref="#/system/audit" heading=${heading} data-vr data-state=${this.loadState}>
        <sw-state-panel icon="eye" state=${forbidden ? 'forbidden' : 'error'} heading=${forbidden ? vrt('forbiddenTitle') : vrt('errorTitle')}
          hint=${forbidden ? vrt('forbiddenHint') : vrt('errorHint')} actionLabel=${forbidden ? '' : vrt('retry')}
          @action=${() => { this.loadState = 'loading'; void this.load(this.q); }}></sw-state-panel></sw-page>`;
    }
    const r = this.report;
    const off = this.reading || !!this.fileBusy || r.totals.lines === 0;
    return html`<sw-page wide crumbs=${vrt('crumbs')} backHref="#/system/audit" heading=${heading} subheading=${sub} data-vr data-state="ready">
      <span slot="actions">
        <sw-button icon="download" ?disabled=${off} title=${vrt('csvTitle')} data-vr-csv @click=${() => void this.download('csv')}>${this.fileBusy === 'csv' ? vrt('preparing') : vrt('csv')}</sw-button>
        <sw-button icon="download" ?disabled=${off} data-vr-pdf @click=${() => void this.download('pdf')}>${this.fileBusy === 'pdf' ? vrt('preparing') : vrt('pdf')}</sw-button>
      </span>
      ${this.renderFilters(r)}
      ${this.renderKpis(r)}
      ${this.renderTable(r)}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-viewing-report': SystemViewingReport;
  }
}
