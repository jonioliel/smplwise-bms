import { LitElement, html, css } from 'lit';
import { customElement, property, state, query } from 'lit/decorators.js';
import './sw-icon';
import { setTopLayer } from './top-layer';
import { deepFocusables } from './sw-drawer';
import { coversCalls } from './call-cover';
import { NO_TRAP, deepActive, focusWithin, holdsTab, syncLayer, takesEscape, trapTab } from './modal-stack';
import { tr } from '../i18n/msg/components';

/** at or below this width the panel rises from the bottom as a sheet */
const SHEET_MAX = 599;
const GAP = 8;

/**
 * PLAYER-HA2612-2590 (owner decision 2, 08.12): the camera player's explanation panels ("how the video arrives", "the screen stays on") -
 * an OPAQUE panel opened by a click or a tap (no hover hint). On a desktop or tablet it opens next to the control that opened it (below it,
 * or above when there is no room; aligned to its inline-start side in RTL, its inline-end side in LTR), on a phone it rises from the bottom
 * over a dim backdrop. It lives in the browser's top layer (components/top-layer.ts), so a camera tile's clipped corner does not cut it.
 *
 * Escape, the close button, a press outside it (or on the backdrop) close it - `pop-close` - and the focus goes back to the anchor. The
 * focus moves into the panel when it opens. Motion: a short fade and scale (the sheet: a slide), none under reduced motion.
 *
 * RELEASE-2600-ALL (2.59 runner-prep follow-up): a layer of the shared modal stack (components/modal-stack.ts) while open. Escape closes
 * it only while it is the top layer (a dialog opened above it closes first); the phone sheet (aria-modal) keeps Tab / Shift+Tab inside
 * itself while it holds the trap; the card beside its anchor on a wide screen is non-modal and never traps Tab (NO_TRAP).
 */
