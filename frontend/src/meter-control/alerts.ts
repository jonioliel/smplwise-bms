import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import { typeName } from './fixtures';
import { ALERT_KINDS, LIMITS, VOLT_HIGH, VOLT_LOW, type AlertKind, type ControlMeter, type MeterAlert } from './model';
import { ALERT_ICON, BoxController, alertName, alertText, alertWhy, go, meterHref, sinceText } from './parts';
import { cardLook, mcCss, seriesCss } from './styles';

/**
 * METER-CONTROL-2780 (MOCKUP): what needs a look - by kind, the heaviest first, each line with the value, the limit it passed, since when, and
 * a way to the meter. A meter that never counted is kept apart from the faults: it is a check of the wiring, not an alarm.
 */
@customElement('mc-alerts')
export class McAlerts extends LitElement {
  @property({ attribute: false }) meters: readonly ControlMeter[] = [];
  @property({ attribute: false }) alerts: ReadonlyMap<string, readonly MeterAlert[]> = new Map();
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  /** The setting of the meters page: after how long without a reading a meter does not report (minutes). */
  @property({ type: Number }) silentAfter = 60;
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';
  @state() private page = 1;
  private readonly box = new BoxController(this, '.list');

  static styles = [
    seriesCss,
    mcCss,
    css`
      :host {
        display: grid;
        grid-template-columns: 19rem minmax(0, 1fr);
        gap: var(--sw-s-4);
        min-block-size: 0;
        block-size: 100%;
      }
      .kinds {
        display: grid;
        align-content: start;
        gap: var(--sw-s-1);
      }
      .kind {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        column-gap: var(--sw-s-3);
        padding: var(--sw-s-2) var(--sw-s-3);
        border: thin solid transparent;
        border-radius: var(--sw-r-sm);
        background: none;
        color: var(--sw-text);
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .kind b {
        font-weight: var(--sw-fw-semibold);
      }
      .kind small {
        grid-column: 2;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .kind .n {
        grid-column: 3;
        grid-row: 1 / 3;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .kind[aria-pressed='true'] {
        background: var(--sw-surface);
        border-color: var(--sw-border-strong);
      }
      .kind[disabled] {
        opacity: 0.55;
        cursor: default;
      }
      .kind:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      .ic {
        display: grid;
        place-items: center;
        flex: none;
        inline-size: 2rem;
        block-size: 2rem;
        border-radius: var(--sw-r-xs);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .kind .ic {
        grid-row: 1 / 3;
      }
      .ic.silent {
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .ic.never,
      .ic.all {
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
      }
      @media (hover: hover) and (pointer: fine) {
        .kind:not([disabled]):hover {
          background: var(--sw-surface-2);
        }
        .row:hover {
          background: var(--sw-surface-2);
        }
      }
      .main {
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        min-inline-size: 0;
        ${cardLook}
        overflow: hidden;
      }
      .list {
        flex: 1 1 0;
        margin-block-start: var(--sw-s-2);
        min-block-size: 0;
        overflow: hidden;
      }
      .row {
        display: grid;
        grid-template-columns: auto minmax(0, 1.15fr) minmax(0, 1.35fr) minmax(0, 0.8fr) auto;
        align-items: center;
        gap: var(--sw-s-3);
        block-size: 3.5rem;
        box-sizing: border-box;
        padding-inline: var(--sw-s-4);
        border-block-end: thin solid var(--sw-border);
        color: var(--sw-text);
        text-decoration: none;
        line-height: 1.35;
      }
      .row:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -0.15rem;
      }
      .row .two {
        display: grid;
        min-inline-size: 0;
      }
      .row b {
        font-weight: var(--sw-fw-semibold);
      }
      .row small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .row .since {
        text-align: end;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .foot {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-3);
        min-block-size: 3rem;
        padding-inline: var(--sw-s-4);
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      :host([layout='mid']) {
        grid-template-columns: 15rem minmax(0, 1fr);
      }
      :host([layout='mid']) .kind .cut {
        white-space: normal;
        line-height: 1.3;
      }
      :host([layout='mid']) .row {
        grid-template-columns: auto minmax(0, 1fr) minmax(0, 1.3fr) auto;
      }
      :host([layout='phone']) {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .kinds {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      :host([layout='phone']) .kind {
        grid-template-columns: minmax(0, 1fr) auto;
        column-gap: var(--sw-s-1);
        min-block-size: 2.75rem;
        padding: var(--sw-s-1) var(--sw-s-2);
        border-color: var(--sw-border);
        background: var(--sw-surface);
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .kind[aria-pressed='true'] {
        border-color: var(--sw-accent);
        box-shadow: inset 0 0 0 0.06rem var(--sw-accent);
      }
      :host([layout='phone']) .kind .ic,
      :host([layout='phone']) .kind small {
        display: none;
      }
      :host([layout='phone']) .kind .n {
        grid-column: 2;
        grid-row: 1;
        font-size: var(--sw-fs-md);
      }
      :host([layout='phone']) .row {
        grid-template-columns: auto minmax(0, 1fr) auto;
        block-size: 4rem;
        padding-inline: var(--sw-s-3);
      }
    `,
  ];

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('params')) this.page = 1;
  }

  render() {
    const all = [...this.alerts.values()].flat().sort((a, b) => ALERT_KINDS.indexOf(a.kind) - ALERT_KINDS.indexOf(b.kind) || (b.since ?? 0) - (a.since ?? 0));
    const asked = this.params.get('kind') as AlertKind | null;
    const kind = asked && ALERT_KINDS.includes(asked) ? asked : null;
    const faults = all.filter((a) => a.kind !== 'never');
    const list = kind ? all.filter((a) => a.kind === kind) : faults;
    const rowH = this.layout === 'phone' ? 64 : 56;
    const per = Math.max(3, Math.floor(this.box.h / rowH));
    const pages = Math.ceil(list.length / per);
    const page = Math.min(this.page, Math.max(1, pages));
    const limit = (k: AlertKind) => mt(`lim_${k}` as MeterControlKey, { lo: VOLT_LOW.toFixed(0), hi: VOLT_HIGH.toFixed(0), pct: LIMITS.spreadPct, a: LIMITS.spreadMinA, pf: LIMITS.pf, gap: LIMITS.gapPct, n: this.silentAfter });
    const phone = this.layout === 'phone';
    const card = (k: AlertKind | null, n: number, name: string, small: string): TemplateResult => html`<button class="kind" type="button" aria-pressed=${kind === k} ?disabled=${!n} @click=${() => go(this, { kind: k })}>
      <span class="ic ${k ?? 'all'}"><sw-icon name=${k ? ALERT_ICON[k] : 'list'} size="17"></sw-icon></span><b class="cut" title=${name}>${name}</b><small class="cut" title=${small}>${small}</small><span class="n num">${n}</span></button>`;
    return html`<div class="kinds" role="group" aria-label=${mt('alerts')}>${phone ? nothing : card(null, faults.length, mt('allFaults'), mt('lim_all'))}
        ${ALERT_KINDS.map((k) => card(k, all.filter((a) => a.kind === k).length, phone ? mt(`ph_${k}`) : alertName(k), limit(k)))}</div>
      <div class="main"><div class="list" data-mc-alerts>${list.length ? (this.box.h ? list.slice((page - 1) * per, page * per).map((a) => this.row(a)) : nothing) : html`<sw-state-panel state="empty" icon="check" heading=${mt('noAlerts')}></sw-state-panel>`}</div>
        ${kind === 'never' || kind === 'gap' || pages > 1 ? html`<div class="foot"><span>${kind === 'never' ? mt('neverHint') : kind === 'gap' ? mt('treeFrom') : ''}</span>${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : nothing}</div>` : nothing}</div>`;
  }

  private row(a: MeterAlert): TemplateResult {
    const m = a.meter;
    const board = this.meters.find((x) => x.id === m.parent)?.name ?? '';
    const icon = html`<span class="ic ${a.kind}"><sw-icon name=${ALERT_ICON[a.kind]} size="17"></sw-icon></span>`;
    const since = a.since === null ? mt('sinceStart') : mt('since', { t: sinceText(a.since) });
    const go2 = html`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;
    if (this.layout === 'phone') return html`<a class="row" href=${meterHref(m.id)}>${icon}<span class="two"><b class="cut">${m.name}</b><small class="cut" title=${alertText(a)}>${alertText(a)}</small></span><span class="since">${a.since === null ? '' : sinceText(a.since)}</span></a>`;
    return html`<a class="row" href=${meterHref(m.id)}>${icon}
      <span class="two"><b class="cut" title=${m.name}>${m.name}</b><small class="cut">${m.customer ?? (m.accounts.length > 1 ? mt('sharedMeter') : m.role === 'unit' ? mt('noCustomer') : typeName(m.type))}</small></span>
      <span class="two"><b class="cut" title=${alertText(a)}>${alertText(a)}</b><small class="cut">${[since, a.kind === 'never' ? '' : alertWhy(a)].filter(Boolean).join(', ')}</small></span>
      ${this.layout === 'mid' ? nothing : html`<span class="two"><span class="cut">${m.floorName}</span><small class="cut">${board}</small></span>`}${go2}</a>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-alerts': McAlerts;
  }
}
