/**
 * CUSTOMER-CARD-2780 (MOCKUP): invented customers, people, units, bills and readings. Nothing here is read from an installation and no
 * number belongs to a person. Three sets, chosen by the address (`?data=demo|worst|empty`): the everyday one, the worst realistic one
 * (long names, large sums, long lists) and a customer that has nothing yet.
 */
import type { TenantFloor, TenantUnit } from '../api/generated/wire-tenants';
import type { TenantsResidentsUnit } from '../api/generated/wire-tenants-residents';
import type { IconName } from '../components/sw-icon';
import { tr } from '../i18n/msg/customer-card';
import { isSure, isRunning, type AccessLine, type Bill, type Contact, type Customer, type Holding, type Inquiry, type MonthUse, type Proposal, type Reason } from './model';

export type DataSet = 'demo' | 'worst' | 'empty';
export const TODAY = '2026-12-22';
export const BUILDING = tr('מגדל האלה');

const MONTHS = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const use = (values: readonly (number | null)[]): MonthUse[] => MONTHS.map((month, i) => ({ month, value: values[i] ?? null }));

const bill = (id: string, utility: Bill['utility'], number: string, from: string, to: string, due: string, amount: number, state: Bill['state']): Bill => ({ id, utility, number, from, to, due, amount, state });
const person = (id: string, name: string, role: Contact['role'], phone: string, app = true, bills = false): Contact => ({ id, name, role, phone, app, bills });
const note = (id: string, kind: Inquiry['kind'], title: string, when: string, open = false): Inquiry => ({ id, kind, title, when, open });
const way = (id: string, kind: AccessLine['kind'], title: string, detail: string, on = true): AccessLine => ({ id, kind, title, detail, on });

const FLOOR = (n: number | string) => tr('קומה {n}', { n });
const GROUND = tr('קומת קרקע');

// ------------------------------------------------------------------------------------------------ the building

/** The site's own types of a place, with the words and the icons of the unit types (UNIT-TYPES-2780): never one fixed word or a door for all. */
const TYPES = {
  apartment: { word: tr('דירה'), icon: 'home', kind: 'apartment' },
  shop: { word: tr('חנות'), icon: 'shop', kind: 'shop' },
  room: { word: tr('חדר'), icon: 'bed', kind: 'apartment' },
  office: { word: tr('משרד'), icon: 'building', kind: 'office' },
  storage: { word: tr('מחסן'), icon: 'box', kind: 'storage' },
  parking: { word: tr('חניה'), icon: 'car', kind: 'parking' },
  floor: { word: tr('קומה'), icon: 'floor', kind: 'office' },
} as const satisfies Record<string, { word: string; icon: IconName; kind: TenantUnit['kind'] }>;
type TypeKey = keyof typeof TYPES;
export const placeIcon = (type: string): IconName => (type in TYPES ? TYPES[type as TypeKey].icon : 'door');

/** A unit with the site's own word for its type. */
export interface TypedUnit extends TenantUnit {
  type: string;
  typeKey: TypeKey;
}
export interface TypedFloor extends TenantFloor {
  units: TypedUnit[];
}
const row = (floor: string, type: TypeKey, from: number, n: number): TypedUnit[] =>
  Array.from({ length: n }, (_, i) => {
    const label = String(from + i);
    const name = unitName({ type: TYPES[type].word, label }); // the example has one language, that of the page
    return { id: `u${label}`, floor_id: floor, label, unit_name: { he: name, en: name, ar: name, ru: name }, type: TYPES[type].word, typeKey: type, kind: TYPES[type].kind, entrance: '', sort_order: i, cards: 0, state: 'occupied', revision: 1 };
  });

