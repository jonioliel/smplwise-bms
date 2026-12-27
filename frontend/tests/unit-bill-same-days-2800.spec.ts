import { test, expect } from '@playwright/test';
import { eventText } from '../src/api/electricity-billing';
import { BOTH, alsoKey, alsoText, billedText, climbToldText, climbedText, readingsText, removedText, smallSteps, unbilledText, uncheckedText, waitsText, type BeforeIssue } from '../src/electricity/before-issue-text';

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

test('a bill outside the permission: the meter and the days, and not whose it is', () => {
  const hidden = item({ bill_id: 'other-1', account_id: '', account_name: '', customer: { id: '', customer_number: '', name: '' }, number: '' });
  expect(billedText(found(hidden), 'energy').lead).toBe('המונה לוח ראשי כבר חויב ב־16 עד 30 בספטמבר בחשבון שאינו בהרשאה שלך.');
  expect(billedText(found(item(), hidden), 'energy').rows[1]).toEqual({ id: 'other-1:2026-09-16', who: 'חשבון שאינו בהרשאה שלך', number: '', days: '16 עד 30 בספטמבר', meters: '' });
  expect(eventText({ at: '2026-10-01T09:00:00Z', actor: { kind: 'user', display_name: 'דנה' }, action: 'issue_confirmed', details: { bills: [{ id: 'other-1', number: '' }], readings: [] } }))
    .toBe('הונפק אחרי אישור על ימים שכבר חויבו (חשבון שאינו בהרשאה שלך), דנה');
});

const step = (o: Partial<BeforeIssue['readings'][number]> = {}): BeforeIssue['readings'][number] => ({ meter: { id: 'm1', name: 'לוח ראשי' }, kind: 'jump', at: '2026-09-10T09:00:00Z', day: '2026-09-10', last_day: '2026-09-10', amount: '412.50', count: 1, pace: null, take_off: null, partly: false, subtracted: false, ...o });

