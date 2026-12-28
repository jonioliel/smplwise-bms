import { expect, test } from '@playwright/test';
import { after, agorot, money, paymentEventText, type Payments } from '../src/electricity/bill-payments-text';
import { paymentsText, voidPaymentText } from '../src/electricity/before-issue-text';
import { askedOf, isNil } from '../src/resident/bills-logic';
import type { BillRow } from '../src/resident/api';

// BILL-PAID-AMOUNT-2830: sums of money are whole agorot, and what a typed sum will do is said before it is written.
const p = (more: Partial<Payments> = {}): Payments => ({ items: [], recorded: true, received: '0.00', credit_in: null, credit_out: null, over_goes_on: false, tell_to: 0, left: '0.30', over: '0.00', next: 'in', to_refund: null, ...more });

test('a typed sum is whole agorot, or none', () => {
  expect(['100', '0.1', '0.29', '1,234.50', ' 40.00 ₪', '99999999.99', '123,456', '12,345,678.90'].map(agorot)).toEqual([10000, 10, 29, 123450, 4000, 9999999999, 12345600, 1234567890]);
  expect(['', '0', '0.00', '-5', '1.234', '1e3', 'NaN', '.5', '5.', '123456789', '100,50', '1,00.00', '1,5', '123,456,789'].map(agorot), 'a comma is no point: 100,50 is not 10,050').toEqual(Array(14).fill(null));
  expect([5, 29, 10000].map(money)).toEqual(['0.05', '0.29', '100.00']);
});

test('what is left after it: 0.30 less 0.10 is 0.20 exactly', () => {
  expect(after(p(), '0.10')).toMatchObject({ more: false });
  expect(after(p(), '0.10')?.text).toContain('0.20\u00a0₪');
  expect(after(p(), '0.30')).toEqual({ text: 'החשבון יסומן כשולם.', more: false });
  expect(after(p(), '0.31')).toMatchObject({ more: true });
  expect(after(p(), '0.31')?.text).toContain('0.01\u00a0₪');
  expect(after(p(), 'x')).toBeNull();
  const back = p({ next: 'out', left: '0.00', to_refund: '30.00' });
  expect(after(back, '10')?.text).toContain('להחזיר 20.00\u00a0₪');
  expect([after(back, '30')?.more, after(back, '31')?.more]).toEqual([false, true]);
});

test('the journal says the money, and a mark without a sum stays as it was', () => {
  expect(paymentEventText({ action: 'paid', details: null })).toBeNull();
  expect(paymentEventText({ action: 'sent', details: {} })).toBeNull();
  expect(paymentEventText({ action: 'payment', details: { amount: '40.00', direction: 'in', on: '2026-12-09' } })).toBe('התקבלו 40.00\u00a0₪');
  expect(paymentEventText({ action: 'payment_cancelled', details: { amount: '40.00', direction: 'in', on: '2026-12-09', reason: 'טעות' } })).toContain('הסיבה: טעות');
});

test('the resident is asked for the rest', () => {
  const b = { state: 'to_pay', total: '100.00', left: '60.00' } as BillRow;
  expect([askedOf(b), isNil(b), askedOf({ ...b, state: 'paid' }), isNil({ ...b, left: '0.00' }), askedOf({ ...b, left: null })]).toEqual(['60.00', false, '100.00', true, '100.00']);
});

test('a bill with money that was received is voided: the money is named and nobody is told that the bill was marked', () => {
  const plain = (s: string) => s.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
  const p = { number: '2026-10-0001', total: '40.00', on: '2026-12-09', from: '2026-10-01', to: '2026-10-31', received: true };
  expect(plain(voidPaymentText(p))).toContain('על החשבון הזה כבר התקבלו 40.00 ₪, עד 09.12.2026.');
  expect(paymentsText([p]).rows.map(plain)).toEqual(['על חשבון 2026-10-0001, 1 עד 31 באוקטובר, התקבלו 40.00 ₪ עד 09.12.2026, ואחר כך הוא בוטל.']);
});
