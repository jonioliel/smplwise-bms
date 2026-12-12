import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-dialog';
import '../components/sw-state-panel';
import { toggled } from '../components/sw-toggle';
import { describeError } from '../api/client';
import {
  bundleOffer, findingsOf, getPackages, installPackage, integrityTone, megabytes, offerOf, packageRefusal, putBundleAuto, putLabSite,
  refusalCode, restartDone, rollbackPackage, uploadPackage, type PackageFinding, type PackageRow, type PackageView,
} from '../api/wiskey-package';
import { dayTimeText } from '../api/day-format';
import { ltrIsolate } from '../i18n/bidi';
import { can, isApi } from '../api/session';
import { statusStyles } from '../access-control/status-css';
import { wpt, wptOf } from '../i18n/wiskey-package';
import './system-security-wiskey-feed';

type Pending =
  | { kind: 'install'; version: string; older: boolean }
  | { kind: 'rollback'; version: string }
  | { kind: 'site'; lab: boolean }
  | { kind: 'bundleAuto'; on: boolean }
  | { kind: 'restart' };

const MAX_FINDINGS = 6;

function when(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : ltrIsolate(dayTimeText(d));
}

/**
 * WISKEY-PKG-2590: the "WisKey version" card of Settings > Security > access-control (#/system/security/wiskey). The installed version
 * and whether its files still match the package it came from, the available signed packages (stored + bundled: version, channel, dates,
 * acceptance, the Hebrew changelog), upload, install (confirmation; an older version needs an explicit approval), rollback, the site
 * type (lab / customer) and the "restart needed" notice. The server verifies and decides everything; a refusal is worded from its
 * closed code and the verifier's finding codes. Hidden for a non-administrator (the screen above already shows the forbidden panel).
 * WISKEY-FEED-2600: below the packages, the updates source (system-security-wiskey-feed): its install buttons open this card's own
 * install dialog, and a run that stored a package reloads the list here.
 * WISKEY-BUNDLE-2631: above the packages, the WisKey package included in this version: "WisKey <version> כלולה בגרסה - התקן" when it is
 * newer than the installed one (or WisKey is absent), through the same install dialog and route; the automatic switch beside a valid
 * package; a quiet foot-note when the included package was refused. Nothing at all when the version includes no package.
 */
@customElement('system-security-wiskey-package')
export class SystemSecurityWiskeyPackage extends LitElement {
  @state() private loading = true;
  @state() private failed = '';
  @state() private concealed = false;
  @state() private view: PackageView | null = null;
  @state() private pending: Pending | null = null;
  @state() private olderAck = false;
  @state() private busy = false;
  @state() private uploading = false;
  @state() private dlgError = '';
  @state() private error = '';
  @state() private errorFindings: PackageFinding[] = [];
  @state() private notice = '';

