import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-button';
import { t } from '../i18n/he';
import { lockScrollChain } from './scroll-lock';
import { coversCalls } from './call-cover';
import { deepActive, isTopLayer, pushLayer, removeLayer, restoreFocus, takesEscape } from './modal-stack';

// FIX-FE4-2572 (FE4-07): a disclosure's summary, an editable region and media with controls are Tab stops too (the modal trap skipped them)
const FOCUSABLE = 'button, a[href], input, select, textarea, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** The focusable elements under `root` in composed (visual) order: into shadow roots and through slots. */
export function deepFocusables(root: Node): HTMLElement[] {
  const out: HTMLElement[] = [];
  const visit = (n: Node) => {
    if (!(n instanceof HTMLElement) && !(n instanceof ShadowRoot) && !(n instanceof DocumentFragment)) return;
    if (n instanceof HTMLElement) {
      if (n.hasAttribute('inert') || n.getAttribute('aria-hidden') === 'true' || n.hidden) return;
      if (n instanceof HTMLSlotElement) {
        for (const a of n.assignedElements({ flatten: true })) visit(a);
        return;
      }
      if (n.matches(FOCUSABLE) && n.getAttribute('tabindex') !== '-1' && !(n as HTMLButtonElement).disabled && n.getClientRects().length) out.push(n);
      if (n.shadowRoot) {
        visit(n.shadowRoot);
        return;
      }
    }
    for (const c of Array.from(n.childNodes)) visit(c);
  };
  visit(root);
  return out;
}

/**
 * The system's ONE drawer (DIALOG-DRAWER-ONE-2439, owner round 33 Q-DES-8B): a side panel that always opens from the inline start
 * (the right edge in Hebrew), opaque, with the title and the close button on top and the actions on the bottom.
 *
 * Without `modal` it is the context panel beside a map: no scrim, a partial bottom sheet on phones - it never covers the whole
 * map, so spatial context stays visible.
 *
 * `modal` (owner 2026-09-29, the overview tiles' panel): the same side panel / bottom sheet as a MODAL dialog in the top
 * layer (`<dialog>.showModal()`): the page behind is inert, focus moves in and is trapped (Tab / Shift+Tab wrap inside
 * the panel, through shadow roots and slots), Escape and a press on the dimmed backdrop close it, and focus returns to
 * the control that opened it. Content that opens its own dialog (a confirmation) must render it inside the drawer,
 * since everything outside the top layer is inert. No transform on the open panel (a transform would become the
 * containing block of a nested fixed confirmation dialog).
 *
 * TKUI1 (2.6.0): slot `sub` (a rich second header line under the title), slot `strip` (a fixed band between the header and the
 * scrolling body - the request's status block and tabs, so the body stays the ONE scroll container), parts `title` / `strip` / `body`,
 * and the phone sheet's height vars `--sw-drawer-sheet-h` / `--sw-drawer-sheet-max-h` (default auto / 88dvh). An element marked
 * `data-nested-open` inside the drawer (an open menu) keeps Escape for itself, like an open confirmation.
 *
 * POLISH4-WP1 (ACCESS-POLISH-2331 proposal): slot `footer-end` - the footer's far end (a destructive "מחק", "בטל הרשאה"). A slotted
 * footer container is a flex item, so `margin-inline-start: auto` inside it did nothing and every drawer pushed its end action its
 * own way; this slot sits at the far end of the footer row, after the `footer` actions. Opt-in: a drawer that slots nothing there
 * draws exactly as before.
 */
