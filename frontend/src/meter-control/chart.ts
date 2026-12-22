import { LitElement, html, css, svg, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { mt } from '../i18n/meter-control';
import { seriesCss } from './styles';
import { fixed, statsOf, ticksOf, type Pt } from './model';

export type Tone = 1 | 2 | 3 | 4 | 'soft';
export interface ChartLine {
  id: string;
  name: string;
  tone: Tone;
  points: readonly Pt[];
}
interface ChartRef {
  v: number;
  label: string;
}

const p2 = (n: number) => String(n).padStart(2, '0');
export const clock = (t: number): string => `${p2(new Date(t).getHours())}:${p2(new Date(t).getMinutes())}`;
export const dayMonth = (t: number): string => `${new Date(t).getDate()}.${new Date(t).getMonth() + 1}`;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * METER-CONTROL-2780 (MOCKUP): a line chart over time. Time runs left to right in both languages (as the generator's charts and every
 * electricity instrument); a gap in the readings is a hatched gap, never a line and never a 0. `band` draws the least and the greatest value of
 * every span as a wash behind the mean. The pointer or the arrow keys move a cross line with the values of that moment; two lines or more carry
 * their names at their ends. The drawing takes the box it is given.
 */
@customElement('mc-chart')
export class McChart extends LitElement {
  @property({ attribute: false }) lines: readonly ChartLine[] = [];
  @property({ attribute: false }) refs: readonly ChartRef[] = [];
  @property() unit = '';
  @property() label = '';
  @property({ type: Number }) digits = 1;
  @property({ type: Number }) from = 0;
  @property({ type: Number }) to = 1;
  @property({ type: Boolean }) zero = false;
  @property({ type: Boolean }) band = false;
  /** The least and the greatest value marked on the first line. */
  @property({ type: Boolean }) marks = false;
  /** A wash under the first line, and fewer words (the summary's small chart). */
  @property({ type: Boolean, reflect: true }) small = false;
  @state() private w = 0;
  @state() private h = 0;
  @state() private hot = -1;
  private ro?: ResizeObserver;

  static styles = [
    seriesCss,
    css`
      :host {
        display: block;
        position: relative;
        min-inline-size: 0;
        min-block-size: 0;
        block-size: 100%;
        direction: ltr;
      }
      .box {
        position: absolute;
        inset: 0;
      }
      svg {
        display: block;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        touch-action: pan-y;
      }
      svg:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.15rem;
        border-radius: var(--sw-r-2xs);
      }
      text {
        fill: var(--sw-text-3);
        font-family: inherit;
        font-size: var(--sw-fs-xs);
        font-variant-numeric: tabular-nums;
      }
      text.name,
      text.mark {
        fill: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
      }
      .halo {
        paint-order: stroke;
        stroke: var(--sw-surface-solid);
        stroke-width: 3;
        stroke-linejoin: round;
      }
      .grid {
        stroke: var(--sw-border);
        stroke-width: 1;
        shape-rendering: crispEdges;
      }
      .ref {
        stroke: var(--sw-text-2);
        stroke-width: 1.5;
        stroke-dasharray: 6 4;
      }
      .line {
        fill: none;
        stroke: var(--c);
        stroke-width: 2;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      .soft .line {
        stroke-width: 1.5;
      }
      .wash {
        fill: var(--c);
        opacity: 0.13;
      }
      .dot {
        fill: var(--c);
        stroke: var(--sw-surface-solid);
        stroke-width: 2;
      }
      .cross {
        stroke: var(--sw-text-3);
        stroke-width: 1;
      }
      .t1 {
        --c: var(--mc-1);
      }
      .t2 {
        --c: var(--mc-2);
      }
      .t3 {
        --c: var(--mc-3);
      }
      .t4 {
        --c: var(--mc-4);
      }
      .soft {
        --c: var(--mc-soft);
      }
      .tip {
        position: absolute;
        inset-block-start: 0;
        z-index: 2;
        display: grid;
        grid-template-columns: auto auto auto;
        gap: 0.1rem 0.5rem;
        align-items: center;
        padding: 0.45rem 0.65rem;
        border-radius: var(--sw-r-sm);
        background: var(--sw-toast-bg);
        color: var(--sw-toast-text);
        font-size: var(--sw-fs-sm);
        line-height: 1.4;
        white-space: nowrap;
        pointer-events: none;
        box-shadow: var(--sw-shadow-2);
      }
      .tip b {
        grid-column: 1 / -1;
        font-weight: var(--sw-fw-medium);
        font-size: var(--sw-fs-xs);
        opacity: 0.85;
      }
      .tip i {
        inline-size: 0.8rem;
        block-size: 0.18rem;
        border-radius: var(--sw-r-pill);
        background: var(--c);
      }
      .tip strong {
        font-weight: var(--sw-fw-semibold);
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
      .tip small {
        grid-column: 2 / -1;
        font-size: var(--sw-fs-xs);
        opacity: 0.85;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => {
      const w = Math.round(e?.contentRect.width ?? 0);
      const h = Math.round(e?.contentRect.height ?? 0);
      if (w !== this.w || h !== this.h) {
        this.w = w;
        this.h = h;
      }
    });
    this.ro.observe(this);
  }
  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private timeTicks(plotW: number): { t: number; text: string }[] {
    const span = this.to - this.from;
    const room = Math.max(2, Math.floor(plotW / 58));
    const out: { t: number; text: string }[] = [];
    if (span <= 2 * DAY) {
      const step = [HOUR / 6, HOUR / 2, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR].find((s) => span / s <= room) ?? 12 * HOUR;
      const start = new Date(this.from);
      start.setMinutes(0, 0, 0);
      for (let t = start.getTime(); t <= this.to; t += step) if (t >= this.from && new Date(t).getHours() % Math.max(1, step / HOUR) === 0) out.push({ t, text: clock(t) });
      return out;
    }
    const step = [1, 2, 3, 5, 7, 10].find((d) => span / (d * DAY) <= room) ?? 10;
    const d = new Date(this.to);
    d.setHours(0, 0, 0, 0);
    for (let i = 0; i < span / DAY; i += step) {
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i).getTime();
      if (t >= this.from) out.unshift({ t, text: dayMonth(t) });
    }
    return out;
  }

  private move(clientX: number, x0: number, plotW: number): void {
    const pts = this.lines[0]?.points ?? [];
    if (!pts.length) return;
    const at = this.from + ((clientX - this.getBoundingClientRect().left - x0) / plotW) * (this.to - this.from);
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.t - at) < Math.abs((pts[best]?.t ?? 0) - at)) best = i;
    });
    this.hot = best;
  }

  private onKey(e: KeyboardEvent): void {
    const n = this.lines[0]?.points.length ?? 0;
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (step === undefined || !n) return;
    e.preventDefault();
    this.hot = Math.min(n - 1, Math.max(0, (this.hot < 0 ? n - 1 : this.hot) + step));
  }

  render(): TemplateResult {
    const { w: W, h: H } = this;
    if (W < 60 || H < 40) return html`<div class="box"></div>`;
    const F = (v: number) => fixed(v, this.digits);
    const all = this.lines.flatMap((l) => l.points.filter((p) => p.v !== null).flatMap((p) => [p.v as number, ...(this.band && p.lo !== undefined ? [p.lo, p.hi as number] : [])])).concat(this.refs.map((r) => r.v));
    let lo = all.length ? Math.min(...all) : 0;
    let hi = all.length ? Math.max(...all) : 1;
    if (this.zero) lo = Math.min(0, lo);
    if (hi - lo < 1e-6) hi = lo + (Math.abs(lo) * 0.02 || 1);
    const ticks = ticksOf(lo, hi, Math.max(2, Math.min(5, Math.floor(H / 44))));
    lo = Math.min(lo, ticks[0] ?? lo);
    hi = Math.max(hi, ticks.at(-1) ?? hi);
    const tickDigits = Math.max(0, ...ticks.map((t) => (String(t).split('.')[1] ?? '').length));
    const tickText = ticks.map((t) => fixed(t, Math.min(2, tickDigits)));
    const named = this.lines.filter((l) => l.tone !== 'soft').length > 1;
    const left = Math.max(...tickText.map((t) => t.length)) * 6.4 + 10;
    const right = named && W > 420 ? Math.min(W * 0.2, Math.max(...this.lines.map((l) => l.name.length)) * 7 + 18) : 10;
    // a name longer than its margin is cut here; the choice above the chart and the tooltip carry it in full
    const room = Math.max(4, Math.floor((right - 18) / 7));
    const top = this.marks ? 20 : 10;
    const bottom = 20;
    const plotW = W - left - right;
    const plotH = H - top - bottom;
    const X = (t: number) => left + ((t - this.from) / (this.to - this.from)) * plotW;
    const Y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * plotH;
    const first = this.lines[0];
    const stats = first ? statsOf(this.band ? first.points : first.points.map(({ t, v }) => ({ t, v }))) : null;
    const runs = (pts: readonly Pt[]): Pt[][] => pts.reduce<Pt[][]>((acc, p) => {
      if (p.v === null) acc.push([]);
      else (acc.at(-1) as Pt[]).push(p);
      return acc;
    }, [[]]).filter((r) => r.length);
    const path = (r: readonly Pt[], f: (p: Pt) => number) => r.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join('');
    const back = (r: readonly Pt[], f: (p: Pt) => number) => [...r].reverse().map((p) => `L${X(p.t).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join('');
    // hatched only where no line has a reading; one silent meter among others just ends, at a dot on its last reading
    const live = this.lines.filter((l) => l.tone !== 'soft');
    const gaps = this.gapsOf((first?.points ?? []).map((p, i) => ({ t: p.t, v: live.some((l) => l.points[i]?.v != null) ? 0 : null })));
    const ends = named && right > 20 ? this.endNames(Y, top, top + plotH) : [];
    const hotPt = this.hot >= 0 ? first?.points[this.hot] : undefined;
    const say = first && stats ? `${this.label}. ${mt('chartSay', { min: `${F(stats.min.v)} ${this.unit}`, max: `${F(stats.max.v)} ${this.unit}`, avg: `${F(stats.avg)} ${this.unit}` })}` : this.label;
    return html`<div class="box">
      <svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label=${say} data-mc-chart
        @pointermove=${(e: PointerEvent) => this.move(e.clientX, left, plotW)} @pointerdown=${(e: PointerEvent) => this.move(e.clientX, left, plotW)}
        @pointerleave=${() => (this.hot = -1)} @blur=${() => (this.hot = -1)} @keydown=${(e: KeyboardEvent) => this.onKey(e)}>
        <defs><pattern id="none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="7" fill="var(--sw-border-strong)"></rect></pattern></defs>
        ${ticks.map((t, i) => svg`<line class="grid" x1=${left} x2=${left + plotW} y1=${Y(t)} y2=${Y(t)}></line><text x=${left - 8} y=${Y(t) + 4} text-anchor="end">${tickText[i]}</text>`)}
        ${this.timeTicks(plotW).map((t) => svg`<text x=${Math.min(left + plotW - 14, Math.max(left + 14, X(t.t)))} y=${H - 4} text-anchor="middle">${t.text}</text>`)}
        ${gaps.map((g) => svg`<rect x=${X(g.from)} y=${top} width=${Math.max(2, X(g.to) - X(g.from))} height=${plotH} fill="url(#none)"></rect>${X(g.to) - X(g.from) > 90 ? svg`<text class="name halo" x=${(X(g.from) + X(g.to)) / 2} y=${top + plotH / 2} text-anchor="middle">${mt('noReads')}</text>` : nothing}`)}
        ${[...this.lines].reverse().map((l) => svg`<g class=${l.tone === 'soft' ? 'soft' : `t${l.tone}`}>
          ${runs(l.points).map((r) => svg`${this.band && l.tone !== 'soft' && r[0]?.lo !== undefined ? svg`<path class="wash" d=${`${path(r, (p) => p.hi ?? (p.v as number))}${back(r, (p) => p.lo ?? (p.v as number))}Z`}></path>` : nothing}
            ${this.small && l === first ? svg`<path class="wash" d=${`${path(r, (p) => p.v as number)}L${X(r.at(-1)?.t ?? 0)} ${Y(lo)}L${X(r[0]?.t ?? 0)} ${Y(lo)}Z`}></path>` : nothing}
            <path class="line" d=${path(r, (p) => p.v as number)}></path>`)}
          ${l.tone !== 'soft' ? runs(l.points).slice(-1).map((r) => svg`<circle class="dot" r="4.5" cx=${X(r.at(-1)?.t ?? 0)} cy=${Y(r.at(-1)?.v as number)}></circle>`) : nothing}</g>`)}
        ${this.refs.map((r) => svg`<line class="ref" x1=${left} x2=${left + plotW} y1=${Y(r.v)} y2=${Y(r.v)}></line><text class="mark halo" x=${left + 6} y=${Y(r.v) - 5}>${r.label}</text>`)}
        ${this.marks && stats && stats.max.v - stats.min.v > 1e-6 ? svg`<g class="t1">${this.mark(X(stats.max.t), Y(stats.max.v), mt('maxAt', { v: F(stats.max.v) }), -9, left, plotW)}${this.mark(X(stats.min.t), Y(stats.min.v), mt('minAt', { v: F(stats.min.v) }), Y(stats.min.v) + 18 > top + plotH ? -9 : 16, left, plotW)}</g>` : nothing}
        ${ends.map((e) => svg`<g class="t${e.tone}">${Math.abs(e.y - e.at) > 3 ? svg`<path class="cross" d=${`M${left + plotW + 6} ${e.at}L${left + plotW + 13} ${e.y}`}></path>` : nothing}<text class="name" x=${left + plotW + 15} y=${e.y + 4}>${e.name.length > room ? `${e.name.slice(0, room - 1)}…` : e.name}</text></g>`)}
        ${hotPt ? svg`<line class="cross" x1=${X(hotPt.t)} x2=${X(hotPt.t)} y1=${top} y2=${top + plotH}></line>${this.lines.map((l) => {
          const p = l.points[this.hot];
          return p?.v == null ? nothing : svg`<g class=${l.tone === 'soft' ? 'soft' : `t${l.tone}`}><circle class="dot" r="4.5" cx=${X(p.t)} cy=${Y(p.v)}></circle></g>`;
        })}` : nothing}
      </svg>
      ${hotPt ? this.tip(hotPt, X(hotPt.t), W, F) : nothing}
    </div>`;
  }

  private mark(x: number, y: number, text: string, dy: number, left: number, plotW: number) {
    const half = text.length * 3.4;
    return svg`<circle class="dot" r="4" cx=${x} cy=${y}></circle><text class="mark halo" x=${Math.min(left + plotW - half, Math.max(left + half, x))} y=${y + dy} text-anchor="middle">${text}</text>`;
  }

  /** Spans without a reading, up to the next point that has one. */
  private gapsOf(pts: readonly Pt[]): { from: number; to: number }[] {
    const out: { from: number; to: number }[] = [];
    pts.forEach((p, i) => {
      if (p.v !== null) return;
      const from = i ? (pts[i - 1] as Pt).t : p.t;
      const to = pts[i + 1]?.t ?? this.to;
      const last = out.at(-1);
      if (last && last.to >= from) last.to = to;
      else out.push({ from, to });
    });
    return out;
  }

  /** The names at the ends of the lines, pushed apart when they would touch (a short leader keeps each with its line). */
  private endNames(Y: (v: number) => number, top: number, bottom: number): { name: string; tone: Tone; at: number; y: number }[] {
    const gap = 16;
    const list = this.lines.filter((l) => l.tone !== 'soft').map((l) => {
      const v = [...l.points].reverse().find((p) => p.v !== null)?.v;
      return { name: l.name, tone: l.tone, at: v == null ? bottom : Y(v), y: v == null ? bottom : Y(v) };
    }).sort((a, b) => a.y - b.y);
    list.forEach((e, i) => {
      const prev = list[i - 1];
      e.y = Math.max(e.y, prev ? prev.y + gap : top);
    });
    const over = (list.at(-1)?.y ?? 0) - bottom;
    if (over > 0) [...list].reverse().forEach((e, i, r) => {
      const next = r[i - 1];
      e.y = Math.min(e.y, next ? next.y - gap : bottom);
    });
    return list;
  }

  private tip(p: Pt, x: number, W: number, F: (v: number) => string): TemplateResult {
    const long = this.to - this.from > 2 * DAY;
    const side = x > W / 2 ? `right:${Math.round(W - x + 12)}px` : `left:${Math.round(x + 12)}px`;
    return html`<div class="tip" role="status" style=${side} data-mc-tip>
      <b>${long ? `${dayMonth(p.t)} ` : ''}${clock(p.t)}</b>
      ${this.lines.map((l) => {
        const q = l.points[this.hot];
        return html`<i class=${l.tone === 'soft' ? 'soft' : `t${l.tone}`}></i><span>${l.name}</span><strong>${q?.v == null ? mt('noRead') : `${F(q.v)} ${this.unit}`}</strong>
          ${this.band && this.lines.length === 1 && q?.lo !== undefined && q.hi !== undefined && q.hi - q.lo > 1e-6 ? html`<small>${mt('between', { a: F(q.lo), b: F(q.hi) })}</small>` : nothing}`;
      })}
    </div>`;
  }
}

interface Bar {
  t: number;
  v: number | null;
  partial: boolean;
}
/** The use of the last days: one bar a day, today in the strong colour, a part of a day hatched, a day of 0 a line on the axis, a day
 * without readings a dash. */
@customElement('mc-bars')
export class McBars extends LitElement {
  @property({ attribute: false }) bars: readonly Bar[] = [];
  @property() unit = 'kWh';
  @property() label = '';
  @state() private w = 0;
  @state() private h = 0;
  @state() private hot = -1;
  private ro?: ResizeObserver;

  static styles = [McChart.styles[0] as typeof seriesCss, McChart.styles[1] as ReturnType<typeof css>, css`
    .bar {
      fill: color-mix(in oklab, var(--mc-1) 42%, var(--sw-surface-3));
    }
    .now {
      fill: var(--mc-1);
    }
    .hit {
      fill: transparent;
    }
    .hotbar .hit {
      fill: var(--sw-hover-wash);
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => {
      this.w = Math.round(e?.contentRect.width ?? 0);
      this.h = Math.round(e?.contentRect.height ?? 0);
    });
    this.ro.observe(this);
  }
  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private onKey(e: KeyboardEvent): void {
    const n = this.bars.length;
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (step === undefined || !n) return;
    e.preventDefault();
    this.hot = Math.min(n - 1, Math.max(0, (this.hot < 0 ? n - 1 : this.hot) + step));
  }

  render(): TemplateResult {
    const { w: W, h: H } = this;
    const n = this.bars.length;
    if (W < 60 || H < 40 || !n) return html`<div class="box"></div>`;
    const vals = this.bars.map((b) => b.v ?? 0);
    const max = Math.max(...vals, 0);
    const full = this.bars.filter((b) => !b.partial && b.v !== null);
    const avg = full.length ? full.reduce((a, b) => a + (b.v ?? 0), 0) / full.length : 0;
    const digits = max >= 100 ? 0 : 1;
    const top = 18;
    const bottom = 20;
    const base = H - bottom;
    const slot = W / n;
    const bw = Math.min(24, slot * 0.66);
    const Y = (v: number) => base - (max ? (v / max) * (base - top) : 0);
    const every = Math.ceil(38 / slot);
    const peak = vals.indexOf(max);
    const hot = this.bars[this.hot];
    const X = (i: number) => slot * i + slot / 2;
    return html`<div class="box">
      <svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label=${`${this.label}. ${mt('barsSay', { avg: `${fixed(avg, digits)} ${this.unit}`, max: `${fixed(max, digits)} ${this.unit}` })}`} data-mc-bars
        @pointerleave=${() => (this.hot = -1)} @blur=${() => (this.hot = -1)} @keydown=${(e: KeyboardEvent) => this.onKey(e)}>
        <defs><pattern id="part" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--mc-1)" opacity="0.35"></rect><rect width="3" height="6" fill="var(--mc-1)"></rect></pattern></defs>
        <line class="grid" x1="0" x2=${W} y1=${base} y2=${base}></line>
        ${this.bars.map((b, i) => {
          const y = Y(b.v ?? 0);
          const x = X(i) - bw / 2;
          const height = b.v ? Math.max(2, base - y) : 0;
          const r = Math.min(4, height);
          const shape = `M${x} ${base}V${base - height + r}Q${x} ${base - height} ${x + r} ${base - height}H${x + bw - r}Q${x + bw} ${base - height} ${x + bw} ${base - height + r}V${base}Z`;
          return svg`<g class=${this.hot === i ? 'hotbar' : ''} @pointerenter=${() => (this.hot = i)} @pointerdown=${() => (this.hot = i)}>
            <rect class="hit" x=${slot * i} y=${top - 10} width=${slot} height=${base - top + 10}></rect>
            ${height ? svg`<path class=${i === n - 1 ? 'now' : 'bar'} fill=${b.partial ? 'url(#part)' : ''} style=${b.partial ? 'fill:url(#part)' : ''} d=${shape}></path>` : b.v === 0 ? svg`<rect class="bar" x=${x} y=${base - 2} width=${bw} height="2"></rect>` : svg`<text x=${X(i)} y=${base - 6} text-anchor="middle">–</text>`}
            ${(n - 1 - i) % every === 0 ? svg`<text x=${X(i)} y=${H - 4} text-anchor="middle">${dayMonth(b.t)}</text>` : nothing}
            ${i === peak && max > 0 ? svg`<text class="mark" x=${Math.min(W - 16, Math.max(16, X(i)))} y=${y - 5} text-anchor="middle">${fixed(b.v ?? 0, digits)}</text>` : nothing}
          </g>`;
        })}
        ${avg > 0 ? svg`<line class="ref" x1="0" x2=${W} y1=${Y(avg)} y2=${Y(avg)}></line>` : nothing}
      </svg>
      ${hot ? html`<div class="tip" role="status" style=${X(this.hot) > W / 2 ? `right:${Math.round(W - X(this.hot) + slot / 2)}px` : `left:${Math.round(X(this.hot) + slot / 2)}px`}>
        <b>${dayMonth(hot.t)}</b><strong style="grid-column:1/-1;text-align:start">${hot.v === null ? mt('noReads') : `${fixed(hot.v, 1)} ${this.unit}`}</strong>${hot.partial && hot.v !== null ? html`<small style="grid-column:1/-1">${mt('partDay')}</small>` : nothing}</div>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-chart': McChart;
    'mc-bars': McBars;
  }
}
