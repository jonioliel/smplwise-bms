/**
 * CUSTOMER-CARD-2780: the customer behind the bills, the units and the residents (routers/customers.py, routers/customer_parts.py). Types are
 * the generated wire types. Every route answers 404 while `customers.enabled` is off, so the screens ask only while `customersOn()`.
 */
import { api, get, patch, path, post } from './client';
import type { CustomerAnswers, CustomerCard, CustomerSuggestions } from './generated/wire-customers';
import type { CustomerParts, CustomerRows, UnitCustomer } from './generated/wire-customer-parts';

export const customersOverview = () => get<CustomerRows>('customers/overview');
export const customerCard = (id: string) => get<CustomerCard>(path`customers/${id}`);
export const customerParts = (id: string) => get<CustomerParts>(path`customers/${id}/parts`);
export const unitCustomer = (unitId: string) => get<UnitCustomer>(path`customers/units/${unitId}`);
export const patchCustomer = (id: string, body: Record<string, unknown>) => patch<CustomerCard>(path`customers/${id}`, body);
export const customerSuggestions = () => get<CustomerSuggestions>('customers/suggestions');
export const answerSuggestions = (items: readonly { energy_customer_id: string; unit_id: string; card_ids: string[]; same: boolean }[]) => post<CustomerAnswers>('customers/suggestions', { items });
export const addHolding = (id: string, body: { unit_id?: string; floor_id?: string; starts_on?: string; together?: boolean }) => post<CustomerCard>(path`customers/${id}/holdings`, body);
export const setContact = (id: string, cardId: string, seesBills?: boolean) => post<CustomerCard>(path`customers/${id}/contacts`, { card_id: cardId, ...(seesBills === undefined ? {} : { sees_bills: seesBills }) });
export const removeContact = (id: string, cardId: string) => api<CustomerCard>(path`customers/${id}/contacts/${cardId}`, { method: 'DELETE' });
/** His first account: a billing customer with a number of its own, made of the details he has. */
export const openBilling = (id: string, revision: number) => post<CustomerCard>(path`customers/${id}/billing`, { revision });
/** A card for a customer of the bills, or a new customer. 409 with `details` when he looks like one who is there already. */
export const createCustomer = (body: { name: string; energy_customer_id?: string; holdings?: { unit_id?: string; floor_id?: string; starts_on?: string }[]; contacts?: string[]; not_same?: string[] }) =>
  post<CustomerCard>('customers', body);
