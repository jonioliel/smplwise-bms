import { localeFor } from '../i18n/locale';
import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-card';
import './sw-button';
import './sw-badge';
import './sw-toggle';
import './sw-bridge-key-revoke'; // WXH4-EMERGENCY-REVOKE-2407: the emergency revocation and the re-pair
import type { StateKind } from './sw-badge';
import { can, isApi, onRemote } from '../api/session';
import { describeError } from '../api/client';
import { ACTIVE_STATES, doorsPaused, getBridgeKey, getServiceGrant, resumeRotation, serviceGrantCommands, serviceGrantState, setBridgeKeySettings, setOwnerContacts, startRotation, type BridgeKeyStatus, type RotationMode, type ServiceGrantState, type WatchdogCondition } from '../api/bridge-key';
import type { BridgeKeyServiceGrant } from '../api/generated/wire-bridge-key';
import { WISKEY_HIDDEN } from '../shell/nav';
import { mayOpenPanel, targetHref } from '../wiskey/deep-links';
import { bkt, bktCode, bktLang } from '../i18n/bridge-key';
import { hostBlockStyles, ltrStyles } from '../styles/fragments';
import { technicalDetails } from './wiskey-technical';

function when(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const locale = localeFor(bktLang());
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(locale, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/**
 * CR-WISKEY-HMAC-ROTATION-295: "מפתח הגשר" / Bridge key - Settings › Connections, right after the stored-passwords card. System administrator
 * only (the card hides itself on 403 / 404 and on the remote channel; the server enforces it). Shows the key id, generation, since,
 * the last rotation and the reminder - never the key itself. The switch stays disabled while the owner's activation permit is not in
 * the build; the rotate buttons are disabled with the server's short reason (`blocked_by`). Polls while a rotation is running.
 */
@customElement('sw-bridge-key-card')
export class SwBridgeKeyCard extends LitElement {
  @state() private s: BridgeKeyStatus | null = null;
  @state() private notShown = false;
  @state() private busy = false;
  @state() private error = '';
  @state() private asking: RotationMode | null = null;
  @state() private saved = false;
  private timer: number | undefined;
  /** WISKEY-R8-2520: the service grant as WisKey reported it; null = not read yet, 'hidden' = an older server / not allowed (no section). */
  @state() private grant: BridgeKeyServiceGrant | 'hidden' | null = null;
  @state() private grantError = '';

  static styles = css`
    ${hostBlockStyles}
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px 14px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
      flex-wrap: wrap;
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    .lbl,
    .val,
    .note,
    .err,
    .ok {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .lbl {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .val {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    ${ltrStyles}
    .acts {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    select {
      min-block-size: 36px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      padding-inline: 8px;
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .ok {
      color: var(--sw-success-text, var(--sw-text-2));
      font-size: var(--sw-fs-sm);
    }
    .chips {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-inline-size: 0;
      overflow-wrap: anywhere;
      font-size: var(--sw-fs-sm);
      padding-inline-start: 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
    }
    .chip.invalid {
      color: var(--sw-text-2);
      text-decoration: line-through;
    }
    .grant {
      border-block-start: 1px solid var(--sw-border);
      padding-block-start: var(--sw-s-1);
    }
    .link {
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
    }
    .alert {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    @media (max-width: 767px) and (pointer: coarse) {
      select {
        min-block-size: 44px;
      }
      sw-button {
        --sw-ctl-h-sm: 44px;
      }
      .link {
        display: inline-flex;
        align-items: center;
        min-block-size: 44px;
      }
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    if (onRemote()) {
      this.notShown = true;
      return;
    }
    void this.load();
    void this.loadGrant();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this.timer);
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    const running = !!this.s?.rotation && ACTIVE_STATES.includes(this.s.rotation.state);
    if (running) this.timer = window.setTimeout(() => void this.load(), 5000);
  }

  private async load(): Promise<void> {
    try {
      this.s = await getBridgeKey();
      this.error = '';
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 403 || status === 404) this.notShown = true;
      else this.error = describeError(err);
    }
    this.schedule();
  }

  /** WISKEY-R8-2520: one read of the service grant per visit (the server sends at most one READ to WisKey; never polled). */
  private async loadGrant(): Promise<void> {
    try {
      this.grant = await getServiceGrant();
      this.grantError = '';
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 403 || status === 404) this.grant = 'hidden';
      else this.grantError = describeError(err);
    }
  }

  private grantKind(s: ServiceGrantState): StateKind {
    return ({ active: 'live', absent_or_revoked: 'neutral', refused: 'forbidden', unknown: 'unknown', unsupported: 'neutral', unavailable: 'offline' } as const)[s];
  }

  /** WISKEY-R8-2520: what WisKey reports about the owner's manual service grant - read only. The owner gives and withdraws it in WisKey's
   * own screen (the panel's tools page); this card offers no grant or revoke action. A refusal / unknown / unsupported is said plainly. */
  private renderGrant() {
    const g = this.grant;
    if (g === 'hidden') return nothing;
    if (g === null && !this.grantError) return nothing;
    const st: ServiceGrantState = g ? serviceGrantState(g) : 'unknown';
    const cmds = g ? serviceGrantCommands(g) : [];
    const code = g && st === 'refused' ? g.wiskey_code : null;
    const panel = isApi() && mayOpenPanel({ api: true, accessReadInstallation: can('access.read'), hidden: WISKEY_HIDDEN });
    return html`<div class="grant" data-bridge-key-grant=${st}>
      <div class="row">
        <span class="lbl">${bkt('sgTitle')}</span>
        <sw-badge kind=${this.grantKind(st)} label=${bkt(`sg_${st}`)} data-bridge-key-grant-state></sw-badge>
      </div>
      <div class="note" role="status" data-bridge-key-grant-text>${this.grantError || bkt(`sgText_${st}`)}</div>
      ${cmds.length
        ? html`<div class="row" data-bridge-key-grant-actions>
            <span class="lbl">${bkt('sgActions')}</span>
            <span class="val">${cmds.map((c) => bkt(`sgCmd_${c.replace('/', '_')}` as 'sgCmd_users_create')).join(' · ')}</span>
          </div>
          <div class="note" data-bridge-key-grant-no-cards>${bkt('sgNoCards')}</div>`
        : nothing}
      ${code ? html`<div class="note" data-bridge-key-grant-code>${technicalDetails(code)}</div>` : nothing}
      <div class="row" data-bridge-key-grant-owner>
        <span class="val">${bkt('sgOwner')}</span>
        ${panel ? html`<a class="link" href=${targetHref({ tab: 'tools', tool: null })} data-bridge-key-grant-open>${bkt('sgOpen')}</a>` : nothing}
      </div>
    </div>`;
  }

  private async run(fn: () => Promise<unknown>): Promise<void> {
    this.busy = true;
    this.error = '';
    this.saved = false;
    try {
      await fn();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
    await this.load();
  }

  private overall(s: BridgeKeyStatus): [StateKind, string] {
    if (s.revocation?.state === 'revoked') return ['error', bkt('stateRevoked')];
    if (s.watchdog?.length) return ['error', bkt('stateAttention')];
    if (s.rotation && ACTIVE_STATES.includes(s.rotation.state)) return ['partial', bkt('stateRotating')];
    if (s.last && (s.last.state === 'needs_repair' || s.last.state === 'verify_failed')) return ['error', bkt('stateAttention')];
    if (s.key && s.key.readable === false) return ['error', bkt('stateAttention')];
    if (!s.enabled) return ['neutral', bkt('stateOff')];
    return ['live', bkt('stateReady')];
  }

  /** WXH-LEFTOVERS-2405 (CR-034 section 7): the owner contacts - active system administrators who are told first about the bridge key. */
  private renderOwners(s: BridgeKeyStatus) {
    const oc = s.owner_contacts;
    if (!oc) return nothing;
    const save = (ids: string[]) => void this.run(async () => { await setOwnerContacts(ids); this.saved = true; });
    const free = oc.candidates.filter((c) => !oc.ids.includes(c.id));
    return html`<div class="row" data-bridge-key-owners>
        <span class="lbl">${bkt('ownerContacts')}</span>
        <span class="acts">
          <span class="chips">${oc.users.map((u) => html`<span class="chip ${u.valid ? '' : 'invalid'}" data-bridge-key-owner=${u.id} title=${u.valid ? '' : bkt('ownerInvalid')}>${u.name}
            <sw-button size="sm" variant="ghost" ?disabled=${this.busy} aria-label=${`${bkt('ownerRemove')} ${u.name}`} data-bridge-key-owner-remove
              @click=${() => save(oc.ids.filter((x) => x !== u.id))}>${bkt('ownerRemove')}</sw-button></span>`)}</span>
          ${free.length && oc.ids.length < oc.max
            ? html`<select aria-label=${bkt('ownerAdd')} ?disabled=${this.busy} data-bridge-key-owner-add
                @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; if (v) save([...oc.ids, v]); }}>
                <option value="" selected>${bkt('ownerAdd')}</option>
                ${free.map((c) => html`<option value=${c.id}>${c.name}</option>`)}
              </select>`
            : nothing}
        </span>
      </div>
      <div class="note" data-bridge-key-owners-note>${oc.set ? bkt('ownerReach', { n: oc.recipients }) : bkt('ownerNone')}</div>`;
  }

  /** WXH-LEFTOVERS-2405: what the watchdog reports now (conditions that already fail closed) - one short line each. */
  private watchLine(c: WatchdogCondition): string {
    if (c.code === 'generation_mismatch') return bkt('wd_generation_mismatch', { a: c.arx_generation ?? '', b: c.bridge_generation ?? '' });
    return bktCode('wd_', c.code);
  }

  private renderAsk() {
    if (!this.asking) return nothing;
    const mode = this.asking;
    return html`<div class="row" data-bridge-key-confirm=${mode}>
      <span class="val">${bkt(mode === 'hard_cut' ? 'confirmHardCut' : 'confirmRotate')}</span>
      <span class="acts">
        <sw-button size="sm" variant="primary" ?disabled=${this.busy} data-bridge-key-confirm-yes
          @click=${() => { this.asking = null; void this.run(() => startRotation(mode)); }}>${bkt('confirm')}</sw-button>
        <sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${() => (this.asking = null)}>${bkt('cancel')}</sw-button>
      </span>
    </div>`;
  }

  render() {
    if (this.notShown) return nothing;
    const s = this.s;
    if (!s) return this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing;
    const [kind, label] = this.overall(s);
    const rot = s.rotation;
    const last = s.last;
    const repair = last && last.state === 'needs_repair' ? last : null;
    const blocked = s.blocked_by ? bktCode('bl_', s.blocked_by) : '';
    return html`<sw-card heading=${bkt('title')} data-bridge-key>
      <div class="row">
        <span class="lbl">${bkt('switchLabel')}</span>
        <span class="acts">
          <sw-badge kind=${kind} label=${label} data-bridge-key-state></sw-badge>
          <sw-toggle controlled .checked=${s.enabled} ?disabled=${this.busy || (!s.enabled && !s.go_live_permitted)} label=${bkt('switchLabel')} labelHidden
            data-bridge-key-switch @change=${(e: CustomEvent<{ checked: boolean }>) => void this.run(() => setBridgeKeySettings({ enabled: e.detail.checked }))}></sw-toggle>
        </span>
      </div>
      <div class="row">
        <span class="lbl">${bkt('keyId')}</span>
        <span class="val ltr" data-bridge-key-kid>${s.key ? `${s.key.kid} · ${bkt('generation')} ${s.key.generation}` : bkt('none')}</span>
      </div>
      ${s.key ? html`<div class="row"><span class="lbl">${bkt('since')}</span><span class="val">${when(s.key.activated_at ?? s.key.created_at)}</span></div>` : nothing}
      <div class="row">
        <span class="lbl">${bkt('lastRotation')}</span>
        <span class="val" data-bridge-key-last>${(rot ?? last)
          ? `${when((rot ?? last)!.ended_at ?? (rot ?? last)!.started_at)} · ${bkt((rot ?? last)!.mode === 'hard_cut' ? 'modeHardCut' : 'modeRoutine')} · ${bktCode('st_', (rot ?? last)!.state)}`
          : bkt('none')}</span>
      </div>
      <div class="row" data-bridge-key-auto>
        <span class="val" role="status">${s.automatic === 'awaiting_click' ? bkt('autoAwaitClick') : s.automatic === 'waiting_for_bridge' ? bkt('autoWaiting') : s.automatic === 'scheduled' ? bkt('autoScheduled') : s.automatic === 'idle' ? bkt('autoIdle') : ''}</span>
        ${s.automatic === 'awaiting_click' && s.can_start
          ? html`<sw-button size="sm" variant="primary" ?disabled=${this.busy} data-bridge-key-start-first @click=${() => void this.run(() => startRotation('routine'))}>${bkt('startFirst')}</sw-button>`
          : nothing}
      </div>
      ${doorsPaused(s) ? html`<div class="note" role="status" data-bridge-key-doors-paused>${bkt('doorsPaused')}</div>` : nothing}
      ${(s.watchdog ?? []).map((c) => html`<div class="alert" role="alert" data-bridge-key-watchdog=${c.code}>${this.watchLine(c)}</div>`)}
      <div class="note" data-bridge-key-hygiene>${bkt('hygieneNote')}</div>
      ${rot?.retire_at ? html`<div class="note" role="status">${bkt('retireAt', { t: when(rot.retire_at) })}</div>` : nothing}
      <div class="row">
        <span class="lbl">${bkt('reminder')}</span>
        <span class="acts">
          ${s.reminder_due ? html`<sw-badge kind="stale" label=${bkt('reminderDue')} data-bridge-key-reminder-due></sw-badge>` : nothing}
          <select aria-label=${bkt('reminder')} ?disabled=${this.busy} data-bridge-key-reminder
            @change=${(e: Event) => { const n = Number((e.target as HTMLSelectElement).value); void this.run(async () => { await setBridgeKeySettings({ reminder_days: n }); this.saved = true; }); }}>
            ${s.reminder_values.map((n) => html`<option value=${n} ?selected=${n === s.reminder_days}>${n ? bkt('reminderDays', { n }) : bkt('reminderOff')}</option>`)}
          </select>
        </span>
      </div>
      ${this.renderOwners(s)}
      ${s.hand_over
        ? html`<div class="row" data-bridge-key-hand-over>
            <span class="lbl">${bkt('bridgeGen')}</span>
            <span class="val">${s.hand_over.bridge_generation ?? bkt('bridgeGenNone')}</span>
          </div>
          ${s.hand_over.last_rotation?.anchor_eligible && !s.hand_over.anchor_decrease_available
            ? html`<div class="note" data-bridge-key-anchor>${bkt('anchorUnavailable')}</div>`
            : nothing}`
        : nothing}
      ${this.renderAsk()}
      <div class="row">
        <span class="val" data-bridge-key-blocked>${blocked}</span>
        <span class="acts">
          ${repair
            ? html`<sw-button size="sm" ?disabled=${this.busy} data-bridge-key-resume @click=${() => void this.run(() => resumeRotation(repair.id))}>${bkt('resume')}</sw-button>`
            : nothing}
          <sw-button size="sm" variant="primary" ?disabled=${this.busy || !s.can_start || !!this.asking} data-bridge-key-rotate
            @click=${() => (this.asking = 'routine')}>${bkt('rotate')}</sw-button>
          <sw-button size="sm" ?disabled=${this.busy || !s.can_start || !!this.asking} data-bridge-key-hard-cut
            @click=${() => (this.asking = 'hard_cut')}>${bkt('hardCut')}</sw-button>
        </span>
      </div>
      <sw-bridge-key-revoke .status=${s} data-bridge-key-revoke-section @changed=${() => void this.load()}></sw-bridge-key-revoke>
      ${this.renderGrant()}
      ${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}
      ${this.saved ? html`<p class="ok" role="status">${bkt('saved')}</p>` : nothing}
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-bridge-key-card': SwBridgeKeyCard;
  }
}
