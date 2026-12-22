import { css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-field';
import '../components/sw-segmented';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { TODAY, customersOf } from './fixtures';
import { isRunning, toPay, type Customer } from './model';
import { customerCss } from './styles';
import { kindText, money, whereText } from './words';

type Show = 'all' | 'free' | 'debt';

/**
 * CUSTOMER-CARD-2780 `<customer-accounts-view>`: the customers page of the electricity bills with what the link adds - where each customer
 * is, who is not tied to a unit yet, and the same card behind every row. "New customer" opens the one form.
 */
@customElement('customer-accounts-view')
export class CustomerAccountsView extends CustomerScreen {
  @state() private show: Show = 'all';
  @state() private query = '';

  static styles = [residentsCss, customerCss, css`
    .rowhead, .cust { display: grid; grid-template-columns: minmax(0, 2.2fr) minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1.1fr) var(--sw-s-5); align-items: center; gap: var(--sw-s-3); }
    .rowhead { padding-inline: var(--sw-s-3); color: var(--sw-text-3); font-size: var(--sw-fs-sm); flex: none; }
    .cust .who { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .cust .cell { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-base); }
    .cust .use { display: flex; gap: var(--sw-s-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cust .use span { display: inline-flex; align-items: center; gap: var(--sw-s-1); }
    .end { text-align: end; }
    :host([data-layout='phone']) .cust { grid-template-columns: minmax(0, 1fr) auto; }
    :host([data-layout='phone']) .bar sw-field { max-inline-size: none; }
  `];

  private shown(): Customer[] {
    const q = this.query.trim();
    return customersOf(this.data).filter((c) => (this.show === 'free' ? !c.holdings.length : this.show === 'debt' ? toPay(c.bills) > 0 : true) && (!q || `${c.name} ${c.number}`.includes(q)));
  }

  private row(c: Customer) {
    const now = c.holdings.filter((h) => isRunning(h, TODAY));
    const face = c.kind === 'company' ? html`<span class="face sm" aria-hidden="true"><sw-icon name="building" size="16"></sw-icon></span>` : html`<sw-avatar decorative name=${c.name} size="32"></sw-avatar>`;
    const open = () => this.say('open-card', { id: c.id });
    const due = toPay(c.bills);
    if (this.layout === 'phone') {
      return html`<button type="button" class="well cust" role="listitem" @click=${open}><span class="who">${face}<span class="tx"><b title=${c.name}>${c.name}</b><small>${now.length ? whereText(now) : tr('לא משויך ליחידה')}</small></span></span>
        <bdi class="sum num">${due ? money(due) : ''}</bdi></button>`;
    }
    return html`<button type="button" class="well cust" role="listitem" @click=${open}>
      <span class="who">${face}<span class="tx"><b title=${c.name}>${c.name}</b><small>${c.number ? c.number : tr('בלי מספר')} · ${kindText(c)}</small></span></span>
      <span class="cell">${now.length ? whereText(now) : html`<span class="tag warn">${tr('לא משויך ליחידה')}</span>`}</span>
      <span class="use"><span><sw-icon name="bolt" size="15" title=${tr('חשמל')}></sw-icon>${c.accounts.power}</span><span><sw-icon name="drop" size="15" title=${tr('מים')}></sw-icon>${c.accounts.water}</span></span>
      <span class="cell end">${due ? html`<bdi class="sum num">${money(due)}</bdi>` : html`<span class="dim">${tr('אין חוב')}</span>`}</span>
      <sw-icon name="chevron" size="16"></sw-icon></button>`;
  }

  render() {
    const all = customersOf(this.data);
    const free = all.filter((c) => !c.holdings.length).length;
    const rows = this.shown();
    const phone = this.layout === 'phone';
    return html`
      ${phone ? nothing : html`<sw-segmented label=${tr('חשמל')} .options=${[{ value: 'meters', label: tr('מונים') }, { value: 'accounts', label: tr('חשבונות') }, { value: 'bills', label: tr('חיובים') }, { value: 'customers', label: tr('לקוחות') }]} .value=${'customers'}></sw-segmented>`}
      <div class="bar">
        <sw-field type="search" .value=${this.query} placeholder=${tr('חיפוש לפי שם או מספר לקוח')} label=${tr('חיפוש לקוחות')} @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)}></sw-field>
        <sw-segmented size="sm" label=${tr('סינון')} .options=${[{ value: 'all', label: tr('הכול') }, { value: 'debt', label: tr('עם חוב') }, { value: 'free', label: free ? tr('בלי יחידה ({n})', { n: free }) : tr('בלי יחידה') }]} .value=${this.show}
          @change=${(e: CustomEvent<{ value: string }>) => (this.show = e.detail.value as Show)}></sw-segmented>
        <span class="sp"></span>
        ${phone ? nothing : html`<button type="button" class="pill" @click=${() => this.say('open-match')}><sw-icon name="link" size="16"></sw-icon>${tr('התאמה לדיירים')}</button>`}
        <button type="button" class="pill primary" @click=${() => this.say('new-customer')}><sw-icon name="plus" size="16"></sw-icon>${tr('לקוח חדש')}</button>
      </div>
      <section class="panel" data-customers>
        ${phone || !rows.length ? nothing : html`<div class="rowhead" aria-hidden="true"><span>${tr('לקוח')}</span><span>${tr('איפה הוא')}</span><span>${tr('חשבונות')}</span><span class="end">${tr('לתשלום')}</span><span></span></div>`}
        ${rows.length ? this.list('customers', rows, (c) => this.row(c)) : this.nothingHere('users', all.length ? tr('אין לקוחות שמתאימים לחיפוש.') : tr('אין עדיין לקוחות. לקוח שנוצר כאן יופיע גם במסך הדיירים והעסקים.'))}
      </section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-accounts-view': CustomerAccountsView;
  }
}
