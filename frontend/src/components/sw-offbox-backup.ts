import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-backup-left-out';
import './sw-restore-sign-in';
import './sw-badge';
import './sw-button';
import './sw-card';
import './sw-dialog';
import { toggled } from './sw-toggle';
import './sw-edit-conflict';
import type { ConflictChoice } from './sw-edit-conflict';
import { flatTarget, targetFields, targetOf, type FlatTarget } from './offbox-edit';
import { SharedEdit } from './shared-edit';
import { ApiError, describeError } from '../api/client';
import {
  CONFIG_FIELDS, SECRET_FIELDS, blankTarget, checkTarget, createTarget, deleteTarget, drillStatus, exportKey, importKey, offboxStatus, pushTarget,
  rotateKey, runDrill, setDrillMonthly, setTargetEnabled, toRequest, updateTarget,
  discardRestore, listCopies, prepareRestore, restoreChoices, restoreFromCopy, restoreReady, safetyBody, scopeFromSetting, type RestoreScope,
  type OffboxCopy, type OffboxPrepared, type DrillStatus, type OffboxRun, type OffboxStatus, type OffboxTarget, type OffboxTargetIn,
  GDRIVE_NUMBERS, gdriveConnect, gdriveDisconnect, gdrivePoll, isGoogleDeviceUrl, pollContinues, pollDelayMs, type FormKind, type GdriveCode,
  checkBadge, gdriveDiagnose, type GdriveDiagnosis,
} from '../api/backup-offbox';
import { keyExportReady, obt, obtError, type ObtKey } from '../i18n/backup-offbox';
import { obr, obrApiError, obrError } from '../i18n/backup-offbox-restore';
import { fmtBytes, paymentsLostText, paymentsWarning } from '../api/backup';
import { invalidateSettings, productSettings } from '../api/prefs';
import { patchSettings } from '../api/media';
import { settingsStyles } from '../styles/settings';
import { dayMonthTimeText } from '../api/day-format';

type Dialog = null | 'export' | 'rotate' | { remove: OffboxTarget } | { restore: OffboxTarget } | { gdrive: OffboxTarget } | { gdiag: OffboxTarget };

/**
 * DATASTORE-295 phase 2: Settings › אבחון › גיבוי ושחזור - the off-box targets (S3-compatible / SFTP), the encryption key (export once,
 * replace, import) and the restore drill (local archive, newest encrypted copy, monthly switch). System administrators only
 * (`backup.manage`; the parent renders it for them). Credentials are write-only: a saved one shows "saved", never a value.
 */
