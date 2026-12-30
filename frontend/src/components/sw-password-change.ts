import { LitElement, html, css, nothing } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import './sw-button';
import './sw-dialog';
import './sw-field';
import './sw-toggle';
import './sw-icon';
import { ApiError, describeError, put } from '../api/client';
import { onSession, session, type Session } from '../api/session';
import { remoteConfig } from '../arx/auth';
import type { LocalPasswordChanged } from '../api/generated/wire-local-identity';
import { lit } from '../i18n/local-identity';
import { toggled } from './toggle-value';

interface Draft {
  current: string;
  next: string;
  again: string;
  code: string;
}
const EMPTY: Draft = { current: '', next: '', again: '', code: '' };

/**
 * PASSWORD-CHANGE-2860: החשבון שלי › אבטחה › סיסמה - a signed-in Arx user changes their own password (`PUT /auth/local/password`). Until now
 * the only page with this form was the sign-in page, when an administrator had asked for a new password. The server checks the current
 * password, limits the attempts, applies the policy, ends the user's other sign-ins and keeps this one. The form is the system's window
 * (sw-dialog): the account panel is narrow, and its fields and buttons would have to be scrolled to.
 *
 * The code of the authenticator app is asked for only when the server wants it. What was typed is dropped on success, on cancel and when
 * the element leaves the page; it is never written to storage. Nothing is drawn for a person who signs in through the home system: their
 * password is not kept here.
 */
@customElement('sw-password-change')
export class SwPasswordChange extends LitElement {
  @state() private mine = false;
  @state() private open = false;
  @state() private busy = false;
  @state() private shown = false;
  @state() private needCode = false;
  @state() private draft: Draft = EMPTY;
  @state() private error = '';
  @state() private done = '';
  @query('[data-pwc-code]') private codeEl?: HTMLInputElement;
  private off?: () => void;

  connectedCallback() {
    super.connectedCallback();
    this.off = onSession((s: Session) => (this.mine = s.me?.user.source === 'local'));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.off?.();
    this.reset();
    this.done = '';
  }

  private reset() {
    this.open = false;
    this.shown = false;
    this.needCode = false;
    this.draft = EMPTY;
    this.error = '';
  }

  private get min(): number {
    return remoteConfig()?.local_password_min ?? 12;
  }

  /** What is wrong before anything is sent; the server's policy (common, contextual, repeated) answers the rest. */
  private problem(): string {
    const d = this.draft;
    if (!d.current) return lit('pwcFillCurrent');
    if (!d.next || !d.again) return lit('pwcFillNew');
    if (d.next !== d.again) return lit('mismatch');
    if ([...d.next].length < this.min) return lit('pwTooShort', { min: this.min });
    if (this.needCode && !d.code.trim()) return lit('pwcFillCode');
    return '';
  }

  private start() {
    this.done = '';
    this.open = true; // the window puts the focus in its first field
  }

  /** The window's ✕, Escape or scrim. Its `close` bubbles through every shadow root: the account panel around this block is not what closed. */
  private closed = (e: Event) => {
    e.stopPropagation();
    this.reset();
  };

  private async save(e: Event) {
    e.preventDefault();
    if (this.busy) return;
    this.error = this.problem();
    if (this.error) return;
    const { current, next, code } = this.draft;
    this.busy = true;
    try {
      const r = await put<LocalPasswordChanged>('/auth/local/password', { current_password: current, new_password: next, ...(this.needCode ? { code: code.replace(/\s+/g, '') } : {}) });
      this.reset();
      const n = r.other_sessions_ended;
      this.done = !n ? lit('pwcDone') : n === 1 ? lit('pwcDoneOne') : lit('pwcDoneMany', { n });
    } catch (err) {
      const why = err instanceof ApiError ? err.code : '';
      if (why === 'second_factor_required' && !this.needCode) {
        this.needCode = true;
        await this.updateComplete;
        this.codeEl?.focus();
      } else {
        this.error = why === 'reauth_required' ? lit('pwcReauth') : describeError(err);
      }
    } finally {
      this.busy = false;
    }
  }

  private field(key: keyof Draft, label: string, autocomplete: 'current-password' | 'new-password', hint = '') {
    return html`<label>${label}<sw-field><input class="ltr" type=${this.shown ? 'text' : 'password'} autocomplete=${autocomplete} autocapitalize="none" spellcheck="false" maxlength="128"
        .value=${this.draft[key]} @input=${(e: Event) => (this.draft = { ...this.draft, [key]: (e.target as HTMLInputElement).value })} data-pwc=${key} /></sw-field>
      ${hint ? html`<span class="muted">${hint}</span>` : nothing}</label>`;
  }

  render() {
    if (!this.mine) return nothing;
    return html`<h3>${lit('password')}</h3>
      <div class="row"><span class="muted">${lit('pwcSub')}</span><sw-button size="sm" @click=${() => this.start()} data-pwc-open>${lit('pwcOpen')}</sw-button></div>
      ${this.done ? html`<p class="ok" role="status" data-pwc-done><sw-icon name="check" size=${14}></sw-icon>${this.done}</p>` : nothing}
      <sw-dialog heading=${lit('pwcOpen')} ?open=${this.open} .locked=${this.busy} @close=${this.closed} data-pwc-dialog>
        ${this.open
          ? html`<form novalidate @submit=${(e: Event) => void this.save(e)} data-pwc-form>
                ${this.field('current', lit('currentPassword'), 'current-password')}
                ${this.field('next', lit('newPassword'), 'new-password', lit('pwHint', { min: this.min }))}
                ${this.field('again', lit('repeatPassword'), 'new-password')}
                ${this.needCode
                  ? html`<label>${lit('code')}<sw-field><input class="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="16" .value=${this.draft.code}
                        @input=${(e: Event) => (this.draft = { ...this.draft, code: (e.target as HTMLInputElement).value })} data-pwc-code /></sw-field>
                      <span class="muted">${lit('codePrompt')}</span></label>`
                  : nothing}
                <label class="check"><sw-toggle size="sm" labelHidden in-label label=${lit('pwcShow')} .checked=${this.shown} @change=${(e: Event) => (this.shown = toggled(e))} data-pwc-show></sw-toggle>${lit('pwcShow')}</label>
                <p class="muted">${lit('pwcEnds')}</p>
                ${this.error ? html`<p class="err" role="alert" data-pwc-error>${this.error}</p>` : nothing}
                <input type="text" autocomplete="username" .value=${session.me?.user.username ?? ''} readonly hidden />
                <button type="submit" hidden tabindex="-1" aria-hidden="true"></button>
              </form>
              <sw-button slot="footer" variant="ghost" ?disabled=${this.busy} @click=${() => this.reset()} data-pwc-cancel>${lit('cancel')}</sw-button>
              <sw-button slot="footer" variant="primary" ?disabled=${this.busy} @click=${(e: Event) => void this.save(e)} data-pwc-save>${lit('pwcSave')}</sw-button>`
          : nothing}
      </sw-dialog>`;
  }

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
    }
    h3,
    p {
      margin: 0;
    }
    h3 {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    form {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    label {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    label.check {
      flex-direction: row;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .ltr {
      direction: ltr;
      text-align: start;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      justify-content: space-between;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .ok {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      color: var(--sw-text);
    }
    .ok sw-icon {
      color: var(--sw-accent);
      flex-shrink: 0;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-password-change': SwPasswordChange;
  }
}
