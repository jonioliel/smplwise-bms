import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { describeError } from '../api/client';
import { controlApi } from '../api/electricity-control';
import { href } from '../electricity/elec-routes';
import { alertOn, type Control } from './data';
import { ALERT_KINDS, TIMED_KINDS, type AlertKind, type MeterAlert } from './model';
import { ALERT_ICON, BoxController, alertName, alertText, alertWhy, go, lasted, meterHref } from './parts';
import { cardLook, mcCss, seriesCss } from './styles';
import { sinceText } from './when';

/**
 * METER-CONTROL-2780: what needs a look - by kind, the heaviest first, each line with the value, the limit it passed, since when, and a way to the
 * meter; and beside them the ones that ended, with how long they lasted. A meter that never counted is kept apart from the faults: it is a check
 * of the wiring, not an alarm.
 */
@customElement('mc-alerts')
export class McAlerts extends LitElement {
  @property({ attribute: false }) data: Control | null = null;
  /** Whether this person may change the limits. */
  @property({ type: Boolean }) canManage = false;
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';
  @state() private page = 1;
  /** The alerts that ended, newest first, as far as they were asked for; null = not read yet. */
  @state() private past: { kind: AlertKind | null; items: MeterAlert[]; next: string | null } | null = null;
  @state() private failed = '';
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
      .bar {
        flex: none;
        display: flex;
        padding: var(--sw-s-3) var(--sw-s-4) 0;
      }
      .set {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-2);
        padding: var(--sw-s-2) var(--sw-s-3);
        color: var(--sw-accent-text);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        text-decoration: none;
      }
      .set:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        border-radius: var(--sw-r-2xs);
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
        grid-template-columns: auto minmax(0, 1fr) minmax(0, 1.9fr) auto;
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
    if (!changed.has('params')) return;
    this.page = Math.max(1, Number(this.params.get('page')) || 1);
    if (this.ended && (!this.past || this.past.kind !== this.kind)) {
      this.past = null;
      void this.readPast(this.kind);
    }
  }
  private get ended(): boolean {
    return this.params.get('ended') === '1';
  }
  private get kind(): AlertKind | null {
    const asked = this.params.get('kind') as AlertKind | null;
    return asked && ALERT_KINDS.includes(asked) ? asked : null;
  }
  private async readPast(kind: AlertKind | null, before: string | null = null): Promise<void> {
    this.failed = '';
    try {
      const got = await controlApi().alerts({ state: 'ended', kind, limit: 100, before });
      if (kind !== this.kind) return;
      const known = new Map((this.data?.meters ?? []).map((m) => [m.id, m]));
      // an alert of a meter that is not on this page any more (another building, a removed meter) has no page to open
      const items = got.items.flatMap((a) => (known.has(a.meter_id) ? [alertOn(known.get(a.meter_id) as MeterAlert['meter'], a)] : []));
      this.past = { kind, items: before ? [...(this.past?.items ?? []), ...items] : items, next: got.next_before };
    } catch (err) {
      this.failed = describeError(err);
    }
  }

  render() {
    const { data, kind, ended } = this;
    if (!data) return nothing;
    const all = [...data.alerts.values()].flat().sort((a, b) => ALERT_KINDS.indexOf(a.kind) - ALERT_KINDS.indexOf(b.kind) || (b.since ?? 0) - (a.since ?? 0));
    const faults = all.filter((a) => a.kind !== 'never');
    const list = ended ? (this.past?.items ?? []) : kind ? all.filter((a) => a.kind === kind) : faults;
    const phone = this.layout === 'phone';
    const per = Math.max(3, Math.floor(this.box.h / (phone ? 64 : 56)));
    const pages = Math.ceil(list.length / per);
    const page = Math.min(this.page, Math.max(1, pages));
    const l = data.limits;
    const limit = (k: AlertKind) => mt(`lim_${k}` as MeterControlKey, { lo: Math.round(l.voltage_low), hi: Math.round(l.voltage_high), pct: l.spread_pct, a: l.spread_min_a, pf: l.pf_min, gap: l.gap_pct, n: l.silent_after_minutes });
    const card = (k: AlertKind | null, n: number, name: string, small: string): TemplateResult => html`<button class="kind" type="button" aria-pressed=${kind === k} ?disabled=${!n && !ended && kind !== k} @click=${() => go(this, { kind: kind === k ? null : k })}>
      <span class="ic ${k ?? 'all'}"><sw-icon name=${k ? ALERT_ICON[k] : 'list'} size="17"></sw-icon></span><b class="cut" title=${name}>${name}</b><small class="cut" title=${small}>${small}</small>${ended ? nothing : html`<span class="n num">${n}</span>`}</button>`;
    const body = ended && this.failed ? html`<sw-state-panel state="error" heading=${mt('historyFailed')} hint=${this.failed} @action=${() => void this.readPast(kind)}></sw-state-panel>`
      : ended && !this.past ? html`<sw-state-panel state="loading"></sw-state-panel>`
        : list.length ? (this.box.h ? list.slice((page - 1) * per, page * per).map((a) => this.row(a)) : nothing) : html`<sw-state-panel state="empty" icon="check" heading=${mt(ended ? 'noPast' : 'noAlerts')}></sw-state-panel>`;
    const more = ended && page >= pages ? (this.past?.next ?? null) : null;
    return html`<div class="kinds" role="group" aria-label=${mt('alerts')}>${phone ? nothing : card(null, faults.length, mt('allFaults'), mt('lim_all'))}
        ${(ended || !all.some((a) => a.kind === 'limit') ? TIMED_KINDS : ALERT_KINDS).map((k) => card(k, all.filter((a) => a.kind === k).length, phone ? mt(`ph_${k}`) : alertName(k), limit(k)))}
        ${this.canManage && !phone ? html`<a class="set" href=${href.settings('meter-alerts')}><sw-icon name="edit" size="15"></sw-icon>${mt('changeLimits')}</a>` : nothing}</div>
      <div class="main"><div class="bar"><sw-segmented size="sm" ?block=${phone} label=${mt('alerts')} .value=${ended ? 'ended' : 'open'} .options=${[{ value: 'open', label: mt('openNow') }, { value: 'ended', label: mt('endedOnes') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => go(this, { ended: e.detail.value === 'ended' ? '1' : null })}></sw-segmented></div>
        <div class="list" data-mc-alerts>${body}</div>
        ${(!ended && (kind === 'never' || kind === 'gap')) || pages > 1 || more ? html`<div class="foot"><span>${ended ? '' : kind === 'never' ? mt('neverHint') : kind === 'gap' ? mt('treeFrom') : ''}</span>
          ${more ? html`<button class="linkbtn" type="button" @click=${() => void this.readPast(kind, more)}>${mt('older')}</button>` : nothing}
          ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => go(this, { page: String(e.detail.page) })}></sw-pager>` : nothing}</div>` : nothing}</div>`;
  }

  private row(a: MeterAlert): TemplateResult {
    const m = a.meter;
    const board = this.data?.meters.find((x) => x.id === m.parent)?.name ?? '';
    const icon = html`<span class="ic ${a.kind}"><sw-icon name=${ALERT_ICON[a.kind]} size="17"></sw-icon></span>`;
    const since = a.since === null ? mt('sinceStart') : a.until === null ? mt('since', { t: sinceText(a.since) }) : `${sinceText(a.since)}, ${lasted(a.until - a.since)}`;
    const more = [since, a.kind === 'never' || a.until !== null ? '' : alertWhy(a)].filter(Boolean).join(', ');
    const go2 = html`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;
    if (this.layout === 'phone') return html`<a class="row" href=${meterHref(m.id)}>${icon}<span class="two"><b class="cut" title=${m.name}>${m.name}</b><small class="cut" title=${alertText(a)}>${alertText(a)}</small></span><span class="since">${a.since === null ? '' : sinceText(a.since)}</span></a>`;
    return html`<a class="row" href=${meterHref(m.id)}>${icon}
      <span class="two"><b class="cut" title=${m.name}>${m.name}</b><small class="cut" title=${m.whose}>${m.whose}</small></span>
      <span class="two"><b class="cut" title=${alertText(a)}>${alertText(a)}</b><small class="cut" title=${more}>${more}</small></span>
      ${this.layout === 'mid' ? nothing : html`<span class="two"><span class="cut" title=${m.floorName}>${m.floorName}</span><small class="cut" title=${board}>${board}</small></span>`}${go2}</a>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-alerts': McAlerts;
  }
}
