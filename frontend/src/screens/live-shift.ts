import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../shift/end-shift-sheet';
import '../shift/history-sheet';
import type { SegmentedChange } from '../components/sw-segmented';
import type { IconName } from '../components/sw-icon';
import { ToastController } from '../components/toast-controller';
import { SkinController } from '../design/skin';
import { ApiError, describeError } from '../api/client';
import { dayMonthTimeText } from '../api/day-format';
import { acknowledgeHandover, shiftCurrent, shiftSummary, type ShiftHandover, type ShiftHandoverCurrent, type ShiftSummary, type ShiftSummarySection } from '../api/shift-handover';
import { MIN_WINDOW_MS, defaultPeriod, figuresOf, justBegan, leadFigures, periodKeys, sectionTone, windowKey, windowOf, type ShiftPeriod } from '../api/shift-handover-logic';
import { docLang } from '../i18n/core';
import { figureLabel, sh, shortDuration } from '../i18n/shift-handover';
import { handoverCss, handoverView } from '../shift/handover-view';
import { refreshShift } from '../shift/store';
import { shiftAccess } from '../shift/area-store';

const POLL_MS = 60_000;
const ICONS: Record<string, IconName> = {
  tickets: 'ticket', alarms: 'bell', incidents: 'warning', doors: 'door', devices: 'offline', temperature: 'thermometer', elevators: 'elevator', generator: 'bolt',
};
type Pane = 'summary' | 'handover';
type Status = 'loading' | 'ready' | 'error' | 'forbidden';

/**
 * ביטחון › חי › משמרת (SHIFT-HANDOVER-2640, idea 6 of the ideas page of 12.12): one screen, no scrolling, for the change of shift.
 *
 * The summary: one tile per section the reader is offered (service requests, alarms, live incidents, doors, devices, temperatures,
 * elevators, generator - each only with its module on and one of its rights held; services/shift_summary.py), each a short ledger of its
 * figures over the chosen period, counted by the reader's own rights. A tile is a tinted field while something is still going on at the
 * end of the period (an active alarm, an open incident, a device still down, ...), a quiet well when nothing needed attention. The period:
 * the shift the latest handover covered, the shift running now (since that handover) or the last 24 hours; a handover of the history can
 * be shown too. "העתקת הסיכום" copies the server's plain text (the reader's language).
 *
 * The handover: the latest one - who, when, the notes, the open items, who acknowledged it and when - with "קראתי" for the next shift
 * (never the author). "סיום משמרת" writes the next one (shift/end-shift-sheet.ts); "היסטוריה" lists them all (shift/history-sheet.ts).
 * Wide screens show both side by side; up to 1200 px a two-key control switches between them (the handover first while it waits for
 * this reader). The handovers' text is site-wide: a holder bound to floors (`access: scoped`) sees the own tiles and one quiet line in
 * place of the card, no handover action (review M1).
 * Every minute while visible only GET /shift-handovers/current is read; the summary is read again only when the period's window changes
 * (a new handover, the shift's first minute over) or on the reader's own action (a period, retry, a handover sent or acknowledged) -
 * review M2. A shift in its first minute shows "just begun" (review L4). A window that ended before now labels its "now" figures "at
 * the end of the shift" (review L10). Read-only towards the building: nothing here operates a device or sends a message.
 */
