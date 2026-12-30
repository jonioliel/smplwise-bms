import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import './sw-icon';
import { ApiError, ApiUnreachable, describeError } from '../api/client';
import { SIGN_OUT_WAIT_MS, beginSignOut, cancelSignOut } from '../arx/auth';
import { listRemoteSessions, revokeAllRemoteSessions, revokeRemoteSession, whenLabel, whereLabel, type RemoteSession, type RevokeResult } from '../api/remote';
import { tr } from '../i18n/msg/components';

const CHANNEL_LABEL: Record<RemoteSession['channel'], string> = { cookie: tr('דפדפן'), bearer: tr('אפליקציה (אסימון גישה)') };

/**
 * CR-008 P2: the remote sign-ins (SmplWise Arx sessions) - one row per browser or client: what it is (browser family ·
 * system), where from (country, or the address masked to /24), when it signed in and was last seen, how many live
 * streams it has open. `scope="own"`: the viewer's own, with "התנתק מכל המקומות"; `scope="all"` (system
 * administrators, הגדרות › גישה מרחוק): everyone's, per-row revoke. Ending the sign-in of THIS page fires
 * `remote-signed-out` (the shell then signs out locally: arx/auth.ts logoutAfterRevoke). SIGN-OUT-WAIT-2850: such a press says "signing
 * out…" over the page at once, and with no answer in SIGN_OUT_WAIT_MS the event says `unanswered` instead of what ended.
 */
