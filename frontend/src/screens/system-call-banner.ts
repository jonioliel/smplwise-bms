import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import { conflictBox } from '../components/edit-conflict-box';
import { SharedEdit, part, type EditFields } from '../components/shared-edit';
import { ApiError, describeError } from '../api/client';
import { changeCallBannerSettings, getCallBannerSettings, type CallBannerMode, type CallBannerSettings, type CallBannerSettingsView } from '../api/intercom-calls';
import { can, isApi } from '../api/session';
import { ict } from '../i18n/incoming-calls';
import { settingsStyles } from '../styles/settings';
import { bubbleChrome } from '../styles/bubble-chrome';
import { callsSummary, emitFoldSummary, withUnsaved } from '../access-control/settings-cards-logic';
import { sct } from '../i18n/settings-cards';

const MODES: readonly CallBannerMode[] = ['off', 'everyone', 'roles'];
type Part = keyof CallBannerSettings;
const PARTS: EditFields<CallBannerSettings, Part> = { mode: { of: ['mode'] }, roles: { of: ['roles'], list: true }, stations: { of: ['stations'], list: true, emptyIsAll: true }, sound: { of: ['sound'] } };

/**
 * WISKEY-INBOUND-CALLS-2382: "שיחות נכנסות מעמדות" - who gets the incoming-call banner (components/sw-incoming-call.ts), in Settings ›
 * כללי › מתגי מסכי כניסה, under the stations screen's display settings. New behaviour, so OFF by default: nobody / everyone holding
 * the call right on the station / only chosen roles; optionally only some stations (none chosen = all); and whether it rings (the
 * quiet hours of the notification settings still hold the ring). GET / PUT intercom/calls/settings, `system.configure`, audited by
 * the server. The banner never widens a right: whoever gets it still needs the call right on that station's chain.
 */
@customElement('system-call-banner')
export class SystemCallBanner extends LitElement {
  /** SETTINGS-INTERCOM-CARDS-2401: drawn inside a card of layout a - no heading of its own; the summary line is reported instead. */
  @property({ type: Boolean, reflect: true }) bare = false;
  @state() private view: CallBannerSettingsView | null = null;
  /** The server said that somebody saved meanwhile, and nothing was typed or sent since: only then is the person asked to save again. */
  @state() private stale = false;
  /** the open form, beside what somebody else may save meanwhile */
  private edit: SharedEdit<CallBannerSettings, Part> | null = null;
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  @state() private failed = '';
  /** The server has no such setting (an older backend): the card is not drawn at all. */
  @state() private absent = false;
  private gen = 0;

