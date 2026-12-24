import { namesOf } from '../src/customer-card/unit-names';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUSTOMERS, FLOORS, TODAY, customerOf, floorsOf, metersOf, peopleIn, peopleOf, placeIcon, proposalsOf, reachOf, unitById, unitCustomer, unitName } from '../src/customer-card/fixtures';
import { askedOf, billsInOrder, lastDay, billsSeenBy, holdingsInOrder, isRunning, isSure, lastUse, phoneDigits, plainName, sameCustomers, toPay, useSeenBy, type Bill } from '../src/customer-card/model';
import { reachText, taxText, whereText } from '../src/customer-card/words';
import { ICON_PATHS } from '../src/components/icon-paths';
import { treePageOf, treeRows } from '../src/tenants/residents-logic';
import { CUSTOMER_CARD_PARTS, CUSTOMER_MATCH_GROUPS, CUSTOMER_PLACE_VIEWS, LOCKED_TABS, TAB_SECTIONS, applyTabsConfig, configureTabs, sectionIdOf, tabStyleOf } from '../src/shell/nav';
import { applyCustomers } from '../src/customer-card/switch';
import { ApiError } from '../src/api/client';
import type { AccountOffer, CustomerSame } from '../src/api/generated/wire-customer-doors';
import { accountsOf, savingCustomer } from '../src/customer-card/doors';
import { meterHref, meterUseHref } from '../src/customer-card/routes';

// CUSTOMER-CARD-2780 (mockup): the rules of the customer card. No page of the app is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-customer-card-2780.spec.ts --workers=1

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const bill = (id: string, from: string, to: string, amount = 100, state: Bill['state'] = 'open', due = '2027-01-15'): Bill => ({ id, utility: 'power', number: id, from, to, due, amount, state });

test('a meter is asked only for the days on which it counted for the customer', () => {
  const zone = 'Asia/Jerusalem';
  const now = new Date('2026-12-22T10:00:00Z');
  const asked = (m: { from?: string; until?: string }, days: number) => {
    const r = askedOf(m, days, now, zone);
    return [r.from.toISOString(), r.to.toISOString()];
  };
  expect(asked({}, 1), 'without days of his own: the last day until now').toEqual(['2026-12-21T10:00:00.000Z', now.toISOString()]);
  expect(asked({ from: '2022-06-01', until: '2026-02-28' }, 1), 'whoever left: his last day, to its midnight where the building is').toEqual(['2026-02-27T22:00:00.000Z', '2026-02-28T22:00:00.000Z']);
  expect(asked({ from: '2026-03-01' }, 365), 'and whoever came after him starts at that same midnight').toEqual(['2026-02-28T22:00:00.000Z', now.toISOString()]);
  expect(asked({ from: '2026-06-10', until: '2026-07-04' }, 365), 'both ends in summer time').toEqual(['2026-06-09T21:00:00.000Z', '2026-07-04T21:00:00.000Z']);
  expect(asked({ from: '2026-03-01', until: '2027-01-31' }, 1)[1], 'a last day still to come is not asked ahead of time').toBe(now.toISOString());
  expect(asked({ from: '2027-01-01' }, 30), 'before his first day there is nothing to ask').toEqual([now.toISOString(), now.toISOString()]);
});

test('a customer has a last day only when he left every place he had', () => {
  const h = (from: string, until: string | null) => ({ id: from, type: 'apartment', place: 'u', what: '', from, until }) as unknown as Parameters<typeof lastDay>[0][number];
  expect(lastDay([h('2022-06-01', '2026-02-28'), h('2023-01-01', '2024-01-31')], TODAY)).toBe('2026-02-28');
  expect(lastDay([h('2022-06-01', '2026-02-28'), h('2026-03-01', null)], TODAY), 'he moved to another place').toBe('');
  expect(lastDay([h('2022-06-01', TODAY)], TODAY), 'his last day is still his').toBe('');
  expect(lastDay([], TODAY), 'a customer without a unit did not leave one').toBe('');
});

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

