import { CUSTOMERS, FLOORS, TODAY, meterName, metersOf, peopleOf, unitById, unitCustomer, floorOf } from '../src/customer-card/fixtures';
import { isRunning, lastUse, toPay, unpaid, type Customer, type Holding } from '../src/customer-card/model';

// CUSTOMER-CARD-2780: the invented customers of the pictures as the server's answers (routers/customers.py, routers/customer_parts.py). The
// figures are read from the one list of customers, so no two screens of a picture can differ.

const LAST_DAY: Record<string, string> = { '02': '28', '04': '30', '06': '30', '09': '30', '11': '30' };
const lastDay = (month: string) => `${month}-${LAST_DAY[month.slice(5)] ?? '31'}`;

export const headOf = (c: Customer) => ({
  id: c.id, kind: c.kind, name: c.name, revision: 1, phone: c.phone, email: c.email, address: '', tax_id: c.taxId,
  billing: c.number ? { id: `e-${c.id}`, customer_number: c.number, closed: false } : null,
});

export const holdingOf = (h: Holding) => {
  const u = unitById(h.place);
  return { id: h.id, unit_id: h.whole ? null : h.place, floor_id: h.whole ? h.place : null, label: u?.label ?? null, kind: u?.kind ?? null, floor_name: h.whole ? h.what : (floorOf(h.place)?.name ?? null), building_id: 'b1',
    building_name: 'מגדל האלה', starts_on: h.from, ends_on: h.until, running: isRunning(h, TODAY), together: false };
};

export const owedOf = (c: Customer) => {
  const bills = c.bills.filter((b) => b.utility !== 'house');
  return { to_pay: toPay(bills).toFixed(2), open: unpaid(bills).length, late: bills.filter((b) => b.state === 'late').length };
};

const usedOf = (list: Customer['power']) => {
  const last = lastUse(list);
  return last ? { ends_on: lastDay(last.month), amount: String(last.value) } : null;
};
export const useOf = (c: Customer) => ({ power: usedOf(c.power), water: usedOf(c.water) });
export const metersWire = (c: Customer) => metersOf(c).slice(0, Math.max(1, c.accounts.power)).map((name, i) => ({ id: `m-${c.id}-${i}`, utility: 'power', name }));

/** `GET /customers/units/{id}`. */
export function unitWire(id: string) {
  const { customer: c, before } = unitCustomer(id, 'demo');
  const last = before[0];
  const h = c?.holdings.find((x) => isRunning(x, TODAY) && (x.place === id || x.place === unitById(id)?.floor_id));
  return {
    customer: c ? headOf(c) : null, holding: h ? holdingOf(h) : null, others: 0, also: [] as ReturnType<typeof headOf>[], bills: c ? owedOf(c) : null, use: c ? useOf(c) : { power: null, water: null }, meters: c ? metersWire(c) : [],
    before: last ? { id: CUSTOMERS.find((x) => x.name === last.name)?.id ?? 'left', name: last.name, starts_on: last.from, ends_on: last.until } : null,
  };
}

/** `GET /customers/overview`: every customer of the building with the places he holds today (the same as each unit's own answer). */
export function rowsWire() {
  const all = new Map(CUSTOMERS.map((c) => [c.id, c]));
  for (const u of FLOORS.flatMap((f) => f.units)) {
    const c = unitCustomer(u.id, 'demo').customer;
    if (c) all.set(c.id, c);
  }
  return {
    items: [...all.values()].map((c) => ({
      id: c.id, energy_customer_id: c.number ? `e-${c.id}` : null, kind: c.kind, name: c.name, bills: owedOf(c),
      places: c.holdings.filter((h) => isRunning(h, TODAY)).map((h) => { const x = holdingOf(h); return { unit_id: x.unit_id, floor_id: x.floor_id, label: x.label, kind: x.kind, floor_name: x.floor_name, building_name: x.building_name }; }),
    })),
  };
}

