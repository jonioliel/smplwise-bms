import { test, expect } from '@playwright/test';
import { billsInOrder, owedOf, toPay, unpaid, type Bill } from '../src/customer-card/model';
import { customerFrom } from '../src/customer-card/source';
import { stateText, stateTone } from '../src/customer-card/words';
import { billWords } from '../src/home/home-p3-logic';
import { isLate } from '../src/water/billing-format';

// BILL-PAID-DIFFERENCE-2820: a bill that corrects a paid one is told by its own words and is not a debt of its whole sum. By hand: 743.40 paid
// and 460.20 now leaves nothing; 460.20 paid and 743.40 now leaves 283.20.

const bill = (id: string, amount: number, state: Bill['state'], more: Partial<Bill> = {}): Bill => ({ id, utility: 'power', number: id, from: '2026-10-01', to: '2026-10-31', due: '', amount, state, ...more });

test('the list of the home says that it was corrected, and no day to pay by', () => {
  const b = { state: 'issued', due_date: '2026-11-15' } as const;
  expect(billWords({ ...b, after_payment: true })).toEqual(['תוקן אחרי תשלום', 'neutral']);
  expect(billWords(b), 'any other bill as before').toEqual(['לתשלום עד 15.11', 'warn']);
  expect(billWords({ state: 'issued', due_date: null })).toEqual(['לתשלום', 'warn']);
  expect(billWords({ state: 'paid', due_date: '2026-11-15' })).toEqual(['שולם', 'ok']);
});

test('the card counts what is left, and a bill with nothing left does not wait', () => {
  const refund = bill('refund', 460.2, 'corrected', { left: 0 });
  const add = bill('add', 743.4, 'corrected', { left: 283.2 });
  const usual = bill('usual', 300, 'late', { due: '2026-11-15' });
  expect(toPay([refund, add, usual])).toBe(583.2);
  expect(unpaid([refund, add, usual]).map((b) => b.id)).toEqual(['add', 'usual']);
  expect(owedOf({ bills: [refund] })).toEqual({ toPay: 0, open: 0, late: false });
  expect(billsInOrder([refund, usual, add]).map((b) => b.id).at(-1)).toBe('refund');
  expect([stateText('corrected'), stateTone('corrected')]).toEqual(['תוקן אחרי תשלום', '']);
});

test('the card takes what is left from the server', () => {
  const item = { utility: 'power', account_id: 'a', number: 'n', starts_on: '2026-10-01', ends_on: '2026-10-31' };
  const card = { id: 'c', kind: 'person', name: 'דנה לוי', holdings: [], contacts: [], billing: null } as unknown as Parameters<typeof customerFrom>[0];
  const parts = { bills: { to_pay: '283.20', open: 1, late: 0, items: [
    { ...item, id: 'new', due_date: null, total: '743.40', state: 'corrected', to_pay: '283.20' }, { ...item, id: 'usual', due_date: '2026-11-15', total: '300.00', state: 'late' }] },
    use: { power: null, water: null }, meters: [], dues: null, inquiries: null, people: [] } as unknown as Parameters<typeof customerFrom>[1];
  const [fixed, usual] = customerFrom(card, parts).bills;
  expect([fixed?.state, fixed?.amount, fixed?.left, fixed?.due]).toEqual(['corrected', 743.4, 283.2, '']);
  expect([usual?.state, usual && 'left' in usual]).toEqual(['late', false]);
});

test('the water bills do not count it as late', () => {
  const b = { state: 'issued', due_date: '2026-10-01' } as const;
  expect([isLate({ ...b, after_payment: true }, '2026-10-23'), isLate(b, '2026-10-23')]).toEqual([false, true]);
});