@customElement('sw-player-pop')
export class SwPlayerPop extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false }) anchor: HTMLElement | null = null;
  @property() heading = '';
  @state() private sheet = false;
  @state() private pos = { left: 0, top: 0, up: false, rtl: true };
  @state() private entered = false;
  @query('.layer') private layer?: HTMLElement;
  @query('.pop') private pop?: HTMLElement;
  @query('.x') private closeBtn?: HTMLButtonElement;

  static styles = css`
    :host {
      display: contents;
    }
    .layer {
      /* the top layer's own [popover] look back to nothing (inset 0 / margin auto / border / Canvas colours) */
      position: fixed;
      inset: 0;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      inline-size: 100vw;
      block-size: 100dvh;
      max-inline-size: none;
      max-block-size: none;
      overflow: visible;
      pointer-events: none;
      z-index: 60;
      color: var(--sw-text);
    }
    /* closed: hidden in both cases (the Popover API hides a closed popover by itself; without the API the [hidden] rule does) */
    .layer[hidden] {
      display: none;
    }
    .scrim {
      position: absolute;
      inset: 0;
      background: var(--sw-overlay);
      pointer-events: auto;
      opacity: 0;
      transition: opacity 200ms ease;
    }
    .entered .scrim {
      opacity: 1;
    }
    .pop {
      position: absolute;
      box-sizing: border-box;
      inline-size: min(calc(var(--sw-s-1) * 80), calc(100vw - var(--sw-s-4)));
      max-block-size: calc(100dvh - var(--sw-s-4));
      overflow: auto;
      overscroll-behavior: contain;
      background: var(--sw-menu-surface);
      color: var(--sw-text);
      border: calc(var(--sw-s-1) * 0.25) solid var(--sw-menu-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-3);
      padding: var(--sw-s-4);
      display: grid;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-md);
      line-height: 1.45;
      pointer-events: auto;
      opacity: 0;
      transform: scale(0.96);
      transition: opacity 160ms ease, transform 180ms var(--sw-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }
    .entered .pop {
      opacity: 1;
      transform: none;
    }
    .sheet .pop {
      inset-inline: 0;
      inset-block-end: 0;
      inline-size: 100%;
      max-block-size: min(86dvh, calc(100dvh - var(--sw-fire-room)));
      border-radius: var(--sw-r-xl) var(--sw-r-xl) 0 0;
      border-block-end: 0;
      padding-block-end: calc(var(--sw-s-4) + env(safe-area-inset-bottom, 0rem));
      transform: translateY(var(--sw-s-6));
    }
    .sheet.entered .pop {
      transform: none;
    }
    .hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold, 700);
      color: var(--sw-heading);
      letter-spacing: calc(var(--sw-s-1) * -0.05);
    }
    .x {
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      margin: calc(var(--sw-s-1) * -2.5);
      margin-inline-start: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--sw-text-2);
      display: grid;
      place-items: center;
      cursor: pointer;
      flex: none;
    }
    @media (hover: hover) and (pointer: fine) {
      .x:hover {
        background: var(--sw-surface-2);
      }
    }
    .x:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-s-1) * -0.5);
    }
    @media (prefers-reduced-motion: reduce) {
      .scrim,
      .pop {
        transition: none;
      }
    }
  `;

  disconnectedCallback() {
    super.disconnectedCallback();
    this.unlisten();
    coversCalls(this, null);
    syncLayer(this, false);
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('open') && this.open) {
      this.sheet = window.innerWidth <= SHEET_MAX;
      this.entered = false;
    }
  }

  protected updated(changed: Map<string, unknown>) {
    if (!changed.has('open')) return;
    syncLayer(this, this.open, this.sheet ? {} : NO_TRAP);
    if (this.open) {
      setTopLayer(this.layer, true);
      const pop = this.pop;
      if (pop) coversCalls(this, () => [pop, null]); // CALL-OVER-DRAWER-2820
      this.place();
      this.listen();
      requestAnimationFrame(() => {
        this.entered = true;
        this.closeBtn?.focus({ preventScroll: true });
      });
    } else {
      this.unlisten();
      coversCalls(this, null);
      setTopLayer(this.layer, false);
    }
  }

  /** Next to the anchor (desktop / tablet): below it, or above when it does not fit; kept 8 px inside the window. */
  private place() {
    if (this.sheet || !this.anchor || !this.pop) return;
    const b = this.anchor.getBoundingClientRect();
    const w = this.pop.offsetWidth;
    const h = this.pop.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rtl = getComputedStyle(this.anchor).direction === 'rtl';
    let left = rtl ? b.left : b.right - w;
    left = Math.max(GAP, Math.min(left, vw - w - GAP));
    let top = b.bottom + GAP;
    let up = false;
    if (top + h > vh - GAP && b.top - GAP - h >= GAP) {
      top = b.top - GAP - h;
      up = true;
    }
    top = Math.max(GAP, Math.min(top, vh - h - GAP));
    this.pos = { left, top, up, rtl };
  }

  private listen() {
    document.addEventListener('keydown', this.onKey, true);
    document.addEventListener('pointerdown', this.onOutside, true);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('scroll', this.onResize, true);
  }

  private unlisten() {
    document.removeEventListener('keydown', this.onKey, true);
    document.removeEventListener('pointerdown', this.onOutside, true);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('scroll', this.onResize, true);
  }

  private onResize = () => {
    if (this.open) this.place();
  };

  private onKey = (e: KeyboardEvent) => {
    if (!this.open) return;
    if (e.key === 'Escape') {
      if (!takesEscape(this, e)) return; // a layer opened above this panel takes the key
      e.preventDefault();
      e.stopPropagation();
      this.close(true);
      return;
    }
    // the phone sheet is modal: Tab / Shift+Tab wrap inside it (through its shadow root and the slotted explanation). "Inside" walks
    // the shadow roots (REVIEW-2600B finding 5): the slotted sw-arrival-panel keeps its buttons in its own shadow root, which neither
    // `pop.contains` nor `this.contains` sees, so every Tab from its first action used to jump back to the close button
    if (e.key === 'Tab' && this.sheet && this.pop && holdsTab(this)) {
      trapTab(e, deepFocusables(this.pop), deepActive(), focusWithin(this));
    }
  };

  /** A press outside the panel and outside its anchor closes it (the anchor toggles by itself). */
  private onOutside = (e: PointerEvent) => {
    const path = e.composedPath();
    if ((this.pop && path.includes(this.pop)) || (this.anchor && path.includes(this.anchor))) return;
    this.close(false);
  };

  close(refocus: boolean) {
    if (!this.open) return;
    const inside = this.matches(':focus-within') || (this.shadowRoot?.activeElement ?? null) !== null;
    this.dispatchEvent(new CustomEvent('pop-close'));
    if (refocus || inside) this.anchor?.focus({ preventScroll: true });
  }

  render() {
    const p = this.pos;
    const style = this.sheet ? '' : `left:${p.left}px;top:${p.top}px;transform-origin:${p.rtl ? '0%' : '100%'} ${p.up ? '100%' : '0%'}`;
    return html`<div class="layer ${this.sheet ? 'sheet' : ''} ${this.entered ? 'entered' : ''}" popover="manual" ?hidden=${!this.open} data-player-pop>
      ${this.sheet ? html`<div class="scrim" data-pop-scrim @click=${() => this.close(true)}></div>` : ''}
      <div class="pop" role="dialog" aria-modal=${this.sheet ? 'true' : 'false'} aria-label=${this.heading} style=${style}>
        <div class="hd">
          <h3>${this.heading}</h3>
          <button type="button" class="x" data-pop-close aria-label=${tr('סגור')} @click=${() => this.close(true)}><sw-icon name="close" size=${18}></sw-icon></button>
        </div>
        <slot></slot>
      </div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-player-pop': SwPlayerPop;
  }
}
