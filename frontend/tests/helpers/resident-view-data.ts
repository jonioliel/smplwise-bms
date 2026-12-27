import type { Page, Route } from '@playwright/test';
import type { BillsNewNumber } from '../../src/api/resident-bills';
import type { ResidentBillRow, ResidentPlace, ResidentUsageKind } from '../../src/api/generated/wire-tenants-resident';
import type { CustomerResidentView, ResidentViewOne, ResidentViewPerson } from '../../src/customer-card/resident-view';
import { customerOf } from '../../src/customer-card/fixtures';
import type { Customer } from '../../src/customer-card/model';
import { cardWire, partsWire } from '../customer-card-wire';
import { SAID, newNumber } from './new-number-data';
import { nameOf } from './unit-types';

// CUSTOMER-CARD-RESIDENT-VIEW-2810: the server's answers about what the residents' app shows the people of a customer, by the contract
// (wire/customer_resident_view.py). Invented people only.
const NONE = { count: 0, first: null, last: null };
const between = (count: number, first: string, last: string) => (count ? { count, first, last } : NONE);

export const HOME: ResidentPlace = { id: 'u412', name: nameOf('apartment', '412'), kind: 'apartment' };
const month = (key: string) => ({ start: `${key}-01`, end: `${key}-${['02'].includes(key.slice(5)) ? '28' : ['04', '06', '09', '11'].includes(key.slice(5)) ? '30' : '31'}` });

export const appBill = (over: Partial<ResidentBillRow> & { id: string; month: string; kind?: 'electricity' | 'water'; total: string }): ResidentBillRow => {
  const { month: key, ...rest } = over;
  const kind = over.kind ?? 'electricity';
  return { kind, number: `${key}-1067${kind === 'water' ? 'W' : 'A'}`, places: [HOME], period: month(key), issued_on: `${key}-28`, due_on: '2027-01-15', quantity: '386.000', unit: kind === 'water' ? 'm3' : 'kwh', state: 'to_pay',
    corrected: null, receipt: null, received: null, received_on: null, credit: null, left: null, payment_cancelled: false, report: null, can_report: true, file: true, ...rest };
};
export const usageOf = (kind: 'electricity' | 'water', values: readonly (number | null)[], places: ResidentPlace[] = [HOME]): ResidentUsageKind => ({
  kind, places, unit: kind === 'water' ? 'm3' : 'kwh',
  months: values.map((v, i) => {
    const at = new Date(Date.UTC(2026, 10 - (values.length - 1 - i), 1));
    const key = `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, '0')}`;
    return { month: key, period: month(key), quantity: v === null ? null : v.toFixed(3), complete: v !== null };
  }),
});

export interface OneOfThem {
  id: string;
  name: string;
  role?: 'owner' | 'tenant' | 'business';
  channel?: 'app' | 'wa' | 'none';
  marked?: boolean;
  billsUntil?: string;
  left?: boolean;
  view: Partial<ResidentViewPerson>;
  one?: Partial<ResidentViewOne>;
}
const bills: readonly ResidentBillRow[] = [
  appBill({ id: 'b1', month: '2026-11', total: '287.30' }),
  appBill({ id: 'b2', month: '2026-11', kind: 'water', total: '88.40', state: 'paid', receipt: { paid_on: '2026-12-10', total: '88.40', name: 'נועה ברקת', means: 'transfer' }, can_report: false }),
  appBill({ id: 'b3', month: '2026-10', total: '301.75', state: 'paid', receipt: { paid_on: '2026-12-02', total: '301.75', name: 'נועה ברקת', means: 'app' }, can_report: false }),
];
const POWER = usageOf('electricity', [470, 390, 402, 560, 690, 720, 575, 405, 386]);
const WATER = usageOf('water', [11, 12, 12, 13, 14, 14, 12, 11, 11]);
const seen = (list: readonly ResidentBillRow[], since: string): ResidentViewOne['bills'] => ({ since, until: null, items: [...list], latest: { electricity: list.find((b) => b.kind === 'electricity')?.id ?? null, water: list.find((b) => b.kind === 'water')?.id ?? null }, more: false, unbilled: [] });

