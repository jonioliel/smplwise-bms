/** CUSTOMER-TURNOVER-UI-2780: who may turn a place over - whoever holds both sides, the residents and the bills. The dialog asks it for itself,
 * whatever opened it. The server decides again, by the building of the place, and asks for the water permissions too when a water account
 * is part of it. */
import { canAnywhere, isApi } from '../api/session';
import { billsOpen, CUSTOMERS_BILLS, CUSTOMERS_MANAGE, holdsCustomers } from '../electricity/access';

export const mayTurnOver = (): boolean =>
  !isApi() || (billsOpen() && ([CUSTOMERS_MANAGE, CUSTOMERS_BILLS].every(holdsCustomers) || ['tenants.manage', 'energy.manage', 'energy.bills'].every((p) => canAnywhere(p))));