  static styles = [
    statusStyles,
    css`
      /* TRAIN-2590-CLEANUP: every size on the design tokens (no px literal); hairlines are 'thin'; the phone width is 47.9375em (767px) */
      :host { display: block; margin-block-start: var(--sw-s-4); }
      .hd { margin: 0; padding: var(--sw-s-3h) var(--sw-s-3h) 0; color: var(--sw-heading); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); }
      .lead { margin: var(--sw-s-1) 0 0; padding: 0 var(--sw-s-3h) var(--sw-s-3h); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-block-start: thin solid var(--sw-border); }
      .fact { padding: var(--sw-s-3) var(--sw-s-3h); min-inline-size: 0; }
      .fact + .fact { border-inline-start: thin solid var(--sw-border); }
      .fact .l { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .fact .v { margin: var(--sw-s-1) 0 0; color: var(--sw-heading); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); overflow-wrap: anywhere; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; }
      .fact .s { margin: var(--sw-s-1) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow-wrap: anywhere; }
      .ver, .code { font-family: var(--sw-font-mono, monospace); direction: ltr; unicode-bidi: isolate; }
      .pill { display: inline-flex; align-items: center; min-block-size: var(--sw-s-6); padding: 0 calc(var(--sw-s-5) / 2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); background: var(--sw-surface-3, var(--sw-border)); color: var(--sw-text-2); }
      .pill[data-tone='ok'] { background: var(--sw-success-bg, var(--sw-toggle-on)); color: var(--sw-success-text, var(--sw-text)); }
      .pill[data-tone='warn'] { background: var(--sw-warning-soft, var(--sw-surface-3)); color: var(--sw-text); }
      .pill[data-tone='danger'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .sec { padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .sec h4 { margin: 0 0 var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); }
      .pkg { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-1h) var(--sw-s-3h); align-items: center; padding: calc(var(--sw-s-5) / 2) 0; }
      .pkg + .pkg { border-block-start: thin solid var(--sw-border); }
      .pkg .t { margin: 0; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); }
      .pkg .x { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .pkg details { grid-column: 1 / -1; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .pkg details summary { cursor: pointer; color: var(--sw-text-2); }
      .pkg details p { margin: var(--sw-s-1h) 0 0; white-space: pre-line; }
      .actions { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .actions .hint { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .upl input[type='file'] { position: absolute; inline-size: 0; block-size: 0; opacity: 0; pointer-events: none; }
      .msg { padding: 0 var(--sw-s-3h) var(--sw-s-3h); }
      .msg.top { padding-block-start: var(--sw-s-3h); }
      .flist { margin: var(--sw-s-1h) 0 0; padding: 0; list-style: none; display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); }
      .flist .code { color: var(--sw-text-3); font-size: var(--sw-fs-xs); overflow-wrap: anywhere; }
      .restart { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: center; padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); background: var(--sw-warning-soft, var(--sw-surface-2)); }
      .restart .t { margin: 0; color: var(--sw-heading); font-weight: var(--sw-fw-bold); font-size: var(--sw-fs-md); display: flex; gap: var(--sw-s-2); align-items: center; }
      .restart .x { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .foot-note { margin: 0; padding: calc(var(--sw-s-5) / 2) var(--sw-s-3h) var(--sw-s-3h); color: var(--sw-text-3); font-size: var(--sw-fs-xs); border-block-start: thin solid var(--sw-border); }
      .ack { display: flex; gap: var(--sw-s-2); align-items: center; margin-block-start: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .err-line { margin: calc(var(--sw-s-5) / 2) 0 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
      .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; flex-wrap: wrap; margin-block-start: var(--sw-s-3h); }
      .bundle { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: center; padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .bundle .t { margin: 0; color: var(--sw-heading); font-weight: var(--sw-fw-bold); font-size: var(--sw-fs-md); display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; }
      .bundle .x { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .bundle .auto { grid-column: 1 / -1; display: flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .bundle .auto .x { display: block; margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      @media (max-width: 47.9375em) {
        .facts { grid-template-columns: minmax(0, 1fr); }
        .fact + .fact { border-inline-start: 0; border-block-start: thin solid var(--sw-border); }
        .pkg, .restart, .bundle { grid-template-columns: minmax(0, 1fr); }
        .actions sw-button, .actions .upl { flex: 1 1 100%; }
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading = true;
    this.failed = '';
    try {
      this.view = await getPackages();
    } catch (err) {
      if (packageRefusal(err) === 'forbidden') this.concealed = true;
      else this.failed = describeError(err);
    } finally {
      this.loading = false;
    }
  }

  /** The list again without the loading panel (the updates source below keeps its own state). */
  private async refresh(): Promise<void> {
    try {
      this.view = await getPackages();
    } catch {
      // the next action or visit shows the error; the card keeps what it has
    }
  }

  private get canEdit(): boolean {
    return !isApi() || can('system.configure');
  }

  private refusalText(err: unknown): string {
    const kind = packageRefusal(err);
    if (kind === 'forbidden') return wpt('forbidden');
    if (kind === 'too_large') return wpt('tooLarge');
    return wptOf('code_', refusalCode(err)) ?? `${wpt('failed')} · ${describeError(err)}`;
  }

  private clearMessages(): void {
    this.error = '';
    this.errorFindings = [];
    this.notice = '';
  }

  private ask(p: Pending): void {
    if (this.busy || !this.canEdit) return;
    this.clearMessages();
    this.dlgError = '';
    this.olderAck = false;
    this.pending = p;
  }

  private async onFile(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploading || !this.canEdit) return;
    this.clearMessages();
    this.uploading = true;
    try {
      this.view = await uploadPackage(file);
      this.notice = wptOf('done_', this.view.last_result?.code) ?? wpt('lastOk');
    } catch (err) {
      this.error = this.refusalText(err);
      this.errorFindings = findingsOf(err);
    } finally {
      this.uploading = false;
    }
  }

  private async confirm(): Promise<void> {
    const p = this.pending;
    if (!p || this.busy) return;
    if (p.kind === 'install' && p.older && !this.olderAck) return;
    this.busy = true;
    this.dlgError = '';
    try {
      if (p.kind === 'install') this.view = await installPackage(p.version, p.older);
      else if (p.kind === 'rollback') this.view = await rollbackPackage();
      else if (p.kind === 'site') this.view = await putLabSite(p.lab);
      else if (p.kind === 'bundleAuto') this.view = await putBundleAuto(p.on);
      else this.view = await restartDone();
      if (p.kind === 'install' || p.kind === 'rollback') this.notice = wptOf('done_', this.view.last_result?.code) ?? wpt('lastOk');
      this.pending = null;
    } catch (err) {
      this.dlgError = this.refusalText(err);
      const f = findingsOf(err);
      if (f.length) {
        this.pending = null;
        this.error = this.dlgError;
        this.errorFindings = f;
      }
    } finally {
      this.busy = false;
    }
  }

  private findingList(list: PackageFinding[]) {
    if (!list.length) return nothing;
    const shown = list.slice(0, MAX_FINDINGS);
    return html`<ul class="flist" data-wp-findings>${shown.map((f) => html`<li data-wp-finding=${f.code}>${wptOf('f_', f.code) ?? wpt('details')}
      <span class="code">${f.code}${f.detail ? ` · ${f.detail}` : ''}</span></li>`)}
      ${list.length > shown.length ? html`<li class="code">+${list.length - shown.length}</li>` : nothing}</ul>`;
  }

  private facts(v: PackageView) {
    const inst = v.installed;
    const present = inst.state === 'present';
    const version = v.ha_config === 'not_mapped' ? wpt('notMapped') : present ? inst.version ?? '—' : wpt('none');
    const tone = integrityTone(inst.integrity);
    return html`<div class="facts" data-wp-facts>
      <div class="fact" data-wp-fact="installed"><p class="l">${wpt('installed')}</p>
        <p class="v"><span class=${present ? 'ver' : ''} data-wp-installed-version>${version}</span></p>
        ${present ? html`<p class="s"><span class="pill" data-tone=${tone} data-wp-integrity=${inst.integrity}>${wptOf('int_', inst.integrity) ?? inst.integrity}</span>
          ${inst.integrity === 'modified' ? html` <span>${wpt('changedFiles', { n: inst.changed })}</span>` : nothing}</p>` : nothing}
      </div>
      <div class="fact" data-wp-fact="origin"><p class="l">${wpt('origin')}</p>
        <p class="v">${present ? wpt(inst.from_package ? 'originPackage' : 'originOther') : '—'}</p>
        ${inst.from_package && inst.installed_at ? html`<p class="s">${when(inst.installed_at)}</p>` : nothing}
      </div>
      <div class="fact" data-wp-fact="site"><p class="l">${wpt('site')}</p>
        <p class="v"><span data-wp-site=${v.lab_site ? 'lab' : 'customer'}>${wpt(v.lab_site ? 'siteLab' : 'siteCustomer')}</span>
          <sw-button size="sm" variant="ghost" data-wp-site-change ?disabled=${!this.canEdit || this.busy}
            @click=${() => this.ask({ kind: 'site', lab: !v.lab_site })}>${wpt('siteChange')}</sw-button></p>
      </div>
    </div>`;
  }

  private restart(v: PackageView) {
    if (!v.restart_needed) return nothing;
    return html`<div class="restart" role="status" data-wp-restart>
      <div><p class="t"><sw-icon name="warning" size="16"></sw-icon>${wpt('restartTitle')}</p><p class="x">${wpt('restartText')}</p></div>
      <sw-button variant="secondary" data-wp-restart-done ?disabled=${!this.canEdit || this.busy} @click=${() => this.ask({ kind: 'restart' })}>${wpt('restartDone')}</sw-button>
    </div>`;
  }

  private pkgRow(p: PackageRow) {
    const offer = offerOf(p);
    const changelog = document.documentElement.lang?.startsWith('en') ? p.changelog_en || p.changelog_he : p.changelog_he;
    const dis = !this.canEdit || this.busy || this.uploading;
    return html`<div class="pkg" data-wp-package=${p.version} data-channel=${p.channel} data-offer=${offer}>
      <div>
        <p class="t"><span class="ver">${p.version}</span>
          <span class="pill" data-tone=${p.channel === 'stable' ? 'ok' : 'warn'}>${wptOf('ch_', p.channel) ?? p.channel}</span>
          ${offer === 'installed' ? html`<span class="pill" data-tone="ok">${wpt('installedPill')}</span>` : nothing}
          ${offer === 'refused' || offer === 'downgrade' ? html`<span class="pill" data-wp-refused=${p.refused ?? ''}>${wptOf('ref_', p.refused) ?? p.refused}</span>` : nothing}</p>
        <p class="x">${wpt('builtAt')} ${when(p.built_at)} · ${p.accepted_at ? html`${wpt('acceptedAt')} ${when(p.accepted_at)}` : wptOf('src_', p.source)}
          · ${wpt('acceptance', { passed: p.acceptance.passed, not_run: p.acceptance.not_run })}</p>
      </div>
      ${offer === 'install' ? html`<sw-button variant="primary" data-wp-install ?disabled=${dis} @click=${() => this.ask({ kind: 'install', version: p.version, older: false })}>${wpt('install')}</sw-button>`
        : offer === 'downgrade' ? html`<sw-button variant="secondary" data-wp-install-older ?disabled=${dis} @click=${() => this.ask({ kind: 'install', version: p.version, older: true })}>${wpt('installOlder')}</sw-button>`
          : html`<span></span>`}
      ${changelog ? html`<details data-wp-changelog><summary>${wpt('changelog')}</summary><p>${changelog}</p></details>` : nothing}
    </div>`;
  }

  /** WISKEY-BUNDLE-2631: the package included in this version (nothing when there is none). */
  private bundleLine(v: PackageView) {
    const b = v.bundle;
    const offer = bundleOffer(b);
    if (offer === 'none' || offer === 'invalid') return nothing;
    const dis = !this.canEdit || this.busy || this.uploading;
    const version = b.version ?? '—';
    const head = offer === 'offer' ? html`<div><p class="t">${wpt('bl_included_newer', { version })}</p>
        ${b.installed_version ? html`<p class="x">${wpt('blInstalledNow', { installed: b.installed_version })}</p>` : nothing}</div>
      <sw-button variant="primary" data-wp-bundle-install ?disabled=${dis}
        @click=${() => this.ask({ kind: 'install', version, older: false })}>${wpt('blInstall')}</sw-button>`
      : offer === 'blocked' ? html`<div><p class="t">${wpt('bl_included_blocked', { version })}</p>
        ${b.blocked ? html`<p class="x" data-wp-bundle-blocked=${b.blocked}>${wptOf('code_', b.blocked) ?? b.blocked}</p>` : nothing}</div><span></span>`
        : nothing;
    return html`<div class="bundle" data-wp-bundle=${b.state} data-wp-bundle-version=${version}>
      ${head}
      <label class="auto"><sw-toggle size="sm" labelHidden in-label controlled label=${wpt('blAuto')} data-wp-bundle-auto .checked=${b.auto_install}
        ?disabled=${dis} @change=${(e: Event) => this.ask({ kind: 'bundleAuto', on: toggled(e) })}></sw-toggle>
        <span>${wpt('blAuto')}<span class="x" data-wp-bundle-auto-hint>${wpt('blAutoHint')}</span></span></label>
    </div>`;
  }

  private packages(v: PackageView) {
    return html`<div class="sec" data-wp-packages>
      <h4>${wpt('packagesTitle')}</h4>
      ${v.packages.length ? v.packages.map((p) => this.pkgRow(p)) : html`<p class="x" style="margin:0" data-wp-empty>${wpt('noPackages')}</p>`}
    </div>`;
  }

  private actions(v: PackageView) {
    const back = v.backups[0];
    const dis = !this.canEdit || this.busy || this.uploading;
    return html`<div class="actions" data-wp-actions>
      <label class="upl"><input type="file" accept=".zip,application/zip" data-wp-file ?disabled=${dis} @change=${(e: Event) => void this.onFile(e)} />
        <sw-button variant="secondary" icon="upload" data-wp-upload ?disabled=${dis}
          @click=${(e: Event) => ((e.currentTarget as HTMLElement).closest('label') as HTMLLabelElement | null)?.querySelector('input')?.click()}>${wpt(this.uploading ? 'uploading' : 'upload')}</sw-button></label>
      <span class="hint">${wpt('uploadLimit', { mb: megabytes(v.limits.max_zip_bytes) })}</span>
      ${back ? html`<sw-button variant="secondary" data-wp-rollback ?disabled=${dis} @click=${() => this.ask({ kind: 'rollback', version: back.version ?? '—' })}>${wpt('rollbackTo', { version: back.version ?? '—' })}</sw-button>
        <span class="hint" data-wp-backups>${wpt('backups', { n: v.backups.length })}</span>` : nothing}
    </div>`;
  }

  private messages(v: PackageView) {
    const last = v.last_result;
    const lastBad = !this.error && !this.notice && last && !last.ok;
    const bundleBad = bundleOffer(v.bundle) === 'invalid';
    return html`
      ${this.error ? html`<div class="msg top"><div class="note err" role="alert" data-wp-error><sw-icon name="warning" size="16"></sw-icon><span>${this.error}${this.findingList(this.errorFindings)}</span></div></div>` : nothing}
      ${this.notice && !this.error ? html`<div class="msg top"><div class="note info" role="status" data-wp-notice><sw-icon name="check" size="16"></sw-icon><span>${this.notice}</span></div></div>` : nothing}
      ${lastBad ? html`<div class="msg top"><div class="note stale" data-wp-last=${last.code}><sw-icon name="info" size="16"></sw-icon>
        <span>${wpt('lastFailed')}: ${wptOf('code_', last.code) ?? last.code}${last.version ? html` <span class="ver">${last.version}</span>` : nothing}${this.findingList(findingsOf(last.findings))}</span></div></div>` : nothing}
      ${bundleBad ? html`<div class="foot-note" data-wp-bundle-refused>${wpt('blInvalid')}${this.findingList(v.bundle.codes.map((code): PackageFinding => ({ code, level: 'error', detail: '' })))}</div>` : nothing}
      ${v.keys_pinned === 0 ? html`<p class="foot-note" data-wp-no-key>${wpt('noKey')}</p>` : nothing}`;
  }

  private dialog() {
    const p = this.pending;
    if (!p) return nothing;
    let heading = '';
    let text = '';
    if (p.kind === 'install') {
      heading = wpt(p.older ? 'downgradeQ' : 'installQ', { version: p.version });
      text = wpt(p.older ? 'downgradeText' : 'installText');
    } else if (p.kind === 'rollback') {
      heading = wpt('rollbackQ', { version: p.version });
      text = wpt('rollbackText');
    } else if (p.kind === 'site') {
      heading = wpt(p.lab ? 'siteLabQ' : 'siteCustomerQ');
      text = wpt(p.lab ? 'siteLabText' : 'siteCustomerText');
    } else if (p.kind === 'bundleAuto') {
      heading = wpt(p.on ? 'blAutoOnQ' : 'blAutoOffQ');
      text = wpt(p.on ? 'blAutoOnText' : 'blAutoOffText');
    } else {
      heading = wpt('restartQ');
      text = wpt('restartQText');
    }
    const older = p.kind === 'install' && p.older;
    const ok = !older || this.olderAck;
    const label = p.kind === 'install' ? wpt(older ? 'installOlder' : 'install') : p.kind === 'rollback' ? wpt('rollback') : wpt('confirm');
    return html`<sw-dialog open heading=${heading} data-wp-dialog=${p.kind} @close=${() => { if (!this.busy) this.pending = null; }}>
      <p style="margin:0">${text}</p>
      ${older ? html`<label class="ack"><sw-toggle size="sm" labelHidden in-label label=${wpt('downgradeAck')} data-wp-older-ack .checked=${this.olderAck}
        @change=${(e: Event) => { this.olderAck = toggled(e); }}></sw-toggle><span>${wpt('downgradeAck')}</span></label>` : nothing}
      ${this.dlgError ? html`<p class="err-line" role="alert" data-wp-dialog-error>${this.dlgError}</p>` : nothing}
      <div class="foot"><sw-button variant="ghost" data-wp-cancel ?disabled=${this.busy} @click=${() => (this.pending = null)}>${wpt('cancel')}</sw-button>
        <sw-button variant=${older ? 'danger' : 'primary'} data-wp-confirm ?disabled=${this.busy || !ok} @click=${() => void this.confirm()}>${label}</sw-button></div>
    </sw-dialog>`;
  }

  render() {
    if (this.concealed) return nothing;
    if (this.loading) return html`<sw-card flush data-wp-card><sw-state-panel state="loading"></sw-state-panel></sw-card>`;
    if (this.failed || !this.view) {
      return html`<sw-card flush data-wp-card><sw-state-panel state="error" data-wp-load-error heading=${wpt('loadFailed')} hint=${this.failed}
        actionLabel=${wpt('retry')} @action=${() => void this.load()}></sw-state-panel></sw-card>`;
    }
    const v = this.view;
    return html`<sw-card flush data-wp-card data-busy=${v.busy ? 'yes' : 'no'}>
      <h3 class="hd">${wpt('title')}</h3>
      <p class="lead">${wpt('lead')}</p>
      ${this.facts(v)}
      ${this.restart(v)}
      ${this.bundleLine(v)}
      ${this.packages(v)}
      <system-security-wiskey-feed .packages=${v} ?editable=${this.canEdit} @wp-feed-changed=${() => void this.refresh()}
        @wp-feed-install=${(e: CustomEvent<{ version: string }>) => this.ask({ kind: 'install', version: e.detail.version, older: false })}></system-security-wiskey-feed>
      ${this.actions(v)}
      ${this.messages(v)}
    </sw-card>
    ${this.dialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-security-wiskey-package': SystemSecurityWiskeyPackage;
  }
}
