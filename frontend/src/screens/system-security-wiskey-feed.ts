import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import { toggled } from '../components/sw-toggle';
import { describeError } from '../api/client';
import {
  checkFeed, downloadFeed, feedChanges, feedTone, feedUrlOk, getFeed, installLatest, intervalChoices, licenseNote, licenseOk, megabytes, offeredRows,
  oneClickButton, oneClickTone, packageRefusal, putFeed, readyRows, refusalCode, type FeedEntry, type FeedView, type PackageRow, type PackageView,
} from '../api/wiskey-package';
import { dayTimeText } from '../api/day-format';
import { ltrIsolate } from '../i18n/bidi';
import { statusStyles } from '../access-control/status-css';
import { wpt, wptOf } from '../i18n/wiskey-package';

const POLL_MS = 3000;

interface Form {
  url: string;
  license: string;
  channel: 'stable' | 'lab';
  interval_h: number;
  auto_download: boolean;
  auto_install: boolean;
}

function when(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : ltrIsolate(dayTimeText(d));
}

/**
 * WISKEY-FEED-2600: the "updates source" part of the WisKey version card (Settings > Security > access-control). The state of the
 * source, the last and the next check, the last error in Hebrew, "check now", the packages it downloaded that wait for the install
 * click, the versions it offers (a download button when automatic download is off) and the source's settings. The license key is
 * write-only: the form shows "set, ending in 1234" and an empty field keeps it. The server checks and decides everything.
 * WISKEY-ONECLICK-2630: on top, the one-click line - the server's one state (`one_click`) in words and ONE button: "install WisKey" /
 * "update to X" (the server downloads, verifies and installs; nothing is called installed before the files on disk say so). While the
 * site's download key is missing, the line carries the key field and "save and install".
 * Events: `wp-feed-changed` (a run stored a package: the card reloads its list), `wp-feed-install` ({version}: the card's own install
 * dialog, with its backup and confirmation).
 */