/** What stands where. Who is in it comes from the customers alone (`FLOORS`, `unitCustomer`, `reachOf`), so no two screens can differ. */
const PLAN: readonly TypedFloor[] = [
  { id: 'f5', name: FLOOR(5), level: 5, units: row('f5', 'office', 501, 6) },
  { id: 'f4', name: FLOOR(4), level: 4, units: row('f4', 'apartment', 401, 12) },
  { id: 'f3', name: FLOOR(3), level: 3, units: row('f3', 'room', 301, 8) },
  { id: 'f2', name: FLOOR(2), level: 2, units: row('f2', 'room', 201, 8) },
  { id: 'f1', name: FLOOR(1), level: 1, units: row('f1', 'office', 101, 6) },
  { id: 'f0', name: GROUND, level: 0, units: row('f0', 'shop', 11, 5) },
  { id: 'f-1', name: tr('מרתף'), level: -1, units: [...row('f-1', 'storage', 1, 4), ...row('f-1', 'parking', 21, 4)] },
];
/** Nobody is in these. */
const FREE: ReadonlySet<string> = new Set(['u407', 'u306', 'u203', 'u101', 'u102', 'u103', 'u104', 'u105', 'u106', 'u11', 'u14', 'u1', 'u3', 'u22']);
export const unitById = (id: string): TypedUnit | undefined => PLAN.flatMap((f) => f.units).find((u) => u.id === id);
export const floorOf = (id: string): TypedFloor | undefined => PLAN.find((f) => f.units.some((u) => u.id === id));
/** "apartment 412", "shop 12", "room 304": the unit's own type and number. */
export function unitName(u: Pick<TypedUnit, 'type' | 'label'>): string {
  return tr('{type} {n}', { type: u.type, n: u.label });
}
const named = (type: TypeKey, n: number | string): string => unitName({ type: TYPES[type].word, label: String(n) });

/** A unit or a whole floor of this building, held from a day: its name, its floor and its type are read from the plan. */
const held = (id: string, place: string, from: string, until: string | null = null): Holding => {
  const floor = PLAN.find((f) => f.id === place);
  if (floor) return { id, type: 'floor', place, what: floor.name, where: tr('כל הקומה, {n} משרדים', { n: floor.units.length }), from, until, whole: true };
  const u = unitById(place);
  return { id, type: u?.typeKey ?? '', place, what: u ? unitName(u) : '', where: floorOf(place)?.name ?? '', from, until };
};
/** A place of another building of the same owner. */
const elsewhere = (id: string, type: TypeKey, what: string, where: string, from: string, until: string | null = null): Holding => ({ id, type, place: '', what, where, from, until, whole: type === 'floor' });

// ------------------------------------------------------------------------------------------------ the customers

