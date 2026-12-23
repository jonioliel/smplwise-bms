/** METER-LIMIT-FIELD-2800: what the limit of a meter may be, and what its transformer says. The dialog is in unit-meter-limit-pages-2800.spec.ts. */
import { expect, test } from '@playwright/test';
import { limitOf, transformerLimit } from '../src/electricity/meter-limit';

test('a transformer loaded to the full, three phases, a secondary of 5 A: the rule the server uses when a meter is connected', () => {
  // services/meter_connect.power_limit
  expect(transformerLimit(40)).toEqual({ amps: 200, kw: 140 });
  expect(transformerLimit(80)).toEqual({ amps: 400, kw: 280 });
  expect(transformerLimit(200), 'exactly 690 stays 690').toEqual({ amps: 1000, kw: 690 });
  expect(transformerLimit(5000), 'never above what the server takes').toEqual({ amps: 25_000, kw: 10_000 });
});

test('a meter with no transformer is offered nothing', () => {
  for (const ratio of [1, 0, null, undefined]) expect(transformerLimit(ratio)).toBeNull();
});

test('what was typed: a number above 0, up to what the server takes', () => {
  expect([' 250 ', '62.5', '62,5', '1,000', '10,000'].map((t) => limitOf(t, 'electricity'))).toEqual([250, 62.5, 62.5, 1000, 10_000]);
  expect(['', '0', '-5', '10001', 'abc', '1e3', '5 kW'].map((t) => limitOf(t, 'electricity'))).toEqual([null, null, null, null, null, null, null]);
  expect([limitOf('20000', 'water'), limitOf('1,000,000', 'water'), limitOf('1000001', 'water')]).toEqual([20_000, 1_000_000, null]);
});
