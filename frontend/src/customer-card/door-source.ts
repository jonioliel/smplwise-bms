/** CUSTOMER-CARD-2780: what the form of a new customer asks for, from the server. The mockup answers the same from its invented customers. */
import { get, post } from '../api/client';
import type { CustomerPreview } from '../api/generated/wire-customer-doors';
import { tenantsStructure, tenantsSummary } from '../api/tenants';
import { previewCustomer, type BillsSaid, type PreviewBody } from './doors';
import { placeText } from './words';

export interface DoorFloor {
  id: string;
  name: string;
  /** `free`: nobody is registered there. */
  units: readonly { id: string; name: string; free: boolean }[];
}
/** The answer of the creation: the customer of the bills, and the customer behind him while the customer card is on. */
export interface Made {
  id: string;
  customer?: { id: string } | null;
}
export interface DoorSource {
  buildings(): Promise<readonly { id: string; name: string }[]>;
  floors(building: string): Promise<readonly DoorFloor[]>;
  preview(body: PreviewBody): Promise<CustomerPreview>;
  /** The next free customer number. */
  number(door: 'electricity' | 'water'): Promise<string>;
  save(door: 'electricity' | 'water', body: Record<string, unknown> & { customer: BillsSaid }): Promise<Made>;
}

const at = (door: 'electricity' | 'water'): string => (door === 'water' ? 'infra/water/customers' : 'energy/customers');
export const serverDoors: DoorSource = {
  buildings: async () => (await tenantsSummary()).buildings,
  floors: async (building) => [...(await tenantsStructure(building)).floors].sort((a, b) => b.level - a.level).map((f) => ({
    id: f.id, name: f.name, units: f.units.map((u) => ({ id: u.id, name: placeText({ unit_id: u.id, label: u.label, kind: u.kind, floor_name: f.name }), free: u.state !== 'occupied' })),
  })),
  preview: previewCustomer,
  number: async (door) => (await get<{ customer_number: string }>(`${at(door)}/next-number`)).customer_number,
  save: (door, body) => post<Made>(at(door), body),
};