test('the building, the tree, the card and the matching tell one story: who is where comes from the customers alone', () => {
  const units = FLOORS.flatMap((f) => f.units);
  expect(new Set(units.map((u) => u.id)).size).toBe(units.length);
  for (const u of units) {
    const { customer: c } = unitCustomer(u.id, 'demo');
    const seen = reachOf('demo').get(u.id);
    expect(u.kind === 'vacant', `${u.id}: empty in the picture only when nobody is in it`).toBe(!c);
    const people = peopleOf(u.id, 'demo');
    expect([u.cards, seen?.cards], `${u.id}: the tree, the picture and the panel count the same people`).toEqual([people.length, people.length]);
    expect(people.every((p) => c?.contacts.some((x) => x.id === p.id && x.name === p.name)), `${u.id}: his people and nobody else`).toBe(true);
    expect(seen?.reach === 'empty', u.id).toBe(!people.length);
    expect(seen?.reach === 'none', `${u.id}: dashed only when nobody there has a phone or the app`).toBe(!!people.length && people.every((p) => !p.app && !p.phone));
    const owners = CUSTOMERS.filter((x) => x.holdings.some((h) => isRunning(h, TODAY) && (h.place === u.id || h.place === u.floor_id)));
    expect(owners.length, `${u.id}: two customers in one unit`).toBeLessThan(2);
  }
  for (const c of CUSTOMERS) for (const h of c.holdings) {
    const floor = FLOORS.find((f) => f.id === h.place);
    expect(floor?.name ?? unitName(unitById(h.place) ?? { type: '', label: '' }), `${c.number}: what he holds is in the building`).toBe(h.what);
    const inside = floor ? floor.units.map((u) => u.id) : [h.place];
    for (const id of inside) {
      if (isRunning(h, TODAY)) expect(unitCustomer(id, 'demo').customer?.number, `${id} belongs to ${c.number}`).toBe(c.number);
      else expect(unitCustomer(id, 'demo').before.some((b) => b.name === c.name && b.until === h.until), `${id} remembers ${c.number}`).toBe(true);
    }
  }
  for (const id of ['u501', 'u412']) expect(reachOf('demo').get(id)?.reach).toBe('app');
  expect([reachOf('demo').get('u14')?.reach, unitCustomer('u14', 'demo').customer]).toEqual(['empty', null]);
  expect(new Set([...reachOf('demo').values()].map((r) => r.reach)).size, 'the legend has nothing the picture lacks').toBe(4);
  expect(floorsOf('empty').flatMap((f) => f.units).every((u) => u.kind === 'vacant' && !u.cards)).toBe(true);
  expect(metersOf(customerOf('c1', 'demo')).length).toBe(8);
  for (const p of proposalsOf('demo')) {
    const c = CUSTOMERS.find((x) => x.number === p.customer.number);
    const now = c?.holdings.filter((h) => isRunning(h, TODAY)) ?? [];
    expect([p.customer.name, p.from, p.before], p.id).toEqual([c?.name, now[0]?.from ?? '', unitCustomer(now[0]?.place ?? '', 'demo').before[0]?.name ?? '']);
    for (const h of now) expect(p.unit).toContain(h.what);
  }
});

test('the floors follow one another, and each person has one home: by unit, by floor and in all the count is the same', () => {
  const levels = FLOORS.map((f) => f.level);
  expect(levels).toEqual(Array.from({ length: levels.length }, (_, i) => (levels[0] ?? 0) - i));
  const five = FLOORS.find((f) => f.id === 'f5')?.units ?? [];
  expect(peopleIn(five, 'demo')).toBe(customerOf('c1', 'demo').contacts.length);
  const all = FLOORS.flatMap((f) => f.units);
  expect(all.flatMap((u) => peopleOf(u.id, 'demo')).length).toBe(new Set(all.flatMap((u) => { const c = unitCustomer(u.id, 'demo').customer; return c ? c.contacts.map((p) => `${c.id}/${p.id}`) : []; })).size);
});

test('every unit of a long floor is on one of the pages of the tree', () => {
  const input = { buildingId: 'b', buildingName: '', structure: { floors: [...FLOORS] }, reach: reachOf('demo'), people: { floors: new Map<string, number>(), building: 0 }, openFloor: 'f4', selectedUnit: 'u412', perPage: 9, unitName: unitName as never, floorName: (f: { name: string }) => f.name };
  const first = treeRows({ ...input, page: 1 });
  const all = Array.from({ length: first.pages }, (_, i) => treeRows({ ...input, page: i + 1 }).rows.filter((r) => r.kind === 'area').map((r) => r.id)).flat();
  expect(all).toEqual(Array.from({ length: 12 }, (_, i) => `u:u${401 + i}`));
  expect(treeRows({ ...input, page: treePageOf(input) }).rows.some((r) => r.id === 'u:u412')).toBe(true);
});

