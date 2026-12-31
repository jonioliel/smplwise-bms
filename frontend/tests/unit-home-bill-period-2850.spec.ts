import { expect, test } from '@playwright/test';
import { periodName } from '../src/home/home-p3-logic';

// HOME-BILL-PERIOD-2850: the electricity bill of the home app names a month only when the period is all of it; any other days are said by
// their dates, always with the year (BILL-YEAR-2870, owner answer 40b).

for (const [from, to, said, why] of [
  ['2026-10-01', '2026-10-15', '1.10.2026 - 15.10.2026', 'from the 1st, over before the month is'],
  ['2026-10-01', '2026-10-30', '1.10.2026 - 30.10.2026', 'one day short of the month'],
  ['2026-10-01', '2026-10-01', '1.10.2026 - 1.10.2026', 'the first day alone'],
  ['2026-10-16', '2026-10-31', '16.10.2026 - 31.10.2026', 'the rest of a month'],
  ['2028-02-01', '2028-02-28', '1.2.2028 - 28.2.2028', 'the 28th of February in a leap year is not its last day'],
  ['2026-10-01', '2026-11-30', '1.10.2026 - 30.11.2026', 'two whole months'],
  ['2026-10-20', '2026-11-19', '20.10.2026 - 19.11.2026', 'over the end of a month'],
  ['2026-12-15', '2027-01-14', '15.12.2026 - 14.1.2027', 'over the end of a year'],
  ['2026-12-01', '2027-12-31', '1.12.2026 - 31.12.2027', 'the same month of the next year'],
] as const) {
  test(`${from} to ${to}: ${why}`, () => {
    expect(periodName(from, to)).toBe(said);
  });
}

for (const [from, to, said] of [
  ['2026-10-01', '2026-10-31', 'אוקטובר 2026'],
  ['2026-11-01', '2026-11-30', 'נובמבר 2026'],
  ['2026-12-01', '2026-12-31', 'דצמבר 2026'],
  ['2026-02-01', '2026-02-28', 'פברואר 2026'],
  ['2028-02-01', '2028-02-29', 'פברואר 2028'],
] as const) {
  test(`${from} to ${to}: a whole month by its name`, () => {
    expect(periodName(from, to)).toBe(said);
  });
}
