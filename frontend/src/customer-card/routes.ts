/**
 * CUSTOMER-CARD-2780: the addresses the customer card uses and has, in one place. A customer of the bills keeps the address he always had
 * (`href.customer`, by his electricity customer id), so every link that exists leads to his card; one without an account yet has only his own id.
 */
import { href } from '../electricity/elec-routes';

export const cardHref = (id: string, billingId?: string | null): string => (billingId ? href.customer(billingId) : `${href.customers()}/card/${encodeURIComponent(id)}`);
/** The same card in Tenant Relations, for whoever keeps a building and not its bills. */
export const residentCardHref = (id: string): string => `#/tenants/residents/customer/${encodeURIComponent(id)}`;
export const customerRouteOf = (segments: readonly string[] | undefined): string =>
  (segments?.[0] === 'tenants' && segments[1] === 'residents' && segments[2] === 'customer' ? (segments[3] ?? '') : '');
export const matchHref = (): string => `${href.customers()}/match`;
export const billHref = (b: { id: string; utility: string }): string => (b.utility === 'water' ? `#/infra/water/bills/${encodeURIComponent(b.id)}` : href.bill(b.id));
/** The list of a utility's bills, of this customer alone (WATER-BILLS-200-2820). */
export const billsHref = (utility: 'power' | 'water', billingId: string): string => `${utility === 'water' ? '#/infra/water/bills' : href.bills()}?customer=${encodeURIComponent(billingId)}`;

/** A unit in the residents' screen of its building, with one of its people open. */
export const residentHref = (building: string, unit: string, card = ''): string => `#/tenants/residents?${new URLSearchParams({ building, unit, ...(card ? { card } : {}) }).toString()}`;
export const inquiryHref = (id: string): string => `#/tenants/inquiries?inquiry=${encodeURIComponent(id)}`;

/** The one page of a meter (METER-CONTROL-2780): its values, graphs and calibration are there and only there. Water has its own meters page. */
export function meterHref(m: { id: string; utility: string }, billingId = ''): string {
  if (m.utility === 'water') return `#/infra/water/meters?meter=${encodeURIComponent(m.id)}`;
  return `#/infra/electricity/control?meter=${encodeURIComponent(m.id)}${billingId ? `&from=${encodeURIComponent(`customer:${billingId}`)}` : ''}`;
}
/** The same page, on its consumption. */
export const meterUseHref = (m: { href: string; utility: string }): string => (m.utility === 'water' ? m.href : `${m.href}&part=use`);
