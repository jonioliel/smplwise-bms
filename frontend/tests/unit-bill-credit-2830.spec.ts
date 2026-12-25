import { expect, test } from '@playwright/test';
import { after, paymentEventText, returnsText, type Payments } from '../src/electricity/bill-payments-text';
import { asksToPay, hasDay } from '../src/electricity/paid-before';

// BILL-CREDIT-NEXT-2830: the words of a credit that comes off the next bill, and whether such a bill has a day to pay by.
//   npx playwright test -c playwright.unit.config.ts tests/unit-bill-credit-2830.spec.ts
const plain = (s: string | null) => (s ?? '').replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
const credit = (to_pay: string) => ({ items: [{ bill_id: 'a', number: '7', amount: '10.00' }], total: '10.00', to_pay });

test('the sum of the bill is not what is to pay, and what is left has the day of the bill', () => {
  expect([asksToPay(undefined), asksToPay(undefined, credit('108.00')), hasDay(undefined, credit('108.00')), hasDay(undefined, credit('0.00'))]).toEqual([true, false, true, false]);
});

test('an overpayment: whether it comes off the next bill is said by the setting', () => {
  const p = { items: [], recorded: true, received: '0.00', credit_in: null, credit_out: null, over_goes_on: true, tell_to: 0, left: '100.00', over: '0.00', next: 'in', to_refund: null } as Payments;
  expect(plain(after(p, '110')!.text)).toBe('זה יותר ב-10.00 ₪ ממה שנשאר לתשלום. היתרה תירשם לזכות הלקוח ותרד מהחשבון הבא שלו.');
  expect(plain(after({ ...p, over_goes_on: false }, '110')!.text)).toContain('ולא תקוזז מחשבון אחר');
});

test('before it is taken back every bill is named with its own sum', () => {
  expect(returnsText([{ bill_id: 'b', number: '8', amount: '6.00', reopens: false }, { bill_id: 'c', number: '9', amount: '4.00', reopens: true }]).map(plain)).toEqual([
    'חשבון 8 יבקש עוד 6.00 ₪, שירדו ממנו בזכות התשלום הזה.', 'חשבון 9 כבר מסומן כשולם. הוא ייפתח מחדש ויבקש עוד 4.00 ₪, שירדו ממנו בזכות התשלום הזה.']);
});

test('the journal of both bills', () => {
  const say = (action: string, details: Record<string, unknown>) => plain(paymentEventText({ action, details }));
  expect(say('credit_used', { amount: '10.00', number: '8' })).toBe('זכות של 10.00 ₪ ירדה מחשבון 8');
  expect(say('credit_taken', { amount: '10.00', numbers: ['7', '6'] })).toBe('ירדה ממנו זכות של 10.00 ₪ מתשלום עודף בחשבון 7, 6');
  expect(say('credit_covered', { amount: '424.80', numbers: ['7'] })).toBe('כוסה מהזכות: 424.80 ₪ מתשלום עודף בחשבון 7');
  expect(say('credit_returned', { amount: '10.00', number: '7' })).toBe('התשלום העודף בחשבון 7 בוטל, ולכן נוספו כאן 10.00 ₪ לתשלום');
});
