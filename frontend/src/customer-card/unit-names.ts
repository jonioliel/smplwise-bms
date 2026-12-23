/** CUSTOMER-CARD-2780: who the customer of each unit is, for a list of units (tenants/tenants-residents.ts), from the customers this person may see. */
import { customersOverview } from '../api/customers';
import type { CustomerRows } from '../api/generated/wire-customer-parts';
import { tr } from '../i18n/msg/customer-card';

interface Floors {
  floors: readonly { id: string; units: readonly { id: string }[] }[];
}

/** A whole floor names every unit of it; several customers of one unit are the first and how many more. */
export function namesOf(rows: CustomerRows['items'], { floors }: Floors): ReadonlyMap<string, string> {
  const by = new Map<string, string[]>();
  const add = (unit: string, name: string) => {
    const names = by.get(unit) ?? [];
    if (!names.includes(name)) by.set(unit, [...names, name]);
  };
  const unitsOf = new Map(floors.map((f) => [f.id, f.units]));
  for (const row of rows) {
    for (const p of row.places) {
      if (p.unit_id) add(p.unit_id, row.name);
      else if (p.floor_id) for (const u of unitsOf.get(p.floor_id) ?? []) add(u.id, row.name);
    }
  }
  return new Map([...by].map(([unit, names]) => [unit, names.length > 1 ? tr('{a} ועוד {n}', { a: names[0] ?? '', n: names.length - 1 }) : (names[0] ?? '')]));
}

export const unitNames = async (floors: Floors): Promise<ReadonlyMap<string, string>> => namesOf((await customersOverview()).items, floors);
