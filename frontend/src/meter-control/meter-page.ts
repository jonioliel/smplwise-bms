import { LitElement, html, css, nothing, svg, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-segmented';
import '../components/sw-icon';
import type { SegmentedChange } from '../components/sw-segmented';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import './chart';
import { clock, type ChartLine } from './chart';
import { RANGES, areaName, daysOf, floorName, historyOf, spanOf, typeName, type Range } from './fixtures';
import {
  LIMITS, PHASES, PHASE_KEYS, UNITS, VOLT_HIGH, VOLT_LOW, fixed, gapOf, num, read, show, showLoad, spread, stateOf, statsOf,
  type ControlMeter, type MeterAlert, type ValueKey,
} from './model';
import { ago, alertText, alertWhy, calc, chip, chipText, go, meterHref, val, vname, whyNot } from './parts';
import { mcCss, seriesCss } from './styles';

type Section = 'values' | 'chart' | 'use' | 'about';
const METRICS = ['power', 'voltage', 'current', 'power_factor'] as const;
type Metric = (typeof METRICS)[number];

/**
 * METER-CONTROL-2780 (MOCKUP): one meter on one page - its load, the 25 values with the three phases side by side, the balance, the history with
 * the least and the greatest value, the use of the last days, whom it belongs to and how it is read. A desktop shows all of it at once; a tablet
 * and a phone show it in parts (never a scroll).
 */
@customElement('mc-meter-page')
export class McMeterPage extends LitElement {
  @property({ attribute: false }) meter: ControlMeter | null = null;
  @property({ attribute: false }) meters: readonly ControlMeter[] = [];
  @property({ attribute: false }) alerts: ReadonlyMap<string, readonly MeterAlert[]> = new Map();
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';

  static styles = [
    seriesCss,
    mcCss,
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
        gap: var(--sw-s-3);
        min-inline-size: 0;
      }
      .who {
        display: grid;
        min-inline-size: 0;
        line-height: 1.3;
      }
      h2 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        margin: 0;
        min-inline-size: 0;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .who p {
        display: flex;
        gap: var(--sw-s-2);
        margin: 0;
        min-inline-size: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .push {
        margin-inline-start: auto;
      }
      .readat {
        display: grid;
        justify-items: end;
        flex: none;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        line-height: 1.35;
        white-space: nowrap;
      }
      .readat small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .nav {
        display: flex;
        gap: var(--sw-s-1);
        flex: none;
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
      .note.silent {
        background: var(--sw-danger-soft);
        color: var(--sw-danger-text);
      }
      .note.never {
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
      .grid {
        flex: 1 1 0;
        min-block-size: 0;
        display: grid;
        grid-template-columns: 17rem minmax(0, 1fr) 18rem;
        grid-template-rows: auto minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        background: var(--sw-surface);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-md);
      }
      h3 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      /* ---- the load and the power triangle */
      .hero {
        align-self: flex-start;
        font-size: 3rem;
        font-weight: var(--sw-fw-semibold);
        letter-spacing: -0.03em;
        line-height: 1.1;
      }
      .hero .u {
        font-size: var(--sw-fs-lg);
        letter-spacing: 0;
      }
      .hero.none {
        color: var(--sw-text-3);
      }
      .last {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        line-height: 1.4;
      }
      .tri {
        display: block;
        inline-size: 100%;
        max-inline-size: 16rem;
        margin-block-start: auto;
        direction: ltr;
      }
      .tri text {
        fill: var(--sw-text-2);
        font-size: 0.8rem;
        font-variant-numeric: tabular-nums;
        font-family: inherit;
      }
      .tri path {
        fill: color-mix(in oklab, var(--mc-1) 9%, transparent);
        stroke: none;
      }
      .tri line {
        stroke: var(--sw-text-3);
        stroke-width: 1.5;
        stroke-linecap: round;
      }
      .tri .p {
        stroke: var(--mc-1);
        stroke-width: 3;
      }
      .pfl {
        display: flex;
        align-items: baseline;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .pfl b {
        font-size: var(--sw-fs-lg);
        color: var(--sw-text);
      }
      /* ---- the matrix of the values */
      .mx {
        flex: 1;
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) repeat(4, minmax(0, 1fr));
        grid-template-rows: auto repeat(6, minmax(2.1rem, 1fr));
      }
      .mx > div {
        display: contents;
      }
      .mx span[role] {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: var(--sw-s-2);
        padding-inline: var(--sw-s-2);
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-medium);
      }
      .mx span[role='columnheader'] {
        min-block-size: 1.7rem;
        border: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .mx span[role='rowheader'] {
        justify-content: flex-start;
        padding-inline-start: 0;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-regular);
        color: var(--sw-text-2);
      }
      .mx .sum {
        background: var(--sw-surface-2);
        font-weight: var(--sw-fw-semibold);
      }
      .mx .warn {
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
        border-radius: var(--sw-r-xs);
      }
      .mx .nil {
        color: var(--sw-text-3);
        font-weight: var(--sw-fw-regular);
        font-size: var(--sw-fs-sm);
      }
      .whole {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        border-block-start: thin solid var(--sw-border-strong);
        padding-block-start: var(--sw-s-2);
      }
      .whole div {
        display: grid;
        min-inline-size: 0;
      }
      .whole small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .whole b {
        justify-self: start;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
      }
      /* ---- the balance of the phases */
      .bal {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 0.7rem var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
        font-size: var(--sw-fs-md);
      }
      .bal .bar {
        position: relative;
        block-size: 0.8rem;
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface-3);
      }
      .bal .bar i {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        border-radius: var(--sw-r-pill);
        background: var(--c);
      }
      .bal .bar u {
        position: absolute;
        inset-block: -0.2rem;
        inline-size: 0.1rem;
        background: var(--sw-text-2);
      }
      .phase {
        display: inline-flex;
        align-items: center;
        gap: 0.4em;
        font-weight: var(--sw-fw-semibold);
      }
      .rail {
        position: relative;
        block-size: 2.1rem;
        direction: ltr;
        margin-block-start: 0.35rem;
      }
      .rail .track {
        position: absolute;
        inset-inline: 0;
        inset-block-start: 0.35rem;
        block-size: 0.35rem;
        border-radius: var(--sw-r-pill);
        background: linear-gradient(to right, var(--sw-warning) 0 14.3%, color-mix(in oklab, var(--sw-success) 45%, var(--sw-surface-3)) 14.3% 85.7%, var(--sw-warning) 85.7%);
        opacity: 0.75;
      }
      .rail b {
        position: absolute;
        inset-block-start: 0;
        inline-size: 0.3rem;
        block-size: 1.05rem;
        margin-inline-start: -0.15rem;
        border-radius: var(--sw-r-pill);
        background: var(--c);
        box-shadow: 0 0 0 0.1rem var(--sw-surface-solid);
      }
      .rail small {
        position: absolute;
        inset-block-start: 1.2rem;
        translate: -50% 0;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .line {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .line b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
      }
      /* ---- the chart */
      .bar1 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-2) var(--sw-s-3);
        flex-wrap: wrap;
      }
      .stats {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .stats b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .stats .phase {
        font-weight: var(--sw-fw-medium);
      }
      mc-chart,
      mc-bars {
        flex: 1 1 0;
        min-block-size: 5rem;
      }
      .uses {
        display: flex;
        justify-content: space-between;
        gap: var(--sw-s-2);
      }
      .uses div {
        display: grid;
        min-inline-size: 0;
      }
      .uses small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .uses b {
        justify-self: start;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
      }
      /* ---- the facts */
      dl {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 0.28rem var(--sw-s-3);
        margin: 0;
        font-size: var(--sw-fs-sm);
        line-height: 1.45;
      }
      dt {
        min-inline-size: 5.6em;
        color: var(--sw-text-3);
        white-space: nowrap;
      }
      dd {
        margin: 0;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .read {
        margin-inline-start: auto;
      }
      .facts dl + dl {
        margin-block-start: 0.5rem;
        padding-block-start: 0.5rem;
        border-block-start: thin solid var(--sw-border);
      }
      /* ---- tablet, phone */
      .grid[data-parts='values'],
      .grid[data-parts='chart'] {
        grid-template-columns: 17rem minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
      }
      .grid[data-parts='values'] .mxs {
        grid-row: 1 / 3;
        grid-column: 2;
      }
      .grid[data-parts='chart'] {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
        grid-template-rows: minmax(0, 1.35fr) minmax(0, 1fr);
      }
      .grid[data-parts='chart'] .facts {
        display: grid;
        grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
        gap: var(--sw-s-4);
      }
      .grid[data-parts='chart'] .facts dl {
        align-content: start;
        margin: 0;
        padding: 0;
        border: 0;
      }
      .grid[data-parts='chart'] .hist {
        grid-column: 1 / -1;
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .grid {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .grid[data-one] {
        grid-template-rows: minmax(0, 1fr);
      }
      :host([layout='phone']) section {
        padding: var(--sw-s-3);
      }
      :host([layout='phone']) .mxs {
        grid-row: auto;
        grid-column: auto;
      }
      :host([layout='phone']) .mx span[role] {
        font-size: var(--sw-fs-md);
        padding-inline: 0.2rem;
      }
      :host([layout='phone']) .mx {
        grid-template-columns: minmax(0, 1.05fr) repeat(3, minmax(0, 0.76fr)) minmax(0, 1.3fr);
        grid-template-rows: auto repeat(6, minmax(1.9rem, 1fr));
      }
      :host([layout='phone']) .mx .nil {
        font-size: var(--sw-fs-xs);
        line-height: 1.2;
        text-align: end;
      }
      :host([layout='phone']) .mx span[role='rowheader'],
      :host([layout='phone']) .mx span[role='columnheader'] {
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .powerline {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        flex-direction: row;
        flex-wrap: wrap;
      }
      :host([layout='phone']) .hero {
        font-size: 2.25rem;
      }
      :host([layout='phone']) dl {
        font-size: var(--sw-fs-md);
        gap: var(--sw-s-3);
      }
    `,
  ];

  private get shown(): Section {
    const p = this.params.get('part') as Section | null;
    return p && ['values', 'chart', 'use', 'about'].includes(p) ? p : 'values';
  }
  private get range(): Range {
    const r = this.params.get('range') as Range | null;
    return r && RANGES.includes(r) ? r : 'day';
  }
  private get metric(): Metric {
    const m = this.params.get('metric') as Metric | null;
    return m && METRICS.includes(m) ? m : 'power';
  }

  render() {
    const m = this.meter;
    if (!m) return nothing;
    const parts: TemplateResult = this.layout === 'wide'
      ? html`<div class="grid">${this.power(m)}${this.matrix(m)}${this.balance(m)}${this.about(m)}${this.history(m)}${this.use(m)}</div>`
      : this.layout === 'mid'
        ? this.shown === 'values' ? html`<div class="grid" data-parts="values">${this.power(m)}${this.matrix(m)}${this.balance(m)}</div>` : html`<div class="grid" data-parts="chart">${this.history(m)}${this.use(m)}${this.about(m)}</div>`
        : this.shown === 'values' ? html`<div class="grid">${this.power(m)}${this.matrix(m)}</div>` : html`<div class="grid" data-one>${this.shown === 'chart' ? this.history(m) : this.shown === 'use' ? this.use(m) : this.about(m)}</div>`;
    const sections: Section[] = this.layout === 'mid' ? ['values', 'chart'] : ['values', 'chart', 'use', 'about'];
    const part = this.layout === 'mid' && this.shown !== 'values' ? 'chart' : this.shown;
    return html`${this.top(m)}${this.note(m)}
      ${this.layout === 'wide' ? nothing : html`<sw-segmented size="sm" ?block=${this.layout === 'phone'} label=${mt('parts')} .value=${part} .options=${sections.map((s) => ({ value: s, label: mt((this.layout === 'mid' && s === 'chart' ? 'p_more' : `p_${s}`) as MeterControlKey) }))}
        @change=${(e: CustomEvent<SegmentedChange>) => go(this, { part: e.detail.value })}></sw-segmented>`}
      ${parts}`;
  }

  // ---- who it is, its state, when it was read
  private top(m: ControlMeter): TemplateResult {
    const list = this.meters;
    const i = list.findIndex((x) => x.id === m.id);
    const alerts = this.alerts.get(m.id) ?? [];
    const board = list.find((x) => x.id === m.parent);
    const phone = this.layout === 'phone';
    const step = (d: number) => list[(i + d + list.length) % list.length];
    return html`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly label=${mt('backAll')} title=${mt('backAll')} @click=${() => go(this, { meter: null, part: null }, true)}></sw-button>
      <div class="who"><h2><span class="cut" title=${m.name}>${m.name}</span>${this.layout === 'phone' && alerts.length ? nothing : chip(stateOf(alerts), chipText(alerts))}</h2>
        <p>${m.customer ? html`<button class="linkbtn" type="button" @click=${() => this.dispatchEvent(new CustomEvent('mc-customer', { bubbles: true, composed: true }))}><sw-icon name="user" size="14"></sw-icon><span class="cut" title=${m.customer}>${m.customer}</span></button>` : html`<span class="mut">${m.role === 'unit' ? mt('noCustomer') : typeName(m.type)}</span>`}
          ${phone ? nothing : html`<span class="cut">${floorName(m.floor)}, ${areaName(m.area)}</span>${board ? html`<span class="cut">${mt('fedBy', { name: board.name })}</span>` : nothing}`}</p></div>
      <span class="push"></span>
      ${phone ? nothing : html`<div class="readat"><span>${mt('readAgo', { t: ago(m.detailReadAt) })}</span><small>${mt('every')}</small></div>`}
      <div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${mt('prevMeter')} title=${step(-1)?.name ?? ''} @click=${() => go(this, { meter: step(-1)?.id ?? m.id })}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${mt('nextMeter')} title=${step(1)?.name ?? ''} @click=${() => go(this, { meter: step(1)?.id ?? m.id })}></sw-button></div>
    </div>`;
  }

  private note(m: ControlMeter): TemplateResult | typeof nothing {
    const a = (this.alerts.get(m.id) ?? [])[0];
    if (!a) return nothing;
    const text = a.kind === 'silent' ? whyNot(read(m, 'power'), 'power') : [alertText(a), alertWhy(a)].filter(Boolean).join(', ');
    return html`<div class="note ${a.kind}" role="status"><sw-icon name=${a.kind === 'never' ? 'info' : 'warning'} size="16"></sw-icon><span>${text}</span></div>`;
  }

  // ---- the load, and the triangle of the three powers
  private power(m: ControlMeter): TemplateResult {
    const p = read(m, 'power');
    const pf = num(m, 'power_factor');
    const s = num(m, 'apparent_power');
    const phone = this.layout === 'phone';
    const day = statsOf(historyOf(m, 'power', '', 'day'));
    return html`<section class="powerline"><h3>${mt('loadNow')}</h3>
      <span class="num hero ${p.value === null ? 'none' : ''}">${p.value === null ? '–' : html`${show('power', p.value)}<span class="u">kW</span>`}</span>
      ${p.value === null ? html`<span class="last">${whyNot(p, 'power')}</span>` : html`${day && day.max.v > 0 ? html`<span class="last">${mt('peakAt', { v: showLoad(day.max.v), time: clock(day.max.t) })}</span>` : nothing}${phone ? nothing : s ? (this.layout === 'wide' ? this.triangle(m) : nothing) : html`<span class="last">${mt('noLoad')}</span>`}`}
      <span class="pfl">${mt('v_power_factor')} ${pf === null || !s ? html`<span class="mut">–</span>` : html`<b class="num">${show('power_factor', pf)}</b><span class="mut">${mt(pf < 0 ? 'capacitive' : 'inductive')}</span>`}${phone && p.value !== null ? html`<span class="mut read">${mt('readAgo', { t: ago(m.powerReadAt) })}</span>` : nothing}</span></section>`;
  }
  private triangle(m: ControlMeter): TemplateResult {
    const p = num(m, 'power') ?? 0;
    const q = num(m, 'reactive_power') ?? 0;
    const s = num(m, 'apparent_power') ?? 1;
    const W = 160;
    const x = (p / s) * W + 14;
    // a small reactive part keeps its true angle: the drawing is to scale
    const h = (Math.abs(q) / s) * W;
    const up = q >= 0;
    const y0 = up ? h + 24 : 24;
    const y1 = up ? 24 : 24 + h;
    const H = h + 48;
    return html`<svg class="tri" viewBox="0 0 240 ${H}" role="img" aria-label=${mt('triSay', { p: show('power', p), q: show('reactive_power', q), s: show('apparent_power', s) })}>
      ${svg`<path d=${`M14 ${y0}H${x}V${y1}Z`}></path><line x1="14" y1=${y0} x2=${x} y2=${y1}></line><line x1=${x} y1=${y0} x2=${x} y2=${y1}></line><line class="p" x1="14" y1=${y0} x2=${x} y2=${y0}></line>
      <text x=${x + 8} y=${(y0 + y1) / 2 + 4}>${showLoad(q)} kvar</text>
      <text x=${x / 2} y=${up ? Math.max(14, y1 + (y0 - y1) / 2 - 12) : y1 - h / 2 + 24} text-anchor="middle">${showLoad(s)} kVA</text>
      <text x=${x / 2 + 7} y=${up ? y0 + 18 : y0 - 9} text-anchor="middle">${showLoad(p)} kW</text>`}</svg>`;
  }

  // ---- the 25 values
  private matrix(m: ControlMeter): TemplateResult {
    const outV = (v: number | null) => v !== null && (v < VOLT_LOW || v > VOLT_HIGH);
    const cell = (key: ValueKey, slot: '' | '1' | '2' | '3') => {
      const r = read(m, key, slot);
      const noLoad = key === 'power_factor' && r.value !== null && !num(m, 'apparent_power', slot);
      return html`<span role="cell" class="${slot ? '' : 'sum'} ${key === 'voltage' && outV(r.value) ? 'warn' : ''}">${noLoad ? html`<span class="mut" title=${mt('pfNoLoad')}>–</span>` : val(r, key)}</span>`;
    };
    return html`<section class="mxs"><h3>${mt('byPhase')}</h3>
      <div class="mx" role="table" aria-label=${mt('byPhase')} data-mc-matrix>
        <div role="row"><span role="columnheader"></span>${PHASES.map((s) => html`<span role="columnheader"><i class="key t${s}"></i>L${s}</span>`)}<span role="columnheader" class="sum">${mt('whole')}</span></div>
        ${PHASE_KEYS.map((key) => html`<div role="row"><span role="rowheader">${this.layout === 'phone' ? mt(`s_${key}` as MeterControlKey) : vname(key)}${UNITS[key] ? html`<span class="u">${UNITS[key]}</span>` : nothing}</span>
          ${PHASES.map((s) => cell(key, s))}${key === 'voltage' || key === 'current' ? html`<span role="cell" class="sum nil">${this.sp(m, key) === '–' || (key === 'current' && !num(m, 'power')) ? '–' : mt('spreadShort', { v: this.sp(m, key) })}</span>` : cell(key, '')}</div>`)}
      </div>
      <div class="whole">${(['frequency', 'energy_import', 'energy_export'] as const).map((key) => html`<div><small>${vname(key)}</small><b>${val(read(m, key), key, true)}</b></div>`)}</div></section>`;
  }
  private sp(m: ControlMeter, key: 'voltage' | 'current'): string {
    const v = spread(m, key);
    return v === null ? '–' : `${fixed(v, key === 'voltage' ? 1 : 0)}%`;
  }

  // ---- the balance
  private balance(m: ControlMeter): TemplateResult {
    const amps = PHASES.map((s) => num(m, 'current', s));
    const max = Math.max(...amps.map((a) => a ?? 0), 0.001);
    const known = amps.every((a) => a !== null);
    const mean = known ? (amps as number[]).reduce((a, b) => a + b, 0) / 3 : 0;
    const volts = PHASES.map((s) => num(m, 'voltage', s));
    // the rail shows the allowed range with a margin of a fifth of it on each side
    const pad = (VOLT_HIGH - VOLT_LOW) / 5;
    const X = (v: number) => Math.min(99, Math.max(1, ((v - (VOLT_LOW - pad)) / (VOLT_HIGH - VOLT_LOW + 2 * pad)) * 100));
    const gap = gapOf(m, this.meters);
    return html`<section><h3>${mt('balance')}</h3>
      <div class="line">${mt('curByPhase')}<span class="push"></span><b class="num">${known && mean ? this.sp(m, 'current') : '–'}</b>${calc()}</div>
      <div class="bal">${PHASES.map((s, i) => html`<span class="phase"><i class="key t${s}"></i>L${s}</span><span class="bar t${s}"><i style="inline-size:${((amps[i] ?? 0) / max) * 100}%"></i>${mean ? html`<u style="inset-inline-start:${(mean / max) * 100}%"></u>` : nothing}</span>${val(read(m, 'current', s), 'current', true)}`)}</div>
      <div class="line">${mt('voltRange')}<span class="push"></span><span class="num mut">${VOLT_LOW.toFixed(0)}–${VOLT_HIGH.toFixed(0)} V</span></div>
      <div class="rail" role="img" aria-label=${PHASES.map((s, i) => `L${s} ${volts[i] ?? '–'} V`).join(', ')}><span class="track"></span>
        ${PHASES.map((s, i) => (volts[i] === null ? nothing : html`<b class="t${s}" style="inset-inline-start:${X(volts[i] as number)}%"></b>`))}
        <small style="inset-inline-start:${X(VOLT_LOW)}%">${VOLT_LOW.toFixed(0)}</small><small style="inset-inline-start:50%">${LIMITS.nominal}</small><small style="inset-inline-start:${X(VOLT_HIGH)}%">${VOLT_HIGH.toFixed(0)}</small></div>
      ${gap ? html`<div class="line">${mt('gapUnder')}<span class="push"></span><b class="num">${showLoad(gap.gap)}<span class="u">kW</span></b>${calc()}</div>` : nothing}</section>`;
  }

  // ---- the history
  private lines(m: ControlMeter): ChartLine[] {
    if (this.metric === 'voltage' || this.metric === 'current') return PHASES.map((s) => ({ id: s, name: `L${s}`, tone: Number(s) as 1 | 2 | 3, points: historyOf(m, this.metric, s, this.range) }));
    return [{ id: 'p', name: vname(this.metric), tone: 1, points: historyOf(m, this.metric, '', this.range) }];
  }
  private history(m: ControlMeter): TemplateResult {
    const { metric, range } = this;
    const lines = this.lines(m);
    const span = spanOf(range);
    const unit = UNITS[metric];
    const digits = metric === 'power_factor' || (metric === 'power' && (num(m, 'power') ?? 0) < 10) ? 2 : 1;
    const F = (v: number) => fixed(v, digits);
    const st = lines.map((l) => ({ l, s: statsOf(l.points) }));
    const all = st.flatMap((x) => (x.s ? [x.s.min.v, x.s.max.v] : []));
    const refs = metric === 'voltage' ? [VOLT_LOW, VOLT_HIGH].filter((r) => all.some((v) => Math.abs(v - r) < 4 || (r === VOLT_LOW ? v < r : v > r))).map((r) => ({ v: r, label: mt('limit', { v: r.toFixed(0) }) }))
      : metric === 'power_factor' ? [{ v: LIMITS.pf, label: mt('limit', { v: String(LIMITS.pf) }) }] : [];
    const single = st.length === 1 ? st[0]?.s : null;
    return html`<section class="hist"><div class="bar1">
        <sw-segmented size="sm" label=${mt('metric')} .value=${metric} .options=${METRICS.map((k) => ({ value: k, label: mt(`m_${k}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { metric: e.detail.value })}></sw-segmented>
        <sw-segmented size="sm" label=${mt('range')} .value=${range} .options=${RANGES.map((r) => ({ value: r, label: mt(`r_${r}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { range: e.detail.value })}></sw-segmented></div>
      <div class="stats">${single ? html`<span>${mt('min')} <b class="num">${F(single.min.v)}</b></span><span>${mt('avg')} <b class="num">${F(single.avg)}</b></span><span>${mt('max')} <b class="num">${F(single.max.v)}</b></span><span class="mut">${unit}</span>`
        : st.map(({ l, s }) => html`<span class="phase"><i class="key t${l.tone}"></i>${l.name} <span class="num">${s ? `${F(s.min.v)}–${F(s.max.v)}` : '–'}</span></span>`)}${st.length > 1 ? html`<span class="mut">${unit}, ${mt('minToMax')}</span>` : nothing}</div>
      <mc-chart ?band=${span.band && lines.length === 1} ?marks=${lines.length === 1} ?zero=${metric === 'power' || metric === 'current'} label=${`${vname(metric)}, ${mt(`r_${range}` as MeterControlKey)}`} .unit=${unit} .digits=${digits} .from=${span.from} .to=${span.to} .lines=${lines} .refs=${refs}></mc-chart></section>`;
  }

  // ---- the use by day
  private use(m: ControlMeter): TemplateResult {
    const days = daysOf(m, this.layout === 'phone' ? 14 : 14);
    const T = (v: number | null) => (v === null ? '–' : showLoad(v));
    return html`<section><h3>${mt('useByDay')}${calc()}</h3>
      <div class="uses">${([['today', m.today], ['yesterday', m.yesterday], ['month', m.month]] as const).map(([k, v]) => html`<div><small>${mt(k)}</small><b class="num ${v === 0 ? 'zero' : ''}">${T(v)}${v === null ? nothing : html`<span class="u">kWh</span>`}</b></div>`)}</div>
      <mc-bars label=${mt('useByDay')} .bars=${days.map((d) => ({ t: d.t, v: d.kwh, partial: d.partial }))}></mc-bars></section>`;
  }

  // ---- whom it belongs to, how it is read
  private about(m: ControlMeter): TemplateResult {
    const board = this.meters.find((x) => x.id === m.parent);
    const row = (k: string, v: TemplateResult | string) => html`<dt>${k}</dt><dd title=${typeof v === 'string' ? v : ''}>${v}</dd>`;
    return html`<section><h3>${mt('belongs')}</h3><div class="facts"><dl>
      ${row(mt('unitType'), typeName(m.type))}
      ${row(mt('place'), `${floorName(m.floor)}, ${areaName(m.area)}`)}
      ${row(mt('customer'), m.customer ?? '–')}
      ${row(mt('feeds'), board ? html`<a class="linkbtn" href=${meterHref(board.id)}>${board.name}</a>` : '–')}
    </dl><dl>
      ${row(mt('link'), read(m, 'power').state === 'ok' ? mt('linkOk') : html`<span style="color:var(--sw-danger-text)">${mt('st_silent')}</span>`)}
      ${row(mt('readPower'), ago(m.powerReadAt))}
      ${row(mt('readAll'), ago(m.detailReadAt))}
      ${row(mt('model'), html`<span class="num">${m.model}</span>`)}
      ${row(mt('address'), mt('addressIs', { g: m.gateway, a: m.address }))}
    </dl></div></section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-meter-page': McMeterPage;
  }
}
