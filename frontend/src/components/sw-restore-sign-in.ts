import { LitElement, css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import './sw-button';
import './sw-icon';
import { can, canNav } from '../api/session';
import { bpt } from '../i18n/backup-password';
import { navigate } from '../router';
import { tabAllowed } from '../shell/nav';

/**
 * RESTORE-SIGNIN-NOTICE-2870: after a restore on a new computer, the choices about signing in that did not come with the backup (`keys`: names of
 * settings, of the server). null - an older backup that does not say; undefined or empty - nothing to say. It only tells: no setting is changed.
 */
@customElement('sw-restore-sign-in')
export class SwRestoreSignIn extends LitElement {
  @property({ attribute: false }) keys?: readonly string[] | null;

  static styles = css`
    :host {
      display: block;
    }
    .box {
      display: flex;
      align-items: flex-start;
      gap: var(--sw-s-2);
      margin-block: var(--sw-s-1h);
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    sw-icon {
      flex: none;
      margin-block-start: 3px;
    }
    b {
      display: block;
      font-weight: var(--sw-fw-semibold);
    }
    sw-button {
      margin-block-start: var(--sw-s-2);
    }
  `;

  render() {
    if (this.keys === undefined || this.keys?.length === 0) return nothing;
    // the same test as the health card of the step-up methods: the page and its tab, for whoever may open both
    const open = tabAllowed('#/system/access', canNav) && (can('system.configure') || can('rbac.assign'));
    return html`<div class="box" role="status" data-restore-sign-in=${this.keys ? 'lost' : 'unknown'}><sw-icon name="warning" size=${16}></sw-icon>
      <div>${this.keys ? html`<b>${bpt('signInTitle')}</b>${bpt('signInText')}` : bpt('signInUnknown')}
        ${open ? html`<div><sw-button size="sm" data-restore-sign-in-open @click=${() => navigate('/system/access', { tab: 'factor' })}>${bpt('signInOpen')}</sw-button></div>` : nothing}</div></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-restore-sign-in': SwRestoreSignIn;
  }
}