@customElement('sw-remote-sessions')
export class SwRemoteSessions extends LitElement {
  @property() scope: 'own' | 'all' = 'own';
  /** The profile menu's short form: fewer details per row. */
  @property({ type: Boolean, reflect: true }) compact = false;
  @state() private rows: RemoteSession[] | null = null;
  @state() private error = '';
  @state() private message = '';
  @state() private busy = false;
  @state() private armed = false;
  @state() private remote = false;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    // the settings screen learns whether the viewer administers the installation after its first render
    if (changed.has('scope') && this.hasUpdated) void this.load();
  }

  /** Review L7: the own and the all-users answers may arrive out of order when the scope changes - only the latest counts. */
  private seq = 0;

  async load() {
    const mine = ++this.seq;
    try {
      const r = await listRemoteSessions(this.scope);
      if (mine !== this.seq) return;
      this.rows = r.sessions;
      this.remote = r.channel === 'remote';
      this.error = '';
    } catch (err) {
      if (mine !== this.seq) return;
      this.error = describeError(err);
      this.rows = [];
    }
  }

  /** everywhere: every sign-in of the user ended (the sign-in page then says so); false: one row, which was this page's. */
  private announce(result: RevokeResult, what: string, everywhere: boolean) {
    this.message = result.sessions_ended ? what : tr('לא נמצאו כניסות פעילות.');
    this.dispatchEvent(new CustomEvent('remote-sessions-changed', { bubbles: true, composed: true, detail: result }));
    if (result.current_ended) this.dispatchEvent(new CustomEvent('remote-signed-out', { bubbles: true, composed: true, detail: { ...result, everywhere } }));
  }

  private revoke(row: RemoteSession) {
    return this.end((ms) => revokeRemoteSession(row.id, ms), () => (row.current ? tr('יצאת מהמכשיר הזה.') : tr('הכניסה נותקה.')), false, row.current);
  }

  /** One revoke. `here`: it ends the sign-in of this very page, which is then left for the sign-in page. */
  private async end(ask: (timeoutMs: number) => Promise<RevokeResult>, what: (r: RevokeResult) => string, everywhere: boolean, here: boolean) {
    this.busy = true;
    this.message = '';
    let failed = '';
    if (here) beginSignOut();
    try {
      const r = await ask(here ? SIGN_OUT_WAIT_MS : 0);
      this.announce(r, what(r), everywhere);
      if (here && r.current_ended) return;
    } catch (err) {
      // no answer in time - or this sign-in is already over (401), which says nothing about the others
      if (here && ((err instanceof ApiUnreachable && err.reason === 'timeout') || (err instanceof ApiError && err.status === 401))) {
        this.dispatchEvent(new CustomEvent('remote-signed-out', { bubbles: true, composed: true, detail: { everywhere, unanswered: true } }));
        return;
      }
      failed = describeError(err);
      this.error = failed;
    }
    this.busy = false;
    if (here) cancelSignOut();
    await this.load();
    if (failed && !this.error) this.error = failed; // FLAKY-FIX-2520: the reload must not wipe the refusal's reason
  }

  private async revokeAll() {
    if (!this.armed) {
      this.armed = true;
      return;
    }
    this.armed = false;
    await this.end((ms) => revokeAllRemoteSessions(undefined, ms), (r) => tr('נותקו {n} כניסות.', { n: r.sessions_ended }), true, !!this.rows?.some((s) => s.current));
  }

  private renderRow(s: RemoteSession) {
    const all = this.scope === 'all';
    return html`<li class=${s.current ? 'cur' : ''} data-remote-session=${s.id} data-channel=${s.channel}>
      <sw-icon name=${s.channel === 'bearer' ? 'link' : 'user'} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          ${all ? html`<strong>${s.display_name || s.username || s.user_id}</strong>` : nothing}
          <span>${s.agent || CHANNEL_LABEL[s.channel]}</span>
          ${s.current ? html`<sw-badge kind="recorded" label=${tr('המכשיר הזה')} data-current></sw-badge>` : nothing}
          ${s.live_streams ? html`<sw-badge kind="live" label=${tr('{n} זרמים חיים', { n: s.live_streams })}></sw-badge>` : nothing}
        </div>
        <div class="sub">
          <span class="ltr-iso" data-where>${whereLabel(s)}</span>
          ${this.compact ? nothing : html`<span>· ${CHANNEL_LABEL[s.channel]}</span><span>· ${tr('נכנס {when}', { when: whenLabel(s.created_at) })}</span>`}
          <span>· ${tr('פעיל {when}', { when: whenLabel(s.last_seen_at) })}</span>
        </div>
      </div>
      <sw-button size="sm" variant="ghost" icon="logout" data-revoke ?disabled=${this.busy} @click=${() => void this.revoke(s)}>${s.current ? tr('יציאה') : tr('נתק')}</sw-button>
    </li>`;
  }

  render() {
    const rows = this.rows;
    if (rows === null) return html`<div class="muted">${tr('טוען כניסות…')}</div>`;
    const own = this.scope === 'own';
    return html`
      ${rows.length
        ? html`<ul data-remote-sessions-list>${rows.map((s) => this.renderRow(s))}</ul>`
        : this.error
          ? nothing
          : html`<div class="muted" data-remote-sessions-empty>${own ? tr('אין כניסות פעילות מרחוק.') : tr('אף משתמש אינו מחובר כרגע מרחוק.')}</div>`}
      ${own && rows.length
        ? html`<div class="foot">
            <sw-button size="sm" variant=${this.armed ? 'danger' : 'secondary'} icon="logout" data-signout-everywhere ?disabled=${this.busy} @click=${() => void this.revokeAll()}>
              ${this.armed ? tr('לאשר? כל הכניסות ינותקו') : this.remote ? tr('התנתק מכל המקומות') : tr('נתק את כל הכניסות מרחוק')}
            </sw-button>
            ${this.armed ? html`<sw-button size="sm" variant="ghost" @click=${() => (this.armed = false)}>${tr('ביטול')}</sw-button>` : nothing}
          </div>`
        : nothing}
      ${this.message ? html`<div class="ok" role="status" data-remote-sessions-message>${this.message}</div>` : nothing}
      ${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
    `;
  }

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    li:last-child {
      border-block-end: 0;
    }
    li > sw-icon {
      color: var(--sw-text-3);
      flex-shrink: 0;
    }
    li.cur > sw-icon {
      color: var(--sw-accent);
    }
    .what {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .top {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .sub {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ltr-iso {
      unicode-bidi: isolate;
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ok {
      color: var(--sw-success-text);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    :host([compact]) li {
      padding: 6px 0;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-remote-sessions': SwRemoteSessions;
  }
}
