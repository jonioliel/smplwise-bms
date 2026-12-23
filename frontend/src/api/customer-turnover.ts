/**
 * CUSTOMER-TURNOVER-UI-2780: the calls of one customer leaving a unit and the next one entering (docs/changes/CUSTOMER-TURNOVER-2780.md, the
 * server's contract). The answers are the backend's response models. `setTurnoverSource()` swaps the source: the design preview answers from
 * examples (customer-card/turnover-demo.ts, the development server only); the default is the server.
 */
import { get, path, post } from './client';
import { tenantsUnitCards } from './tenants';
import type { UnitCustomer } from './generated/wire-customer-parts';
import type { CustomerCard, CustomerHead, CustomerList } from './generated/wire-customers';
import type { Turnover, TurnoverList, TurnoverPreview, TurnoverUndone } from './generated/wire-customer-turnover';

export interface AccountRef {
  medium: 'energy' | 'water';
  id: string;
}
/** Who enters: a customer that exists (`customer_id`) or a new one (`name` and what is known). `contacts`: resident cards of the place. */
export interface NextAsk {
  customer_id?: string;
  name?: string;
  kind?: 'person' | 'company';
  phone?: string;
  tax_id?: string;
  email?: string;
  energy_customer_id?: string;
  not_same?: string[];
  contacts?: string[];
  resident?: ResidentAsk;
}
/** TURNOVER-HOUR-AND-CARD-2800: the resident card of who enters. Empty: what the server proposes. `make` false: none. `card_id`: this card is
 * the same person. `name`: who is registered for a business. */
export interface ResidentAsk {
  make?: boolean;
  card_id?: string;
  name?: string;
}
/** What a person read on a meter where the last bill ends (`closing`), or where the next account begins when that is another moment. */
export interface TypedAsk {
  medium: 'energy' | 'water';
  meter_id: string;
  side: 'closing' | 'opening';
  value: string;
}
/** TURNOVER-HOUR-AND-CARD-2800: `ends_time` / `starts_time` (HH:MM) when the place passes inside a day; `.._later`: the second of an hour that
 * came twice that night. */
export interface TurnoverAsk {
  holding_id: string;
  starts_on?: string;
  starts_time?: string;
  starts_later?: boolean;
  ends_on?: string;
  ends_time?: string;
  ends_later?: boolean;
  next?: NextAsk;
  accounts?: AccountRef[];
  leaving?: string[];
  typed?: TypedAsk[];
}
/** The same choices with the `plan` of the preview somebody looked at. `reason`: why a typed reading is far from the measured one. */
export interface TurnoverSaveAsk extends TurnoverAsk {
  plan: string;
  reason?: string;
  accept_missing: boolean;
  client_request_id: string;
}
/** Somebody who is already registered in the place. */
export interface UnitPerson {
  id: string;
  name: string;
}

export interface TurnoverSource {
  /** The local calendar day. */
  today(): string;
  card(customerId: string): Promise<CustomerCard>;
  /** Every customer this caller sees; the search runs on the screen, so no name is ever part of an address. */
  customers(): Promise<CustomerHead[]>;
  people(unitId: string): Promise<UnitPerson[]>;
  /** Everybody who holds the unit now; more than one when customers share it. */
  holders(unitId: string): Promise<CustomerHead[]>;
  /** A resident of the place who is nobody's becomes this customer's (the card's own route; saved at once). */
  link(customerId: string, cardId: string): Promise<CustomerCard>;
  preview(customerId: string, ask: TurnoverAsk): Promise<TurnoverPreview>;
  save(customerId: string, ask: TurnoverSaveAsk): Promise<Turnover>;
  list(customerId: string): Promise<Turnover[]>;
  undo(customerId: string, turnoverId: string): Promise<TurnoverUndone>;
  /** A draft for exactly these days: the new bill of the account's own screen. */
  bill(account: AccountRef, days: { from: string; to: string }): Promise<{ id: string }>;
}

const server: TurnoverSource = {
  today: () => new Date().toLocaleDateString('sv-SE'),
  card: (id) => get<CustomerCard>(path`customers/${id}`),
  customers: async () => (await get<CustomerList>('customers')).items,
  people: async (unitId) => (await tenantsUnitCards(unitId)).cards.map((c) => ({ id: c.id, name: c.name })),
  holders: async (unitId) => {
    const u = await get<UnitCustomer>(path`customers/units/${unitId}`);
    return [...(u.customer ? [u.customer] : []), ...u.also];
  },
  link: (id, cardId) => post<CustomerCard>(path`customers/${id}/contacts`, { card_id: cardId }),
  preview: (id, ask) => post<TurnoverPreview>(path`customers/${id}/turnovers/preview`, ask),
  save: (id, ask) => post<Turnover>(path`customers/${id}/turnovers`, ask),
  list: async (id) => (await get<TurnoverList>(path`customers/${id}/turnovers`)).items,
  undo: (id, turnoverId) => post<TurnoverUndone>(path`customers/${id}/turnovers/${turnoverId}/undo`),
  bill: async ({ medium, id }, { from, to }) =>
    medium === 'water' ? (await import('./water-billing')).waterBilling.createBill(id, { from, to }) : (await import('./electricity-billing')).elec().createBill(id, { kind: 'range', from, to }),
};
let source: TurnoverSource = server;

export const turnovers = (): TurnoverSource => source;
export function setTurnoverSource(s: TurnoverSource | null): void {
  source = s ?? server;
}
