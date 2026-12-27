import { expect, test } from '@playwright/test';
import type { CustomerHolding } from '../src/api/generated/wire-customers';
import type { TurnoverPreview } from '../src/api/generated/wire-customer-turnover';
import {
  askOf, changed, choosesAccounts, chosenAccounts, emptyDays, fixOfBlocker, freshChoice, hasLeft, idsOfSame, mayApprove, missingOf, pageOf, problemsOf, saidStart, stayOf, textsOf, turnoverOf, withAccount, withLeaving, type Choice,
} from '../src/customer-card/turnover-logic';
import { demoTurnovers } from '../src/customer-card/turnover-demo';
import { nameOf } from './helpers/unit-types';
import { askExample, codesOf, previewExample, saveExample, turnoverExample, undoneExample } from './customer-turnover-contract';

// CUSTOMER-TURNOVER-UI-2780: the rules of the turnover screen against the server's contract. No page of the app is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-customer-turnover-2780.spec.ts --workers=1

const TODAY = '2026-12-22';
const choice = (more: Partial<Choice> = {}): Choice => ({ ...freshChoice(TODAY), name: 'דוגמה חדשה', ...more });
const stay = (id: string, more: Partial<CustomerHolding> = {}): CustomerHolding => ({
  id, unit_id: 'u-1', floor_id: null, label: '12', kind: 'apartment', unit_name: nameOf('apartment', '12'), floor_name: 'קומה 3', building_id: 'b-1', building_name: 'בניין לדוגמה', starts_on: '2026-01-01', ends_on: null, running: true, together: false, ...more,
});
const preview = (more: Partial<TurnoverPreview> = {}): TurnoverPreview => ({ ...previewExample(), ...more });

test('the form opens on yesterday and today, with no empty day between them', () => {
  const c = freshChoice(TODAY);
  expect([c.endsOn, c.startsOn, c.who]).toEqual(['2026-12-21', '2026-12-22', 'new']);
  expect(emptyDays(c)).toBeNull();
  expect(freshChoice('2026-03-01').endsOn).toBe('2026-02-28');
  expect(freshChoice(TODAY, '2026-12-10').endsOn, 'who left before keeps the known day').toBe('2026-12-10');
});

test('what another form already typed about who enters is there when the form opens', () => {
  const c = freshChoice(TODAY, null, { name: ' עומר דגן ', phone: '050-555-0186', startsOn: '2026-12-18', kind: 'company', taxId: ' 000000018 ', email: 'omer@mail.example' });
  expect([c.name, c.phone, c.kind, c.who]).toEqual(['עומר דגן', '050-555-0186', 'company', 'new']);
  expect([c.taxId, c.email]).toEqual(['000000018', 'omer@mail.example']);
  expect([c.endsOn, c.startsOn], 'the last day is the one before').toEqual(['2026-12-17', '2026-12-18']);
  expect(freshChoice(TODAY, '2026-12-10', { startsOn: '2026-12-18' }).endsOn, 'a day the server knows is not moved').toBe('2026-12-10');
  for (const start of [{}, { name: '', phone: '', startsOn: '' }, { startsOn: '18/12/2026' }]) expect(freshChoice(TODAY, null, start)).toEqual(freshChoice(TODAY));
  expect([saidStart(null), saidStart({ startsOn: '2026-12-18' })]).toEqual(['', '2026-12-18']);
});

test('the empty days are counted with both ends, over a month and over a clock change', () => {
  expect(emptyDays(choice({ endsOn: '2026-09-14', startsOn: '2026-09-16' }))).toEqual({ from: '2026-09-15', to: '2026-09-15', days: 1 });
  expect(emptyDays(choice({ endsOn: '2026-03-25', startsOn: '2026-04-02' }))).toEqual({ from: '2026-03-26', to: '2026-04-01', days: 7 });
  expect(emptyDays(choice({ who: 'none', startsOn: '2027-01-01' })), 'without a next customer there is nothing between').toBeNull();
});

test('the request is the one of the contract', () => {
  const asked = askOf(choice({ endsOn: '2026-09-14', startsOn: '2026-09-16', phone: ' 050-000-0102 ', contacts: ['card-2'] }), 'h-1', false);
  expect(asked).toEqual(askExample());
  const { plan, accept_missing: accept, client_request_id: id, ...rest } = saveExample();
  expect(rest, 'the save sends the same choices, with the plan').toEqual(asked);
  expect([typeof plan, typeof accept, typeof id]).toEqual(['string', 'boolean', 'string']);
});

