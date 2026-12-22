import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-segmented';
import '../components/sw-dropdown';
import '../components/sw-state-panel';
import '../components/sw-icon';
import type { SegmentedChange } from '../components/sw-segmented';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import './chart';
import type { ChartLine, Tone } from './chart';
import { FLOORS, RANGES, floorName, historyOf, spanOf, type Range } from './fixtures';
import { UNITS, fixed, num, read, show, showLoad, statsOf, type ControlMeter, type Pt } from './model';
import { calc, go, meterHref, val, vname, whyNot } from './parts';
import { mcCss, seriesCss } from './styles';

export const COMPARE_MAX = 4;
type Metric = 'power' | 'power_factor';

/** A line as percent of its own highest point (a meter without load stays at 0). */
function ofPeak(pts: readonly Pt[]): Pt[] {
  const top = Math.max(0, ...pts.map((p) => p.v ?? 0));
  return pts.map((p) => ({ t: p.t, v: p.v === null || !top ? p.v : (p.v / top) * 100 }));
}

/**
 * METER-CONTROL-2780 (MOCKUP): up to four meters in one chart. A colour belongs to its meter's place in the choice and stays with it when
 * another is taken out. "Percent of the peak" puts a shop and a flat on one scale - to see when each is busy, not how much it takes.
 */
