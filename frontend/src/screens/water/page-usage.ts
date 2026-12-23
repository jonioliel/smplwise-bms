import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-segmented';
import type { SegmentedChange } from '../../components/sw-segmented';
import '../../components/sw-button';
import '../../components/sw-state-panel';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';
import { describeError } from '../../api/client';
import { elapsedDays, LEAK_EVENT_KINDS, nightFlows, readableAlerts, viewerNight, water, type Consumption, type Meter, type NightWindow, type WaterEvent } from '../../api/water';
import { navigate } from '../../router';
import { onWaterAccess, waterAccess, waterZone, type WaterAccess } from '../../water/access';
import { zonedDayKey, zonedMinutes, zonedParts } from '../../water/zone-time';
import { waterCss } from '../../water/styles';
import { nightText, store, stored, waterBarChart, type Bar } from '../../water/ui';
import { fmtM3 } from '../../water/billing-format';
import { spotOf } from '../../electricity/unit-name';
import { addHour, emptyDay, isGapDay, partialNote, type DayTotals } from '../../water/usage-gaps';
import { wt, wtLang } from '../../water/i18n';
import { SkinController } from '../../design/skin';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { canOpen } from '../../shell/can-open';

type Range = 'today' | '7d' | '30d' | 'prev';
const RANGE_KEY = { today: 'rToday', '7d': 'r7d', '30d': 'r30d', prev: 'rPrevMonth' } as const;
const RANGE_STORE = 'sw.water.usage.range';
const p2 = (n: number) => String(n).padStart(2, '0');
const hmOf = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** The instants of a range in the browser's zone (the installation's in practice): today, the last 7 / 30 days, the previous month. */
export function rangeBounds(r: Range, now = new Date()): { from: Date; to: Date; days: number } {
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (r === 'today') return { from: mid, to: now, days: 1 };
  if (r === 'prev') {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const to = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from, to, days: Math.round((to.getTime() - from.getTime()) / 86_400_000) };
  }
  const n = r === '7d' ? 7 : 30;
  return { from: new Date(mid.getFullYear(), mid.getMonth(), mid.getDate() - (n - 1)), to: now, days: n };
}

/** FIX-FE4-2572 (FE4-03 / FE4-08): inside the night window, by the clock of the installation's zone; never inside an unknown window. */
function inNight(t: Date, rules: NightWindow | null, zone: string): boolean {
  if (!rules) return false;
  const f = hmOf(rules.night_from);
  const to = hmOf(rules.night_to);
  const m = zonedMinutes(t, zone);
  return f <= to ? m >= f && m < to : m >= f || m < to;
}

/** The hourly installation series to bars: per hour for one day, per day of the installation (with the night share) for longer ranges. */
function usageBars(c: Pick<Consumption, 'series'>, r: Range, rules: NightWindow | null, leakDays: Set<string>, zone: string): Bar[] {
  const series = c.series ?? [];
  if (r === 'today') return series.map((s) => { const d = new Date(s.start); return { label: p2(zonedParts(d, zone).h), value: (s.litres ?? 0) / 1000, win: inNight(d, rules, zone), gap: s.litres === null }; });
  const by = new Map<string, DayTotals & { day: number; month: number }>();
  for (const s of series) {
    const d = new Date(s.start);
    const k = zonedDayKey(d, zone);
    const p = zonedParts(d, zone);
    const e = by.get(k) ?? { ...emptyDay(), day: p.d, month: p.mo };
    addHour(e, s.litres, inNight(d, rules, zone)); // FE5-06: an hour without a reading adds nothing (it is not a zero)
    by.set(k, e);
  }
  return [...by.entries()].map(([k, e]) => {
    const dm = `${p2(e.day)}.${p2(e.month)}`;
    const title = isGapDay(e)
      ? `${dm}: ${wt('noReading')}`
      : rules
        ? `${dm}: ${fmtM3(e.value)} ${wt('m3')}, ${wt('night')} ${Math.round(e.night * 1000)} ${wt('litre')}${partialNote(e)}`
        : `${dm}: ${fmtM3(e.value)} ${wt('m3')}${partialNote(e)}`;
    return { label: String(e.day), value: e.value, night: rules ? e.night : undefined, leak: leakDays.has(k), gap: isGapDay(e), title };
  });
}