test('only what was said is sent', () => {
  expect(askOf(choice({ who: 'none', endsOn: '2026-12-20' }), 'h', false)).toEqual({ holding_id: 'h', ends_on: '2026-12-20' });
  expect(askOf(choice({ who: 'known', customerId: 'c-2', name: 'left over', phone: '1' }), 'h', false).next, 'the details of a customer that exists are not touched').toEqual({ customer_id: 'c-2', contacts: [], resident: {} });
  expect('ends_on' in askOf(choice(), 'h', true), 'the last day of who left before is the server\'s').toBe(false);
  expect(askOf(choice({ billingId: 'e-9', notSame: ['c-3'] }), 'h', false).next).toEqual({ name: 'דוגמה חדשה', kind: 'person', contacts: [], resident: {}, energy_customer_id: 'e-9', not_same: ['c-3'] });
  const picked = askOf(choice({ accounts: [], leaving: ['card-1'] }), 'h', false);
  expect([picked.accounts, picked.leaving], 'an empty choice is a choice').toEqual([[], ['card-1']]);
});

test('what has to be filled in before the preview', () => {
  expect(problemsOf(choice())).toEqual([]);
  expect(problemsOf(choice({ name: '  ' }))).toEqual(['name']);
  expect(problemsOf(choice({ who: 'known' }))).toEqual(['customer']);
  expect(problemsOf(choice({ startsOn: '2026-12-21' })), 'the last day of one is not the first day of the other').toEqual(['order']);
  expect(problemsOf(choice({ endsOn: '', startsOn: '' }))).toEqual(['end', 'start']);
  expect(problemsOf(choice({ who: 'none', name: '', startsOn: '' }))).toEqual([]);
});

test('the dialog is about the stay of this unit only', () => {
  const list = [stay('old', { running: false, ends_on: '2024-01-31' }), stay('now'), stay('parking', { unit_id: 'u-9' }), stay('floor', { unit_id: null, floor_id: 'f-3' })];
  expect(stayOf(list, 'u-1')?.id).toBe('now');
  expect(stayOf(list, 'f-3')?.id).toBe('floor');
  expect(stayOf(list, 'u-404'), 'never another place instead').toBeNull();
  const gone = [stay('a', { running: false, ends_on: '2025-01-31' }), stay('b', { running: false, ends_on: '2026-12-10' })];
  expect(stayOf(gone, 'u-1')?.id).toBe('b');
  expect(hasLeft(gone[1] as CustomerHolding, TODAY)).toBe(true);
  expect(hasLeft(stay('x', { ends_on: '2026-12-31' }), TODAY), 'a stay that is to end later still runs').toBe(false);
});

test('every blocker of the contract has something to do about it, and an unknown one leads back to the choices', () => {
  const codes = codesOf('blockers');
  expect(codes).toEqual(expect.arrayContaining(['day_not_over', 'already_left', 'account_failed', 'customer_closed']));
  for (const code of codes) expect(fixOfBlocker(code), code).not.toBe('choice');
  for (const code of ['account_in_the_way', 'counted_twice']) expect(fixOfBlocker(code), code).toBe('account');
  for (const code of ['draft_after', 'correction_after']) expect(fixOfBlocker(code), code).toBe('draft');
  expect(fixOfBlocker('something_new_of_next_year')).toBe('choice');
});

test('what is missing is one line for each meter, with one manual reading', () => {
  const p = preview({ missing: [
    { code: 'no_opening_reading', text: 'א', medium: 'energy', account_id: 'a-1', meter_id: 'm-1' }, { code: 'not_reported', text: 'ב', medium: 'energy', account_id: 'a-1', meter_id: 'm-1' },
    { code: 'unbilled_before', text: 'ג', medium: 'energy', account_id: 'a-1' }, { code: 'something_new', text: 'ד' },
  ] });
  expect(missingOf(p).map((m) => [m.texts, m.manual?.path ?? null])).toEqual([[['א', 'ב'], '/energy/meters/m-1/manual-readings'], [['ג'], null], [['ד'], null]]);
  for (const code of codesOf('missing')) expect(missingOf(preview({ missing: [{ code, text: 'x' }] }))).toHaveLength(1);
});

