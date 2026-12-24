/**
 * CUSTOMER-CARD-RESIDENT-VIEW-2810 (server: docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md): what the residents' app shows the people of a
 * customer, in one request for the whole card. The server says it by the rules that answer the resident himself; nothing is worked out here.
 */
import { get, path } from '../api/client';
import type { BillsNewNumber } from '../api/generated/wire-resident-bills';
import type { CustomerResidentView } from '../api/generated/wire-customer-resident-view';
import { canAnywhere } from '../api/session';
import { CUSTOMERS_BILLS, billsOpen, holdsCustomers } from '../electricity/access';
import { residentBillsOn } from './switch';

export type { CustomerResidentView } from '../api/generated/wire-customer-resident-view';

export const residentView = (customerId: string) => get<CustomerResidentView>(path`customers/${customerId}/resident-view`);

/** Asked only by whoever sees bills of one kind at least, and only where residents may get bills: the server refuses everybody else. */
export const asksResidentView = (): boolean =>
  residentBillsOn() && (['electricity', 'water'] as const).some((m) => billsOpen(m) && (canAnywhere(m === 'water' ? 'water.bills' : 'energy.bills') || holdsCustomers(CUSTOMERS_BILLS)));

/** The people whose new number still says something, in the order of the card. */
export const newNumbers = (v: CustomerResidentView | null): readonly BillsNewNumber[] => (v?.people ?? []).flatMap((p) => (p.new_number ? [p.new_number] : []));
