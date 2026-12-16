import { test, expect } from '@playwright/test';
import { changeLines, fileHref, fileRouteOf, moneyText, PAGE_MAX, pagesOf, rowsThatFit, spanOf, whenText } from '../src/tenants/file-logic';

// TENANTS-FILE-2690: the pure rules of the resident file (src/tenants/file-logic.ts).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-file-2690.spec.ts
// Invented sample data only.

test('the address: #/tenants/residents/file/<card|unit>/<id>, nothing else', () => {
  expect(fileRouteOf(['tenants', 'residents', 'file', 'card', 'c1'])).toEqual({ scope: 'card', id: 'c1' });
  expect(fileRouteOf(['tenants', 'residents', 'file', 'unit', 'u5'])).toEqual({ scope: 'unit', id: 'u5' });
  expect(fileRouteOf(['tenants', 'residents'])).toBeNull();
  expect(fileRouteOf(['tenants', 'residents', 'file', 'card'])).toBeNull();
  expect(fileRouteOf(['tenants', 'residents', 'file', 'building', 'b1'])).toBeNull();
  expect(fileRouteOf(['tenants', 'payments', 'file', 'card', 'c1'])).toBeNull();
  expect(fileRouteOf(undefined)).toBeNull();
  expect(fileHref('card', 'c 1')).toBe('#/tenants/residents/file/card/c%201');
});

test('a page is what the panel holds: at least one row, never more than the server answers', () => {
  expect(rowsThatFit(300, 52, 6)).toBe(5); // (300 + 6) / 58
  expect(rowsThatFit(40, 52, 6)).toBe(1);
  expect(rowsThatFit(0, 52, 6)).toBe(1);
  expect(rowsThatFit(100_000, 52, 6)).toBe(PAGE_MAX);
  expect(pagesOf(0, 5)).toBe(1);
  expect(pagesOf(11, 5)).toBe(3);
  expect(spanOf(3, 5, 11)).toEqual({ from: 11, to: 11 });
  expect(spanOf(1, 5, 0)).toEqual({ from: 0, to: 0 });
});

test('a history row: "from -> to" per field, a note as its name only, nothing else', () => {
  expect(changeLines({ name: { from: 'דנה לוי', to: 'דנה לוי-כהן' }, phone: { from: '··01', to: '··77' }, note: { changed: true }, inquiry: 'i1' })).toEqual([
    { field: 'name', from: 'דנה לוי', to: 'דנה לוי-כהן', bare: false },
    { field: 'phone', from: '··01', to: '··77', bare: false },
    { field: 'note', from: '', to: '', bare: true },
  ]);
  expect(changeLines({ lives_until: { from: null, to: '2027-03-01' } })).toEqual([{ field: 'lives_until', from: '', to: '2027-03-01', bare: false }]);
  expect(changeLines(null)).toEqual([]);
});

test('a due day stays a day; an instant is the day and the time; money in whole units', () => {
  expect(whenText('2027-03-10')).toBe('10.03.2027');
  expect(whenText('2027-03-10', 'en')).toBe('10/03/2027');
  expect(whenText('')).toBe('');
  expect(whenText('2027-03-10T09:05:00Z')).toMatch(/^\d\d\.\d\d\.2027 \d\d:\d\d$/);
  expect(moneyText(25000)).toBe('250');
  expect(moneyText(120050)).toBe('1200.50');
});
