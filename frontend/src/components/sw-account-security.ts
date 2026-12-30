import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-icon';
import './sw-own-blocks';
import './sw-password-change';
import './sw-second-factor';
import './sw-passkeys';
import './sw-device-keys';
import './sw-access-tokens';
import { ApiError } from '../api/client';
import { ownPasskeys } from '../api/passkeys';
import { recoveryStatus, secondFactorStatus, type RecoveryStatus, type SecondFactorStatus } from '../api/second-factor';
import { listDeviceKeys } from '../api/factor-screens';
import { listAccessTokens } from '../api/access-tokens';
import { onSession } from '../api/session';
import { STEP_UP_VERIFIED } from '../shell/step-up';
import { LOADING, loadFailed, readLoad, valueOf, type Load } from './load-state';
import { t } from '../i18n/he';
import { tr } from '../i18n/msg/mfa';

/** LOAD-FAILED-REST-A-2830: one read of the overview. `null` = this server or this person does not have it: the line is left out. A read that
 * failed is told by name - it used to look like "not there", and for the recovery codes like "none left". */
type Part<T> = Load<T | null>;
const read = <T,>(run: () => Promise<T>, before: Part<T>): Promise<Part<T>> => readLoad(async () => {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ApiError && [403, 404, 501].includes(err.status)) return null;
    throw err;
  }
}, before);

interface Parts {
  totp: Part<SecondFactorStatus>;
  passkeys: Part<Awaited<ReturnType<typeof ownPasskeys>>>;
  deviceKeys: Part<Awaited<ReturnType<typeof listDeviceKeys>>>;
  tokens: Part<Awaited<ReturnType<typeof listAccessTokens>>>;
  recovery: Part<RecoveryStatus>;
}
const NONE: Parts = { totp: LOADING, passkeys: LOADING, deviceKeys: LOADING, tokens: LOADING, recovery: LOADING };

/**
 * MFA-SCREENS-2510 (slice 11 of the second-factor train): החשבון שלי › אבטחה - the signed-in user's factors in one place. An overview
 * first (authenticator app on / off, passkeys, phone keys, recovery codes left, long-lived tokens), then each factor's own block, as each
 * slice built it: the authenticator code with its recovery codes (sw-second-factor, slice 7's count + regenerate), passkeys
 * (sw-passkeys, slice 4), phone keys (sw-device-keys: read-only list + revoke, slice 8) and access tokens (sw-access-tokens, slice 6).
 * The blocks keep their own look (sw-passkeys brings its own heading); this element only gathers them and adds the overview. The overview is a snapshot of the moment the
 * section opened, read again after a phone key was revoked or a step-up proof was recorded. Loaded lazily by the user menu (it carries
 * the QR code library through sw-second-factor).
 */
@customElement('sw-account-security')
export class SwAccountSecurity extends LitElement {
  @state() private ov: Parts | null = null;
  /** PASSWORD-CHANGE-2860: an Arx user (their password is kept here); a person of the home system has no password block. */
  @state() private local = false;
  private offSession?: () => void;

  private onChanged = () => void this.load();

  connectedCallback() {
    super.connectedCallback();
    this.offSession = onSession((v) => (this.local = v.me?.user.source === 'local'));
    void this.load();
    window.addEventListener(STEP_UP_VERIFIED, this.onChanged);
    this.addEventListener('factors-changed', this.onChanged);
  }

  disconnectedCallback() {
    window.removeEventListener(STEP_UP_VERIFIED, this.onChanged);
    this.removeEventListener('factors-changed', this.onChanged);
    super.disconnectedCallback();
    this.offSession?.();
  }

  private seq = 0;

  async load() {
    const mine = ++this.seq;
    const was = this.ov ?? NONE;
    const [totp, passkeys, deviceKeys, tokens] = await Promise.all([read(secondFactorStatus, was.totp), read(ownPasskeys, was.passkeys), read(listDeviceKeys, was.deviceKeys), read(listAccessTokens, was.tokens)]);
    const recovery: Part<RecoveryStatus> = valueOf(totp)?.enabled ? await read(recoveryStatus, was.recovery) : { at: 'ready', value: null };
    if (mine === this.seq) this.ov = { totp, passkeys, deviceKeys, tokens, recovery };
  }

