/**
 * CUSTOMER-CARD-2780 (MOCKUP): invented customers, people, units, bills and readings. Nothing here is read from an installation and no
 * number belongs to a person. Three sets, chosen by the address (`?data=demo|worst|empty`): the everyday one, the worst realistic one
 * (long names, large sums, long lists) and a customer that has nothing yet.
 */
import type { TenantFloor, TenantUnit } from '../api/generated/wire-tenants';
import type { TenantsResidentsUnit } from '../api/generated/wire-tenants-residents';
import { tr } from '../i18n/msg/customer-card';
import type { AccessLine, Bill, Contact, Customer, Holding, Inquiry, MonthUse, Reason } from './model';

export type DataSet = 'demo' | 'worst' | 'empty';
export const TODAY = '2026-12-22';
export const BUILDING = tr('מגדל האלה');

const MONTHS = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const use = (values: readonly (number | null)[]): MonthUse[] => MONTHS.map((month, i) => ({ month, value: values[i] ?? null }));

const bill = (id: string, utility: Bill['utility'], number: string, from: string, to: string, due: string, amount: number, state: Bill['state']): Bill => ({ id, utility, number, from, to, due, amount, state });
const hold = (id: string, what: string, where: string, from: string, until: string | null = null, whole = false): Holding => ({ id, what, where, from, until, whole });
const person = (id: string, name: string, role: Contact['role'], phone: string, app = true, bills = false): Contact => ({ id, name, role, phone, app, bills });
const note = (id: string, kind: Inquiry['kind'], title: string, when: string, open = false): Inquiry => ({ id, kind, title, when, open });
const way = (id: string, kind: AccessLine['kind'], title: string, detail: string, on = true): AccessLine => ({ id, kind, title, detail, on });

const FLOOR = (n: number | string) => tr('קומה {n}', { n });
const GROUND = tr('קומת קרקע');
/** A unit is named by its own type and number, never by one fixed word: the types are the site's own list (UNIT-TYPES-2780). */
const FLAT = (n: number | string) => tr('דירה {n}', { n });
const SHOP = (n: number | string) => tr('חנות {n}', { n });
const ROOM = (n: number | string) => tr('חדר {n}', { n });
const OFFICE = (n: number | string) => tr('משרד {n}', { n });
const STORE = (n: number | string) => tr('מחסן {n}', { n });
const PARK = (n: number | string) => tr('חניה {n}', { n });

