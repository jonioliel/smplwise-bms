import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dropdown';
import '../components/sw-segmented';
import '../components/sw-icon';
import { meterSeries } from '../api/electricity-meters';
import { water } from '../api/water';
import { elecCss } from '../electricity/styles';
import type { MeterRange } from '../electricity/meter-card-base';
import { TabsModeController } from '../shell/tabs-mode';
import { waterZone } from '../water/access';
import { waterBarChart, type Bar } from '../water/ui';
import { zonedParts } from '../water/zone-time';
import { tr } from '../i18n/msg/customer-card';
import type { MeterLink } from './model';
import { meterUseHref } from './routes';
import { whole } from './words';

const RANGES: readonly { value: MeterRange; label: string; step: '1h' | '1d'; days: number }[] = [
  { value: 'hours', label: tr('24 שעות'), step: '1h', days: 1 },
  { value: 'days', label: tr('30 ימים'), step: '1d', days: 30 },
  { value: 'months', label: tr('12 חודשים'), step: '1d', days: 365 },
];

/** The points of a meter (kWh or cubic metres) as the chart's bars: an hour, a day, or the sum of a month, by the installation's clock. */
export function barsOf(range: MeterRange, points: readonly { t: string; v: number }[], zone: string): Bar[] {
  const by = new Map<string, number>();
  for (const p of points) {
    const d = zonedParts(new Date(p.t), zone);
    const label = range === 'hours' ? String(d.h).padStart(2, '0') : range === 'days' ? `${d.d}/${d.mo}` : `${d.mo}/${String(d.y).slice(2)}`;
    by.set(label, (by.get(label) ?? 0) + p.v);
  }
  return [...by].map(([label, value]) => ({ label, value }));
}

/**
 * CUSTOMER-CARD-2780 `<customer-meter-use>`: the consumption of one of the customer's meters on the bar chart the meter cards already have,
 * with their three ranges and from their own series. It keeps no figure of its own; the meter's name leads to its page.
 */
@customElement('customer-meter-use')
export class CustomerMeterUse extends LitElement {
  @property({ attribute: false }) meters: readonly MeterLink[] = [];
  @property({ type: Boolean }) tall = false;
  @state() private picked = '';
  @state() private range: MeterRange = 'months';
  @state() private bars: Bar[] | null = null;
  @state() private failed = false;
  @state() private wide = 640;
  private seq = 0;
  private asked = '';
  private ro?: ResizeObserver;
  private readonly tabsMode = new TabsModeController(this, 'area');

  static styles = [elecCss, css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-2); min-block-size: 0; min-inline-size: 0; }
    .top { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sw-s-1h) var(--sw-s-3); flex: none; min-inline-size: 0; }
    .top sw-dropdown { min-inline-size: 0; max-inline-size: 100%; }
    .nm { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-sm); }
    .to { display: inline-flex; align-items: center; gap: var(--sw-s-1h); min-inline-size: 0; color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); text-decoration: none; }
    .to span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .to sw-icon { flex: none; }
    .sp { flex: 1; }
    .plot { flex: 1 1 0; min-block-size: 0; display: grid; align-items: center; overflow: hidden; }
    .plot svg { inline-size: 100%; block-size: 100%; max-block-size: calc(var(--sw-s-10) * 6); }
    .none { margin: 0; text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    :host([tall]) .to { min-block-size: var(--sw-touch-desktop); }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => (this.wide = Math.round(e?.contentRect.width || 640)));
    this.ro.observe(this);
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private get meter(): MeterLink | undefined {
    return this.meters.find((m) => m.id === this.picked) ?? this.meters[0];
  }

  protected willUpdate() {
    const key = `${this.meter?.id ?? ''}/${this.range}`;
    if (key !== this.asked) void this.load(key);
  }

  private async load(key = this.asked) {
    const mine = ++this.seq;
    const m = this.meter;
    const range = RANGES.find((r) => r.value === this.range);
    this.asked = key;
    this.bars = null;
    this.failed = false;
    if (!m || !range) return;
    const to = new Date();
    const from = new Date(to.getTime() - range.days * 86_400_000);
    try {
      const points = m.utility === 'water'
        ? (await water.series(m.id, range.step, from.toISOString(), to.toISOString())).map((i) => ({ t: i.start, v: (i.litres ?? 0) / 1000 }))
        : (await meterSeries(m.id, range.step, from.toISOString(), to.toISOString())).map((p) => ({ t: p.t, v: p.kwh }));
      if (mine === this.seq) this.bars = barsOf(range.value, points, waterZone());
    } catch {
      if (mine === this.seq) this.failed = true;
    }
  }

  private plot(m: MeterLink): TemplateResult {
    if (this.failed) return html`<p class="none" role="status">${tr('הצריכה לא נטענה.')} <button type="button" class="btn sm" @click=${() => void this.load()}>${tr('לנסות שוב')}</button></p>`;
    if (!this.bars) return html`<p class="none" aria-busy="true">${tr('טוען את הצריכה')}</p>`;
    if (!this.bars.length) return html`<p class="none">${tr('אין קריאות בתקופה הזו.')}</p>`;
    const unit = m.utility === 'water' ? tr('מ״ק') : tr('קוט״ש');
    const said = (v: number) => (v < 10 ? String(Math.round(v * 10) / 10) : whole(v));
    return waterBarChart(this.bars.map((b) => ({ ...b, title: `${b.label}: ${said(b.value)} ${unit}` })), tr('צריכת "{meter}", {range}', { meter: m.name, range: RANGES.find((r) => r.value === this.range)?.label ?? '' }), said, this.wide);
  }

  render() {
    const m = this.meter;
    if (!m) return nothing;
    const link = html`${this.meters.length > 1 ? nothing : html`<b class="nm" title=${m.name}>${m.name}</b>`}<a class="to" data-meter href=${meterUseHref(m)} title=${tr('הצריכה של המונה "{meter}"', { meter: m.name })}><sw-icon name=${m.utility === 'water' ? 'drop' : 'bolt'} size="15"></sw-icon><span>${tr('לצריכה המלאה')}</span></a>`;
    return html`<div class="top">
        ${this.meters.length > 1 ? html`<sw-dropdown ?tall=${this.tall} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${tr('מונה')} .value=${m.id}
          .items=${this.meters.map((x) => ({ id: x.id, label: x.name }))} @change=${(e: CustomEvent<{ id: string }>) => (this.picked = e.detail.id)}></sw-dropdown>` : nothing}${link}<span class="sp"></span>
        <sw-segmented size="sm" label=${tr('תקופה')} .options=${RANGES.map((r) => ({ value: r.value, label: r.label, attrs: { 'data-range': r.value } }))} .value=${this.range} @change=${(e: CustomEvent<{ value: string }>) => (this.range = e.detail.value as MeterRange)}></sw-segmented>
      </div><div class="plot">${this.plot(m)}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-meter-use': CustomerMeterUse;
  }
}