  /** The parts that did not load, by the names of their lines. */
  private failed(o: Parts) {
    const names: Record<keyof Parts, string> = { totp: tr('אפליקציית אימות'), passkeys: tr('מפתחות גישה'), deviceKeys: tr('מפתחות טלפון'), recovery: t('secondFactor.recoveryTitle'), tokens: tr('אסימונים ארוכי טווח') };
    const keys = (Object.keys(names) as (keyof Parts)[]).filter((k) => o[k].at === 'failed');
    if (!keys.length) return nothing;
    const first = o[keys[0]];
    return html`<div data-sec-failed>${loadFailed({ heading: tr('לא נטען: {list}', { list: keys.map((k) => names[k]).join(', ') }), error: first.at === 'failed' ? first.error : undefined, retry: () => this.load() })}</div>`;
  }

  private line(key: string, icon: string, label: string, value: string, tone: 'on' | 'off' | 'warn' = 'on') {
    return html`<li data-sec-line=${key} data-state=${tone}><sw-icon name=${icon} size=${16}></sw-icon><span class="l">${label}</span><span class="v">${value}</span></li>`;
  }

  private renderOverview() {
    const o = this.ov;
    if (!o) return html`<div class="muted" data-sec-loading>${tr('טוען…')}</div>`;
    const n = (v: number) => (v === 0 ? tr('אין') : String(v));
    const [totp, pk, dk, rc, tokens] = [valueOf(o.totp), valueOf(o.passkeys), valueOf(o.deviceKeys), valueOf(o.recovery), valueOf(o.tokens)];
    const passkeys = pk?.available ? pk.credentials.length : null;
    const longLived = tokens ? tokens.tokens.filter((x) => x.kind === 'long_lived').length : null;
    const lines = [
      totp ? this.line('totp', 'shield', tr('אפליקציית אימות'), totp.enabled ? t('secondFactor.on') : t('secondFactor.off'), totp.enabled ? 'on' : 'off') : null,
      passkeys !== null ? this.line('passkeys', 'lock', tr('מפתחות גישה'), n(passkeys), passkeys ? 'on' : 'off') : null,
      dk ? this.line('device-keys', 'sensor', tr('מפתחות טלפון'), n(dk.keys.length), dk.keys.length ? 'on' : 'off') : null,
      rc ? this.line('recovery', 'list', t('secondFactor.recoveryTitle'), rc.total ? tr('{n} מתוך {total}', { n: rc.remaining, total: rc.total }) : tr('אין'), rc.low || !rc.total ? 'warn' : 'on') : null,
      longLived !== null ? this.line('long-lived', 'link', tr('אסימונים ארוכי טווח'), n(longLived), longLived ? 'warn' : 'off') : null,
    ].filter((l) => l !== null);
    return html`${this.failed(o)}${lines.length ? html`<ul class="ov" aria-label=${tr('סיכום האבטחה')} data-sec-overview>${lines}</ul>` : nothing}`;
  }

  render() {
    return html`
      <sw-own-blocks></sw-own-blocks>
      ${this.renderOverview()}
      ${this.local ? html`<section data-sec-block="password"><sw-password-change></sw-password-change></section>` : nothing}
      <section data-sec-block="totp" aria-labelledby="h-totp"><h3 id="h-totp">${tr('אפליקציית אימות וקודי שחזור')}</h3><sw-second-factor></sw-second-factor></section>
      <section data-sec-block="passkeys"><sw-passkeys></sw-passkeys></section>
      <section data-sec-block="device-keys" aria-labelledby="h-dk"><h3 id="h-dk">${tr('מפתחות טלפון')}</h3><sw-device-keys></sw-device-keys></section>
      <section data-sec-block="tokens" aria-labelledby="h-tk"><h3 id="h-tk">${tr('אסימוני גישה')}</h3><sw-access-tokens></sw-access-tokens></section>
    `;
  }

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
    }
    .ov {
      list-style: none;
      margin: 0;
      padding: var(--sw-s-1) var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      display: flex;
      flex-direction: column;
    }
    .ov li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-s-8);
    }
    .ov li + li {
      border-block-start: thin solid var(--sw-border);
    }
    .ov sw-icon {
      color: var(--sw-text-3);
      flex-shrink: 0;
    }
    .ov li[data-state='on'] sw-icon {
      color: var(--sw-accent);
    }
    .ov li[data-state='warn'] sw-icon,
    .ov li[data-state='warn'] .v {
      color: var(--sw-warning-text);
    }
    .l {
      flex: 1;
      min-inline-size: 0;
      color: var(--sw-text);
    }
    .v {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
      unicode-bidi: isolate;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    section + section {
      padding-block-start: var(--sw-s-3);
      border-block-start: thin solid var(--sw-border);
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-account-security': SwAccountSecurity;
  }
}