/** A business that rents a whole floor and a storage room. */
const company: Customer = {
  id: 'c1', kind: 'company', name: tr('ענבר-גלים דפוס בע״מ'), number: '1042', taxId: '510000142', phone: '050-555-0142', email: 'office@inbar-print.example', since: '2023-01-01',
  holdings: [
    held('h1', 'f5', '2024-03-01'),
    held('h2', 'u4', '2024-06-01'),
    held('h4', 'u21', '2024-06-01'),
    held('h3', 'u14', '2023-01-01', '2024-02-29'),
  ],
  contacts: [
    person('p1', tr('ענבר גל'), 'main', '050-555-0142', true, true),
    person('p2', tr('מיכל אשד'), 'accounts', '050-555-0167', true, true),
    person('p3', tr('רון שקד'), 'staff', '050-555-0103'),
    person('p4', tr('סאמי חדאד'), 'staff', '050-555-0188', false),
  ],
  bills: [
    bill('b1', 'power', '2026-11-1042A', '2026-11-01', '2026-11-30', '2027-01-15', 2846.3, 'open'),
    bill('b2', 'water', '2026-11-1042W', '2026-11-01', '2026-11-30', '2027-01-15', 312.4, 'open'),
    bill('b3', 'house', '4-2026', '2026-10-01', '2026-12-31', '2026-12-10', 1250, 'late'),
    bill('b4', 'power', '2026-10-1042A', '2026-10-01', '2026-10-31', '2026-12-15', 2610.85, 'paid'),
    bill('b5', 'water', '2026-10-1042W', '2026-10-01', '2026-10-31', '2026-12-15', 298.1, 'paid'),
    bill('b6', 'power', '2026-09-1042A', '2026-09-01', '2026-09-30', '2026-11-15', 3104.2, 'paid'),
  ],
  inquiries: [
    note('i1', 'ticket', tr('מזגן בחדר הדפוס לא מקרר'), '2026-12-20', true),
    note('i2', 'ticket', tr('תאורה כבויה במסדרון'), '2026-12-17', true),
    note('i3', 'message', tr('עבודות במעלית ביום חמישי'), '2026-12-14'),
    note('i4', 'message', tr('חשבון חשמל לנובמבר נשלח'), '2026-12-02'),
  ],
  access: [
    way('a1', 'door', tr('דלת ראשית וקומה 5'), tr('9 עובדים')),
    way('a2', 'card', tr('כרטיסי כניסה'), tr('7 פעילים')),
    way('a3', 'visitor', tr('אורחים היום'), tr('2 הזמנות')),
  ],
  power: use([2280, 2410, 2590, 2470, 2210, 2050, 2330, 2780, 3120, 3240, 2690, 2260, 2140]),
  water: use([41, 40, 38, 37, 39, 42, 44, 47, 49, 50, 45, 39, 38]),
  accounts: { power: 2, water: 1 },
};

/** A private renter who came in after somebody else. */
const renter: Customer = {
  id: 'c2', kind: 'person', name: tr('נועה ברקת'), number: '1067', taxId: '000000067', phone: '050-555-0171', email: 'noa@mail.example', since: '2026-03-01',
  holdings: [held('h1', 'u412', '2026-03-01'), held('h2', 'u23', '2026-03-01')],
  contacts: [person('p1', tr('נועה ברקת'), 'renter', '050-555-0171', true, true), person('p2', tr('איתן ברקת'), 'renter', '050-555-0129'), person('p3', tr('חיה דרורי'), 'owner', '050-555-0190', false)],
  bills: [
    bill('b1', 'power', '2026-11-1067A', '2026-11-01', '2026-11-30', '2027-01-15', 287.3, 'open'),
    bill('b2', 'water', '2026-11-1067W', '2026-11-01', '2026-11-30', '2026-12-15', 88.4, 'paid'),
    bill('b3', 'power', '2026-10-1067A', '2026-10-01', '2026-10-31', '2026-12-15', 301.75, 'paid'),
  ],
  inquiries: [note('i1', 'ticket', tr('האינטרקום לא מצלצל'), '2026-12-18', true), note('i2', 'message', tr('עבודות במעלית ביום חמישי'), '2026-12-14')],
  access: [way('a1', 'door', tr('דלת ראשית'), tr('2 דיירים'))],
  power: use([null, null, null, null, 470, 390, 402, 560, 690, 720, 575, 405, 386]),
  water: use([null, null, null, null, 11, 12, 12, 13, 14, 14, 12, 11, 11]),
  accounts: { power: 1, water: 1 },
};

