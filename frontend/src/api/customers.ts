/**
 * CUSTOMER-CARD-2780: the customer behind the bills, the units and the residents (routers/customers.py, routers/customer_parts.py). Types are
 * the generated wire types. Every route answers 404 while `customers.enabled` is off, so the screens ask only while `customersOn()`.
 */
import { api, get, patch, path, post } from './client';
import type { CustomerAnswers, CustomerCard, CustomerSeparated, CustomerSuggestions } from './generated/wire-customers';
import type { AccountChoices, CustomerParts, CustomerRows, UnitCustomer } from './generated/wire-customer-parts';

export const customersOverview = () => get<CustomerRows>('customers/overview');
/** CUSTOMER-ROLE-2800: what an account is made of, by name: the tariffs without their prices, and the meters. */
export const accountChoices = (medium: 'electricity' | 'water') => get<AccountChoices>(`customers/account-choices?medium=${medium}`);
export const customerCard = (id: string) => get<CustomerCard>(path`customers/${id}`);
export const customerParts = (id: string) => get<CustomerParts>(path`customers/${id}/parts`);
export const unitCustomer = (unitId: string) => get<UnitCustomer>(path`customers/units/${unitId}`);
export const patchCustomer = (id: string, body: Record<string, unknown>) => patch<CustomerCard>(path`customers/${id}`, body);
export const customerSuggestions = () => get<CustomerSuggestions>('customers/suggestions');
export const answerSuggestions = (items: readonly { energy_customer_id: string; unit_id: string; card_ids: string[]; same: boolean }[]) => post<CustomerAnswers>('customers/suggestions', { items });
export const addHolding = (id: string, body: { unit_id?: string; floor_id?: string; starts_on?: string; together?: boolean }) => post<CustomerCard>(path`customers/${id}/holdings`, body);
export const setContact = (id: string, cardId: string, seesBills?: boolean) => post<CustomerCard>(path`customers/${id}/contacts`, { card_id: cardId, ...(seesBills === undefined ? {} : { sees_bills: seesBills }) });
/** CUSTOMER-FIXUPS-2790: the days of one stay, put right. 409 `customer_entry_billed` with the bills in the way, 409 `customer_accounts_needed`
 * with the accounts to choose from (services/customer_corrections.py). */
export interface AccountRef {
  medium: string;
  id: string;
}
export const changeStay = (id: string, holdingId: string, body: { revision: number; starts_on?: string | null; ends_on?: string | null; accounts?: readonly AccountRef[] }) =>
  patch<CustomerCard>(path`customers/${id}/holdings/${holdingId}`, body);
/** It was not the same customer: he keeps the units and the people under `name`, and the customer of the bills is by itself again. */
export const separateCustomer = (id: string, body: { revision: number; name: string }) => post<CustomerSeparated>(path`customers/${id}/separate`, body);
export const removeContact = (id: string, cardId: string) => api<CustomerCard>(path`customers/${id}/contacts/${cardId}`, { method: 'DELETE' });
/** His first account: a billing customer with a number of its own, made of the details he has. */
export const openBilling = (id: string, revision: number) => post<CustomerCard>(path`customers/${id}/billing`, { revision });
/** A card for a customer of the bills, or a new customer. 409 with `details` when he looks like one who is there already. */
export const createCustomer = (body: { name: string; energy_customer_id?: string; holdings?: { unit_id?: string; floor_id?: string; starts_on?: string }[]; contacts?: string[]; not_same?: string[] }) =>
  post<CustomerCard>('customers', body);