  static styles = [
    settingsStyles,
    css`
      /* no box of its own: while nothing is drawn (loading, an older backend) the settings column's gap is not taken */
      :host {
        display: contents;
        --sw-ctl-h-md: max(44px, var(--sw-touch-desktop, 44px));
        --sw-ctl-h-sm: max(44px, var(--sw-touch-desktop, 44px));
      }
      .checks {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 16px;
      }
      .checks label,
      label.one {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-block-size: 44px;
        cursor: pointer;
      }
      input[type='checkbox'] {
        inline-size: 18px;
        block-size: 18px;
        accent-color: var(--sw-accent);
      }
      .row.stack {
        flex-direction: column;
        align-items: stretch;
      }
      .row.stack .lbl {
        flex: none;
      }
    `,
    bubbleChrome,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback(): void {
    this.gen += 1;
    super.disconnectedCallback();
  }

  private async load(): Promise<void> {
    const gen = ++this.gen;
    this.failed = '';
    if (!isApi() || !can('system.configure')) return;
    try {
      const v = await getCallBannerSettings();
      if (gen !== this.gen) return;
      this.view = v;
      this.edit = new SharedEdit(PARTS, v.settings);
    } catch (err) {
      if (gen !== this.gen) return;
      if (!(err instanceof ApiError) || err.status === 404) this.absent = true;
      else this.failed = describeError(err);
    }
  }

  private patch(p: Partial<CallBannerSettings>): void {
    if (!this.edit) return;
    this.stale = false;
    this.edit.set(p);
    this.requestUpdate();
    this.message = '';
    this.error = '';
  }

  private toggle(list: 'roles' | 'stations', id: string, on: boolean): void {
    if (!this.edit) return;
    const cur = this.edit.draft[list].filter((x) => x !== id);
    this.patch({ [list]: on ? [...cur, id] : cur });
  }

  private dirty(): boolean {
    return !!this.edit?.changed.length;
  }

  private async save(): Promise<void> {
    const e = this.edit;
    if (!e || this.busy || !e.ready) return;
    this.busy = true;
    this.error = '';
    this.stale = false;
    try {
      const v = await changeCallBannerSettings(part(PARTS, e.changed, e.draft), part(PARTS, e.changed, e.base));
      this.view = v;
      this.edit = new SharedEdit(PARTS, v.settings);
      this.message = ict().setting.saved;
    } catch (err) {
      this.error = describeError(err);
      if (err instanceof ApiError && err.status === 409) await this.follow(e);
    } finally {
      this.busy = false;
    }
  }

  /** What is saved now comes in under the open form. When it cannot be read the form stands on what it knew, and is refused again. */
  private async follow(e: SharedEdit<CallBannerSettings, Part>): Promise<void> {
    try {
      const v = await getCallBannerSettings();
      if (this.edit !== e) return;
      this.view = v;
      e.moved(v.settings);
      this.stale = true;
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private meanwhile(e: SharedEdit<CallBannerSettings, Part>) {
    const t = ict().setting;
    const label: Record<Part, string> = { mode: t.mode, roles: t.rolesLabel, stations: t.stationsLabel, sound: t.sound };
    const names = (ids: string[], of: readonly { id: string; name: string }[] = []) => ids.map((id) => of.find((x) => x.id === id)?.name || id).join(', ');
    const text = (f: Part, s: CallBannerSettings): string => (f === 'mode' ? { off: t.off, everyone: t.everyone, roles: t.roles }[s.mode] : f === 'sound' ? (s.sound ? t.soundOn : t.soundOff)
      : f === 'roles' ? names(s.roles, this.view?.roles) : s.stations.length ? names(s.stations, this.view?.stations) : t.stationsAll);
    return conflictBox(e, { label: (f) => label[f], value: text, disabled: this.busy, refused: this.stale, chosen: () => {
      if (!e.both.length) this.error = '';
      this.requestUpdate();
    } });
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the one-line summary of the saved choice (the card's header in layout a). */
  summary(): string {
    const s = this.view?.settings;
    if (this.failed) return sct().sum.failed;
    if (!s) return sct().sum.loading;
    return withUnsaved(callsSummary(s.mode, s.roles.length, s.stations.length, s.sound), this.dirty());
  }

  protected updated(): void {
    // an older server without the setting, or a viewer who may not change it: no card at all (its header too)
    if (this.bare) emitFoldSummary(this, { card: 'calls', summary: this.summary(), present: isApi() && can('system.configure') && !this.absent });
  }

  render() {
    if (!isApi() || !can('system.configure') || this.absent) return nothing;
    const t = ict().setting;
    const heading = this.bare ? '' : t.title;
    if (this.failed) {
      return html`<sw-card heading=${heading} data-call-banner-setting="error"><div class="row"><span class="lbl">${t.error}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${() => void this.load()}>${t.retry}</sw-button></div></sw-card>`;
    }
    const v = this.view;
    const e = this.edit;
    if (!v || !e) return nothing; // drawn once it is known (an older backend has no such setting: never a flash of an empty card)
    const d = e.draft;
    const label: Record<CallBannerMode, string> = { off: t.off, everyone: t.everyone, roles: t.roles };
    const needRole = d.mode === 'roles' && d.roles.length === 0;
    return html`<sw-card heading=${heading} subheading=${this.bare ? '' : t.sub} data-call-banner-setting="ready" data-mode=${d.mode}>
      ${this.meanwhile(e)}
      <div class="row"><span class="lbl">${t.mode}<span class="muted">${t.modeText}</span></span>
        <sw-field class="ctl"><select data-call-banner-mode ?disabled=${this.busy} @change=${(e: Event) => this.patch({ mode: (e.target as HTMLSelectElement).value as CallBannerMode })}>
          ${MODES.map((m) => html`<option value=${m} .selected=${live(d.mode === m)}>${label[m]}</option>`)}
        </select></sw-field></div>
      ${d.mode === 'roles'
        ? html`<div class="row stack" data-call-banner-roles><span class="lbl">${t.rolesLabel}${needRole ? html`<span class="muted" role="alert">${t.needRole}</span>` : nothing}</span>
            <div class="checks">${v.roles.map((r) => html`<label><input type="checkbox" data-call-banner-role=${r.id} .checked=${live(d.roles.includes(r.id))} ?disabled=${this.busy}
              @change=${(e: Event) => this.toggle('roles', r.id, (e.target as HTMLInputElement).checked)} />${r.name}</label>`)}</div></div>`
        : nothing}
      ${d.mode !== 'off'
        ? html`<div class="row stack" data-call-banner-stations><span class="lbl">${t.stationsLabel}<span class="muted">${d.stations.length ? '' : t.stationsAll}</span></span>
              ${v.stations.length
                ? html`<div class="checks">${v.stations.map((s) => html`<label><input type="checkbox" data-call-banner-station=${s.id} .checked=${live(d.stations.includes(s.id))} ?disabled=${this.busy}
                    @change=${(e: Event) => this.toggle('stations', s.id, (e.target as HTMLInputElement).checked)} />${s.name || '—'}</label>`)}</div>`
                : html`<span class="muted">${t.stationsNone}</span>`}</div>
            <div class="row"><span class="lbl">${t.sound}<span class="muted">${t.soundText}</span></span>
              <label class="one"><sw-toggle size="sm" labelHidden in-label data-call-banner-sound label=${t.sound} .checked=${live(d.sound)} ?disabled=${this.busy} @change=${(e: Event) => this.patch({ sound: toggled(e) })}></sw-toggle></label></div>`
        : nothing}
      <div class="foot">
        <sw-button variant="primary" icon="check" data-save-call-banner ?disabled=${!e.ready || needRole || this.busy} @click=${() => void this.save()}>${t.save}</sw-button>
        ${this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}
        ${this.error ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}
      </div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-call-banner': SystemCallBanner;
  }
}