test('a draft that waits for a person is opened from its sentence', () => {
  const p = preview({ missing: ['draft_waits', 'final_waits', 'final_failed', 'final_billed_days', 'final_payment_marked', 'final_part_measured', 'not_reported'].map((code) => ({ code, text: code, bill_id: 'b-1' })) });
  expect(missingOf(p).map((m) => [m.texts[0], m.opens])).toEqual([
    ['draft_waits', { bill: 'b-1' }], ['final_waits', { bill: 'b-1' }], ['final_failed', { bill: 'b-1' }],
    ['final_billed_days', { bill: 'b-1' }], ['final_payment_marked', { bill: 'b-1' }], ['final_part_measured', { bill: 'b-1' }], ['not_reported', null]]);
});

test('a resident who is nobody\'s stands beside the confirmation, and waits for an answer', () => {
  const p = preview({ missing: [{ code: 'resident_unlinked', text: 'כרטיס', card_id: 'card-9' }, ...previewExample().missing] });
  expect(missingOf(p).map((m) => m.cardId)).toEqual(['', 'card-9']);
  expect([mayApprove(p, false), mayApprove(p, true)]).toEqual([false, true]);
});

test('TURNOVER-HOUR-AND-CARD-2800 what is asked about the resident card, and when a recognised card is forgotten', () => {
  const asked = (c: Choice) => askOf(c, 'h-1', false).next?.resident;
  expect(asked(choice())).toEqual({});
  expect(asked(choice({ resident: 'none' }))).toEqual({ make: false });
  expect(asked(choice({ resident: 'linked', residentId: 'card-7' }))).toEqual({ card_id: 'card-7' });
  expect(asked(choice({ kind: 'company', residentName: ' טל לדוגמה ' }))).toEqual({ name: 'טל לדוגמה' });
  expect(asked(choice({ residentName: 'טל לדוגמה' })), 'a person is registered by his own name').toEqual({});
  const linked = choice({ resident: 'linked', residentId: 'card-7', phone: '050-000-0107' });
  for (const other of [{ phone: '050-000-0108' }, { email: 'a@mail.example' }, { who: 'known' as const }, { customerId: 'c-3' }]) expect(changed(linked, other)).toMatchObject({ ...other, resident: 'proposed', residentId: '' });
  for (const same of [{ phone: '050-000-0107' }, { endsOn: '2026-12-01' }, { name: 'שם אחר' }]) expect(changed(linked, same)).toMatchObject({ ...same, resident: 'linked', residentId: 'card-7' });
  expect(changed(choice({ resident: 'none' }), { phone: '050-000-0108' }).resident, 'no card stays no card').toBe('none');
});

test('TURNOVER-HOUR-AND-CARD-2800 a card that may be the same person is asked about by itself', () => {
  const p = preview({ missing: [{ code: 'card_same', text: 'כבר רשום', card_id: 'card-7' }, { code: 'card_no_room', text: 'אין מקום', card_id: 'card-8' }, { code: 'resident_unlinked', text: 'כרטיס', card_id: 'card-7' }] });
  expect(missingOf(p).map((m) => [m.key, m.cardId, m.same])).toEqual([['card_no_room-1', '', false], ['same-card-7', 'card-7', true], ['card-7', 'card-7', false]]);
});

test('the approval waits for a blocker, and for an answer about what is missing', () => {
  const [blocked, missing] = [preview({ missing: [], blockers: [{ code: 'day_not_over', text: 'x' }] }), previewExample()];
  expect([mayApprove(blocked, false), mayApprove(blocked, true)]).toEqual([false, false]);
  expect([mayApprove(missing, false), mayApprove(missing, true)]).toEqual([false, true]);
  expect(mayApprove(preview({ missing: [] }), false)).toBe(true);
});

test('the accounts are chosen only when there is a choice', () => {
  const [account] = previewExample().accounts;
  if (!account) throw new Error('the example has an account');
  expect(choosesAccounts(preview())).toBe(false);
  expect(choosesAccounts(preview({ accounts: [{ ...account, chosen: false }] }))).toBe(true);
  expect(choosesAccounts(preview({ blockers: [{ code: 'choose_accounts', text: 'x' }] }))).toBe(true);
  const two = preview({ accounts: [account, { ...account, medium: 'water', id: 'w-1', chosen: false }] });
  expect(chosenAccounts(two)).toEqual([{ medium: 'energy', id: 'a-1' }]);
  expect(withAccount(chosenAccounts(two), { medium: 'water', id: 'w-1' }, true)).toEqual([{ medium: 'energy', id: 'a-1' }, { medium: 'water', id: 'w-1' }]);
  expect(withAccount(chosenAccounts(two), { medium: 'energy', id: 'a-1' }, false)).toEqual([]);
});

