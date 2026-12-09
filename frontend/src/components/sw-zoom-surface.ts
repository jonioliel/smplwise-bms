import { LitElement, html, css } from 'lit';
import { customElement, property, state, query } from 'lit/decorators.js';
import { tr } from '../i18n/msg/components';
import {
  clampView,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_PX,
  doubleTapView,
  dragView,
  DRAG_SLOP_PX,
  isZoomed,
  keyView,
  minimapJump,
  minimapRect,
  wheelZoom,
  zoomAt,
  zoomCentre,
  zoomLabel,
  zoomTransform,
  ZOOM_IDENTITY,
  type ZoomView,
} from './player-zoom';

/** the hint that a wheel without Ctrl does not zoom stays this long */
const HINT_MS = 1500;
/** the mini-map's picture is redrawn from the live video this often while zoomed (a thumbnail, not a second stream) */
const THUMB_MS = 500;

/**
 * PLAYER-HA2612-2590 (owner decisions 08.12: 1 the mini-map on the picture, only while zoomed; 6 at most x6): DIGITAL zoom of whatever is
 * slotted (the player's <video> and poster, the demo scene) - pinch, double click / double tap, Ctrl + wheel (a wheel without Ctrl shows a
 * short hint and leaves the page alone), drag to pan with edge resistance, a press in the mini-map jumps there, and the keyboard while the
 * picture has the focus (+ / - / 0 / Escape / arrows). Only the browser's picture is magnified: the camera never moves, nothing is written.
 *
 * The mini-map shows the whole picture: the `map` slot when the host gives one (the demo scene), else a thumbnail drawn from `thumb` (the
 * live <video> or the poster) twice a second while zoomed. Video geometry is never mirrored by RTL (the box is `direction: ltr`); only the
 * mini-map's corner follows the page (inline-end).
 *
 * Events: `zoom-change` { z } (bubbles, composed) whenever the level changes - the camera screen's zoom group shows it.
 */
@customElement('sw-zoom-surface')
export class SwZoomSurface extends LitElement {
  /** the picture this surface magnifies, for the mini-map's thumbnail (a <video> or an <img>) */
  @property({ attribute: false }) thumb: HTMLVideoElement | HTMLImageElement | null = null;
  /** the picture's accessible name; the zoom keys are added to it */
  @property() label = '';
  @state() private view: ZoomView = { ...ZOOM_IDENTITY };
  @state() private hint = false;
  /** the next paint moves without the transition (a drag, a pinch, the wheel) */
  @state() private instant = true;
  @state() private grabbing = false;
  @query('.box') private box!: HTMLDivElement;
  @query('canvas') private canvas?: HTMLCanvasElement;

  private pts = new Map<number, [number, number]>();
  private drag: { x: number; y: number; start: ZoomView; moved: boolean } | null = null;
  private pinch: { d: number; start: ZoomView } | null = null;
  private lastTap = 0;
  private lastPt: [number, number] = [0, 0];
  private hintTimer = 0;
  private thumbTimer = 0;
  private mapDrag = false;
  private hasMapSlot = false;