const worst: Customer = {
  ...company,
  id: 'w1', name: tr('קבוצת אלכסנדרוביץ׳-ויסנייבסקי שיווק, הפצה ולוגיסטיקה בינלאומית (2009) בע״מ'), number: '104233', email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
  holdings: [
    elsewhere('h0', 'floor', FLOOR(11), tr('כל הקומה, {n} משרדים', { n: 24 }), '2019-07-15'),
    held('h412', 'u412', '2021-01-01'),
    ...Array.from({ length: 17 }, (_, i) => elsewhere(`h${i + 1}`, i === 0 ? 'shop' : i % 3 ? 'room' : 'storage', i === 0 ? tr('חנות פינתית בכניסה הצפונית, ליד המעליות') : named(i % 3 ? 'room' : 'storage', 1201 + i), FLOOR(12), `2020-${String((i % 12) + 1).padStart(2, '0')}-01`, i > 13 ? '2024-12-31' : null)),
  ],
  contacts: [
    person('p1', tr('אלכסנדרה ויסנייבסקה-קובלצ׳יק'), 'main', '+48 22 555 01 42', true, true),
    person('p2', tr('ג׳ו'), 'accounts', '050-555-0167', true, true),
    person('p3', tr('עבד אל-רחמן אבו-אלהיג׳א (משמרת לילה, קומה 11)'), 'staff', '050-555-0103', false),
    ...Array.from({ length: 28 }, (_, i) => person(`x${i}`, tr('עובד {n}', { n: i + 4 }), 'staff', `050-555-01${String(i + 10)}`, i % 3 === 0)),
  ],
  bills: [
    bill('b1', 'power', '2026-11-104233A-3', '2026-11-01', '2026-11-30', '2027-01-15', 1284310.55, 'open'),
    bill('b2', 'water', '2026-11-104233W', '2026-11-01', '2026-11-30', '2027-01-15', 98412.4, 'open'),
    bill('b3', 'house', '4-2026', '2026-10-01', '2026-12-31', '2026-12-10', 212500, 'late'),
    ...Array.from({ length: 23 }, (_, i) => bill(`q${i}`, i % 2 ? 'power' : 'water', `${2025 - Math.floor(i / 12)}-${String(12 - (i % 12)).padStart(2, '0')}-104233A`, `${2025 - Math.floor(i / 12)}-${String(12 - (i % 12)).padStart(2, '0')}-01`, `${2025 - Math.floor(i / 12)}-${String(12 - (i % 12)).padStart(2, '0')}-28`, `${2026 - Math.floor(i / 12)}-01-15`, 104310.55 - i * 311.07, 'paid')),
  ],
  inquiries: [
    note('i1', 'ticket', tr('נזילה מהתקרה מעל ארון התקשורת הראשי בקומה 11, ליד חדר השרתים, חוזרת בכל גשם'), '2026-12-21', true),
    ...Array.from({ length: 18 }, (_, i) => note(`i${i + 2}`, i % 2 ? 'message' : 'ticket', tr('פנייה מספר {n}', { n: 1284 - i }), `2026-12-${String(20 - i).padStart(2, '0')}`, i < 6)),
  ],
  access: [way('a1', 'door', tr('דלת ראשית, חניון, קומות 11 ו־12 וחדר האשפה'), tr('{n} עובדים', { n: 1284 })), way('a2', 'card', tr('כרטיסי כניסה'), tr('{n} פעילים', { n: 1107 })), way('a3', 'visitor', tr('אורחים היום'), tr('{n} הזמנות', { n: 64 }))],
  power: use([912280, 902410, 992590, null, 902210, 892050, 1012330, 1192780, 1293120, 1303240, 1152690, 1002260, 982140]),
  water: use([4100, 4000, 3800, 3700, null, null, 4400, 4700, 4900, 5000, 4500, 3900, 3800]),
  accounts: { power: 48, water: 17 },
};

const empty: Customer = {
  id: 'e1', kind: 'person', name: tr('יוסי לב'), number: '', taxId: '', phone: '050-555-0133', email: '', since: '2026-12-22', holdings: [], contacts: [], bills: [], inquiries: [], access: [], power: [], water: [],
  accounts: { power: 0, water: 0 },
};

const small = (id: string, kind: Customer['kind'], name: string, number: string, holdings: Holding[], amount: number, late: boolean, power: number, water: number, taxId = '', phone = '', contacts: Contact[] = []): Customer => ({
  ...empty, id, kind, name, number, taxId, phone, since: holdings[0]?.from ?? '2026-01-01', holdings, contacts, accounts: { power, water },
  bills: amount ? [bill('b1', 'power', `2026-11-${number}A`, '2026-11-01', '2026-11-30', '2027-01-15', amount, late ? 'late' : 'open')] : [],
});

