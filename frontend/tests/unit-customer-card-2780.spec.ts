import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUSTOMERS, FLOORS, customerOf, proposalsOf, unitCustomer, unitName } from '../src/customer-card/fixtures';
import { billsInOrder, billsSeenBy, holdingsInOrder, isSure, lastUse, phoneDigits, plainName, sameCustomers, toPay, useSeenBy, type Bill } from '../src/customer-card/model';
import { whereText } from '../src/customer-card/words';

// CUSTOMER-CARD-2780 (mockup): the rules of the customer card. No page of the app is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-customer-card-2780.spec.ts --workers=1

const bill = (id: string, from: string, to: string, amount = 100, state: Bill['state'] = 'open', due = '2027-01-15'): Bill => ({ id, utility: 'power', number: id, from, to, due, amount, state });

test('a new resident never sees a bill of whoever was there before', () => {
  const bills = [bill('old', '2026-01-01', '2026-01-31'), bill('across', '2026-02-15', '2026-03-14'), bill('first', '2026-03-01', '2026-03-31'), bill('last', '2026-11-01', '2026-11-30')];
  expect(billsSeenBy(bills, { from: '2026-03-01', until: null }).map((b) => b.id), 'a bill that started before the move belongs to the one before').toEqual(['first', 'last']);
  expect(billsSeenBy(bills, { from: '2026-01-01', until: '2026-02-28' }).map((b) => b.id), 'and the one who left sees nothing after his last day').toEqual(['old']);
  const use = [{ month: '2026-02', value: 1 }, { month: '2026-03', value: 2 }, { month: '2026-04', value: 3 }];
  expect(useSeenBy(use, { from: '2026-03-01', until: null }).map((m) => m.month)).toEqual(['2026-03', '2026-04']);
  expect(useSeenBy(use, { from: '2026-02-15', until: null }).map((m) => m.month), 'a month he was there for a part of is not shown').toEqual(['2026-03', '2026-04']);
});

test('the resident of the sample sees only bills from the day he moved in', () => {
  const renter = customerOf('c2', 'demo');
  const from = renter.holdings[0]?.from ?? '';
  for (const b of billsSeenBy(renter.bills, { from, until: null })) expect(b.from >= from).toBe(true);
  expect(renter.power.filter((m) => m.value !== null && `${m.month}-01` < from), 'no reading of the time before him is on his card').toEqual([]);
  expect(unitCustomer('u412', 'demo').before[0]?.until ?? '').toBe('2026-02-28');
});

test('money is added in cents and what waits comes first', () => {
  expect(toPay([bill('a', '', '', 0.1), bill('b', '', '', 0.2), bill('c', '', '', 9, 'paid')])).toBe(0.3);
  const list = [bill('paid', '2026-10-01', '2026-10-31', 1, 'paid'), bill('later', '2026-11-01', '2026-11-30', 1, 'open', '2027-01-15'), bill('late', '2026-10-01', '2026-12-31', 1, 'late', '2026-12-10')];
  expect(billsInOrder(list).map((b) => b.id)).toEqual(['late', 'later', 'paid']);
});

test('what is held today comes before what ended', () => {
  const c = customerOf('c1', 'demo');
  const order = holdingsInOrder(c.holdings, '2026-12-22');
  expect(order.at(-1)?.until).toBe('2024-02-29');
  expect(order[0]?.until).toBeNull();
});

test('the last reading is compared with the same month a year before, and never with an invented number', () => {
  expect(lastUse([{ month: '2025-11', value: 200 }, { month: '2026-11', value: 150 }])).toEqual({ month: '2026-11', value: 150, change: -25 });
  expect(lastUse([{ month: '2026-10', value: 200 }, { month: '2026-11', value: null }])).toEqual({ month: '2026-10', value: 200, change: null });
  expect(lastUse([])).toBeNull();
});

test('one customer is recognised by phone, tax number or name, however they were typed', () => {
  expect(phoneDigits('+972-50-555-0142')).toBe(phoneDigits('050 5550142'));
  expect(plainName('ענבר-גלים דפוס בע"מ')).toBe(plainName('ענבר גלים דפוס'));
  const known = [
    { id: 'a', name: 'ענבר-גלים דפוס בע״מ', phone: '050-555-0142', taxId: '510000142' },
    { id: 'b', name: 'דוד שרון', phone: '050-555-0142', taxId: '' },
    { id: 'c', name: 'רות אלמוג', phone: '', taxId: '' },
  ];
  expect(sameCustomers({ name: 'ענבר גלים דפוס', phone: '+972505550142', taxId: '51-0000142' }, known).map((h) => [h.customer.id, h.reasons])).toEqual([['a', ['tax', 'phone', 'name']], ['b', ['phone']]]);
  expect(sameCustomers({ name: '', phone: '', taxId: '' }, known), 'an empty field is equal to nothing').toEqual([]);
});

test('one equal fact is something to look at; two are sure; nobody is linked by a name alone', () => {
  expect(isSure(['name'])).toBe(false);
  expect(isSure(['phone'])).toBe(false);
  expect(isSure(['phone', 'unit'])).toBe(true);
  expect(isSure(['tax'])).toBe(true);
  expect(isSure([])).toBe(false);
  expect(proposalsOf('demo').some((p) => p.person && !isSure(p.reasons))).toBe(true);
});

test('a place is named by its own type and number, and a customer of several types shows them all', () => {
  const types = new Set(FLOORS.flatMap((f) => f.units).map((u) => u.type));
  expect(types.size).toBeGreaterThanOrEqual(5);
  const all = FLOORS.flatMap((f) => f.units.map(unitName));
  for (const name of ['דירה 412', 'חנות 12', 'חדר 304', 'משרד 501', 'מחסן 4', 'חניה 21']) expect(all).toContain(name);
  const company = CUSTOMERS[0];
  expect(whereText((company?.holdings ?? []).filter((h) => !h.until))).toBe('קומה 5, מחסן 4, חניה 21');
  expect(whereText([])).toBe('לא משויך ליחידה');
});

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
test('the mockup is fetched only when its address is opened, and the menu does not name it', () => {
  const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
  expect(read('shell/lazy-screens.ts')).toContain("'customer-card-mockup': () => import('../customer-card/customer-card-mockup')");
  expect(read('shell/sw-app.ts')).not.toMatch(/import[^\n]*customer-card/);
  expect(read('shell/nav.ts')).not.toContain('customer-card');
  expect(read('screens/system-index.ts')).not.toContain('customer-card');
});
