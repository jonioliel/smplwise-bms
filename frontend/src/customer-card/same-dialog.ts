import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { CustomerSame } from '../api/generated/wire-customer-doors';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { sameId, type Typed } from './doors';
import { customerCss } from './styles';
import { placeText } from './words';

/**
 * CUSTOMER-CARD-2780 `<customer-same-dialog>`: "is it the same customer?" - asked before a second record of one customer is saved. What was
 * typed beside what is known, the equal facts marked with a word as well as a colour. Two answers of the same size: the same customer (the
 * place joins it, nothing is created twice) or another one (a father and a son may share a phone). "Yes" is not offered for somebody nothing
 * can be added to. Events: `answer` {id} ('' : another customer), `close`.
 */
@customElement('customer-same-dialog')
export class CustomerSameDialog extends LitElement {
  @property({ type: Boolean }) open = false;
  @property({ attribute: false }) typed: Typed = { name: '' };
  @property({ attribute: false }) hits: readonly CustomerSame[] = [];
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

  private line(label: string, same: boolean, typed: string, known: string) {
    return html`<div role="row" ?data-same=${same}><span role="rowheader">${label}</span><span role="cell"><bdi>${typed || '-'}</bdi></span><span role="cell"><b><bdi>${known || '-'}</bdi></b>${same ? html`<span class="tag ok"><sw-icon name="check" size="12"></sw-icon>${tr('זהה')}</span>` : nothing}</span></div>`;
  }

  private answer(id: string) {
    this.dispatchEvent(new CustomEvent('answer', { detail: { id } }));
  }

  render() {
    const hit = this.hits[Math.min(this.at, this.hits.length - 1)];
    if (!this.open || !hit) return nothing;
    const t = this.typed;
    const has = (...r: CustomerSame['reasons']) => r.some((x) => hit.reasons.includes(x));
    const label = (h: CustomerSame) => (h.customer_number ? tr('לקוח {n}', { n: h.customer_number }) : h.name);
    /** Something was typed that is written differently at him: said only of what is shown here. */
    const other = (!!t.phone && !!hit.phone && !has('phone')) || (!!t.taxId && !!hit.tax_id && !has('tax'));
    const where = hit.places.map((p) => (p.unit_id ? placeText(p) : (p.floor_name ?? ''))).join(', ');
    return html`<sw-dialog open wide heading=${tr('זה אותו לקוח?')} subheading=${tr('כבר רשום לקוח עם פרטים זהים.')} @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      <div class="body" data-same-question=${sameId(hit)}>
        ${this.hits.length > 1 ? html`<sw-segmented block label=${tr('לקוחות דומים')} .options=${this.hits.slice(0, 3).map((h, i) => ({ value: String(i), label: label(h) }))} .value=${String(this.at)}
          @change=${(e: CustomEvent<{ value: string }>) => (this.at = Number(e.detail.value))}></sw-segmented>` : nothing}
        <div class="rows" role="table" aria-label=${tr('זה אותו לקוח?')}><div role="row"><span></span><span role="columnheader">${tr('מה שהקלדתם')}</span><span role="columnheader">${tr('הלקוח הקיים')}</span></div>
          ${this.line(tr('שם'), has('name'), t.name, hit.name)}${this.line(tr('טלפון'), has('phone'), t.phone ?? '', hit.phone ?? '')}${t.taxId || hit.tax_id ? this.line(tr('מספר עוסק'), has('tax'), t.taxId ?? '', hit.tax_id ?? '') : nothing}
            ${t.place || where ? this.line(tr('איפה'), has('unit', 'person'), t.place ?? '', where) : nothing}${this.line(tr('מספר לקוח'), false, '', hit.customer_number ?? '')}</div>
        ${!hit.can_link ? html`<div class="note-box" data-cannot><sw-icon name="lock" size="16"></sw-icon><span>${tr('אי אפשר לצרף ללקוח הזה: המספר שלו נסגר, או שאין לכם הרשאה לחשבונות שלו.')}</span></div>`
          : t.place ? html`<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${tr('אם זה אותו לקוח, הוא יקבל גם את {place} ולא ייווצר כרטיס שני.', { place: t.place })}</span></div>` : nothing}
        ${hit.can_link && other ? html`<div class="note-box calm" data-other-details><sw-icon name="info" size="16"></sw-icon><span>${tr('פרט שונה יישאר כמו אצל הלקוח הקיים.')}</span></div>` : nothing}
      </div>
      <div class="foot" slot="footer"><button type="button" class="pill ${hit.can_link ? '' : 'primary'}" data-other @click=${() => this.answer('')}>${tr('לא, לקוח אחר')}</button>
        ${hit.can_link ? html`<button type="button" class="pill primary" data-same @click=${() => this.answer(sameId(hit))}><sw-icon name="check" size="16"></sw-icon>${tr('כן, אותו לקוח')}</button>` : nothing}</div>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-same-dialog': CustomerSameDialog;
  }
}