@customElement('system-security-wiskey-feed')
export class SystemSecurityWiskeyFeed extends LitElement {
  @property({ attribute: false }) packages: PackageView | null = null;
  @property({ type: Boolean }) editable = false;
  @state() private feed: FeedView | null = null;
  @state() private concealed = false;
  @state() private failed = '';
  @state() private busy = false;
  @state() private editing = false;
  @state() private form: Form | null = null;
  @state() private formError = '';
  @state() private notice = '';
  @state() private error = '';
  @state() private key = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  static styles = [
    statusStyles,
    css`
      :host { display: block; }
      .sec { padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .head { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; }
      .head h4 { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); }
      .grow { flex: 1 1 auto; }
      .x { margin: var(--sw-s-1) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .pill { display: inline-flex; align-items: center; min-block-size: var(--sw-s-6); padding: 0 calc(var(--sw-s-5) / 2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); background: var(--sw-surface-3, var(--sw-border)); color: var(--sw-text-2); }
      .pill[data-tone='ok'] { background: var(--sw-success-bg, var(--sw-toggle-on)); color: var(--sw-success-text, var(--sw-text)); }
      .pill[data-tone='warn'] { background: var(--sw-warning-soft, var(--sw-surface-3)); color: var(--sw-text); }
      .pill[data-tone='danger'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-2) var(--sw-s-3h); margin-block-start: var(--sw-s-3); }
      .facts .l { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .facts .v { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); overflow-wrap: anywhere; }
      .ver { font-family: var(--sw-font-mono, monospace); direction: ltr; unicode-bidi: isolate; }
      .err-line { margin: var(--sw-s-2) 0 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
      .ok-line { margin: var(--sw-s-2) 0 0; color: var(--sw-text); font-size: var(--sw-fs-sm); }
      h5 { margin: var(--sw-s-3) 0 var(--sw-s-1); color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-bold); }
      .row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-1) var(--sw-s-3h); align-items: center; padding: var(--sw-s-1h) 0; }
      .row + .row { border-block-start: thin solid var(--sw-border); }
      .row .t { margin: 0; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); }
      .form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3) var(--sw-s-3h); margin-block-start: var(--sw-s-3); }
      .form .wide { grid-column: 1 / -1; }
      .form input, .form select { inline-size: 100%; box-sizing: border-box; }
      .form .note { margin: var(--sw-s-1) 0 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .sw-line { display: flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; flex-wrap: wrap; }
      .oc { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: center; margin-block-start: var(--sw-s-3); padding: var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-md, var(--sw-s-2)); }
      .oc .oc-t { margin: 0; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); }
      .oc .wide { grid-column: 1 / -1; }
      .oc .oc-key { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: end; }
      .oc .oc-key input { inline-size: 100%; box-sizing: border-box; }
      .oc .note { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      @media (max-width: 47.9375em) {
        .facts, .form, .oc, .oc .oc-key { grid-template-columns: minmax(0, 1fr); }
        .row { grid-template-columns: minmax(0, 1fr); }
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }

  private async load(): Promise<void> {
    const wasRunning = this.feed?.running ?? false;
    try {
      this.feed = await getFeed();
      this.failed = '';
    } catch (err) {
      if (packageRefusal(err) === 'forbidden') this.concealed = true;
      else this.failed = describeError(err);
      return;
    }
    if (wasRunning && !this.feed.running) this.finished();
    this.follow();
  }

  /** While a run goes on (a long download), the view is read again every few seconds. */
  private follow(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = this.feed?.running && this.isConnected ? setTimeout(() => void this.load(), POLL_MS) : undefined;
  }

  private finished(): void {
    const v = this.feed;
    if (!v) return;
    if (v.state === 'error') this.error = wptOf('fe_', v.last_code) ?? wpt('fs_error');
    else this.notice = wptOf('fd_', v.last_code) ?? wpt('lastOk');
    this.dispatchEvent(new CustomEvent('wp-feed-changed', { bubbles: true, composed: true }));
  }

  private refusalText(err: unknown): string {
    if (packageRefusal(err) === 'forbidden') return wpt('forbidden');
    return wptOf('code_', refusalCode(err)) ?? `${wpt('failed')} · ${describeError(err)}`;
  }

  private async run(action: () => Promise<FeedView>): Promise<void> {
    if (this.busy || !this.editable) return;
    this.busy = true;
    this.error = '';
    this.notice = '';
    try {
      this.feed = await action();
      if (!this.feed.running) this.finished();
      this.follow();
    } catch (err) {
      this.error = this.refusalText(err);
    } finally {
      this.busy = false;
    }
  }

  /** WISKEY-ONECLICK-2630: the site's key typed into the one-click line: saved first (write-only), then the same one click. */
  private async saveKeyAndInstall(): Promise<void> {
    const key = this.key.trim();
    if (!licenseOk(key)) {
      this.error = wpt('licenseInvalid');
      return;
    }
    await this.run(async () => {
      await putFeed({ license: key });
      this.key = '';
      return installLatest();
    });
  }

  private oneClick(v: FeedView) {
    const o = v.one_click;
    const dis = !this.editable || this.busy || v.running;
    const button = oneClickButton(o);
    const vars = { installed: o.installed_version ?? '', version: o.target_version ?? '' };
    return html`<div class="oc" data-wf-oneclick data-state=${o.state}>
      <p class="oc-t"><span>${wpt('ocTitle')}</span>
        <span class="pill" data-tone=${oneClickTone(o)} data-wf-oneclick-state=${o.state}>${wptOf('oc_', o.state, undefined, vars) ?? o.state}</span></p>
      ${button ? html`<sw-button variant="primary" size="sm" icon="download" data-wf-oneclick-run ?disabled=${dis}
        @click=${() => void this.run(installLatest)}>${wpt(button, vars)}</sw-button>` : html`<span></span>`}
      ${o.state === 'problem' && o.problem_code ? html`<p class="err-line wide" role="alert" data-wf-oneclick-problem=${o.problem_code}>${
        wptOf('fe_', o.problem_code) ?? wptOf('st_', o.problem_code) ?? o.problem_code}</p>` : nothing}
      ${o.state === 'needs_key' && this.editable ? html`<div class="oc-key wide">
        <sw-field label=${wpt('fLicense')} hint=${wpt('ocKeyHint')}><input type="password" dir="ltr" autocomplete="new-password" spellcheck="false"
          data-wf-oneclick-key .value=${this.key} @input=${(e: Event) => { this.key = (e.target as HTMLInputElement).value; }} /></sw-field>
        <sw-button variant="primary" data-wf-oneclick-save ?disabled=${dis || !this.key.trim()} @click=${() => void this.saveKeyAndInstall()}>${wpt('ocSaveInstall')}</sw-button>
      </div>` : nothing}
      ${o.state === 'needs_source' && this.editable && !this.editing ? html`<div class="wide"><sw-button size="sm" variant="secondary" data-wf-oneclick-settings
        ?disabled=${this.busy} @click=${() => this.openForm()}>${wpt('ocOpenSettings')}</sw-button></div>` : nothing}
      <p class="note wide">${wpt('ocNote')}</p>
    </div>`;
  }

  private openForm(): void {
    const v = this.feed;
    if (!v) return;
    this.form = { url: v.url_default ? '' : v.url ?? '', license: '', channel: v.channel === 'lab' ? 'lab' : 'stable', interval_h: v.interval_h,
      auto_download: v.auto_download, auto_install: v.auto_install };
    this.formError = '';
    this.editing = true;
  }

  private toggleForm(): void {
    if (!this.editing) {
      this.openForm();
      return;
    }
    this.editing = false;
    this.form = null;
  }

  /** a change to the draft form only; the server is reached by save() (the switches here are draft switches, not save-at-once) */
  private editForm(p: Partial<Form>): void {
    if (this.form) this.form = { ...this.form, ...p };
  }

  private async save(clearLicense = false): Promise<void> {
    const v = this.feed;
    const f = this.form;
    if (!v || !f || this.busy || !this.editable) return;
    if (f.url.trim() && !feedUrlOk(f.url)) {
      this.formError = wpt('urlInvalid');
      return;
    }
    if (f.license && !licenseOk(f.license)) {
      this.formError = wpt('licenseInvalid');
      return;
    }
    const changes = clearLicense ? { clear_license: true } : feedChanges(v, f);
    this.busy = true;
    this.formError = '';
    try {
      this.feed = await putFeed(changes);
      this.editing = false;
      this.form = null;
      this.notice = wpt('saved');
    } catch (err) {
      this.formError = this.refusalText(err);
    } finally {
      this.busy = false;
    }
  }

  private facts(v: FeedView) {
    return html`<div class="facts" data-wf-facts>
      <div><p class="l">${wpt('lastCheck')}</p><p class="v" data-wf-last>${when(v.last_check_at)}</p></div>
      <div><p class="l">${wpt('nextCheck')}</p><p class="v" data-wf-next>${v.next_check_at ? when(v.next_check_at) : wpt('noNextCheck')}</p></div>
      <div><p class="l">${wpt('feedChannel')}</p><p class="v" data-wf-channel=${v.channel_effective}>${wptOf('ch_', v.channel_effective) ?? v.channel_effective}</p></div>
    </div>
    ${v.state === 'error' && v.last_error ? html`<p class="err-line" role="alert" data-wf-error=${v.last_error.code}>${wpt('lastError')}:
      ${wptOf('fe_', v.last_error.code) ?? wptOf('st_', v.last_error.code) ?? v.last_error.code} · ${when(v.last_error.at)}</p>` : nothing}`;
  }

  private ready(rows: PackageRow[]) {
    if (!rows.length) return nothing;
    const dis = !this.editable || this.busy;
    return html`<h5>${wpt('readyTitle')}</h5>
      ${rows.map((p) => html`<div class="row" data-wf-ready=${p.version}>
        <p class="t"><span class="ver">${p.version}</span><span class="pill" data-tone=${p.channel === 'stable' ? 'ok' : 'warn'}>${wptOf('ch_', p.channel) ?? p.channel}</span></p>
        <sw-button variant="primary" size="sm" data-wf-install ?disabled=${dis}
          @click=${() => this.dispatchEvent(new CustomEvent('wp-feed-install', { detail: { version: p.version }, bubbles: true, composed: true }))}>${wpt('install')}</sw-button>
      </div>`)}`;
  }

  private offered(v: FeedView) {
    const { offered, blocked } = offeredRows(v);
    if (!offered.length && !blocked.length) return nothing;
    const dis = !this.editable || this.busy || v.running;
    const row = (e: FeedEntry, action: boolean) => html`<div class="row" data-wf-entry=${e.version} data-status=${e.status}>
      <p class="t"><span class="ver">${e.version}</span><span class="x">${wpt('sizeMb', { mb: megabytes(e.size) })}</span>
        ${action ? nothing : html`<span class="pill" data-tone="danger">${wptOf('st_', e.status) ?? e.status}${e.rejected_code ? html` · ${wptOf('fe_', e.rejected_code) ?? e.rejected_code}` : nothing}</span>`}</p>
      ${action ? html`<sw-button variant="secondary" size="sm" icon="download" data-wf-download ?disabled=${dis}
        @click=${() => void this.run(() => downloadFeed(e.version))}>${wpt('download')}</sw-button>` : html`<span></span>`}
    </div>`;
    return html`<h5>${wpt('offeredTitle')}</h5>${offered.map((e) => row(e, true))}${blocked.map((e) => row(e, false))}`;
  }

  private settingsForm(v: FeedView) {
    const f = this.form;
    if (!this.editing || !f) return nothing;
    const lic = wpt(licenseNote(v), { last4: v.license_last4 ?? '' });
    return html`<div class="form" data-wf-form>
      <sw-field class="wide" label=${wpt('fUrl')} hint=${v.url_default ? wpt('fUrlDefault') : wpt('fUrlHint')}><input type="url" dir="ltr" inputmode="url" autocomplete="off" spellcheck="false"
        data-wf-url .value=${f.url} @input=${(e: Event) => this.editForm({ url: (e.target as HTMLInputElement).value })} /></sw-field>
      <div class="wide"><sw-field label=${wpt('fLicense')}><input type="password" dir="ltr" autocomplete="new-password" spellcheck="false"
        data-wf-license .value=${f.license} @input=${(e: Event) => this.editForm({ license: (e.target as HTMLInputElement).value })} /></sw-field>
        <p class="note" data-wf-license-state>${lic}</p></div>
      <sw-field label=${wpt('feedChannel')} hint=${v.lab_site ? '' : wpt('fChannelLabOnly')}><select data-wf-channel-select
        @change=${(e: Event) => this.editForm({ channel: (e.target as HTMLSelectElement).value === 'lab' ? 'lab' : 'stable' })}>
        <option value="stable" ?selected=${f.channel === 'stable'}>${wpt('ch_stable')}</option>
        <option value="lab" ?selected=${f.channel === 'lab'} ?disabled=${!v.lab_site}>${wpt('ch_lab')}</option></select></sw-field>
      <sw-field label=${wpt('fInterval')}><select data-wf-interval
        @change=${(e: Event) => this.editForm({ interval_h: Number((e.target as HTMLSelectElement).value) })}>
        ${intervalChoices(f.interval_h).map((n) => html`<option value=${n} ?selected=${n === f.interval_h}>${n === 0 ? wpt('intervalOff') : n === 1 ? wpt('intervalHour') : wpt('intervalHours', { n })}</option>`)}</select></sw-field>
      <label class="sw-line wide"><sw-toggle size="sm" labelHidden in-label label=${wpt('fAutoDownload')} data-wf-auto-download .checked=${f.auto_download}
        @change=${(e: Event) => this.editForm({ auto_download: toggled(e) })}></sw-toggle><span>${wpt('fAutoDownload')}</span></label>
      <div class="wide"><label class="sw-line"><sw-toggle size="sm" labelHidden in-label label=${wpt('fAutoInstall')} data-wf-auto-install .checked=${f.auto_install}
        @change=${(e: Event) => this.editForm({ auto_install: toggled(e) })}></sw-toggle><span>${wpt('fAutoInstall')}</span></label>
        <p class="note">${wpt('fAutoInstallHint')}</p></div>
      ${this.formError ? html`<p class="err-line wide" role="alert" data-wf-form-error>${this.formError}</p>` : nothing}
      <div class="foot wide">
        ${v.license_set || v.license_unreadable ? html`<sw-button variant="ghost" data-wf-clear-license ?disabled=${this.busy} @click=${() => void this.save(true)}>${wpt('fClearLicense')}</sw-button>` : nothing}
        <sw-button variant="ghost" data-wf-form-cancel ?disabled=${this.busy} @click=${() => { this.editing = false; this.form = null; }}>${wpt('cancel')}</sw-button>
        <sw-button variant="primary" data-wf-save ?disabled=${this.busy} @click=${() => void this.save()}>${wpt('save')}</sw-button>
      </div>
    </div>`;
  }

  render() {
    if (this.concealed) return nothing;
    const v = this.feed;
    if (!v) {
      return this.failed ? html`<div class="sec" data-wf><p class="err-line" data-wf-load-error>${wpt('loadFailed')} · ${this.failed}</p></div>` : nothing;
    }
    const running = v.running || this.busy;
    return html`<div class="sec" data-wf data-state=${v.state}>
      <div class="head">
        <h4>${wpt('feedTitle')}</h4>
        <span class="pill" data-tone=${feedTone(v)} data-wf-state=${v.state}>${wptOf('fs_', v.state) ?? v.state}</span>
        <span class="grow"></span>
        <sw-button size="sm" variant="secondary" icon="refresh" data-wf-check ?disabled=${!this.editable || running || v.state === 'not_configured'}
          @click=${() => void this.run(checkFeed)}>${wpt(running ? 'checking' : 'checkNow')}</sw-button>
        ${this.editable ? html`<sw-button size="sm" variant="ghost" data-wf-edit ?disabled=${this.busy}
          @click=${() => this.toggleForm()}>${wpt(this.editing ? 'feedSettingsClose' : 'feedSettings')}</sw-button>` : nothing}
      </div>
      <p class="x">${wpt('feedLead')}</p>
      ${this.oneClick(v)}
      ${this.facts(v)}
      ${this.error ? html`<p class="err-line" role="alert" data-wf-run-error>${this.error}</p>` : nothing}
      ${this.notice && !this.error ? html`<p class="ok-line" role="status" data-wf-notice>${this.notice}</p>` : nothing}
      ${this.ready(readyRows(this.packages))}
      ${this.offered(v)}
      ${this.settingsForm(v)}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-security-wiskey-feed': SystemSecurityWiskeyFeed;
  }
}
