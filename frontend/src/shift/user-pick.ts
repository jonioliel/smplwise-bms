import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-field';
import { shiftArea, type ShiftUser } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import { failText } from './area-text';

/**
 * SHIFT-SCREENS-2820: one user of the system for a role - the manager, the backup, who comes instead. The server gives a page of the users,
 * so an installation with more of them gets a search by name above the list. Whoever has the role now stays in the list whatever was
 * searched. Fires `pick` (the user, null = nobody).
 */
@customElement('shift-user-pick')
export class ShiftUserPick extends LitElement {
  @property() label = '';
  @property() hint = '';
  /** The words of "nobody". */
  @property() none = '';
  @property() pick = '';
  @property() value = '';
  /** The name of who has the role now. */
  @property() name = '';
  @property({ type: Boolean }) disabled = false;
  @property({ attribute: false }) without: readonly string[] = [];
  @state() private users: readonly ShiftUser[] = [];
  @state() private more: { shown: number; total: number } | null = null;
  @state() private q = '';
  @state() private error = '';
  @query('select') private box?: HTMLSelectElement;
  private last: ShiftUser | null = null;

  static styles = [areaPartsCss, css`
    :host { display: grid; gap: var(--sw-s-2); min-inline-size: 0; align-content: start; }
  `];

  connectedCallback() {
    super.connectedCallback();
    void this.search('');
  }
  /** Another list under the same select: the browser keeps the place in the list, not the person. */
  protected updated() {
    if (this.box && this.box.value !== this.value) this.box.value = this.value;
  }
  private async search(q: string) {
    this.q = q;
    try {
      const r = await shiftArea.users(q);
      if (this.q !== q) return;
      this.users = r.users.filter((u) => u.active);
      if (!q) this.more = r.total > r.users.length ? { shown: r.users.length, total: r.total } : null;
      this.error = '';
    } catch (e) {
      if (this.q === q) this.error = failText(e);
    }
  }
  private choose(id: string) {
    this.last = this.users.find((u) => u.user_id === id) ?? (this.last?.user_id === id ? this.last : null);
    this.dispatchEvent(new CustomEvent<ShiftUser | null>('pick', { detail: this.last }));
  }

  render() {
    const list = this.users.filter((u) => !this.without.includes(u.user_id));
    const kept = this.value && !list.some((u) => u.user_id === this.value);
    const m = this.more;
    return html`<sw-field label=${this.label} hint=${this.hint}><select data-pick=${this.pick} ?disabled=${this.disabled} @change=${(e: Event) => {
      const v = (e.target as HTMLSelectElement).value;
      if (v !== this.value) this.choose(v);
    }}><option value="" ?selected=${!this.value}>${this.none}</option>${kept ? html`<option value=${this.value} selected>${this.name || this.last?.name || this.value}</option>` : nothing}${list.map((u) => html`<option value=${u.user_id} ?selected=${u.user_id === this.value}>${u.name}</option>`)}</select></sw-field>
      ${m && !this.disabled ? html`<sw-field type="search" placeholder=${tr('חיפוש בין {n} המשתמשים', { n: m.total })} .value=${this.q} data-pick-search @input=${(e: Event) => void this.search((e.target as HTMLInputElement).value.trim())} @search-clear=${() => void this.search('')}></sw-field>
        <p class="note" role="status" data-pick-more>${!this.q ? tr('ברשימה {a} מתוך {b}. את השאר מוצאים בחיפוש.', { a: m.shown, b: m.total }) : list.length ? tr('נמצאו {n} ברשימה', { n: list.length }) : tr('לא נמצא משתמש בשם הזה.')}</p>` : nothing}
      ${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-user-pick': ShiftUserPick;
  }
}