type UsageItem = Consumption['items'][number];

/** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the per-meter table as the shared sw-table (read-only; row hook `data-meter`) - the name,
 * the area (its floor steps out below 1024 px), the usage (an LTR figure at the reading end), the share bar (its look through the
 * `share` / `share-track` / `share-fill` parts), the change against the previous range (a rise in the danger ink, a fall in the success
 * ink: the `up` / `down` parts) and the night flow. The table is the page's last card and its scroll box (the header row stays in place). */
function usageColumns(o: {
  byM: Map<string, Meter>;
  night: Record<string, number | null | 'off'>;
  change: (l: number | null, p: number | null) => number | null;
  sign: (v: number | null) => string;
}): TableColumn<UsageItem>[] {
  return [
    { key: 'name', label: wt('colName'), render: (i) => html`<b>${i.display_name}</b>` },
    { key: 'area', label: wt('colArea'), render: (i) => html`${spotOf(i).name ?? '-'}<span class="mut hb-tablet">${i.place || i.floor_name ? ` · ${i.place?.floor_name ?? i.floor_name}` : ''}</span>` },
    { key: 'usage', label: wt('colUsage'), kind: 'num', render: (i) => fmtM3(i.litres === null ? null : i.litres / 1000) },
    {
      key: 'share',
      label: wt('colShare'),
      render: (i) => {
        const share = i.share === null ? 0 : Math.round(i.share * 100);
        return html`<span part="share"><i part="share-track"><b part="share-fill" style="width:${share}%"></b></i><span class="num mut">${share}%</span></span>`;
      },
    },
    {
      key: 'vs',
      label: wt('colVsPrev'),
      kind: 'num',
      render: (i) => {
        const ch = o.change(i.litres, i.previous_litres);
        return html`<span part=${ch === null || ch === 0 ? nothing : ch > 0 ? 'up' : 'down'}>${o.sign(ch)}</span>`;
      },
    },
    { key: 'night', label: wt('colNight'), kind: 'num', render: (i) => (o.byM.has(i.meter_id) ? nightText(o.night[i.meter_id]) : '-') },
  ];
}

/**
 * תשתיות › מים › צריכה (CR-WATER78 section 5.2): the meters page's shape - the head row (היום / 7 ימים / 30 ימים / חודש קודם, ייצוא CSV), four
 * tiles (סה״כ בטווח, לעומת התקופה הקודמת, ממוצע יומי, ספיקת לילה ממוצעת), the daily chart (the night share darker at the foot of each bar,
 * leak days red, the legend in the card head), the per-meter table and phone rows. Measured values only (no estimates).
 */
