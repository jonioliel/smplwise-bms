import { test, expect } from '@playwright/test';
import { applyTenants } from '../src/tenants/shell';
import { isBusinessUnit, peopleCount, unitPeople } from '../src/tenants/people-count';
import { groupOf } from '../src/tenants/logic';

// COUNT-BY-TYPE-2810: "2 דיירים" or "2 עסקים" by the type of the units, both in a mixed list, or one word for everybody.
//   npx playwright test -c playwright.unit.config.ts tests/unit-count-by-type-2810.spec.ts
test.afterEach(() => void applyTenants(false));

test('by type: residents, businesses, both - and one of each reads as one', () => {
  applyTenants(true, 'residential');
  expect([[2, 0], [1, 0], [2, 2], [1, 1], [5, 3], [3, 1], [2, 1]].map(([n, b]) => peopleCount(n, b))).toEqual([
    '2 דיירים', 'דייר אחד', '2 עסקים', 'עסק אחד', '2 דיירים ו־3 עסקים', '2 דיירים ועסק אחד', 'דייר אחד ועסק אחד']);
  expect([[2, 0], [1, 0], [2, 2], [1, 1], [5, 3], [2, 1]].map(([n, b]) => peopleCount(n, b, undefined, 'en'))).toEqual([
    '2 residents', '1 resident', '2 businesses', '1 business', '2 residents and 3 businesses', '1 resident and 1 business']);
});

test('one word for everybody: the word of the site', () => {
  expect(applyTenants(true, 'residential', 'one_word')).toBe(true);
  expect(applyTenants(true, 'residential', 'one_word')).toBe(false);
  expect(peopleCount(5, 3)).toBe('5 דיירים');
  expect(peopleCount(1, 1, 'mixed')).toBe('דייר אחד');
  expect(peopleCount(5, 0, 'commercial')).toBe('5 עסקים');
  expect(applyTenants(true, 'residential', 'bogus')).toBe(true); // anything else is the default
  expect(peopleCount(3, 3)).toBe('3 עסקים');
});

test('a unit: a shop and an office are businesses, a home is not, the rest follow the site', () => {
  applyTenants(true, 'residential');
  const of = (kind: string, type: string | null = kind) => (['residential', 'mixed', 'commercial'] as const).map((k) => isBusinessUnit({ kind, type }, k));
  expect(of('shop')).toEqual([true, true, true]);
  expect(of('office', 'floor')).toEqual([true, true, true]);
  expect(of('apartment')).toEqual([false, false, false]);
  expect(of('apartment', 'room')).toEqual([false, false, false]);
  expect(of('apartment', 'unit')).toEqual([false, false, true]);
  expect(of('storage')).toEqual([false, false, true]);
  expect(unitPeople(2, { kind: 'shop', type: 'shop' }, 'mixed')).toBe('2 עסקים');
  expect(unitPeople(1, { kind: 'apartment', type: 'apartment' }, 'commercial')).toBe('דייר אחד');
});

test('the setting stands with the unit types', () => {
  expect(groupOf('count.words')).toBe('types');
});