@customElement('mc-compare')
export class McCompare extends LitElement {
  @property({ attribute: false }) meters: readonly ControlMeter[] = [];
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
      .pick {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .one {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        max-inline-size: 12rem;
        padding-inline-start: var(--sw-s-3);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-medium);
      }
      .one button {
        display: grid;
        place-items: center;
        inline-size: 2.25rem;
        block-size: 2.25rem;
        border: 0;
        border-radius: 50%;
        background: none;
        color: var(--sw-text-3);
        cursor: pointer;
      }
      .one button:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      @media (hover: hover) and (pointer: fine) {
        .one button:hover {
          color: var(--sw-text);
          background: var(--sw-hover-wash);
        }
      }
      .push {
        margin-inline-start: auto;
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-block-size: 0;
        min-inline-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        background: var(--sw-surface);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-md);
      }
      .chart {
        flex: 1 1 0;
      }
      .chart mc-chart {
        flex: 1 1 0;
      }
      .head {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .sum {
        flex: none;
        display: grid;
        grid-template-columns: minmax(0, 1.6fr) repeat(var(--n), minmax(0, 1fr));
        padding-block: var(--sw-s-1);
      }
      .sum > div {
        display: contents;
      }
      .sum span[role] {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 2.4rem;
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-md);
      }
      .sum span[role='rowheader'] {
        justify-content: flex-start;
        font-weight: var(--sw-fw-semibold);
      }
      .sum span[role='columnheader'] {
        min-block-size: 1.8rem;
        border: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .sum span[role='columnheader']:first-child {
        justify-content: flex-start;
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .box {
        padding: var(--sw-s-2) var(--sw-s-3);
      }
      :host([layout='phone']) .one {
        max-inline-size: 11rem;
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .one button {
        inline-size: 2.75rem;
        block-size: 2.75rem;
      }
    `,
  ];

  /** The chosen meters by slot; an empty slot keeps the colours of the others. */
  private get slots(): string[] {
    const ids = (this.params.get('ids') ?? 'sh1,sh4,of101,ap12').split(',').slice(0, COMPARE_MAX);
    return ids.map((id) => (this.meters.some((m) => m.id === id) ? id : ''));
  }

  private set(ids: string[]): void {
    go(this, { ids: ids.length ? ids.join(',') : ',' });
  }
  /** Into the first free place: the others keep their colours. */
  private add(id: string): void {
    const ids = this.slots;
    const free = ids.indexOf('');
    if (free >= 0) ids[free] = id;
    else if (ids.length < COMPARE_MAX) ids.push(id);
    this.set(ids);
  }

  render() {
    const range = (RANGES.includes(this.params.get('range') as Range) ? this.params.get('range') : 'day') as Range;
    const metric: Metric = this.params.get('metric') === 'power_factor' ? 'power_factor' : 'power';
    const pct = metric === 'power' && this.params.get('scale') === 'pct';
    const chosen = this.slots.map((id, i) => ({ m: this.meters.find((x) => x.id === id), tone: (i + 1) as Tone })).filter((x): x is { m: ControlMeter; tone: Tone } => !!x.m);
    const span = spanOf(range);
    const rows = chosen.map(({ m, tone }) => {
      const pts = historyOf(m, metric, '', range);
      return { m, tone, pts, s: statsOf(pts) };
    });
    const lines: ChartLine[] = rows.map(({ m, tone, pts }) => ({ id: m.id, name: m.name, tone, points: pct ? ofPeak(pts) : pts }));
    const phone = this.layout === 'phone';
    const items = [...FLOORS].reverse().flatMap((f) => this.meters.filter((m) => m.floor === f && !this.slots.includes(m.id)).map((m) => ({ id: m.id, label: m.name, group: floorName(f) })));
    return html`<div class="pick">
        ${chosen.map(({ m, tone }) => html`<span class="one"><i class="key t${tone}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${meterHref(m.id)} title=${m.name}>${m.name}</a>
          <button type="button" aria-label=${mt('takeOut', { name: m.name })} title=${mt('takeOut', { name: m.name })} @click=${() => this.set(this.slots.map((id) => (id === m.id ? '' : id)))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${chosen.length < COMPARE_MAX ? html`<sw-dropdown dd-size="sm" label=${mt('addMeter')} placeholder=${mt('addMeter')} icon="plus" .value=${''} .items=${items} @change=${(e: CustomEvent<{ id: string }>) => this.add(e.detail.id)}></sw-dropdown>` : nothing}
        <span class="push"></span>
        <sw-segmented size="sm" label=${mt('metric')} .value=${pct ? 'pct' : metric} .options=${[{ value: 'power', label: mt('m_power') }, { value: 'pct', label: mt('pctPeak') }, { value: 'power_factor', label: mt('m_power_factor') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => go(this, e.detail.value === 'pct' ? { metric: null, scale: 'pct' } : { metric: e.detail.value === 'power' ? null : e.detail.value, scale: null })}></sw-segmented>
        <sw-segmented size="sm" label=${mt('range')} .value=${range} .options=${RANGES.map((r) => ({ value: r, label: mt(`r_${r}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { range: e.detail.value })}></sw-segmented></div>
      ${chosen.length ? html`<div class="box chart"><div class="head">${pct ? mt('pctPeak') : vname(metric)}<span class="u">${pct ? '%' : UNITS[metric]}</span>${pct ? calc() : nothing}</div>
          <mc-chart ?zero=${metric === 'power'} label=${mt('compareSay')} .unit=${pct ? '%' : UNITS[metric]} .digits=${pct ? 0 : metric === 'power' ? 1 : 2} .from=${span.from} .to=${span.to} .lines=${lines}></mc-chart></div>
        <div class="box">${this.table(rows, metric, phone)}</div>`
        : html`<sw-state-panel state="empty" icon="activity" heading=${mt('pickMeters')} hint=${mt('pickHint', { n: COMPARE_MAX })}></sw-state-panel>`}`;
  }

  private table(rows: readonly { m: ControlMeter; tone: Tone; s: ReturnType<typeof statsOf> }[], metric: Metric, phone: boolean): TemplateResult {
    const F = (v: number | undefined) => (v === undefined ? '–' : metric === 'power' ? showLoad(v) : fixed(v, 2));
    const E = (m: ControlMeter, v: number | null) => (v === null ? html`<span class="num mut" title=${whyNot(read(m, 'energy_import'), 'energy_import')}>–</span>` : html`<span class="num ${v === 0 ? 'zero' : ''}">${showLoad(v)}</span>`);
    const cols = phone ? ['now', 'max', 'today'] : ['now', 'min', 'avg', 'max', 'today', 'month'];
    return html`<div class="sum" role="table" aria-label=${mt('compareSay')} style="--n:${cols.length}">
      <div role="row"><span role="columnheader">${mt('meter')}</span>${cols.map((c) => html`<span role="columnheader">${mt(c as MeterControlKey)}${c === 'today' || c === 'month' ? html`<span class="u">kWh</span>` : UNITS[metric] && !phone ? html`<span class="u">${UNITS[metric]}</span>` : nothing}</span>`)}</div>
      ${rows.map(({ m, tone, s }) => html`<div role="row"><span role="rowheader"><i class="key t${tone}"></i><span class="cut" title=${m.name}>${m.name}</span>${phone ? nothing : html`<span class="cut mut" style="font-weight:400">${m.customer ?? ''}</span>`}</span>
        ${cols.map((c) => html`<span role="cell">${c === 'now' ? (metric === 'power' ? (num(m, 'power') === null ? val(read(m, 'power'), 'power') : html`<b class="num">${showLoad(num(m, 'power'))}</b>`) : num(m, 'apparent_power') ? html`<b class="num">${show('power_factor', num(m, 'power_factor'))}</b>` : html`<span class="mut">–</span>`)
          : c === 'today' ? E(m, m.today) : c === 'month' ? E(m, m.month) : html`<span class="num">${F(c === 'min' ? s?.min.v : c === 'max' ? s?.max.v : s?.avg)}</span>`}</span>`)}</div>`)}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-compare': McCompare;
  }
}
