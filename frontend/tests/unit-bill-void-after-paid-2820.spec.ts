import { test, expect } from '@playwright/test';
import { paymentsText, voidPaymentText, waitsText } from '../src/electricity/before-issue-text';
import { eventText } from '../src/api/electricity-billing';

// BILL-VOID-AFTER-PAID-2820: what is said of a payment that no bill in force remembers. The mark holds no sum, so the words name a bill and never say that somebody paid.
//   npx playwright test -c playwright.unit.config.ts tests/unit-bill-void-after-paid-2820.spec.ts
const plain = (s: string) => s.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
const paid = { number: '2026-10-0001', total: '743.40', on: '2026-12-09', from: '2026-10-01', to: '2026-10-31' };

test('before the new bill is issued: which bill, its days, its sum and its day, and that it is not taken off', () => {
  const t = paymentsText([paid]);
  expect(t.rows.map(plain)).toEqual(['חשבון 2026-10-0001, 1 עד 31 באוקטובר, על סך 743.40 ₪, סומן כשולם ב־09.12.2026 ואחר כך בוטל.']);
  expect([t.more, t.so]).toEqual(['', 'התשלום הזה לא מקוזז כאן, והחשבון ידרוש את מלוא הסכום.']);
});

test('several payments are never one sum', () => {
  const t = paymentsText([paid, { ...paid, number: '2026-10-0002' }, { ...paid, number: '2026-10-0003' }]);
  expect([t.rows.length, t.more, t.so]).toEqual([2, 'ועוד 1', 'התשלומים האלה לא מקוזזים כאן, והחשבון ידרוש את מלוא הסכום.']);
});

test('before the void: what is lost, and what to do instead', () => {
  expect(plain(voidPaymentText(paid))).toBe('חשבון 2026-10-0001 על סך 743.40 ₪ סומן כשולם ב־09.12.2026, והחשבון הזה מתקן אותו. אחרי הביטול אף חשבון בתוקף לא יזכיר את התשלום, וחשבון חדש לאותם ימים ידרוש את מלוא הסכום. אם רק הסכום שגוי, עדיף לתקן.');
});

test('the draft of the automatic run says why it waits, and the history who confirmed', () => {
  expect(waitsText({ waits_for: 'payment_marked' }, 'water')).toBe('מחכה לאישור: על הימים האלה כבר סומן תשלום');
  const event = { at: '2026-12-10T09:00:00Z', action: 'issue_confirmed', actor: { kind: 'user' as const, display_name: 'דנה' } };
  expect(eventText({ ...event, details: { bills: [], readings: [], payments: [paid] } })).toBe('הונפק אחרי אישור על תשלום שכבר סומן (2026-10-0001), דנה');
  expect(eventText({ ...event, details: { bills: [{ number: 'n7' }], readings: [], payments: [paid] } })).toBe('הונפק אחרי אישור על ימים שכבר חויבו (n7), דנה. אושר גם תשלום שכבר סומן (2026-10-0001)');
});
