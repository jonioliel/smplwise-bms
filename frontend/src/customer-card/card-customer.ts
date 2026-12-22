import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import type { CustomerPreview } from '../api/generated/wire-customer-doors';
import { checkedOf } from '../components/sw-checkbox-logic';
import { TabsModeController } from '../shell/tabs-mode';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { accountsList, madeTags } from './door-parts';
import { accountsOf, previewCustomer, type Medium, type PreviewBody, type ResidentSaid } from './doors';
import { customerCss, formCss } from './styles';
import { canTurnover } from './turnover';
import { own } from './words';

const PREVIEW_MS = 300;

/**
 * CUSTOMER-CARD-2780 `<customer-of-card>`: the customer behind a new resident card, inside the form of the card (tenants/residents-editor.ts).
 * The customer is the apartment or the company, not each person: in a unit that has one the person joins him; in a unit without one the
 * person opens the customer, with an account on its meters if wanted. `said()` is what the card is saved with. A new customer in the place of
 * the one there is belongs to the turnover: choosing it fires `turns`, and the form goes on there with what was typed (./turnover.ts).
 */
@customElement('customer-of-card')
export class CustomerOfCard extends LitElement {
  @property() unitId = '';
  /** The unit in the site's own words. */
  @property() place = '';
  @property() who = '';
  @property() phone = '';
  @property() from = '';
  @property({ type: Boolean }) company = false;
  @property({ type: Boolean }) tall = false;
  @property({ attribute: false }) ask: (body: PreviewBody) => Promise<CustomerPreview> = previewCustomer;
  @state() private preview: CustomerPreview | null = null;
  /** The customer the person joins ('' : the one there is), or `new`: another one comes in his place. */
  @state() private choice = '';
  @state() private without: ReadonlySet<string> = new Set();
  @state() private on: ReadonlySet<Medium> = new Set(['electricity']);
  @state() private tariffs: Partial<Record<Medium, string>> = {};
  private readonly tabsMode = new TabsModeController(this, 'area');
  private seq = 0;
  private timer = 0;

