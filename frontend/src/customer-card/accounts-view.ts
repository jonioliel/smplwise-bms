import { css, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import './list-view';
import { INFRA_ELECTRICITY_PAGES, configureTabs } from '../shell/nav';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { TODAY, customersOf } from './fixtures';
import { isRunning, owedOf } from './model';
import { customerCss } from './styles';
import { whereText } from './words';

/** CUSTOMER-CARD-2780 (MOCKUP) `<customer-accounts-view>`: the customers page of the electricity on the invented customers - its page row, and the
 * same list the product draws (list-view.ts). */
@customElement('customer-accounts-view')
export class CustomerAccountsView extends CustomerScreen {
  static styles = [residentsCss, customerCss, css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; }
    sw-tabs { flex: none; }
    customer-list-view { flex: 1; min-block-size: 0; }
  `];

  render() {
    const [first, ...rest] = INFRA_ELECTRICITY_PAGES;
    const here = '#/mockup/customer-card/accounts';
    const items = [...(first ? [first] : []), { id: 'control', label: tr('בקרת מונים') }, ...rest].map((p) => ({ id: p.id, label: p.label, href: here }));
    const rows = customersOf(this.data).map((c) => {
      const now = c.holdings.filter((h) => isRunning(h, TODAY));
      const { toPay, late } = owedOf(c);
      return { key: c.id, company: c.kind === 'company', name: c.name, number: c.number, phone: c.phone, email: c.email, accounts: c.accounts.power + c.accounts.water, where: now.length ? whereText(now) : '', owes: toPay, late,
        href: `#/mockup/customer-card/card?who=${c.id}${this.data === 'demo' ? '' : `&data=${this.data}`}` };
    });
    return html`${this.partTabs('infra.electricity', tr('דפי מוני החשמל'), configureTabs('infra.electricity', items), 'customers', () => undefined)}
      <customer-list-view .layout=${this.layout} .rows=${rows} match="#/mockup/customer-card/match" create="${here}?dlg=bills"></customer-list-view>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-accounts-view': CustomerAccountsView;
  }
}