export const CUSTOMERS: readonly Customer[] = [
  company, renter,
  small('c3', 'company', tr('קפה הדקל'), '1008', [held('h1', 'u12', '2022-05-01')], 1904.75, true, 1, 1, '510000108', '050-555-0108', [person('p1', tr('אמיר דקל'), 'main', '050-555-0108', true, true)]),
  small('c4', 'person', tr('דוד שרון'), '1019', [held('h1', 'u405', '2021-08-01')], 0, false, 1, 1, '', '050-555-0119', [person('p1', tr('דוד שרון'), 'owner', '050-555-0119', true, true)]),
  small('c5', 'company', tr('מרפאת אורן'), '1031', [held('h1', 'u13', '2023-02-01'), held('h2', 'u2', '2023-02-01')], 988.2, false, 2, 1, '510000131', '050-555-0131', [person('p1', tr('ד״ר אורן מזרחי'), 'main', '050-555-0131', false, true)]),
  small('c6', 'company', tr('חברת האנטנות'), '1033', [], 640, false, 1, 0, '510000133', '050-555-0134'),
  small('c7', 'person', tr('רות אלמוג'), '1050', [held('h1', 'u401', '2024-01-01')], 0, false, 1, 0, '', '050-555-0150', [person('p1', tr('רות אלמוג'), 'owner', '050-555-0150', false, true)]),
  small('c8', 'person', tr('שחף רגב'), '1055', [held('h1', 'u304', '2024-03-01')], 455.9, false, 1, 1, '', '050-555-0155', [person('p1', tr('שחף רגב'), 'renter', '050-555-0155', true, true)]),
  small('c9', 'person', tr('עמוס פלג'), '1061', [], 212.35, true, 1, 0, '', '050-555-0161'),
  small('c10', 'person', tr('ליאת צור'), '1070', [held('h1', 'u408', '2026-02-01')], 0, false, 1, 1, '', '050-555-0170', [person('p1', tr('ליאת צור'), 'renter', '050-555-0170', true, true)]),
  small('c11', 'company', tr('גלריה מפרש'), '1072', [held('h1', 'u15', '2026-04-01')], 1310, false, 1, 0, '510000172', '050-555-0172', [person('p1', tr('יעל מפרש'), 'main', '050-555-0172', true, true)]),
  small('c12', 'person', tr('בני גורן'), '1075', [held('h1', 'u403', '2026-06-01')], 0, false, 1, 1, '', '050-555-0175', [person('p1', tr('בני גורן'), 'renter', '050-555-0175', false, true)]),
];

export const customerOf = (id: string, data: DataSet): Customer => (data === 'worst' ? worst : data === 'empty' ? empty : (CUSTOMERS.find((c) => c.id === id) ?? neighbour(id) ?? company));
export const customersOf = (data: DataSet): readonly Customer[] => (data === 'empty' ? [] : data === 'worst' ? [worst, empty, ...CUSTOMERS, ...CUSTOMERS.map((c, i) => ({ ...c, id: `z${i}`, number: String(2000 + i) }))] : CUSTOMERS);

// ------------------------------------------------------------------------------------------------ who is where

/** The meter's own name on the site: its floor and its unit, as the installer wrote it. */
export const meterName = (u: TypedUnit): string => `${floorOf(u.id)?.name ?? ''} ${unitName(u)}`;
/** The meters of whatever the customer holds today; a whole floor has one in every unit. */
export const metersOf = (c: Customer): string[] =>
  c.holdings.filter((h) => isRunning(h, TODAY)).flatMap((h) => (h.whole ? (PLAN.find((f) => f.id === h.place)?.units.map(meterName) ?? [h.what]) : [`${h.where} ${h.what}`]));

