import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-icon';
import { focusIfLost, lastFocused } from '../components/focus-return';
import { dismiss, onPwa, promptInstall, showInstall, showIosHint } from './register';
import { layerOpen, onLayerOpenChange } from './layer-watch';
import { pwaCards, pwaDock } from './pwa-cards-css';
import { tr } from '../i18n/msg/misc';

/** The room the cards take above the bottom edge (px; 0 = none): the shell keeps its page clear of it (shell/sw-app.ts `main`). */
const ROOM = '--sw-pwa-hint-room';
/** The same while the cards are in sight: the update card (arx-pwa-prompts) sits above them. */
const LIFT = '--sw-pwa-hint-lift';

/**
 * CR-008 P3: the PWA's install cards, fixed at the bottom of the screen above the phone navigation bar:
 * - "התקן את Arx" when Chromium (Android / desktop) offers to install the app;
 * - the iPhone / iPad guide (Share → Add to Home Screen), since Safari has no install prompt and iOS delivers notifications only to an
 *   app on the home screen.
 * Never inside Home Assistant's frame (Ingress), where installing would install HA's page, not Arx.
 *
 * XBROWSER-FIX-2620 (cross-browser run of 2.61.0, finding D1): these cards were drawn by arx-pwa-prompts, which is in the browser's top
 * layer (DIALOG-TOPLAYER-2381) so that the offline pill and the update card stay above an open dialog. On an iPhone the guide therefore
 * lay over every screen's bottom ~170 px, above open sheets too: the user menu's rows and Settings › התראות's buttons could not be
 * pressed until the guide was closed. Now:
 *  - the cards are in the page layer, under every sheet and dialog (z-index under --sw-z-modal, never lifted);
 *  - while a sheet, a dialog, a modal drawer or the user menu is open (the shared modal stack) they step aside (hidden, no presses);
 *  - while they show, the shell keeps the bottom of its page clear of them (--sw-pwa-hint-room on the document), so nothing on the page
 *    lies under them;
 *  - the ✕ and "לא עכשיו" keep their behaviour (dismiss: not shown again for 14 days, register.ts).
 */
@customElement('arx-pwa-hints')
export class ArxPwaHints extends LitElement {
  @state() private tick = 0;
  /** A layer of the modal stack is open: the cards step aside. */
  @state() private aside = false;
  private stops: (() => void)[] = [];
  private ro: ResizeObserver | null = null;
  private raf = 0;

  static styles = [
    pwaDock,
    pwaCards,
    css`
      :host {
        /* under every sheet, dialog and modal drawer (those are in the top layer or at --sw-z-modal), above the page and its bars */
        z-index: calc(var(--sw-z-modal) - 1);
      }
      :host([data-aside]) {
        visibility: hidden;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.stops.push(onPwa(() => this.tick++));
    this.stops.push(onLayerOpenChange(() => (this.aside = layerOpen())));
    this.aside = layerOpen();
    window.addEventListener('focusin', this.onFocusIn, true);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.measureSoon());
      this.ro.observe(this);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stops.forEach((s) => s());
    this.stops = [];
    window.removeEventListener('focusin', this.onFocusIn, true);
    this.ro?.disconnect();
    this.ro = null;
    window.cancelAnimationFrame(this.raf);
    this.raf = 0;
    document.documentElement.style.removeProperty(ROOM);
    document.documentElement.style.removeProperty(LIFT);
  }

  protected updated() {
    this.toggleAttribute('data-aside', this.aside);
    this.measureSoon();
  }

  /** One measure per frame, never inside a ResizeObserver delivery: the room it writes moves the shell's page, which other screens observe
   * (a write in the callback is what raises "ResizeObserver loop completed with undelivered notifications"). */
  private measureSoon() {
    if (this.raf) return;
    this.raf = window.requestAnimationFrame(() => {
      this.raf = 0;
      this.measure();
    });
  }

  private measure() {
    const root = document.documentElement.style;
    const card = this.renderRoot.querySelector('.card');
    if (!card || !this.isConnected) {
      root.removeProperty(ROOM);
      root.removeProperty(LIFT);
      return;
    }
    // from the top of the cards to the bottom edge of the screen (the dock's distance included); kept while they step aside, so the
    // page does not jump each time a sheet opens and closes
    const room = Math.max(0, Math.ceil(window.innerHeight - this.getBoundingClientRect().top));
    if (root.getPropertyValue(ROOM) !== `${room}px`) root.setProperty(ROOM, `${room}px`);
    const lift = this.aside ? 0 : room;
    if (root.getPropertyValue(LIFT) !== `${lift}px`) root.setProperty(LIFT, `${lift}px`);
  }

  /** A11Y-NEW-2550: the last control of the page that had the focus before it came to these cards. A card put away by keyboard
   * ("לא עכשיו", ✕) gives the focus back there instead of letting it fall to the page body. */
  private lastOutside: HTMLElement | null = null;
  private readonly onFocusIn = () => {
    const now = lastFocused(); // focus-return.ts keeps it (its window listener was added first, so it already holds this move)
    if (now && !this.holds(now)) this.lastOutside = now;
  };

  /** The element is drawn by these cards (an sw-button's inner button sits in a nested shadow root: contains() does not see it). */
  private holds(el: Node): boolean {
    for (let n: Node | null = el; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === this) return true;
    return false;
  }

  private putAway(done: () => void) {
    const back = this.lastOutside;
    done();
    void this.updateComplete.then(() => focusIfLost(back));
  }

  private async install() {
    await promptInstall();
  }

  private icon() {
    return html`<img src="./icons/arx-192.png" alt="" />`;
  }

  render() {
    void this.tick;
    if (showInstall()) {
      return html`<div class="card" role="dialog" aria-label=${tr('התקן את Arx')} data-pwa-install>
        ${this.icon()}
        <div class="text"><b>${tr('התקן את Arx')}</b><span>${tr('אפליקציה במסך הבית או בשולחן העבודה: פתיחה מהירה, מסך מלא והתראות.')}</span></div>
        <div class="actions">
          <sw-button size="lg" variant="primary" data-pwa-install-go @click=${() => this.install()}>${tr('התקנה')}</sw-button>
          <sw-button size="lg" variant="ghost" data-pwa-install-later @click=${() => this.putAway(() => dismiss('install'))}>${tr('לא עכשיו')}</sw-button>
        </div>
      </div>`;
    }
    if (showIosHint()) {
      return html`<div class="card" role="dialog" aria-label=${tr('התקנת Arx באייפון')} data-pwa-ios>
        ${this.icon()}
        <div class="text"><b>${tr('התקן את Arx באייפון')}</b><span>${tr('ב־Safari הקישו על')} <svg class="share" width="16" height="16" viewBox="0 0 24 24" aria-label=${tr('שיתוף')} role="img"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> ${tr('שיתוף ואז "הוספה למסך הבית". התראות באייפון מגיעות רק לאפליקציה שהותקנה כך.')}</span></div>
        <button class="x" type="button" aria-label=${tr('סגירה')} data-pwa-ios-close @click=${() => this.putAway(() => dismiss('ios'))}><sw-icon name="close" size=${18}></sw-icon></button>
      </div>`;
    }
    return nothing;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'arx-pwa-hints': ArxPwaHints;
  }
}