  static styles = css`
    :host {
      position: absolute;
      inset: 0;
      display: block;
      overflow: hidden;
      /* video and map geometry are never mirrored by RTL */
      direction: ltr;
    }
    .box {
      position: absolute;
      inset: 0;
      overflow: hidden;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      outline: none;
    }
    .box:focus-visible {
      box-shadow: inset 0 0 0 var(--sw-focus-w) var(--sw-on-video);
    }
    .box.zoomed {
      cursor: grab;
    }
    .box.zoomed.grabbing {
      cursor: grabbing;
    }
    .pic {
      position: absolute;
      inset: 0;
      transform-origin: 0 0;
      will-change: transform;
      transition: transform 260ms var(--sw-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }
    .pic.instant {
      transition: none;
    }
    /* the mini-map: on the picture, at the inline-end bottom corner, only while zoomed (owner decision 1).
       PLAYER-MINIMAP-2600: .minimap is the press area - square, unclipped, with the finger-sized margin of ::before - and .face inside it
       is the drawn, rounded map. The rounded clip used to sit on the press area itself: a press in a corner (outside the 12 px curve)
       fell through to whatever lay under it (the <video>, the demo's time stamp), and the margin was clipped away. */
    .minimap {
      position: absolute;
      inset-block-end: var(--sw-s-2);
      right: var(--sw-s-2);
      inline-size: calc(var(--sw-s-1) * 33);
      aspect-ratio: 16 / 9;
      opacity: 0;
      transform: scale(0.94);
      transform-origin: 100% 100%;
      transition: opacity 180ms ease, transform 180ms var(--sw-ease-out, ease);
      pointer-events: none;
      touch-action: none;
      cursor: pointer;
      z-index: 1;
    }
    :host([page-rtl]) .minimap {
      right: auto;
      left: var(--sw-s-2);
      transform-origin: 0 100%;
    }
    /* the entrance moves only (its own transition has no opacity: the zoom level it holds never fades in); the exit fades */
    .minimap.show {
      opacity: 1;
      transform: none;
      transition: transform 180ms var(--sw-ease-out, ease);
      pointer-events: auto;
    }
    /* a finger-sized area around the small map (a press there goes to the nearest edge) */
    .minimap::before {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--sw-s-1h));
    }
    .minimap .face {
      position: absolute;
      inset: 0;
      border-radius: var(--sw-r-sm);
      overflow: hidden;
      background: var(--sw-video-bg);
      box-shadow: 0 0 0 calc(var(--sw-s-1) * 0.25) color-mix(in srgb, var(--sw-on-video) 55%, transparent), 0 var(--sw-s-1h) var(--sw-s-4) color-mix(in srgb, var(--sw-video-shadow-ink) 50%, transparent);
      pointer-events: none;
    }
    .minimap canvas,
    .minimap ::slotted(*) {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      display: block;
      opacity: 0.72;
      pointer-events: none;
    }
    .minimap .view {
      position: absolute;
      border: calc(var(--sw-s-1) * 0.5) solid var(--sw-on-video);
      border-radius: calc(var(--sw-s-1) * 0.75);
      box-shadow: 0 0 0 calc(var(--sw-s-1) * 249.75) color-mix(in srgb, var(--sw-video-shadow-ink) 38%, transparent);
      pointer-events: none;
    }
    .minimap .zl {
      position: absolute;
      left: calc(var(--sw-s-1) * 1.25);
      top: var(--sw-s-1);
      font-size: calc(var(--sw-s-1) * 2.625);
      font-weight: 700;
      color: var(--sw-on-video);
      text-shadow: 0 calc(var(--sw-s-1) * 0.25) calc(var(--sw-s-1) * 0.5) var(--sw-video-shadow-ink);
      pointer-events: none;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 37.4375em) {
      .minimap {
        inline-size: calc(var(--sw-s-1) * 26);
      }
    }
    .zhint {
      position: absolute;
      inset-block-start: 50%;
      left: 50%;
      translate: -50% -50%;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-pill);
      padding: var(--sw-s-2) var(--sw-s-4);
      font-size: var(--sw-fs-sm);
      font-weight: 600;
      opacity: 0;
      transition: opacity 200ms ease;
      pointer-events: none;
      white-space: nowrap;
      z-index: 1;
    }
    /* the hint text appears at once and fades only on its way out */
    .zhint.show {
      opacity: 1;
      transition: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .pic,
      .minimap,
      .minimap.show,
      .zhint {
        transition: none;
      }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.toggleAttribute('page-rtl', (document.documentElement.getAttribute('dir') || document.dir) === 'rtl');
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.hintTimer);
    this.stopThumb();
  }

  protected firstUpdated() {
    // passive: false - Ctrl + wheel must not also zoom the whole page
    this.box.addEventListener('wheel', this.onWheel, { passive: false });
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('view') || changed.has('thumb')) {
      if (isZoomed(this.view) && !this.hasMapSlot && this.thumb) this.startThumb();
      else this.stopThumb();
    }
  }

  // ------------------------------------------------------------------ public API

  /** The level now (1..6). */
  get level(): number {
    return this.view.z;
  }

  /** The zoom group's + / - (a factor around the middle), animated. */
  zoomBy(factor: number) {
    const [w, h] = this.size();
    this.apply(zoomCentre(this.view, this.view.z * factor, w, h), true);
  }

  /** Back to the whole picture. */
  reset(animate = true) {
    const [w, h] = this.size();
    this.apply(zoomCentre(this.view, 1, w, h), animate);
  }

  // ------------------------------------------------------------------ internals

  private size(): [number, number] {
    const b = this.box;
    return [b?.clientWidth || 1, b?.clientHeight || 1];
  }

  /** The CSS-px point of the box under a pointer (the box may be scaled by an ancestor). */
  private point(e: { clientX: number; clientY: number }): [number, number] {
    const r = this.box.getBoundingClientRect();
    const [w, h] = this.size();
    return [((e.clientX - r.left) / (r.width || 1)) * w, ((e.clientY - r.top) / (r.height || 1)) * h];
  }

  private scale(): number {
    const r = this.box.getBoundingClientRect();
    return (r.width || 1) / (this.box.clientWidth || 1);
  }

  private apply(v: ZoomView, animate: boolean) {
    const before = this.view.z;
    this.instant = !animate;
    this.view = v;
    if (Math.abs(before - v.z) > 1e-6) this.dispatchEvent(new CustomEvent('zoom-change', { detail: { z: v.z }, bubbles: true, composed: true }));
  }

  private onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) {
      this.hint = true;
      window.clearTimeout(this.hintTimer);
      this.hintTimer = window.setTimeout(() => (this.hint = false), HINT_MS);
      return; // the page keeps its own scrolling
    }
    e.preventDefault();
    const [x, y] = this.point(e);
    const [w, h] = this.size();
    this.apply(zoomAt(this.view, x, y, wheelZoom(this.view.z, e.deltaY), w, h), false);
  };

  private onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      this.box.setPointerCapture(e.pointerId);
    } catch {
      /* a synthetic pointer */
    }
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, start: { ...this.view } };
      this.drag = null;
    } else if (this.pts.size === 1) {
      this.drag = { x: e.clientX, y: e.clientY, start: { ...this.view }, moved: false };
    }
  };

  private onMove = (e: PointerEvent) => {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    const [w, h] = this.size();
    if (this.pinch && this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      const [mx, my] = this.point({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
      this.apply(zoomAt(this.view, mx, my, (this.pinch.start.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / this.pinch.d, w, h), false);
      return;
    }
    const d = this.drag;
    if (!d) return;
    const k = this.scale();
    const dx = (e.clientX - d.x) / k;
    const dy = (e.clientY - d.y) / k;
    if (Math.abs(dx) + Math.abs(dy) > DRAG_SLOP_PX) d.moved = true;
    if (d.moved && isZoomed(d.start)) {
      this.grabbing = true;
      this.apply(dragView(d.start, dx, dy, w, h), false);
    }
  };

  private onUp = (e: PointerEvent) => {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.delete(e.pointerId);
    this.grabbing = false;
    const [w, h] = this.size();
    if (this.pinch) {
      if (this.pts.size < 2) {
        this.pinch = null;
        this.drag = null;
        this.lastTap = 0;
      }
      return;
    }
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.moved) {
      this.apply(clampView(this.view, w, h), true); // past the edge: springs back
      return;
    }
    if (e.type === 'pointercancel') return;
    const now = performance.now();
    const p = this.point(e);
    if (now - this.lastTap < DOUBLE_TAP_MS && Math.hypot(p[0] - this.lastPt[0], p[1] - this.lastPt[1]) < DOUBLE_TAP_PX) {
      this.lastTap = 0;
      this.apply(doubleTapView(this.view, p[0], p[1], w, h), true);
    } else {
      this.lastTap = now;
      this.lastPt = p;
    }
  };

  private onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const [w, h] = this.size();
    const v = keyView(e.key, this.view, w, h);
    if (!v) return;
    e.preventDefault();
    e.stopPropagation();
    this.apply(v, false);
  };

  private mapGo(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const [w, h] = this.size();
    this.apply(minimapJump(this.view, (e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.height || 1), w, h), false);
  }

  private onMapDown = (e: PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* a synthetic pointer */
    }
    this.mapDrag = true;
    this.mapGo(e);
  };

  private onMapMove = (e: PointerEvent) => {
    if (this.mapDrag) this.mapGo(e);
  };

  private onMapUp = () => {
    this.mapDrag = false;
  };

  private onMapSlot = (e: Event) => {
    this.hasMapSlot = (e.target as HTMLSlotElement).assignedElements().length > 0;
    this.requestUpdate();
  };

  private startThumb() {
    if (this.thumbTimer) return;
    this.drawThumb();
    this.thumbTimer = window.setInterval(() => this.drawThumb(), THUMB_MS);
  }

  private stopThumb() {
    window.clearInterval(this.thumbTimer);
    this.thumbTimer = 0;
  }

  private drawThumb() {
    const c = this.canvas;
    const src = this.thumb;
    if (!c || !src || document.hidden) return;
    const ready = src instanceof HTMLVideoElement ? src.readyState >= 2 && src.videoWidth > 0 : src.complete && src.naturalWidth > 0;
    if (!ready) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    try {
      ctx.drawImage(src, 0, 0, c.width, c.height);
    } catch {
      /* a picture the canvas cannot take (not decoded yet): the next tick */
    }
  }

  render() {
    const zoomed = isZoomed(this.view);
    const [w, h] = this.size();
    const r = minimapRect(this.view, w, h);
    const name = `${this.label ? `${this.label}. ` : ''}${tr('הגדלה: לחיצה כפולה, Ctrl וגלגלת, או המקשים פלוס ומינוס')}`;
    return html`<div
        class="box ${zoomed ? 'zoomed' : ''} ${this.grabbing ? 'grabbing' : ''}"
        tabindex="0"
        role="group"
        aria-label=${name}
        data-zoom-box
        data-zoom=${this.view.z.toFixed(2)}
        @pointerdown=${this.onDown}
        @pointermove=${this.onMove}
        @pointerup=${this.onUp}
        @pointercancel=${this.onUp}
        @keydown=${this.onKey}
      >
        <div class="pic ${this.instant ? 'instant' : ''}" style="transform:${zoomTransform(this.view)}" data-zoom-pic><slot></slot></div>
      </div>
      <div
        class="minimap ${zoomed ? 'show' : ''}"
        data-minimap
        aria-hidden="true"
        @pointerdown=${this.onMapDown}
        @pointermove=${this.onMapMove}
        @pointerup=${this.onMapUp}
        @pointercancel=${this.onMapUp}
      >
<div class="face">
          <slot name="map" @slotchange=${this.onMapSlot}><canvas width="160" height="90"></canvas></slot>
          <span class="view" data-minimap-view style="left:${r.left}%;top:${r.top}%;width:${r.width}%;height:${r.height}%"></span>
          <span class="zl">${zoomLabel(this.view.z)}</span>
        </div>
      </div>
      <div class="zhint ${this.hint ? 'show' : ''}" data-zoom-hint aria-hidden=${this.hint ? 'false' : 'true'}>${tr('להגדלה: Ctrl + גלגלת, או לחיצה כפולה')}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-zoom-surface': SwZoomSurface;
  }
}
