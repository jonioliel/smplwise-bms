import { test, expect } from '@playwright/test';
import type { UsageKind } from '../src/resident/api';
import * as L from '../src/resident/bills-logic';
import type { Lang } from '../src/resident/text';

// RESIDENT-BILLS-TURNOVER-HOUR-2810: a bill or a month that begins, or ends, at the hour of a turnover says that hour, and one of whole days
// reads exactly as before (docs/changes/RESIDENT-BILLS-TURNOVER-HOUR-2810.md). Node only; invented data.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-bills-hour-2810.spec.ts

const LANGS: Lang[] = ['he', 'en', 'ar', 'ru'];
const DEC = { start: '2026-12-01', end: '2026-12-31' };
type Month = UsageKind['months'][number];

test.describe('RESIDENT-BILLS-TURNOVER-HOUR-2810 the hour in the words of a period', () => {
  test('whole days read as before, also when the gate sends the keys empty', () => {
    for (const lang of LANGS) {
      for (const p of [DEC, { start: '2026-12-05', end: '2026-12-09' }, { start: '2026-12-05', end: '2026-12-05' }, { start: '2026-12-15', end: '2027-01-14' }]) {
        expect(L.periodText(lang, p)).not.toMatch(/\d\d:\d\d/);
        expect(L.periodText(lang, { ...p, start_time: null, end_time: null })).toBe(L.periodText(lang, p));
        expect(L.rangeText(lang, { ...p, start_time: null, end_time: null })).toBe(L.rangeText(lang, p));
      }
    }
    expect(L.periodText('he', DEC)).toBe('דצמבר 2026');
  });

  test('the hour stands beside its own day', () => {
    for (const lang of LANGS) {
      const day = (d: string) => L.dayText(lang, d);
      expect(L.rangeText(lang, { start: '2026-12-05', end: '2027-01-04', start_time: '14:00' })).toBe(`${day('2026-12-05')}, 14:00 - ${day('2027-01-04')}`);
      expect(L.rangeText(lang, { start: '2026-12-05', end: '2027-01-04', end_time: '14:00' })).toBe(`${day('2026-12-05')} - ${day('2027-01-04')}, 14:00`);
      const one = L.rangeText(lang, { start: '2026-12-01', end: '2026-12-05', end_time: '14:00' });
      expect(one.endsWith(`${day('2026-12-05')}, 14:00`)).toBe(true);
      expect(one.match(/20\d\d/g)).toEqual(['2026']);
    }
  });

  test('a period inside one day says from which hour until which', () => {
    const at = { start: '2026-12-05', end: '2026-12-05' };
    for (const lang of LANGS) {
      const day = L.dayText(lang, '2026-12-05');
      expect(L.periodText(lang, { ...at, start_time: '10:00', end_time: '16:00' })).toBe(`${day}, 10:00 - 16:00`);
      expect(L.periodText(lang, { ...at, end_time: '10:00' })).toBe(`${day}, 00:00 - 10:00`);
      expect(L.periodText(lang, { ...at, start_time: '16:00' })).toBe(`${day}, 16:00 - 24:00`);
    }
  });

  test('a month that is cut by an hour is no whole month: not by its name, and not beside the month before', () => {
    for (const cut of [{ start_time: '08:00' }, { end_time: '20:00' }]) {
      expect(L.periodText('en', { ...DEC, ...cut })).not.toBe('December 2026');
      const months: Month[] = [
        { month: '2026-11', quantity: '300', complete: true, period: { start: '2026-11-01', end: '2026-11-30' } },
        { month: '2026-12', quantity: '310', complete: true, period: { ...DEC, ...cut } },
        { month: '2027-01', quantity: '320', complete: true, period: { start: '2027-01-01', end: '2027-01-31' } },
      ];
      expect(L.changeOf(months, 1)).toBeNull();
      expect(L.changeOf(months, 2)).toBeNull();
      expect(L.changeOf([months[0], { ...months[1], period: DEC }], 1)).toBe(10);
    }
  });
});
