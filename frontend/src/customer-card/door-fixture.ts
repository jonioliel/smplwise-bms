/** CUSTOMER-CARD-2780: the answers of the creation form for the pictures, from the invented customers, in the server's shape (door-source.ts). */
import type { CustomerPreview, CustomerSame, OfferedMeter } from '../api/generated/wire-customer-doors';
import { tr } from '../i18n/msg/customer-card';
import type { DoorStart, Where } from './create-dialog';
import type { DoorSource } from './door-source';
import type { BillsSaid, Typed } from './doors';
import { BUILDING, FLOORS, TODAY, customersOf, floorOf, meterName, peopleOf, unitCustomer, unitName, type DataSet, type TypedUnit } from './fixtures';
import { isRunning, sameCustomers, type Customer } from './model';

const chosen = (said: BillsSaid): readonly TypedUnit[] => {
  const p = said.place;
  return p?.floor_id ? (FLOORS.find((f) => f.id === p.floor_id)?.units ?? []) : FLOORS.flatMap((f) => f.units).filter((u) => p?.unit_ids?.includes(u.id));
};
const meterOf = (u: TypedUnit): OfferedMeter => ({ id: `m-${u.id}`, name: meterName(u), unit_id: u.id, value: 9120 + u.sort_order * 37, read_at: `${TODAY}T06:00:00Z` });

function preview(said: BillsSaid, data: DataSet): CustomerPreview {
  const units = chosen(said);
  const held = units.flatMap((u) => { const c = unitCustomer(u.id, data).customer; return c ? [{ u, c }] : []; });
  const free = units.filter((u) => !held.some((h) => h.u.id === u.id));
  const floor = said.place?.floor_id;
  const accounts: CustomerPreview['accounts'] = free.length
    ? [{
      medium: 'electricity', meters: free.map(meterOf), tariffs: [{ id: 't1', name: tr('תעריף הבניין') }], tariff_id: 't1', by_hand: null,
      left_out: floor ? [{ id: 'm-main', name: tr('{floor} ראשי', { floor: FLOORS.find((f) => f.id === floor)?.name ?? '' }), unit_id: null, value: 88120, read_at: `${TODAY}T06:00:00Z`, why: 'shared', account: null }] : [],
    }]
    : [];
  return {
    makes: ['customer', ...(units.length > 1 && !floor ? (['place'] as const) : []), ...(said.contact || said.contacts?.length ? (['contact'] as const) : []), ...(said.accounts?.length ? (['electricity_account'] as const) : [])],
    customers: held.map(({ u, c }) => ({ id: c.id, kind: c.kind, name: c.name, customer_number: c.number, holding_id: `h-${u.id}`, unit_id: u.id, floor_id: null, starts_on: null, ends_on: null, together: false, turns: true })),
    people: held.flatMap(({ u, c }) => peopleOf(u.id, data).map((p, i) => ({ card_id: `${u.id}-${i}`, name: p.name, role: 'tenant', unit_id: u.id, customer_ids: [c.id] }))),
    more: false, can_contact: true, accounts, same: [],
  };
}

export const doorsOf = (data: DataSet): DoorSource => ({
  buildings: () => Promise.resolve([{ id: 'b1', name: BUILDING }]),
  floors: () => Promise.resolve(FLOORS.map((f) => ({ id: f.id, name: f.name, units: f.units.map((u) => ({ id: u.id, name: unitName(u), free: !unitCustomer(u.id, data).customer })) }))),
  preview: (body) => Promise.resolve(preview(body.customer as BillsSaid, data)),
  number: () => Promise.resolve('1068'),
  save: () => Promise.resolve({ id: 'new' }),
});

/** What the form of a picture starts with. */
export function startOf(data: DataSet, where: Where): DoorStart {
  const long = data === 'worst';
  return {
    kind: 'company', where, from: '2027-01-01', tax_id: '510000183', phone: '+972-50-555-0183',
    name: long ? tr('קבוצת אלכסנדרוביץ׳-ויסנייבסקי שיווק, הפצה ולוגיסטיקה בינלאומית (2009) בע״מ') : tr('סטודיו אופק'),
    email: long ? 'bartholomew.fitzgerald@northwind-industries-holdings.example.com' : 'hello@ofek-studio.example',
    ...(where === 'floor' ? { floor: 'f1' } : where === 'some' ? { floor: long ? 'f4' : 'f-1', units: long ? (FLOORS.find((f) => f.id === 'f4')?.units ?? []).map((u) => u.id) : ['u3', 'u22'] } : { floor: 'f0', units: ['u11'] }),
  };
}

const sameOf = (c: Customer, reasons: CustomerSame['reasons']): CustomerSame => ({
  id: c.id, energy_customer_id: null, card_id: null, name: c.name, customer_number: c.number, reasons, sure: reasons.length > 1, can_link: true, phone: c.phone, tax_id: c.taxId,
  places: c.holdings.filter((h) => isRunning(h, TODAY)).map((h) => {
    const f = h.whole ? FLOORS.find((x) => x.id === h.place) : floorOf(h.place);
    const u = f?.units.find((x) => x.id === h.place);
    return { unit_id: h.whole ? null : h.place, floor_id: h.whole ? h.place : null, label: u?.label ?? null, kind: u?.kind ?? null, unit_name: u?.unit_name ?? null, floor_name: f?.name ?? null, building_name: BUILDING };
  }),
});
/** Whom the picture of the question is about. */
export const TYPED: Typed = { name: tr('ענבר גלים דפוס'), phone: '+972-50-555-0142', taxId: '510000142', place: tr('חנות {n}', { n: 11 }) };
export const sameHits = (typed: Typed): CustomerSame[] =>
  sameCustomers({ name: typed.name, phone: typed.phone ?? '', taxId: typed.taxId ?? '' }, customersOf('demo')).map((h) => sameOf(h.customer, h.reasons));