test('a private identity number is not on the card; the number of a business is', () => {
  expect(taxText(customerOf('c1', 'demo'))).toContain('510000142');
  expect(customerOf('c2', 'demo').taxId).not.toBe('');
  expect(taxText(customerOf('c2', 'demo'))).toBe('');
});

test('a place has the icon of its type, and a person the words of the legend', () => {
  const icons = [...FLOORS.flatMap((f) => f.units.map((u) => u.typeKey)), 'floor'].map(placeIcon);
  expect(new Set(icons).size).toBe(7);
  for (const i of icons) expect(Object.keys(ICON_PATHS)).toContain(i);
  expect([{ app: true, phone: '1' }, { app: false, phone: '1' }, { app: false, phone: '' }].map(reachText)).toEqual(['באפליקציה', 'וואטסאפ בלבד', 'ללא ערוץ קשר']);
});

test('the rows inside the customer screens are set where every tab row is: order, hiding and look', () => {
  const rows = { 'customers.card': CUSTOMER_CARD_PARTS, 'customers.match': CUSTOMER_MATCH_GROUPS, 'customers.place': CUSTOMER_PLACE_VIEWS };
  const listed = () => TAB_SECTIONS.filter((s) => s.id.startsWith('customers.') && s.available?.()).map((s) => s.id);
  expect(listed(), 'not in the editor while the customer card is off').toEqual([]);
  applyCustomers(true);
  try {
    expect(listed()).toEqual(Object.keys(rows));
    for (const [id, items] of Object.entries(rows)) {
      expect(sectionIdOf(items)).toBe(id);
      expect(TAB_SECTIONS.find((s) => s.id === id)?.tabs().map((t) => t.id)).toEqual(items.map((t) => t.id));
      expect(tabStyleOf(id)).toBe('underline-compact');
    }
    applyTabsConfig({ 'ui.tabs': { 'customers.match': { order: ['look', 'sure'], hidden: ['none'], style: 'pill' }, 'customers.place': { order: [], hidden: ['building', 'unit'] } } });
    expect(configureTabs('customers.match', CUSTOMER_MATCH_GROUPS).map((t) => t.id)).toEqual(['look', 'sure']);
    expect(tabStyleOf('customers.match')).toBe('pill');
    expect(configureTabs('customers.place', CUSTOMER_PLACE_VIEWS).map((t) => t.id), 'a phone shows one of the two, so neither is hidden').toEqual(LOCKED_TABS['customers.place']);
  } finally {
    applyTabsConfig({});
    applyCustomers(false);
  }
});

