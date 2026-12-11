import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-icon';
import { liftToTopLayer, liftedHostReset } from '../components/top-layer';
import { focusIfLost, lastFocused } from '../components/focus-return';
import { onMeEvent, onSession } from '../api/session';
import { applyUpdate, noteServerBuild, onPwa, showUpdate, startPwa, updateLater } from './register';
import { pwaCards, pwaDock } from './pwa-cards-css';
import './arx-pwa-hints'; // XBROWSER-FIX-2620: the install banner and the iPhone guide, in the page layer (index.html places it)
import { syncSubscription } from './push';
import { tr } from '../i18n/msg/misc';

/**
 * CR-008 P3: the PWA's small banners, fixed at the bottom of the screen above the phone navigation bar:
 * - "a new version is available" when a new service worker is waiting (a reload applies it), or the server runs another version;
 * - the connection pill at the top says when the network is gone (`offline` / `online` window events: the browser's own knowledge,
 *   nothing is polled) and, for a moment, when it is back.
 * Both stay in the browser's top layer (DIALOG-TOPLAYER-2381), above an open dialog.
 *
 * XBROWSER-FIX-2620: the install banner ("התקן את Arx") and the iPhone / iPad guide moved to arx-pwa-hints, in the page layer under
 * sheets and dialogs (on an iPhone the guide lay over every open sheet from here). The update card sits above them while they show.
 *
 * KIOSK polish (2026-10-11): the cards rise in (off under reduced motion), every button is a 44 px target on a touch screen, the actions
 * drop under the text on a narrow phone (pwa-cards-css.ts).
 */
@customElement('arx-pwa-prompts')
export class ArxPwaPrompts extends LitElement {
  @state() private tick = 0;
  @state() private offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  @state() private backOnline = false;
  private stops: (() => void)[] = [];
  private synced = false;
  private backTimer = 0;
  private readonly onOffline = () => {
    this.offline = true;
    this.backOnline = false;
    window.clearTimeout(this.backTimer);
  };
  private readonly onOnline = () => {
    if (!this.offline) return;
    this.offline = false;
    this.backOnline = true;
    window.clearTimeout(this.backTimer);
    this.backTimer = window.setTimeout(() => (this.backOnline = false), 3000);
  };

  static styles = [liftedHostReset, css`
    ${pwaDock}
    ${pwaCards}
    :host {
      z-index: var(--sw-z-toast);
      /* XBROWSER-FIX-2620: above the install cards (arx-pwa-hints) while they are in sight */
      inset-block-end: max(var(--pwa-dock-end), calc(var(--sw-pwa-hint-lift) + var(--sw-s-2)));
    }
    /* the connection pill: at the top, under the status bar, out of the way of the content and the bars */
    .net {
      pointer-events: none;
      position: fixed;
      inset-block-start: calc(10px + env(safe-area-inset-top, 0px));
      inset-inline-start: 50%;
      transform: translateX(50%);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 36px;
      padding: 0 14px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-toast-bg);
      color: var(--sw-toast-text);
      box-shadow: var(--sw-shadow-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      white-space: nowrap;
      animation: net-drop var(--sw-t-sheet) var(--sw-ease-dialog) both;
    }
    .net i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-stale);
    }
    .net[data-net='online'] i {
      background: var(--sw-live);
    }
    /* OVERLAY-FADE-2520: the connection pill arrives by transform only - its text is at full contrast from the first frame */
    @keyframes net-drop {
      from {
        transform: translate(50%, -8px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .net {
        animation: none;
      }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.stops.push(onPwa(() => this.tick++));
    // CLIENT-RESILIENCE-2540 (FC-06): the server's version in the hello of every /me/ws connection; another one than this bundle's
    // shows the update card below (also without a service worker: a plain-http local address, the HA frame)
    this.stops.push(
      onMeEvent((env) => {
        if (env.type === 'hello') noteServerBuild((env.payload as { build?: unknown } | undefined)?.build);
      }),
    );
    this.stops.push(
      onSession((s) => {
        if (s.mode === 'api' && !this.synced) {
          this.synced = true;
          void syncSubscription();
        }
      }),
    );
    window.addEventListener('offline', this.onOffline);
    window.addEventListener('online', this.onOnline);
    window.addEventListener('focusin', this.onFocusIn, true);
    void startPwa();
    // DIALOG-TOPLAYER-2381: the offline pill and the update card stay above an open sw-dialog (it is in the top layer)
    liftToTopLayer(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stops.forEach((s) => s());
    this.stops = [];
    window.removeEventListener('offline', this.onOffline);
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('focusin', this.onFocusIn, true);
    window.clearTimeout(this.backTimer);
  }

  /** A11Y-NEW-2550: the last control of the page that had the focus before it came to these cards. A card put away by keyboard
   * ("אחר כך") gives the focus back there instead of letting it fall to the page body. */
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

  render() {
    void this.tick;
    const cards = [];
    if (this.offline) cards.push(html`<span class="net" role="status" data-net="offline"><i></i>${tr('אין חיבור · מוצגים נתונים אחרונים')}</span>`);
    else if (this.backOnline) cards.push(html`<span class="net" role="status" data-net="online"><i></i>${tr('החיבור חזר')}</span>`);
    if (showUpdate()) {
      // CLIENT-RESILIENCE-2540 (owner answer Q4 = a): "אחר כך" hides the card until the next new version
      cards.push(html`<div class="card" role="status" data-pwa-update>
        <sw-icon name="refresh" size=${22}></sw-icon>
        <div class="text"><b>${tr('גרסה חדשה של Arx זמינה')}</b><span>${tr('רעננו כדי לעבור אליה; מה שפתוח יישמר בכתובת.')}</span></div>
        <div class="actions">
          <sw-button size="lg" variant="primary" data-pwa-update-go @click=${() => applyUpdate()}>${tr('רענון')}</sw-button>
          <sw-button size="lg" variant="ghost" data-pwa-update-later @click=${() => this.putAway(updateLater)}>${tr('אחר כך')}</sw-button>
        </div>
      </div>`);
    }
    return cards.length ? cards : nothing;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'arx-pwa-prompts': ArxPwaPrompts;
  }
}
