import { expect, test } from '@playwright/test';
import { nextTry, notMadeDays, notMadeHead, whyNotMade } from '../src/electricity/bills-not-made-text';

// BILL-FAIL-SHOWN-2820: the words of the automatic bills that were not made.
//   npx playwright test -c playwright.unit.config.ts tests/unit-bill-fail-shown-2820.spec.ts --workers=1
test('how many groups of meters, one said as one', () => {
  expect(notMadeHead(1)).toBe('בקבוצת מונים אחת החשבון לא הופק');
  expect(notMadeHead(3)).toBe('ב־3 קבוצות מונים החשבון לא הופק');
});

test('the oldest days that are missing, and how many more', () => {
  const period = { from: '2026-08-01', to: '2026-08-31' };
  const days = notMadeDays({ period, periods: 1 });
  expect(days).toContain('31');
  expect(notMadeDays({ period, periods: 2 })).toBe(`${days} ועוד תקופה אחת`);
  expect(notMadeDays({ period, periods: 4 })).toBe(`${days} ועוד 3 תקופות`);
  expect(notMadeDays({ period: { from: '2026-08-05', to: '2026-08-05' }, periods: 1 }), 'one day is not a range').not.toContain(' - ');
});

test('a reason a person can fix is said; any other code is a fault and is never shown', () => {
  expect(whyNotMade('tariff_missing')).toContain('אין מחיר בתוקף');
  expect(whyNotMade('formula_negative')).toContain('שלילית');
  expect(whyNotMade('needs_interval_data')).toBe(whyNotMade('tou_needs_interval_data'));
  for (const code of ['internal', 'validation', 'pdf_timeout', 'something_new', 'constructor', 'period_overlap']) expect(whyNotMade(code)).toBe('הייתה תקלה בהפקה.');
});

test('the next try, when there is one', () => {
  expect(nextTry({ next_try_at: null })).toBe('');
  expect(nextTry({ next_try_at: '2026-10-02T15:00:00Z' })).toContain('ניסיון הבא: ');
});
