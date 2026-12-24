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
import { zonedDayKey, zonedParts } from '../water/zone-time';
import { tr } from '../i18n/msg/customer-card';
import { askedOf, type MeterLink } from './model';
import { meterUseHref } from './routes';
import { day, whole } from './words';

const RANGES: readonly { value: MeterRange; label: string; step: '1h' | '1d'; days: number }[] = [
  { value: 'hours', label: tr('24 שעות'), step: '1h', days: 1 },
  { value: 'days', label: tr('30 ימים'), step: '1d', days: 30 },
  { value: 'months', label: tr('12 חודשים'), step: '1d', days: 365 },
];

/** The same meter may have counted for him in two periods, each with its own row. */
const keyOf = (m: MeterLink): string => `${m.id}/${m.from ?? ''}`;

/**
 * The points of a meter (kWh or cubic metres) as the chart's bars: an hour, a day, or the sum of a month, by the installation's clock. Each hour is a
 * bar of its own, as on the page of the meter: the first and the last of the 24 hours have the same name, and so have two hours when the clock goes back.
 */
function barsOf(range: MeterRange, points: readonly { t: string; v: number }[], zone: string): Bar[] {
  const by = new Map<string, Bar>();
  for (const p of points) {
    const d = zonedParts(new Date(p.t), zone);
    const label = range === 'hours' ? String(d.h).padStart(2, '0') : range === 'days' ? `${d.d}/${d.mo}` : `${d.mo}/${String(d.y).slice(2)}`;
    const key = range === 'hours' ? p.t : label;
    by.set(key, { label, value: (by.get(key)?.value ?? 0) + p.v });
  }
  return [...by.values()];
}

/**
 * CUSTOMER-CARD-2780 `<customer-meter-use>`: the consumption of one of the customer's meters on the bar chart the meter cards already have,
 * with their three ranges and from their own series, for the days on which the meter counted for him. It keeps no figure of its own; a meter
 * that still counts for him leads to its page, and one that ended says until when and leads nowhere: what it shows today is somebody else's.
 */
@customElement('customer-meter-use')
export class CustomerMeterUse extends LitElement {
  @property({ attribute: false }) meters: readonly MeterLink[] = [];
  @property({ type: Boolean }) tall = false;
  @state() private picked = '';
  @state() private range: MeterRange = 'months';
  @state() private bars: Bar[] | null = null;
  @state() private failed = false;
  @state() private room = { w: 640, h: 170 };
  private seq = 0;
  private asked = '';
  private ro?: ResizeObserver;
  private measured: Element | null = null;
  private readonly tabsMode = new TabsModeController(this, 'area');

  static styles = [elecCss, css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-2); min-block-size: 0; min-inline-size: 0; }
    .top { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sw-s-1h) var(--sw-s-3); flex: none; min-inline-size: 0; }
    .top sw-dropdown { min-inline-size: 0; max-inline-size: 100%; }
    /* a long name of a meter gives way to the keys beside it: a second line would take the room of the chart */
    :host(:not([tall])) .top > :is(sw-dropdown, .nm) { max-inline-size: max(12rem, 100% - 26rem); }
    .nm { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-sm); }
    .until { flex: none; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .to { display: inline-flex; align-items: center; gap: var(--sw-s-1h); min-inline-size: 0; color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); text-decoration: none; }
    .to span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .to sw-icon { flex: none; }
    .sp { flex: 1; }
    .plot { flex: 1 1 0; min-block-size: 0; display: grid; align-items: center; overflow: hidden; }
    .plot svg { inline-size: 100%; block-size: 100%; max-block-size: calc(var(--sw-s-10) * 6); }
    /* the number over the last month stays readable where a higher month stands beside it */
    .plot .val { paint-order: stroke; stroke: var(--sw-surface); stroke-width: 0.25rem; stroke-linejoin: round; }
    .none { margin: 0; text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    :host([tall]) .to { min-block-size: var(--sw-touch-desktop); }
    /* a low window: the keys stand beside the title of the panel (styles.ts), and the chart takes the line they leave */
    @media (max-height: 50rem) { :host([beside]) .top { padding-inline-start: 6.5rem; } }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => {
      const w = Math.round(e?.contentRect.width || 640);
      const h = Math.min(240, Math.max(72, Math.round(e?.contentRect.height || 170)));
      if (w !== this.room.w || h !== this.room.h) this.room = { w, h };
    });
    this.measured = null;
    this.requestUpdate();
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  /** The chart is drawn in the size of its own box, so its labels keep their size. */
  protected updated() {
    const box = this.renderRoot.querySelector('.plot');
    if (box === this.measured) return;
    this.ro?.disconnect();
    if (box) this.ro?.observe(box);
    this.measured = box;
  }

  private get meter(): MeterLink | undefined {
    return this.meters.find((m) => keyOf(m) === this.picked) ?? this.meters[0];
  }

  protected willUpdate() {
    const key = `${this.meter ? keyOf(this.meter) : ''}/${this.meter?.until ?? ''}/${this.range}`;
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
    const { from, to } = askedOf(m, range.days, new Date(), waterZone());
    if (from >= to) {
      this.bars = [];
      return;
    }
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
    return waterBarChart(this.bars.map((b) => ({ ...b, title: `${b.label}: ${said(b.value)} ${unit}` })), tr('צריכת "{meter}", {range}', { meter: m.name, range: RANGES.find((r) => r.value === this.range)?.label ?? '' }), said, this.room.w, this.room.h, true);
  }

  /** His last day with this meter has passed. */
  private ended(m: MeterLink): boolean {
    return !!m.until && m.until < zonedDayKey(new Date(), waterZone());
  }

  render() {
    const m = this.meter;
    if (!m) return nothing;
    const link = html`${this.meters.length > 1 ? nothing : html`<b class="nm" title=${m.name}>${m.name}</b>`}${this.ended(m) ? html`<span class="until" data-until>${tr('עד {to}', { to: day(m.until ?? '') })}</span>` : html`<a class="to" data-meter href=${meterUseHref(m)} title=${tr('הצריכה של המונה "{meter}"', { meter: m.name })}><sw-icon name=${m.utility === 'water' ? 'drop' : 'bolt'} size="15"></sw-icon><span>${tr('לצריכה המלאה')}</span></a>`}`;
    return html`<div class="top">
        ${this.meters.length > 1 ? html`<sw-dropdown ?tall=${this.tall} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${tr('מונה')} .value=${keyOf(m)}
          .items=${this.meters.map((x) => ({ id: keyOf(x), label: this.ended(x) ? tr('{meter}, עד {date}', { meter: x.name, date: day(x.until ?? '') }) : x.name }))} @change=${(e: CustomEvent<{ id: string }>) => (this.picked = e.detail.id)}></sw-dropdown>` : nothing}${link}<span class="sp"></span>
        <sw-segmented size="sm" label=${tr('תקופה')} .options=${RANGES.map((r) => ({ value: r.value, label: r.label, attrs: { 'data-range': r.value } }))} .value=${this.range} @change=${(e: CustomEvent<{ value: string }>) => (this.range = e.detail.value as MeterRange)}></sw-segmented>
      </div><div class="plot">${this.plot(m)}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-meter-use': CustomerMeterUse;
  }
}
