/** CUSTOMER-TURNOVER-UI-2780: who may turn a place over - whoever holds both sides, the residents and the bills. The server decides again,
 * by the building of the place, and asks for the water permissions too when a water account is part of it. */
import { canAnywhere, isApi } from '../api/session';

/** Offer "customer turnover": the card of the customer asks this before it draws the button. */
export function mayTurnOver(held: (permission: string) => boolean = canAnywhere): boolean {
  return !isApi() || (held('tenants.manage') && held('energy.manage') && held('energy.bills'));
}
