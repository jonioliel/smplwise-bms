import { expect, test } from '@playwright/test';
import type { Meter } from '../src/api/electricity-meters';
import type { EnergyTotals } from '../src/api/electricity-totals';
import { saidOf, saidText, virtualLoad } from '../src/electricity/totals';
import { totalsOf } from '../src/electricity/totals-mock';

// ELEC-ONE-PLACE-2790: one number for a building on every screen, and what stands beside it.
const m = (id: string, today: number | null, main = false, building = 'b1', status = 'reporting', last: string | null = null) =>
  ({ id, main, status, last_report_at: last, place: { building_id: building }, today_kwh: today, month_kwh: today === null ? null : today * 10 }) as unknown as Meter;
const by = (tree: Record<string, string | null>) => (id: string) => tree[id];
const of = (list: Meter[], tree: Record<string, string | null> = {}, all = list) => totalsOf(list, all, by(tree), () => 1);
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const below = (t: EnergyTotals) => plain(saidOf(t, t.today).below);
const lack = (t: EnergyTotals) => saidOf(t, t.today).lack.join(' · ');

test('a main meter: what it measured is said, with the units and the difference beside it', () => {
  const t = of([m('top', 300, true), m('a', 150), m('b', 140)]);
  expect(t.today).toMatchObject({ total: 300, of: 'main', main: 300, units: 290, gap: 10, units_missing: 0 });
  expect(t.month).toMatchObject({ total: 3000, units: 2900, gap: 100 });
  expect(below(t)).toBe('ביחידות 290, הפרש 10');
  // the reader's own sum of the written numbers agrees
  const r = of([m('top', 300.4, true), m('a', 290.6)]);
  expect(below(r)).toBe('ביחידות 291, הפרש 9');
  // a main meter connected in the middle: the units measured more
  expect(below(of([m('top', 280, true), m('a', 290)]))).toBe('ביחידות 290, 10 יותר מהראשי');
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

test('the main meter does not report: a dash, since when, and the sum of the units as a virtual meter', () => {
  const at = (t: string) => plain(saidText(saidOf(of([m('top', null, true, 'b1', 'stale', t), m('a', 60), m('b', 38)]), of([m('top', null, true), m('a', 60), m('b', 38)]).today)));
  const said = saidOf(of([m('top', null, true), m('a', 60), m('b', 38)]), of([m('top', null, true), m('a', 60), m('b', 38)]).today);
  expect({ ...said, virtual: said.virtual && { ...said.virtual, text: plain(said.virtual.text), kwh: plain(said.virtual.kwh) } }).toEqual({ value: null, below: 'הראשי לא מדווח', lack: [], virtual: { name: 'מונה וירטואלי', text: 'סכום היחידות 98 קוט״ש', kwh: '98 קוט״ש', short: 'לא מדווח' } });
  // the hour of today, the day and the hour of another day
  expect(at(new Date(new Date().setHours(0, 5, 0, 0)).toISOString())).toBe('הראשי לא מדווח מאז 00:05 · מונה וירטואלי · סכום היחידות 98 קוט״ש');
  expect(at(new Date(2026, 10, 3, 22, 14).toISOString())).toBe('הראשי לא מדווח מאז 03.11 22:14 · מונה וירטואלי · סכום היחידות 98 קוט״ש');
  // of two main meters that do not report, the first to cease; one that never reported has no hour
  const two = (a: string | null, b: string | null) => of([m('t1', null, true, 'b1', 'stale', a), m('a', 60), m('t2', null, true, 'b2', 'stale', b), m('b', 38, false, 'b2')]).main_silent_since;
  expect([two('2026-11-03T20:14:00Z', '2026-11-03T18:00:00Z'), two('2026-11-03T20:14:00Z', null)]).toEqual(['2026-11-03T18:00:00Z', null]);
  expect(of([m('top', 300, true), m('a', 290)]).main_silent_since).toBe(null);
  // with no number of a unit there is no virtual meter either
  const none = of([m('top', null, true), m('a', null)]);
  expect(saidOf(none, none.today)).toEqual({ value: null, below: '', lack: [], virtual: null });
});

test('no number of the main meter, or nobody said which main feeds which: the sum is of the units, and it says so', () => {
  const silent = of([m('top', null, true), m('a', 60), m('b', 38)]);
  expect(silent.today).toMatchObject({ total: 98, of: 'units', main: null, gap: null, missing: 1 });
  expect(saidOf(silent, silent.today).value).toBe(null);
  // another building of the site keeps its main meter; the units stand only for the silent one
  const two = of([m('t1', 300, true), m('a', 290), m('t2', null, true, 'b2'), m('b', 180, false, 'b2')]);
  expect(two.today).toMatchObject({ total: 480, of: 'main', main: null, units: 470, gap: 10, missing: 1 });
  expect([saidOf(two, two.today).value, below(two), lack(two)]).toEqual([480, 'ביחידות 470, הפרש 10', 'יש מונה ראשי שלא מדווח']);
  // a main meter that was connected in the middle of the month
  const late = { ...silent.today, total: 6500, units: 6500, missing: 0, late: true };
  expect(saidOf({ ...silent, today: late }, late)).toMatchObject({ value: 6500, below: 'סכום היחידות. הראשי חובר באמצע התקופה', virtual: null });
  // it stopped yesterday: its month is of the days until then, and the units go on
  const stopped = of([m('top', 300, true, 'b1', 'stale'), m('a', 290)]);
  expect([saidOf(stopped, stopped.today).value, lack(stopped)]).toEqual([300, 'המונה הראשי הפסיק לדווח']);
  // the units measured more than a main meter that stopped: they stand for it
  const passed = of([m('top', 250, true, 'b1', 'stale'), m('a', 290)]);
  expect(passed.today).toMatchObject({ total: 290, of: 'units', main: null, gap: null, missing: 1 });
  expect(saidOf(passed, passed.today)).toMatchObject({ value: null, below: 'הראשי לא מדווח', virtual: { name: 'מונה וירטואלי' } });
  // main meters nobody placed in another building: no difference can be said
  expect(below({ ...two, reason: 'several_mains', today: { ...two.today, gap: null } })).toBe('ביחידות 470');
  const several = of([m('one', 300, true), m('two', 180, true), m('a', 60)]);
  expect(several).toMatchObject({ reason: 'several_mains', today: { total: 60, of: 'units', main: null, gap: null } });
  expect(saidOf(several, several.today)).toMatchObject({ value: 60, below: 'סכום היחידות', virtual: null });
  expect(of([])).toMatchObject({ reason: 'no_meters', today: { total: null } });
});

test('a place: the main meter that stands there says nothing of it, unless it is alone', () => {
  const all = [m('top', 300, true), m('a', 150), m('b', 140)];
  expect(of([all[0]!, all[1]!], {}, all).today).toMatchObject({ total: 150, of: 'units', gap: null });
  expect(of([all[0]!], {}, all).today).toMatchObject({ total: 300, of: 'main', units: null, gap: null });
});

test('a unit without a number is said beside the difference; a paused one is not missing', () => {
  const t = of([m('top', 300, true), m('a', 290), m('b', null), m('c', null, false, 'b1', 'paused')]);
  expect(t.today).toMatchObject({ gap: 10, units_missing: 1 });
  expect(lack(t)).toBe('אין נתון ממונה אחד');
  expect(lack(of([m('top', 300, true), m('a', 290), m('b', null), m('c', null)]))).toBe('אין נתון מ־2 מונים');
});

// METER-SUM-SETTINGS-2800
test('several main meters nobody placed, when a dash was chosen for them: the reason, and the units as a virtual meter', () => {
  const t = { ...of([m('one', 300, true), m('two', 180, true), m('a', 60)]), unplaced_dash: true };
  expect(saidOf(t, t.today)).toMatchObject({ value: null, below: 'כמה מונים ראשיים שלא סודרו', lack: [], virtual: { name: 'מונה וירטואלי', short: 'לא סודר' } });
  expect(plain(saidText(saidOf(t, t.today)))).toBe('כמה מונים ראשיים שלא סודרו · מונה וירטואלי · סכום היחידות 60 קוט״ש');
  // the choice is about them alone: a building with one main meter, and one without, are as they were
  const placed = { ...of([m('top', 300, true), m('a', 290)]), unplaced_dash: true };
  expect(saidOf(placed, placed.today)).toMatchObject({ value: 300, virtual: null });
  const none = { ...of([m('a', 60), m('b', 38)]), unplaced_dash: true };
  expect(saidOf(none, none.today)).toMatchObject({ value: 98, virtual: null });
});

test('main meters nobody placed, as the server answers of them: it names none, and the dash that was chosen is shown all the same', () => {
  // tests/test_meter_sum_settings_2800.py holds the server to this answer: a main meter is named only when it is known what it feeds
  const some = (total: number, to: 'main' | 'units' = 'units') => ({ total, of: to, main: null, units: total, gap: null, missing: 0, units_missing: 0, behind: 0, late: false });
  const page: EnergyTotals = { reason: 'several_mains', main_ids: [], unit_ids: ['a'], now: some(216.7), today: some(70), yesterday: some(60), month: some(700), main_silent_since: null, unplaced_dash: true };
  for (const t of [page.today, page.month]) expect(saidOf(page, t)).toMatchObject({ value: null, below: 'כמה מונים ראשיים שלא סודרו', virtual: { name: 'מונה וירטואלי', short: 'לא סודר' } });
  expect(plain(virtualLoad(page, '216.7')?.text ?? '').replace(/[\u2066\u2069]/g, '')).toBe('מונה וירטואלי · סכום היחידות 216.7 kW');
  const units = { ...page, unplaced_dash: false };
  expect(saidOf(units, units.today)).toMatchObject({ value: 70, below: 'סכום היחידות', virtual: null });
  expect(virtualLoad(units, '216.7')).toBeNull();
  // the main meters of one building are not placed, and the one of another building measures: the number is measured, and stays
  const two = { ...page, main_ids: ['other'], now: some(300, 'main'), today: some(300, 'main') };
  expect([saidOf(two, two.today).value, saidOf(two, two.today).virtual, virtualLoad(two, '300')]).toEqual([300, null, null]);
  // the demo answers of them as the server does
  expect(of([m('one', 300, true), m('two', 180, true), m('a', 60)])).toMatchObject({ reason: 'several_mains', main_ids: [], main_silent_since: null });
});

test('the load now is a virtual meter only when a main meter should have given it', () => {
  const load = (t: EnergyTotals) => plain(virtualLoad(t, '216.7')?.text ?? '').replace(/[\u2066\u2069]/g, '');
  expect(load(of([m('top', null, true), m('a', 60)]))).toBe('מונה וירטואלי · סכום היחידות 216.7 kW');
  expect(load(of([m('top', 40, true, 'b1', 'stale', '2026-11-03T20:14:00Z'), m('a', 30)])), 'it measured today until it stopped').toBe('מונה וירטואלי · סכום היחידות 216.7 kW');
  expect(load(of([m('top', 300, true), m('a', 290)])), 'it reports, and has no sensor of its load').toBe('');
  expect(load(of([m('a', 60), m('b', 38)])), 'no main meter').toBe('');
  const several = of([m('one', 300, true), m('two', 180, true), m('a', 60)]);
  expect([load(several), load({ ...several, unplaced_dash: true })]).toEqual(['', 'מונה וירטואלי · סכום היחידות 216.7 kW']);
});