/** Whether the customer is in the unit today: he holds it, or the whole floor it is on. */
const holds = (c: Customer, u: TypedUnit): boolean => c.holdings.some((h) => isRunning(h, TODAY) && !!h.place && (h.place === u.id || h.place === u.floor_id));

/** Whoever is in a unit that has no customer of its own above: an everyday one, the same each time the unit is opened. */
function neighbour(id: string): Customer | undefined {
  const u = id.startsWith('x') ? unitById(id.slice(1)) : undefined;
  if (!u) return undefined;
  const n = Number(u.label);
  const name = [tr('משפחת כרמי'), tr('תמר ניב'), tr('אלון ברוך'), tr('מיה שגב'), tr('יונתן פרי')][n % 5] ?? '';
  const phone = n % 8 === 2 ? '' : `050-555-0${String(200 + (n % 700))}`;
  const app = !!phone && n % 3 !== 1;
  const people = n % 5 ? [person('p1', name, 'renter', phone, app, true)] : [person('p1', tr('שירה כרמי'), 'renter', phone, app, true), person('p2', tr('עידו כרמי'), 'renter', '', false)];
  return small(id, 'person', name, String(1100 + (n % 800)), [held('h1', u.id, `202${n % 5}-0${(n % 9) + 1}-01`)], n % 3 ? 0 : 180 + n, false, 1, 0, '', phone, people);
}

/** Who left, for a unit whose former customer is not one of the customers above. */
const LEFT: Readonly<Record<string, { name: string; from: string; until: string }>> = {
  u412: { name: tr('דנה לוי'), from: '2022-06-01', until: '2026-02-28' },
  u408: { name: tr('משפחת כרמי'), from: '2023-02-01', until: '2026-01-31' },
  u407: { name: tr('משפחת אילן'), from: '2022-07-01', until: '2026-11-30' },
};

/** The customer of a unit today, and who was there before. */
export interface UnitCustomer {
  customer: Customer | null;
  before: { name: string; from: string; until: string }[];
}
export function unitCustomer(id: string, data: DataSet): UnitCustomer {
  const u = unitById(id);
  if (!u || data === 'empty') return { customer: null, before: [] };
  if (data === 'worst' && holds(worst, u)) return { customer: worst, before: [{ name: worst.contacts[0]?.name ?? '', from: '2019-07-15', until: '2020-12-31' }] };
  const before = [
    ...(LEFT[id] ? [LEFT[id]] : []),
    ...CUSTOMERS.flatMap((c) => c.holdings.flatMap((h) => (h.place === id && h.until && h.until < TODAY ? [{ name: c.name, from: h.from, until: h.until }] : []))),
  ];
  return { customer: CUSTOMERS.find((c) => holds(c, u)) ?? (FREE.has(id) ? null : (neighbour(`x${id}`) ?? null)), before };
}

/** The people whose home this unit is (a resident card has one home): a business is at home in the first place it holds, one person to an
 * office of its floor. Every count of the building, by unit, by floor or in all, is then a count of the same people. */
export function peopleOf(id: string, data: DataSet): readonly Contact[] {
  const c = unitCustomer(id, data).customer;
  const h = c?.holdings.find((x) => isRunning(x, TODAY) && !!x.place);
  if (!c || !h) return [];
  const offices = h.whole ? (PLAN.find((f) => f.id === h.place)?.units ?? []) : [];
  return h.whole ? c.contacts.filter((_, i) => offices[i % offices.length]?.id === id) : h.place === id ? c.contacts : [];
}

/** How the people of a unit are reached, from its customer's own people: the colours of the building picture. */
const reached = (people: readonly Contact[]): TenantsResidentsUnit['reach'] => (!people.length ? 'empty' : people.some((p) => p.app) ? 'app' : people.some((p) => p.phone) ? 'wa' : 'none');
const mapOf = (data: DataSet): ReadonlyMap<string, TenantsResidentsUnit> =>
  new Map(PLAN.flatMap((f) => f.units).map((u) => {
    const people = peopleOf(u.id, data);
    return [u.id, { id: u.id, cards: people.length, phones: people.filter((p) => p.phone).length, former: 0, reach: reached(people) }];
  }));
