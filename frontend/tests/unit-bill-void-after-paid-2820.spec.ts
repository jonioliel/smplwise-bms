import { nothing } from 'lit';
import { test, expect } from '@playwright/test';
import { sidesOf } from '../src/customer-card/model';
import { sidesText } from '../src/customer-card/words';
import { aboutOf, voidNotice, type BeforeIssue } from '../src/electricity/before-issue';
import { paymentsText, uncheckedAlsoText, voidPaymentText, waitsText } from '../src/electricity/before-issue-text';
import { eventText } from '../src/api/electricity-billing';
import { balanceParts, correctedParts } from '../src/water/billing-format';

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

test('the money of a voided line has a line of its own, in the tile, in the lists and on the card', () => {
  expect(correctedParts({ paid_voided: '743.40' }).map(plain)).toEqual(['סומנו כשולמו ובוטלו 743.40 ₪']);
  expect(balanceParts({ paid_voided: '743.40' }).map(plain)).toEqual(['סומנו כשולמו ובוטלו 743.40 ₪']);
  expect(sidesText(sidesOf({ paid_voided: '460.20', refund_marked: '283.20' })).map(plain), 'and hides no other').toEqual(['סומן כשולם עם 283.20 ₪ להחזר', 'סומן כשולם ובוטל 460.20 ₪']);
});

test('a check that failed is never silence about a bill that corrects another one', async () => {
  const no = () => Promise.reject(new Error('no answer'));
  expect(await aboutOf({ state: 'issued', replaces_bill_id: 'b1' }, no)).toEqual({ also: [], failed: true });
  expect(await aboutOf({ state: 'issued', replaces_bill_id: null }, no), 'no payment can stand behind it').toEqual({ also: [], failed: false });
  expect(await aboutOf({ state: 'draft', replaces_bill_id: 'b1' }, no), 'a draft is not voided').toEqual({ also: [] });
});

test('the payment was checked and the bills beside it were not: no word about the payment', async () => {
  const about = await aboutOf({ state: 'issued', replaces_bill_id: 'b1' }, () => Promise.resolve({ also: [], also_unchecked: true } as unknown as BeforeIssue));
  expect([about.failed, about.also_unchecked]).toEqual([undefined, true]);
  expect(voidNotice(about), 'nothing to say before the void').toBe(nothing);
  expect(uncheckedAlsoText()).toBe('לא הצלחנו לבדוק אם בחשבון סמוך הוחלט אחרת על קפיצה של אותו מונה. כדאי לרענן את העמוד.');
});

test('the history of the voided bill says that it corrected a paid one', () => {
  const event = { at: '2026-12-10T09:00:00Z', action: 'void', actor: { kind: 'user' as const, display_name: 'דנה' } };
  expect(eventText({ ...event, details: { reason: 'טעות', payments: [paid] } })).toBe('בוטל: טעות. הוא תיקן חשבון שסומן כשולם (2026-10-0001)');
  expect(eventText({ ...event, details: { reason: 'טעות' } })).toBe('בוטל: טעות');
});