/** One family of a flat, one of each: whoever sees everything, a new number, whoever is not connected yet, the owner who is not marked, whoever left. */
export const FAMILY: readonly OneOfThem[] = [
  { id: 'c2-p1', name: 'נועה ברקת', channel: 'app', marked: true, view: { app: true, since: '2026-03-01', bills: between(3, '2026-10-01', '2026-11-30'), why: [] }, one: { bills: seen(bills, '2026-03-01'), usage: [POWER, WATER] } },
  { id: 'c2-p2', name: 'איתן ברקת', channel: 'app', marked: true,
    view: { app: true, since: '2026-11-01', bills: between(2, '2026-11-01', '2026-11-30'), waiting: between(1, '2026-10-01', '2026-10-31'), why: ['new_number'],
      new_number: newNumber({ card_id: 'c2-p2', changed_at: '2026-10-31T08:00:00Z', bills: { count: 1, first: '2026-10-01', last: '2026-10-31' } }) },
    one: { bills: seen(bills.slice(0, 2), '2026-11-01'), usage: [{ ...POWER, months: POWER.months.slice(-1) }, { ...WATER, months: WATER.months.slice(-1) }] } },
  { id: 'c2-p4', name: 'מאיה ברקת', channel: 'wa', marked: true, view: { since: '2026-03-01', bills: between(3, '2026-10-01', '2026-11-30'), why: ['no_app'] }, one: { bills: seen(bills, '2026-03-01'), usage: [POWER, WATER] } },
  { id: 'c2-p3', name: 'חיה דרורי', role: 'owner', channel: 'app', view: { app: true, with_mark: between(3, '2026-10-01', '2026-11-30'), why: ['not_marked'] } },
  { id: 'c2-p5', name: 'תמיר ברקת', channel: 'none', left: true, view: { why: ['left'] } },
];

/** CUSTOMER-RESIDENT-VIEW-2830: who came inside a day, with a bill of a part of a month, one that was corrected after its payment and one with nothing to pay. */
export const MOVED_IN: OneOfThem = { id: 'c2-p6', name: 'ליאור ברקת', channel: 'app', marked: true, view: { app: true, since: '2026-09-12', bills: between(3, '2026-09-12', '2026-11-30'), why: [] },
  one: { bills: seen([
    appBill({ id: 'm1', month: '2026-11', total: '0.00' }),
    appBill({ id: 'm2', month: '2026-10', total: '289.35', state: 'corrected_after_payment', due_on: null, can_report: false, corrected: { number: '2026-10-1067A', paid_total: '301.75', paid_on: '2026-12-02', difference: '-12.40', settles: null } }),
    appBill({ id: 'm3', month: '2026-09', total: '142.10', period: { start: '2026-09-12', end: '2026-09-30', start_time: '14:30' } }),
  ], '2026-09-12'), usage: [usageOf('electricity', [212, 402, 0])] } };

/** BILL-CORRECTION-PAID-2810, the other choice of the setting: the corrected bill is one to pay, and the server's sentence stays on it once it was paid. */
const ONLY_THE_DIFFERENCE = { number: '2026-11-1067A', paid_total: '310.00', paid_on: '2026-12-09', difference: '-9.00',
  settles: { he: 'החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להחזר 9.00 ש״ח.', en: 'The previous bill was already paid, so only the difference is settled: refund ₪9.00.', ar: 'الفاتورة السابقة مدفوعة', ru: 'Предыдущий счёт уже оплачен' } };
export const SETTLED: OneOfThem = { ...MOVED_IN, id: 'c2-p7', name: 'נועם ברקת', view: { ...MOVED_IN.view, bills: between(2, '2026-10-01', '2026-11-30') },
  one: { bills: seen([
    appBill({ id: 's1', month: '2026-11', total: '301.00', corrected: ONLY_THE_DIFFERENCE }),
    appBill({ id: 's2', month: '2026-10', total: '301.00', state: 'paid', can_report: false, corrected: ONLY_THE_DIFFERENCE, receipt: { paid_on: '2026-12-12', total: '301.00', name: 'ברקת', means: null } }),
  ], '2026-09-12'), usage: [usageOf('electricity', [212, 402, 396])] } };

/** RESIDENT-VIEW-SUMS-2830: one bill for each thing that can happen to its money. */
export const SUMS: OneOfThem = { ...MOVED_IN, id: 'c2-p8', name: 'יעל ברקת', view: { ...MOVED_IN.view, bills: between(5, '2026-07-01', '2026-11-30') },
  one: { bills: seen([
    appBill({ id: 'q1', month: '2026-11', total: '424.80', credit: '10.00', left: '414.80' }),
    appBill({ id: 'q2', month: '2026-10', total: '100.00', received: '40.00', received_on: '2026-12-09', left: '60.00' }),
    appBill({ id: 'q3', month: '2026-09', total: '100.00', received: '0.00', left: '100.00', payment_cancelled: true }),
    appBill({ id: 'q4', month: '2026-08', total: '90.00', state: 'corrected_after_payment', due_on: null, can_report: false, corrected: { number: '2026-08-1067A', paid_total: '110.00', paid_on: '2026-12-09', difference: '-20.00', settles: null } }),
    appBill({ id: 'q5', month: '2026-07', total: '100.00', left: '100.00' }),
  ], '2026-07-01'), usage: [usageOf('electricity', [212, 402, 396])] } };