const REACH: Readonly<Record<DataSet, ReadonlyMap<string, TenantsResidentsUnit>>> = { demo: mapOf('demo'), worst: mapOf('worst'), empty: mapOf('empty') };
export const reachOf = (data: DataSet): ReadonlyMap<string, TenantsResidentsUnit> => REACH[data];
const floorsWith = (data: DataSet): readonly TypedFloor[] =>
  PLAN.map((f) => ({ ...f, units: f.units.map((u): TypedUnit => {
    const cards = REACH[data].get(u.id)?.cards ?? 0;
    return unitCustomer(u.id, data).customer ? { ...u, cards } : { ...u, kind: 'vacant', state: 'vacant' };
  }) }));
const BUILT: Readonly<Record<DataSet, readonly TypedFloor[]>> = { demo: floorsWith('demo'), worst: floorsWith('worst'), empty: floorsWith('empty') };
export const floorsOf = (data: DataSet): readonly TypedFloor[] => BUILT[data];
export const FLOORS = BUILT.demo;
export const peopleIn = (units: readonly TypedUnit[], data: DataSet): number => units.reduce((n, u) => n + peopleOf(u.id, data).length, 0);

// ------------------------------------------------------------------------------------------------ the first matching

/** A proposal about one of the customers above: his name, his places and since when are his own. */
const about = (id: string, number: string, who: string, reasons: readonly Reason[], bills = 12): Proposal => {
  const c = CUSTOMERS.find((x) => x.number === number) ?? company;
  const now = c.holdings.filter((h) => isRunning(h, TODAY));
  const one = now.length === 1 ? now[0] : undefined;
  return { id, customer: { name: c.name, number }, person: who, sure: isSure(reasons), unit: one ? `${one.what} · ${one.where}` : now.map((h) => h.what).join(', '), from: now[0]?.from ?? '', reasons,
    before: unitCustomer(now[0]?.place ?? '', 'demo').before[0]?.name ?? '', bills };
};

const PROPOSALS: readonly Proposal[] = [
  about('m1', '1067', tr('נועה ברקת'), ['phone', 'name', 'unit'], 9),
  about('m2', '1042', tr('ענבר גל'), ['tax', 'phone', 'unit'], 33),
  about('m3', '1019', tr('דוד שרון'), ['phone', 'name']),
  about('m4', '1031', tr('ד״ר אורן מזרחי'), ['tax', 'unit']),
  about('m5', '1055', tr('שחף רגב'), ['phone', 'unit']),
  about('m6', '1070', tr('ליאת צור'), ['name', 'unit'], 9),
  about('m7', '1075', tr('בנימין גורן'), ['phone', 'unit'], 6),
  about('m8', '1050', tr('רותי אלמוג'), ['unit']),
  about('m9', '1008', tr('אמיר דקל'), ['unit']),
  about('m10', '1072', tr('יעל מפרש'), ['phone']),
  about('m11', '1033', '', []),
  about('m12', '1061', '', []),
];
export function proposalsOf(data: DataSet): readonly Proposal[] {
  if (data === 'empty') return [];
  if (data === 'demo') return PROPOSALS;
  const long: Proposal = { id: 'w1', customer: { name: worst.name, number: worst.number }, sure: true, person: worst.contacts[0]?.name ?? '', unit: FLOOR(11), from: '2019-07-15', reasons: ['tax', 'phone', 'name', 'unit'], before: worst.name, bills: 1284 };
  return [long, ...Array.from({ length: 11 }, (_, k) => PROPOSALS.map((p) => ({ ...p, id: `${p.id}-${k}`, customer: { ...p.customer, number: String(Number(p.customer.number) + k * 100) } }))).flat()];
}
