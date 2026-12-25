import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-toggle';
import '../components/sw-button';
import { settingsStyles } from '../styles/settings';
import { ApiError, describeError } from '../api/client';
import { intakeApi, type UrgentType } from '../api/tickets-intake';
import { confirmDialog } from '../components/confirm-dialog';
import { SharedEdit, changedFields, part, type EditFields } from '../components/shared-edit';
import { utx } from '../i18n/urgent-types';
import { ticketSettingsCss } from './settings-styles';

type Switches = Record<string, boolean>;
const LABELS: Record<string, Parameters<typeof utx>[0]> = {
  'U-fire': 'fire', 'U-gas': 'gas', 'U-trapped': 'trapped', 'U-medical': 'medical', 'U-electric': 'electric', 'U-help': 'help', 'U-flood': 'flood', 'U-security': 'security',
};
const switchesOf = (types: readonly UrgentType[]): Switches => Object.fromEntries(types.map((t) => [t.id, t.on]));

/**
 * DANGER-SETTINGS-2820: which kinds of danger make a free-text request urgent (the intake queue and the report stickers read the same switches). All on
 * by default. The form sends only the switches this person changed. Turning off a kind that may endanger life is confirmed first, with its name.
 * Who may not configure, and an older server, see no card. Events: `saved`, `notice`.
 */
@customElement('tickets-urgent-types')
export class TicketsUrgentTypes extends LitElement {
  @state() private types: UrgentType[] = [];
  @state() private busy = false;
  private form: SharedEdit<Switches, string> | null = null;

  static styles = [settingsStyles, ticketSettingsCss, css`
    :host { display: block; min-inline-size: 0; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: var(--sw-s-2); }
    .grid2 .row { margin: 0; padding: 8px 12px; }
    .foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-start: var(--sw-s-3); }
    .foot a { margin-inline-start: auto; color: var(--sw-accent-text, var(--sw-accent)); }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  private tell(detail: { ok?: string; error?: string }): void {
    this.dispatchEvent(new CustomEvent('notice', { detail, bubbles: true, composed: true }));
  }

  private async load(): Promise<void> {
    try {
      const { types } = await intakeApi.urgentTypes();
      const fields: EditFields<Switches, string> = Object.fromEntries(types.map((t) => [t.id, { of: [t.id] }]));
      if (this.form) this.form.moved(switchesOf(types));
      else this.form = new SharedEdit(fields, switchesOf(types));
      this.types = types;
    } catch (e) {
      if (!(e instanceof ApiError && (e.status === 403 || e.status === 404))) this.tell({ error: describeError(e) });
    }
  }

  private set(change: Switches): void {
    this.form?.set(change);
    this.requestUpdate();
  }

  private name(id: string): string {
    const key = LABELS[id];
    return key ? utx(key) : id;
  }

  private async save(): Promise<void> {
    const form = this.form;
    if (!form?.ready || this.busy) return;
    const sent = form.draft;
    const changed = changedFields(form.fields, form.base, sent);
    const life = this.types.filter((t) => t.life && changed.includes(t.id) && !sent[t.id]);
    if (life.length && !(await confirmDialog({ heading: utx('warnTitle'), body: utx('warn', { list: life.map((t) => this.name(t.id)).join(', ') }), confirmLabel: utx('warnOk'), danger: true, focusCancel: true }))) return;
    this.busy = true;
    try {
      const { types } = await intakeApi.saveUrgentTypes(part(form.fields, changed, sent) as Switches, part(form.fields, changed, form.base) as Switches, life.length > 0);
      this.types = types;
      form.saved(sent, switchesOf(types));
      this.tell({ ok: utx('saved') });
      this.dispatchEvent(new CustomEvent('saved'));
    } catch (e) {
      this.tell({ error: describeError(e) });
      if (e instanceof ApiError && e.status === 409) await this.load();
    } finally {
      this.busy = false;
    }
  }

  render() {
    const form = this.form;
    if (!form || !this.types.length) return nothing;
    const now = form.draft;
    return html`<sw-card heading=${utx('title')} data-card="urgent-types">
      <div class="hint">${utx('hint')}</div>
      <div class="grid2">${this.types.map((t) => html`<div class="row"><span class="lbl">${this.name(t.id)}</span>
        <sw-toggle controlled label=${this.name(t.id)} labelHidden .checked=${now[t.id]} ?disabled=${this.busy} data-urgent=${t.id}
          @change=${(e: CustomEvent<{ checked: boolean }>) => this.set({ [t.id]: e.detail.checked })}></sw-toggle></div>`)}</div>
      <div class="foot"><sw-button variant="primary" ?disabled=${this.busy || !form.ready} data-urgent-save @click=${() => void this.save()}>${utx('save')}</sw-button>
        <sw-button ?disabled=${this.busy || this.types.every((t) => now[t.id])} data-urgent-reset @click=${() => this.set(Object.fromEntries(this.types.map((t) => [t.id, true])))}>${utx('reset')}</sw-button>
        <a href="#/system/notifications?section=sources" data-urgent-levels>${utx('levels')}</a></div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-urgent-types': TicketsUrgentTypes;
  }
}