  static styles = [residentsCss, customerCss, formCss, css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; border-block-start: thin solid var(--sw-border); padding-block-start: var(--sw-s-3); }
    .sum { flex: none; }
  `];

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.timer);
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('unitId')) {
      this.preview = null;
      this.choice = '';
      this.without = new Set();
      this.changed();
    } else if ((['who', 'phone', 'from', 'company'] as const).some((k) => changed.has(k))) this.changed(PREVIEW_MS);
  }

  /** What the card is saved with: the customer the person joins, or the one he opens. */
  said(): ResidentSaid {
    const p = this.preview;
    const here = p?.customers ?? [];
    if (here.length) return here.length > 1 || (this.choice && this.choice !== 'new') ? { join: this.choice || here[0]?.id } : {};
    const contacts = (p?.people ?? []).filter((x) => !x.customer_ids.length && !this.without.has(x.card_id)).map((x) => x.card_id);
    const accounts = accountsOf(p?.accounts ?? [], this.on, this.tariffs, this.place);
    return { kind: this.company ? 'company' : 'person', ...(contacts.length ? { contacts } : {}), ...(accounts.length ? { accounts } : {}) };
  }

  private changed(wait = 0) {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.look(), wait);
  }
  private async look(again = true) {
    const mine = ++this.seq;
    if (!this.unitId) return;
    try {
      const first = JSON.stringify(this.said());
      const p = await this.ask({ door: 'residents', name: this.who, phone: this.phone, unit_id: this.unitId, ...(this.from ? { lives_from: this.from } : {}), customer: this.said() });
      if (mine !== this.seq) return;
      this.preview = p;
      if (this.choice && !this.choices(p).includes(this.choice)) this.choose(''); // the unit changed meanwhile
      if (again && JSON.stringify(this.said()) !== first) await this.look(false);
    } catch {
      if (mine === this.seq) this.preview = null; // the card can still be saved: the server decides the customer, and says why when it refuses
    }
  }

  /** Whom the person may be with here: each customer of the unit, and `new` for whoever may replace the one there is. */
  private choices(p: CustomerPreview): string[] {
    return [...p.customers.map((c) => c.id), ...(p.customers.length === 1 && canTurnover(true) ? ['new'] : [])];
  }
  private choose(id: string) {
    this.choice = id;
    this.dispatchEvent(new CustomEvent('turns', { detail: { customerId: id === 'new' ? (this.preview?.customers[0]?.id ?? '') : '' } }));
    if (id !== 'new') this.changed();
  }

  private option(id: string, title: string, text: string, on: boolean) {
    return html`<button type="button" class="well choice" role="radio" data-choice=${id} aria-checked=${on ? 'true' : 'false'} @click=${() => this.choose(id)}><span class="mark" aria-hidden="true"></span><div class="tx"><b title=${title}>${title}</b><small>${text}</small></div></button>`;
  }

  render() {
    const p = this.preview;
    if (!p) return nothing;
    const here = p.customers;
    const opens = !here.length;
    const turns = this.choice === 'new';
    const choices = this.choices(p);
    const about = (c: CustomerPreview['customers'][number]) => (c.customer_number ? tr('לקוח {n}. אותו לקוח ואותם חשבונות, עם איש קשר נוסף.', { n: c.customer_number }) : tr('אותו לקוח, עם איש קשר נוסף.'));
    const others = opens ? p.people.filter((x) => !x.customer_ids.length) : [];
    const accounts = opens ? accountsList(p.accounts, {
      place: this.place, on: this.on, tariffs: this.tariffs, tabs: this.tabsMode, tall: this.tall,
      flip: (m, on) => { const next = new Set(this.on); if (on) next.add(m); else next.delete(m); this.on = next; this.changed(); },
      tariff: (m, id) => { this.tariffs = { ...this.tariffs, [m]: id }; this.changed(); },
    }) : nothing;
    return html`
      ${choices.length > 1
        ? html`<div class="list" role="radiogroup" aria-label=${tr('לאיזה לקוח הוא שייך')}><h3>${tr('לאיזה לקוח הוא שייך')}</h3>
          ${here.map((c, i) => this.option(c.id, c.name, about(c), this.choice === c.id || (!this.choice && i === 0)))}
          ${choices.includes('new') ? this.option('new', tr('לקוח חדש במקומו'), tr('הלקוח הקודם עוזב, והחשבונות שלו נשארים אצלו.'), turns) : nothing}</div>`
        : here.map((c) => html`<div class="list"><h3>${tr('הלקוח של היחידה')}</h3><div class="well" data-joins=${c.id}><div class="tx"><b>${c.name}</b><small>${about(c)}</small></div></div></div>`)}
      ${p.more ? html`<div class="note-box calm" data-more-there><sw-icon name="lock" size="16"></sw-icon><span>${tr('ייתכן שכבר רשום כאן מישהו שאין לכם הרשאה לראות.')}</span></div>` : nothing}
      ${turns ? html`<div class="note-box calm" data-turns><sw-icon name="users" size="16"></sw-icon><span>${tr('השם, הטלפון והתאריך שמילאתם עוברים למסך ההחלפה, ושם רושמים קריאת מונה וחשבון סיום.')}</span></div>` : nothing}
      ${others.map((x) => html`<sw-checkbox data-with=${x.card_id} label=${tr('גם {name} שייך ללקוח הזה', { name: own(x.name) })} .checked=${!this.without.has(x.card_id)}
        @change=${(e: Event) => { const next = new Set(this.without); if (checkedOf(e)) next.delete(x.card_id); else next.add(x.card_id); this.without = next; this.changed(); }}></sw-checkbox>`)}
      ${accounts}${turns ? nothing : madeTags(p.makes)}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-of-card': CustomerOfCard;
  }
}
