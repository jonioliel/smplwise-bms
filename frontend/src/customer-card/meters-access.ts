import { canAnywhere, isApi } from '../api/session';

/** CUSTOMER-ROLE-2800: whether the page of a meter and its chart are open to this person. The role "customer management" has the names of the
 * meters and what the last bill counted, and not the readings: no chart, and a name that leads nowhere. */
export const seesMeters = (utility: string): boolean => !isApi() || canAnywhere(utility === 'water' ? 'water.view' : 'energy.view');
