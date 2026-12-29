/** CR-023 (mockup "רשימת חיובים"): all bills with the status filter (טיוטה, הונפק, נשלח, שולם, בוטל), a month filter and a search by number, customer or account. Bills permission only. */
import { html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { BILL_STATES, BILL_STATE_LABEL, elec, type BillList, type BillState, type BillSummary } from '../api/electricity-billing';
import { energyAccess } from './access';
import { ElecBase, n, skeleton, stateBox } from './elec-ui';
import { billPager, BillPages, billsOfOne } from './bill-pages';
import { billsTable } from './elec-bills-table';
import { monthName } from './elec-format';
import { go, href, route } from './elec-routes';
import './bills-not-made';
import { tr } from '../i18n/msg/electricity';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../customer-card/resident-bills-desk';
import { residentBillsOn } from '../customer-card/switch';

/** BILL-FAIL-SHOWN-2820: over the bills, and over none: in the first month no bill at all may be made */
const notMade = () => html`<bills-not-made .read=${() => elec().billsNotMade()} .account=${(id: string) => href.account(id)}></bills-not-made>`;

@customElement('elec-bills-list')
export class ElecBillsList extends ElecBase {
  @property() customer = '';
  private list = new BillPages<BillSummary, BillState, BillList>(this, (o) => elec().listBills(o), 270, 310);

  connectedCallback() {
    super.connectedCallback();
    if (energyAccess().bills) void this.list.of(this.customer);
  }
  willUpdate(ch: Map<string, unknown>) {
    if (this.hasUpdated && ch.has('customer') && energyAccess().bills) void this.list.of(this.customer);
  }

  render() {
    if (!energyAccess().bills) return html`<div class="page" data-elec="bills" data-state="forbidden">${stateBox('forbidden', 'lock', tr('אין הרשאה לחשבונות'))}</div>`;
    const l = this.list;
    if (l.st === 'loading') return html`<div class="page" data-elec="bills" data-state="loading">${skeleton(7)}</div>`;
    if (l.st === 'error') return html`<div class="page" data-elec="bills" data-state="error">${stateBox('error', 'warning', tr('לא ניתן לטעון את החשבונות'), { label: tr('נסה שוב'), run: () => void l.load() })}</div>`;
    if (!l.count()) return html`<div class="page" data-elec="bills" data-state="empty">${notMade()}${stateBox('empty', 'bolt', tr('אין חשבונות עדיין'), { label: tr('לקבוצות המונים'), primary: true, run: () => go(route.accounts()) })}</div>`;
    const { items = [] } = l.shown ?? {};
    return html`<div class="page" data-elec="bills" aria-busy=${l.busy} data-state=${items.length ? 'ready' : 'filtered-empty'}>
      ${notMade()}
      ${residentBillsOn() ? html`<resident-bills-desk kind="electricity" @resident-bills-changed=${() => void l.load(true)}></resident-bills-desk>` : nothing}
      ${billsOfOne(l, { of: (name) => tr('החשבונות של {name}', { name }), all: tr('לכל החשבונות'), href: `#${route.bills()}` })}
      <div class="row">
        <sw-segmented label=${tr('סינון לפי מצב')} data-state-filter value=${l.filter.state} @change=${(e: CustomEvent<SegmentedChange>) => l.set({ state: e.detail.value as BillState | '' })}
          .options=${[{ value: '', label: tr('הכול'), count: n(l.count()), attrs: { 'data-filter': '' } }, ...BILL_STATES.map((s) => ({ value: s, label: BILL_STATE_LABEL[s], count: n(l.count(s)), attrs: { 'data-filter': s } }))]}></sw-segmented>
        <span class="sp"></span>
        <select data-month aria-label=${tr('חודש')} style="inline-size:auto" @change=${(e: Event) => l.set({ month: (e.target as HTMLSelectElement).value })}><option value="">${tr('כל החודשים')}</option>${(l.whole?.months ?? []).map((m) => html`<option value=${m} ?selected=${m === l.filter.month}>${monthName(`${m}-01`)}</option>`)}</select>
        <input type="search" data-search aria-label=${tr('חיפוש מספר או לקוח')} placeholder=${tr('חיפוש מספר או לקוח')} .value=${l.typed} @input=${(e: Event) => l.type((e.target as HTMLInputElement).value)} />
      </div>
      ${items.length ? html`${billsTable(items, { phone: this.phone })}${billPager(l)}` : stateBox('empty', 'search', tr('לא נמצאו חשבונות'))}
    </div>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'elec-bills-list': ElecBillsList;
  }
}
