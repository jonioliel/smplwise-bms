import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-toggle';
import { describeError } from '../api/client';
import { getSettings, patchSettings } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { isApi } from '../api/session';
import {
  DEFAULT_MOBILE_OPTIONS, MENU_ONE_ROW_LABEL, MOBILE_OPTION_LABEL, mobileOptions, normalizeMobileOptions, onMobileOptions, setInstallationMobileOptions,
  type MobileKind, type MobileOptions,
} from '../shell/phone';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { tr } from '../i18n/msg/system-b';

/** The options in the order the settings card lists them (the structure guard first: it is on by default). */
const KINDS: readonly MobileKind[] = ['structure', 'control_images', 'layout_editor', 'wall_arrange', 'settings_writes', 'permissions'];

/**
 * הגדרות › כללי › אפשרויות נייד (owner 2026-09-30): which kinds of management the phone UI (a screen narrower than
 * 768 px) hides, and whether its bottom menu shows every area in one row (SHIFT-NAV-2820). One toggle each, installation-wide; only who may change settings sees the toggles enabled. A UX guard:
 * the server's permissions do not change, and a wide window reaches every screen. The value is the `ui.mobile` setting
 * (backend services/mobile_options.py, frontend shell/phone.ts).
 */
@customElement('system-mobile-options')
export class SystemMobileOptions extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private draft: MobileOptions = { ...mobileOptions() };
  @state() private canEdit = false;
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  private stop?: () => void;

  static styles = [css`
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    .lbl {
      font-weight: var(--sw-fw-medium);
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-block-start: 12px;
    }
    .ok {
      color: var(--sw-live);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onMobileOptions(() => {
      if (!this.dirty) this.draft = { ...mobileOptions() };
    });
    if (isApi()) {
      void getSettings()
        .then((r) => {
          this.canEdit = r.can_edit;
          setInstallationMobileOptions(r.settings['ui.mobile']);
          this.draft = { ...mobileOptions() };
        })
        .catch(() => undefined);
    }
  }

  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private get dirty(): boolean {
    const now = mobileOptions();
    return (Object.keys(DEFAULT_MOBILE_OPTIONS) as (keyof MobileOptions)[]).some((k) => this.draft[k] !== now[k]);
  }

  private set(key: keyof MobileOptions, on: boolean) {
    this.draft = { ...this.draft, [key]: on };
    this.message = '';
  }

  private async save() {
    this.busy = true;
    this.error = '';
    try {
      const r = await patchSettings({ 'ui.mobile': this.draft });
      invalidateSettings();
      setInstallationMobileOptions(r.settings['ui.mobile']); // every open screen follows at once
      this.draft = normalizeMobileOptions(r.settings['ui.mobile']);
      this.message = tr('האפשרויות נשמרו');
      setTimeout(() => (this.message = ''), 2500);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private row(id: string, key: keyof MobileOptions, label: string, editable: boolean) {
    return html`<div class="row" data-mobile-option=${id}><span class="lbl">${label}</span>
      <sw-toggle ?checked=${this.draft[key]} ?disabled=${!editable || this.busy} label=${label} labelHidden data-mobile-toggle=${id} @change=${(e: CustomEvent<{ checked: boolean }>) => this.set(key, e.detail.checked)}></sw-toggle></div>`;
  }

  render() {
    const editable = this.canEdit && isApi();
    return html`<sw-card heading=${tr('אפשרויות נייד')} subheading=${tr('חלות רק במסך צר (עד 768 פיקסלים); ההרשאות אינן משתנות')} data-mobile-options>
      ${this.row('menu_one_row', 'menu_one_row', MENU_ONE_ROW_LABEL, editable)}
      ${KINDS.map((k) => this.row(k, `hide_${k}`, MOBILE_OPTION_LABEL[k], editable))}
      ${editable
        ? html`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-mobile-save ?disabled=${!this.dirty || this.busy} @click=${() => void this.save()}>${tr('שמור')}</sw-button>
            ${this.message ? html`<span class="ok" role="status" data-mobile-message>${this.message}</span>` : nothing}
            ${this.error ? html`<span class="err" role="alert">${this.error}</span>` : nothing}
          </div>`
        : nothing}
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-mobile-options': SystemMobileOptions;
  }
}
