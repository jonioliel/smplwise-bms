/**
 * VIRTUAL-METER-UI-2810: what a virtual meter used, day by day. The oldest day stands at the start side of the page, as in every consumption chart. A day can be below
 * zero (a main meter less units that measured more), a day nobody read has no bar, and a day in which some of the meters are missing is drawn as a part:
 * hatched, and named in the words under the pointer. The arrow keys walk the days. The drawing takes the box it is given.
 */
import { LitElement, css, html, nothing, svg, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { chartBandX, chartLtr } from '../electricity/chart-dir';
import { fmtKwh } from '../electricity/format';
import { vt } from '../i18n/virtual-meters';
import { fixed, ticksOf } from '../meter-control/model';
import { seriesCss } from '../meter-control/styles';
import { dayMonth } from '../meter-control/when';
import type { Bar } from './model';
import { namesText } from './words';

/** A day in words: what was used, and who is not in it. */
export function dayText(b: Bar): string {
  const day = dayMonth(b.t);
  if (b.v === null) return vt('dayNone', { day });
  const who = b.who.length ? vt('without', { name: namesText(b.who, 3) }) : '';
  return who ? vt('dayWithout', { day, v: fmtKwh(b.v), who }) : vt('dayAll', { day, v: fmtKwh(b.v) });
}

@customElement('vm-bars')
export class VmBars extends LitElement {
  @property({ attribute: false }) bars: readonly Bar[] = [];
  @property() label = '';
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
        direction: ltr;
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
      text.val {
        fill: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
      }
      .grid {
        stroke: var(--sw-border);
        shape-rendering: crispEdges;
      }
      .zero {
        stroke: var(--sw-border-strong);
        shape-rendering: crispEdges;
      }
      .bar {
        fill: color-mix(in srgb, var(--sw-accent) 38%, var(--sw-surface-3));
      }
      .bar.last,
      .bar.hot {
        fill: var(--sw-accent);
      }
      .bar.part {
        fill: url(#part);
      }
      .tip {
        position: absolute;
        inset-block-start: 0;
        z-index: 2;
        max-inline-size: 60%;
        padding: 0.45rem 0.65rem;
        border-radius: var(--sw-r-sm);
        background: var(--sw-toast-bg);
        color: var(--sw-toast-text);
        font-size: var(--sw-fs-sm);
        line-height: 1.4;
        pointer-events: none;
        box-shadow: var(--sw-shadow-2);
      }
    `,
  ];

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

  private onKey(e: KeyboardEvent, ltr: boolean): void {
    const n = this.bars.length;
    const on = ltr ? 1 : -1;
    const step = { ArrowRight: on, ArrowLeft: -on, Home: -n, End: n }[e.key];
    if (step === undefined || !n) return;
    e.preventDefault();
    this.hot = Math.min(n - 1, Math.max(0, (this.hot < 0 ? n - 1 : this.hot) + step));
  }

  render(): TemplateResult {
    const { w: W, h: H, bars } = this;
    if (W < 60 || H < 40 || !bars.length) return html`<div class="box"></div>`;
    const values = bars.flatMap((b) => b.v ?? []);
    const ticks = ticksOf(Math.min(0, ...values), Math.max(0, ...values) || (values.some((v) => v < 0) ? 0 : 1), Math.max(2, Math.min(4, Math.floor(H / 48))));
    const lo = Math.min(0, ticks[0] ?? 0);
    const hi = Math.max(0, ticks.at(-1) ?? 1);
    const digits = Math.min(2, Math.max(0, ...ticks.map((t) => (String(t).split('.')[1] ?? '').length)));
    const text = ticks.map((t) => fixed(t, digits));
    const ltr = chartLtr();
    const axis = Math.max(...text.map((t) => t.length)) * 6.4 + 10;
    const [top, bottom] = [18, 20];
    const plotW = W - axis - 6;
    const plotH = H - top - bottom;
    const from = ltr ? axis : 6;
    const band = plotW / bars.length;
    const barW = Math.min(band * 0.64, 24);
    const Y = (v: number) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    const X = (i: number) => from + chartBandX(i, band, plotW, 0, ltr) + (band - barW) / 2;
    const every = Math.max(1, Math.ceil(34 / band));
    const last = bars.length - 1;
    const most = bars.reduce((m, b, i) => ((b.v ?? -Infinity) > (bars[m]?.v ?? -Infinity) ? i : m), 0);
    const at = (x: number): number => {
      const i = Math.floor((x - this.getBoundingClientRect().left - from) / band);
      return Math.min(last, Math.max(0, ltr ? i : last - i));
    };
    const hot = bars[this.hot];
    const middle = X(this.hot) + barW / 2;
    return html`<div class="box">
      <svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label=${`${this.label}. ${dayText(bars[last] as Bar)}`} data-vm-bars @pointermove=${(e: PointerEvent) => (this.hot = at(e.clientX))} @pointerdown=${(e: PointerEvent) => (this.hot = at(e.clientX))}
        @pointerleave=${() => (this.hot = -1)} @blur=${() => (this.hot = -1)} @keydown=${(e: KeyboardEvent) => this.onKey(e, ltr)}>
        <defs><pattern id="part" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--sw-warning-soft)"></rect><rect width="2" height="5" fill="var(--sw-accent)"></rect></pattern></defs>
        ${ticks.map((t, i) => svg`<line class=${t === 0 ? 'zero' : 'grid'} x1=${from} x2=${from + plotW} y1=${Y(t)} y2=${Y(t)}></line><text x=${ltr ? axis - 8 : W - axis + 8} y=${Y(t) + 4} text-anchor=${ltr ? 'end' : 'start'}>${text[i]}</text>`)}
        ${bars.map((b, i) => {
          const y = b.v ?? 0;
          const size = b.v === null ? 0 : Math.max(y ? 2 : 0, Math.abs(Y(y) - Y(0)));
          const show = b.v !== null && (i === last || i === most) && band > 14;
          return svg`<rect class="bar ${i === last ? 'last' : ''} ${i === this.hot ? 'hot' : ''} ${b.who.length ? 'part' : ''}" data-day=${dayMonth(b.t)} data-part=${b.who.length || nothing} x=${X(i)} y=${y < 0 ? Y(0) : Y(0) - size} width=${barW} height=${size} rx="3"></rect>
            ${(last - i) % every === 0 ? svg`<text x=${X(i) + barW / 2} y=${H - 5} text-anchor="middle">${dayMonth(b.t)}</text>` : nothing}
            ${show ? svg`<text class="val" x=${Math.min(W - 14, Math.max(14, X(i) + barW / 2))} y=${y < 0 ? Y(0) + size + 13 : Y(0) - size - 5} text-anchor="middle">${fixed(y, Math.abs(y) < 10 ? 1 : 0)}</text>` : nothing}`;
        })}
      </svg>
      ${hot ? html`<div class="tip" role="status" data-vm-tip style=${middle > W / 2 ? `right:${Math.round(W - middle + 14)}px` : `left:${Math.round(middle + 14)}px`}>${dayText(hot)}</div>` : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'vm-bars': VmBars;
  }
}
