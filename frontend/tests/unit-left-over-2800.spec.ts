import { expect, test } from '@playwright/test';
import type { CustomerMay } from '../src/api/generated/wire-customers';
import { leftOverOf } from '../src/customer-card/left-over';

// CUSTOMER-ERASE-NUMBER-2800: which details the customer's card asks about, and who may decide. No page is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-left-over-2800.spec.ts --workers=1

const may = (...details: string[]): CustomerMay => ({ details, water_details: false, gives_bills: false, entry_day: false, separate: false, turns: [] });

test('a card of an older answer, or with nothing left, asks nothing', () => {
  expect(leftOverOf({})).toEqual([]);
  expect(leftOverOf({ left_over: [], may: may('email') })).toEqual([]);
});

test('each detail by itself: only whoever may change it decides, and an unknown one is not asked about', () => {
  expect(leftOverOf({ left_over: ['tax_id', 'email', 'other'], may: may('email', 'phone') })).toEqual([{ field: 'email', may: true }, { field: 'tax_id', may: false }]);
  expect(leftOverOf({ left_over: ['address', 'phone'], may: null })).toEqual([{ field: 'phone', may: false }, { field: 'address', may: false }]);
});
