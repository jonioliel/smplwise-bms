import { test, expect } from '@playwright/test';
import { leftOutText, paymentsLostText, paymentsWarning } from '../src/api/backup';

// BILL-RESTORE-COUNT-2830: what a restore says of the payments it deletes, before it and after it. No browser page.

const bare = (s: string) => s.replace(/[\u2066\u2069]/g, '').replace(/\u00a0/g, ' ');
const NONE = { payments: 0, amount: '0.00', refunds: 0, refunded: '0.00' };

test('nothing is said when no payment is lost, and an older server is not asked', () => {
  for (const l of [NONE, undefined]) expect([paymentsWarning(l), paymentsLostText(l)]).toEqual(['', '']);
});

test('how many and how much, and money that went back apart', () => {
  expect(bare(paymentsWarning({ ...NONE, payments: 1, amount: '40.00' }))).toMatch(/^השחזור ימחק תשלום אחד \(40\.00 ₪\)\. /);
  const both = { payments: 2, amount: '1120.5', refunds: 1, refunded: '20.00' };
  expect(bare(paymentsWarning(both))).toMatch(/^השחזור ימחק 2 תשלומים \(1,120\.50 ₪\) וגם החזר אחד \(20\.00 ₪\)\. /);
  expect(bare(paymentsLostText(both))).toBe(' · נמחקו בשחזור: 2 תשלומים (1,120.50 ₪) וגם החזר אחד (20.00 ₪)');
});

test('without the right to see the bills only how many', () => {
  expect(bare(paymentsLostText({ payments: 3, amount: null, refunds: 0, refunded: null }))).toBe(' · נמחקו בשחזור: 3 תשלומים');
});

test('a count that failed is not a count of nothing', () => {
  expect(paymentsWarning(null)).toBe('לא הצלחנו לבדוק אם השחזור ימחק תשלומים שנרשמו.');
});

test('a merge says which payments it could not add', () => {
  expect(leftOutText({ payments: 1 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: תשלום אחד');
});
