import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-toggle';
import { describeError, patch } from '../api/client';
import { loadSession } from '../api/session';
import { tr } from '../i18n/msg/customer-card';
import { matchHref } from './routes';
import { customersOn } from './switch';

/**
 * CUSTOMER-CARD-2780 `<customer-card-setting>`: the customer card's switch, for an administrator, in הגדרות › קשרי דיירים. It says what
 * changes, saves the moment it is pressed, and every screen follows at once. Turned off, every screen is as it was; nothing is deleted.
 */
@customElement('customer-card-setting')
export class CustomerCardSetting extends LitElement {
  @state() private on = customersOn();
  @state() private busy = false;
  @state() private error = '';

  static styles = css`
    :host { display: block; background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-5); box-shadow: var(--sw-shadow-1);
      max-inline-size: 52rem; margin-block-start: var(--sw-s-3); box-sizing: border-box; }
    .row { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    span, a { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    a { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; padding-block-start: var(--sw-s-1); }
    a:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .err { color: var(--sw-danger-text); }
    @media (pointer: coarse) { a { display: flex; align-items: center; min-block-size: var(--sw-touch); } }
  `;

  private async flip() {
    if (this.busy) return;
    const on = !this.on;
    this.busy = true;
    this.error = '';
    try {
      await patch('settings', { 'customers.enabled': String(on) });
      this.on = on;
      await loadSession(); // the shell reads the switch from the session, so every screen follows
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  render() {
    return html`<div class="row"><div class="tx"><b>${tr('כרטיס לקוח')}</b>
        <span>${tr('מחבר את הדיירים, היחידות וחשבונות החשמל והמים לכרטיס אחד, ומוסיף אליו קישורים במסכים הקיימים. אפשר לכבות בכל רגע: המסכים חוזרים להיות כמו קודם, והנתונים נשמרים.')}</span>
        ${this.on ? html`<a href=${matchHref()} data-to-match>${tr('להתאמת הלקוחות הקיימים לדיירים')}</a>` : nothing}
        ${this.error ? html`<span class="err" role="alert">${this.error}</span>` : nothing}</div>
      <sw-toggle controlled label=${tr('כרטיס לקוח')} labelHidden .checked=${this.on} ?disabled=${this.busy} data-customers-enabled @change=${() => void this.flip()}></sw-toggle></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-setting': CustomerCardSetting;
  }
}
