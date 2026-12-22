/**
 * CUSTOMER-CARD-2780: the way to "replacing the customer" of a unit. The dialog itself is `<customer-turnover-dialog>` (./turnover-dialog.ts,
 * the row CUSTOMER-TURNOVER-2780): while that file is not in the build no button is shown. It holds both sides, so its button is only for
 * whoever manages the residents of the building and the accounts and the bills.
 */
import { html, nothing } from 'lit';
import '../components/sw-icon';
import { energyAccess } from '../electricity/access';
import { tr } from '../i18n/msg/customer-card';

const found = Object.values(import.meta.glob('./turnover-dialog.ts'))[0];

export const canTurnover = (residents: boolean): boolean => {
  const energy = energyAccess();
  return !!found && residents && energy.manage && energy.bills;
};

export const turnoverKey = (press: () => void, mini = false) => html`<button type="button" class="pill ${mini ? 'mini' : ''}" data-turnover @click=${press}><sw-icon name="users" size="15"></sw-icon>${tr('החלפת לקוח')}</button>`;

/** The dialog over a unit and its customer of today. `done`: he was replaced, so whoever shows him reads again. */
export function turnoverDialog(o: { open: boolean; unitId: string; customerId: string; close: () => void; done: () => void }) {
  if (!o.open || !found) return nothing;
  void found();
  return html`<customer-turnover-dialog .unitId=${o.unitId} .customerId=${o.customerId} .open=${true} @close=${o.close} @done=${o.done}></customer-turnover-dialog>`;
}