test('no part of the customer card is chosen by a fixed segment: what is left picks a value', () => {
  const labels = ['card-view', 'match-view', 'place-view', 'accounts-view', 'list-view', 'create-dialog', 'same-dialog'].flatMap((f) => [...readFileSync(path.join(SRC, `customer-card/${f}.ts`), 'utf8').matchAll(/<sw-segmented[^>]*? label=\$\{tr\('([^']+)'\)\}/g)].map((m) => m[1]));
  expect(labels.sort()).toEqual(['איפה הלקוח', 'חשמל או מים', 'לקוחות דומים', 'סוג הלקוח', 'סינון']);
});

test('the mockup is fetched only when its address is opened, and the menu does not name it', () => {
  const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
  expect(read('shell/lazy-screens.ts')).toContain("'customer-card-mockup': () => import('../customer-card/customer-card-mockup')");
  const shell = read('shell/sw-app.ts').match(/^import[^\n]*customer-card[^\n]*/gm) ?? [];
  expect(shell.map((l) => /'([^']+)'/.exec(l)?.[1]), 'the shell carries the switch and nothing else of the card').toEqual(['../customer-card/switch']);
  expect(read('shell/nav.ts')).not.toContain('customer-card-mockup');
  expect(read('shell/nav.ts')).not.toContain('mockup/customer-card');
  expect(read('screens/system-index.ts')).not.toContain('customer-card');
});

test('the customer of each unit by name: one unit, a whole floor, and several customers of one unit', () => {
  const place = (unit_id: string | null, floor_id: string | null) => ({ unit_id, floor_id, label: null, kind: null, unit_name: null, floor_name: null, building_name: null });
  const row = (id: string, name: string, ...places: ReturnType<typeof place>[]) => ({ id, energy_customer_id: null, kind: 'person', name, places, bills: null });
  const names = namesOf([row('1', 'A', place('u1', null)), row('2', 'B', place(null, 'f2')), row('3', 'C', place('u3', null)), row('4', 'D')], { floors: [{ id: 'f1', units: [{ id: 'u1' }, { id: 'u2' }] }, { id: 'f2', units: [{ id: 'u3' }, { id: 'u4' }] }] });
  expect(names.get('u1')).toBe('A');
  expect(names.has('u2'), 'nobody there: the list keeps its general heading').toBe(false);
  expect(names.get('u4'), 'a whole floor is every unit of it').toBe('B');
  expect(names.get('u3'), 'the first, and how many more').toMatch(/^B.*1/);
});

const same = (id: string): CustomerSame => ({ id, energy_customer_id: null, card_id: null }) as unknown as CustomerSame;
const refusal = (...hits: CustomerSame[]) => new ApiError(409, { code: 'customer_same', user_message: '', retryable: false, correlation_id: 'c', details: { same: hits } } as unknown as ConstructorParameters<typeof ApiError>[1]);

test('"is it the same customer?" is asked before a second one is made, and closing it saves nothing', async () => {
  const sent: unknown[] = [];
  const save = (answers: unknown) => {
    sent.push(answers);
    if (sent.length === 1) return Promise.reject(refusal(same('c1')));
    if (sent.length === 2) return Promise.reject(refusal(same('c1'), same('c2')));
    return Promise.resolve('made');
  };
  expect(await savingCustomer({ name: 'x' }, save, () => Promise.resolve(''))).toBe('made');
  expect(sent, 'each "no" is remembered once').toEqual([undefined, { not_same: ['c1'] }, { not_same: ['c1', 'c2'] }]);

  sent.length = 0;
  expect(await savingCustomer({ name: 'x' }, save, () => Promise.resolve(null)), 'closed').toBeNull();
  expect(sent).toHaveLength(1);

  sent.length = 0;
  const yes = (answers: unknown) => { sent.push(answers); return sent.length === 1 ? Promise.reject(refusal(same('c1'))) : Promise.resolve('linked'); };
  expect(await savingCustomer({ name: 'x' }, yes, () => Promise.resolve('c1'))).toBe('linked');
  expect(sent[1]).toMatchObject({ same_as: 'c1' });

  const other = new ApiError(409, { code: 'customer_unit_held', user_message: '', retryable: false, correlation_id: 'c' } as unknown as ConstructorParameters<typeof ApiError>[1]);
  await expect(savingCustomer({ name: 'x' }, () => Promise.reject(other), () => Promise.resolve('')), 'any other refusal is shown, not asked about').rejects.toBe(other);
});

test('an account is opened only for a medium that was chosen, has a free meter and has a tariff', () => {
  const offer = (medium: 'electricity' | 'water', meters: string[], tariff: string | null) =>
    ({ medium, tariff_id: tariff, tariffs: [], left_out: [], meters: meters.map((id) => ({ id, name: id, unit_id: null, value: null, read_at: null })) }) as unknown as AccountOffer;
  const offers = [offer('electricity', ['m1', 'm2'], 't1'), offer('water', ['w1'], null)];
  expect(accountsOf(offers, new Set(['electricity', 'water']), {}, 'floor 5')).toEqual([{ medium: 'electricity', meter_ids: ['m1', 'm2'], tariff_id: 't1', name: 'floor 5' }]);
  expect(accountsOf(offers, new Set(['water']), { water: 't9' }, '')).toEqual([{ medium: 'water', meter_ids: ['w1'], tariff_id: 't9' }]);
  expect(accountsOf([offer('electricity', [], 't1')], new Set(['electricity']), {}, ''), 'no free meter').toEqual([]);
});

test('from a meter of the customer to its consumption, and back to him', () => {
  const power = { id: 'm5', utility: 'power' };
  const page = meterHref(power, 'e-c2');
  expect(page).toBe('#/infra/electricity/control?meter=m5&from=customer%3Ae-c2');
  expect(meterUseHref({ href: page, utility: 'power' })).toBe(`${page}&part=use`);
  expect(meterUseHref({ href: meterHref({ id: 'w1', utility: 'water' }), utility: 'water' }), 'water has its own page').toBe('#/infra/water/meters?meter=w1');
});
