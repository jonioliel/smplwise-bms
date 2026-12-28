import { test, expect } from '@playwright/test';
import * as water from '../src/api/water';
import * as readings from '../src/api/electricity-readings';
import * as elecFormat from '../src/electricity/elec-format';
import * as readingUse from '../src/electricity/reading-use';
import * as elevators from '../src/elevators/model';
import type { Elevator, ElevatorState, HistorySegment } from '../src/api/elevators';

// FIX-CU5-2573 (fifth deep review, COMMS-UTILITIES): the pure rules behind the screen fixes. Node only - no browser page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-cu5-2573.spec.ts
// The modules are imported as namespaces, so the spec loads at the base too and each new rule fails there by assertion.

type Fn = (...a: never[]) => unknown;
const fn = <T extends Fn>(m: object, name: string): T => {
  const f = (m as Record<string, unknown>)[name];
  expect(typeof f, `${name} is exported`).toBe('function');
  return f as T;
};

test('CU5-10: a night window across midnight, read after midnight, started yesterday (never in the future)', () => {
  const w = { night_from: '22:00', night_to: '05:00' };
  const at3 = new Date(2026, 10, 29, 3, 0);
  const r = water.lastNightWindow(w, at3);
  expect(r.from.getTime()).toBe(new Date(2026, 10, 28, 22, 0).getTime()); // before: 29.11 22:00 - after "now"
  expect(r.to.getTime()).toBe(at3.getTime());
  const at23 = new Date(2026, 10, 29, 23, 0);
  expect(water.lastNightWindow(w, at23).from.getTime()).toBe(new Date(2026, 10, 29, 22, 0).getTime());
  const noon = new Date(2026, 10, 29, 12, 0);
  const last = water.lastNightWindow(w, noon);
  expect([last.from.getTime(), last.to.getTime()]).toEqual([new Date(2026, 10, 28, 22, 0).getTime(), new Date(2026, 10, 29, 5, 0).getTime()]);
  // the default window (01:00 - 05:00) is unchanged
  const d = water.lastNightWindow({ night_from: '01:00', night_to: '05:00' }, new Date(2026, 10, 29, 0, 30));
  expect([d.from.getTime(), d.to.getTime()]).toEqual([new Date(2026, 10, 28, 1, 0).getTime(), new Date(2026, 10, 28, 5, 0).getTime()]);
});

test('CU5-09: the daily average divides by the days that passed, today as its fraction', () => {
  const elapsed = fn<(b: { from: Date; to: Date }) => number>(water, 'elapsedDays');
  expect(elapsed({ from: new Date(2026, 10, 23), to: new Date(2026, 10, 29, 9) })).toBeCloseTo(6.375, 6); // 7 days at 09:00 (before: 7)
  expect(elapsed({ from: new Date(2026, 10, 29), to: new Date(2026, 10, 29, 0, 5) })).toBeCloseTo(1 / 24, 6); // never almost nothing
});

const el = (id: string, state: ElevatorState, extra: Partial<Elevator> = {}): Elevator => ({
  id, name: `מעלית ${id}`, area_id: null, area_name: null, state, reason: state, partial: false, stale: false, since: null, roles: [], extras: [], ...extra,
});

test('CU5-11: the 24-hour summary sums the real time of each state, not the visible minimum of every short stretch', () => {
  const lo = Date.parse('2027-01-15T00:00:00Z');
  const hist: HistorySegment[] = [];
  for (let i = 0; i < 200; i++) { // 200 rides of 30 s, waiting in between
    const a = lo + i * 432_000;
    hist.push({ state: 'active', from: new Date(a).toISOString(), to: new Date(a + 30_000).toISOString() });
    hist.push({ state: 'waiting', from: new Date(a + 30_000).toISOString(), to: new Date(a + 432_000).toISOString() });
  }
  const bar = elevators.barOf(hist, lo, lo + 24 * 3600_000);
  expect(elevators.barSummary(bar)).toMatch(/ 2 שע׳, ממתינה 22 שע׳$/); // before: "24 hours" and "24 hours" (each stretch counted as 0.5 %)
});

test('CU5-12: "alerts only" while the list is stale lists the elevators as unknown, never "no alerts"', () => {
  const list = [el('a', 'waiting'), el('b', 'fault')];
  const stale = elevators.widgetView(list, { hidden: [], filter: 'alerts' }, true);
  expect(stale.items.map((x) => [x.e.id, x.chip.state])).toEqual([['a', 'unknown'], ['b', 'unknown']]); // before: [] -> "no alerts"
  expect(elevators.widgetView(list, { hidden: [], filter: 'alerts' }, false).items.map((x) => x.e.id)).toEqual(['b']); // live: unchanged
});

test('CU5-13: a reading "1234,567" is refused (it was read as 1,234,567); real groupings and a decimal comma still work', () => {
  expect(readings.parseReading('1234,567')).toBeNull();
  expect(readings.parseReading('1,234,567')).toBe('1234567');
  expect(readings.parseReading('12,345.6')).toBe('12345.6');
  expect(readings.parseReading('1060,25')).toBe('1060.25');
  expect(readings.parseReading('123,456')).toBe('123456');
  expect(readings.parseReading('12,5')).toBe('12.5');
});

test('CU5-13: an anchor day 29-31 is clamped to the month like the server (no invalid date)', () => {
  expect(elecFormat.periodContaining('2026-02-28', 1, 31, 1)).toEqual({ from: '2026-02-28', to: '2026-03-30' }); // before: from 2026-02-31
  expect(elecFormat.periodContaining('2026-04-15', 1, 31, 1)).toEqual({ from: '2026-03-31', to: '2026-04-29' });
  expect(elecFormat.periodContaining('2026-10-04', 1, 15, 1)).toEqual({ from: '2026-09-15', to: '2026-10-14' }); // unchanged
});

test('CU5-01: the "already measured" outcome has its own words in Hebrew and English', () => {
  const text = fn<(reason: string) => string>(readingUse, 'onlyKept'); // what the screens say since WATER-OPENING-READING-2830
  expect(text('already_measured')).toContain('כבר נמדדה');
  expect((readings.EFFECT_LABEL as Record<string, string>).already_measured).toBe('להשוואה');
});
