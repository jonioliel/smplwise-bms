import { expect, test } from '@playwright/test';
import { periodName } from '../src/home/home-p3-logic';

// HOME-BILL-PERIOD-2850: the electricity bill of the home app names a month only when the period is all of it; any other days are said by their dates.

for (const [from, to, said, why] of [
  ['2026-10-01', '2026-10-15', '1.10 - 15.10', 'from the 1st, over before the month is'],
  ['2026-10-01', '2026-10-30', '1.10 - 30.10', 'one day short of the month'],
  ['2026-10-01', '2026-10-01', '1.10 - 1.10', 'the first day alone'],
  ['2026-10-16', '2026-10-31', '16.10 - 31.10', 'the rest of a month'],
  ['2028-02-01', '2028-02-28', '1.2 - 28.2', 'the 28th of February in a leap year is not its last day'],
  ['2026-10-01', '2026-11-30', '1.10 - 30.11', 'two whole months'],
  ['2026-10-20', '2026-11-19', '20.10 - 19.11', 'over the end of a month'],
  ['2026-12-15', '2027-01-14', '15.12 - 14.1', 'over the end of a year'],
  ['2026-12-01', '2027-12-31', '1.12 - 31.12', 'the same month of the next year'],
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
