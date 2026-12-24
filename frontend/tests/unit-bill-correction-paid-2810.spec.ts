import { expect, test } from '@playwright/test';
import { paidBefore, wayOf } from '../src/electricity/paid-before';
import { gapOf } from '../src/resident/bills-logic';

// BILL-CORRECTION-PAID-2810: a corrected bill beside the one that was marked as paid - plain logic, no DOM.
const SEALED = { number: '2026-11-0007', total: '743.40', on: '2026-12-09', difference: '-283.20' };

test('below 0 is to refund, above 0 is to add, 0 is no difference; the office and the residents\' page agree', () => {
  for (const [difference, way, sum] of [['-283.20', 'refund', '283.20'], ['283.20', 'add', '283.20'], ['0.00', 'none', '0.00'], ['-0.01', 'refund', '0.01']] as const) {
    expect(wayOf(difference)).toEqual({ way, sum });
    expect(gapOf(difference)).toEqual({ way, sum });
  }
});

test('what is no sum is not read as 0', () => {
  for (const none of [undefined, null, '', 'x', 5, 'NaN', '1e3']) expect(wayOf(none), String(none)).toBeNull();
  for (const none of [undefined, '', 'x']) expect(gapOf(none), String(none)).toBeNull();
});

test('a bill without the section, or with one of another shape, says nothing', () => {
  expect(paidBefore(SEALED)).toEqual({ ...SEALED, way: 'refund', sum: '283.20' });
  for (const none of [undefined, null, {}, [], 'x', { ...SEALED, total: 5 }, { ...SEALED, number: null }, { ...SEALED, difference: undefined }]) expect(paidBefore(none as never), JSON.stringify(none)).toBeNull();
});