test('a step of the counter: what happened, the day, the amount, and whether it is in the bill', () => {
  expect(readingsText([step()], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־412.50 קוט״ש. הקפיצה נספרה בחשבון.']);
  expect(readingsText([step({ kind: 'reset', amount: '3.00' })], 'energy').rows).toEqual(['המונה לוח ראשי התחיל מחדש ב־10 בספטמבר. בקריאה הראשונה אחרי האיפוס נספרו 3.00 קוט״ש.']);
  expect(readingsText([step({ kind: 'held' })], 'energy').rows).toEqual(['המונה לוח ראשי שלח ב־10 בספטמבר קריאה שגבוהה מהקודמת ב־412.50 קוט״ש. היא עוד לא נספרה.']);
  expect(readingsText([step({ kind: 'held', amount: null })], 'energy').rows).toEqual(['המונה לוח ראשי שלח ב־10 בספטמבר קריאה נמוכה מהקודמת. היא עוד לא נספרה.']);
  expect(readingsText([step({ kind: 'uncounted', amount: '150066.00' })], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־150066.00 קוט״ש. הקפיצה לא נספרה בחשבון.']);
  // METER-LEVEL-MEMORY-2800: what is missing if the counter began again, and what false numbers added
  expect(readingsText([step({ kind: 'maybe_reset', amount: '63.47' })], 'energy').rows).toEqual(['המונה לוח ראשי הראה ב־10 בספטמבר מספר נמוך וחזר לרמה שלו. אם הוא התאפס אז, חסרים 63.47 קוט״ש ממה שהוא מדד.']);
  expect(readingsText([step({ kind: 'overcounted', amount: '9.00' })], 'water').rows).toEqual(['המונה לוח ראשי הראה מספרים שגויים וחזר לרמה שלו ב־10 בספטמבר. נספרו בו עד 9.00 מ״ק יותר ממה שהוא מדד.']);
  expect(smallSteps([step({ kind: 'overcounted', amount: '0.30' })], 'energy').rows[0]).toContain('נספרו בו עד 0.30 קוט״ש יותר');
  // a jump that the meter took into account itself when it was back, and one that an earlier bill took off as well
  expect(readingsText([step({ kind: 'offset' })], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר ב־412.50 קוט״ש, ואחרי סוף התקופה חזר לרמה שלו. הקפיצה מקוזזת בחשבון הבא, ולכן אי אפשר להוריד אותה כאן.']);
  expect(readingsText([step({ kind: 'taken_twice', amount: '20.00' })], 'water').rows).toEqual(['המונה לוח ראשי חזר לרמה שלו ב־10 בספטמבר, וקפיצה שכבר הורדה בחשבון קודם קוזזה שוב. חסרים 20.00 מ״ק ממה שהוא מדד. תיקון של החשבון הקודם מחזיר אותם.']);
  expect(readingsText([step()], 'water').rows[0]).toContain('412.50 מ״ק');
  expect(readingsText([step({ kind: 'level_down', amount: '900.00' })], 'water').rows).toEqual(['המונה לוח ראשי ירד ב־10 בספטמבר ב־900.00 מ״ק. אם המספר שלפני כן היה שגוי, נספרו בו עד 900.00 מ״ק יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד.']);
});

test('METER-LEVEL-MEMORY-2800: several of one kind say how many, and between which days', () => {
  const many = { count: 3, amount: '90.00', last_day: '2026-09-14' };
  expect(readingsText([step({ ...many, kind: 'maybe_reset' })], 'energy').rows).toEqual(['המונה לוח ראשי הראה 3 פעמים מספר נמוך וחזר לרמה שלו (10 עד 14 בספטמבר). אם הוא התאפס אז, חסרים עד 90.00 קוט״ש ממה שהוא מדד.']);
  expect(smallSteps([step({ ...many, kind: 'overcounted' })], 'water').rows).toEqual(['המונה לוח ראשי הראה 3 פעמים מספרים שגויים וחזר לרמה שלו (10 עד 14 בספטמבר). נספרו בו עד 90.00 מ״ק יותר ממה שהוא מדד.']);
  expect(readingsText([step({ ...many, kind: 'overcounted', last_day: '2026-09-10' })], 'energy').rows[0]).toContain('(10 בספטמבר)');
  expect(readingsText([step({ ...many, kind: 'offset', last_day: '2026-09-10' })], 'energy').rows).toEqual(['המונה לוח ראשי קפץ ב־10 בספטמבר 3 פעמים, 90.00 קוט״ש בסך הכול, ואחרי סוף התקופה חזר לרמה שלו. הקפיצות מקוזזות בחשבון הבא, ולכן אי אפשר להוריד אותן כאן.']);
  expect(smallSteps([step({ ...many, kind: 'taken_twice' })], 'water').rows[0]).toContain('חזר לרמה שלו 3 פעמים (10 עד 14 בספטמבר)');
  expect(readingsText([step({ kind: 'level_down', count: 4, amount: '3500.00' })], 'water').rows).toEqual(['המונה לוח ראשי ירד 4 פעמים (10 בספטמבר), 3500.00 מ״ק בסך הכול. אם המספרים שלפני כן היו שגויים, נספרו בו עד 3500.00 מ״ק יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד.']);
});

test('METER-REPLAY-2820: old numbers that were not counted are asked about, and the bill is probably right', () => {
  const old = { kind: 'old_numbers', amount: null } as const;
  expect(readingsText([step(old)], 'energy').rows).toEqual(['המונה לוח ראשי הראה ב־10 בספטמבר מספרים שגויים או ישנים. הם לא נספרו בחשבון הזה, וכנראה הוא נכון. כדאי להשוות למספר שעל המונה לפני שמאשרים.']);
  expect(readingsText([step({ ...old, count: 2, last_day: '2026-09-14' })], 'water').rows).toEqual(['המונה לוח ראשי הראה פעמיים מספרים שגויים או ישנים (10 עד 14 בספטמבר). הם לא נספרו בחשבון הזה, וכנראה הוא נכון. כדאי להשוות למספר שעל המונה לפני שמאשרים.']);
});

test('METER-LEVEL-MEMORY-2800: a meter that the bill takes off says so in every line, and its limit is as of any meter', () => {
  const said = 'המונה הזה מוחסר בחשבון.';
  for (const kind of ['jump', 'uncounted', 'reset', 'held', 'level_down', 'maybe_reset', 'overcounted', 'old_numbers', 'offset', 'taken_twice'] as const)
    for (const count of [1, 3]) {
      expect(readingsText([step({ kind, count, subtracted: true })], 'energy').rows[0]).toMatch(new RegExp(`\\. ${said}$`));
      expect(readingsText([step({ kind, count })], 'energy').rows[0]).not.toContain('מוחסר');
    }
  expect(smallSteps([step({ kind: 'overcounted', amount: '0.30', subtracted: true })], 'water').rows[0]).toContain(said);
  expect(readingsText([step({ kind: 'low_limit', pace: 640_000, subtracted: true })], 'energy').rows[0]).not.toContain('מוחסר');
});

test('BILL-SUBTRACTED-SILENT-2820: a meter that is taken off and did not report says since when, that the bill may be too high, and no amount', () => {
  const silent = { kind: 'subtracted_silent' as const, at: '2026-09-12T04:15:00Z', amount: null, subtracted: true };
  for (const medium of ['energy', 'water'] as const) {
    expect(readingsText([step(silent)], medium).rows).toEqual(['המונה לוח ראשי מוחסר בחשבון, והוא לא מדווח מאז 12.09.2026 07:15. מה שהוא מדד אחר כך עוד לא הוחסר, ולכן ייתכן שהחשבון גבוה מדי. כדאי להנפיק אחרי שהמונה ידווח שוב.']);
    expect(readingsText([step({ ...silent, count: 0 })], medium).rows).toEqual(['המונה לוח ראשי מוחסר בחשבון, ועוד לא התקבלה ממנו אף קריאה. לא הוחסר ממנו דבר, ולכן ייתכן שהחשבון גבוה מדי. כדאי להנפיק אחרי שהמונה ידווח.']);
  }
  const said = (action: string, details: Record<string, unknown>) => eventText({ at: '2026-10-01T06:00:00Z', action, details, actor: { kind: 'user', display_name: 'דנה' } });
  expect(said('reading_waits', { why: ['meter_silent', 'meter_reading'] })).toBe('מונה שמוחסר בחשבון לא דיווח, לאישור');
  expect(said('reading_waits', { why: ['meter_reading'] })).toBe('בתקופה יש קריאה חריגה של מונה, לאישור');
  expect(said('issue_confirmed', { bills: [], readings: [{ kind: 'subtracted_silent' }], reason: 'הדייר בחו״ל' })).toBe('הונפק אחרי אישור שמונה שמוחסר בו לא דיווח, דנה. הסיבה: הדייר בחו״ל');
  expect(said('issue_confirmed', { bills: [], readings: [{ kind: 'subtracted_silent' }, { kind: 'jump' }] })).toContain('קריאה חריגה של מונה');
});

test('WATER-CLIMB-WARN-2810: a climb beside a fall is a warning of its own, and not one of the small lines', () => {
  const climbed = step({ kind: 'climbed', amount: '21.932' });
  expect(climbedText([step(), climbed], 'water').rows).toEqual(['המונה לוח ראשי עלה ב־10 בספטמבר בבת אחת ב־21.932 מ״ק, וסמוך לתקופת החשבון גם ירד. אם העלייה שגויה, נספרו בו עד 21.932 מ״ק יותר ממה שהוא מדד. כדאי לבדוק את המונה לפני ההנפקה.']);
  expect(climbedText([step({ kind: 'climbed', amount: '84.372', count: 2, last_day: '2026-09-14', subtracted: true })], 'water').rows).toEqual(['המונה לוח ראשי עלה בבת אחת פעמיים (10 עד 14 בספטמבר), 84.372 מ״ק בסך הכול, וסמוך לתקופת החשבון גם ירד. אם העליות שגויות, נספרו בו עד 84.372 מ״ק יותר ממה שהוא מדד. כדאי לבדוק את המונה לפני ההנפקה. המונה הזה מוחסר בחשבון.']);
  expect(smallSteps([step(), climbed], 'water').rows).toHaveLength(1);
  expect(smallSteps([climbed], 'water').rows).toEqual([]);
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

test('the final reading of a replaced meter that was not counted: how much, why, and without an amount when nobody knows', () => {
  expect(smallSteps([step({ kind: 'final_above_limit', amount: '500.00' }), step({ kind: 'final_unclear', amount: '5.000' })], 'energy').rows).toEqual([
    'בהחלפת המונה לוח ראשי ב־10 בספטמבר לא נספרו 500.00 קוט״ש: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד.',
    'בהחלפת המונה לוח ראשי ב־10 בספטמבר לא נספרו 5.000 קוט״ש: הקריאה האחרונה לפני ההחלפה לא הייתה ברורה.',
  ]);
  expect(smallSteps([step({ kind: 'final_above_limit', amount: null })], 'water').rows).toEqual(['בהחלפת המונה לוח ראשי ב־10 בספטמבר הקריאה הסופית לא נספרה: היא הייתה מעל מה שהמונה יכול למדוד.']);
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

test('TURNOVER-HOUR-REST-2810: hours of a quiet meter that are on nobody\'s bill, before the last bill and before the first one', () => {
  const quiet = { meter: { id: 'm1', name: 'לוח ראשי' }, from: '2026-09-12T05:00:00Z', to: '2026-09-12T11:00:00Z', amount: null, bill: null, change: null, correction_id: null, subtracted: false };
  expect(unbilledText([quiet], 'energy').rows).toEqual([
    'המונה לוח ראשי לא דיווח מ־12.09.2026 08:00 עד 14:00. מה שנצרך בשעות האלה לא יהיה בחשבון של אף אחד. כדאי להנפיק אחרי שהמונה ידווח שוב.',
  ]);
  const known = { ...quiet, to: '2026-09-13T06:00:00Z', amount: '6.00', bill: { id: 'b1', number: '2026-09-0007' }, change: '6.00' };
  expect(unbilledText([known], 'energy').rows).toEqual([
    'המונה לוח ראשי מדד 6.00 קוט״ש מ־12.09.2026 08:00 עד 13.09.2026 09:00, והם לא בחשבון של אף אחד. אפשר להוסיף אותם בתיקון של חשבון 2026-09-0007.',
  ]);
  expect(unbilledText([{ ...known, bill: { id: 'other', number: '' }, change: null }], 'energy').rows).toEqual([
    'המונה לוח ראשי מדד 6.00 קוט״ש מ־12.09.2026 08:00 עד 13.09.2026 09:00, והם לא בחשבון של אף אחד. אפשר לתקן את זה בחשבון שאינו בהרשאה שלך.',
  ]);
  expect(unbilledText([quiet, quiet, quiet], 'water')).toMatchObject({ more: 'ועוד 1' });
});

test('UNBILLED-CHANGE-2820: what a correction does to the other bill, when it is not what the meter counted', () => {
  const at = { from: '2026-09-12T05:00:00Z', to: '2026-09-12T11:00:00Z', correction_id: null as string | null, subtracted: false };
  const hours = (name: string, amount: string, change: string | null, no = '7') => ({ ...at, meter: { id: name, name }, amount, change, bill: { id: `b${no}`, number: no } });
  const of = (medium: 'energy' | 'water', ...list: ReturnType<typeof hours>[]) => unbilledText(list, medium);
  expect(of('energy', hours('א', '12.67', '12.67')).changes.rows).toEqual([]);
  const less = of('energy', hours('א', '12.67', '-12.67'));
  expect(less.rows).toEqual(['המונה א מדד 12.67 קוט״ש מ־12.09.2026 08:00 עד 14:00, והם לא בחשבון של אף אחד.']);
  expect(less.changes.rows).toEqual(['תיקון של חשבון 7 יוריד ממנו 12.67 קוט״ש.']);
  expect(of('energy', hours('א', '12.67', '6.34')).changes.rows).toEqual(['תיקון של חשבון 7 יוסיף לו 6.34 קוט״ש.']);
  expect(of('water', hours('א', '0.100', '0.000'), hours('ב', '0.100', '0.000'))).toMatchObject({ rows: [{}, {}].map(() => expect.stringMatching(/של אף אחד\.$/)), changes: { rows: ['תיקון של חשבון 7 לא ישנה אותו.'], more: '', drafts: [null] } });
  // the change of a bill with two of the meters is not that of either, also when the numbers are the same
  expect(of('energy', hours('א', '2.00', '2.00'), hours('ב', '0.01', '2.00')).changes.rows).toEqual(['תיקון של חשבון 7 יוסיף לו 2.00 קוט״ש.']);
  expect(of('energy', hours('א', '2.00', null)).changes.rows).toEqual(['כמה ישתנה חשבון 7 ייראה בתיקון שלו.']);
  expect(of('energy', hours('ב', '3.00', '3.00', '8'), hours('ג', '1.00', '-1.00', '9')).changes).toMatchObject({ rows: ['תיקון של חשבון 9 יוריד ממנו 1.00 קוט״ש.'], more: '' });
  const quiet = { ...at, meter: { id: 'm', name: 'מ' }, amount: null, change: null, bill: null, subtracted: true };
  expect(unbilledText([quiet], 'energy')).toMatchObject({ rows: [expect.stringMatching(/אחרי שהמונה ידווח שוב\. המונה הזה מוחסר בחשבון\.$/)], changes: { rows: [], more: '', drafts: [] } });
  // a correction that was begun already is opened, also when it adds just what the meter counted
  const begun = of('energy', { ...hours('א', '12.67', '12.67'), correction_id: 'd1' });
  expect(begun.rows[0]).toMatch(/של אף אחד\.$/);
  expect(begun.changes).toEqual({ rows: ['תיקון של חשבון 7 יוסיף לו 12.67 קוט״ש.'], more: '', drafts: [{ id: 'b7', draft: 'd1' }] });
  const many = unbilledText(['1', '2', '3', '4', '5'].map((no) => hours(`מ${no}`, '1.00', '-1.00', no)), 'energy');
  expect([many.rows.length, many.more, many.changes.rows.length, many.changes.more]).toEqual([1, 'ועוד 4', 1, 'ועוד 4']);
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
  expect(waitsText({ waits_for: 'previous_bill', waits_for_period: { from: '2026-09-01', to: '2026-09-30' } }, 'energy')).toBe('מחכה להנפקת החשבון של ספטמבר');
  expect(waitsText({ waits_for: 'previous_bill', waits_for_period: { from: '2026-08-10', to: '2026-09-09' } }, 'energy')).toBe('מחכה להנפקת החשבון של 10.08.2026 - 09.09.2026');
  expect(waitsText({ waits_for: 'meter_reading' }, 'energy')).toContain('קריאה חריגה של מונה');
  expect(waitsText({ waits_for: 'meter_silent' }, 'energy')).toBe('מחכה לאישור: מונה שמוחסר בחשבון לא דיווח, וייתכן שהסכום גבוה מדי'); // BILL-SUBTRACTED-SILENT-2820
  expect(waitsText({ waits_for: 'auto_failed' }, 'energy')).toBe('מחכה לאישור: בהפקה האוטומטית הייתה תקלה'); // BILL-SAME-DAYS-REST-2810
  for (const medium of ['energy', 'water'] as const) expect(waitsText({ waits_for: 'part_measured' }, medium)).toBe('מחכה לאישור: מונה אחד או יותר נמדד רק בחלק מהתקופה'); // ELEC-PART-MEASURED-HOLD-2830
  expect(waitsText({ waits_for: 'meter_climb' }, 'energy')).toBe('מחכה לאישור: ייתכן שנספר יותר מדי חשמל, בגלל עלייה פתאומית של מונה');
  expect(waitsText({ waits_for: 'meter_climb' }, 'water')).toBe('מחכה לאישור: ייתכן שנספרו יותר מדי מים, בגלל עלייה פתאומית של מונה');
});

test('a bill that was issued automatically with a climb says it, in the unit of the bill', () => {
  const details = { meter: 'לוח ראשי', kwh: '745.01', day: '2026-10-30', last_day: '2026-10-30' };
  const said = 'החשבון יצא אוטומטית עם אזהרה: המונה לוח ראשי עלה בבת אחת ב־745.01 קוט״ש ב־30 באוקטובר, וסמוך לתקופת החשבון גם ירד. כדאי לבדוק את המונה.';
  expect(eventText({ at: '', action: 'climb_told', details })).toBe(said);
  expect(climbToldText({ ...details, m3: '3.726' }, 'water')).toBe(said.replace('745.01 קוט״ש', '3.726 מ״ק'));
});

test('the history: who took a jump off is beside the line, how much and why are in it', () => {
  const at = { at: '', actor: { kind: 'user' as const, display_name: 'דנה' } };
  const details = { meter: 'לוח ראשי', kwh: '400.00', jump: '400.90', reason: 'תקלה' };
  expect(eventText({ ...at, action: 'jump_removed', details })).toBe('הורדו 400.00 קוט״ש מהמונה לוח ראשי, קפיצה של 400.90, דנה. הסיבה: תקלה');
  expect(eventText({ ...at, action: 'jump_restored', details })).toBe('הקפיצה של המונה לוח ראשי הוחזרה לחשבון, 400.00 קוט״ש, דנה. הסיבה: תקלה');
  expect(eventText({ ...at, action: 'jump_removed', details: { ...details, rescaled: true } })).toBe('תוקן היחס או הכיול של המונה לוח ראשי, ולכן גם מה שהורד בגלל הקפיצה: עכשיו 400.00 קוט״ש');
  expect(eventText({ ...at, action: 'jump_restored', details: { ...details, returned: true } })).toBe('המונה לוח ראשי חזר לרמה שלו, והקפיצה כבר קוזזה. לכן בוטלה ההורדה של 400.00 קוט״ש');
  expect(eventText({ ...at, action: 'jump_removed', details: { ...details, returned: true } })).toBe('המונה לוח ראשי חזר לרמה שלו, וחלק מהקפיצה כבר קוזז. עכשיו יורדים 400.00 קוט״ש');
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
