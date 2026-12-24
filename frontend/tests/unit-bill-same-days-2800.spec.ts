import { test, expect } from '@playwright/test';
import { eventText } from '../src/api/electricity-billing';
import { BOTH, alsoKey, alsoText, billedText, readingsText, removedText, smallSteps, uncheckedText, waitsText, type BeforeIssue } from '../src/electricity/before-issue-text';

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

const step = (o: Partial<BeforeIssue['readings'][number]> = {}): BeforeIssue['readings'][number] => ({ meter: { id: 'm1', name: 'לוח ראשי' }, kind: 'jump', at: '2026-09-10T09:00:00Z', day: '2026-09-10', last_day: '2026-09-10', amount: '412.50', count: 1, pace: null, take_off: null, partly: false, ...o });

test('a step of the counter: what happened, the day, the amount, and whether it is in the bill', () => {
  expect(readingsText([step()], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־412.50 קוט״ש. הקפיצה נספרה בחשבון.']);
  expect(readingsText([step({ kind: 'reset', amount: '3.00' })], 'energy').rows).toEqual(['המונה לוח ראשי התחיל מחדש ב־10 בספטמבר. בקריאה הראשונה אחרי האיפוס נספרו 3.00 קוט״ש.']);
  expect(readingsText([step({ kind: 'held' })], 'energy').rows).toEqual(['המונה לוח ראשי שלח ב־10 בספטמבר קריאה שגבוהה מהקודמת ב־412.50 קוט״ש. היא עוד לא נספרה.']);
  expect(readingsText([step({ kind: 'held', amount: null })], 'energy').rows).toEqual(['המונה לוח ראשי שלח ב־10 בספטמבר קריאה נמוכה מהקודמת. היא עוד לא נספרה.']);
  expect(readingsText([step({ kind: 'uncounted', amount: '150066.00' })], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־150066.00 קוט״ש. הקפיצה לא נספרה בחשבון.']);
  expect(readingsText([step()], 'water').rows[0]).toContain('412.50 מ״ק');
});

test('BILL-JUMP-HOLD-2800: the jumps of one day are one sentence', () => {
  const day = step({ count: 6, amount: '120.00' });
  expect(readingsText([day], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר 6 פעמים, 120.00 קוט״ש בסך הכול. הקפיצות נספרו בחשבון.']);
  expect(readingsText([{ ...day, kind: 'uncounted' }], 'energy').rows[0]).toContain('הקפיצות לא נספרו בחשבון.');
});

test('a limit that is too low: what the meter measures, in the unit of the medium', () => {
  const low = step({ kind: 'low_limit', count: 212, pace: 1_250_400 });
  expect(readingsText([low], 'energy').rows).toEqual(['המגבלה של המונה לוח ראשי כנראה נמוכה מדי: הוא מודד 1,250 קילוואט, הרבה מעליה. אם הצריכה נכונה, כדאי לתקן את המגבלה בהגדרות המונה.']);
  expect(readingsText([low], 'water').rows[0]).toContain('הוא מודד 1,250 ליטר לשעה');
  expect(smallSteps([low], 'energy').rows[0]).toContain('זה כבר אושר בחשבון קודם.');
});

test('a jump that stops nothing says so: one, and many', () => {
  expect(smallSteps([step()], 'energy').rows).toEqual(['המונה לוח ראשי עלה מהר מהמגבלה שלו ב־10 בספטמבר, 412.50 קוט״ש. זה נספר בחשבון, ואין צורך באישור.']);
  expect(smallSteps([step({ count: 14 })], 'water').rows).toEqual(['המונה לוח ראשי עלה מהר מהמגבלה שלו 14 פעמים, 412.50 מ״ק בסך הכול. הכול נספר בחשבון, ואין צורך באישור.']);
  const many = smallSteps(Array.from({ length: 5 }, () => step()), 'energy');
  expect([many.rows.length, many.more]).toEqual([2, 'ועוד 3']);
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

test('the history of a bill: the reason of an approval, and a draft that waits or stopped waiting', () => {
  const at = { at: '', actor: { kind: 'user' as const, display_name: 'דנה' } };
  expect(eventText({ ...at, action: 'issue_confirmed', details: { bills: [], readings: [step()], reason: 'נבדק' } })).toBe('הונפק אחרי אישור על קריאה חריגה של מונה, דנה. הסיבה: נבדק');
  expect(eventText({ ...at, action: 'issue_confirmed', details: { bills: [item()], readings: [] } })).toBe('הונפק אחרי אישור על ימים שכבר חויבו (2026-09-0007), דנה');
  expect(eventText({ ...at, action: 'reading_waits', details: { why: ['meter_reading'] } })).toBe('בתקופה יש קריאה חריגה של מונה, לאישור');
  expect(eventText({ ...at, action: 'reading_waits', details: { why: [] } })).toBe('אין יותר קריאה חריגה שמחכה לאישור');
});

test('BILL-JUMP-REMOVE-2800: a jump that was taken off, here or by the bill before', () => {
  const gone = { meter: { id: 'm1', name: 'לוח ראשי' }, at: '2026-09-10T09:00:00Z', day: '2026-09-10', amount: '400.00', jump: '400.90', bill: null, decided: null };
  expect(removedText([gone], 'energy').rows).toEqual(['הורדו 400.00 קוט״ש: קפיצה של 400.90 במונה לוח ראשי ב־10 בספטמבר.']);
  expect(removedText([{ ...gone, amount: '0.200', bill: '2026-08-0007' }], 'water').rows).toEqual(['בחשבון 2026-08-0007 הורדה קפיצה של המונה לוח ראשי ב־10 בספטמבר. מהחשבון הזה יורד החלק שלו, 0.200 מ״ק.']);
  expect(removedText(Array.from({ length: 5 }, () => gone), 'energy').more).toBe('ועוד 2');
});

test('what a draft waits for: the bill before it, by its month or by its days', () => {
  expect(waitsText({ waits_for: 'previous_bill', waits_for_period: { from: '2026-09-01', to: '2026-09-30' } })).toBe('מחכה להנפקת החשבון של ספטמבר');
  expect(waitsText({ waits_for: 'previous_bill', waits_for_period: { from: '2026-08-10', to: '2026-09-09' } })).toBe('מחכה להנפקת החשבון של 10.08.2026 - 09.09.2026');
  expect(waitsText({ waits_for: 'meter_reading' })).toContain('קריאה חריגה של מונה');
});

test('the history: who took a jump off is beside the line, how much and why are in it', () => {
  const at = { at: '', actor: { kind: 'user' as const, display_name: 'דנה' } };
  const details = { meter: 'לוח ראשי', kwh: '400.00', jump: '400.90', reason: 'תקלה' };
  expect(eventText({ ...at, action: 'jump_removed', details })).toBe('הורדו 400.00 קוט״ש מהמונה לוח ראשי, קפיצה של 400.90, דנה. הסיבה: תקלה');
  expect(eventText({ ...at, action: 'jump_restored', details })).toBe('הקפיצה של המונה לוח ראשי הוחזרה לחשבון, 400.00 קוט״ש, דנה. הסיבה: תקלה');
  expect(eventText({ ...at, action: 'jump_removed', details: { ...details, rescaled: true } })).toBe('תוקן היחס או הכיול של המונה לוח ראשי, ולכן גם מה שהורד בגלל הקפיצה: עכשיו 400.00 קוט״ש');
  expect(eventText({ ...at, action: 'jump_removed', details: { ...details, reason: undefined, from_bill: '2026-09-0007' } })).toBe('הורדו 400.00 קוט״ש מהמונה לוח ראשי, קפיצה של 400.90, דנה, כמו בחשבון 2026-09-0007');
});

test('BILL-JUMP-MIDNIGHT-2810: another bill with the same jump: what differs, which one is to be corrected, and by how much', () => {
  const jump = { meter: { id: 'm1', name: 'לוח ראשי' }, day: '2026-10-01', here: '0.00', there: '400.00' };
  const also: BeforeIssue['also'][number] = {
    bill: { id: 'x2', number: '2026-10-0007', period: { from: '2026-10-01', to: '2026-10-31' } }, needs: 'other', correction_id: null, change: '200.00', total: '624.23', new_total: '765.83', jumps: [jump],
  };
  const say = (o: Partial<typeof also>, issued = true, medium: 'energy' | 'water' = 'energy') => alsoText([{ ...also, ...o }], medium, issued).rows[0];
  expect(say({}, false)).toMatch(/^הקפיצה של המונה לוח ראשי ב־1 באוקטובר נספרה כאן, ובחשבון 2026-10-0007 היא הורדה\. אם זה נשאר כך, צריך לתקן גם אותו\. יתווספו לו 200\.00 קוט״ש, והסכום יהיה .*765\.83.* במקום .*624\.23.*\. אחרי ההנפקה אפשר לפתוח מכאן את התיקון שלו\.$/);
  expect(say({ change: '-200.00', jumps: [{ ...jump, here: '400.00', there: '0.00' }] })).toMatch(/הורדה כאן, ובחשבון 2026-10-0007 היא נספרה\. צריך לתקן גם אותו\. ירדו ממנו 200\.00 קוט״ש, והסכום יהיה .*765\.83.* במקום .*624\.23/);
  expect(say({ jumps: [{ ...jump, here: '300.00' }] })).toContain('הורדו כאן 300.00 קוט״ש, ובחשבון 2026-10-0007 400.00.');
  expect(say({ needs: 'this' })).toContain('ההחלטה שם מאוחרת יותר, ולכן צריך לתקן את החשבון הזה.');
  expect(say({ change: null, new_total: null })).toMatch(/צריך לתקן גם אותו\. כמה הוא ישתנה ייראה בתיקון\.$/);
  expect(say({ jumps: [jump, jump, jump] })).toContain('3 קפיצות של מונים נספרו אחרת כאן ובחשבון 2026-10-0007.');
  expect(say({ change: '1.000' }, true, 'water')).toContain('יתווספו לו 1.000 מ״ק');
  expect([alsoKey(also), alsoKey({ ...also, needs: 'this' }), alsoKey({ ...also, correction_id: 'd1' })]).toEqual(['תיקון חשבון 2026-10-0007', 'תיקון החשבון הזה', 'לטיוטת התיקון']);
  // whoever may not correct bills: there is another one, and who can
  const shut = { bill: null, change: null, total: null, new_total: null, jumps: [{ ...jump, there: null }] };
  expect(say(shut)).toBe('הקפיצה של המונה לוח ראשי ב־1 באוקטובר נמצאת גם בחשבון אחר, ושם הוחלט אחרת. צריך לתקן גם אותו. מי שמנהל את חשבונות החשמל יכול לתקן.');
  expect(say(shut, false, 'water')).toMatch(/אם זה נשאר כך, צריך לתקן גם אותו\. מי שמנהל את חשבונות המים יכול לתקן\.$/);
  const three = alsoText([also, also, also], 'energy', true);
  expect([three.rows.length, three.more]).toEqual([2, 'ועוד 1']);
});