export const personView = (p: OneOfThem): ResidentViewPerson => ({ card_id: p.id, app: false, starts_on: null, since: null, until: null, bills: NONE, with_mark: null, waiting: NONE, opens_on: null, why: [], new_number: null, ...p.view });
export const cardView = (people: readonly OneOfThem[], over: Partial<CustomerResidentView> = {}): CustomerResidentView =>
  ({ customer_id: 'c2', kinds: ['electricity', 'water'], without: [], app_on: true, issued: 3, people: people.map(personView), elsewhere: false, hidden: [], ...over });
const oneView = (p: OneOfThem): ResidentViewOne => ({ card_id: p.id, kinds: ['electricity', 'water'], without: [], other_customer: false, usage_kinds: ['electricity', 'water'], bills: null, usage: [], ...p.one });

export interface ViewServer {
  /** What was asked, in order: `card`, `one <card>`, `number <card>` (a request of one row by itself), `confirm <card>`, `withdraw <card>`. */
  calls: string[];
  people: OneOfThem[];
  card: CustomerResidentView;
  /** The status of the next answers about the whole card, or about one person. */
  refuse?: { status: number; only?: 'card' | 'one' };
  /** Somebody else gave the word first: the next one is refused, and the card is already as after it. */
  moved?: boolean;
}
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const problem = (status: number) => ({ code: status === 403 ? 'forbidden' : status === 404 ? 'not_found' : 'internal', user_message: status < 500 ? 'אין גישה' : 'השרת לא ענה', retryable: status >= 500, correlation_id: '', details: {} });

/** The customer `c2` with these people, and every route about what they see. Registered after the page's own server, so it answers first. */
export async function serveView(page: Page, people: readonly OneOfThem[] = FAMILY, over: Partial<CustomerResidentView> = {}, customer: Partial<Customer> = {}): Promise<ViewServer> {
  const s: ViewServer = { calls: [], people: people.map((p) => ({ ...p })), card: cardView(people, over) };
  const c: Customer = { ...customerOf('c2', 'demo'), ...customer };
  const base = cardWire(c);
  await page.route('**/api/v1/customers/c2', (route) => (route.request().method() === 'GET' ? json(route, { ...base, contacts: s.people.map((p) => ({ card_id: p.id, name: p.name, role: p.role ?? 'tenant', unit_id: 'u412', left: !!p.left, sees_bills: !!p.marked, bills_until: p.billsUntil ?? null })) }) : route.fallback()));
  await page.route('**/api/v1/customers/c2/parts', (route) => json(route, { ...partsWire(c), people: s.people.map((p) => ({ card_id: p.id, channel: p.channel ?? 'none' })) }));
  await page.route('**/api/v1/customers/c2/resident-view**', (route) => {
    const id = /resident-view\/([^/?]+)/.exec(new URL(route.request().url()).pathname)?.[1];
    s.calls.push(id ? `one ${id}` : 'card');
    const no = s.refuse;
    if (no && (no.only ?? (id ? 'one' : 'card')) === (id ? 'one' : 'card')) return json(route, problem(no.status), no.status);
    const p = s.people.find((x) => x.id === id);
    return id ? json(route, p ? oneView(p) : problem(404), p ? 200 : 404) : json(route, s.card);
  });
  await page.route('**/api/v1/resident-bills/new-number/**', (route) => {
    const [, id = '', what] = /new-number\/([^/]+)(?:\/(\w+))?$/.exec(new URL(route.request().url()).pathname) ?? [];
    s.calls.push(`${what ?? 'number'} ${id}`);
    const p = s.card.people.find((x) => x.card_id === id);
    const n = p?.new_number;
    if (!p || !n) return json(route, problem(404), 404);
    const now: BillsNewNumber = !what ? n : { ...n, revision: n.revision + 1, ...(what === 'confirm' ? SAID : { state: 'withdrawn', said_at: null, may_confirm: true, may_withdraw: false }) };
    p.new_number = now;
    if (what) { // the word opens the days before the number, or closes them again
      const opens = what === 'confirm';
      const all = between(3, '2026-10-01', '2026-11-30');
      Object.assign(p, opens ? { bills: all, waiting: NONE, why: p.why.filter((w) => w !== 'new_number'), since: '2026-03-01' } : { bills: between(2, '2026-11-01', '2026-11-30'), waiting: n.bills, why: ['new_number'], since: '2026-11-01' });
      const him = s.people.find((x) => x.id === id);
      if (him) him.one = { ...him.one, bills: seen(opens ? bills : bills.slice(0, 2), opens ? '2026-03-01' : '2026-11-01'), usage: opens ? [POWER, WATER] : (him.one?.usage ?? []) };
    }
    if (what && s.moved) {
      s.moved = false;
      return json(route, { ...problem(409), code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' }, 409);
    }
    return json(route, now);
  });
  return s;
}
