import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-badge';
import '../components/sw-pager';
import '../components/sw-state-panel';
import '../components/sw-table';
import type { StateKind } from '../components/sw-badge';
import type { TableColumn } from '../components/sw-table';
import { elapsed, queuePerPage, type Incident, type IncidentQueueState, type IncidentUrgency } from '../api/incidents';
import { LongListsController, perPageFor } from '../api/long-lists';
import { pageOf } from '../api/viewing-report';
import { it } from '../i18n/incidents';
import { navigate } from '../router';
import { RowFit, roomBetween } from './row-fit';

type Words = Parameters<typeof it>[0];
const STATE_KEY: Record<IncidentQueueState, Words> = { waiting: 'qWaiting', seen: 'qSeen', handled: 'qHandled' };
const STATE_TONE: Record<IncidentQueueState, string> = { waiting: 'bad', seen: 'warn', handled: 'ok' };
const URGENCY_KIND: Record<IncidentUrgency, StateKind> = { high: 'error', medium: 'stale', low: 'neutral' };
const URGENCY_KEY: Record<IncidentUrgency, Words> = { high: 'urgHigh', medium: 'urgMedium', low: 'urgLow' };

/**
 * ALARM-STATS-2670 stage 2: the open incidents as a queue, on the incidents page (screens/investigate-incidents, its first view while the
 * alarm procedure is on). The server orders it (services/incident_queue.py: urgency, then nobody handling it, then who waits longest) and
 * says who handles each; this element only draws: the type in the colour of its urgency, the incident and its place, its state, for how
 * long, and the handler. A press opens the incident - taking it, handing it over and closing it stay on its page. Pages, never a scroll;
 * with the long lists set to scroll (`ui.long_lists`, PAGING-SETTING-2439) every row is drawn and the list scrolls inside the panel.
 */
@customElement('incident-queue')
export class IncidentQueue extends LitElement {
  /** The open incidents in the server's order. */
  @property({ attribute: false }) rows: Incident[] = [];
  /** The page's clock (ms): the waiting times run with it. */
  @property({ type: Number }) now = Date.now();
  @property({ type: Boolean }) phone = false;
  @state() private page = 1;
  @state() private height = typeof window === 'undefined' ? 900 : window.innerHeight;
  /** The rows a page holds, measured after the layout (a touch screen's taller rows, the lines above the queue). */
  private readonly fit = new RowFit(this, {
    on: () => this.lists.paged,
    box: () => this,
    rows: () => (this.phone ? [...this.renderRoot.querySelectorAll<HTMLElement>('.c')] : [...(this.table()?.shadowRoot?.querySelectorAll<HTMLElement>('tbody tr') ?? [])]),
    page: () => this.page,
    setPage: (p) => (this.page = p),
    ready: () => (this.table() as (HTMLElement & { updateComplete?: Promise<unknown> }) | null)?.updateComplete,
    room: () => roomBetween(this.phone ? this.renderRoot.querySelector('.cards') : this.table(), this.renderRoot.querySelector('sw-pager')),
  });
  private readonly lists = new LongListsController(this, () => { this.page = 1; this.fit.reset(); });
  private readonly onResize = () => {
    this.fit.reset();
    this.height = window.innerHeight;
    this.requestUpdate();
  };

