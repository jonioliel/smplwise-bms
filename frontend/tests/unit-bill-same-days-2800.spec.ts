import { test, expect } from '@playwright/test';
import { BOTH, billedText, readingsText, uncheckedText, type BeforeIssue } from '../src/electricity/before-issue-text';

// BILL-SAME-DAYS-WARN-2800: the sentences of the issue dialog: days another issued bill already charges on the same meter, and a step of a meter
// that was not an ordinary reading.

const item = (o: Partial<BeforeIssue['billed'][number]> = {}): BeforeIssue['billed'][number] => ({
  bill_id: 'x1', account_id: 'a1', account_name: 'דירה 12', customer: { id: 'c1', customer_number: '0007', name: 'דנה לוי' }, number: '2026-09-0007',
  meters: [{ id: 'm1', name: 'לוח ראשי' }], from: '2026-09-16', to: '2026-09-30', multiplied: false, ...o,
});
const found = (...items: BeforeIssue['billed']) => items;

test('one bill: one sentence with the meter, the days, the customer and the number', () => {
  const t = billedText(found(item()), 'energy');
  expect(t.lead).toBe('המונה לוח ראשי כבר חויב ב־16 עד 30 בספטמבר אצל דנה לוי, חשבון 2026-09-0007.');
  expect(t.rows).toEqual([]);
  expect(t.more).toBe('');
  expect(t.ratio).toBe('');
});

test('one day, and days of two months', () => {
  expect(billedText(found(item({ from: '2026-09-30', to: '2026-09-30' })), 'energy').lead).toContain('ב־30 בספטמבר אצל');
  expect(billedText(found(item({ from: '2026-09-16', to: '2026-10-15' })), 'energy').lead).toContain('מ־16 בספטמבר עד 15 באוקטובר אצל');
});

test('several bills on one meter: one list, the meter named once', () => {
  const t = billedText(found(item(), item({ bill_id: 'x2', number: '2026-09-0008', customer: { id: 'c2', customer_number: '0008', name: 'יואב כהן' } })), 'energy');
  expect(t.lead).toBe('המונה לוח ראשי כבר חויב בימים האלה ב־2 חשבונות אחרים:');
  expect(t.rows).toEqual([
    { id: 'x1:2026-09-16', who: 'דנה לוי', number: '2026-09-0007', days: '16 עד 30 בספטמבר', meters: '' },
    { id: 'x2:2026-09-16', who: 'יואב כהן', number: '2026-09-0008', days: '16 עד 30 בספטמבר', meters: '' },
  ]);
});

test('several meters: each line names its meter', () => {
  const t = billedText(found(item(), item({ bill_id: 'x2', meters: [{ id: 'm2', name: 'מזגן לובי' }] })), 'energy');
  expect(t.lead).toBe('הימים האלה כבר חויבו בחשבונות אחרים:');
  expect(t.rows.map((r) => r.meters)).toEqual(['לוח ראשי', 'מזגן לובי']);
});

test('a long list is cut at four lines and says how many are left: the dialog never scrolls', () => {
  const t = billedText(found(...Array.from({ length: 9 }, (_, i) => item({ bill_id: `x${i}` }))), 'energy');
  expect(t.rows).toHaveLength(4);
  expect(t.more).toBe('ועוד 5');
});

test('a meter every formula multiplies: the electricity sentence offers the meter settings, the water one does not', () => {
  const f = found(item({ multiplied: true }));
  expect(billedText(f, 'energy').ratio).toBe('הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה. אפשר להעביר את היחס להגדרות המונה.');
  expect(billedText(f, 'water').ratio).toBe('הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה.');
});

test('a customer without a name falls back to the account', () => {
  expect(billedText(found(item({ customer: { id: 'c1', customer_number: '0007', name: null as unknown as string } })), 'energy').lead).toContain('אצל דירה 12');
});

const step = (o: Partial<BeforeIssue['readings'][number]> = {}): BeforeIssue['readings'][number] => ({ meter: { id: 'm1', name: 'לוח ראשי' }, kind: 'jump', at: '2026-09-10T09:00:00Z', day: '2026-09-10', amount: '412.50', ...o });

test('a step of the counter: what happened, the day, the amount, and whether it is in the bill', () => {
  expect(readingsText([step()], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־412.50 קוט״ש. הקפיצה נספרה בחשבון.']);
  expect(readingsText([step({ kind: 'reset', amount: '3.00' })], 'energy').rows).toEqual(['המונה לוח ראשי התחיל מחדש ב־10 בספטמבר. בקריאה הראשונה אחרי האיפוס נספרו 3.00 קוט״ש.']);
  expect(readingsText([step({ kind: 'held' })], 'energy').rows).toEqual(['המונה לוח ראשי שלח ב־10 בספטמבר קריאה שגבוהה מהקודמת ב־412.50 קוט״ש. היא עוד לא נספרה.']);
  expect(readingsText([step({ kind: 'held', amount: null })], 'energy').rows).toEqual(['המונה לוח ראשי שלח ב־10 בספטמבר קריאה נמוכה מהקודמת. היא עוד לא נספרה.']);
  expect(readingsText([step({ kind: 'uncounted', amount: '150066.00' })], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־150066.00 קוט״ש. הקפיצה לא נספרה בחשבון.']);
  expect(readingsText([step()], 'water').rows[0]).toContain('412.50 מ״ק');
});

test('many steps: three lines and how many are left', () => {
  const t = readingsText(Array.from({ length: 8 }, () => step()), 'energy');
  expect(t.rows).toHaveLength(3);
  expect(t.more).toBe('ועוד 5');
});

test('both said together: two lines of each and how many are left', () => {
  const t = billedText(found(...Array.from({ length: 6 }, (_, i) => item({ bill_id: `x${i}` }))), 'energy', BOTH);
  expect([t.rows.length, t.more]).toEqual([2, 'ועוד 4']);
  expect(t.lead).toContain('ב־6 חשבונות אחרים');
  const r = readingsText(Array.from({ length: 3 }, () => step()), 'water', BOTH);
  expect([r.rows.length, r.more]).toEqual([2, 'ועוד 1']);
});

test('days whose readings were deleted: one sentence', () => {
  expect(uncheckedText('2026-09-24')).toBe('הימים עד 24 בספטמבר לא נבדקו לקריאות חריגות, כי הקריאות כבר נמחקו.');
});
