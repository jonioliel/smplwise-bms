/**
 * METER-SETTINGS-2790: what a time on the page "data retention" deletes, how much it can come to, and the words of the times a meter may be quiet.
 * The pages are in unit-meter-settings-pages-2790.spec.ts and electricity-meters.spec.ts.
 */
import { expect, test } from '@playwright/test';
import { estimateBytes, type EnergySettings } from '../src/api/electricity-meters';
import { fixtureSettings } from '../src/electricity/fixtures';
import { cutOf, cuts, fullBytes, usedBytes } from '../src/electricity/retention-logic';
import { silentText, silentTimes } from '../src/electricity/silent-time';

const NOW = Date.parse('2026-12-23T08:30:00Z');
const DAY = 86_400_000;
const ago = (days: number): string => new Date(NOW - days * DAY).toISOString();
const settings = (more: Partial<EnergySettings> = {}): EnergySettings => ({ ...fixtureSettings(NOW), ...more });

test('the moment before which a time deletes is the one the server uses', () => {
  expect(cutOf('raw_retention_days', 30, NOW)).toBe(NOW - 30 * DAY);
  expect(cutOf('measure_detail_days', 1, NOW)).toBe(NOW - DAY);
  // energy_settings.DAYS_PER_MONTH
  expect(cutOf('measure_summary_months', 12, NOW)).toBe(NOW - 12 * 30.44 * DAY);
  expect(new Date(cutOf('bill_retention_years', 3, NOW)).toString()).toContain('Dec 23 2023 00:00:00');
});

test('only a shorter time that leaves out something that is stored is said to delete', () => {
  const d = settings({ oldest: { measure_detail_days: ago(60), raw_retention_days: ago(90), draft_retention_days: null } });
  expect(cuts(d, { measure_detail_days: 120 }, NOW), 'longer').toEqual([]);
  expect(cuts(d, { measure_detail_days: 90 }, NOW), 'the same').toEqual([]);
  expect(cuts(d, { measure_detail_days: 61 }, NOW), 'nothing is that old').toEqual([]);
  expect(cuts(d, { measure_detail_days: 59 }, NOW)).toEqual([{ key: 'measure_detail_days', before: NOW - 59 * DAY }]);
  expect(cuts(d, { draft_retention_days: 7 }, NOW), 'there is no draft').toEqual([]);
  expect(cuts(d, { interval_retention_months: 3 }, NOW).map((c) => c.key), 'the server does not say what is the oldest').toEqual(['interval_retention_months']);
  expect(cuts(d, { measure_detail_days: 30, raw_retention_days: 30 }, NOW).map((c) => c.key)).toEqual(['measure_detail_days', 'raw_retention_days']);
});

test('the size when every time is full is the formula of the server, and never less than what is there', () => {
  // services/meter_history.estimate and energy_settings.estimate
  expect(estimateBytes('measure_detail_days', 90, 107)).toBe(107 * 288 * 90 * 60);
  expect(estimateBytes('measure_summary_months', 26, 107)).toBeCloseTo(107 * 24 * 30.44 * 26 * 170, 3);
  const d = settings({ meter_count: 107 });
  const bills = d.usage.bill_retention_years ?? 0;
  const rest = (['raw_retention_days', 'interval_retention_months', 'measure_detail_days', 'measure_summary_months'] as const).reduce((s, k) => s + estimateBytes(k, d[k], 107), 0);
  expect(bills).toBeGreaterThan(estimateBytes('bill_retention_years', 7, 107));
  expect(fullBytes(d, {})).toBeCloseTo(rest + bills + (d.usage.draft_retention_days ?? 0), 0);
  expect(fullBytes(d, {})).toBeGreaterThan(usedBytes(d));
  expect(fullBytes(d, { raw_retention_days: 30 })).toBeLessThan(fullBytes(d, {}));
  expect(fullBytes({ ...d, unnamed: ['measure_detail_days', 'measure_summary_months'] }, {}), 'a time the server does not name takes no space here').toBeLessThan(fullBytes(d, {}));
  expect(usedBytes(settings({ usage: { ...d.usage, bill_retention_years: null } }))).toBe(usedBytes(d) - bills);
});

test('the times of a meter in words, and a time that was set another way stays in the list', () => {
  expect([15, 60, 90, 120, 1440, 1560, 2880, 11_520, 20_160].map(silentText)).toEqual(['15 דקות', '60 דקות', '90 דקות', 'שעתיים', '24 שעות', '26 שעות', 'יומיים', '8 ימים', '14 ימים']);
  const plain = silentTimes(null);
  expect(plain.map((t) => t.minutes)).toEqual([30, 60, 120, 360, 720, 1560, 11_520]);
  expect(plain.find((t) => t.minutes === 1560)?.text).toBe('26 שעות, למונה שמדווח פעם ביום');
  expect(silentTimes(45).map((t) => t.minutes)).toEqual([30, 45, 60, 120, 360, 720, 1560, 11_520]);
  expect(silentTimes(120)).toEqual(plain);
});
