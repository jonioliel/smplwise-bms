import { test, expect } from '@playwright/test';
import * as tariffEdit from '../src/electricity/tariff-edit';
import * as transit from '../src/notice-tv/transit-logic';
import * as alarm from '../src/api/alarm';
import * as waterFormat from '../src/water/billing-format';
import type { Tariff, TariffVersion } from '../src/api/electricity-billing';

// FIX-UTIL3-2571 (third deep review, COMMS-UTILITIES): the pure rules behind the screen fixes. Node only - no browser page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-util3-2571-logic.spec.ts
// The modules are imported as namespaces, so the spec loads at the base too and each new rule fails there by assertion.

type Fn = (...a: never[]) => unknown;
const fn = <T extends Fn>(m: object, name: string): T => {
  const f = (m as Record<string, unknown>)[name];
  expect(typeof f, `${name} is exported`).toBe('function');
  return f as T;
};

const v = (id: string, from: string, price: string): TariffVersion => ({ id, effective_from: from, price, price_mode: 'ex_vat' });
const T: Tariff = { id: 't1', name: 'תעריף כללי', currency: 'ILS', kind: 'fixed', used_by: 1, versions: [v('v2', '2026-07-01', '0.5430'), v('v1', '2026-01-01', '0.5000')], current: v('v2', '2026-07-01', '0.5430') };

test('CU3-34: the same price from a date before the first version is a new version, never silently "nothing"', () => {
  expect(tariffEdit.versionInForce(T, '2025-12-01')).toBeNull();
  expect(tariffEdit.tariffEditPlan(T, { name: 'תעריף כללי', price: '0.5430', mode: 'ex_vat', from: '2025-12-01' }, null, null)).toBe('version');
  // unchanged inside a version still writes nothing; a rename alone is still a rename
  expect(tariffEdit.tariffEditPlan(T, { name: 'תעריף כללי', price: '0.5', mode: 'ex_vat', from: '2026-03-01' }, null, null)).toBe('nothing');
  expect(tariffEdit.tariffEditPlan(T, { name: 'שם חדש', price: '0.5430', mode: 'ex_vat', from: '2026-11-29' }, null, null)).toBe('rename');
  // an older answer without the version list: the current version counts only from its own date
  const bare: Tariff = { ...T, versions: [] };
  expect(tariffEdit.versionInForce(bare, '2026-11-29')?.id).toBe('v2');
  expect(tariffEdit.versionInForce(bare, '2026-03-01')).toBeNull();
});

test('CU3-07: a failing bus-times read backs off and never stops', () => {
  const retry = fn<(d: transit.TransitDigest | null, fails: number) => number>(transit, 'transitRetryMs');
  const d = { refresh_s: 20 } as transit.TransitDigest;
  expect(retry(d, 0)).toBe(20_000);
  expect(retry(d, 1)).toBe(40_000);
  expect(retry(d, 2)).toBe(80_000);
  expect(retry(d, 50)).toBe(5 * 60_000); // capped, still a number: the next read always comes
  expect(retry(null, 3)).toBeLessThanOrEqual(5 * 60_000);
});

test('CU3-08: the alarm read is "not current" after two misses or while the platform link is down', () => {
  const stale = fn<(m: number, s: { connected?: boolean | null } | undefined) => string | null>(alarm, 'alarmStale');
  expect(stale(0, { connected: true })).toBeNull();
  expect(stale(1, { connected: true })).toBeNull();
  expect(stale(2, { connected: true })).toBe('server');
  expect(stale(0, { connected: false })).toBe('link');
  expect(stale(0, undefined)).toBeNull();
});

test('CU3-35: "today" on the water forms is the local date, not the UTC one', () => {
  const today = fn<(now?: Date, tz?: string) => string>(waterFormat, 'todayInZone');
  expect(today(new Date('2026-12-01T00:30:00+02:00'))).toBe('2026-12-01'); // UTC is still 30.11
  expect(today(new Date('2026-07-01T02:30:00+03:00'))).toBe('2026-07-01');
  expect(today(new Date('2026-07-01T02:30:00+03:00'), 'UTC')).toBe('2026-06-30');
});

test('CU4-12: the home alarm keeps its buttons after ONE failed read and reads again on a bounded back-off', () => {
  const read = fn<(p: 'none' | 'ok' | 'error', m: number, s?: { connected?: boolean | null }) => string>(alarm, 'homeAlarmRead');
  expect(read('ok', 1, undefined)).toBe('ok'); // one miss after a good read: still usable
  expect(read('ok', 2, undefined)).toBe('error'); // the full screen's two-miss rule
  expect(read('none', 1, undefined)).toBe('error'); // nothing read yet: "unavailable" at once
  expect(read('error', 0, { connected: true })).toBe('ok');
  expect(read('ok', 0, { connected: false })).toBe('error');
  const retry = fn<(f: number) => number>(alarm, 'alarmRetryMs');
  expect([1, 2, 3, 4, 5, 9].map(retry)).toEqual([5_000, 10_000, 20_000, 40_000, 60_000, 60_000]);
});
