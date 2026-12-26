import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import { ApiError, describeError } from '../api/client';
import { getCallScreens, putCallScreens, type CallScreen, type CallScreensView } from '../api/intercom-calls';
import { can, isApi } from '../api/session';
import { fill, ict } from '../i18n/incoming-calls';
import { settingsStyles } from '../styles/settings';
import { bubbleChrome } from '../styles/bubble-chrome';

/**
 * CALL-ON-WALL-KIOSK-2830: which wall displays and kiosks show that somebody rings at a door station (components/sw-incoming-call.ts with
 * `screen`), under the setting of the staff card. A screen is the account that is signed in on it. All of them are off at first. A
 * person's account can be added by hand, for a desk that keeps the kiosk page open. Whoever is signed in, a screen only shows the call. GET / PUT intercom/calls/screens, `system.configure`, audited by the server, which decides all of it again at every read.
 */
@customElement('system-call-screens')
export class SystemCallScreens extends LitElement {
  @state() private view: CallScreensView | null = null;
  @state() private rows: CallScreen[] = [];
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  @state() private failed = '';

  static styles = [
    settingsStyles,
    css`
      :host {
        display: contents;
        --row: max(2.75rem, var(--sw-touch-desktop, 2.75rem));
        --sw-ctl-h-md: var(--row);
        --sw-ctl-h-sm: var(--row);
      }
      sw-card {
        margin-block-start: 0.75rem;
      }
      .screen {
        display: grid;
        gap: 0.25rem;
        padding-block: 0.6rem;
        border-block-start: thin solid var(--sw-border);
      }
      .top {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-block-size: var(--row);
      }
      .top > b {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
        font-weight: var(--sw-fw-semibold, 600);
      }
      .top small {
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm, 0.8rem);
        font-weight: var(--sw-fw-regular, 400);
      }
      .checks {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 1.25rem;
      }
      .checks label {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-block-size: var(--row);
        cursor: pointer;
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

  private take(v: CallScreensView): void {
    this.view = v;
    this.rows = v.screens.map((s) => ({ ...s, stations: [...s.stations] }));
  }

  private async load(): Promise<void> {
    this.failed = '';
    if (!isApi() || !can('system.configure')) return;
    try {
      this.take(await getCallScreens());
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 404) this.failed = describeError(err);
      else this.tell(0); // an older server: no card, and no screen shows a call
    }
  }

  private edit(rows: CallScreen[]): void {
    this.rows = rows;
    this.message = this.error = '';
  }

  private redraft(id: string, p: Partial<CallScreen>): void {
    this.edit(this.rows.map((r) => (r.user_id === id ? { ...r, ...p } : r)));
  }

  private get dirty(): boolean {
    const text = (rows: readonly CallScreen[]) => JSON.stringify(rows.map((r) => ({ ...r, stations: [...r.stations].sort() })));
    return !!this.view && text(this.rows) !== text(this.view.screens);
  }

  private told = '';

  /** The line of the card this setting is on says how many screens show a call, and that something here was not saved. */
  protected updated(): void {
    if (this.view) this.tell(this.view.screens.filter((s) => s.show).length); // until the list was read nothing is claimed about the screens
  }

  private tell(on: number): void {
    const detail = { on, dirty: this.dirty };
    const now = `${detail.on} ${detail.dirty}`;
    if (now === this.told) return;
    this.told = now;
    this.dispatchEvent(new CustomEvent('call-screens-state', { detail }));
  }

  private async save(): Promise<void> {
    if (this.busy || !this.dirty) return;
    this.busy = true;
    this.message = this.error = '';
    try {
      this.take(await putCallScreens(this.rows));
      this.message = ict().setting.saved;
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private flag(r: CallScreen, key: 'picture' | 'sound', label: string, text: string): TemplateResult {
    return html`<div class="row"><span class="lbl">${label}<span class="muted">${text}</span></span>
      <sw-toggle size="sm" labelHidden data-call-screen-flag=${key} label=${label} .checked=${r[key]} ?disabled=${this.busy} @change=${(e: Event) => this.redraft(r.user_id, { [key]: toggled(e) })}></sw-toggle></div>`;
  }

  private options(r: CallScreen, stations: CallScreensView['stations']): TemplateResult {
    const t = ict().screens;
    const s = ict().setting;
    return html`<div class="row stack"><span class="lbl">${s.stationsLabel}<span class="muted">${r.stations.length ? '' : s.stationsAll}</span></span>
        ${stations.length
          ? html`<div class="checks">${stations.map((x) => html`<label><sw-toggle size="sm" in-label labelHidden label=${x.name || '—'} data-call-screen-station=${x.id} .checked=${r.stations.includes(x.id)} ?disabled=${this.busy}
              @change=${(e: Event) => this.redraft(r.user_id, { stations: toggled(e) ? [...r.stations, x.id] : r.stations.filter((id) => id !== x.id) })}></sw-toggle>${x.name || '—'}</label>`)}</div>`
          : html`<span class="muted">${s.stationsNone}</span>`}</div>
      ${this.flag(r, 'picture', t.picture, t.pictureText)}
      ${this.flag(r, 'sound', s.sound, s.soundText)}`;
  }

  private row(r: CallScreen, stations: CallScreensView['stations']): TemplateResult {
    const t = ict().screens;
    return html`<div class="screen" role="group" aria-label=${r.name} data-call-screen=${r.user_id} data-kind=${r.kind}>
      <div class="top"><b>${r.name}<small>${t.kind[r.kind]}</small></b>
        ${r.kind === 'person'
          ? html`<sw-button variant="ghost" icon="trash" data-call-screen-remove aria-label=${fill(t.removeName, { name: r.name })} ?disabled=${this.busy} @click=${() => this.edit(this.rows.filter((x) => x.user_id !== r.user_id))}>${t.remove}</sw-button>`
          : nothing}
        <sw-toggle size="sm" labelHidden data-call-screen-show label=${fill(t.showOn, { name: r.name })} .checked=${r.show} ?disabled=${this.busy} @change=${(e: Event) => this.redraft(r.user_id, { show: toggled(e) })}></sw-toggle></div>
      ${r.show ? this.options(r, stations) : nothing}
    </div>`;
  }

  private add(e: Event): void {
    const select = e.target as HTMLSelectElement;
    const p = this.addable().find((x) => x.id === select.value);
    select.value = '';
    if (p) this.edit([...this.rows, { user_id: p.id, name: p.name, kind: 'person', show: true, stations: [], picture: false, sound: false }]);
  }

  /** Who can still be added: a person that was taken off the list just now too. */
  private addable(): { id: string; name: string }[] {
    const v = this.view!;
    const was = v.screens.filter((s) => s.kind === 'person').map((s) => ({ id: s.user_id, name: s.name }));
    return [...v.people, ...was].filter((p) => !this.rows.some((r) => r.user_id === p.id));
  }

  render() {
    if (!isApi() || !can('system.configure')) return nothing;
    const t = ict().screens;
    const s = ict().setting;
    if (this.failed) {
      return html`<sw-card heading=${t.title} data-call-screens="error"><div class="row"><span class="lbl">${s.error}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${() => void this.load()}>${s.retry}</sw-button></div></sw-card>`;
    }
    const v = this.view;
    if (!v) return nothing;
    const people = this.addable();
    return html`<sw-card heading=${t.title} subheading=${t.sub} data-call-screens="ready">
      ${this.rows.length ? repeat(this.rows, (r) => r.user_id, (r) => this.row(r, v.stations)) : html`<p class="muted" data-call-screens-none>${t.none}</p>`}
      ${people.length
        ? html`<div class="row screen-add"><span class="lbl">${t.add}<span class="muted">${t.addText}</span></span><sw-field class="ctl"><select data-call-screen-add aria-label=${t.add} ?disabled=${this.busy} @change=${this.add}>
            <option value="">${t.choose}</option>${people.map((p) => html`<option value=${p.id}>${p.name}</option>`)}</select></sw-field></div>`
        : nothing}
      <div class="foot">
        <sw-button variant="primary" icon="check" data-save-call-screens ?disabled=${!this.dirty || this.busy} @click=${() => void this.save()}>${s.save}</sw-button>
        ${this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}
        ${this.error ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}
      </div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-call-screens': SystemCallScreens;
  }
}