test('one person can stay while the rest leave', () => {
  const p = preview();
  expect(withLeaving(p, 'card-1', false)).toEqual([]);
  expect(withLeaving(preview({ people: [{ card_id: 'o', name: 'x', unit_id: 'u-1', unit_label: '12', unit_name: null, side: 'leaving', action: 'stay', passes: null }, ...p.people] }), 'o', true).sort()).toEqual(['card-1', 'o']);
});

test('the same customer is answered by every id the question named', () => {
  expect(idsOfSame([{ id: 'c-7', energy_customer_id: 'e-7', name: 'x', reasons: ['phone'] }, { id: null, energy_customer_id: 'e-8', name: 'y', reasons: ['name'] }, { id: null, energy_customer_id: null, name: 'z', reasons: [] }])).toEqual(['c-7', 'e-8']);
});

test('what was done is found again on the card of who left', () => {
  const t = turnoverExample();
  expect(turnoverOf([t], 'h-1')?.id).toBe('t-1');
  expect(turnoverOf([{ ...t, side: 'entering' }], 'h-1'), 'who entered cannot undo it').toBeNull();
  expect(turnoverOf([t], 'h-2')).toBeNull();
  expect(textsOf([{ code: 'a', text: 'x' }, { code: 'b', text: 'x' }])).toEqual(['x']);
});

test('a list turns pages and never shows an empty one', () => {
  expect(pageOf([1, 2, 3, 4, 5], 2, 2)).toEqual({ rows: [3, 4], page: 2, pages: 3 });
  expect(pageOf([1], 7, 2)).toEqual({ rows: [1], page: 1, pages: 1 });
  expect(pageOf([], 1, 2)).toEqual({ rows: [], page: 1, pages: 1 });
});

/** The keys of an answer, by its path; the items of a list are one shape. */
function shape(value: unknown, at = ''): string[] {
  if (Array.isArray(value)) return [...new Set(value.flatMap((v) => shape(v, `${at}[]`)))];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => [`${at}.${k}`, ...shape(v, `${at}.${k}`)]);
}

test('in the design preview a final bill that ends at the last report counts only until it', async () => {
  const ask = askOf(choice({ endsOn: '2026-12-15', startsOn: '2026-12-18' }), 'h412', false);
  const [whole, short] = await Promise.all((['preview', 'missing'] as const).map(async (s) => (await demoTurnovers(s).preview('c2', ask)).accounts[0]));
  const end = (a: typeof whole) => Number(a?.meters[0]?.closing?.value);
  expect(Number(whole?.final?.quantity) - Number(short?.final?.quantity)).toBeCloseTo(end(whole) - end(short), 3);
  expect(Number(short?.final?.total)).toBeCloseTo((Number(whole?.final?.total) * Number(short?.final?.quantity)) / Number(whole?.final?.quantity), 2);
});

test('the examples of the design preview have the shape of the contract', async () => {
  const demo = demoTurnovers('missing');
  const ask = askOf(choice({ endsOn: '2026-12-15', startsOn: '2026-12-18' }), 'h412', false);
  const p = await demo.preview('c2', ask);
  const known = new Set([...shape(previewExample()), ...shape({ people: [], same: [{ id: '', energy_customer_id: '', name: '', reasons: [] }], accounts: [{ replaces: [{ bill_id: '', period: { from: '', to: '', days: 0 }, total: '' }] }] }),
    ...['missing', 'blockers', 'permanent'].flatMap((l) => ['code', 'text', 'medium', 'account_id', 'meter_id', 'bill_id', 'card_id', 'days'].map((k) => `.${l}[].${k}`)), '.blockers', '.same', '.missing', '.permanent']);
  expect(shape(p).filter((k) => !known.has(k))).toEqual([]);
  expect(p.missing.length).toBeGreaterThan(0);
  const done = await demo.save('c2', { ...ask, plan: p.plan, accept_missing: true, client_request_id: 'demo-0001' });
  const back = new Set(shape(turnoverExample()));
  expect(shape(done).filter((k) => !back.has(k) && !/^\.(undo\.why|undo\.permanent|opened)\[\]/.test(k))).toEqual([]);
  expect(Object.keys(await demo.undo('c2', done.id)).sort()).toEqual(Object.keys(undoneExample()).sort());
});
