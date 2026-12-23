import { expect, test } from '@playwright/test';
import type { Meter } from '../src/api/electricity-meters';
import type { EnergyTotals } from '../src/api/electricity-totals';
import { belowText, lackText, shortText } from '../src/electricity/totals';
import { totalsOf } from '../src/electricity/totals-mock';

// ELEC-ONE-PLACE-2790: one number for a building on every screen, and what stands beside it.
const m = (id: string, today: number | null, main = false, building = 'b1', status = 'reporting') =>
  ({ id, main, status, place: { building_id: building }, today_kwh: today, month_kwh: today === null ? null : today * 10 }) as unknown as Meter;
const by = (tree: Record<string, string | null>) => (id: string) => tree[id];
const of = (list: Meter[], tree: Record<string, string | null> = {}, all = list) => totalsOf(list, all, by(tree), () => 1);
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const below = (t: EnergyTotals) => plain(belowText(t.today, { top: t.main_ids.length > 0, several: t.reason === 'several_mains' }));

test('a main meter: what it measured is said, with the units and the difference beside it', () => {
  const t = of([m('top', 300, true), m('a', 150), m('b', 140)]);
  expect(t.today).toMatchObject({ total: 300, of: 'main', main: 300, units: 290, gap: 10, units_missing: 0 });
  expect(t.month).toMatchObject({ total: 3000, units: 2900, gap: 100 });
  expect(below(t)).toBe('נמדד ביחידות 290, הפרש 10');
  // the reader's own sum of the written numbers agrees
  const r = of([m('top', 300.4, true), m('a', 290.6)]);
  expect(below(r)).toBe('נמדד ביחידות 291, הפרש 9');
  // a main meter connected in the middle: the units measured more
  expect(below(of([m('top', 280, true), m('a', 290)]))).toBe('נמדד ביחידות 290, 10 יותר מהראשי');
});

test('a board nobody marked as main, three levels, two buildings, no main meter', () => {
  const tree = { top: null, board: 'top', a: 'board', b: 'board' };
  expect(of([m('board', 100), m('a', 60), m('b', 38)], { board: null, a: 'board', b: 'board' }).today).toMatchObject({ total: 100, of: 'main', units: 98, gap: 2 });
  expect(of([m('top', 101, true), m('board', 100), m('a', 60), m('b', 38)], tree)).toMatchObject({ main_ids: ['top'], today: { total: 101, units: 98, gap: 3 } });
  expect(of([m('top', 300, true), m('a', 290), m('shop', 50, false, 'b2')]).today).toMatchObject({ total: 350, main: 300, units: 340, gap: 10 });
  const none = of([m('a', 60), m('b', 38)]);
  expect(none.today).toMatchObject({ total: 98, of: 'units', gap: null });
  expect(below(none)).toBe('');
});

test('no number of the main meter, or nobody said which main feeds which: the sum of the units, and it says so', () => {
  const silent = of([m('top', null, true), m('a', 60), m('b', 38)]);
  expect(silent.today).toMatchObject({ total: 98, of: 'units', main: null, gap: null, missing: 1 });
  expect(below(silent)).toBe('סכום היחידות. המונה הראשי לא מדווח');
  // another building of the site keeps its main meter; the units stand only for the silent one
  const two = of([m('t1', 300, true), m('a', 290), m('t2', null, true, 'b2'), m('b', 180, false, 'b2')]);
  expect(two.today).toMatchObject({ total: 480, of: 'main', main: null, units: 470, gap: 10, missing: 1 });
  expect([below(two), lackText(two.today)]).toEqual(['נמדד ביחידות 470, הפרש 10', 'יש מונה ראשי שלא מדווח']);
  // a main meter that was connected in the middle of the month
  const late = { ...silent.today, total: 6500, units: 6500, missing: 0, late: true };
  expect(plain(belowText(late, { top: true, several: false }))).toBe('סכום היחידות. המונה הראשי חובר באמצע התקופה');
  // it stopped yesterday: its month is of the days until then, and the units go on
  const stopped = of([m('top', 300, true, 'b1', 'stale'), m('a', 290)]);
  expect(lackText(stopped.today)).toBe('המונה הראשי הפסיק לדווח');
  // the units measured more than a main meter that stopped: they stand for it
  const passed = of([m('top', 250, true, 'b1', 'stale'), m('a', 290)]);
  expect(passed.today).toMatchObject({ total: 290, of: 'units', main: null, gap: null, missing: 1 });
  expect(below(passed)).toBe('סכום היחידות. המונה הראשי לא מדווח');
  // main meters nobody placed in another building: no difference can be said
  expect(plain(belowText({ ...two.today, gap: null }, { top: true, several: true }))).toBe('נמדד ביחידות 470');
  const several = of([m('one', 300, true), m('two', 180, true), m('a', 60)]);
  expect(several).toMatchObject({ reason: 'several_mains', today: { total: 60, of: 'units', main: null, gap: null } });
  expect(below(several)).toBe('סכום היחידות');
  expect(of([])).toMatchObject({ reason: 'no_meters', today: { total: null } });
});

test('the short line of the control page says the same numbers, and why the number is of the units', () => {
  const short = (t: EnergyTotals) => plain(shortText(t.today, { top: t.main_ids.length > 0, several: t.reason === 'several_mains' }));
  expect(short(of([m('top', 2616.78, true), m('a', 2383.61)]))).toBe('ביחידות 2,384, הפרש 233');
  expect(short(of([m('top', 280, true), m('a', 290)]))).toBe('ביחידות 290, 10 יותר מהראשי');
  expect(short(of([m('top', null, true), m('a', 60)]))).toBe('סכום היחידות. הראשי לא מדווח');
  expect(short(of([m('one', 300, true), m('two', 180, true), m('a', 60)]))).toBe('סכום היחידות');
  expect(short(of([m('a', 60)]))).toBe('');
  const late = { ...of([m('top', null, true), m('a', 60)]).today, late: true };
  expect(plain(shortText(late, { top: true, several: false }))).toBe('סכום היחידות. הראשי חובר באמצע');
});

test('a place: the main meter that stands there says nothing of it, unless it is alone', () => {
  const all = [m('top', 300, true), m('a', 150), m('b', 140)];
  expect(of([all[0]!, all[1]!], {}, all).today).toMatchObject({ total: 150, of: 'units', gap: null });
  expect(of([all[0]!], {}, all).today).toMatchObject({ total: 300, of: 'main', units: null, gap: null });
});

test('a unit without a number is said beside the difference; a paused one is not missing', () => {
  const t = of([m('top', 300, true), m('a', 290), m('b', null), m('c', null, false, 'b1', 'paused')]);
  expect(t.today).toMatchObject({ gap: 10, units_missing: 1 });
  expect(lackText(t.today)).toBe('אין נתון ממונה אחד');
  expect(lackText(of([m('top', 300, true), m('a', 290), m('b', null), m('c', null)]).today)).toBe('אין נתון מ־2 מונים');
});
