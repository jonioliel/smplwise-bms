import { LitElement, html, css, nothing, unsafeCSS } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-icon';
import { onSession, session } from '../api/session';
import { Countdown } from '../api/support-window';
import { leftText, sup } from '../i18n/support-window';
import { PHONE_MQ } from '../design/mobile-polish-css';

/**
 * SUPPORT-WINDOW-2670: the mark in the page corner while a support window is open - only for whoever may end it (`/me.support_window_open`),
 * a link to the card. Nothing at all otherwise. It goes by itself at the end of the window; a window opened elsewhere shows with the next /me.
 */
@customElement('support-window-mark')
export class SupportWindowMark extends LitElement {
  @state() private name = '';
  @state() private open = false;
  private readonly countdown = new Countdown();
  private stop: (() => void) | null = null;
  private seen: unknown = null;
  private timer = 0;

  static styles = css`
    :host {
      display: contents;
    }
    a {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-s-8);
      padding-inline: var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: var(--sw-warning-soft, var(--sw-accent-soft));
      color: var(--sw-warning-text, var(--sw-text));
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      text-decoration: none;
      white-space: nowrap;
    }
    a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    @media ${unsafeCSS(PHONE_MQ)} {
      a {
        min-block-size: calc(var(--sw-s-10) + var(--sw-s-1)); /* a 44 px target on a phone */
        min-inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
        justify-content: center;
        padding-inline: 0;
      }
      span {
        display: none;
      }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.stop = onSession(() => this.read());
    this.timer = window.setInterval(() => {
      if (this.open && this.countdown.seconds <= 0) this.open = false;
      else if (this.open) this.requestUpdate();
    }, 15_000);
  }

  disconnectedCallback() {
    this.stop?.();
    window.clearInterval(this.timer);
    super.disconnectedCallback();
  }

  private read() {
    const w = session.mode === 'api' ? session.me?.support_window_open : undefined;
    if (!w) {
      this.open = false;
      this.seen = null;
      return;
    }
    if (this.seen === w) return; // the same answer told again (a session listener fires for other reasons too)
    this.seen = w;
    this.countdown.set(w.remaining_s);
    this.name = w.name;
    this.open = w.remaining_s > 0;
  }

  render() {
    if (!this.open) return nothing;
    const text = sup('markLong', { name: this.name, t: leftText(this.countdown.seconds) });
    return html`<a href="#/system/access?tab=local" data-support-mark aria-label=${text} title=${text}><sw-icon name="wrench" size=${16}></sw-icon><span>${sup('mark')}</span></a>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'support-window-mark': SupportWindowMark;
  }
}
