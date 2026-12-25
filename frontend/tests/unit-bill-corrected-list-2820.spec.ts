import { test, expect } from '@playwright/test';
import { owedOf, sidesOf } from '../src/customer-card/model';
import { customerFrom } from '../src/customer-card/source';
import { billNote, sidesText } from '../src/customer-card/words';
import { markPaidText, reportedPaidText } from '../src/electricity/mark-paid-text';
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

test('the refund that was marked stays at the head of the card and in the lists', () => {
  expect(plain(sidesText(sidesOf({ refund_marked: '283.20' })))).toEqual(['סומן כשולם עם 283.20 ₪ להחזר']);
  expect(plain(balanceParts({ refund_marked: '283.20' }))).toEqual(['סומנו כשולמו עם 283.20 ₪ להחזר']);
});

test('the line of a bill says a new addition and a refund that was marked before it, and neither hides the other', () => {
  // 743.40 paid, 460.20 marked, 500.00 now: 743.40 - 460.20 = 283.20 were to refund, 500.00 - 460.20 = 39.80 are to add
  const bill = { id: 'b', utility: 'power', number: 'n', from: '2026-10-01', to: '2026-10-31', due: '', amount: 500, left: 39.8, difference: 39.8, refundMarked: 283.2, state: 'corrected' } as const;
  const said = (x: Partial<Parameters<typeof billNote>[0]>) => plain([billNote({ ...bill, ...x })])[0];
  expect(said({})).toBe('להשלמה 39.80 ₪ · סומן כשולם עם 283.20 ₪ להחזר');
  expect(said({ difference: -39.8, refundMarked: undefined })).toBe('להחזר 39.80 ₪');
  expect(said({ difference: -283.2, refundMarked: undefined, state: 'late', due: '2026-11-15' }), 'by the setting it is to pay by a day, and the difference is said beside it').toMatch(/^לתשלום עד .+ · להחזר 283\.20 ₪$/);
  expect(said({ difference: undefined, refundMarked: undefined, state: 'paid' }), 'an ordinary bill').toBe('חשבון n');
});

test('whoever marks a corrected bill as paid is told the sum first', () => {
  expect(plain([markPaidText('-283.20')])).toEqual(['לפי החשבון יש להחזיר 283.20 ₪. כדאי לסמן אחרי שהכסף הוחזר.']);
  expect(plain([markPaidText('283.20')])).toEqual(['לפי החשבון יש להשלים 283.20 ₪. כדאי לסמן אחרי שההשלמה שולמה.']);
  expect(['0.00', undefined, null].map(markPaidText)).toEqual(['', '', '']);
});

test('a resident reported that he paid the correction too: what was paid already is said, and no sum to refund is promised', () => {
  // both paid: 743.40 + 460.20 = 1,203.60 for a bill of 460.20, so 743.40 go back and not the 283.20 of the bill
  expect(plain([reportedPaidText('743.40', '-283.20')])).toEqual(['החשבון הקודם, על סך 743.40 ₪, כבר סומן כשולם. אם הדייר שילם גם את החשבון הזה, כדאי לבדוק כמה להחזיר.']);
  // 283.20 were to add; whoever paid the whole 743.40 paid 460.20 too much
  expect(plain([reportedPaidText('460.20', '283.20')])).toEqual(['החשבון הקודם, על סך 460.20 ₪, כבר סומן כשולם, ולפי החשבון יש להשלים 283.20 ₪. אם הדייר שילם את מלוא הסכום של החשבון הזה, כדאי לבדוק כמה להחזיר.']);
  expect(plain([reportedPaidText('743.40', null)])[0], 'the same sum: whoever paid both paid twice').toContain('כבר סומן כשולם. אם הדייר שילם גם');
  expect(reportedPaidText(null, null)).toBe('');
});
