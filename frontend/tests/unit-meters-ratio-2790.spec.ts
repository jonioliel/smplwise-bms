import { expect, test } from '@playwright/test';
import { areaKey, buildWaterAreaTree, type Meter } from '../src/api/water';
import { demoCorrectRatio, demoRatioLog } from '../src/electricity/ratio-mock';
import type { Meter as ElecMeter } from '../src/api/electricity-meters';
import { ApiError } from '../src/api/client';

// METERS-RATIO-2790: the areas tree of the water meters goes by the place a meter was given, and the demo answers a correction as the server does.

const water = (id: string, o: Partial<Meter>): Meter => ({ id, display_name: id, area_id: null, area_name: null, floor_id: null, floor_name: null, place: null, ...o }) as Meter;
const place = (unit: string | null) => ({ floor_id: 'p2', floor_name: 'קומה 2', building_id: 'b', building_name: 'מגדל', unit_id: unit && `u${unit}`, unit_label: unit, unit_kind: unit ? 'shop' : null });

test('the areas tree of the water meters: a unit, the shared meters of a floor, and an area for a meter without a place', () => {
  const on = { floor_id: 'place:p2', floor_name: 'קומה 2' };
  const list = [water('a', { ...on, place: place('5'), area_id: 'x', area_name: 'לובי' }), water('b', { ...on, place: place(null) }), water('c', { ...on, place: place('5') }),
    water('d', { floor_id: 'f1', floor_name: 'קומה 1', area_id: 'x', area_name: 'לובי' }), water('e', {})];
  expect(buildWaterAreaTree(list).map((f) => [f.name, f.areas.map((a) => [a.area_id, a.name, a.count])])).toEqual([
    ['קומה 2', [['unit:u5', 'חנות 5', 2], ['shared:p2', 'משותף', 1]]],
    ['קומה 1', [['x', 'לובי', 1]]],
    ['ללא קומה', [['_none', 'ללא אזור', 1]]],
  ]);
  expect(list.map(areaKey)).toEqual(['unit:u5', 'shared:p2', 'unit:u5', 'x', '_none']);
});

test('the demo: a correction changes what was used since its date, and stops at a bill', () => {
  const m = { id: 'demo-1', name: 'לוח', accounts: ['חנות'], ratio: 40, reading_kwh: 40_000, month_kwh: 2_200, revision: 3 } as unknown as ElecMeter;
  const now = '2026-12-22T08:00:00Z';
  const { preview } = demoCorrectRatio(m, { ratio: 80, effective_date: '2026-12-13' }, true, now);
  expect(preview).toMatchObject({ ratio: 80, ratio_before: 40, before_kwh: 1000, after_kwh: 2000, added_kwh: 1000, reading: { face_kwh: 1000, before_kwh: 40_000, after_kwh: 80_000 }, max_kw_before: 140, max_kw: 280 });
  expect(m).toMatchObject({ ratio: 40, revision: 3 }); // shown only
  let stop: unknown;
  try {
    demoCorrectRatio(m, { ratio: 80, effective_date: '2026-11-30' }, false, now);
  } catch (e) {
    stop = e;
  }
  expect(stop).toBeInstanceOf(ApiError);
  expect((stop as ApiError).code).toBe('ratio_billed');
  demoCorrectRatio(m, { ratio: 80, effective_date: '2026-12-13' }, false, now);
  expect(m).toMatchObject({ ratio: 80, reading_kwh: 80_000, month_kwh: 3_200, revision: 4 });
  expect(demoRatioLog(m, now).changes.map((c) => [c.effective_date, c.ratio, c.ratio_before, c.voided_at])).toEqual([['2026-12-13', 80, 40, null]]);
});
