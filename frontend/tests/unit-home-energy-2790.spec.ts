import { expect, test } from '@playwright/test';
import { demoMeterBuilding, type Meter } from '../src/api/electricity-meters';
import type { EnergyTotal, TotalsPage } from '../src/api/electricity-totals';
import { session } from '../src/api/session';
import * as fixtures from '../src/electricity/fixtures';
import { kwhText } from '../src/home/home-p3-logic';
import { energyView, loadEnergy, scaleStep } from '../src/home/home-api';

// ELEC-ONE-PLACE-2790: the home page says the number of the meters page. It added the twelve biggest meters, so a building with more of them read less.
const HOUR = 3_600_000;
session.me = { permissions_any: ['energy.view'] } as unknown as typeof session.me;
const meter = (i: number, over: Partial<Meter> = {}): Meter => ({ ...(fixtures.fixtureMeters()[0] as Meter), id: `x${i}`, name: `x${i}`, main: false, place: null, area_id: `a${i}`, area_name: `חדר ${i}`, status: 'reporting', today_kwh: 10, month_kwh: 200, accounts: [], ...over });
const building = (list: Meter[], today: (id: string) => number) => {
  const midnight = new Date().setHours(0, 0, 0, 0);
  demoMeterBuilding({ ...fixtures, fixtureMeters: () => list, fixtureSeries: (id: string) => [{ t: new Date(midnight + 60_000).toISOString(), kwh: today(id) }] } as unknown as Parameters<typeof demoMeterBuilding>[0]);
};

test('fifteen meters of 10 are 150, not the 120 of the twelve biggest', async () => {
  building(Array.from({ length: 15 }, (_, i) => meter(i)), () => 10);
  const e = await loadEnergy();
  expect(e?.total).toBe(150);
  expect(e?.today.reduce<number>((a, b) => a + (b ?? 0), 0)).toBe(150);
  expect(e?.byRoom.reduce((a, r) => a + r[1], 0)).toBe(150);
  expect(e?.below).toBe('');
});

test('with a main meter: what it measured, the units and the difference beside it, and the rooms are the units', async () => {
  building([meter(99, { id: 'top', main: true, today_kwh: 160, area_name: 'ארון חשמל', area_id: 'e' }), ...Array.from({ length: 15 }, (_, i) => meter(i))], (id) => (id === 'top' ? 160 : 10));
  const e = await loadEnergy();
  expect(e).toMatchObject({ total: 160, below: 'ביחידות\u00a0150, הפרש\u00a010' });
  expect(e?.today.reduce<number>((a, b) => a + (b ?? 0), 0)).toBe(160);
  expect(e?.byRoom).toHaveLength(15);
});

test('the main meter does not report: the sum of the units is a virtual meter, and not the number of the home', async () => {
  building([meter(99, { id: 'top', main: true, status: 'stale', today_kwh: null, last_report_at: new Date(2026, 10, 3, 22, 14).toISOString() }), ...Array.from({ length: 15 }, (_, i) => meter(i))], (id) => (id === 'top' ? 0 : 10));
  const e = await loadEnergy();
  expect(e).toMatchObject({ below: 'הראשי לא מדווח מאז\u00a003.11\u00a022:14', virtual: { name: 'מונה וירטואלי', text: 'סכום היחידות 150\u00a0קוט״ש', kwh: '150\u00a0קוט״ש' } });
});

test('the usual hour and day are the mean of what was measured: an hour without a number is not a 0 in it', () => {
  const now = new Date(2026, 11, 22, 14, 30).getTime(); // Tuesday
  const d0 = new Date(2026, 11, 22).getTime();
  const w0 = new Date(2026, 11, 20).getTime();
  const t = (total: number | null): EnergyTotal => ({ total, of: 'units', main: null, units: total, gap: null, missing: 0, units_missing: 0, behind: 0 });
  const page = (points: TotalsPage['points']): TotalsPage => ({ reason: null, main_ids: [], unit_ids: ['a'], now: null, today: t(7), yesterday: t(6), month: t(90), points, areas: [] });
  const at = (ms: number, total: number | null) => ({ t: new Date(ms).toISOString(), total });
  const hours = page([at(d0 - 48 * HOUR + 9 * HOUR, 4), at(d0 - 24 * HOUR + 9 * HOUR, null), at(d0 + 8 * HOUR, 3), at(d0 + 9 * HOUR, null), at(d0 + 10 * HOUR, 4)]);
  const days = page([at(w0 - 5 * 24 * HOUR, 20), at(w0, 11), at(d0, 7)]);
  const e = energyView(hours, days, now, w0);
  expect(e.usual[9]).toBe(4);
  expect([e.today[8], e.today[9], e.today[10], e.today.length]).toEqual([3, null, 4, 15]);
  expect(e.total).toBe(7);
  expect(e.week.map((w) => w[1])).toEqual([11, null, 7, null, null, null, null]);
  expect(e.week[2]?.[2]).toBe(20);
  expect(energyView({ ...hours, reason: 'no_meters' }, days, now, w0).today).toEqual([]);
});

test('the scale of the chart has at most seven lines, for a home and for a building', () => {
  for (const max of [0.4, 1.9, 3, 9, 12.5, 29, 31, 122, 270, 999, 4800, 61_000]) {
    const lines = Math.ceil(max / scaleStep(max)) + 1;
    expect(lines >= 2 && lines <= 7).toBe(true);
  }
  expect([3, 9, 20, 122, 270, 4800].map(scaleStep)).toEqual([1, 2, 5, 50, 100, 1000]);
});

test('a building is written as the pages of electricity write it; a home keeps one decimal', () => {
  expect([2616.78, 160, 100.4, 99.44, 10.1, 0].map(kwhText)).toEqual(['2,617', '160', '100', '99.4', '10.1', '0']);
});
