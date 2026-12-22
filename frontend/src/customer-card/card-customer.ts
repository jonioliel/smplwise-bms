import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import type { CustomerPreview } from '../api/generated/wire-customers';
import { checkedOf } from '../components/sw-checkbox-logic';
import { TabsModeController } from '../shell/tabs-mode';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { accountsList, madeTags } from './door-parts';
import { accountsOf, previewCustomer, type Medium, type PreviewBody, type ResidentSaid } from './doors';
import { customerCss, formCss } from './styles';

const PREVIEW_MS = 300;

/**
 * CUSTOMER-CARD-2780 `<customer-of-card>`: the customer behind a new resident card, inside the form of the card (tenants/residents-editor.ts).
 * The customer is the apartment or the company, not each person: in a unit that has one the person joins him, or a new customer comes in his
 * place; in a unit without one the person opens the customer, with an account on its meters if wanted. `said()` is what the card is saved with.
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
  /** The customer the person joins ('' : the one there is), or `new`. */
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
    } else if (['who', 'phone', 'from', 'company'].some((k) => changed.has(k as keyof this))) this.changed(PREVIEW_MS);
  }

  /** What the card is saved with: the customer the person joins or replaces, or the one he opens. */
  said(): ResidentSaid {
    const p = this.preview;
    const here = p?.customers ?? [];
    if (here.length && this.choice !== 'new') return this.choice || here.length > 1 ? { join: this.choice || here[0]?.id } : {};
    const contacts = (p?.people ?? []).filter((x) => !x.customer_ids.length && !this.without.has(x.card_id)).map((x) => x.card_id);
    const accounts = accountsOf(p?.accounts ?? [], this.on, this.tariffs, this.place);
    return { kind: this.company ? 'company' : 'person', ...(here.length ? { replace: here[0]?.id } : {}), ...(contacts.length ? { contacts } : {}), ...(accounts.length ? { accounts } : {}) };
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
      if (again && JSON.stringify(this.said()) !== first) await this.look(false);
    } catch {
      if (mine === this.seq) this.preview = null; // the card can still be saved: the server decides the customer, and says why when it refuses
    }
  }

  private option(id: string, title: string, text: string, on: boolean) {
    return html`<button type="button" class="well choice" role="radio" data-choice=${id} aria-checked=${on ? 'true' : 'false'} @click=${() => { this.choice = id; this.changed(); }}><span class="mark" aria-hidden="true"></span><div class="tx"><b title=${title}>${title}</b><small>${text}</small></div></button>`;
  }

  render() {
    const p = this.preview;
    if (!p) return nothing;
    const here = p.customers;
    const opens = !here.length || this.choice === 'new';
    const others = opens ? p.people.filter((x) => !x.customer_ids.length) : [];
    const accounts = opens ? accountsList(p.accounts, {
      place: this.place, on: this.on, tariffs: this.tariffs, tabs: this.tabsMode, tall: this.tall,
      flip: (m, on) => { const next = new Set(this.on); if (on) next.add(m); else next.delete(m); this.on = next; this.changed(); },
      tariff: (m, id) => { this.tariffs = { ...this.tariffs, [m]: id }; this.changed(); },
    }) : nothing;
    return html`
      ${here.length ? html`<div class="list" role="radiogroup" aria-label=${tr('לאיזה לקוח הוא שייך')}><h3>${tr('לאיזה לקוח הוא שייך')}</h3>
          ${here.map((c, i) => this.option(c.id, c.name, c.customer_number ? tr('לקוח {n}. אותו לקוח ואותם חשבונות, עם איש קשר נוסף.', { n: c.customer_number }) : tr('אותו לקוח, עם איש קשר נוסף.'), this.choice === c.id || (!this.choice && i === 0)))}
          ${here.length === 1 ? this.option('new', tr('לקוח חדש במקומו'), tr('הלקוח הקודם יסתיים יום לפני הכניסה, והחשבונות שלו נשארים אצלו.'), this.choice === 'new') : nothing}</div>` : nothing}
      ${p.more ? html`<div class="note-box calm" data-more-there><sw-icon name="lock" size="16"></sw-icon><span>${tr('ייתכן שכבר רשום כאן מישהו שאין לכם הרשאה לראות.')}</span></div>` : nothing}
      ${this.choice === 'new' && !this.from ? html`<div class="note-box" data-needs-day><sw-icon name="calendar" size="16"></sw-icon><span>${tr('צריך למלא "גר מתאריך": הלקוח הקודם מסתיים יום לפני כן.')}</span></div>` : nothing}
      ${others.map((x) => html`<sw-checkbox data-with=${x.card_id} label=${tr('גם {name} שייך ללקוח הזה', { name: x.name })} .checked=${!this.without.has(x.card_id)}
        @change=${(e: Event) => { const next = new Set(this.without); if (checkedOf(e)) next.delete(x.card_id); else next.add(x.card_id); this.without = next; this.changed(); }}></sw-checkbox>`)}
      ${accounts}${madeTags(p.makes)}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-of-card': CustomerOfCard;
  }
}
