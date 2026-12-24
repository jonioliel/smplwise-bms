import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-icon';
import type { SegmentedChange } from '../components/sw-segmented';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import './chart';
import type { ChartLine, Tone } from './chart';
import type { Control } from './data';
import { HistoryController } from './history';
import { RANGES, UNITS, fixed, isLive, num, read, show, showLoad, type ControlMeter, type Pt, type Range, type Stats } from './model';
import { calc, go, meterHref, noHistory, val, vname, whyNot } from './parts';
import { cardLook, mcCss, seriesCss } from './styles';
import { TabRows } from './tabs';
import { isVirtual } from '../api/electricity-virtual';
import { vt } from '../i18n/virtual-meters';
import { countedMark, virtualMark } from '../virtual-meters/marks';
import { asMeter, isPart } from '../virtual-meters/model';
import { VirtualData, virtualStore } from '../virtual-meters/store';
import { countedShort, lackSpans, placeText } from '../virtual-meters/words';

export const COMPARE_MAX = 4;
type Metric = 'power' | 'power_factor';

/** A line as percent of its own highest point (a meter without load stays at 0). */
function ofPeak(pts: readonly Pt[]): Pt[] {
  const top = Math.max(0, ...pts.map((p) => Math.abs(p.v ?? 0)));
  return pts.map((p) => ({ t: p.t, v: p.v === null || !top ? p.v : (p.v / top) * 100 }));
}

/**
 * METER-CONTROL-2780: up to four meters in one chart. A colour belongs to its meter's place in the choice and stays with it when
 * another is taken out. "Percent of the peak" puts a shop and a flat on one scale - to see when each is busy, not how much it takes.
 */
