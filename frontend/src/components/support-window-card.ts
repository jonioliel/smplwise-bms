import { LitElement, html, css, nothing, unsafeCSS, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import './sw-card';
import './sw-dialog';
import './sw-field';
import './sw-segmented';
import './sw-toggle';
import { ApiError, describeError } from '../api/client';
import { loadSession } from '../api/session';
import { fmtWhen } from '../api/access';
import { Countdown, endSupportWindow, newSupportLink, openSupportWindow, supportLinkText, supportWindows, type OpenWindow, type SupportWindow, type SupportWindows } from '../api/support-window';
import { confirmDialog } from './confirm-dialog';
import { PollController } from './poll-controller';
import { toggled } from './sw-toggle';
import { PHONE_MQ } from '../design/mobile-polish-css';
import { leftText, sup, type SupportKey } from '../i18n/support-window';

const DURATIONS = ['2h', '1d', '1w'] as const;
const EMPTY: OpenWindow = { name: '', duration: '2h', live: false, diagnostics: false };
const REFRESH_MS = 30_000;

/**
 * SUPPORT-WINDOW-2670: the support window where the users are managed (Settings > users > Arx users): one small card. Closed - a line of
 * what it is, the last window in one line and the button that opens one (a dialog: who, for how long, and the two extras, both off).
 * Open - who, the time left, what it holds, whether the installer is in, a new link, and "end now". The link is shown once, in a dialog.
 * The server holds every rule (backend services/support_windows.py); this card only asks.
 */
@customElement('support-window-card')
export class SupportWindowCard extends LitElement {
  @state() private data: SupportWindows | null = null;
  @state() private error = '';
  @state() private busy = false;
  @state() private form: OpenWindow | null = null;
  @state() private formError = '';
  @state() private link: { text: string; until: string; username: string; full: boolean } | null = null;
  @state() private copied = false;
  @state() private history = false;
  private readonly countdown = new Countdown();
  private readonly poll = new PollController(this);

  static styles = css`
    :host {
      display: block;
    }
    .head {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .text {
      flex: 1 1 var(--sw-grid-min);
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: calc(var(--sw-s-1) / 2);
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-md);
      color: var(--sw-heading);
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .sub {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .left {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      font-variant-numeric: tabular-nums;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-4);
    }
    .link {
      direction: ltr;
      text-align: start;
      font-family: var(--sw-font-mono, ui-monospace, monospace);
      font-size: var(--sw-fs-sm);
      word-break: break-all;
      user-select: all;
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2, var(--sw-bg));
      border: thin solid var(--sw-border);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    li {
      display: flex;
      flex-direction: column;
      gap: calc(var(--sw-s-1) / 2);
    }
    @media ${unsafeCSS(PHONE_MQ)} {
      .actions {
        inline-size: 100%;
      }
      .actions sw-button {
        flex: 1 1 auto;
      }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
    this.poll.every('window', REFRESH_MS, () => this.load(), { when: () => !!this.data?.open && !this.busy });
    this.poll.every('clock', 5_000, () => this.tick(), { when: () => !!this.data?.open });
  }

  private tick() {
    if (this.countdown.seconds <= 0) void this.load().then(() => loadSession());
    else this.requestUpdate();
  }

  private async load() {
    try {
      const d = await supportWindows();
      if (d.open) this.countdown.set(d.open.remaining_s);
      this.data = d;
      this.error = '';
    } catch (err) {
      if (!this.data && !(err instanceof ApiError && err.status === 404)) this.error = describeError(err) || sup('loadError'); // 404: a server without it
    }
  }

  private async run(fn: () => Promise<void>, onError: (text: string) => void) {
    if (this.busy) return;
    this.busy = true;
    try {
      await fn();
    } catch (err) {
      onError(describeError(err));
    } finally {
      this.busy = false;
    }
    await this.load();
    void loadSession(); // the mark in the page corner follows /me
  }

  private open(e?: Event) {
    e?.preventDefault();
    const f = this.form;
    if (!f) return;
    if (!f.name.trim()) {
      this.formError = sup('needName');
      return;
    }
    this.formError = '';
    void this.run(async () => {
      const r = await openSupportWindow({ ...f, name: f.name.trim() });
      this.form = null;
      this.showLink(r.link, r.window.username);
    }, (text) => (this.formError = text));
  }

  private showLink(link: { path: string; url: string | null; expires_at: string }, username: string) {
    this.copied = false;
    this.link = { text: supportLinkText(link, username), until: link.expires_at, username, full: !!link.url };
  }

  private async again(w: SupportWindow) {
    if (!(await confirmDialog({ heading: sup('newLink'), body: sup('linkBody'), confirmLabel: sup('newLink') }))) return;
    await this.run(async () => {
      const r = await newSupportLink(w.id);
      this.showLink(r.link, r.window.username);
    }, (text) => (this.error = text));
  }

  private async end(w: SupportWindow) {
    if (!(await confirmDialog({ heading: sup('endTitle'), body: sup('endBody', { name: w.name }), danger: true, confirmLabel: sup('endNow') }))) return;
    await this.run(async () => {
      await endSupportWindow(w.id);
    }, (text) => (this.error = text));
  }

  private async copy() {
    if (!this.link) return;
    try {
      await navigator.clipboard.writeText(this.link.text);
      this.copied = true;
    } catch {
      this.copied = false;
    }
  }

  /** What was done in a window, in a few words (counted by the server from the audit log). */
  private words(w: SupportWindow): string {
    const s = w.summary;
    if (!s.sign_ins && !s.checks && !s.cameras.length) return sup('s_none');
    const out = [s.sign_ins === 1 ? sup('s_signIn1') : sup('s_signIns', { n: s.sign_ins })];
    if (s.checks) out.push(s.checks === 1 ? sup('s_check1') : sup('s_checks', { n: s.checks }));
    if (s.diagnostics) out.push(sup('s_diag'));
    if (s.cameras.length) out.push(sup('s_cameras', { list: s.cameras.slice(0, 3).map((c) => c.name).join(', ') + (s.cameras.length > 3 ? ` +${s.cameras.length - 3}` : '') }));
    if (s.refused) out.push(s.refused === 1 ? sup('s_refused1') : sup('s_refused', { n: s.refused }));
    return out.join(' · ');
  }

  private ended(w: SupportWindow): string {
    return `${sup(`r_${w.ended_reason ?? 'time'}` as SupportKey, { who: w.ended_by ?? '' })} · ${fmtWhen(w.ended_at)}`;
  }

  private renderOpen(w: SupportWindow): TemplateResult {
    const inNow = w.signed_in > 0;
    return html`<div class="head" data-support-open=${w.id}>
        <div class="text">
          <h3>${sup('title')} <sw-badge kind="live" label=${sup('isOpen')}></sw-badge></h3>
          <div class="left" data-support-left>${sup('left', { t: leftText(this.countdown.seconds) })}</div>
          <div class="sub"><bdi>${w.name}</bdi> · ${sup('until', { t: fmtWhen(w.ends_at) })} · ${inNow ? sup('signedIn') : w.summary.sign_ins ? sup('wasIn', { t: fmtWhen(w.summary.last_seen_at) }) : sup('notYet')}</div>
          <div class="muted">${sup('openedBy', { who: w.opened_by })} · <span>${sup('user', { u: w.username })}</span>${w.live ? ` · ${sup('live')}` : ''}${w.diagnostics ? ` · ${sup('diag')}` : ''}</div>
          ${w.summary.sign_ins ? html`<div class="muted" data-support-summary>${this.words(w)}</div>` : nothing}
        </div>
        <div class="actions">
          <sw-button icon="link" ?disabled=${this.busy} data-support-newlink @click=${() => void this.again(w)}>${sup('newLink')}</sw-button>
          <sw-button variant="danger" ?disabled=${this.busy} data-support-end @click=${() => void this.end(w)}>${sup('endNow')}</sw-button>
        </div>
      </div>`;
  }

  private renderClosed(d: SupportWindows): TemplateResult {
    const last = d.recent[0];
    return html`<div class="head" data-support-closed>
        <div class="text">
          <h3>${sup('title')}</h3>
          <div class="sub">${!d.remote_enabled ? sup('needRemote') : !d.sign_in_enabled ? sup('needSignIn') : sup('sub')}</div>
          ${last ? html`<div class="muted" data-support-last>${sup('last')}: <bdi>${last.name}</bdi> · ${this.ended(last)} · ${this.words(last)}</div>` : nothing}
        </div>
        <div class="actions">
          ${d.recent.length > 1 ? html`<sw-button variant="ghost" data-support-history @click=${() => (this.history = true)}>${sup('history')}</sw-button>` : nothing}
          ${d.can_open ? html`<sw-button variant="primary" icon="clock" data-support-new @click=${() => { this.form = { ...EMPTY }; this.formError = ''; }}>${sup('openBtn')}</sw-button>` : nothing}
        </div>
      </div>`;
  }

  private renderForm(f: OpenWindow): TemplateResult {
    return html`<sw-dialog open heading=${sup('openBtn')} ?locked=${this.busy} data-support-dialog @close=${() => (this.form = null)}>
      <form class="form" novalidate @submit=${(e: Event) => this.open(e)}>
        <sw-field label=${sup('name')}><input maxlength="60" autocomplete="off" aria-label=${sup('name')} .value=${f.name} ?disabled=${this.busy} data-support-name
          @input=${(e: Event) => (this.form = { ...f, name: (e.target as HTMLInputElement).value })} /></sw-field>
        <sw-field label=${sup('duration')}><sw-segmented block radio .options=${DURATIONS.map((d) => ({ value: d, label: sup(`d_${d}` as SupportKey) }))} .value=${f.duration} label=${sup('duration')}
          ?disabled=${this.busy} data-support-duration @change=${(e: CustomEvent<{ value: OpenWindow['duration'] }>) => (this.form = { ...f, duration: e.detail.value })}></sw-segmented></sw-field>
        <div class="sub">${sup('sees')}</div>
        <sw-toggle label=${sup('alsoLive')} ?checked=${f.live} ?disabled=${this.busy} data-support-live @change=${(e: Event) => (this.form = { ...f, live: toggled(e) })}></sw-toggle>
        <sw-toggle label=${sup('alsoDiag')} ?checked=${f.diagnostics} ?disabled=${this.busy} data-support-diag @change=${(e: Event) => (this.form = { ...f, diagnostics: toggled(e) })}></sw-toggle>
        <div class="muted" data-support-diag-holds>${sup('diagHolds')}</div>
        ${this.formError ? html`<div class="err" role="alert" data-support-form-error>${this.formError}</div>` : nothing}
      </form>
      <sw-button slot="footer" variant="ghost" ?disabled=${this.busy} @click=${() => (this.form = null)}>${sup('cancel')}</sw-button>
      <sw-button slot="footer" variant="primary" ?disabled=${this.busy} data-support-create @click=${() => this.open()}>${sup('create')}</sw-button>
    </sw-dialog>`;
  }

  private renderLink(l: NonNullable<SupportWindowCard['link']>): TemplateResult {
    return html`<sw-dialog open heading=${sup('linkTitle')} data-support-link @close=${() => (this.link = null)}>
      <div class="form">
        <div class="sub">${sup('linkOnce', { t: fmtWhen(l.until) })}</div>
        <div class="link" data-support-link-text>${l.text}</div>
        ${l.full ? nothing : html`<div class="sub">${sup('noUrl')}</div>`}
        <div class="muted">${sup('user', { u: l.username })}</div>
      </div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.link = null)}>${sup('close')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="copy" data-support-copy @click=${() => void this.copy()}>${this.copied ? sup('copied') : sup('copy')}</sw-button>
    </sw-dialog>`;
  }

  private renderHistory(d: SupportWindows): TemplateResult {
    return html`<sw-dialog open heading=${sup('history')} data-support-history-dialog @close=${() => (this.history = false)}>
      <ul>${d.recent.map((w) => html`<li data-support-past=${w.id}><strong><bdi>${w.name}</bdi> · ${sup(`d_${w.duration}` as SupportKey)}</strong>
        <span class="sub">${sup('openedBy', { who: w.opened_by })} · ${fmtWhen(w.opened_at)}</span>
        <span class="sub">${this.ended(w)}</span><span class="muted">${this.words(w)}</span></li>`)}</ul>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.history = false)}>${sup('close')}</sw-button>
    </sw-dialog>`;
  }

  render() {
    const d = this.data;
    if (!d) {
      return this.error
        ? html`<sw-card><div class="head"><div class="text err" role="alert" data-support-error>${this.error}</div><sw-button @click=${() => void this.load()}>${sup('retry')}</sw-button></div></sw-card>`
        : nothing;
    }
    return html`<sw-card data-support-window>
        ${d.open ? this.renderOpen(d.open) : this.renderClosed(d)}
        ${this.error ? html`<div class="err" role="alert" data-support-error>${this.error}</div>` : nothing}
      </sw-card>
      ${this.form ? this.renderForm(this.form) : nothing}
      ${this.link ? this.renderLink(this.link) : nothing}
      ${this.history ? this.renderHistory(d) : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'support-window-card': SupportWindowCard;
  }
}
