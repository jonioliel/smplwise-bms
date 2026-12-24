/**
 * CUSTOMER-CARD-RESIDENT-VIEW-2810 (server: docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md): what the residents' app shows the people of a
 * customer, in one request for the whole card. The server says it by the rules that answer the resident himself; nothing is worked out here.
 */
import { get, path } from '../api/client';
import type { BillsNewNumber } from '../api/generated/wire-resident-bills';
import type { CustomerResidentView } from '../api/generated/wire-customer-resident-view';
import type { Contact } from './model';

export type { CustomerResidentView } from '../api/generated/wire-customer-resident-view';

export const residentView = (customerId: string) => get<CustomerResidentView>(path`customers/${customerId}/resident-view`);

export const receivesBills = (p: Contact): boolean => p.bills && !p.left;

/** The people whose new number still says something, in the order of the card. */
export const newNumbers = (v: CustomerResidentView | null): readonly BillsNewNumber[] => (v?.people ?? []).flatMap((p) => (p.new_number ? [p.new_number] : []));
