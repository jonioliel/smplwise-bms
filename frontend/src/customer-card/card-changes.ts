import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import type { SwCheckbox } from '../components/sw-checkbox';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-state-panel';
import { describeError } from '../api/client';
import { addHolding, patchCustomer, removeContact, setContact } from '../api/customers';
import type { CustomerCard } from '../api/generated/wire-customers';
import { tenantsStructure, tenantsSummary, tenantsUnitCards, type TenantCard, type TenantFloor } from '../api/tenants';
import { checkedOf } from '../components/sw-checkbox-logic';
import { CUSTOMER_EMAIL } from '../components/customer-form';
import { dateInputLang } from '../api/day-format';
import { TabsModeController } from '../shell/tabs-mode';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { billsText, cardRoleText, placeText } from './words';

export type CardChange = '' | 'unit' | 'people' | 'details';
const DETAILS = ['name', 'tax_id', 'phone', 'email', 'address'] as const;
type Details = Record<(typeof DETAILS)[number], string>;

/**
 * CUSTOMER-CARD-2780 `<customer-card-changes>`: what is changed from the customer card - another unit, which of the residents are his people
 * and who of them gets his bills, and the details of a customer who has no account yet (with an account they are kept in the form of the
 * bills, as before). Every change is one request; the answer is the card as it is now (`changed`).
 */
@customElement('customer-card-changes')
export class CustomerCardChanges extends LitElement {
  @property({ attribute: false }) card: CustomerCard | null = null;
  @property() open: CardChange = '';
  @property({ type: Boolean }) tall = false;
  @state() private buildings: { id: string; name: string }[] = [];
  @state() private building = '';
  @state() private floors: readonly TenantFloor[] = [];
  @state() private floor = '';
  @state() private unit = '';
  @state() private from = '';
  @state() private people: (TenantCard & { place: string })[] | null = null;
  @state() private form: Details = { name: '', tax_id: '', phone: '', email: '', address: '' };
  /** The details that were not good enough to save, said beside them. */
  @state() private missing: Partial<Record<keyof Details, string>> = {};
  @state() private busy = false;
  @state() private error = '';
  private readonly tabsMode = new TabsModeController(this, 'area');
  private seq = 0;

