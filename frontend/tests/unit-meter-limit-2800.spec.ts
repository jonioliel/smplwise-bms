/** METER-LIMIT-FIELD-2800: what the limit of a meter may be, and what its transformer says. The dialog is in unit-meter-limit-pages-2800.spec.ts. */
import { expect, test } from '@playwright/test';
import { ApiError } from '../src/api/client';
import { farFrom, limitOf, storeLimit, transformerLimit } from '../src/electricity/meter-limit';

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

test('a comma is between thousands where one can be, and otherwise a decimal point: 0,125 is never 125', () => {
  expect(['0,125', '0,5', '00,125', '1,125', '1,125.5', '1000,125', '12,5'].map((t) => limitOf(t, 'electricity'))).toEqual([0.125, 0.5, 0.125, 1125, 1125.5, 1000.125, 12.5]);
  expect(['1,2,3', '0,125,000', '1,,000', ',125', '125,'].map((t) => limitOf(t, 'electricity'))).toEqual([null, null, null, null, null]);
});

test('ten times the limit or a tenth of it is asked about: MW for kW, cubic metres for litres, watts for kW', () => {
  expect([farFrom(1000, 0.69), farFrom(20_000, 6), farFrom(100, 5000)]).toEqual([{ more: false, times: 1449 }, { more: false, times: 3333 }, { more: true, times: 50 }]);
  expect([farFrom(100, 1000), farFrom(100, 10)]).toEqual([{ more: true, times: 10 }, { more: false, times: 10 }]);
  expect([farFrom(100, 999), farFrom(100, 10.1), farFrom(100, 100), farFrom(100, null), farFrom(0, 50)]).toEqual([null, null, null, null, null]);
});

type M = { limit: number; name: string; revision: number };
/** A meter on the server that somebody else changes to `other` before the first save. */
const server = (other: Partial<M>) => {
  let now: M = { limit: 100, name: 'א', revision: 1 };
  let mine = now;
  now = { ...now, ...other, revision: 2 };
  const save = (n: number) => storeLimit(mine, () => Promise.resolve((mine = now)), (m) => m.limit, (m) => {
    if (m.revision !== now.revision) return Promise.reject(new ApiError(409, { code: 'revision_conflict', user_message: '', retryable: false, correlation_id: '', details: {} }));
    now = { ...now, limit: n, revision: now.revision + 1 };
    return Promise.resolve();
  });
  return { save, stored: () => now };
};

test('another limit that was stored meanwhile is not written over in silence, and is when the person saves again', async () => {
  const s = server({ limit: 690 });
  expect([await s.save(250), s.stored().limit]).toEqual([690, 690]);
  expect([await s.save(250), s.stored().limit]).toEqual([null, 250]);
});

test('another thing of the meter that was changed meanwhile is kept, and nobody is asked', async () => {
  const s = server({ name: 'ב' });
  expect([await s.save(250), s.stored().limit, s.stored().name]).toEqual([null, 250, 'ב']);
});

test('a refusal is not a change by somebody else', async () => {
  const no = new ApiError(403, { code: 'forbidden', user_message: '', retryable: false, correlation_id: '', details: {} });
  await expect(storeLimit({ limit: 100 }, () => Promise.reject(new Error('read again')), (m) => m.limit, () => Promise.reject(no))).rejects.toBe(no);
});