@customElement('water-usage-page')
export class WaterUsagePage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private range: Range = stored<Range>(RANGE_STORE, '30d');
  @state() private data: Consumption | null = null;
  @state() private meters: Meter[] = [];
  @state() private leakDays = new Set<string>();
  @state() private night: Record<string, number | null | 'off'> = {};
  /** FIX-FE4-2572 (FE4-08): the stored night window (the rules for water.manage, else the status's window); null = not known to this viewer */
  @state() private rules: NightWindow | null = null;
  @state() private phase: 'loading' | 'ready' | 'error' = 'loading';
  @state() private error = '';
  @state() private csvBusy = false; // FE5-04
  @state() private csvError = '';
  @state() private access: WaterAccess = waterAccess();
  /** the chart box's width in CSS pixels (the chart is drawn at it); 640 until measured */
  @state() private chartW = 640;
  private stop?: () => void;
  private seq = 0;
  private ro: ResizeObserver | null = null;
  private observed: Element | null = null;

  static styles = [waterCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onWaterAccess((a) => (this.access = a));
    void this.load();
  }

  disconnectedCallback() {
    this.stop?.();
    this.ro?.disconnect();
    this.ro = null;
    this.observed = null;
    super.disconnectedCallback();
  }

  /** Watch the chart box (it is drawn again on every load): the chart follows its width. */
  protected updated() {
    const box = this.renderRoot.querySelector('[data-usage-chart]');
    if (box === this.observed) return;
    this.ro?.disconnect();
    this.observed = box;
    if (!box || typeof ResizeObserver !== 'function') return;
    this.ro ??= new ResizeObserver((entries) => {
      const w = Math.floor(entries[entries.length - 1].contentRect.width);
      if (w > 0 && Math.abs(w - this.chartW) > 1) this.chartW = w;
    });
    this.ro.observe(box);
  }

  private async load() {
    const my = ++this.seq;
    this.phase = 'loading';
    const b = rangeBounds(this.range);
    try {
      const cfg = await readableAlerts();
      this.rules = viewerNight(cfg, waterAccess().night);
      const [c, meters, ev] = await Promise.all([
        water.consumption(b.from.toISOString(), b.to.toISOString(), '1h'),
        water.listMeters(),
        water.leakEvents().catch(() => ({ items: [] as WaterEvent[] })), // FE5-06: by kind, not the newest 200 of every kind
      ]);
      if (my !== this.seq) return;
      this.data = c;
      this.meters = meters;
      this.leakDays = new Set(ev.items.filter((e) => (LEAK_EVENT_KINDS as readonly string[]).includes(e.kind)).map((e) => zonedDayKey(new Date(e.opened_at), waterZone())));
      this.phase = 'ready';
      this.night = await nightFlows(meters, this.rules, waterZone()); // FIX-FE4-2572 (FE4-03): the installation's night
    } catch (err) {
      if (my !== this.seq) return;
      this.error = describeError(err);
      this.phase = 'error';
    }
  }

  private setRange(r: Range) {
    this.range = r;
    store(RANGE_STORE, r);
    void this.load();
  }

  /** FE5-04 (FE5-2580): through the request layer - an expired session is refreshed, a refusal (401 / 403 / 429 / module off) is shown. */
  private async csv() {
    if (this.csvBusy) return;
    const b = rangeBounds(this.range);
    this.csvBusy = true;
    this.csvError = '';
    try {
      await water.downloadConsumptionCsv(b.from.toISOString(), b.to.toISOString(), wtLang());
    } catch (err) {
      this.csvError = describeError(err);
    } finally {
      this.csvBusy = false;
    }
  }

  private renderHead() {
    return html`<div class="row head">
      <sw-segmented class="ranges" label=${wt('range')} data-ranges value=${this.range} @change=${(e: CustomEvent<SegmentedChange>) => this.setRange(e.detail.value as Range)}
        .options=${(['today', '7d', '30d', 'prev'] as Range[]).map((r) => ({ value: r, label: wt(RANGE_KEY[r]), attrs: { 'data-range': r } }))}></sw-segmented>
      <span class="sp"></span>
      <sw-button icon="download" data-csv ?disabled=${this.phase !== 'ready' || !this.data?.items.length || this.csvBusy} @click=${() => void this.csv()}>${wt('csv')}</sw-button>
    </div>
    ${this.csvError ? html`<div class="alert err" role="alert" data-csv-error>${this.csvError}</div>` : nothing}`;
  }

  render() {
    if (!this.access.view) return html`<sw-state-panel state="forbidden" data-water="usage" data-state="forbidden"></sw-state-panel>`;
    if (this.phase === 'loading') {
      return html`<div class="page" data-water="usage" data-state="loading" aria-busy="true">${this.renderHead()}<div class="card">${Array.from({ length: 7 }, () => html`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div></div>`;
    }
    if (this.phase === 'error' || !this.data) {
      return html`<div class="page" data-water="usage" data-state="error">${this.renderHead()}<sw-state-panel state="error" heading=${wt('loadUsageError')} hint=${this.error} actionLabel=${wt('retry')} @action=${() => void this.load()}></sw-state-panel></div>`;
    }
    const c = this.data;
    if (!c.items.length) {
      return html`<div data-water="usage" data-state="empty"><sw-state-panel icon="drop" state="empty" heading=${wt('emptyUsage')}>${this.access.manage && canOpen('#/infra/water/meters') ? html`<sw-button variant="primary" icon="plus" data-add-meter @click=${() => navigate('/infra/water/meters', { add: '1' })}>${wt('addMeter')}</sw-button>` : nothing}</sw-state-panel></div>`;
    }
    const b = rangeBounds(this.range);
    const total = c.total_litres;
    const prev = c.previous_total_litres;
    const pct = total !== null && prev ? Math.round(((total - prev) / prev) * 100) : null;
    const zone = waterZone();
    const bars = usageBars(c, this.range, this.rules, this.leakDays, zone);
    const nightBars = (c.series ?? []).filter((s) => s.litres !== null && inNight(new Date(s.start), this.rules, zone));
    const nightAvg = nightBars.length ? Math.round(nightBars.reduce((s, x) => s + (x.litres ?? 0), 0) / nightBars.length) : null;
    const w = this.rules ? `${this.rules.night_from}-${this.rules.night_to}` : '';
    const byM = new Map(this.meters.map((m) => [m.id, m]));
    const items = [...c.items].sort((x, y) => (y.litres ?? -1) - (x.litres ?? -1));
    const change = (l: number | null, p: number | null) => (l === null || !p ? null : Math.round(((l - p) / p) * 100));
    const sign = (v: number | null) => (v === null ? '-' : `${v > 0 ? '+' : ''}${v}%`);
    const cls = (v: number | null) => (v === null || v === 0 ? '' : v > 0 ? 'up' : 'down');
    return html`<div class="page fit" data-water="usage" data-state="ready">
      ${this.renderHead()}
      <div class="tiles" data-tiles>
        <div class="tile"><div class="k">${wt('tTotal')}</div><div class="v"><span class="num" data-t="total">${fmtM3(total === null ? null : total / 1000)}</span><span class="u">${wt('m3')}</span></div></div>
        <div class="tile"><div class="k">${wt('tVsPrev')}</div><div class="v ${cls(pct)}"><span class="num" data-t="vs">${sign(pct)}</span></div></div>
        <div class="tile"><div class="k">${wt('tDailyAvg')}</div><div class="v"><span class="num" data-t="avg">${fmtM3(total === null ? null : total / 1000 / elapsedDays(b))}</span><span class="u">${wt('m3')}</span></div></div>
        <div class="tile"><div class="k">${wt('tNightAvg')}</div><div class="v"><span class="num" data-t="night">${nightAvg ?? '-'}</span><span class="u">${wt('lph')}</span></div></div>
      </div>
      <div class="card">
        <div class="hd"><h3 class="sec">${this.range === 'today' ? wt('hourlyUsage') : wt('dailyUsage')}</h3><span class="sp"></span>
          <div class="legend"><span><i style="background:var(--sw-accent)"></i>${wt('legendDay')}</span>${this.rules ? html`<span><i style="background:color-mix(in srgb, var(--sw-heading, var(--sw-text)) 55%, var(--sw-surface-3))"></i>${wt('legendNight', { w })}</span>` : nothing}<span><i style="background:var(--sw-danger)"></i>${wt('legendLeak')}</span></div></div>
        <div class="usage-chart" data-usage-chart>${waterBarChart(bars, `${wt('dailyUsage')} · ${wt(RANGE_KEY[this.range])}`, (v) => v.toFixed(v < 10 ? 2 : 1), this.chartW)}</div>
      </div>
      <sw-table class="t card flush desk-only fitbox" static-rows data-usage-table .rows=${items as unknown as Record<string, unknown>[]}
        .columns=${usageColumns({ byM, night: this.night, change, sign }) as unknown as TableColumn[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-meter': String(r.meter_id) })}></sw-table>
      <div class="list phone-only" style="flex-direction:column" data-usage-rows>${items.map((i) => {
        const ch = change(i.litres, i.previous_litres);
        return html`<div class="li"><div class="grow"><div class="t1">${i.display_name}</div><div class="t2">${spotOf(i).name ?? ''} · <span class="num">${i.share === null ? 0 : Math.round(i.share * 100)}%</span> · ${wt('vsPrevShort')} <span class="num ${cls(ch)}">${sign(ch)}</span> · ${wt('night')} ${nightText(this.night[i.meter_id])}</div></div>
          <div class="amt num">${fmtM3(i.litres === null ? null : i.litres / 1000)} ${wt('m3')}</div></div>`;
      })}</div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-usage-page': WaterUsagePage;
  }
}