@customElement('sw-offbox-backup')
export class SwOffboxBackup extends LitElement {
  @state() private status: OffboxStatus | null = null;
  @state() private drill: DrillStatus | null = null;
  @state() private form: (OffboxTargetIn & { id?: string }) | null = null;
  /** LOST-EDITS-REST-2830: what the form of a saved target began from, and what somebody else saved meanwhile */
  private shared: SharedEdit<FlatTarget, string> | null = null;
  @state() private clear: string[] = [];
  @state() private busy = '';
  @state() private msg: { ok: boolean; text: string; leftOut?: string[] | null; signIn?: string[] | null } | null = null;
  @state() private dialog: Dialog = null;
  @state() private confirm = '';
  @state() private acked = false;
  @state() private shownKey = '';
  @state() private copied = false;
  @state() private importText = '';
  // OFFBOX-RESTORE-2300: the restore-from-copy dialog (list the copies, download + verify, confirm)
  @state() private copies: OffboxCopy[] | null = null;
  @state() private pick = '';
  @state() private prep: OffboxPrepared | null = null;
  @state() private rAccess = true;
  @state() private rPassword = '';
  @state() private rSkip = false;
  @state() private rErr = '';
  // owner decisions 2026-10-30: the safety backup's own password (never kept after a request), the scope default (a setting)
  @state() private rSafety = '';
  @state() private scopeDefault: RestoreScope = 'project+access';
  @state() private minChars = 12;
  // GDRIVEBK-2310: the Google consent dialog (the short code; the device code never reaches the browser)
  @state() private gCode: GdriveCode | null = null;
  @state() private gState: 'idle' | 'waiting' | 'connected' | 'denied' | 'expired' = 'idle';
  @state() private gErr = '';
  // GDRIVE-READY-2351: "בדיקת חיבור Google" (read-only; the server answers each step in Hebrew)
  @state() private gDiag: GdriveDiagnosis | null = null;
  @state() private gDiagBusy = false;
  private gTimer: number | undefined;
  private poll: number | undefined;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
    void this.loadPrefs();
  }

  /** The restore defaults (settings with defaults): an unreadable answer keeps the defaults. */
  private async loadPrefs(force = false) {
    try {
      const s = await productSettings(force);
      this.scopeDefault = scopeFromSetting(s['backup.offbox_restore_scope']);
      const n = Number(s['backup.password_min'] ?? 12);
      this.minChars = Number.isFinite(n) ? Math.max(8, Math.min(64, Math.round(n))) : 12;
    } catch {
      /* the defaults stay */
    }
  }

  private async saveScopeDefault(on: boolean) {
    const scope: RestoreScope = on ? 'project+access' : 'project';
    const before = this.scopeDefault;
    this.scopeDefault = scope;
    await this.act('scope', async () => {
      try {
        await patchSettings({ 'backup.offbox_restore_scope': scope });
        invalidateSettings();
      } catch (err) {
        this.scopeDefault = before;
        throw err;
      }
    }, obr('saved'));
  }

  willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has('form') && this.form && this.shared) this.shared.set(flatTarget(this.form));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.poll);
    window.clearTimeout(this.gTimer);
  }

  private async load() {
    try {
      [this.status, this.drill] = await Promise.all([offboxStatus(), drillStatus()]);
    } catch (err) {
      this.msg = { ok: false, text: describeError(err) };
    }
    if (this.status?.running || this.drill?.running) {
      window.clearTimeout(this.poll);
      this.poll = window.setTimeout(() => void this.load(), 2000);
    }
  }

  private fail(err: unknown) {
    const code = err instanceof ApiError ? err.code : undefined;
    this.msg = { ok: false, text: code ? obtError(code) : describeError(err) };
  }

  private async act(tag: string, fn: () => Promise<unknown>, done?: string) {
    this.busy = tag;
    this.msg = null;
    try {
      await fn();
      if (done) this.msg = { ok: true, text: done };
      await this.load();
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy = '';
    }
  }

  // ---------------------------------------------------------------- targets

  private edit(t?: OffboxTarget, kind: FormKind = 's3') {
    this.clear = [];
    this.msg = null;
    this.form = t
      ? { id: t.id, name: t.name, kind: t.kind, enabled: t.enabled, config: { ...t.config }, secrets: {}, retention: { ...t.retention }, revision: t.revision }
      : blankTarget(kind);
    this.shared = t ? new SharedEdit(targetFields(flatTarget(t), flatTarget(blankTarget(t.kind as FormKind))), flatTarget(t)) : null;
  }

  private async save() {
    const f = this.form;
    // a second press can come before the button is drawn as off
    if (!f || this.busy || !f.name.trim() || this.shared?.both.length) return;
    await this.act('save', async () => {
      const body = toRequest(f, this.clear);
      if (f.kind === 'gdrive' && !(f.id && this.status?.targets.find((t) => t.id === f.id)?.secrets.refresh_token)) body.enabled = false;
      if (f.id) {
        try {
          await updateTarget(f.id, body);
        } catch (err) {
          if (err instanceof ApiError && err.code === 'settings_stale') await this.savedMeanwhile(f.id);
          throw err;
        }
      }
      else await createTarget(body);
      this.form = null;
    }, obt('saved'));
  }

  /** Somebody saved this target while the form was open: what he changed comes in, what both changed waits for a choice, and the form stays open. */
  private async savedMeanwhile(id: string) {
    this.status = await offboxStatus();
    const now = this.status.targets.find((t) => t.id === id);
    if (!now || !this.shared || !this.form) return;
    this.shared.moved(flatTarget(now));
    this.form = { ...this.form, ...targetOf(this.shared.draft), revision: now.revision };
  }

  private choose(c: ConflictChoice) {
    if (!this.shared || !this.form) return;
    this.shared.choose(c.key, c.whose);
    this.form = { ...this.form, ...targetOf(this.shared.draft) };
  }

  private fieldLabel(key: string): string {
    const k = key.slice(key.indexOf('.') + 1) as ObtKey;
    return key.startsWith('retention.') ? `${obt('retention')}: ${obt(k)}` : obt(k);
  }

  private fieldText(key: string, v: FlatTarget[string]): string {
    if (typeof v === 'boolean') return obt(v ? 'enabled' : 'disabled');
    return key === 'config.prune_mode' ? obt(v === 'trash' ? 'prune_trash' : 'prune_delete') : String(v ?? '');
  }

  private async test(t: OffboxTarget) {
    this.busy = `test:${t.id}`;
    this.msg = null;
    try {
      const r = await checkTarget(t.id);
      this.msg = r.ok ? { ok: true, text: obt('testOk') } : { ok: false, text: obtError(r.error) };
      await this.load();
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy = '';
    }
  }

  private async dry(t: OffboxTarget) {
    this.busy = `dry:${t.id}`;
    this.msg = null;
    try {
      const r = await pushTarget(t.id, true);
      const res = r.result;
      this.msg = res?.ok && res.plan ? { ok: true, text: obt('dryRunOk', { name: res.plan.upload.name, n: res.plan.delete.length }) } : { ok: false, text: obtError(res?.error) };
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy = '';
    }
  }

  private when(iso: string | null | undefined): string {
    if (!iso) return obt('never');
    return dayMonthTimeText(new Date(iso));
  }

  private runBadge(r: OffboxRun | null, label: ObtKey): TemplateResult {
    if (!r) return html`<span class="muted">${obt(label)} · ${obt('never')}</span>`;
    return html`<span class="run" data-run=${r.action}>${obt(label)}
      <sw-badge kind=${r.ok ? 'live' : 'error'} label=${r.ok ? (r.verified ? obt('verified') : obt('ok')) : obt('failed')}></sw-badge>
      <span class="muted">${this.when(r.finished_at ?? r.started_at)}${r.ok ? '' : ` · ${obtError(r.error)}`}</span></span>`;
  }

  /** OFFBOX-OWN-COPIES-2820: what the last upload found at the target and leaves for a person - the server removes this installation's copies alone. */
  private renderLeft(t: OffboxTarget) {
    const { unmarked = 0, others = 0 } = t.last.push?.detail?.plan ?? {};
    const line = (n: number, one: ObtKey, many: ObtKey, kind: string) => (n > 0 ? html`<div class="muted" data-offbox-left=${kind}>${n === 1 ? obt(one) : obt(many, { n })}</div>` : nothing);
    const asOf = unmarked + others > 0 ? html`<div class="muted" data-offbox-left="as-of">${obt('leftAsOf')}</div>` : nothing;
    return html`${line(unmarked, 'leftUnknownOne', 'leftUnknownMany', 'unknown')}${line(others, 'leftOthersOne', 'leftOthersMany', 'other')}${asOf}`;
  }

  private renderTarget(t: OffboxTarget) {
    const b = this.busy;
    const sftpMissing = t.kind === 'sftp' && this.status && !this.status.transports.sftp;
    const gd = t.kind === 'gdrive' ? t.gdrive ?? { connected: false, pending: false, connected_at: null } : null;
    // a Google Drive target is switched on only once an account is connected (the server refuses it too)
    const lockToggle = !!gd && !gd.connected && !t.enabled;
    return html`<div class="target" data-offbox-target=${t.id}>
      <div class="head">
        <span class="name">${t.name}<span class="muted"> · ${obt(`kind_${t.kind}` as ObtKey)}</span></span>
        <sw-toggle controlled ?checked=${t.enabled} label=${t.enabled ? obt('enabled') : obt('disabled')} ?disabled=${!!b || lockToggle}
          title=${lockToggle ? obt('gdriveEnableAfter') : nothing}
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.act(`en:${t.id}`, () => setTargetEnabled(t.id, e.detail.checked))}></sw-toggle>
      </div>
      ${gd
        ? html`<div class="gd" data-offbox-gdrive=${gd.connected ? 'connected' : 'not-connected'}>
            <sw-badge kind=${gd.connected ? 'live' : 'partial'} label=${gd.connected ? obt('gdriveConnected') : obt('gdriveNotConnected')}></sw-badge>
            ${gd.connected && gd.connected_at ? html`<span class="muted">${this.when(gd.connected_at)}</span>` : nothing}
            <sw-button size="sm" variant=${gd.connected ? 'ghost' : 'primary'} icon="link" ?disabled=${!!b} data-offbox-gdrive-connect
              @click=${() => void this.openGdrive(t)}>${gd.connected ? obt('gdriveReconnect') : obt('gdriveConnect')}</sw-button>
            <sw-button size="sm" variant="ghost" icon="check" ?disabled=${!!b} data-offbox-gdrive-diagnose
              @click=${() => void this.openDiag(t)}>${obt('gdriveDiagnose')}</sw-button>
            ${gd.connected
              ? html`<sw-button size="sm" variant="ghost" ?disabled=${!!b} data-offbox-gdrive-disconnect
                  @click=${() => void this.act(`gdoff:${t.id}`, () => gdriveDisconnect(t.id), obt('gdriveDisconnected'))}>${obt('gdriveDisconnect')}</sw-button>`
              : nothing}
          </div>
          ${!this.status?.key.keys.some((k) => k.active && k.exported) ? html`<div class="msg warn" role="note" data-offbox-gdrive-keyfirst>${obt('gdriveKeyFirst')}</div>` : nothing}`
        : nothing}
      <div class="runs">${this.runBadge(t.last.push, 'lastPush')}${this.runBadge(t.last.test, 'lastTest')}${this.runBadge(t.last.drill, 'lastDrill')}</div>
      ${this.renderLeft(t)}
      ${sftpMissing ? html`<div class="msg err" role="note">${obt('sftpMissing')}</div>` : nothing}
      <div class="actions">
        <sw-button size="sm" icon="check" ?disabled=${!!b} data-offbox-test @click=${() => void this.test(t)}>${obt('test')}</sw-button>
        <sw-button size="sm" variant="ghost" ?disabled=${!!b} data-offbox-dry @click=${() => void this.dry(t)}>${obt('dryRun')}</sw-button>
        <sw-button size="sm" variant="primary" icon="upload" ?disabled=${!!b || this.status?.running} data-offbox-push
          @click=${() => void this.act(`push:${t.id}`, () => pushTarget(t.id), obt('pushStarted'))}>${obt('pushNow')}</sw-button>
        <sw-button size="sm" variant="ghost" icon="download" ?disabled=${!!b || !this.status?.key.active} data-offbox-restore-open
          @click=${() => void this.openRestore(t)}>${obr('open')}</sw-button>
        <sw-button size="sm" variant="ghost" ?disabled=${!!b} data-offbox-edit @click=${() => this.edit(t)}>${obt('edit')}</sw-button>
        <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${!!b} data-offbox-remove @click=${() => { this.dialog = { remove: t }; }}>${obt('remove')}</sw-button>
      </div>
    </div>`;
  }

  private setCfg(k: string, v: string | number | boolean) {
    if (this.form) this.form = { ...this.form, config: { ...this.form.config, [k]: v } };
  }

  private setSecret(k: string, v: string) {
    if (!this.form) return;
    this.form = { ...this.form, secrets: { ...this.form.secrets, [k]: v } };
    this.clear = this.clear.filter((x) => x !== k);
  }

  private renderForm() {
    const f = this.form;
    if (!f || f.kind === 'local') return nothing;
    const [kind, s] = [f.kind, this.shared];
    const saved = f.id ? this.status?.targets.find((t) => t.id === f.id)?.secrets ?? {} : {};
    // a Google Drive target can be switched on only once an account is connected (after saving, from the target row)
    const canEnable = kind !== 'gdrive' || !!saved.refresh_token;
    return html`<div class="form" data-offbox-form=${kind}>
      ${kind === 'gdrive' ? html`<div class="muted" role="note" data-offbox-gdrive-hint>${obt('gdriveSetupHint')}</div>` : nothing}
      ${s ? html`<sw-edit-conflict ?disabled=${!!this.busy} .theirs=${s.theirs.map((k) => ({ label: this.fieldLabel(k), now: this.fieldText(k, s.base[k]) }))}
        .both=${s.both.map((k) => ({ key: k, label: this.fieldLabel(k), mine: this.fieldText(k, s.mine[k]), now: this.fieldText(k, s.base[k]) }))}
        @choose=${(e: CustomEvent<ConflictChoice>) => this.choose(e.detail)}></sw-edit-conflict>` : nothing}
      <label class="row"><span class="lbl">${obt('name')}</span><input class="ctl" data-f="name" .value=${f.name} maxlength="80"
        @input=${(e: Event) => { if (this.form) this.form = { ...this.form, name: (e.target as HTMLInputElement).value }; }} /></label>
      ${CONFIG_FIELDS[kind].map((k) => {
        const v = f.config[k];
        if (k === 'prune_mode') {
          return html`<label class="row"><span class="lbl">${obt('prune_mode')}</span><select class="ctl" data-f="prune_mode" .value=${String(v ?? 'delete')}
            @change=${(e: Event) => this.setCfg(k, (e.target as HTMLSelectElement).value)}>
              <option value="delete" ?selected=${v !== 'trash'}>${obt('prune_delete')}</option>
              <option value="trash" ?selected=${v === 'trash'}>${obt('prune_trash')}</option></select></label>`;
        }
        if (k in GDRIVE_NUMBERS) {
          const r = GDRIVE_NUMBERS[k];
          return html`<label class="row"><span class="lbl">${obt(k as ObtKey)}</span><input class="ctl num" data-ltr data-f=${k} type="number" min=${r.min} max=${r.max}
            .value=${String(v ?? r.fallback)} @input=${(e: Event) => this.setCfg(k, (e.target as HTMLInputElement).value)} /></label>`;
        }
        if (k === 'path_style') {
          return html`<div class="row"><span class="lbl">${obt('path_style')}</span><sw-toggle ?checked=${!!v} label=${obt('path_style')} labelHidden
            @change=${(e: CustomEvent<{ checked: boolean }>) => this.setCfg(k, e.detail.checked)}></sw-toggle></div>`;
        }
        if (k === 'host_key') {
          return html`<label class="row stack"><span class="lbl">${obt('host_key')}<span class="muted">${obt('hostKeyHint')}</span></span>
            <textarea class="ctl wide" data-ltr data-f="host_key" rows="2" spellcheck="false" .value=${String(v ?? '')}
              @input=${(e: Event) => this.setCfg(k, (e.target as HTMLTextAreaElement).value)}></textarea></label>`;
        }
        return html`<label class="row"><span class="lbl">${obt(k as ObtKey)}</span><input class="ctl" data-ltr data-f=${k} type=${k === 'port' ? 'number' : 'text'}
          .value=${String(v ?? '')} @input=${(e: Event) => this.setCfg(k, (e.target as HTMLInputElement).value)} /></label>`;
      })}
      ${SECRET_FIELDS[kind].map((k) => {
        const isSet = !!saved[k] && !this.clear.includes(k);
        const ph = isSet ? obt('secretSet') : obt('secretMissing');
        return k === 'key'
          ? html`<label class="row stack"><span class="lbl">${obt('key')}</span><textarea class="ctl wide" data-ltr data-secret=${k} rows="3" spellcheck="false" autocomplete="off"
              placeholder=${ph} .value=${f.secrets[k] ?? ''} @input=${(e: Event) => this.setSecret(k, (e.target as HTMLTextAreaElement).value)}></textarea></label>`
          : html`<label class="row"><span class="lbl">${obt(k as ObtKey)}</span><input class="ctl" data-ltr data-secret=${k} type="password" autocomplete="new-password"
              placeholder=${ph} .value=${f.secrets[k] ?? ''} @input=${(e: Event) => this.setSecret(k, (e.target as HTMLInputElement).value)} /></label>`;
      })}
      <div class="row"><span class="lbl">${obt('retention')}</span><span class="ret">
        ${(['keep_last', 'keep_daily', 'keep_weekly', 'keep_monthly'] as const).map((k) => html`<label><input type="number" min=${k === 'keep_last' ? 1 : 0} max="1000"
          data-f=${k} .value=${String(f.retention[k])} @input=${(e: Event) => { if (this.form) this.form = { ...this.form, retention: { ...this.form.retention, [k]: Number((e.target as HTMLInputElement).value) } }; }} />
          <span class="muted">${obt(k)}</span></label>`)}</span></div>
      <div class="row"><span class="lbl">${obt('enabled')}${canEnable ? nothing : html`<span class="muted">${obt('gdriveEnableAfter')}</span>`}</span>
        <sw-toggle ?checked=${f.enabled && canEnable} label=${obt('enabled')} labelHidden ?disabled=${!canEnable}
        @change=${(e: CustomEvent<{ checked: boolean }>) => { if (this.form) this.form = { ...this.form, enabled: e.detail.checked }; }}></sw-toggle></div>
      <div class="foot"><sw-button variant="primary" ?disabled=${!!this.busy || !f.name.trim() || !!s?.both.length} data-offbox-save @click=${() => void this.save()}>${obt('save')}</sw-button>
        <sw-button variant="ghost" @click=${() => { this.form = null; }}>${obt('cancel')}</sw-button></div>
    </div>`;
  }

  // ---------------------------------------------------------------- key

  private async doExport() {
    await this.act('export', async () => {
      const r = await exportKey();
      this.shownKey = r.key;
      this.confirm = '';
    });
  }

  private async copyKey() {
    try {
      await navigator.clipboard.writeText(this.shownKey);
      this.copied = true;
    } catch {
      this.copied = false;
    }
  }

  private async openRestore(t: OffboxTarget) {
    this.dialog = { restore: t };
    this.copies = null;
    this.pick = '';
    this.prep = null;
    this.rErr = '';
    this.rAccess = this.scopeDefault === 'project+access';
    this.rSafety = '';
    try {
      this.copies = (await listCopies(t.id)).copies;
      this.pick = restoreChoices(this.copies).pick;
    } catch (err) {
      this.copies = [];
      this.rErr = err instanceof ApiError ? obrError(err.code) : describeError(err);
    }
  }

  private async doPrepare(t: OffboxTarget) {
    if (!this.pick) return;
    this.busy = 'prepare';
    this.rErr = '';
    try {
      this.prep = await prepareRestore(t.id, this.pick);
    } catch (err) {
      this.rErr = err instanceof ApiError ? obrError(err.code) : describeError(err);
    } finally {
      this.busy = '';
    }
  }

  private async doRestore() {
    const p = this.prep;
    if (!p || !restoreReady(this.confirm, !!this.busy)) return;
    this.busy = 'restore';
    this.rErr = '';
    try {
      const r = await restoreFromCopy({ stage_id: p.id, confirm: this.confirm, scope: this.rAccess ? 'project+access' : 'project',
        ...(this.rPassword ? { backup_password: this.rPassword } : {}), ...(this.rSkip ? { skip_sensitive: true } : {}), ...safetyBody(this.rSafety) });
      this.prep = null;
      this.rPassword = '';
      this.rSafety = '';
      invalidateSettings();
      this.closeDialog();
      this.msg = { ok: true, text: obr('done', { name: r.object, n: Object.keys(r.tables).length, files: r.files, safety: r.safety_archive.name }) + paymentsLostText(r.payments_lost), leftOut: r.not_included, signIn: r.sign_in_to_choose };
      this.tellBackups();
      await this.load();
    } catch (err) {
      // RESTORE-SAFE-2820: what was put back is in the server's own words; its safety copy stays in the list
      const kept = err instanceof ApiError && err.code === 'restore_failed' ? err.body.details?.safety : null;
      if (err instanceof ApiError && err.code === 'restore_failed') this.tellBackups();
      this.rErr = err instanceof ApiError
        ? (err.code === 'restore_failed' ? describeError(err) + (typeof kept === 'string' ? ` ${obr('safetyKept', { safety: kept })}` : '')
          : err.code.startsWith('safety_password_') ? obrApiError(err.code, err.body.details) : err.body.details?.can_skip ? describeError(err) : obrError(err.code))
        : describeError(err);
      this.rPassword = '';
      this.rSafety = '';
    } finally {
      this.busy = '';
    }
  }

  /** The list of the page above has a new safety copy, and may tell of a restore that stopped. */
  private tellBackups() {
    this.dispatchEvent(new CustomEvent('backups-changed'));
  }

  private renderRestore(t: OffboxTarget) {
    const p = this.prep;
    const when = (c: OffboxCopy) => (c.stamp ? this.when(c.stamp) : '');
    return html`<sw-dialog open heading=${obr('title')} subheading=${t.name} data-offbox-restore-dialog @close=${() => this.closeDialog()}>
      ${this.rErr ? html`<div class="msg err" role="alert" data-offbox-restore-err>${this.rErr}</div>` : nothing}
      ${p
        ? html`<div class="msg ok" role="status">${obr('verified')}</div>
            <dl class="row facts" data-offbox-restore-facts>
              <div><dt>${obr('summary_version')}</dt><dd><code data-ltr>${p.app_version ?? '-'}</code></dd></div>
              <div><dt>${obr('summary_schema')}</dt><dd><code data-ltr>${p.schema_version}</code></dd></div>
              <div><dt>${obr('summary_tables')}</dt><dd class="num">${Object.keys(p.tables).length} / ${p.files}</dd></div>
              <div><dt>${obr('summary_key')}</dt><dd><code data-ltr>${p.key_id}</code></dd></div>
            </dl>
            <div class="msg warn" role="note">${obr('warnDestructive')}</div>
            ${paymentsWarning(p.payments_lost) ? html`<div class="msg warn" role="alert" data-offbox-restore-payments>${paymentsWarning(p.payments_lost)}</div>` : nothing}
            <label class="ack"><sw-toggle size="sm" labelHidden in-label label=${obr('includeAccess')} data-offbox-restore-access .checked=${this.rAccess}
              @change=${(e: Event) => { this.rAccess = toggled(e); }}></sw-toggle><span>${obr('includeAccess')}</span></label>
            ${p.sensitive === 'encrypted'
              ? html`<label class="row"><span class="lbl">${obr('password')}</span><input class="ctl" type="password" autocomplete="off" data-offbox-restore-password
                  .value=${this.rPassword} ?disabled=${this.rSkip} @input=${(e: Event) => { this.rPassword = (e.target as HTMLInputElement).value; }} /></label>
                <label class="ack"><sw-toggle size="sm" labelHidden in-label label=${obr('skipSensitive')} data-offbox-restore-skip .checked=${this.rSkip}
                  @change=${(e: Event) => { this.rSkip = toggled(e); }}></sw-toggle><span>${obr('skipSensitive')}</span></label>`
              : nothing}
            <label class="row" data-offbox-restore-safety-row><span class="lbl">${obr('safetyPassword')}<span class="muted">${obr('safetyHint')}</span></span>
              <input class="ctl" type="password" autocomplete="new-password" data-offbox-restore-safety placeholder=${obr('safetyPlaceholder', { n: this.minChars })}
                .value=${this.rSafety} @input=${(e: Event) => { this.rSafety = (e.target as HTMLInputElement).value; }} /></label>
            <div class="muted">${obr('confirmHint')}</div>
            <input class="confirm-in" data-ltr data-offbox-restore-confirm placeholder="RESTORE" .value=${this.confirm}
              @input=${(e: Event) => { this.confirm = (e.target as HTMLInputElement).value; }} />`
        : this.copies === null
          ? html`<div class="muted">${obr('loading')}</div>`
          : this.copies.length === 0
            ? html`<div class="muted" data-offbox-restore-none>${obr('none')}</div>`
            : html`<div class="muted">${obr('pick')}</div>
              ${restoreChoices(this.copies).shown.map((c) => html`<label class="ack" data-offbox-copy=${c.name}><input type="radio" name="offbox-copy" .checked=${this.pick === c.name}
                  @change=${() => { this.pick = c.name; }} /><span><code data-ltr>${c.name}</code><span class="muted"> · ${fmtBytes(c.bytes)}${when(c) ? ` · ${when(c)}` : ''}${c.name === restoreChoices(this.copies ?? []).newest ? ` · ${obr('newest')}` : ''}${c.owner === 'other' ? ` · ${obr('fromOther')}` : ''}</span></span></label>`)}`}
      <div slot="footer">
        ${p
          ? html`<sw-button variant="danger" icon="download" ?disabled=${!restoreReady(this.confirm, !!this.busy)} data-offbox-restore-go
              @click=${() => void this.doRestore()}>${this.busy === 'restore' ? obr('restoring') : obr('restore')}</sw-button>`
          : html`<sw-button variant="primary" icon="download" ?disabled=${!this.pick || !!this.busy} data-offbox-prepare
              @click=${() => void this.doPrepare(t)}>${this.busy === 'prepare' ? obr('preparing') : obr('prepare')}</sw-button>`}
        <sw-button variant="ghost" @click=${() => this.closeDialog()}>${obr('cancel')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  // ---------------------------------------------------------------- GDRIVEBK-2310: connect a Google account (device flow)

  private async openGdrive(t: OffboxTarget) {
    window.clearTimeout(this.gTimer);
    this.dialog = { gdrive: t };
    this.gCode = null;
    this.gErr = '';
    this.gState = 'idle';
    try {
      this.gCode = await gdriveConnect(t.id);
      this.gState = 'waiting';
      this.schedulePoll(t, this.gCode.interval);
    } catch (err) {
      this.gErr = err instanceof ApiError ? obtError(err.code) : describeError(err);
    }
  }

  private schedulePoll(t: OffboxTarget, interval: number | undefined) {
    window.clearTimeout(this.gTimer);
    this.gTimer = window.setTimeout(() => void this.pollGdrive(t), pollDelayMs(interval));
  }

  private async pollGdrive(t: OffboxTarget) {
    const d = this.dialog;
    if (!d || typeof d !== 'object' || !('gdrive' in d) || d.gdrive.id !== t.id) return;
    try {
      const r = await gdrivePoll(t.id);
      if (pollContinues(r.state)) {
        this.schedulePoll(t, r.interval ?? this.gCode?.interval);
        return;
      }
      this.gState = r.state === 'connected' ? 'connected' : r.state === 'denied' ? 'denied' : 'expired';
      if (r.state === 'connected') await this.load();
    } catch (err) {
      this.gState = 'idle';
      this.gErr = err instanceof ApiError ? obtError(err.code) : describeError(err);
    }
  }

  private renderGdrive(t: OffboxTarget) {
    const c = this.gCode;
    const s = this.gState;
    const link = c && isGoogleDeviceUrl(c.verification_url) ? c.verification_url : 'https://www.google.com/device';
    return html`<sw-dialog open heading=${obt('gdriveCodeTitle')} subheading=${t.name} data-offbox-gdrive-dialog @close=${() => this.closeDialog()}>
      ${this.gErr ? html`<div class="msg err" role="alert" data-offbox-gdrive-err>${this.gErr}</div>` : nothing}
      ${s === 'connected'
        ? html`<div class="msg ok" role="status" data-offbox-gdrive-done>${obt('gdriveDone')}</div>`
        : s === 'denied' || s === 'expired'
          ? html`<div class="msg err" role="alert" data-offbox-gdrive-end=${s}>${obt(s === 'denied' ? 'gdriveDenied' : 'gdriveExpired')}</div>`
          : c
            ? html`<ol class="steps" data-offbox-gdrive-steps>
                <li>${obt('gdriveStep1', { url: '' })}<a data-ltr href=${link} target="_blank" rel="noopener noreferrer">${link.replace('https://', '')}</a></li>
                <li>${obt('gdriveStep2')}<div class="code" data-ltr data-offbox-gdrive-code aria-live="polite">${c.user_code}</div></li>
                <li>${obt('gdriveStep3')}</li></ol>
              <div class="muted" role="status">${obt('gdriveWaiting')}</div>
              <div class="muted" role="note" data-offbox-gdrive-blocked>${obt('gdriveBlockedHint')}</div>`
            : this.gErr ? nothing : html`<div class="muted">…</div>`}
      <div slot="footer">
        ${s === 'denied' || s === 'expired'
          ? html`<sw-button variant="primary" icon="link" data-offbox-gdrive-retry @click=${() => void this.openGdrive(t)}>${obt('gdriveConnect')}</sw-button>`
          : nothing}
        <sw-button variant="ghost" @click=${() => this.closeDialog()}>${s === 'connected' ? obt('ok') : obt('cancel')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  // ---------------------------------------------------------------- GDRIVE-READY-2351: "בדיקת חיבור Google"

  private async openDiag(t: OffboxTarget) {
    this.dialog = { gdiag: t };
    this.gDiag = null;
    this.gErr = '';
    this.gDiagBusy = true;
    try {
      this.gDiag = await gdriveDiagnose(t.id);
    } catch (err) {
      this.gErr = err instanceof ApiError ? obtError(err.code) : describeError(err);
    } finally {
      this.gDiagBusy = false;
    }
  }

  private renderDiag(t: OffboxTarget) {
    const d = this.gDiag;
    return html`<sw-dialog open heading=${obt('gdriveDiagTitle')} subheading=${t.name} data-offbox-gdrive-diag @close=${() => this.closeDialog()}>
      ${this.gErr ? html`<div class="msg err" role="alert">${this.gErr}</div>` : nothing}
      ${this.gDiagBusy ? html`<div class="muted" role="status">${obt('gdriveDiagRunning')}</div>` : nothing}
      ${d
        ? html`<div class="msg ${d.ok ? 'ok' : 'err'}" role=${d.ok ? 'status' : 'alert'} data-offbox-gdrive-diag-summary=${d.ok ? 'ok' : 'fail'}>${d.summary}</div>
            <ul class="diag" data-offbox-gdrive-diag-list>
              ${d.checks.map((c) => html`<li data-check=${c.id} data-status=${c.status}>
                <span class="dh"><sw-badge kind=${checkBadge(c.status)} label=${c.title}></sw-badge></span>
                <span>${c.message}</span>
                ${c.fix && c.status !== 'ok' ? html`<span class="muted fix"><b>${obt('gdriveDiagFix')}</b> ${c.fix}</span>` : nothing}
              </li>`)}
            </ul>
            <div class="muted">${obt('gdriveDiagNote')}</div>`
        : nothing}
      <div slot="footer">
        <sw-button variant="primary" icon="check" ?disabled=${this.gDiagBusy} data-offbox-gdrive-diag-again @click=${() => void this.openDiag(t)}>${obt('gdriveDiagAgain')}</sw-button>
        <sw-button variant="ghost" @click=${() => this.closeDialog()}>${obt('ok')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private closeDialog() {
    this.gDiag = null;
    this.gDiagBusy = false;
    window.clearTimeout(this.gTimer);
    this.gCode = null;
    this.gErr = '';
    this.gState = 'idle';
    if (this.prep) void discardRestore(this.prep.id).catch(() => undefined);
    this.prep = null;
    this.copies = null;
    this.pick = '';
    this.rErr = '';
    this.rPassword = '';
    this.rSafety = '';
    this.rSkip = false;
    this.dialog = null;
    this.confirm = '';
    this.acked = false;
    this.shownKey = '';
    this.copied = false;
  }

  private renderDialog() {
    const d = this.dialog;
    if (!d) return nothing;
    if (typeof d === 'object' && 'restore' in d) return this.renderRestore(d.restore);
    if (typeof d === 'object' && 'gdrive' in d) return this.renderGdrive(d.gdrive);
    if (typeof d === 'object' && 'gdiag' in d) return this.renderDiag(d.gdiag);
    if (typeof d === 'object') {
      return html`<sw-dialog open heading=${obt('remove')} subheading=${d.remove.name} data-offbox-remove-dialog @close=${() => this.closeDialog()}>
        <div class="muted">${obt('removeConfirm')}</div>
        <div slot="footer"><sw-button variant="danger" icon="trash" ?disabled=${!!this.busy} data-offbox-remove-go
          @click=${() => void this.act('remove', async () => { await deleteTarget(d.remove.id); this.closeDialog(); })}>${obt('remove')}</sw-button>
          <sw-button variant="ghost" @click=${() => this.closeDialog()}>${obt('cancel')}</sw-button></div>
      </sw-dialog>`;
    }
    const isExport = d === 'export';
    const word = isExport ? 'EXPORT' : 'ROTATE';
    return html`<sw-dialog open heading=${obt(isExport ? 'keyExportTitle' : 'keyRotateTitle')} data-offbox-key-dialog=${d} @close=${() => this.closeDialog()}>
      ${this.shownKey
        ? html`<div class="msg ok" role="status">${obt('keyShown')}</div>
            <textarea class="keybox" data-ltr readonly rows="3" data-offbox-key-text .value=${this.shownKey}></textarea>`
        : html`<div class="msg warn" role="note">${obt(isExport ? 'keyExportWarn' : 'keyRotateWarn')}</div>
            ${isExport
              ? html`<ul class="keyfacts" data-offbox-key-facts>
                  <li>${obt('keyExportWhat')}</li><li>${obt('keyExportNoRestore')}</li><li>${obt('keyExportLost')}</li><li>${obt('keyExportStore')}</li></ul>
                <label class="ack"><sw-toggle size="sm" labelHidden in-label label=${obt('keyExportAck')} data-offbox-ack .checked=${this.acked}
                  @change=${(e: Event) => { this.acked = toggled(e); }}></sw-toggle><span>${obt('keyExportAck')}</span></label>`
              : nothing}
            <div class="muted">${obt(isExport ? 'keyExportConfirm' : 'keyRotateConfirm')}</div>
            <input class="confirm-in" data-ltr data-offbox-confirm placeholder=${word} .value=${this.confirm} @input=${(e: Event) => { this.confirm = (e.target as HTMLInputElement).value; }} />`}
      <div slot="footer">
        ${this.shownKey
          ? html`<sw-button variant="primary" icon="copy" data-offbox-copy @click=${() => void this.copyKey()}>${this.copied ? obt('copied') : obt('copy')}</sw-button>`
          : html`<sw-button variant=${isExport ? 'primary' : 'danger'} ?disabled=${isExport ? !keyExportReady(this.confirm, this.acked, !!this.busy) : this.confirm !== word || !!this.busy} data-offbox-key-go
              @click=${() => void (isExport ? this.doExport() : this.act('rotate', async () => { await rotateKey(); this.closeDialog(); }, obt('keyRotated')))}>${obt(isExport ? 'keyExport' : 'keyRotate')}</sw-button>`}
        <sw-button variant="ghost" @click=${() => this.closeDialog()}>${obt('cancel')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderKey() {
    const k = this.status?.key;
    const active = k?.keys.find((x) => x.active);
    return html`<sw-card heading=${obt('keyTitle')} subheading=${obt('keySub')} data-offbox-key>
      <div class="row"><span class="lbl">${obt('keyActive')}${k && k.keys.length > 1 ? html`<span class="muted">${obt('keys', { n: k.keys.length })}</span>` : nothing}</span>
        <span class="end">${active
          ? html`<code data-ltr>${active.id}</code> <sw-badge kind=${active.exported ? 'live' : 'partial'} label=${active.exported ? obt('keyExported') : obt('keyNotExported')}></sw-badge>`
          : html`<span class="muted">${obt('keyNone')}</span>`}</span></div>
      <div class="actions">
        <sw-button size="sm" icon="lock" ?disabled=${!!this.busy || !!active?.exported} data-offbox-export @click=${() => { this.dialog = 'export'; }}>${obt('keyExport')}</sw-button>
        <sw-button size="sm" variant="ghost" ?disabled=${!!this.busy || !active} data-offbox-rotate @click=${() => { this.dialog = 'rotate'; }}>${obt('keyRotate')}</sw-button>
      </div>
      <div class="row"><span class="lbl">${obt('keyImport')}<span class="muted">${obt('keyImportHint')}</span></span>
        <span class="end"><input class="ctl" data-ltr type="password" autocomplete="off" data-offbox-import .value=${this.importText}
          @input=${(e: Event) => { this.importText = (e.target as HTMLInputElement).value; }} />
          <sw-button size="sm" ?disabled=${!this.importText.trim() || !!this.busy} data-offbox-import-go
            @click=${() => void this.act('import', async () => { await importKey(this.importText); this.importText = ''; }, obt('keyImported'))}>${obt('keyImport')}</sw-button></span></div>
    </sw-card>`;
  }

  // ---------------------------------------------------------------- drill

  private renderDrill() {
    const d = this.drill;
    const enabled = (this.status?.targets ?? []).filter((t) => t.enabled);
    const res = (r: DrillStatus['last']) => r
      ? html`<sw-badge kind=${r.result === 'PASS' ? 'live' : 'error'} label=${r.result === 'PASS' ? obt('pass') : obt('fail')}></sw-badge> <span class="muted">${this.when(r.finished_at)}</span>`
      : html`<span class="muted">${obt('never')}</span>`;
    return html`<sw-card heading=${obt('drillTitle')} subheading=${obt('drillSub')} data-offbox-drill>
      <div class="row"><span class="lbl">${obt('drillLocal')}</span><span class="end">${res(d?.last ?? null)}
        <sw-button size="sm" ?disabled=${!!d?.running || !!this.busy} data-drill-run @click=${() => void this.act('drill', () => runDrill())}>${d?.running ? obt('drillRunning') : obt('drillRun')}</sw-button></span></div>
      ${enabled.length
        ? html`<div class="row"><span class="lbl">${obt('drillOffbox')}</span><span class="end">${res(d?.last_offbox ?? null)}
            ${enabled.map((t) => html`<sw-button size="sm" variant="ghost" ?disabled=${!!d?.running || !!this.busy} data-drill-run-target=${t.id}
              @click=${() => void this.act('drill', () => runDrill(t.id))}>${enabled.length > 1 ? `${obt('drillRunTarget')} · ${t.name}` : obt('drillRunTarget')}</sw-button>`)}</span></div>`
        : nothing}
      <div class="row"><span class="lbl">${obt('drillMonthly')}</span><sw-toggle controlled ?checked=${!!d?.schedule.monthly} label=${obt('drillMonthly')} labelHidden data-drill-monthly
        @change=${(e: CustomEvent<{ checked: boolean }>) => void this.act('monthly', () => setDrillMonthly(e.detail.checked))}></sw-toggle></div>
    </sw-card>`;
  }

  render() {
    const s = this.status;
    return html`
      <sw-card heading=${obt('cardTitle')} subheading=${obt('cardSub')} data-offbox>
        ${s === null ? html`<div class="muted">…</div>` : s.targets.length ? s.targets.map((t) => this.renderTarget(t)) : html`<div class="muted" data-offbox-empty>${obt('empty')}</div>`}
        ${this.form ? this.renderForm() : html`<div class="actions">
          <sw-button size="sm" icon="plus" data-offbox-add="s3" @click=${() => this.edit(undefined, 's3')}>${obt('addS3')}</sw-button>
          <sw-button size="sm" icon="plus" data-offbox-add="sftp" @click=${() => this.edit(undefined, 'sftp')}>${obt('addSftp')}</sw-button>
          <sw-button size="sm" icon="plus" data-offbox-add="gdrive" @click=${() => this.edit(undefined, 'gdrive')}>${obt('addGdrive')}</sw-button></div>`}
        <div class="row" data-offbox-scope-default><span class="lbl">${obr('scopeDefault')}<span class="muted">${obr('scopeDefaultHint')}</span></span>
          <sw-toggle ?checked=${this.scopeDefault === 'project+access'} label=${obr('scopeDefault')} labelHidden ?disabled=${!!this.busy} data-offbox-scope-toggle
            @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveScopeDefault(e.detail.checked)}></sw-toggle></div>
        ${this.msg ? html`<div class="msg ${this.msg.ok ? 'ok' : 'err'}" role=${this.msg.ok ? 'status' : 'alert'} data-offbox-msg>${this.msg.text}</div><sw-backup-left-out when="restored" .codes=${this.msg.leftOut} data-offbox-left-out></sw-backup-left-out><sw-restore-sign-in .keys=${this.msg.signIn}></sw-restore-sign-in>` : nothing}
      </sw-card>
      ${this.renderKey()}
      ${this.renderDrill()}
      ${this.renderDialog()}`;
  }

  static styles = [settingsStyles, css`
    :host { display: grid; gap: var(--sw-s-4); }
    .target { display: grid; gap: 6px; padding-block: 10px; border-block-end: 1px solid var(--sw-border); }
    .target:last-of-type { border-block-end: 0; }
    .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .name { font-weight: var(--sw-fw-semibold); color: var(--sw-heading, var(--sw-text)); }
    .runs { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: var(--sw-fs-sm); }
    .run { display: inline-flex; align-items: center; gap: 6px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; padding-block: 6px; }
    .form { display: grid; gap: 2px; padding-block: 8px; }
    .ret { display: flex; flex-wrap: wrap; gap: 10px; }
    .ret label { display: inline-flex; align-items: center; gap: 4px; }
    .ret input { inline-size: 64px; }
    input.ctl, textarea.ctl, .ret input, .confirm-in, .keybox { font: inherit; padding: 6px 8px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-sm);
      background: var(--sw-surface); color: var(--sw-text); min-inline-size: 0; }
    .keyfacts { margin: 0; padding-inline-start: 18px; display: grid; gap: 4px; }
    .ack { display: flex; gap: 8px; align-items: flex-start; }
    textarea.ctl, .keybox { inline-size: 100%; box-sizing: border-box; font-family: var(--sw-font-mono, monospace); font-size: var(--sw-fs-sm); }
    [data-ltr] { direction: ltr; text-align: start; }
    .end { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    code { font-family: var(--sw-font-mono, monospace); }
    /* OFFBOX-RESTORE-2300: the verified copy's facts in ONE well (four cells, one line where the dialog is wide), so the restore dialog
       holds the safety password row without scrolling on a tablet or a phone */
    .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px 16px; margin: 0; }
    .facts dt { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .facts dd { margin: 0; font-weight: var(--sw-fw-semibold); color: var(--sw-heading, var(--sw-text)); overflow-wrap: anywhere; }
    .facts .num { font-variant-numeric: tabular-nums; }
    /* GDRIVEBK-2310: the Google connection row and the consent dialog (the code is LTR, large, monospace) */
    .gd { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    select.ctl { font: inherit; padding: 6px 8px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-sm);
      background: var(--sw-surface); color: var(--sw-text); min-inline-size: 0; }
    input.num { inline-size: 96px; }
    .steps { margin: 0; padding-inline-start: 20px; display: grid; gap: 10px; }
    .steps a { color: var(--sw-accent-text, var(--sw-accent)); font-weight: var(--sw-fw-semibold); }
    .code { margin-block-start: 6px; font-family: var(--sw-font-mono, monospace); font-size: var(--sw-fs-xl, 1.5rem); letter-spacing: 0.12em;
      font-weight: var(--sw-fw-semibold); color: var(--sw-heading, var(--sw-text)); }
    /* GDRIVE-READY-2351: the connection check - one row per step, the fix under it */
    .diag { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
    .diag li { display: grid; gap: 2px; }
    .diag .fix { font-size: var(--sw-fs-sm); }
    /* POLISH4-WP7: a visible focus ring on the plain fields, and on a phone the head, the action keys and the fields wrap onto the width */
    input.ctl:focus-visible, textarea.ctl:focus-visible, select.ctl:focus-visible, .ret input:focus-visible, .confirm-in:focus-visible, .keybox:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; border-color: var(--sw-accent); }
    @media (max-width: 767px) {
      .head { flex-wrap: wrap; }
      .actions sw-button, .gd sw-button { flex: 1 1 auto; }
      input.ctl, select.ctl { inline-size: 100%; box-sizing: border-box; }
      .code { overflow-wrap: anywhere; }
    }
    @media (pointer: coarse) {
      input.ctl, select.ctl, .ret input, input.num { min-block-size: 44px; }
    }
  `];
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-offbox-backup': SwOffboxBackup;
  }
}