const channelOf = (p: Customer['contacts'][number]) => p.channel ?? (p.app ? 'app' : p.phone ? 'wa' : 'none');
/** `GET /customers/{id}`. */
export const cardWire = (c: Customer) => ({
  ...headOf(c), holdings: c.holdings.map(holdingOf), elsewhere: false,
  contacts: c.contacts.map((p) => ({ card_id: `${c.id}-${p.id}`, name: p.name, role: p.role === 'owner' ? 'owner' : c.kind === 'company' ? 'business' : 'tenant', unit_id: c.holdings[0]?.whole ? '' : (c.holdings[0]?.place ?? ''), left: false, sees_bills: p.bills })),
});
/** `GET /customers/{id}/parts`. */
export const partsWire = (c: Customer) => ({
  can: { details: true, places: true }, people: c.contacts.map((p) => ({ card_id: `${c.id}-${p.id}`, channel: channelOf(p) })),
  bills: { ...owedOf(c), items: c.bills.filter((b) => b.utility !== 'house').map((b) => ({ id: b.id, utility: b.utility, account_id: 'a1', number: b.number, starts_on: b.from, ends_on: b.to, due_date: b.due || null, total: b.amount.toFixed(2), state: b.state })) },
  use: useOf(c), meters: metersWire(c),
  dues: c.bills.filter((b) => b.utility === 'house').map((b) => ({ id: b.id, charge_id: b.id, title: b.title ?? '', unit_id: '', label: '', due_date: b.due || b.to, amount_minor: Math.round(b.amount * 100), currency: 'ILS', state: b.state })),
  inquiries: c.inquiries.filter((i) => i.kind === 'ticket').map((i) => ({ id: i.id, subject: i.title, state: i.open ? 'open' : 'closed', open: i.open, created_at: `${i.when}T08:00:00Z` })),
});
/** `GET /customers/suggestions`: the people the customers of the bills look like. */
export const suggestionsWire = () => ({
  items: CUSTOMERS.filter((c) => c.number && c.contacts.length && c.holdings.length && !c.holdings[0]?.whole).map((c, i) => {
    const h = holdingOf(c.holdings[0] as Holding);
    const reasons = [['phone', 'name', 'unit'], ['phone', 'unit'], ['unit']][i % 3] ?? [];
    return { energy_customer_id: `e-${c.id}`, customer_number: c.number, name: c.name, unit_id: h.unit_id ?? '', label: h.label ?? '', kind: h.kind ?? '', floor_name: h.floor_name ?? '', building_id: 'b1', building_name: h.building_name,
      card_ids: [`${h.unit_id}-0`], people: [c.contacts[0]?.name ?? ''], reasons, sure: reasons.length > 1 };
  }),
});

/** The `customers` of `POST /customers/preview` for a whole floor: who holds each of its units. */
export const heldWire = (floor: string) => (FLOORS.find((f) => f.id === floor)?.units ?? []).flatMap((u) => previewWire(u.id, {}).customers);

/** `POST /customers/preview` for a new resident of a unit, as he was typed so far (services/customer_doors.py). */
export function previewWire(unit: string, said: { accounts?: unknown[] }) {
  const u = unitById(unit);
  const { customer: c } = unitCustomer(unit, 'demo');
  const opens = !c;
  const meter = { id: `m-${unit}`, name: u ? meterName(u) : '', unit_id: unit, value: 9120, read_at: `${TODAY}T06:00:00Z` };
  return {
    makes: [...(opens ? ['customer'] : []), 'contact', ...(said.accounts?.length ? ['electricity_account'] : [])], more: false, can_contact: true, same: [],
    customers: c ? [{ id: c.id, kind: c.kind, name: c.name, customer_number: c.number || null, holding_id: `h-${unit}`, unit_id: unit, floor_id: null, starts_on: null, ends_on: null, together: false }] : [],
    people: c ? peopleOf(unit, 'demo').map((x, i) => ({ card_id: `${unit}-${i}`, name: x.name, role: 'tenant', unit_id: unit, customer_ids: [c.id] })) : [],
    accounts: opens ? [{ medium: 'electricity', tariffs: [{ id: 't1', name: 'תעריף הבניין' }], tariff_id: 't1', meters: c ? [] : [meter],
      left_out: c ? [{ ...meter, why: 'charged', account: { id: 'a1', name: `${meter.name}, ${c.name}` } }] : [] }] : [],
  };
}
