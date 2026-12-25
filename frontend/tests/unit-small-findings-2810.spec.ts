import { expect, test } from '@playwright/test';
import { whole, figureOf } from '../src/customer-card/words';
import { amount } from '../src/customer-card/turnover-words';

// SMALL-FINDINGS-2810: a small amount is never shown as zero (less than 5 litres of water of empty days was "0"), and nothing else changes.
//   npx playwright test -c playwright.unit.config.ts tests/unit-small-findings-2810.spec.ts

test('the amount of a turnover: less than 5 litres is not zero; the rest reads as before', () => {
  expect(amount('0.004', 'm3')).toBe('0.004 מ״ק');
  expect(amount('0.001', 'm3')).toBe('0.001 מ״ק');
  expect(amount('0.004', 'kWh')).toBe('0.004 קוט״ש');
  expect(amount('0.000', 'm3'), 'nothing was used').toBe('0 מ״ק');
  expect(amount('0.005', 'm3')).toBe('0.01 מ״ק');
  expect(amount('0.35', 'm3')).toBe('0.35 מ״ק');
  expect(amount('1412.356', 'm3')).toBe('1,412.36 מ״ק');
  expect(amount('250', 'kWh')).toBe('250 קוט״ש');
});

test('the whole figures of the customer card: a month of 300 litres is not zero', () => {
  expect(whole(0.3)).toBe('0.3');
  expect(whole('0.042')).toBe('0.04');
  expect(whole(0)).toBe('0');
  expect(whole(0.5)).toBe('1');
  expect(whole(412.4)).toBe('412');
  expect(whole(1412.6)).toBe('1,413');
});

test('what is less than half a litre, or a rounding of the computer, stays zero; a minus stays a minus', () => {
  expect(figureOf(0.0004, 2)).toBe('0');
  expect(figureOf(1e-12, 0)).toBe('0');
  expect(figureOf(-0.0001, 2), 'no "-0"').toBe('0');
  expect(figureOf(-0.004, 2)).toBe('-0.004');
  expect(figureOf(0.04, 1)).toBe('0.04');
});
