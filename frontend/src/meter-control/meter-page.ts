import { html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-segmented';
import '../components/sw-icon';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import type { MeterDetail } from '../api/electricity-meters';
import { ElecMeterCard, STATUS_CLASS, STATUS_LABEL } from '../electricity/meter-card';
import { energyAccess } from '../electricity/access';
import { fmtKwh } from '../electricity/format';
import { href } from '../electricity/elec-routes';
import { mt } from '../i18n/meter-control';
import './meter-now';
import { typeName } from './fixtures';
import { isLate, isOld, read, type ControlMeter, type MeterAlert } from './model';
import { alertText, alertWhy, alertsText, go, meterHref, readText, whyNot } from './parts';

/** The five parts of a meter's page. A desktop shows them on two screens, a tablet on three, a phone one at a time. */
export const PARTS = ['now', 'charts', 'use', 'readings', 'manage'] as const;
type Part = (typeof PARTS)[number];

/**
 * METER-CONTROL-2780 (MOCKUP): the one page of a meter. It IS the meter card (`elec-meter-card`): the same reading, consumption chart, counter
 * lives, manual readings, calibration, dialogs and actions, by the same code - with room, so what the card holds in a drawer stands beside the
 * values of now and their history (meter-now.ts). The first screen (now, charts, consumption) never scrolls; readings and management are a
 * document, like an account, and grow with what is in them.
 */
@customElement('elec-meter-page')
export class ElecMeterPage extends ElecMeterCard {
  @property({ attribute: false }) meter: ControlMeter | null = null;
  @property({ attribute: false }) meters: readonly ControlMeter[] = [];
  @property({ attribute: false }) alerts: readonly MeterAlert[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';
  /** Where "back" goes: the page the meter was opened from, else the list (null). */
  @property() back: string | null = null;

  static styles = [
    ElecMeterCard.styles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
        block-size: 100%;
      }
      .top {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
        min-inline-size: 0;
      }
      .who {
        display: grid;
        gap: 0.15rem;
        min-inline-size: 0;
        line-height: 1.3;
      }
      h2 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .who p {
        display: flex;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-3);
        margin: 0;
        min-inline-size: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .cut {
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .link {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-inline-size: 0;
        color: var(--sw-accent-text);
        font-weight: var(--sw-fw-semibold);
        text-decoration: none;
      }
      .link sw-icon {
        flex: none;
      }
      .link:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        border-radius: var(--sw-r-2xs);
      }
      .push {
        margin-inline-start: auto;
      }
      .nav {
        display: flex;
        flex: none;
        gap: var(--sw-s-1);
      }
      .readat {
        flex: none;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .note {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        padding: var(--sw-s-2) var(--sw-s-3);
        border-radius: var(--sw-r-sm);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-medium);
      }
      .note.never,
      .note.late {
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
      }
      :host > sw-segmented {
        flex: none;
        align-self: flex-start;
      }
      :host([layout='phone']) > sw-segmented {
        align-self: stretch;
      }
      .live {
        flex: 1 1 0;
        min-block-size: 0;
      }
      .pane {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .pane svg.chart {
        flex: 0 1 auto;
        min-block-size: 0;
        margin-block: auto;
      }
      .figs {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-5);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .figs b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      /* ---- readings, calibration and management: a document */
      .care {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
        align-items: start;
        gap: var(--sw-s-3);
        padding-block-end: var(--sw-s-4);
      }
      .care .pane {
        overflow: visible;
      }
      .care .kv {
        grid-template-columns: 7rem minmax(0, 1fr);
      }
      .care .kv dd a {
        color: var(--sw-accent-text);
      }
      :host([layout='mid']) .care,
      :host([layout='phone']) .care {
        grid-template-columns: minmax(0, 1fr);
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .top {
        flex-wrap: wrap;
      }
      :host([layout='phone']) .who {
        flex: 1 1 0;
      }
      :host([layout='phone']) .who p {
        flex-wrap: wrap;
      }
    `,
  ];

  private get part(): Part {
    const p = this.params.get('part') as Part | null;
    return p && PARTS.includes(p) ? p : 'now';
  }

  render() {
    const d = this.detail;
    if (this.phase === 'error') return html`<sw-state-panel state="error" heading=${this.texts().loadError} hint=${this.error} actionLabel=${this.texts().retry} @action=${() => void this.load()}></sw-state-panel>`;
    if (!d || !this.meter) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const { layout, part } = this;
    const care = part === 'readings' || part === 'manage';
    const parts: [string, string][] = layout === 'phone' ? PARTS.map((p) => [p, p === 'readings' ? mt('ps_readings') : mt(`part_${p}`)])
      : layout === 'mid' ? [['now', mt('part_now')], ['charts', mt('mid_charts')], ['readings', mt('view_care')]] : [['now', mt('view_live')], ['readings', mt('view_care')]];
    const at = layout === 'phone' ? part : care ? 'readings' : layout === 'mid' && part !== 'now' ? 'charts' : 'now';
    const tabs = html`<sw-segmented size="sm" ?block=${layout === 'phone'} label=${mt('parts')} .value=${at} .options=${parts.map(([value, label]) => ({ value, label, attrs: { 'data-part': value } }))}
      @change=${(e: CustomEvent<SegmentedChange>) => go(this, { part: e.detail.value === 'now' ? null : e.detail.value })}></sw-segmented>`;
    return html`${this.top(d, this.meter, layout === 'wide' ? tabs : nothing)}${this.banner(this.meter)}${layout === 'wide' ? nothing : tabs}
      ${care ? this.care(d, this.meter, layout === 'phone' ? part : 'all') : this.live(d, this.meter, at)}${this.renderDialogs()}`;
  }

  // ---- who it is, whom it belongs to, its state, when it was read
  private top(d: MeterDetail, m: ControlMeter, tabs: TemplateResult | typeof nothing): TemplateResult {
    const list = this.meters;
    const i = list.findIndex((x) => x.id === m.id);
    const step = (n: number) => list[(i + n + list.length) % list.length];
    const phone = this.layout === 'phone';
    const alert = alertsText(this.alerts);
    const bills = energyAccess().bills;
    const t = m.detailReadAt;
    return html`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${mt('backAll')} title=${mt('backAll')} @click=${() => (this.back ? (window.location.hash = this.back) : go(this, { meter: null, part: null, from: null }, true))}></sw-button>
      <div class="who"><h2><span class="cut" title=${d.name} data-meter-name>${d.name}</span><span class="chip ${STATUS_CLASS[d.status]}" data-meter-status=${d.status}>${STATUS_LABEL[d.status]}</span>${d.main && !phone ? html`<span class="chip c-acc nodot" data-meter-main>${mt('of_main')}</span>` : nothing}${alert && !phone ? html`<span class="chip c-warn">${alert}</span>` : nothing}</h2>
        <p>${m.customer ? (bills && m.customerId ? html`<a class="link" href=${href.customer(m.customerId)} data-meter-customer title=${m.customer}><sw-icon name="user" size="14"></sw-icon><span class="cut">${m.customer}</span></a>` : html`<span class="cut" title=${m.customer}>${m.customer}</span>`) : html`<span class="mut">${m.accounts.length > 1 ? mt('sharedMeter') : m.role === 'unit' ? mt('noCustomer') : typeName(m.type)}</span>`}
          ${m.accounts.map((a) => html`<a class="link" href=${href.account(a.id)} data-meter-account=${a.id} title=${a.name}><sw-icon name="list" size="14"></sw-icon><span class="cut">${a.name}</span></a>`)}</p></div>
      <span class="push"></span>
      ${phone ? nothing : html`<span class="readat" title=${mt('every')}>${d.status === 'paused' ? nothing : isLate(m) || isOld(m) ? readText(m, t) : mt('readAgo', { t: readText(m, t) })}</span>`}
      ${tabs}
      <div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${mt('prevMeter')} title=${step(-1)?.name ?? ''} @click=${() => go(this, { meter: step(-1)?.id ?? m.id })}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${mt('nextMeter')} title=${step(1)?.name ?? ''} @click=${() => go(this, { meter: step(1)?.id ?? m.id })}></sw-button></div>
    </div>`;
  }

  private banner(m: ControlMeter): TemplateResult | typeof nothing {
    const a = this.alerts[0];
    if (!a) return isLate(m) || isOld(m) ? html`<div class="note late" role="status"><sw-icon name="clock" size="16"></sw-icon><span>${whyNot(read(m, 'power'), 'power')}</span></div>` : nothing;
    const text = a.kind === 'silent' ? whyNot(read(m, 'power'), 'power') : [alertText(a), alertWhy(a)].filter(Boolean).join(', ');
    return html`<div class="note ${a.kind}" role="status"><sw-icon name=${a.kind === 'never' ? 'info' : 'warning'} size="16"></sw-icon><span>${text}</span></div>`;
  }

  // ---- 1 now, 2 charts, 3 consumption (the card's chart and ranges, with the three figures of the meters page)
  private live(d: MeterDetail, m: ControlMeter, at: string): TemplateResult {
    const use = html`<div class="card pane" slot="use" data-meter-use>${this.renderUse()}
      <div class="figs">${([['counterNow', d.reading_kwh], ['today', d.today_kwh], ['month', d.month_kwh]] as const).map(([k, v]) => html`<span>${mt(k)} <b class="num" data-fig=${k}>${fmtKwh(v)}</b></span>`)}<span class="mut">${mt('kwh')}</span></div></div>`;
    if (at === 'use') return use;
    return html`<mc-meter-now class="live" layout=${this.layout} part=${this.layout === 'wide' ? 'all' : at} .meter=${m} .meters=${this.meters} .params=${this.params}>${this.layout === 'phone' ? nothing : use}</mc-meter-now>`;
  }

  // ---- 4 readings and calibration, 5 management
  private care(d: MeterDetail, m: ControlMeter, part: Part | 'all'): TemplateResult {
    const board = this.meters.find((x) => x.id === m.parent);
    const readings = html`<div class="card pane" data-meter-readings>${this.renderReadings()}</div>`;
    const manage = html`<div class="card pane" data-meter-manage><h3>${mt('part_manage')}</h3>${this.renderFacts(d)}
        <dl class="kv">${board ? html`<dt>${mt('feeds')}</dt><dd><a href=${meterHref(board.id)}>${board.name}</a> <span class="mut">${mt('treeBy')}</span></dd>` : nothing}
          ${m.model ? html`<dt>${mt('model')}</dt><dd><span class="num">${m.model}</span></dd><dt>${mt('address')}</dt><dd>${mt('addressIs', { g: m.gateway, a: m.address })}</dd>` : nothing}</dl>
        ${this.renderEpochs(d)}${this.renderManage(d)}</div>`;
    return html`<div class="care" data-meter-card=${d.id}>${part === 'manage' ? nothing : readings}${part === 'readings' ? nothing : manage}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-meter-page': ElecMeterPage;
  }
}