@customElement('sw-drawer')
export class SwDrawer extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property() heading = '';
  @property() subheading = '';
  @property({ type: Boolean, reflect: true }) modal = false;
  private opener: HTMLElement | null = null;
  @state() private hasFooter = false;
  @state() private hasFooterEnd = false;
  @state() private hasStrip = false;
  /** review M3: a press that STARTED on the backdrop - a drag from inside the panel ending outside never closes it. */
  private downOnBackdrop = false;
  /** review M2: the release of the scroll lock behind a modal drawer while it is open (components/scroll-lock.ts). */
  private releaseScroll: (() => void) | null = null;

  static styles = css`
    :host {
      display: contents;
    }
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8B a): ONE drawer for the whole system. It always opens from the same side - the
       inline start (the right edge in Hebrew, where the shared drawer has always opened) - at a fixed width; an opaque surface with no
       blur (the floating-layer pair --sw-menu-surface / --sw-menu-border: opaque in every skin, the solid twin inside a glass host);
       the title and the round close button stay on top, the actions stay on the bottom behind a hairline, only the middle scrolls.
       On a phone the modal drawer rises from the bottom to the full screen. */
    .panel {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: min(var(--sw-drawer-w), 100%);
      box-sizing: border-box;
      color: var(--sw-text);
      background: var(--sw-menu-surface);
      border: 0;
      border-inline-end: 1px solid var(--sw-menu-border);
      box-shadow: var(--sw-shadow-3);
      display: flex;
      flex-direction: column;
      z-index: var(--sw-z-drawer);
    }
    /* review G: closed, the side panel is not laid out at all - an off-screen absolute box still counts toward the
       scrollable overflow of the page around it */
    :host(:not([open])) aside.panel {
      display: none;
    }
    /* the entrance: the panel is revealed from its own edge on the drawer curve (apple-design: a surface enters along the edge it is
       attached to). A mask reveal (see the keyframes: a clip-path would also cut hit-testing), not a transform: the panel never leaves its
       resting place - nothing is ever outside the viewport, a measurement taken mid-way is already the final one, and the panel never
       carries a transform (which would become the containing block of a fixed element inside it). One-shot keyframes (an entrance is
       never reversed; there is no exit animation), not filled forwards: the resting panel has no clip and keeps its shadow.
       Durations are tokens, so reduced motion (css.ts) shows it in place. */
    /* DIALOG-DRAWER-ONE-2439 r2: a MASK reveal, not clip-path - a clip-path also cuts the clipped part out of hit-testing, so a press on
       the panel while it was still entering fell through (on a phone sheet it reached the page or the backdrop) and a drag started there
       was lost. A mask hides the same part while the panel keeps receiving every press at its resting place. The mask lives only in the
       keyframes: the resting panel carries no mask (a mask would cut its shadow). */
    @keyframes drawer-in-rtl {
      from {
        mask-image: var(--sw-mask-solid);
        mask-repeat: no-repeat;
        mask-position: right;
        mask-size: 0% 100%;
      }
      to {
        mask-image: var(--sw-mask-solid);
        mask-repeat: no-repeat;
        mask-position: right;
        mask-size: 100% 100%;
      }
    }
    @keyframes drawer-in-ltr {
      from {
        mask-image: var(--sw-mask-solid);
        mask-repeat: no-repeat;
        mask-position: left;
        mask-size: 0% 100%;
      }
      to {
        mask-image: var(--sw-mask-solid);
        mask-repeat: no-repeat;
        mask-position: left;
        mask-size: 100% 100%;
      }
    }
    @keyframes sheet-rise {
      from {
        mask-image: var(--sw-mask-solid);
        mask-repeat: no-repeat;
        mask-position: bottom;
        mask-size: 100% 0%;
      }
      to {
        mask-image: var(--sw-mask-solid);
        mask-repeat: no-repeat;
        mask-position: bottom;
        mask-size: 100% 100%;
      }
    }
    aside.panel,
    dialog.panel {
      animation: drawer-in-rtl var(--sw-t-med) var(--sw-ease-drawer) backwards;
    }
    aside.panel:dir(ltr),
    dialog.panel:dir(ltr) {
      animation-name: drawer-in-ltr;
    }
    header {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 16px 18px 10px;
    }
    .titles {
      flex: 1;
      min-inline-size: 0;
    }
    /* an optional header action (the player panel's power button) sits between the title and the close button, and comes AFTER it in
       the focus order: the first focus on open is the close button, never an action */
    header sw-button[data-drawer-close] {
      order: 2;
    }
    ::slotted([slot='action']) {
      order: 1;
      align-self: center;
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.3;
      color: var(--sw-heading);
      letter-spacing: -0.01em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sub {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
    }
    /* TKUI1: a fixed band between the header and the scrolling body (the request's status block and tabs); empty = no room taken */
    .strip {
      flex: none;
      min-inline-size: 0;
    }
    .body {
      flex: 1;
      min-block-size: 0;
      overflow: auto;
      overscroll-behavior: contain;
      padding: 2px 18px 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    /* under a strip (tabs, a status block) the body keeps its own top room */
    .strip.on + .body {
      padding-block-start: 14px;
    }
    footer {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 18px 16px;
      border-block-start: 1px solid var(--sw-menu-border);
      flex-wrap: wrap;
    }
    footer[hidden] {
      display: none;
    }
    /* the far end of the footer row (slot footer-end); it wraps under the actions as a whole on a narrow panel */
    footer .fend {
      display: flex;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      margin-inline-start: auto;
    }
    footer .fend[hidden] {
      display: none;
    }
    .grip {
      display: none;
    }
    /* phone, NOT modal: the context panel beside a map stays a partial sheet (it must never cover the whole map) */
    @media (max-width: 767px) {
      aside.panel {
        inset: auto 0 0 0;
        inline-size: 100%;
        max-block-size: 62dvh;
        border-inline-end: 0;
        border-block-start: 1px solid var(--sw-menu-border);
        border-start-start-radius: var(--sw-r-lg);
        border-start-end-radius: var(--sw-r-lg);
      }
      aside.panel .grip {
        display: block;
        flex: none;
        inline-size: 40px;
        block-size: 4px;
        border-radius: 2px;
        background: var(--sw-border-strong);
        margin: var(--sw-s-2) auto 0;
      }
      aside.panel,
      aside.panel:dir(ltr),
      dialog.panel,
      dialog.panel:dir(ltr) {
        animation-name: sheet-rise;
      }
    }

    /* ---- modal: a <dialog> in the top layer ---- */
    dialog.panel {
      position: fixed;
      margin: 0;
      padding: 0;
      max-inline-size: none;
      max-block-size: none;
      /* FIRE-BAR-ON-TOP-2850: while the red fire bar is over this window, the window stands below it (0 with no bar) */
      inset-block: var(--sw-fire-room) 0;
      inset-inline-start: 0;
      inset-inline-end: auto;
      block-size: calc(100dvh - var(--sw-fire-room));
      inline-size: min(var(--sw-drawer-modal-w, 480px), 100vw);
      overflow: hidden;
      overscroll-behavior: contain;
    }
    dialog.panel:not([open]) {
      display: none;
    }
    dialog.panel::backdrop {
      background: var(--sw-overlay);
      opacity: 1;
      transition: opacity var(--sw-t-slow) var(--sw-ease);
    }
    @starting-style {
      dialog.panel[open]::backdrop {
        opacity: 0;
      }
    }
    .trap {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    @media (max-width: 767px) {
      dialog.panel {
        /* WINDOW-OVER-CALL-2820: while the card of a call is in this sheet, the sheet stands on the card (0 with no card in it) */
        inset-block: auto var(--sw-call-room);
        inset-inline: 0;
        inline-size: 100%;
        /* the full screen (Q-DES-8B); TKUI1: a host may still ask for a shorter sheet through the two vars */
        block-size: var(--sw-drawer-sheet-h, 100dvh);
        max-block-size: min(var(--sw-drawer-sheet-max-h, 100dvh), calc(100dvh - var(--sw-call-room) - var(--sw-fire-room)));
        border-inline-end: 0;
      }
      dialog.panel header {
        padding-block-start: max(16px, env(safe-area-inset-top, 0px));
      }
      dialog.panel .body {
        padding-block-end: max(14px, env(safe-area-inset-bottom, 0px));
      }
      dialog.panel footer {
        padding-block-end: max(16px, env(safe-area-inset-bottom, 0px));
      }
    }
  `;

  private close() {
    this.open = false;
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private get dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  protected updated(changed: PropertyValues<this>) {
    if (!this.modal || !changed.has('open')) return;
    const dlg = this.dialog;
    if (!dlg) return;
    if (this.open && !dlg.open) {
      this.opener = deepActive();
      try {
        dlg.showModal();
      } catch {
        dlg.setAttribute('open', '');
      }
      this.lockScroll();
      coversCalls(this, () => [dlg, dlg.querySelector(':scope > .trap:last-of-type')]); // CALL-OVER-DRAWER-2820: before the end of the Tab ring
      pushLayer(this); // CR-MODAL-STACK-2441: the modal drawer is a layer of the shared stack while it is open
      // Escape is caught at the document (capture), wherever focus is - even outside the <dialog> after a re-render
      document.addEventListener('keydown', this.onKeyCapture, true);
      requestAnimationFrame(() => this.focusEdge('start'));
    } else if (!this.open && dlg.open) {
      coversCalls(this, null);
      dlg.close();
      this.unlockScroll();
      removeLayer(this);
      document.removeEventListener('keydown', this.onKeyCapture, true);
      const back = this.opener;
      this.opener = null;
      restoreFocus(back, true);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    coversCalls(this, null);
    if (this.dialog?.open) this.dialog.close();
    this.unlockScroll();
    removeLayer(this);
    document.removeEventListener('keydown', this.onKeyCapture, true);
  }

  /** Every scrolling ancestor (through shadow roots) stops scrolling while the modal drawer is open: a wheel or a
   * touch over the dimmed page never moves the screen behind (review M2) - and the page behind never moves either (UIJANK-293:
   * the shared lock keeps a classic scrollbar's gutter). */
  private lockScroll() {
    this.unlockScroll();
    this.releaseScroll = lockScrollChain(this);
  }

  private unlockScroll() {
    this.releaseScroll?.();
    this.releaseScroll = null;
  }

  private static filled(slot: HTMLSlotElement): boolean {
    return slot.assignedNodes({ flatten: true }).some((n) => n.nodeType === Node.ELEMENT_NODE || (n.textContent ?? '').trim() !== '');
  }

  private onFooterSlot = (e: Event) => {
    this.hasFooter = SwDrawer.filled(e.target as HTMLSlotElement);
  };

  private onFooterEndSlot = (e: Event) => {
    this.hasFooterEnd = SwDrawer.filled(e.target as HTMLSlotElement);
  };

  private onStripSlot = (e: Event) => {
    this.hasStrip = SwDrawer.filled(e.target as HTMLSlotElement);
  };

  private onPointerDown = (e: PointerEvent) => {
    const dlg = this.dialog;
    if (!dlg || e.target !== dlg) {
      this.downOnBackdrop = false;
      return;
    }
    const r = dlg.getBoundingClientRect();
    this.downOnBackdrop = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  /** Focus the first (or last) focusable inside the panel - the Tab trap's two ends. */
  private focusEdge(edge: 'start' | 'end') {
    const dlg = this.dialog;
    if (!dlg) return;
    const all = deepFocusables(dlg).filter((el) => !el.classList.contains('trap'));
    const el = edge === 'start' ? all[0] : all[all.length - 1];
    (el ?? dlg).focus({ preventScroll: true });
  }

  private nestedDialogOpen(): boolean {
    const dlg = this.dialog;
    if (!dlg) return false;
    // an open confirmation, or a menu that marks itself `data-nested-open` (TKUI1: the request's "⋯" popover) keeps Escape for itself
    const nested = (el: Element) => (el.tagName === 'SW-DIALOG' && el.hasAttribute('open')) || el.hasAttribute('data-nested-open');
    const walk = (root: Node): boolean => {
      for (const el of Array.from((root as ParentNode).querySelectorAll?.('*') ?? [])) {
        if (nested(el)) return true;
        if (el instanceof HTMLSlotElement && el.assignedElements({ flatten: true }).some((a) => nested(a) || walk(a) || (a.shadowRoot ? walk(a.shadowRoot) : false))) return true;
        if (el.shadowRoot && walk(el.shadowRoot)) return true;
      }
      return false;
    };
    return walk(dlg);
  }

  /** Escape is handled here, not by the browser's close request (which it may even skip after a prevented one): with a
   * confirmation open inside, the key is left to that confirmation (review B1); otherwise it closes the drawer.
   * CR-MODAL-STACK-2441: the drawer also asks the shared stack - a layer opened above it (an sw-sheet inside the drawer, which the
   * walk above does not know) takes the key, and the drawer stays. */
  private onKeyCapture = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); // no native cancel / close for this key
    if (this.nestedDialogOpen()) return;
    if (!takesEscape(this, e)) return;
    this.close();
  };

  private onCancel = (e: Event) => {
    e.preventDefault(); // the dialog closes through `open`, so the opener gets its focus back and `close` is raised
    if (this.nestedDialogOpen()) return;
    if (!isTopLayer(this)) return;
    this.close();
  };

  /** The browser may close a modal dialog itself (a second Escape without a user activation in between skips the
   * cancel event): keep `open` and the `close` event in step. */
  private onNativeClose = (e: Event) => {
    // only the <dialog>'s own close - a nested confirmation's composed `close` bubbles through here too
    // `close` is queued as a task after dialog.close(): when the panel was closed and re-opened before it ran (a deep link replaced by another
    // one), the event is stale - the dialog is open again - and must not close the new panel. A real browser close leaves the dialog closed.
    // TK260: a drawer taken out of the page (its screen was left, e.g. the expand arrow to #/tickets/<id>) closes its dialog from
    // disconnectedCallback; that queued `close` is the screen going away, never the user closing the panel - raising `close` would let the old
    // screen's handler rewrite the address back to its list.
    if (!this.isConnected) return;
    if (e.target === e.currentTarget && this.open && !this.dialog?.open) this.close();
  };

  /** A press on the dimmed backdrop (outside the panel's box) closes it. */
  private onDialogClick = (e: MouseEvent) => {
    const dlg = this.dialog;
    if (!dlg || e.target !== dlg || !this.downOnBackdrop) return;
    this.downOnBackdrop = false;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.close();
  };

  private renderInner() {
    return html`<div class="grip" aria-hidden="true"></div>
      <header>
        <div class="titles">
          <h3 id="dh" part="title">${this.heading}</h3>
          ${this.subheading ? html`<div class="sub">${this.subheading}</div>` : ''}
          <slot name="sub"></slot>
        </div>
        <sw-button round iconOnly icon="close" label=${t('actions.close')} data-drawer-close @click=${this.close}></sw-button>
        <slot name="action"></slot>
      </header>
      <div class=${this.hasStrip ? 'strip on' : 'strip'} part="strip"><slot name="strip" @slotchange=${this.onStripSlot}></slot></div>
      <div class="body" part="body"><slot></slot></div>
      <footer ?hidden=${!this.hasFooter && !this.hasFooterEnd}><slot name="footer" @slotchange=${this.onFooterSlot}></slot><span class="fend" ?hidden=${!this.hasFooterEnd}><slot name="footer-end" @slotchange=${this.onFooterEndSlot}></slot></span></footer>`;
  }

  render() {
    if (this.modal) {
      return html`<dialog class="panel" aria-labelledby="dh" @cancel=${this.onCancel} @close=${this.onNativeClose} @pointerdown=${this.onPointerDown} @click=${this.onDialogClick}>
        <span class="trap" tabindex="0" aria-hidden="true" @focus=${() => this.focusEdge('end')}></span>
        ${this.renderInner()}
        <span class="trap" tabindex="0" aria-hidden="true" @focus=${() => this.focusEdge('start')}></span>
      </dialog>${nothing}`;
    }
    return html`
      <aside class="panel" role="dialog" aria-modal="false" aria-label=${this.heading} ?hidden=${!this.open}>
        ${this.renderInner()}
      </aside>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-drawer': SwDrawer;
  }
}
