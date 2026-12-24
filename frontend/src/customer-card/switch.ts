import { tenantsModuleOn } from '../tenants/shell';

/** CUSTOMER-CARD-2780: whether the installation uses the customer card (`customers.enabled`, off by default). Filled by the shell from `/me`; while
 * it is off no screen asks for a customer and every screen is as it was. */
let ON = false;
export function applyCustomers(on: boolean): void {
  ON = on;
}
export const customersOn = (): boolean => ON;
/** RESIDENT-BILLS-UI-2800: residents may get their bills here - it takes the residents' module and the customer card both. Off: nothing about residents is drawn
 * in the screens of the bills, and nothing is asked. */
export const residentBillsOn = (): boolean => ON && tenantsModuleOn();
