import { test, expect } from '@playwright/test';
import { owedOf, sidesOf } from '../src/customer-card/model';
import { customerFrom } from '../src/customer-card/source';
import { sidesText } from '../src/customer-card/words';
import { balanceParts, correctedParts } from '../src/water/billing-format';

// BILL-CORRECTED-LIST-2820: the lists say what was paid, the sum after the correction, and what is to refund or to add - each side by itself.
// By hand: 743.40 paid and 460.20 now: 283.20 to refund. 100.00 paid and 150.00 now: 50.00 to add.

/** Without the unbreakable space, which later versions put before the sign of the currency. */
const plain = (words: string[]) => words.map((x) => x.replace(/\u00a0/g, ' '));

test('the tile of the water bills', () => {
  expect(correctedParts({}), 'nothing while no such bill waits').toEqual([]);
  expect(plain(correctedParts({ corrected: { paid: '460.20', to_refund: '283.20' } }))).toEqual(['לאחר תיקון 460.20 ₪', 'להחזר 283.20 ₪']);
  expect(plain(correctedParts({ corrected: { paid: '743.40', to_add: '283.20' } }))).toEqual(['לאחר תיקון 743.40 ₪', 'להשלמה 283.20 ₪']);
  expect(plain(correctedParts({ corrected: { paid: '610.20', to_refund: '283.20', to_add: '50.00' } })), 'two numbers, never one').toEqual(['לאחר תיקון 610.20 ₪', 'להחזר 283.20 ₪', 'להשלמה 50.00 ₪']);
  expect(plain(correctedParts({ refund_marked: '283.20' })), 'the correction was marked as paid, and nobody knows whether the money went back').toEqual(['סומנו כשולמו עם 283.20 ₪ להחזר']);
});

test('the customers: what is to add is a part of what is to pay', () => {
  const both = { to_refund: '283.20', to_add: '50.00' };
  expect(balanceParts({})).toEqual([]);
  expect(plain(balanceParts(both))).toEqual(['להחזר 283.20 ₪', 'מתוכם להשלמה 50.00 ₪']);
  expect(plain(sidesText(sidesOf(both)))).toEqual(plain(balanceParts(both)));
  expect([sidesOf({}), sidesText({})]).toEqual([{}, []]);
});

test('the card takes both sums and the difference of the bill from the server', () => {
  const card = { id: 'c', kind: 'person', name: 'דנה לוי', holdings: [], contacts: [], billing: null } as unknown as Parameters<typeof customerFrom>[0];
  const item = { id: 'b', utility: 'power', account_id: 'a', number: 'n', starts_on: '2026-10-01', ends_on: '2026-10-31', due_date: null, total: '460.20', state: 'corrected', to_pay: '0.00', difference: '-283.20' };
  const parts = { bills: { to_pay: '0.00', open: 0, late: 0, to_refund: '283.20', items: [item] }, use: { power: null, water: null }, meters: [], dues: null, inquiries: null, people: [] } as unknown as Parameters<typeof customerFrom>[1];
  const c = customerFrom(card, parts);
  expect(owedOf(c)).toEqual({ toPay: 0, open: 0, late: false, refund: 283.2 });
  expect([c.bills[0]?.left, c.bills[0]?.difference]).toEqual([0, -283.2]);
});