@customElement('live-shift')
export class LiveShift extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  private readonly toaster = new ToastController(this, { ms: 2600 });
  @state() private status: Status = 'loading';
  @state() private error = '';
  @state() private cur: ShiftHandoverCurrent | null = null;
  @state() private period: ShiftPeriod = 'current';
  @state() private summary: ShiftSummary | null = null;
  @state() private sumError = '';
  @state() private pane: Pane = 'summary';
  @state() private endOpen = false;
  @state() private histOpen = false;
  @state() private acking = false;
  @state() private young = false;
  private shown = new Map<string, ShiftHandover>();
  private seq = 0;
  private timer = 0;
  private wake = 0;
  /** The window the shown summary was read for (windowKey); a poll reads the summary again only when it changes. */
  private readFor = '';
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible' && this.status === 'ready') void this.poll();
  };

  static styles = [handoverCss, css`
    :host { display: flex; flex-direction: column; inline-size: 100%; box-sizing: border-box; }
    sw-page { flex: 1 1 auto; min-block-size: 0; }
    .actions { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .panes { display: none; margin-block-end: var(--sw-s-3); }
    .body { display: grid; gap: var(--sw-s-4); grid-template-columns: minmax(0, 1fr); align-items: start; }
    @media (min-width: 75em) {
      .body { grid-template-columns: 22rem minmax(0, 1fr); }
    }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      [data-pane-hidden] { display: none; }
    }

    /* the handover card: the page's object on the start side; a handover that waits for this reader is a warm field */
    .hand {
      display: grid; gap: var(--sw-s-3); align-content: start; padding: var(--sw-s-4); border-radius: var(--sw-r-lg);
      background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1); min-inline-size: 0;
      --hv-lines: 7;
    }
    .hand[data-for-me] { background: color-mix(in srgb, var(--sw-warning) 7%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent); }
    .hand h2 { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .hand sw-button[data-shift-ack] { justify-self: stretch; }
    /* a holder bound to floors: no card, one quiet line (the handovers speak of the whole site) */
    .body[data-scoped] { grid-template-columns: minmax(0, 1fr); }
    .scoped { margin: 0 0 var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-3); }

    /* the summary tiles: a ledger of figures per section */
    .tiles { display: grid; gap: var(--sw-s-3); grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr)); align-content: start; min-inline-size: 0; }
    .tile {
      display: grid; gap: var(--sw-s-2); align-content: start; padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-4); border-radius: var(--sw-r-lg);
      background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1); min-inline-size: 0;
    }
    .tile[data-tone='alarm'] { background: color-mix(in srgb, var(--sw-danger) 8%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-danger) 55%, transparent); }
    .tile[data-tone='warn'] { background: color-mix(in srgb, var(--sw-warning) 8%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent); }
    .tile[data-tone='quiet'] { background: var(--sw-surface-2); box-shadow: none; }
    .th { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .ico { inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-md); display: grid; place-items: center; flex: none; background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tile[data-tone='alarm'] .ico { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .tile[data-tone='warn'] .ico { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .th h3 { margin: 0; flex: 1; min-inline-size: 0; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .part { font-size: var(--sw-fs-state); color: var(--sw-text-3); white-space: nowrap; }
    dl { margin: 0; display: grid; gap: var(--sw-s-1); }
    .fig { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .fig dt { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fig dd { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); line-height: 1.2; color: var(--sw-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .fig:first-child dd { font-size: var(--sw-fs-2xl); letter-spacing: -0.02em; }
    .fig[data-zero] dd { color: var(--sw-text-3); font-weight: var(--sw-fw-medium); }
    .fig[data-tone='alarm'] dt, .fig[data-tone='alarm'] dd { color: var(--sw-danger-text); }
    .fig[data-tone='warn'] dt, .fig[data-tone='warn'] dd { color: var(--sw-warning-text); }
    .fig[data-tone] dt { font-weight: var(--sw-fw-semibold); }

    /* loading: the shapes of the page in still wells (a soft pulse where motion is welcome) */
    .sk { border-radius: var(--sw-r-lg); background: var(--sw-surface-3); min-block-size: 8.5rem; }
    .sk-hand { min-block-size: 16rem; }
    @media (prefers-reduced-motion: no-preference) {
      .sk { animation: sk-pulse 1.4s var(--sw-ease) infinite alternate; }
    }
    @keyframes sk-pulse { from { opacity: 1; } to { opacity: 0.55; } }

    .toast {
      position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw;
      background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2);
      transform: translateY(0); transition: transform var(--sw-t-med) var(--sw-ease);
    }
    @starting-style { .toast { transform: translateY(var(--sw-s-2)); } }

    /* a phone: two tiles a row, each with its leading figure and what is still going on (the rest is in the copied text) */
    @media (max-width: 47.9375em) {
      .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
      .tile { padding: var(--sw-s-2) var(--sw-s-3) var(--sw-s-3); gap: var(--sw-s-1); }
      .ico { inline-size: var(--sw-s-6); block-size: var(--sw-s-6); }
      .fig:not([data-lead]) { display: none; }
      .fig:first-child dd { font-size: var(--sw-fs-xl); }
      /* the worst card (long notes, ten items, readers) fits a 390 x 844 phone under the pane switch without scrolling */
      .hand { --hv-lines: 4; padding: var(--sw-s-3); gap: var(--sw-s-2); }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('visibilitychange', this.onVisible);
    void this.load(true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('visibilitychange', this.onVisible);
    window.clearTimeout(this.timer);
    window.clearTimeout(this.wake);
  }

  private schedule() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (document.visibilityState === 'visible') void this.poll();
      this.schedule();
    }, POLL_MS);
  }

  /** The current state; the first load also picks the period and the pane (the handover first while it waits for this reader). The
   * summary is read again (`force`: the reader acted - a period, a retry, a handover sent or acknowledged). */
  private async load(first = false) {
    if (await this.fetchCurrent(first)) await this.loadSummary(true);
  }

  /** The minute's poll (review M2): GET /current only; the summary only when the period's window changed. */
  private async poll() {
    if (await this.fetchCurrent(false)) await this.loadSummary(false);
  }

  private async fetchCurrent(first: boolean): Promise<boolean> {
    try {
      this.cur = await shiftCurrent();
      this.status = 'ready';
      this.error = '';
      if (first) {
        this.period = defaultPeriod(this.cur);
        this.pane = this.cur.pending && this.cur.access === 'site' ? 'handover' : 'summary';
      } else if (this.period === 'previous' && !periodKeys(this.cur).includes('previous')) this.period = 'current';
      if (this.cur.access !== 'site') this.pane = 'summary';
      this.schedule();
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) this.status = 'forbidden';
      else if (!this.cur) {
        this.status = 'error';
        this.error = describeError(err);
      }
      return false;
    }
  }

  private async loadSummary(force = true) {
    const now = Date.now();
    const w = windowOf(this.period, this.cur, new Map([...this.shown].map(([id, h]) => [id, h.window])), now);
    this.young = this.period === 'current' && justBegan(this.cur, now);
    window.clearTimeout(this.wake);
    if (this.young && this.cur) {
      // the shift's first minute: read the summary as soon as its window is long enough (not at the next minute's poll)
      this.wake = window.setTimeout(() => void this.loadSummary(false), Date.parse(this.cur.draft.from) + MIN_WINDOW_MS - now + 1000);
    }
    const key = windowKey(w);
    if (!w) {
      this.summary = null;
      this.readFor = '';
      return;
    }
    if (!force && key === this.readFor && (this.summary || this.sumError)) return;
    const n = ++this.seq;
    if (!this.summary) this.sumError = ''; // a retry shows the still wells again, not the old error
    try {
      const s = 'hours' in w ? await shiftSummary({ hours: 24 }) : await shiftSummary(w);
      if (n !== this.seq) return;
      this.summary = s;
      this.sumError = '';
      this.readFor = key;
    } catch (err) {
      if (n !== this.seq) return;
      this.sumError = describeError(err);
      this.readFor = key;
    }
  }

  private choose(p: ShiftPeriod) {
    if (p === this.period) return;
    this.period = p;
    this.summary = null;
    this.sumError = '';
    void this.loadSummary(true);
  }

  private async copy() {
    const text = this.summary?.text ?? '';
    try {
      if (!text || !navigator.clipboard) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      this.toaster.show(sh('copied'));
    } catch {
      this.toaster.show(sh('copyFailed'));
    }
  }

  private async acknowledge() {
    const h = this.cur?.latest;
    if (!h || this.acking) return;
    this.acking = true;
    try {
      await acknowledgeHandover(h.id);
      this.toaster.show(sh('acked'));
      await this.load(); // review L6: the card, the dot and the periods as the server now has them
      void refreshShift();
    } catch (err) {
      this.toaster.show(describeError(err) || sh('ackError'));
    } finally {
      this.acking = false;
    }
  }

  private async sent() {
    this.endOpen = false;
    this.toaster.show(sh('esSent'));
    this.period = 'current';
    this.summary = null;
    await this.load();
    void refreshShift();
  }

  private showHandover(h: ShiftHandover) {
    this.shown.set(h.id, h);
    this.histOpen = false;
    this.pane = 'summary';
    this.choose(`h:${h.id}`);
  }

  private periodLabel(p: ShiftPeriod): string {
    if (p === 'previous') return sh('pPrevious');
    if (p === 'current') return sh('pCurrent');
    if (p === 'day') return sh('pDay');
    const h = this.shown.get(p.slice(2));
    return sh('pHandover', { t: h ? dayMonthTimeText(h.created_at, { timeZone: this.cur?.zone, lang: docLang(['en']) }) : '' });
  }

  private subheading(): string {
    const s = this.summary;
    if (!s) return '';
    const w = s.window;
    const cut = this.period === 'current' && this.cur?.draft.source === 'clamped' ? ` · ${sh('clamped')}` : '';
    return `${w.start_label} – ${w.end_label} · ${w.duration_text}${cut}${s.quiet ? ` · ${sh('quiet')}` : ''}`;
  }

  private tile(s: ShiftSummarySection, past: boolean) {
    const tone = sectionTone(s);
    const lead = new Set(leadFigures(s, 2).map((f) => f.key));
    return html`<article class="tile" data-section=${s.key} data-tone=${tone} aria-label=${s.title}>
      <header class="th">
        <span class="ico" aria-hidden="true"><sw-icon name=${ICONS[s.key] ?? 'info'} size="18"></sw-icon></span>
        <h3>${s.title}</h3>
        ${s.truncated ? html`<span class="part" data-truncated>${sh('truncated')}</span>` : nothing}
      </header>
      <dl>${figuresOf(s).map((f) => html`<div class="fig" data-fig=${f.key} data-tone=${f.tone || nothing} ?data-zero=${f.n === 0} ?data-lead=${lead.has(f.key)}>
        <dt>${figureLabel(s.key, f.key, past)}</dt><dd>${f.minutes ? (f.n ? shortDuration(f.n) : '0') : f.n}</dd></div>`)}</dl>
    </article>`;
  }

  private summaryPane() {
    if (this.young && !this.summary) return html`<sw-state-panel icon="clock" compact state="empty" heading=${sh('justBegan')} data-state="young"></sw-state-panel>`;
    if (this.sumError && !this.summary) return html`<sw-state-panel compact state="error" heading=${sh('loadError')} hint=${this.sumError} actionLabel=${sh('retry')} @action=${() => void this.loadSummary()} data-state="error"></sw-state-panel>`;
    if (!this.summary) return html`<div class="tiles" data-state="loading" role="status" aria-busy="true" aria-label=${sh('title')}>${[0, 1, 2, 3, 4, 5].map(() => html`<div class="sk" aria-hidden="true"></div>`)}</div>`;
    if (!this.summary.sections.length) return html`<sw-state-panel icon="activity" compact state="empty" heading=${sh('nothing')} data-state="empty"></sw-state-panel>`;
    const past = !this.summary.window.ends_now;
    return html`<div class="tiles" data-state="ready" ?data-quiet=${this.summary.quiet} ?data-past=${past}>${this.summary.sections.map((s) => this.tile(s, past))}</div>`;
  }

  private handoverPane() {
    const cur = this.cur;
    const h = cur?.latest ?? null;
    if (!cur) return html`<div class="sk sk-hand" aria-hidden="true"></div>`;
    return html`<section class="hand" ?data-for-me=${!!h?.can_read && cur.pending} data-state=${h ? h.state : 'empty'} aria-labelledby="hand-h">
      <h2 id="hand-h">${sh('handoverTitle')}</h2>
      ${h ? handoverView(h, cur.zone) : html`<sw-state-panel icon="history" bare compact state="empty" heading=${sh('emptyHandover')} data-state="empty"></sw-state-panel>`}
      ${h?.can_read ? html`<sw-button variant="primary" icon="check" ?disabled=${this.acking} data-shift-ack @click=${() => void this.acknowledge()}>${sh('ack')}</sw-button>` : nothing}
    </section>`;
  }

  render() {
    if (this.status === 'forbidden') return html`<sw-page heading=${sh('title')} data-shift-page><sw-state-panel state="forbidden" data-state="forbidden"></sw-state-panel></sw-page>`;
    if (this.status === 'error') {
      return html`<sw-page heading=${sh('title')} data-shift-page><sw-state-panel state="error" heading=${sh('loadError')} hint=${this.error} actionLabel=${sh('retry')} @action=${() => { this.status = 'loading'; void this.load(true); }} data-state="error"></sw-state-panel></sw-page>`;
    }
    const keys = periodKeys(this.cur);
    const options = [...keys, ...(this.period.startsWith('h:') ? [this.period] : [])];
    const waiting = !!this.cur?.pending;
    const site = this.cur?.access !== 'scoped';
    return html`<sw-page heading=${sh('title')} subheading=${this.subheading()} backHref=${shiftAccess()?.teams ? '#/shift/now' : ''} data-shift-page data-period=${this.period}>
      <div class="actions" slot="actions">
        <sw-segmented size="sm" label=${sh('periodLabel')} value=${this.period} data-shift-period ?disabled=${!this.cur}
          .options=${options.map((p) => ({ value: p, label: this.periodLabel(p), attrs: { 'data-period': p.startsWith('h:') ? 'handover' : p } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => this.choose(e.detail.value as ShiftPeriod)}></sw-segmented>
        <sw-button icon="copy" iconOnly label=${sh('copy')} ?disabled=${!this.summary} data-shift-copy @click=${() => void this.copy()}></sw-button>
        ${site ? html`<sw-button icon="history" ?disabled=${!this.cur} data-shift-history @click=${() => { this.histOpen = true; }}>${sh('history')}</sw-button>` : nothing}
      </div>
      ${site ? html`<sw-button slot="primary" variant="primary" icon="check" ?disabled=${!this.cur} data-shift-end @click=${() => { this.endOpen = true; }}>${sh('endShift')}</sw-button>` : nothing}
      ${site ? this.panes(waiting) : nothing}
      <div class="body" ?data-scoped=${!site}>
        ${site
          ? html`<div ?data-pane-hidden=${this.pane !== 'handover'} data-pane-body="handover">${this.handoverPane()}</div>`
          : nothing}
        <div ?data-pane-hidden=${this.pane !== 'summary'} data-pane-body="summary">
          ${site ? nothing : html`<p class="scoped" data-shift-scoped>${sh('scopedLine')}</p>`}
          ${this.summaryPane()}
        </div>
      </div>
    </sw-page>
    ${site
      ? html`<shift-end-sheet .open=${this.endOpen} .current=${this.cur} @close=${() => { this.endOpen = false; }}
          @sent=${() => void this.sent()} @moved=${() => void this.load()}></shift-end-sheet>
        <shift-history-sheet .open=${this.histOpen} @close=${() => { this.histOpen = false; }}
          @show-summary=${(e: CustomEvent<ShiftHandover>) => this.showHandover(e.detail)}></shift-history-sheet>`
      : nothing}
    ${this.toaster.text ? html`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>` : nothing}`;
  }

  private panes(waiting: boolean) {
    return html`<div class="panes">
        <sw-segmented block label=${sh('panesLabel')} value=${this.pane} data-shift-panes
          .options=${[{ value: 'summary', label: sh('paneSummary'), attrs: { 'data-pane': 'summary' } },
            { value: 'handover', label: sh('paneHandover'), attrs: { 'data-pane': 'handover' }, ...(waiting ? { badge: sh('newBadge'), badgeAttrs: { 'data-pane-new': '' } } : {}) }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.pane = e.detail.value as Pane; }}></sw-segmented>
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'live-shift': LiveShift;
  }
}
