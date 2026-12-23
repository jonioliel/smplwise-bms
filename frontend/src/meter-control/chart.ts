import { LitElement, html, css, svg, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { mt } from '../i18n/meter-control';
import { seriesCss } from './styles';
import { fixed, near, statsOf, ticksOf, timesOf, type Pt } from './model';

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
const TWO_DAYS = 172_800_000;

/**
 * METER-CONTROL-2780: a line chart over time. Time runs left to right in both languages (as the generator's charts and every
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
  /** The moment the arrow keys stand on, in words: read out once. The pointer's tooltip says nothing. */
  @state() private said = '';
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
      .sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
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

  /** The line the pointer walks on: the one with the most readings. */
  private get base(): readonly Pt[] {
    return this.lines.reduce<readonly Pt[]>((a, l) => (l.points.length > a.length ? l.points : a), []);
  }
  private move(clientX: number, x0: number, plotW: number): void {
    const pts = this.base;
    if (!pts.length) return;
    const at = this.from + ((clientX - this.getBoundingClientRect().left - x0) / plotW) * (this.to - this.from);
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.t - at) < Math.abs((pts[best]?.t ?? 0) - at)) best = i;
    });
    this.hot = best;
  }

  private onKey(e: KeyboardEvent): void {
    const n = this.base.length;
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (step === undefined || !n) return;
    e.preventDefault();
    this.hot = Math.min(n - 1, Math.max(0, (this.hot < 0 ? n - 1 : this.hot) + step));
    const p = this.base[this.hot] as Pt;
    this.said = `${this.when(p.t)}. ${this.lines.map((l) => `${this.lines.length > 1 ? `${l.name}: ` : ''}${this.valueAt(l, p.t)}`).join(', ')}`;
  }
  private quiet(): void {
    this.hot = -1;
    this.said = '';
  }
  private when(t: number): string {
    return `${this.to - this.from > TWO_DAYS ? `${dayMonth(t)} ` : ''}${clock(t)}`;
  }
  private valueAt(l: ChartLine, t: number): string {
    const v = near(l.points, t)?.v;
    return v == null ? mt('noRead') : `${fixed(v, this.digits)} ${this.unit}`;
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
    // a low chart keeps its lines, and only the numbers that have room for themselves
    const every = Math.max(1, Math.ceil(13 / (plotH / Math.max(1, ticks.length - 1))));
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
    const gaps = this.gapsOf(this.base.map((p) => ({ t: p.t, v: live.some((l) => near(l.points, p.t)?.v != null) ? 0 : null })));
    const ends = named && right > 20 ? this.endNames(Y, top, top + plotH) : [];
    // the lowest and the highest reading, each with its words over or under its dot
    const marks = this.marks && stats && stats.max.v - stats.min.v > 1e-6 ? [
      { p: stats.max, text: mt('maxAt', { v: F(stats.max.v) }), dy: -9 },
      { p: stats.min, text: mt('minAt', { v: F(stats.min.v) }), dy: Y(stats.min.v) + 18 > top + plotH ? -9 : 16 },
    ].map(({ p, text, dy }) => {
      const half = text.length * 3.4;
      return { x: X(p.t), y: Y(p.v), text, half, at: Math.min(left + plotW - half, Math.max(left + half, X(p.t))), line: Y(p.v) + dy };
    }) : [];
    // "no readings" stands in the middle of its gap, and above or below it where one of the two is written there
    const none = mt('noReads');
    const lineOf = (x: number) => [0.5, 0.3, 0.7, 0.15, 0.85].map((part) => top + plotH * part).find((y) => marks.every((m) => Math.abs(m.at - x) > m.half + none.length * 3.4 + 4 || Math.abs(m.line - y) > 15)) ?? top + plotH / 2;
    const hotPt = this.hot >= 0 ? this.base[this.hot] : undefined;
    const say = [this.label, ...live.map((l) => {
      const s = statsOf(l.points.map(({ t, v }) => ({ t, v })));
      const text = s ? mt('chartSay', { min: `${F(s.min.v)} ${this.unit}`, max: `${F(s.max.v)} ${this.unit}` }) : mt('noReads');
      return live.length > 1 ? `${l.name}: ${text}` : text;
    })].join('. ');
    return html`<div class="box">
      <svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label=${say} data-mc-chart
        @pointermove=${(e: PointerEvent) => this.move(e.clientX, left, plotW)} @pointerdown=${(e: PointerEvent) => this.move(e.clientX, left, plotW)}
        @pointerleave=${(e: PointerEvent) => e.pointerType !== 'touch' && this.quiet()} @blur=${() => this.quiet()} @keydown=${(e: KeyboardEvent) => this.onKey(e)}>
        <defs><pattern id="none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="7" fill="var(--sw-border-strong)"></rect></pattern></defs>
        ${ticks.map((t, i) => svg`<line class="grid" x1=${left} x2=${left + plotW} y1=${Y(t)} y2=${Y(t)}></line>${i % every ? nothing : svg`<text x=${left - 8} y=${Y(t) + 4} text-anchor="end">${tickText[i]}</text>`}`)}
        ${timesOf(this.from, this.to, plotW).map((t) => svg`<text x=${Math.min(left + plotW - 14, Math.max(left + 14, X(t)))} y=${H - 4} text-anchor="middle">${this.to - this.from <= TWO_DAYS ? clock(t) : dayMonth(t)}</text>`)}
        ${gaps.map((g) => svg`<rect x=${X(g.from)} y=${top} width=${Math.max(2, X(g.to) - X(g.from))} height=${plotH} fill="url(#none)"></rect>${X(g.to) - X(g.from) > 90 ? svg`<text class="name halo" x=${(X(g.from) + X(g.to)) / 2} y=${lineOf((X(g.from) + X(g.to)) / 2)} text-anchor="middle">${none}</text>` : nothing}`)}
        ${[...this.lines].reverse().map((l) => svg`<g class=${l.tone === 'soft' ? 'soft' : `t${l.tone}`}>
          ${runs(l.points).map((r) => svg`${this.band && l.tone !== 'soft' && r[0]?.lo !== undefined ? svg`<path class="wash" d=${`${path(r, (p) => p.hi ?? (p.v as number))}${back(r, (p) => p.lo ?? (p.v as number))}Z`}></path>` : nothing}
            ${this.small && l === first ? svg`<path class="wash" d=${`${path(r, (p) => p.v as number)}L${X(r.at(-1)?.t ?? 0)} ${Y(lo)}L${X(r[0]?.t ?? 0)} ${Y(lo)}Z`}></path>` : nothing}
            ${r.length > 1 ? svg`<path class="line" d=${path(r, (p) => p.v as number)}></path>` : svg`<circle class="dot" r="3" cx=${X(r[0]?.t ?? 0)} cy=${Y(r[0]?.v as number)}></circle>`}`)}
          ${l.tone !== 'soft' ? runs(l.points).slice(-1).map((r) => svg`<circle class="dot" r="4.5" cx=${X(r.at(-1)?.t ?? 0)} cy=${Y(r.at(-1)?.v as number)}></circle>`) : nothing}</g>`)}
        ${this.refs.map((r) => svg`<line class="ref" x1=${left} x2=${left + plotW} y1=${Y(r.v)} y2=${Y(r.v)}></line><text class="mark halo" x=${left + 6} y=${Y(r.v) - 5}>${r.label}</text>`)}
        ${marks.map((m) => svg`<g class="t1"><circle class="dot" r="4" cx=${m.x} cy=${m.y}></circle><text class="mark halo" x=${m.at} y=${m.line} text-anchor="middle">${m.text}</text></g>`)}
        ${ends.map((e) => svg`<g class="t${e.tone}">${Math.abs(e.y - e.at) > 3 ? svg`<path class="cross" d=${`M${left + plotW + 6} ${e.at}L${left + plotW + 13} ${e.y}`}></path>` : nothing}<text class="name" x=${left + plotW + 15} y=${e.y + 4}>${e.name.length > room ? `${e.name.slice(0, room - 1)}…` : e.name}</text></g>`)}
        ${hotPt ? svg`<line class="cross" x1=${X(hotPt.t)} x2=${X(hotPt.t)} y1=${top} y2=${top + plotH}></line>${this.lines.map((l) => {
          const p = near(l.points, hotPt.t);
          return p?.v == null ? nothing : svg`<g class=${l.tone === 'soft' ? 'soft' : `t${l.tone}`}><circle class="dot" r="4.5" cx=${X(p.t)} cy=${Y(p.v)}></circle></g>`;
        })}` : nothing}
      </svg>
      ${hotPt ? this.tip(hotPt, X(hotPt.t), W, F) : nothing}<span class="sr" role="status">${this.said}</span>
    </div>`;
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
    const side = x > W / 2 ? `right:${Math.round(W - x + 12)}px` : `left:${Math.round(x + 12)}px`;
    return html`<div class="tip" aria-hidden="true" style=${side} data-mc-tip>
      <b>${this.when(p.t)}</b>
      ${this.lines.map((l) => {
        const q = near(l.points, p.t);
        return html`<i class=${l.tone === 'soft' ? 'soft' : `t${l.tone}`}></i><span>${l.name}</span><strong>${this.valueAt(l, p.t)}</strong>
          ${this.band && this.lines.length === 1 && q?.lo !== undefined && q.hi !== undefined && q.hi - q.lo > 1e-6 ? html`<small>${mt('between', { a: F(q.lo), b: F(q.hi) })}</small>` : nothing}`;
      })}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mc-chart': McChart;
  }
}