/** A business that rents a whole floor and a storage room. */
const company: Customer = {
  id: 'c1', kind: 'company', name: tr('ענבר-גלים דפוס בע״מ'), number: '1042', taxId: '510000142', phone: '050-555-0142', email: 'office@inbar-print.example', since: '2023-01-01',
  holdings: [
    hold('h1', FLOOR(5), tr('כל הקומה, 6 משרדים'), '2024-03-01', null, true),
    hold('h2', STORE(4), tr('מרתף'), '2024-06-01'),
    hold('h4', PARK(21), tr('מרתף'), '2024-06-01'),
    hold('h3', SHOP(14), GROUND, '2023-01-01', '2024-02-29'),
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
  holdings: [hold('h1', FLAT(412), FLOOR(4), '2026-03-01'), hold('h2', PARK(23), tr('מרתף'), '2026-03-01')],
  contacts: [person('p1', tr('נועה ברקת'), 'renter', '050-555-0171', true, true), person('p2', tr('איתן ברקת'), 'renter', '050-555-0129'), person('p3', tr('חיה דרורי'), 'owner', '050-555-0190', false)],
  bills: [
    bill('b1', 'power', '2026-11-1067A', '2026-11-01', '2026-11-30', '2027-01-15', 412.6, 'open'),
    bill('b2', 'water', '2026-11-1067W', '2026-11-01', '2026-11-30', '2026-12-15', 88.4, 'paid'),
    bill('b3', 'power', '2026-10-1067A', '2026-10-01', '2026-10-31', '2026-12-15', 377.15, 'paid'),
  ],
  inquiries: [note('i1', 'ticket', tr('האינטרקום לא מצלצל'), '2026-12-18', true), note('i2', 'message', tr('עבודות במעלית ביום חמישי'), '2026-12-14')],
  access: [way('a1', 'door', tr('דלת ראשית'), tr('2 דיירים'))],
  power: use([null, null, null, null, 470, 390, 402, 560, 690, 720, 575, 430, 412]),
  water: use([null, null, null, null, 11, 12, 12, 13, 14, 14, 12, 11, 11]),
  accounts: { power: 1, water: 1 },
};

const worst: Customer = {
  ...company,
  id: 'w1', name: tr('קבוצת אלכסנדרוביץ׳-ויסנייבסקי שיווק, הפצה ולוגיסטיקה בינלאומית (2009) בע״מ'), number: '104233', email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
  holdings: [
    hold('h0', FLOOR(11), tr('כל הקומה, 24 משרדים'), '2019-07-15', null, true),
    ...Array.from({ length: 17 }, (_, i) => hold(`h${i + 1}`, i === 0 ? tr('חנות פינתית בכניסה הצפונית, ליד המעליות') : i % 3 ? ROOM(1201 + i) : STORE(1201 + i), FLOOR(12), `2020-${String((i % 12) + 1).padStart(2, '0')}-01`, i > 13 ? '2024-12-31' : null)),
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

const small = (id: string, kind: Customer['kind'], name: string, number: string, holdings: Holding[], amount: number, late: boolean, power: number, water: number, taxId = '', phone = ''): Customer => ({
  ...empty, id, kind, name, number, taxId, phone, since: holdings[0]?.from ?? '2026-01-01', holdings, accounts: { power, water },
  bills: amount ? [bill('b1', 'power', `2026-11-${number}A`, '2026-11-01', '2026-11-30', '2027-01-15', amount, late ? 'late' : 'open')] : [],
});

export const CUSTOMERS: readonly Customer[] = [
  company, renter,
  small('c3', 'company', tr('קפה הדקל'), '1008', [hold('h1', SHOP(12), GROUND, '2022-05-01')], 1904.75, true, 1, 1, '510000108', '050-555-0108'),
  small('c4', 'person', tr('דוד שרון'), '1019', [hold('h1', FLAT(405), FLOOR(4), '2021-08-01')], 0, false, 1, 1, '', '050-555-0119'),
  small('c5', 'company', tr('מרפאת אורן'), '1031', [hold('h1', SHOP(13), GROUND, '2023-02-01'), hold('h2', STORE(2), tr('מרתף'), '2023-02-01')], 988.2, false, 2, 1, '510000131', '050-555-0131'),
  small('c6', 'company', tr('חברת האנטנות'), '1033', [], 640, false, 1, 0, '510000133', '050-555-0134'),
  small('c7', 'person', tr('רות אלמוג'), '1050', [hold('h1', FLAT(401), FLOOR(4), '2024-01-01')], 0, false, 1, 0, '', '050-555-0150'),
  small('c8', 'person', tr('שחף רגב'), '1055', [hold('h1', ROOM(304), FLOOR(3), '2024-03-01')], 455.9, false, 1, 1, '', '050-555-0155'),
  small('c9', 'person', tr('עמוס פלג'), '1061', [], 212.35, true, 1, 0, '', '050-555-0161'),
  small('c10', 'person', tr('ליאת צור'), '1070', [hold('h1', FLAT(408), FLOOR(4), '2026-02-01')], 0, false, 1, 1, '', '050-555-0170'),
  small('c11', 'company', tr('גלריה מפרש'), '1072', [hold('h1', SHOP(15), GROUND, '2026-04-01')], 1310, false, 1, 0, '510000172', '050-555-0172'),
  small('c12', 'person', tr('בני גורן'), '1075', [hold('h1', FLAT(403), FLOOR(4), '2026-06-01')], 0, false, 1, 1, '', '050-555-0175'),
];

export const customerOf = (id: string, data: DataSet): Customer => (data === 'worst' ? worst : data === 'empty' ? empty : (CUSTOMERS.find((c) => c.id === id) ?? company));
export const customersOf = (data: DataSet): readonly Customer[] => (data === 'empty' ? [] : data === 'worst' ? [worst, empty, ...CUSTOMERS, ...CUSTOMERS.map((c, i) => ({ ...c, id: `z${i}`, number: String(2000 + i) }))] : CUSTOMERS);

// ------------------------------------------------------------------------------------------------ the building

/** A unit with the site's own word for its type. */
export interface TypedUnit extends TenantUnit {
  type: string;
}
export interface TypedFloor extends TenantFloor {
  units: TypedUnit[];
}
const T = { flat: tr('דירה'), shop: tr('חנות'), room: tr('חדר'), office: tr('משרד'), store: tr('מחסן'), park: tr('חניה') };
const KIND: Record<keyof typeof T, TenantUnit['kind']> = { flat: 'apartment', shop: 'shop', room: 'apartment', office: 'office', store: 'storage', park: 'parking' };
const row = (floor: string, type: keyof typeof T, from: number, n: number, vacant: readonly number[] = []): TypedUnit[] =>
  Array.from({ length: n }, (_, i) => {
    const label = String(from + i);
    const free = vacant.includes(from + i);
    const cards = free ? 0 : ((from + i) % 3) + 1;
    return { id: `u${label}`, floor_id: floor, label, type: T[type], kind: free ? 'vacant' : KIND[type], entrance: '', sort_order: i, cards, state: free ? 'vacant' : 'occupied', revision: 1 };
  });

export const FLOORS: readonly TypedFloor[] = [
  { id: 'f5', name: FLOOR(5), level: 5, units: row('f5', 'office', 501, 6) },
  { id: 'f4', name: FLOOR(4), level: 4, units: row('f4', 'flat', 401, 12, [407]) },
  { id: 'f3', name: FLOOR(3), level: 3, units: row('f3', 'room', 301, 8, [306]) },
  { id: 'f0', name: GROUND, level: 0, units: row('f0', 'shop', 11, 5, [11]) },
  { id: 'f-1', name: tr('מרתף'), level: -1, units: [...row('f-1', 'store', 1, 4), ...row('f-1', 'park', 21, 4)] },
];
export const unitById = (id: string): TypedUnit | undefined => FLOORS.flatMap((f) => f.units).find((u) => u.id === id);
export const floorOf = (id: string): TypedFloor | undefined => FLOORS.find((f) => f.units.some((u) => u.id === id));
/** "apartment 412", "shop 12", "room 304": the unit's own type and number. */
export const unitName = (u: Pick<TypedUnit, 'type' | 'label'>): string => tr('{type} {n}', { type: u.type, n: u.label });
/** The meter's own name on the site: its floor and its unit, as the installer wrote it. */
export const meterName = (u: TypedUnit): string => `${floorOf(u.id)?.name ?? ''} ${unitName(u)}`;

/** How the people of a unit are reached (the building picture of the residents screen). */
export const REACH: ReadonlyMap<string, TenantsResidentsUnit> = new Map(
  FLOORS.flatMap((f) => f.units).map((u, i) => [u.id, { id: u.id, cards: u.cards, phones: u.cards, former: 0, reach: !u.cards ? 'empty' : i % 5 === 3 ? 'none' : i % 3 === 1 ? 'wa' : 'app' }]),
);

/** The customer of a unit today, and who was there before. */
export interface UnitCustomer {
  customer: Customer | null;
  before: { name: string; from: string; until: string }[];
}
export function unitCustomer(id: string, data: DataSet): UnitCustomer {
  const u = unitById(id);
  if (!u || u.kind === 'vacant' || data === 'empty') return { customer: null, before: [{ name: tr('משפחת אילן'), from: '2022-07-01', until: '2026-11-30' }] };
  if (data === 'worst') return { customer: worst, before: [{ name: worst.name, from: '2019-07-15', until: '2020-12-31' }] };
  if (u.floor_id === 'f5') return { customer: company, before: [] };
  const own = CUSTOMERS.find((c) => c.holdings.some((h) => h.what === unitName(u)));
  return { customer: own ?? renter, before: own === renter || !own ? [{ name: tr('דנה לוי'), from: '2022-06-01', until: '2026-02-28' }] : [] };
}

// ------------------------------------------------------------------------------------------------ the first matching

export interface Proposal {
  id: string;
  customer: { name: string; number: string; kind: Customer['kind'] };
  /** '' : nobody was found. */
  person: string;
  unit: string;
  from: string;
  reasons: readonly Reason[];
  /** Somebody else lived in the unit before: his bills stay his. */
  before: string;
  bills: number;
}
const pair = (id: string, kind: Customer['kind'], name: string, number: string, who: string, where: string, from: string, reasons: readonly Reason[], before = '', bills = 12): Proposal => ({ id, customer: { name, number, kind }, person: who, unit: where, from, reasons, before, bills });

const PROPOSALS: readonly Proposal[] = [
  pair('m1', 'person', tr('נועה ברקת'), '1067', tr('נועה ברקת'), `${FLAT(412)}, ${PARK(23)}`, '2026-03-01', ['phone', 'name', 'unit'], tr('דנה לוי'), 9),
  pair('m2', 'company', tr('ענבר-גלים דפוס בע״מ'), '1042', tr('ענבר גל'), `${FLOOR(5)}, ${STORE(4)}, ${PARK(21)}`, '2024-03-01', ['tax', 'phone', 'unit'], '', 33),
  pair('m3', 'person', tr('דוד שרון'), '1019', tr('דוד שרון'), `${FLAT(405)} · ${FLOOR(4)}`, '2021-08-01', ['phone', 'name']),
  pair('m4', 'company', tr('מרפאת אורן'), '1031', tr('ד״ר אורן מזרחי'), `${SHOP(13)}, ${STORE(2)}`, '2023-02-01', ['tax', 'unit']),
  pair('m5', 'person', tr('שחף רגב'), '1055', tr('שחף רגב'), `${ROOM(304)} · ${FLOOR(3)}`, '2024-03-01', ['phone', 'unit']),
  pair('m6', 'person', tr('ליאת צור'), '1070', tr('ליאת צור'), `${FLAT(408)} · ${FLOOR(4)}`, '2026-02-01', ['name', 'unit'], tr('משפחת כרמי'), 9),
  pair('m7', 'person', tr('בני גורן'), '1075', tr('בנימין גורן'), `${FLAT(403)} · ${FLOOR(4)}`, '2026-06-01', ['phone', 'unit'], '', 6),
  pair('m8', 'person', tr('רות אלמוג'), '1050', tr('רותי אלמוג'), `${FLAT(401)} · ${FLOOR(4)}`, '2024-01-01', ['unit']),
  pair('m9', 'company', tr('קפה הדקל'), '1008', tr('אמיר דקל'), `${SHOP(12)} · ${GROUND}`, '2022-05-01', ['unit']),
  pair('m10', 'company', tr('גלריה מפרש'), '1072', tr('יעל מפרש'), `${SHOP(15)} · ${GROUND}`, '2026-04-01', ['phone']),
  pair('m11', 'company', tr('חברת האנטנות'), '1033', '', '', '', []),
  pair('m12', 'person', tr('עמוס פלג'), '1061', '', '', '', []),
];
export function proposalsOf(data: DataSet): readonly Proposal[] {
  if (data === 'empty') return [];
  if (data === 'demo') return PROPOSALS;
  const long = pair('w1', 'company', worst.name, worst.number, worst.contacts[0]?.name ?? '', FLOOR(11), '2019-07-15', ['tax', 'phone', 'name', 'unit'], worst.name, 1284);
  return [long, ...Array.from({ length: 11 }, (_, k) => PROPOSALS.map((p) => ({ ...p, id: `${p.id}-${k}`, customer: { ...p.customer, number: String(Number(p.customer.number) + k * 100) } }))).flat()];
}