  static styles = css`
    :host { flex: 1; min-block-size: 0; min-inline-size: 0; display: flex; flex-direction: column; }
    sw-table { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-cell-pad: var(--sw-s-2) var(--sw-s-3); --sw-table-fs: var(--sw-fs-md); --sw-table-trunc: 30vw; }
    sw-pager { margin: auto var(--sw-s-3) var(--sw-s-2); align-self: flex-end; }
    .cards { display: grid; gap: var(--sw-s-2); padding: 0 var(--sw-s-3) var(--sw-s-2); }
    .c { display: grid; gap: var(--sw-s-1); min-inline-size: 0; padding: var(--sw-s-2) var(--sw-s-3); border: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-2); color: inherit; font: inherit; text-align: start; cursor: pointer; transition: transform var(--sw-t-press) var(--sw-ease-out); }
    .c:active { transform: scale(var(--sw-press-scale)); }
    .c:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(-1 * var(--sw-focus-w)); }
    .r1, .r2 { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .r1 { justify-content: space-between; }
    .cut { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .t1 { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .r2 { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .num { flex: none; direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    .st { flex: none; }
    .st[data-state='waiting'] { color: var(--sw-danger-text); }
    .st[data-state='seen'], .none { color: var(--sw-warning-text); }
    .st[data-state='handled'] { color: var(--sw-success-text); }
    /* PAGING-SETTING-2439: the long lists scroll - every row, the list scrolls inside the panel, the page does not */
    :host([data-long-lists='scroll']) sw-table, :host([data-long-lists='scroll']) .cards { flex: 0 1 auto; min-block-size: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
    @media (prefers-reduced-motion: reduce) { .c { transition: none; } }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('resize', this.onResize);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.onResize);
  }

  private table(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('sw-table');
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('phone')) this.fit.reset();
  }

  private stateOf(i: Incident): IncidentQueueState {
    return i.queue?.state ?? 'waiting';
  }

  private typeBadge(i: Incident) {
    const urgency = i.queue?.urgency ?? 'low';
    return html`<sw-badge filled kind=${URGENCY_KIND[urgency]} label=${i.type_label ?? ''} title=${it(URGENCY_KEY[urgency])} data-urgency=${urgency}></sw-badge>`;
  }

  private time(i: Incident): string {
    return elapsed(i.queue?.since ?? i.opened_at, this.now);
  }

  /** Who handles it: the name, "(me)", a handler who cannot handle it any more, or nobody. */
  private handler(i: Incident): { text: string; none: boolean } {
    const a = i.assignee;
    if (!a) return { text: it('qNobody'), none: true };
    if (a.available === false) return { text: `${a.name} · ${it('assigneeGone')}`, none: true };
    return { text: a.is_me ? `${a.name} (${it('assignMeTag')})` : a.name, none: false };
  }

  private place(i: Incident): string {
    return [i.building_name, i.floor_name].filter(Boolean).join(' · ');
  }

  private columns(): TableColumn<Incident>[] {
    return [
      { key: 'type', label: it('colType'), kind: 'status', render: (i) => this.typeBadge(i) },
      { key: 'title', label: it('colIncident'), kind: 'truncate', cellTitle: (i) => [i.title, this.place(i)].filter(Boolean).join(' · '),
        render: (i) => html`<span class="t1" dir="auto">${i.title}</span><span class="t2" dir="auto">${this.place(i) || it('qNoPlace')}</span>` },
      { key: 'state', label: it('colState'), kind: 'status', render: (i) => html`<span class="chip" data-tone=${STATE_TONE[this.stateOf(i)]}>${it(STATE_KEY[this.stateOf(i)])}</span>` },
      { key: 'time', label: it('colWait'), cellTitle: (i) => it(this.stateOf(i) === 'handled' ? 'qSinceTaken' : 'qSinceOpen'), render: (i) => html`<span class="num">${this.time(i)}</span>` },
      { key: 'handler', label: it('assignee'), kind: 'truncate', cellTitle: (i) => this.handler(i).text, render: (i) => {
        const h = this.handler(i);
        return html`<span dir="auto" style=${h.none ? 'color: var(--sw-warning-text)' : nothing}>${h.text}</span>`;
      } },
    ];
  }

  private card(i: Incident) {
    const st = this.stateOf(i);
    const h = this.handler(i);
    return html`<button type="button" class="c" data-queue-card=${i.id} @click=${() => navigate(`/investigate/incidents/${i.id}`)}>
      <span class="r1"><span class="t1 cut" dir="auto">${i.title}</span>${this.typeBadge(i)}</span>
      <span class="r2"><span class="st" data-state=${st}>${it(STATE_KEY[st])}</span><span class="num">${this.time(i)}</span>${st === 'waiting' && h.none && !i.assignee ? nothing
        : st === 'seen' && !i.assignee ? nothing : html`<span class="cut ${h.none ? 'none' : ''}" dir="auto">${h.text}</span>`}</span>
    </button>`;
  }

  render() {
    if (!this.rows.length) return html`<sw-state-panel icon="shield" state="empty" compact quiet heading=${it('qEmpty')} hint=${it('qEmptyHint')} data-queue-empty></sw-state-panel>`;
    const p = pageOf(this.rows, this.page, perPageFor(this.lists.paged, this.fit.take(queuePerPage(this.height, this.phone)), this.rows.length));
    return html`${this.phone
      ? html`<div class="cards">${p.rows.map((i) => this.card(i))}</div>`
      : html`<sw-table bare .columns=${this.columns() as unknown as TableColumn[]} .rows=${p.rows as unknown as Record<string, unknown>[]}
          .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-queue-row': String(r.id), 'data-state': this.stateOf(r as unknown as Incident) })}
          @row-select=${(e: CustomEvent<{ id: string }>) => navigate(`/investigate/incidents/${e.detail.id}`)}></sw-table>`}
      ${p.pages > 1 ? html`<sw-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'incident-queue': IncidentQueue;
  }
}