  static styles = [residentsCss, css`
    :host { display: contents; }
    .body { display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .acts { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(var(--sw-s-10) * 4), 1fr)); gap: var(--sw-s-3); }
    .err { color: var(--sw-danger-text); margin: 0; }
    .well { flex-wrap: wrap; }
    .well:has([data-until]) .tx { flex-basis: 12em; } /* the key that takes the limit away goes below the name where there is no room for both */
    .hint { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('open') || !this.open) return;
    this.error = '';
    this.missing = {};
    this.busy = false;
    const c = this.card;
    if (this.open === 'unit') void this.loadBuildings();
    else if (this.open === 'people') void this.loadPeople();
    else if (c) this.form = { name: c.name, tax_id: c.tax_id ?? '', phone: c.phone ?? '', email: c.email ?? '', address: c.address ?? '' };
  }

  private async loadBuildings() {
    this.unit = this.floor = this.from = '';
    try {
      this.buildings = (await tenantsSummary()).buildings;
      const near = this.card?.holdings.find((h) => h.running)?.building_id ?? '';
      await this.pickBuilding(this.buildings.find((b) => b.id === near)?.id ?? this.buildings[0]?.id ?? '');
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private async pickBuilding(id: string) {
    const mine = ++this.seq;
    this.building = id;
    this.floors = [];
    this.floor = this.unit = '';
    if (!id) return;
    try {
      const s = await tenantsStructure(id);
      if (mine !== this.seq) return;
      this.floors = [...s.floors].sort((a, b) => b.level - a.level);
      this.floor = this.floors.find((f) => f.units.length)?.id ?? '';
    } catch (e) {
      if (mine === this.seq) this.error = describeError(e);
    }
  }

  /** The residents of the places he holds today, and whoever is already his. */
  private async loadPeople() {
    this.people = null;
    const c = this.card;
    if (!c) return;
    try {
      const now = c.holdings.filter((h) => h.running);
      const units = new Map(now.filter((h) => h.unit_id).map((h) => [h.unit_id ?? '', placeText(h)]));
      for (const b of new Set(now.filter((h) => !h.unit_id).map((h) => h.building_id ?? ''))) {
        const s = await tenantsStructure(b);
        for (const f of s.floors) if (now.some((h) => !h.unit_id && h.floor_id === f.id)) for (const u of f.units) units.set(u.id, placeText({ ...u, unit_id: u.id, floor_name: f.name }));
      }
      for (const p of c.contacts) if (!p.left && !units.has(p.unit_id)) units.set(p.unit_id, '');
      const lists = await Promise.all([...units].map(async ([id, place]) => (await tenantsUnitCards(id)).cards.filter((x) => x.unit_id === id).map((x) => ({ ...x, place }))));
      this.people = lists.flat();
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  private async send(what: () => Promise<CustomerCard>, end = true) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      this.dispatchEvent(new CustomEvent('changed', { detail: { card: await what() } }));
      if (end) this.close();
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  /** One box of the people. What the server refused is seen in the box again, and the focus stays on it (it is off while it is sent). */
  private async tick(e: Event, what: () => Promise<CustomerCard>) {
    const box = e.currentTarget as SwCheckbox;
    const on = checkedOf(e);
    await this.send(what, false);
    if (this.error) box.checked = !on;
    await this.updateComplete;
    await box.updateComplete;
    if (!this.shadowRoot?.activeElement) box.focus();
  }

  /** The button leaves with the limit it took away, so the focus goes on to the mark beside it. */
  private async lift(e: Event, what: () => Promise<CustomerCard>) {
    const row = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-person]');
    await this.send(what, false);
    await this.updateComplete;
    if (!this.shadowRoot?.activeElement) row?.querySelector<HTMLElement>('sw-checkbox:last-of-type')?.focus();
  }

  private async saveDetails(c: CustomerCard, changed: readonly (keyof Details)[]) {
    const f = this.form;
    const email = f.email.trim();
    this.missing = { ...(f.name.trim() ? {} : { name: tr('חובה למלא שם.') }), ...(email && !CUSTOMER_EMAIL.test(email) ? { email: tr('כתובת דוא״ל לא תקינה.') } : {}) };
    const [first] = Object.keys(this.missing);
    if (!first) return this.send(() => patchCustomer(c.id, { revision: c.revision, ...Object.fromEntries(changed.map((k) => [k, f[k].trim()])) }));
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>(`input[name="${first}"]`)?.focus();
  }

  private pick(label: string, items: { id: string; label: string }[], value: string, choose: (id: string) => void) {
    return html`<sw-field label=${label}><sw-dropdown block ?tall=${this.tall} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${label} .items=${items} .value=${value}
      @change=${(e: CustomEvent<{ id: string }>) => choose(e.detail.id)}></sw-dropdown></sw-field>`;
  }

  private unitForm(c: CustomerCard) {
    const units = this.floors.find((f) => f.id === this.floor)?.units ?? [];
    const save = () => void this.send(() => addHolding(c.id, { ...(this.unit === 'floor' ? { floor_id: this.floor } : { unit_id: this.unit }), ...(this.from ? { starts_on: this.from } : {}) }));
    return html`<div class="body">
        ${this.buildings.length > 1 ? this.pick(tr('בניין'), this.buildings.map((b) => ({ id: b.id, label: b.name })), this.building, (id) => void this.pickBuilding(id)) : nothing}
        <div class="two">${this.pick(tr('קומה'), this.floors.map((f) => ({ id: f.id, label: f.name })), this.floor, (id) => { this.floor = id; this.unit = ''; })}
          ${this.pick(tr('יחידה'), [{ id: 'floor', label: tr('כל הקומה') }, ...units.map((u) => ({ id: u.id, label: placeText({ ...u, unit_id: u.id, floor_name: '' }) }))], this.unit, (id) => (this.unit = id))}</div>
        <sw-field label=${tr('מתאריך')}><input type="date" lang=${dateInputLang()} data-from .value=${this.from} @input=${(e: Event) => (this.from = (e.target as HTMLInputElement).value)} /></sw-field>
        <p class="hint">${tr('חשבונות, פניות ותשלומי ועד מלפני היום הזה שייכים למי שהיה שם קודם.')}</p>${this.problem()}</div>
      ${this.foot(tr('הוספה'), save, !this.unit || !this.floor)}`;
  }

  private peopleForm(c: CustomerCard) {
    const his = new Map(c.contacts.map((p) => [p.card_id, p]));
    const all = this.people;
    const givesBills = c.may?.gives_bills ?? true;
    return html`<div class="body">
        ${!all ? (this.error ? nothing : html`<sw-state-panel state="loading" compact></sw-state-panel>`)
          : !all.length ? html`<sw-state-panel state="empty" compact icon="users" heading=${tr('אין דיירים ביחידות של הלקוח')} hint=${tr('הוסיפו כרטיס דייר במסך הדיירים, והוא יופיע כאן.')}></sw-state-panel>`
          : html`<p class="hint">${tr('כל מי שרשום ביחידות של הלקוח. סמנו מי מהם איש קשר שלו, ומי מקבל את החשבונות באפליקציה.')}</p>
            <div class="list" role="list">${all.map((p) => {
              const mine = his.get(p.id);
              const name = p.place ? `${p.name}, ${p.place}` : p.name; // two people of one name, in two units of the floor he holds
              return html`<div class="well" role="listitem" data-person=${p.id}><div class="tx"><b title=${p.name}>${p.name}</b><small>${[cardRoleText(p.role), p.place].filter(Boolean).join(' · ')}</small>
                  ${mine?.sees_bills && mine.bills_until ? html`<small data-until>${billsText(mine.bills_until)}</small>` : nothing}</div>
                ${mine?.sees_bills && mine.bills_until && givesBills ? html`<button type="button" class="pill mini" ?disabled=${this.busy} aria-label=${tr('להסיר את ההגבלה: {name}', { name })} @click=${(e: Event) => void this.lift(e, () => setContact(c.id, p.id, true))}>${tr('להסיר את ההגבלה')}</button>` : nothing}
                <sw-checkbox label=${tr('איש קשר: {name}', { name })} labelHidden ?checked=${!!mine} ?disabled=${this.busy} @change=${(e: Event) => void this.tick(e, () => (checkedOf(e) ? setContact(c.id, p.id) : removeContact(c.id, p.id)))}>${tr('איש קשר')}</sw-checkbox>
                ${givesBills || typeof mine?.sees_bills === 'boolean' ? html`<sw-checkbox label=${tr('מקבל חשבונות: {name}', { name })} labelHidden ?checked=${!!mine?.sees_bills} ?disabled=${this.busy || !mine || !(givesBills || mine.sees_bills)} @change=${(e: Event) => void this.tick(e, () => setContact(c.id, p.id, checkedOf(e)))}>${tr('מקבל חשבונות')}</sw-checkbox>` : nothing}</div>`;
            })}</div>${givesBills ? nothing : html`<p class="hint" data-no-bills>${tr('מי מקבל חשבונות נקבע על ידי מי שיש לו הרשאה לחשבונות.')}</p>`}`}${this.problem()}</div>
      <div class="acts" slot="footer"><sw-button variant="primary" @click=${() => this.close()}>${tr('סיום')}</sw-button></div>`;
  }

  private detailsForm(c: CustomerCard) {
    const labels: Details = { name: tr('שם'), tax_id: c.kind === 'company' ? tr('מספר עוסק') : tr('מספר זהות'), phone: tr('טלפון'), email: tr('דוא״ל'), address: tr('כתובת') };
    const f = this.form;
    const was: Details = { name: c.name, tax_id: c.tax_id ?? '', phone: c.phone ?? '', email: c.email ?? '', address: c.address ?? '' };
    const may = c.may?.details;
    const shown = may ? DETAILS.filter((k) => may.includes(k)) : DETAILS;
    const changed = shown.filter((k) => f[k].trim() !== was[k]);
    return html`<div class="body"><div class="two">${shown.map((k) => html`<sw-field label=${labels[k]}><input name=${k} .value=${f[k]} dir=${k === 'name' || k === 'address' ? 'auto' : 'ltr'}
        @input=${(e: Event) => { this.form = { ...f, [k]: (e.target as HTMLInputElement).value }; this.missing = { ...this.missing, [k]: '' }; }} />
        ${this.missing[k] ? html`<span slot="message" class="err" role="alert" data-field-error=${k}>${this.missing[k]}</span>` : nothing}</sw-field>`)}</div>${this.problem()}</div>
      ${this.foot(tr('שמירה'), () => void this.saveDetails(c, changed), !changed.length)}`;
  }

  private problem() {
    return this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing;
  }
  private foot(label: string, save: () => void, off: boolean) {
    return html`<div class="acts" slot="footer"><sw-button @click=${() => this.close()}>${tr('ביטול')}</sw-button><sw-button variant="primary" data-save ?disabled=${off || this.busy} @click=${save}>${label}</sw-button></div>`;
  }

  render() {
    const c = this.card;
    if (!c || !this.open) return nothing;
    const heading = this.open === 'unit' ? tr('יחידה נוספת ללקוח') : this.open === 'people' ? tr('אנשי הקשר של הלקוח') : tr('פרטי הלקוח');
    return html`<sw-dialog open ?wide=${this.open === 'people'} heading=${heading} subheading=${c.name} data-change=${this.open} @close=${() => this.close()}>
      ${this.open === 'unit' ? this.unitForm(c) : this.open === 'people' ? this.peopleForm(c) : this.detailsForm(c)}</sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-changes': CustomerCardChanges;
  }
}
