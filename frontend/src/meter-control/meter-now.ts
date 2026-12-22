import { LitElement, html, css, nothing, svg, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import { STATUS_LABEL } from '../electricity/meter-card';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import { INFRA_METER_PARTS } from '../shell/nav';
import './chart';
import { clock, type ChartLine } from './chart';
import { RANGES, historyOf, spanOf, type Range } from './fixtures';
import {
  LIMITS, PHASES, PHASE_KEYS, UNITS, VOLT_HIGH, VOLT_LOW, fixed, gapOf, num, read, show, showLoad, shown, spread, statsOf,
  type ControlMeter, type ValueKey,
} from './model';
import { ago, calc, go, sinceText, unitOf, val, vname, whyNot } from './parts';
import { cardLook, mcCss, seriesCss } from './styles';

const METRICS = ['power', 'voltage', 'current', 'power_factor'] as const;
type Metric = (typeof METRICS)[number];

/**
 * METER-CONTROL-2780 (MOCKUP): what a meter measures now and over the last hours - its load, the 25 values with the three phases side by side, the
 * balance, and the history of the power, the voltage, the current and the power factor. Two parts of the meter's page (meter-page.ts), which puts
 * the consumption chart of the meter card beside the history (slot `use`).
 */
@customElement('mc-meter-now')
export class McMeterNow extends LitElement {
  @property({ attribute: false }) meter: ControlMeter | null = null;
  @property({ attribute: false }) meters: readonly ControlMeter[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @property() layout: 'wide' | 'mid' | 'phone' = 'wide';
  /** The parts on this screen: now, charts, use (the consumption, in the slot). */
  @property({ attribute: false }) parts: readonly string[] = ['now', 'charts', 'use'];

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
      .grid {
        flex: 1.25 1 0;
        min-block-size: 0;
        display: grid;
        grid-template-columns: 17rem minmax(0, 1fr) 18rem;
        grid-template-rows: minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      .lower {
        flex: 1 1 0;
        min-block-size: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        ${cardLook}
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
      mc-chart {
        flex: 1 1 0;
        min-block-size: 5rem;
      }
      .read {
        margin-inline-start: auto;
      }
      /* ---- tablet, phone */
      :host([layout='mid']) .grid {
        grid-template-columns: 17rem minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
      }
      :host([layout='mid']) .mxs {
        grid-row: 1 / 3;
        grid-column: 2;
      }
      :host([layout='mid']) .lower {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1.2fr) minmax(0, 1fr);
      }
      :host([layout='phone']) .lower {
        grid-template-columns: minmax(0, 1fr);
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .grid {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) section {
        padding: var(--sw-s-3);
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
    `,
  ];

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
    const live = Object.keys(m.values).length > 0;
    const [now, charts, use] = ['now', 'charts', 'use'].map((p) => this.parts.includes(p));
    return html`${!now ? nothing : live ? html`<div class="grid">${this.power(m)}${this.matrix(m)}${this.layout === 'phone' ? nothing : this.balance(m)}</div>` : this.none(m)}
      ${charts || use ? html`<div class="lower">${!charts ? nothing : live ? this.history(m) : now ? nothing : this.none(m)}${use ? html`<slot name="use"></slot>` : nothing}</div>` : nothing}`;
  }

  /** A paused meter, or one connected without its live values: said, not drawn as zeros. */
  private none(m: ControlMeter): TemplateResult {
    return html`<section class="empty">${m.status === 'paused' ? html`<sw-state-panel compact state="empty" icon="pause" heading=${STATUS_LABEL.paused}></sw-state-panel>` : html`<sw-state-panel compact state="empty" icon="activity" heading=${mt('noLive')} hint=${mt('noLiveHint')}></sw-state-panel>`}</section>`;
  }

  // ---- the load, and the triangle of the three powers
  private power(m: ControlMeter): TemplateResult {
    const p = read(m, 'power');
    const v = shown(m, 'power');
    const pf = shown(m, 'power_factor');
    const s = shown(m, 'apparent_power');
    const phone = this.layout === 'phone';
    const day = statsOf(historyOf(m, 'power', '', 'day'));
    return html`<section class="powerline"><h3>${mt('loadNow')}</h3>
      <span class="num hero ${v === null || p.state === 'old' ? 'none' : ''}">${v === null ? '–' : html`${show('power', v)}<span class="u">kW</span>`}</span>
      ${p.value === null ? html`<span class="last">${v === null ? whyNot(p, 'power') : mt(p.state === 'late' ? 'whyLate' : 'whyOld', { time: p.readAt ? sinceText(p.readAt) : '' })}</span>${phone ? nothing : this.layout === 'wide' && s ? this.triangle(m) : nothing}` : html`${day && day.max.v > 0 ? html`<span class="last">${mt('peakAt', { v: showLoad(day.max.v), time: clock(day.max.t) })}</span>` : nothing}${phone ? nothing : s ? (this.layout === 'wide' ? this.triangle(m) : nothing) : html`<span class="last">${mt('noLoad')}</span>`}`}
      <span class="pfl">${mt('v_power_factor')} ${pf === null || !s ? html`<span class="mut">–</span>` : html`<b class="num">${show('power_factor', pf)}</b><span class="mut">${mt(pf < 0 ? 'capacitive' : 'inductive')}</span>`}${phone && p.value !== null ? html`<span class="mut read">${mt('readAgo', { t: ago(m.powerReadAt) })}</span>` : nothing}</span></section>`;
  }
  private triangle(m: ControlMeter): TemplateResult {
    const p = shown(m, 'power') ?? 0;
    const q = shown(m, 'reactive_power') ?? 0;
    const s = shown(m, 'apparent_power') ?? 1;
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
      const noLoad = key === 'power_factor' && shown(m, key, slot) !== null && !shown(m, 'apparent_power', slot);
      return html`<span role="cell" class="${slot ? '' : 'sum'} ${key === 'voltage' && outV(shown(m, key, slot)) ? 'warn' : ''}">${noLoad ? html`<span class="mut" title=${mt('pfNoLoad')}>–</span>` : val(r, key)}</span>`;
    };
    return html`<section class="mxs"><h3>${mt('byPhase')}</h3>
      <div class="mx" role="table" aria-label=${mt('byPhase')} data-mc-matrix>
        <div role="row"><span role="columnheader"></span>${PHASES.map((s) => html`<span role="columnheader"><i class="key t${s}"></i>L${s}</span>`)}<span role="columnheader" class="sum">${mt('whole')}</span></div>
        ${PHASE_KEYS.map((key) => html`<div role="row"><span role="rowheader">${this.layout === 'phone' ? mt(`s_${key}` as MeterControlKey) : vname(key)}${UNITS[key] ? html`<span class="u">${unitOf(key)}</span>` : nothing}</span>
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
    const amps = PHASES.map((s) => shown(m, 'current', s));
    const max = Math.max(...amps.map((a) => a ?? 0), 0.001);
    const known = amps.every((a) => a !== null);
    const mean = known ? (amps as number[]).reduce((a, b) => a + b, 0) / 3 : 0;
    const volts = PHASES.map((s) => shown(m, 'voltage', s));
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
      ${gap ? html`<div class="line">${mt('gapUnder')}</div><div class="line"><small class="mut" title=${mt('treeFrom')}>${mt('treeBy')}</small><span class="push"></span><b class="num">${showLoad(gap.gap)}<span class="u">kW</span></b>${calc()}</div>` : nothing}</section>`;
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
    return html`<section class="hist"><div class="bar1"><h3>${INFRA_METER_PARTS.find((p) => p.id === 'charts')?.label}</h3><span class="push"></span>
        <sw-segmented size="sm" label=${mt('metric')} .value=${metric} .options=${METRICS.map((k) => ({ value: k, label: mt(`m_${k}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { metric: e.detail.value })}></sw-segmented>
        <sw-segmented size="sm" label=${mt('range')} .value=${range} .options=${RANGES.map((r) => ({ value: r, label: mt(`r_${r}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { range: e.detail.value })}></sw-segmented></div>
      <div class="stats">${single ? html`<span>${mt('min')} <b class="num">${F(single.min.v)}</b></span><span>${mt('avg')} <b class="num">${F(single.avg)}</b></span><span>${mt('max')} <b class="num">${F(single.max.v)}</b></span><span class="mut">${unit}</span>`
        : st.map(({ l, s }) => html`<span class="phase"><i class="key t${l.tone}"></i>${l.name} <span class="num">${s ? `${F(s.min.v)}–${F(s.max.v)}` : '–'}</span></span>`)}${st.length > 1 ? html`<span class="mut">${unit}, ${mt('minToMax')}</span>` : nothing}</div>
      <mc-chart ?band=${span.band && lines.length === 1} ?marks=${lines.length === 1} ?zero=${metric === 'power' || metric === 'current'} label=${`${vname(metric)}, ${mt(`r_${range}` as MeterControlKey)}`} .unit=${unit} .digits=${digits} .from=${span.from} .to=${span.to} .lines=${lines} .refs=${refs}></mc-chart></section>`;
  }

}

declare global {
  interface HTMLElementTagNameMap {
    'mc-meter-now': McMeterNow;
  }
}