@customElement('mc-compare')
export class McCompare extends LitElement {
  private readonly rows = new TabRows(this);
  private readonly history = new HistoryController(this);
  @property({ attribute: false }) data: Control | null = null;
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
      /* the word "virtual" stands inside: the name keeps its own room */
      .one.v {
        max-inline-size: 17rem;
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
        ${cardLook}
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
      :host([layout='mid']) .sum {
        grid-template-columns: minmax(0, 1.1fr) repeat(calc(var(--n) - 1), minmax(0, 1fr)) minmax(0, 1.5fr);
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
      /* "maximum" and "today, kWh" side by side */
      :host([layout='phone']) .sum span[role='columnheader'] {
        gap: 0.2rem;
        font-size: var(--sw-fs-xs);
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

  /** VIRTUAL-METER-UI-2810: a virtual meter is compared like a meter: its load, today and the month. */
  protected readonly virtualData = new VirtualData(this);
  private meters: readonly ControlMeter[] = [];
  willUpdate() {
    const several = (this.data?.buildings?.buildings.length ?? 0) > 1;
    this.meters = [...virtualStore.of(this.data?.building ?? '').map((v) => asMeter(v, placeText(v.place, several))), ...(this.data?.meters ?? [])];
  }
  /** The chosen meters by slot; an empty slot keeps the colours of the others. Until something is chosen: the busiest units, so the first look is a
   * comparison and not an empty page. */
  private get slots(): string[] {
    const asked = this.params.get('ids');
    const busiest = () => this.meters.filter((m) => m.role === 'unit' && num(m, 'power')).sort((a, b) => (num(b, 'power') ?? 0) - (num(a, 'power') ?? 0)).slice(0, 2).map((m) => m.id);
    const ids = (asked === null ? busiest() : asked.split(',')).slice(0, COMPARE_MAX);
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
    const h = this.history.for({ meter_ids: chosen.map(({ m }) => m.id), key: metric, slots: [], range });
    const rows = chosen.map(({ m, tone }) => {
      const got = h.series.find((x) => x.meterId === m.id);
      return { m, tone, pts: got?.points ?? [], s: got?.stats ?? null, lacks: lackSpans(got?.lacks ?? []) };
    });
    const lines: ChartLine[] = rows.map(({ m, tone, pts, lacks }) => ({ id: m.id, name: m.name, tone, points: pct ? ofPeak(pts) : pts, lacks }));
    const phone = this.layout === 'phone';
    // a meter with a counter alone has no line to compare
    const free = this.meters.filter((m) => isLive(m) && !this.slots.includes(m.id));
    const real = free.filter((m) => !isVirtual(m.id));
    const items = [...free.filter((m) => isVirtual(m.id)).map((m) => ({ id: m.id, label: m.name, group: vt('group') })), ...[...new Set(real.map((m) => m.floor))].flatMap((f) => real.filter((m) => m.floor === f).map((m) => ({ id: m.id, label: m.name, group: m.floorName })))];
    // a sum of meters has no power factor: said where its line would be
    const mute = metric === 'power_factor' && chosen.some(({ m }) => isVirtual(m.id));
    return html`<div class="pick">
        ${chosen.map(({ m, tone }) => html`<span class="one ${isVirtual(m.id) ? 'v' : ''}"><i class="key t${tone}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${meterHref(m.id)} title=${m.name}>${m.name}</a>${isVirtual(m.id) && !phone ? virtualMark() : nothing}
          <button type="button" aria-label=${mt('takeOut', { name: m.name })} title=${mt('takeOut', { name: m.name })} @click=${() => this.set(this.slots.map((id) => (id === m.id ? '' : id)))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${chosen.length < COMPARE_MAX ? this.rows.menu({ icon: 'plus', add: true, label: mt('addMeter'), value: '', items, pick: (id) => this.add(id) }) : nothing}
        <span class="push"></span>
        <sw-segmented size="sm" label=${mt('metric')} .value=${pct ? 'pct' : metric} .options=${[{ value: 'power', label: mt('m_power') }, { value: 'pct', label: mt('pctPeak') }, { value: 'power_factor', label: mt('m_power_factor') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => go(this, e.detail.value === 'pct' ? { metric: null, scale: 'pct' } : { metric: e.detail.value === 'power' ? null : e.detail.value, scale: null })}></sw-segmented>
        <sw-segmented size="sm" label=${mt('range')} .value=${range} .options=${RANGES.map((r) => ({ value: r, label: mt(`r_${r}` as MeterControlKey) }))} @change=${(e: CustomEvent<SegmentedChange>) => go(this, { range: e.detail.value })}></sw-segmented></div>
      ${chosen.length ? html`<div class="box chart"><div class="head">${pct ? mt('pctPeak') : vname(metric)}<span class="u">${pct ? '%' : UNITS[metric]}</span>${pct ? calc() : nothing}${mute ? html`<span class="mut" style="font-weight:400" data-mc-no-factor>${vt('noFactor')}</span>` : nothing}</div>
          ${h.phase === 'ok' ? html`<mc-chart ?zero=${metric === 'power'} label=${mt('compareSay')} .unit=${pct ? '%' : UNITS[metric]} .digits=${pct ? 0 : metric === 'power' ? 1 : 2} .from=${h.from} .to=${h.to} .lines=${lines}></mc-chart>` : noHistory(h)}</div>
        <div class="box">${this.table(rows, metric, phone)}</div>`
        : html`<sw-state-panel state="empty" icon="activity" heading=${mt('pickMeters')} hint=${mt('pickHint', { n: COMPARE_MAX })}></sw-state-panel>`}`;
  }

  /** A virtual meter says so in the row of its numbers, and how many of its meters are in them; under the name where there is no room beside it. */
  private nameOf(m: ControlMeter): TemplateResult {
    const v = virtualStore.get(m.id);
    const name = html`<span class="cut" title=${m.name}>${m.name}</span>`;
    if (!v) return name;
    if (this.layout === 'wide') return html`${name}${countedMark(v.now)}`;
    return html`<span style="display:grid;min-inline-size:0;padding-block:0.25rem;line-height:1.35">${name}<span class="cut" data-virtual-say style="font-weight:400;font-size:var(--sw-fs-xs);color:${isPart(v.now) ? 'var(--sw-warning-text)' : 'var(--sw-text-3)'}">${`${vt('virtual')}, ${countedShort(v.now)}`}</span></span>`;
  }

  private table(rows: readonly { m: ControlMeter; tone: Tone; s: Stats | null }[], metric: Metric, phone: boolean): TemplateResult {
    const F = (v: number | undefined) => (v === undefined ? '–' : metric === 'power' ? showLoad(v) : fixed(v, 2));
    const E = (m: ControlMeter, v: number | null) => (v === null ? html`<span class="num mut" title=${whyNot(read(m, 'energy_import'), 'energy_import')}>–</span>` : html`<span class="num ${v === 0 ? 'zero' : ''}">${showLoad(v)}</span>`);
    const cols = phone ? ['now', 'max', 'today'] : ['now', 'min', 'avg', 'max', 'today', 'month'];
    return html`<div class="sum" role="table" aria-label=${mt('compareSay')} style="--n:${cols.length}">
      <div role="row"><span role="columnheader">${mt('meter')}</span>${cols.map((c) => html`<span role="columnheader">${mt(c as MeterControlKey)}${c === 'today' || c === 'month' ? html`<span class="u">${mt('kwh')}</span>` : UNITS[metric] && !phone ? html`<span class="u">${UNITS[metric]}</span>` : nothing}</span>`)}</div>
      ${rows.map(({ m, tone, s }) => html`<div role="row"><span role="rowheader"><i class="key t${tone}"></i>${this.nameOf(m)}${this.layout === 'wide' ? html`<span class="cut mut" style="font-weight:400">${m.customer ?? ''}</span>` : nothing}</span>
        ${cols.map((c) => html`<span role="cell">${c === 'now' ? (metric === 'power' ? (num(m, 'power') === null ? val(read(m, 'power'), 'power') : html`<b class="num">${showLoad(num(m, 'power'))}</b>`) : num(m, 'power_factor') !== null && num(m, 'apparent_power') !== 0 ? html`<b class="num">${show('power_factor', num(m, 'power_factor'))}</b>` : html`<span class="mut">–</span>`)
          : c === 'today' ? E(m, m.today) : c === 'month' ? E(m, m.month) : html`<span class="num">${F(c === 'min' ? s?.min.v : c === 'max' ? s?.max.v : s?.avg)}</span>`}</span>`)}</div>`)}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-compare': McCompare;
  }
}
