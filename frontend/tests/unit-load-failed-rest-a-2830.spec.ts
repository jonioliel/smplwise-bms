import { expect, test } from '@playwright/test';
import { joinAudit } from '../src/screens/audit-logic';

// LOAD-FAILED-REST-A-2830: the permission log is joined from two reads that are each cut by a limit; where it is cut is told, and no row
// is shown from a time of which the other read is missing.
//   npx playwright test -c playwright.unit.config.ts tests/unit-load-failed-rest-a-2830.spec.ts

const rows = (...at: string[]) => at.map((a) => ({ at: a }));

test('two whole reads: everything, newest first, and no cut', () => {
  expect(joinAudit([{ rows: rows('09', '05'), limit: 2 }, { rows: rows('07'), limit: 2 }])).toEqual({ rows: rows('09', '07', '05'), since: null });
  expect(joinAudit([{ rows: [], limit: 2 }, { rows: [], limit: 2 }])).toEqual({ rows: [], since: null });
});

test('a read with one row over its limit is cut, and the older rows of the other read are left out with it', () => {
  expect(joinAudit([{ rows: rows('09', '08', '06'), limit: 2 }, { rows: rows('085', '03'), limit: 2 }])).toEqual({ rows: rows('09', '085', '08'), since: '08' });
});

test('both are cut: the later of the two ends', () => {
  expect(joinAudit([{ rows: rows('09', '02', '01'), limit: 2 }, { rows: rows('08', '07', '06'), limit: 2 }])).toEqual({ rows: rows('09', '08', '07'), since: '07' });
});
