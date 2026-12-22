import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-segmented';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import type { Layout } from './base';
import { TODAY } from './fixtures';
import { isRunning, type Customer, type Person, type Reason, type SameHit } from './model';
import { customerCss } from './styles';
import { numberText, whereText } from './words';

/**
 * CUSTOMER-CARD-2780 `<customer-same-dialog>`: "is it the same customer?" - asked before a second record of one customer is saved. What was
 * typed beside what is known, the equal facts marked with a word as well as a colour. Two answers of the same size: the same customer (the
 * place joins it, nothing is created twice) or another one (a father and a son may share a phone).
 */
@customElement('customer-same-dialog')
export class CustomerSameDialog extends LitElement {
  @property({ type: Boolean }) open = false;
  @property({ reflect: true, attribute: 'data-layout' }) layout: Layout = 'wide';
  @property({ attribute: false }) typed: Person = { name: '', phone: '', taxId: '' };
  @property({ attribute: false }) hits: readonly SameHit<Customer>[] = [];
  /** The place being taken, in the site's own words ("shop 12"). */
  @property() place = '';
  @state() private at = 0;

  static styles = [residentsCss, customerCss, css`
    :host { display: contents; }
    .rows > div { display: grid; grid-template-columns: 24% minmax(0, 1fr) minmax(0, 1fr); border-block-end: thin solid var(--sw-border); }
    .rows > div > span { padding: var(--sw-s-2) var(--sw-s-3); font-size: var(--sw-fs-base); overflow-wrap: anywhere; min-inline-size: 0; }
    .rows [role='columnheader'], .rows [role='rowheader'] { color: var(--sw-text-2); }
    .rows [role='columnheader'] { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .rows b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); margin-inline-end: var(--sw-s-2); }
    .rows [data-same] [role='cell'] { background: var(--sw-success-soft); }
    .body { display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .foot { inline-size: 100%; }
    .foot .pill { flex: 1; justify-content: center; }
  `];

  private line(label: string, reason: Reason | null, typed: string, known: string, hit: SameHit<Customer>) {
    const same = !!reason && hit.reasons.includes(reason);
    return html`<div role="row" ?data-same=${same}><span role="rowheader">${label}</span><span role="cell"><bdi>${typed || '-'}</bdi></span><span role="cell"><b><bdi>${known || '-'}</bdi></b>${same ? html`<span class="tag ok"><sw-icon name="check" size="12"></sw-icon>${tr('זהה')}</span>` : nothing}</span></div>`;
  }

  private answer(same: boolean) {
    this.dispatchEvent(new CustomEvent('answer', { detail: { same, id: this.hits[this.at]?.customer.id ?? '' }, bubbles: true, composed: true }));
  }

  render() {
    const hit = this.hits[Math.min(this.at, this.hits.length - 1)];
    if (!this.open || !hit) return nothing;
    const c = hit.customer;
    const now = c.holdings.filter((h) => isRunning(h, TODAY));
    return html`<sw-dialog open wide heading=${tr('זה אותו לקוח?')} subheading=${tr('כבר רשום לקוח עם פרטים זהים.')} @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      <div class="body" data-same-question>
        ${this.hits.length > 1 ? html`<sw-segmented block label=${tr('לקוחות דומים')} .options=${this.hits.slice(0, 3).map((h, i) => ({ value: String(i), label: numberText(h.customer) }))} .value=${String(this.at)}
          @change=${(e: CustomEvent<{ value: string }>) => (this.at = Number(e.detail.value))}></sw-segmented>` : nothing}
        <div class="rows" role="table" aria-label=${tr('זה אותו לקוח?')}><div role="row"><span></span><span role="columnheader">${tr('מה שהקלדתם')}</span><span role="columnheader">${tr('הלקוח הקיים')}</span></div>
          ${this.line(tr('שם'), 'name', this.typed.name, c.name, hit)}${this.line(tr('טלפון'), 'phone', this.typed.phone, c.phone, hit)}${this.line(tr('מספר עוסק'), 'tax', this.typed.taxId, c.taxId, hit)}
            ${this.line(tr('איפה'), null, this.place, whereText(now), hit)}${this.line(tr('מספר לקוח'), null, '', c.number, hit)}</div>
        ${this.place ? html`<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${tr('אם זה אותו לקוח, הוא יקבל גם את {place} ולא ייווצר כרטיס שני.', { place: this.place })}</span></div>` : nothing}
      </div>
      <div class="foot" slot="footer"><button type="button" class="pill" data-other @click=${() => this.answer(false)}>${tr('לא, לקוח אחר')}</button>
        <button type="button" class="pill primary" data-same @click=${() => this.answer(true)}><sw-icon name="check" size="16"></sw-icon>${tr('כן, אותו לקוח')}</button></div>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-same-dialog': CustomerSameDialog;
  }
}
