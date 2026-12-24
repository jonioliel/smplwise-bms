/**
 * METER-CONTROL-2780: what the meter control page makes of the server's answers, and that the invented building says the same numbers on every page of the
 * electricity area - each page through its own real code (the meters list, the meter's card, an account's status, what was measured now).
 * The pages themselves are in unit-meter-control-pages-2780.spec.ts.
 */
import { expect, test as base } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_VALUES, ALERT_KINDS, childrenOf, fixed, groupMeters, isLate, isLive, isOld, lookOf, matches, near, num, pageLines, phasesOf, read, readingsOf, show, showLoad, shown, spread, statsOf, ticksOf, tileGrid, timesOf, feederOf,
  type ControlMeter, type Reading,
} from '../src/meter-control/model';
import { DEFAULT_LIMITS, alertsOf, clockState, gapOf, neverCounted } from '../src/meter-control/rules';
import { historyOf as historyShown } from '../src/meter-control/history';
import { dayLine, peakOf } from '../src/meter-control/lines';
import { branchesOf } from '../src/meter-control/tree';
import { branchOf, changesOf, feedersFor, isPlaced, proposals, rowsOf, takeAll, weakOf, type TreeDraft } from '../src/electricity/meter-tree-model';
import type { MeterFeed } from '../src/api/electricity-control';
import { controlApi, notReady } from '../src/api/electricity-control';
import { ApiError } from '../src/api/client';
import { FLOORS, INSTALLED, NOW, counterAt, dayOf, historyAnswer, historyOf, linesNow, measurementsNow, nextDay, usedIn } from '../src/meter-control/fixtures';
import { useBuilding } from '../src/meter-control/building';
import { controlOf, loadControl } from '../src/meter-control/data';
import { buildAreaTree, getMeter, listMeters, meterSeries, summarize, totalParts, withoutMain, type Meter } from '../src/api/electricity-meters';
import { getReadingLog } from '../src/api/electricity-readings';
import { elec } from '../src/api/electricity-billing';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ok = (value: number): Reading => ({ value, state: 'ok', reason: null, readAt: 1, last: value });
const meter = (id: string, values: Record<string, Reading>, more: Partial<ControlMeter> = {}): ControlMeter => ({
  id, name: id, status: 'reporting', model: 'm', role: 'unit', parent: null, placed: true, floor: 'f0', floorName: 'f0', spotId: 's', spot: 's', type: 'apartment', typeName: 'apartment', customer: null, customerId: null, whose: '', accounts: [], address: 1, powerReadAt: 1, detailReadAt: 1,
  values, reading: 0, today: 0, month: 0, yesterday: 0, gap: null, ...more,
});
const kinds = (m: ControlMeter, all: ControlMeter[] = [m]) => alertsOf(m, all).map((a) => a.kind);

/** The invented building replaces the demo data and stops the clock for the whole process: a worker of its own, so no other file reads this building. */
const test = base.extend<object, { building: true }>({
  building: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      useBuilding();
      await use(true);
    },
    { scope: 'worker', auto: true },
  ],
});
// the first reading of the building works out a year of days for 107 meters
test.setTimeout(90_000);

// ---- one building on every page
test('the meters page, the control page, the meter page and what was measured show one reading of every meter', async () => {
  const [list, control, sent] = [await listMeters(), await loadControl(), measurementsNow()];
  expect(list.length).toBe(107);
  expect(control.meters.map((m) => m.id)).toEqual(list.map((m) => m.id));
  expect(sent.items.map((m) => m.meter_id).sort()).toEqual(list.map((m) => m.id).sort());
  for (const m of control.meters) {
    const row = list.find((x) => x.id === m.id);
    const card = await getMeter(m.id);
    expect([m.name, m.status, m.reading, m.today, m.month], m.id).toEqual([row?.name, row?.status, row?.reading_kwh, row?.today_kwh, row?.month_kwh]);
    expect([card.name, card.status, card.reading_kwh, card.today_kwh, card.month_kwh], m.id).toEqual([m.name, m.status, m.reading, m.today, m.month]);
    // the counter among the measured values is the same counter
    if (m.status !== 'paused') expect(shown(m, 'energy_import') ?? read(m, 'energy_import').last, m.id).toBe(m.reading);
  }
});

test('the totals of the two pages are one sum: the main meters stay out of the use', async () => {
  const [list, control] = [await listMeters(), await loadControl()];
  expect(summarize(withoutMain(control.list))).toEqual(summarize(withoutMain(list)));
  const units = control.meters.filter((m) => m.role !== 'main' && m.role !== 'board');
  expect(summarize(withoutMain(list)).today_kwh).toBeCloseTo(units.reduce((a, m) => a + (m.today ?? 0), 0), 1);
  expect(control.meters.filter((m) => m.role === 'main' || m.role === 'board').map((m) => m.id)).toEqual(list.filter((m) => m.main).map((m) => m.id));
  expect(control.meters.filter((m) => m.role === 'main').length).toBe(1);
  expect(buildAreaTree([...control.list])).toEqual(buildAreaTree([...list]));
});

test('a total: empty without one number, and no total for several main meters nobody placed', () => {
  const at = (building: string) => ({ floor_id: 'f', floor_name: 'f', building_id: building, building_name: building, unit_id: null, unit_label: null, unit_kind: null });
  const m = (id: string, today: number | null, main = false, building = 'b1') => ({ id, name: id, main, place: at(building), today_kwh: today, month_kwh: today, status: 'reporting' }) as unknown as Meter;
  // nobody has a number: empty, never 0; one 0 is a 0
  expect(summarize([m('a', null), m('b', null)])).toMatchObject({ today_kwh: null, month_kwh: null, several_mains: false, total: 2 });
  expect(summarize([m('a', 0), m('b', null)])).toMatchObject({ today_kwh: 0, month_kwh: 0 });
  expect(summarize([])).toMatchObject({ today_kwh: null, several_mains: false, total: 0 });
  // 300 that feeds 180 and 120: 600 was said before
  const three = [m('top', 300, true), m('left', 180, true), m('right', 120, true)];
  expect(summarize(three)).toMatchObject({ today_kwh: null, month_kwh: null, several_mains: true, reporting: 3 });
  expect(summarize([...three, m('flat', 5)])).toMatchObject({ today_kwh: null, several_mains: true });
  const tree: Record<string, string | null> = { top: null, left: 'top', right: 'top' };
  expect(summarize(three, (id) => tree[id])).toMatchObject({ today_kwh: 300, several_mains: false });
  // through a meter that is not in the list, and two at the top of the tree
  expect(totalParts([three[0]!, three[1]!], (id) => ({ top: null, left: 'mid', mid: 'top' })[id])?.map((x) => x.id)).toEqual(['top']);
  expect(summarize(three, () => null).today_kwh).toBe(600);
  // one of them is not placed
  expect(totalParts(three, (id) => ({ top: null, left: 'top' })[id])).toBeNull();
  // two buildings, a main meter in each
  expect(summarize([m('a', 10, true), m('b', 20, true, 'b2')])).toMatchObject({ today_kwh: 30, several_mains: false });
  // a circle does not hang the page
  expect(totalParts(three, (id) => ({ top: 'left', left: 'top', right: 'top' })[id])).toEqual([]);
});

test('a total: a meter that feeds others here is never added to them, marked as main or not', () => {
  const place = { floor_id: 'f', floor_name: 'f', building_id: 'b1', building_name: 'b1', unit_id: null, unit_label: null, unit_kind: null };
  const m = (id: string, today: number, main = false) => ({ id, name: id, main, place, today_kwh: today, month_kwh: today * 10, status: 'reporting' }) as unknown as Meter;
  const by = (tree: Record<string, string | null>) => (id: string) => tree[id];
  const [board, a, b] = [m('board', 100), m('a', 60), m('b', 38)];
  const tree = by({ board: null, a: 'board', b: 'board' });
  // 100 that feeds 60 and 38 is 98, not 198; marked as main too, the same
  expect(summarize([board, a, b], tree)).toMatchObject({ today_kwh: 98, month_kwh: 980, several_mains: false, total: 3 });
  expect(summarize([m('board', 100, true), a, b], tree).today_kwh).toBe(98);
  // three levels, and the one in the middle left out of the list
  const deep = by({ top: null, board: 'top', a: 'board', b: 'board' });
  expect(summarize([m('top', 101), board, a, b], deep).today_kwh).toBe(98);
  expect(summarize([m('top', 101, true), board, a, b], deep).today_kwh).toBe(98);
  expect(summarize([m('top', 101), a, b], deep).today_kwh).toBe(98);
  // the board is not in the list, or what it feeds is not
  expect(summarize([a, b], tree).today_kwh).toBe(98);
  expect(summarize([board, m('other', 5)], tree).today_kwh).toBe(105);
  // no tree: the sum of the list, as it always was
  expect(summarize([board, a, b]).today_kwh).toBe(198);
  expect(summarize([board, a, b], by({})).today_kwh).toBe(198);
});

test('who feeds a meter: a meter that feeds others is a top until it is placed itself', () => {
  const feeder = feederOf([meter('top', {}, { placed: false }), meter('a', {}, { parent: 'top' }), meter('b', {}, { placed: false }), meter('c', {})]);
  expect(['top', 'a', 'b', 'c', 'nobody'].map(feeder)).toEqual([null, 'top', undefined, null, undefined]);
});

test('the hours under a chart: at every hour it is opened, at every width, and on the days the clock changes', () => {
  const HOUR = 3_600_000;
  const label = (t: number) => new Date(t).getHours();
  const days: [string, number, number, number][] = [['an ordinary day', 2026, 11, 22], ['spring, 23 hours', 2026, 2, 27], ['autumn, 25 hours', 2026, 9, 25]];
  for (const [name, y, mo, d] of days) for (const width of [250, 330, 500, 800]) for (let h = 0; h < 24; h += 1) {
    const to = new Date(y, mo, d, h, 20).getTime();
    const from = to - 24 * HOUR;
    const got = timesOf(from, to, width);
    const every = [1, 2, 3, 6, 12].find((k) => 24 / k <= Math.floor(width / 58)) ?? 12;
    const at = `${name}, ${width} px, opened at ${h}:20`;
    // every hour of the clock that the step names, once, inside the chart
    const hours = Array.from({ length: 25 }, (_, i) => new Date(from).setMinutes(0, 0, 0) + i * HOUR).filter((t) => t >= from && t <= to && label(t) % every === 0);
    expect(got, at).toEqual(hours);
    expect(got.length, at).toBeGreaterThanOrEqual(Math.floor(24 / every) - 1);
    expect(got.length * 58, at).toBeLessThanOrEqual(width + 58);
  }
  const to = new Date(2026, 11, 22, 14, 36).getTime();
  // the small chart of the summary on a tablet: two hours would stand on one another
  expect(timesOf(to - 24 * HOUR, to, 72).map(label)).toEqual([0]);
  expect(timesOf(to - 24 * HOUR, to, 100).map(label)).toEqual([0, 12]);
  expect(timesOf(to - HOUR, to, 500).map((t) => new Date(t).getMinutes())).toEqual([40, 50, 0, 10, 20, 30]);
  const week = timesOf(to - 7 * 24 * HOUR, to, 500);
  expect([week.length, week.every((t) => label(t) === 0)]).toEqual([7, true]);
});

test('an account counts the use its meters show: the period so far, the readings and the parts', async () => {
  const [control, accounts] = [await loadControl(), await elec().listAccounts()];
  expect(accounts.length).toBeGreaterThan(50);
  for (const { account } of accounts) {
    const s = await elec().accountStatus(account.id);
    for (const r of s.rows) {
      const m = control.meters.find((x) => x.id === r.meter_id);
      const at = `${account.id} ${r.meter_id}`;
      // the period is the calendar month, as the "this month" column
      expect(r.kwh, at).toBeCloseTo(m?.month ?? 0, 1);
      if (r.end !== null) expect(r.end, at).toBeCloseTo(m?.reading ?? -1, 1);
      if (r.start !== null && r.end !== null) expect(r.end - r.start, at).toBeCloseTo(r.kwh, 1);
      expect(m?.accounts.map((a) => a.id), 'the meter names the account back').toContain(account.id);
    }
    expect(s.kwh ?? 0, account.id).toBeCloseTo(s.rows.reduce((a, r) => a + r.part, 0), 1);
  }
});

test('every meter of a unit is in the account of whoever rents it, and a meter two accounts share belongs to nobody', async () => {
  const { meters } = await loadControl();
  const units = meters.filter((x) => x.role === 'unit');
  for (const m of units) expect([m.id, m.accounts.length]).toEqual([m.id, m.customer ? 1 : 0]);
  expect(units.filter((m) => !m.customer).length, 'some units stand empty').toBeLessThan(20);
  const chiller = meters.find((m) => m.id === 'chill1');
  expect([chiller?.accounts.length, chiller?.customer]).toEqual([2, null]);
});

test('the bars of the meter page add up to the month and to the counter', async () => {
  const [from, list] = [new Date(2026, 11, 1), await listMeters()];
  for (const id of ['main', 'sh4', 'sh5', 'chill2']) {
    const bars = (await meterSeries(id, '1d', from.toISOString(), new Date(NOW).toISOString())).filter((i) => Date.parse(i.t) >= from.getTime());
    expect(bars.length, id).toBe(22);
    expect(bars.reduce((a, i) => a + i.kwh, 0), id).toBeCloseTo(list.find((m) => m.id === id)?.month_kwh ?? -1, 1);
  }
  let sum = 0;
  for (let t = INSTALLED; t <= NOW; t = nextDay(t)) sum += dayOf('sh4', t) ?? 0;
  expect(sum).toBeCloseTo(counterAt('sh4'), 0);
  expect(usedIn('sh4', from.getTime(), NOW)).toBeCloseTo((await getMeter('sh4')).month_kwh ?? -1, 2);
});

test('the readings a person took agree with the counter of the same day, and give the factor that is offered', async () => {
  const log = await getReadingLog('main');
  expect(log.items.length).toBe(2);
  for (const r of log.items) expect(r.value_kwh - (r.system_kwh ?? 0)).toBeCloseTo(r.deviation_kwh ?? NaN, 3);
  const [later, first] = log.items;
  const factor = ((later?.value_kwh ?? 0) - (first?.value_kwh ?? 0)) / ((later?.system_kwh ?? 0) - (first?.system_kwh ?? 0));
  expect(factor.toFixed(4)).toBe(log.suggestion?.factor);
});

// ---- what was measured, and when
type Measured = Parameters<typeof readingsOf>[0];
const measured = (state: Measured['state'], v: Partial<Measured['values'][number]>): Measured => ({
  state, values: [{ key: 'power', slot: null, value: null, unit: 'kW', state: 'ok', reason: null, read_at: '2026-12-22T12:00:00Z', last_value: null, ...v }],
});

test('late and not reporting come from the answer: the usual pace, then the setting; under the usual pace nothing is late', () => {
  const clock = { fresh_for_seconds: 1200, not_reporting_after_seconds: 3600 };
  expect([0, 1200, 1201, 3600, 3601].map((s) => clockState(s, clock))).toEqual(['ok', 'ok', 'late', 'late', 'stale']);
  // the setting is the owner's: two hours keep a reading late for longer, ten minutes leave no room for "late"
  expect(clockState(7000, { ...clock, not_reporting_after_seconds: 7200 })).toBe('late');
  expect([500, 700, 1300].map((s) => clockState(s, { ...clock, not_reporting_after_seconds: 600 }))).toEqual(['ok', 'stale', 'stale']);
});

test('a late reading shows its last value with its hour, is no alert and is in no sum', () => {
  const m = meter('l', readingsOf(measured('reporting', { state: 'late', reason: 'late_reading', last_value: 4.2 })));
  expect([num(m, 'power'), shown(m, 'power'), isLate(m), isOld(m)]).toEqual([null, 4.2, true, false]);
  expect(kinds(m)).toEqual([]);
  expect(lookOf(m, [])).toBe('late');
  const b = meter('b', { 'power:': ok(10) }, { role: 'board' });
  expect(gapOf(b, [{ ...m, parent: 'b' }])).toMatchObject({ sum: 0, missing: 1 });
});

test('a meter that reports with old measurements keeps its state and shows the last values as old, never as current', async () => {
  const m = meter('o', readingsOf(measured('reporting', { state: 'stale', reason: 'old_reading', last_value: 1.9 })));
  expect([read(m, 'power').state, num(m, 'power'), shown(m, 'power'), isOld(m), isLate(m)]).toEqual(['old', null, 1.9, true, false]);
  expect([lookOf(m, []), kinds(m)]).toEqual(['old', []]);
  // the same value of a meter that does not report is not shown as a value at all
  const gone = meter('g', readingsOf(measured('not_reporting', { state: 'stale', reason: 'old_reading', last_value: 1.9 })), { status: 'stale' });
  expect([read(gone, 'power').state, shown(gone, 'power'), kinds(gone)[0]]).toEqual(['stale', null, 'silent']);
  expect((await loadControl()).meters.filter(isOld).map((x) => x.status)).toEqual(['reporting']);
});

test('the sample shows every state of a value and of a meter, and every value is fresh or has a reason', async () => {
  const { meters, alerts, limits } = await loadControl();
  const sent = measurementsNow();
  expect(ALL_VALUES.length).toBe(25);
  expect(limits.silent_after_minutes * 60).toBe(sent.not_reporting_after_seconds);
  expect(new Set(sent.items.flatMap((m) => m.values.map((v) => v.state)))).toEqual(new Set(['ok', 'late', 'stale', 'missing']));
  expect(new Set(meters.map((m) => m.status))).toEqual(new Set(['reporting', 'stale', 'paused']));
  expect(new Set(meters.map((m) => lookOf(m, alerts.get(m.id) ?? [])))).toEqual(new Set(['ok', 'late', 'old', 'alert', 'never', 'silent', 'paused']));
  for (const v of sent.items.flatMap((m) => m.values)) {
    if (v.state === 'ok') {
      expect(typeof v.value).toBe('number');
      expect((NOW - Date.parse(v.read_at ?? '')) / 1000).toBeLessThanOrEqual(sent.fresh_for_seconds);
    } else {
      expect(v.value, 'a late, an old and a missing value is never a current number').toBeNull();
      expect(v.reason).toBeTruthy();
    }
  }
  for (const m of meters) {
    expect(m.parent === null, m.id).toBe(m.role === 'main');
    if (m.status === 'paused') expect([m.values, alerts.get(m.id)]).toEqual([{}, []]);
  }
  expect(new Set([...alerts.values()].flat().map((a) => a.kind)), 'the sample shows every kind of alert').toEqual(new Set(ALERT_KINDS));
});

test('the physics of the sample holds: S² = P² + Q², the phases add up, a board carries its meters', async () => {
  const { meters } = await loadControl();
  for (const m of meters.filter((x) => num(x, 'power'))) {
    const p = num(m, 'power') ?? 0;
    const q = num(m, 'reactive_power') ?? 0;
    expect(Math.hypot(p, q) / (num(m, 'apparent_power') ?? 1)).toBeCloseTo(1, 1);
    expect((['1', '2', '3'] as const).reduce((a, s) => a + (num(m, 'power', s) ?? 0), 0)).toBeCloseTo(p, 1);
  }
  for (const m of meters.filter((x) => x.role === 'board' || x.role === 'main')) expect(m.gap?.gap, m.id).toBeGreaterThanOrEqual(0);
});

// ---- the rules
test('a fresh 0 is a value; a meter that never counted is told from one that is quiet now', () => {
  const quiet = meter('q', { 'power:': ok(0), 'energy_import:': ok(512) });
  const never = meter('n', { 'power:': ok(0), 'energy_import:': ok(0) });
  const gone = meter('g', { 'power:': { value: null, state: 'missing', reason: 'communication_error', readAt: 1, last: 4 } }, { status: 'stale' });
  const paused = meter('p', {}, { status: 'paused' });
  expect(kinds(quiet)).toEqual([]);
  expect(neverCounted(never)).toBe(true);
  expect([quiet, never, gone, paused].map((m) => lookOf(m, alertsOf(m, [m]).map((f) => ({ ...f, meter: m, since: null, until: null }))))).toEqual(['ok', 'never', 'silent', 'paused']);
});

test('voltage, phase spread and power factor alerts, and the loads too small to judge', () => {
  const volts = (a: number, b: number, c: number) => ({ 'voltage:1': ok(a), 'voltage:2': ok(b), 'voltage:3': ok(c) });
  const amps = (a: number, b: number, c: number) => ({ 'current:1': ok(a), 'current:2': ok(b), 'current:3': ok(c) });
  const base = { 'power:': ok(5), 'energy_import:': ok(9), 'apparent_power:': ok(5.2), 'power_factor:': ok(0.96) };
  expect(kinds(meter('a', { ...base, ...volts(230, 207, 253), ...amps(10, 10, 10) }))).toEqual([]);
  const low = alertsOf(meter('b', { ...base, ...volts(230, 206.9, 231), ...amps(10, 10, 10) }), []);
  expect(low.map((a) => [a.kind, a.slot, a.value])).toEqual([['voltage', '2', 206.9]]);
  expect(kinds(meter('c', { ...base, ...volts(230, 230, 230), ...amps(30, 10, 8) }))).toEqual(['spread']);
  expect(kinds(meter('d', { ...base, ...volts(230, 230, 230), ...amps(1.2, 0.1, 0.1) })), 'a few hundred watts on one phase is no fault').toEqual([]);
  expect(kinds(meter('e', { ...base, 'power_factor:': ok(-0.7) })), 'the sign is the direction, the size is the factor').toEqual(['pf']);
  expect(kinds(meter('f', { ...base, 'apparent_power:': ok(0.4), 'power_factor:': ok(0.5) }))).toEqual([]);
  expect(spread(meter('g', amps(0, 0, 0)), 'current')).toBeNull();
  expect(spread(meter('h', { 'current:1': ok(3) }), 'current')).toBeNull();
});

test('the difference of a board says how many meters under it have no value', () => {
  const b = meter('b', { 'power:': ok(10), 'energy_import:': ok(1) }, { role: 'board' });
  const kids = [meter('x', { 'power:': ok(6) }, { parent: 'b' }), meter('y', { 'power:': { value: null, state: 'missing', reason: 'communication_error', readAt: null, last: null } }, { parent: 'b' })];
  expect(childrenOf(b, kids).length).toBe(2);
  expect(gapOf(b, kids)).toEqual({ own: 10, sum: 6, gap: 4, pct: 40, missing: 1, count: 2 });
  expect(gapOf(kids[0] as ControlMeter, kids)).toBeNull();
});

test('pages: every meter once, a heading on top of every page, never a heading alone at the end', async () => {
  const { meters } = await loadControl();
  const groups = groupMeters(meters, (m) => m.floor, (id) => id, FLOORS);
  expect(groups.map((g) => g.id)).toEqual(FLOORS.filter((f) => meters.some((m) => m.floor === f)));
  for (const per of [2, 5, 11, 14, 40]) {
    const pages = pageLines(groups, per);
    expect(pages.flat().filter((l) => l.kind === 'meter').length).toBe(107);
    for (const p of pages) {
      expect(p.length).toBeLessThanOrEqual(per);
      expect(p[0]?.kind).toBe('head');
      expect(p.at(-1)?.kind).toBe('meter');
    }
  }
});

test('the tile wall holds all 107 meters on a desktop, and pages on a phone', () => {
  const wide = tileGrid(119, 1240, 560, 80, 50);
  expect(wide.per).toBe(119);
  expect(wide.cols * wide.rows).toBeGreaterThanOrEqual(119);
  expect(560 / wide.rows).toBeGreaterThanOrEqual(50);
  const phone = tileGrid(119, 358, 430, 80, 50);
  expect(phone.per).toBeLessThan(119);
  expect(phone.per).toBe(phone.cols * phone.rows);
});

test('search, numbers, ticks and statistics', () => {
  expect(matches(['דירה 12', 'משפחת אלון', null], 'אלון 12')).toBe(true);
  expect(matches(['לוח דירות א׳'], 'דירות א')).toBe(true);
  expect(matches(['דירה 12'], 'חנות')).toBe(false);
  // a value nobody read is a dash in every writer of numbers: Intl would write null as 0
  for (const s of [fixed(null, 1), show('current', null), show('power_factor', null), showLoad(null)]) expect(s).toBe('–');
  expect(show('current', 0)).toBe('0.0');
  expect(show('power_factor', -0.864)).toBe('0.86');
  expect(show('reactive_power', -1.401)).toBe('\u22121.40');
  expect(fixed(-0.001, 2), 'no minus zero').toBe('0.00');
  expect(statsOf([{ t: 1, v: 3 }, { t: 2, v: null }, { t: 3, v: 5, lo: 1, hi: 9 }])).toEqual({ min: { t: 3, v: 1 }, max: { t: 3, v: 9 }, avg: 4 });
  expect(statsOf([{ t: 1, v: null }])).toBeNull();
  const t = ticksOf(0, 187);
  expect(t[0]).toBe(0);
  expect(t.at(-1)).toBeGreaterThanOrEqual(187);
});

test('a meter with a counter alone is never drawn as one that measures: no live value, no phases, and no zero', () => {
  const counter = meter('c', { 'energy_import:': ok(512) });
  expect([isLive(counter), phasesOf(counter), num(counter, 'power')]).toEqual([false, [], null]);
  const one = meter('o', { 'power:': ok(2), 'voltage:1': ok(231), 'current:1': ok(8.7) });
  expect([isLive(one), phasesOf(one)]).toEqual([true, ['1']]);
});

test('the diagram: any tree fits - boards, a main meter straight over a hundred units, several main meters, and no tree at all', () => {
  const m = (id: string, parent: string | null) => meter(id, {}, { parent });
  const ids = (list: readonly ControlMeter[]) => list.map((x) => x.id);
  // a main meter over two boards and one meter of its own
  const house = [m('main', null), m('b1', 'main'), m('b2', 'main'), m('lift', 'main'), m('a', 'b1'), m('b', 'b1'), m('c', 'b2')];
  const first = branchesOf(house, null, false, 8);
  expect([first?.head.id, ids(first?.boards ?? []), ids(first?.leaves ?? []), first?.grouped, first?.open.id, ids(first?.kids ?? [])]).toEqual(['main', ['b1', 'b2'], ['lift'], false, 'b1', ['a', 'b']]);
  expect(branchesOf(house, 'b2', false, 8)?.kids.map((x) => x.id)).toEqual(['c']);
  // more on the bus than fits: the meters with nothing under them stand behind one node, which opens them
  const tight = branchesOf(house, 'main', true, 2);
  expect([tight?.grouped, tight?.open.id, ids(tight?.kids ?? [])]).toEqual([true, 'main', ['lift']]);
  // no board between the main meter and the units: the units are its panel
  const flat = [m('main', null), ...Array.from({ length: 100 }, (_, i) => m(`u${i}`, 'main'))];
  const wide = branchesOf(flat, null, false, 8);
  expect([wide?.boards.length, wide?.open.id, wide?.kids.length]).toEqual([0, 'main', 100]);
  // a board under a board opens in its turn, and two main meters each have a diagram
  const deep = [...house, m('sub', 'a'), m('main2', null), m('z', 'main2')];
  expect(branchesOf(deep, 'a', false, 8)?.head.id).toBe('b1');
  expect(ids(branchesOf(deep, null, false, 8)?.roots ?? [])).toEqual(['main', 'main2']);
  expect(branchesOf(deep, 'main2', false, 8)?.kids.map((x) => x.id)).toEqual(['z']);
  // nobody said what feeds what, or the address names a meter that is not here
  expect(branchesOf(house.map((x) => ({ ...x, parent: null })), null, false, 8)).toBeNull();
  expect(branchesOf(house, 'gone', false, 8)?.head.id).toBe('main');
});

test('the lines of the day come from one read: today and yesterday on the same hours, a gap where nobody read', () => {
  const step = 900;
  const lines = { start: 1_000_000, step_seconds: step, unit: 'kW', reason: null, items: [{ meter_id: 'a', values: [1, 2, 3, null] }, { meter_id: 'b', values: [1, null, 4, null] }] } as Parameters<typeof dayLine>[0];
  expect(dayLine(lines, ['a', 'b'])).toEqual([{ t: (1_000_000 + 2 * step) * 1000, v: 7 }, { t: (1_000_000 + 3 * step) * 1000, v: null }]);
  expect(dayLine(lines, ['a', 'b'], true).map((p) => p.v)).toEqual([2, 2]);
  expect([dayLine(null, ['a']), dayLine(lines, ['nobody'])]).toEqual([[], []]);
  expect(peakOf(dayLine(lines, ['a']))?.v).toBe(3);
  expect(peakOf([{ t: 1, v: null }])).toBeNull();
  // the building's own line: 107 meters, two days of quarter hours
  expect(linesNow().items.every((l) => l.values.length === 192)).toBe(true);
});

test('the history on the screen is the answer: its span, its least and greatest, and nothing drawn when nothing was kept', () => {
  const said = historyShown(historyAnswer({ meter_ids: ['main'], key: 'power', slots: [], range: 'week' }));
  expect([said.phase, said.band, said.series.length]).toEqual(['ok', true, 1]);
  expect(said.to - said.from).toBe(604_800_000);
  const all = said.series[0]?.points.flatMap((p) => (p.v === null ? [] : [p.lo ?? p.v, p.hi ?? p.v])) ?? [];
  expect(said.series[0]?.stats?.max.v).toBeCloseTo(Math.max(...all), 3);
  const none = historyShown({ key: 'power', unit: 'kW', start: 0, end: 10, step_seconds: 5, kept_from: null, items: [{ meter_id: 'x', slot: null, t: [0, 5], v: [null, null], lo: null, hi: null, min: null, max: null, mean: null, reason: 'no_history' }] } as unknown as Parameters<typeof historyShown>[0]);
  expect(none.phase).toBe('none');
  // two meters read at different moments: the cross line takes the nearest reading within a step, and none across a gap
  const pts = [{ t: 0, v: 1 }, { t: 600_000, v: 2 }];
  expect([near(pts, 250_000)?.v, near(pts, 400_000)?.v, near(pts, 1_100_000)?.v, near(pts, 9_000_000)?.v, near([], 0)]).toEqual([1, 2, 2, undefined, undefined]);
});

test('what feeds what is saved whole, with the revision it was read at: a second writer and a circle are refused', async () => {
  const api = controlApi();
  const before = await api.tree();
  expect([before.configured, before.items.length]).toEqual([true, 107]);
  const saved = await api.saveTree(before.revision, before.items.map((i) => ({ meter_id: i.meter_id, parent_id: i.parent_id })));
  expect(saved.revision).toBe(before.revision + 1);
  const code = (run: Promise<unknown>) => run.then(() => 'saved', (e: ApiError) => `${e.status} ${e.code}`);
  expect(await code(api.saveTree(before.revision, []))).toBe('409 revision_conflict');
  const board = before.items.find((i) => i.parent_id === 'main')?.meter_id ?? '';
  expect(await code(api.saveTree(saved.revision, [{ meter_id: 'main', parent_id: board }]))).toBe('422 tree_cycle');
  expect(await code(api.saveTree(saved.revision, [{ meter_id: board, parent_id: board }]))).toBe('422 tree_self');
  expect((await api.tree()).items.map((i) => i.parent_id)).toEqual(before.items.map((i) => i.parent_id));
});

test('the settings of what feeds what: proposals count for nothing until taken, a circle cannot be chosen, a change put back is no change', () => {
  const feed = (id: string, more: Partial<MeterFeed> = {}): MeterFeed => ({ meter_id: id, name: id, status: 'active', main: false, place: null, parent_id: null, placed: false, suggested_parent_id: null, suggestion: null, ...more });
  // the day the page is opened for the first time: nobody placed anything, and the server has a proposal for most
  const items = [
    feed('main', { main: true }), feed('shops', { main: true, suggested_parent_id: 'main', suggestion: 'main_name' }),
    feed('s1', { suggested_parent_id: 'shops', suggestion: 'unit_kind' }), feed('s2', { suggested_parent_id: 'shops', suggestion: 'unit_kind' }), feed('odd'),
  ];
  const none: TreeDraft = new Map();
  expect(changesOf(items, none)).toEqual([]);
  expect(rowsOf(items, none).map((r) => [r.item.meter_id, r.depth, r.placed])).toEqual(items.map((i) => [i.meter_id, 0, false]));
  expect([...proposals(items, none)]).toEqual([['main', null], ['shops', 'main'], ['s1', 'shops'], ['s2', 'shops']]);
  const all = takeAll(items, none);
  expect(changesOf(items, all).length).toBe(4);
  expect(proposals(items, all).size).toBe(0);
  expect(items.filter((i) => !isPlaced(i, all)).map((i) => i.meter_id)).toEqual(['odd']);
  expect(rowsOf(items, all).map((r) => `${r.item.meter_id}${r.depth}`)).toEqual(['main0', 'shops1', 's12', 's22', 'odd0']);
  // what is under a meter may not feed it
  expect([...branchOf(items, all, 'shops')].sort()).toEqual(['s1', 's2', 'shops']);
  expect(feedersFor(items, all, ['shops']).map((i) => i.meter_id)).toEqual(['main', 'odd']);
  expect(feedersFor(items, all, ['main']).map((i) => i.meter_id)).toEqual(['odd']);
  // two proposals that point at each other: one is taken, the circle is not closed
  const loop = [feed('a', { suggested_parent_id: 'b' }), feed('b', { suggested_parent_id: 'a' })];
  expect(changesOf(loop, takeAll(loop, none))).toEqual([{ meter_id: 'a', parent_id: 'b' }]);
  // METER-TREE-ONLY-MAIN-2800: what rests only on there being one main meter is told apart, as long as nobody placed the meter
  const weak = [feed('main', { main: true }), feed('x', { suggested_parent_id: 'main', suggestion: 'only_main' }), feed('y', { suggested_parent_id: 'main', suggestion: 'only_main' }), feed('z', { suggested_parent_id: 'main', suggestion: 'floor' })];
  expect(weakOf(weak, none).map((i) => i.meter_id)).toEqual(['x', 'y']);
  expect(weakOf(weak, new Map([['x', null]])).map((i) => i.meter_id)).toEqual(['y']);
  // METER-TREE-MEASURED-2810: a main meter put under another by the name counts as told only where both are known to stand in one building
  const at = (building: string) => ({ floor_id: 'f', floor_name: 'f', building_id: building, building_name: building, unit_id: null, unit_label: null, unit_kind: null });
  const named = (one: string | null, two: string | null) => weakOf(items.map((i) => (i.main ? { ...i, place: ((b) => (b ? at(b) : null))(i.meter_id === 'main' ? one : two) } : i)), none).map((i) => i.meter_id);
  expect(named('b1', 'b1')).toEqual([]);
  expect([named('b1', 'b2'), named('b1', null), named(null, 'b1'), named(null, null)]).toEqual([['shops'], ['shops'], ['shops'], ['shops']]);
  // stored under a board, moved and moved back
  const stored = [feed('main', { placed: true }), feed('x', { placed: true, parent_id: 'main' })];
  expect(changesOf(stored, new Map([['x', null]]))).toEqual([{ meter_id: 'x', parent_id: null }]);
  expect(changesOf(stored, new Map([['x', 'main']]))).toEqual([]);
});

test('the messages of the alerts are off until somebody turns one on, each kind by itself', async () => {
  const api = controlApi();
  const before = await api.messages();
  expect(Object.keys(before ?? {}).sort()).toEqual([...ALERT_KINDS].sort());
  expect(Object.values(before ?? {}).every((m) => !m.enabled)).toBe(true);
  await api.saveMessage('voltage', true, before?.voltage?.revision ?? 0);
  expect([(await api.messages())?.voltage?.enabled, (await api.messages())?.pf?.enabled]).toEqual([true, false]);
  await expect(api.saveMessage('voltage', false, before?.voltage?.revision ?? 0), 'an old revision never writes over a newer one').rejects.toMatchObject({ status: 409 });
});

test('the limits of the settings are the limits the alerts are judged by', async () => {
  const api = controlApi();
  const count = async () => [...(await loadControl()).alerts.values()].flat().filter((a) => a.kind === 'pf').length;
  const was = await count();
  expect((await loadControl()).limits.pf_min).toBeCloseTo(DEFAULT_LIMITS.pf_min, 5);
  await api.saveLimits({ alert_pf_min_pct: 50 });
  expect([await count(), (await loadControl()).limits.pf_min]).toEqual([0, 0.5]);
  await api.saveLimits({ alert_pf_min_pct: 92 });
  expect(await count()).toBe(was);
  await expect(api.saveLimits({ alert_pf_min_pct: 5 })).rejects.toMatchObject({ status: 422 });
});

test('the examples of the server contract draw a page: the values, the customer, the alert, and a building with no meters', () => {
  const doc = readFileSync(path.resolve(SRC, '../../docs/changes/METER-CONTROL-SERVER-2780.md'), 'utf8');
  const example = (name: string) => [...doc.matchAll(new RegExp('```json ' + name + '\\n([\\s\\S]*?)```', 'g'))].map((m) => JSON.parse(m[1] ?? '') as never);
  const [full, empty] = example('control') as unknown as Parameters<typeof controlOf>[1][];
  const row = (id: string, name: string) => ({ id, name, status: 'reporting', reading_kwh: 10, today_kwh: 1, month_kwh: 5, floor_id: 'f0', floor_name: 'Ground', accounts: [], accounts_count: 0, revision: 1, main: id === 'm-main', place: null }) as unknown as Parameters<typeof controlOf>[0][number];
  const link = { state: 'ok', power_read_at: '2026-12-22T12:36:12Z', detail_read_at: '2026-12-22T12:36:12Z' };
  const value = (v: number) => ({ key: 'power', slot: null, value: v, unit: 'kW', state: 'ok', reason: null, read_at: '2026-12-22T12:36:12Z', last_value: null });
  const measuredNow = { connected: true, fresh_for_seconds: 1200, not_reporting_after_seconds: 3600, items: [['m-main', 186.4], ['m-shop3', 4.2]].map(([id, v]) => ({ meter_id: id, name: id, status: 'active', state: 'reporting', main: false, place: null, link, values: [value(v as number)] })) } as unknown as Parameters<typeof controlOf>[2];
  const got = controlOf([row('m-main', 'Main meter'), row('m-shop3', 'Shop 3'), row('new', 'Connected a second ago')], full as Parameters<typeof controlOf>[1], measuredNow);
  expect(got.meters.map((m) => [m.id, m.role, num(m, 'power'), m.customer, m.gap?.pct ?? null])).toEqual([['m-main', 'main', 186.4, null, 8.3], ['m-shop3', 'unit', 4.2, 'Example bakery', null]]);
  expect(got.alerts.get('m-shop3')?.map((a) => [a.kind, a.slot, a.value, a.since])).toEqual([['voltage', '3', 204.6, Date.parse('2026-12-22T11:58:00Z')]]);
  expect(got.limits.voltage_low).toBe(207);
  const none = controlOf([], empty as Parameters<typeof controlOf>[1], { ...measuredNow, items: [] });
  expect([none.reason, none.list, none.meters, none.summary.power_kw]).toEqual(['no_meters', [], [], null]);
  const history = historyShown(example('history')[0] as never);
  expect([history.series.length > 0, history.to > history.from]).toEqual([true, true]);
  const lines = example('lines')[0] as unknown as Parameters<typeof dayLine>[0];
  expect(dayLine(lines, lines?.items.map((l) => l.meter_id) ?? []).length).toBe(Math.floor((lines?.items[0]?.values.length ?? 0) / 2));
});

test('a server that does not have the page yet is told from a fault', () => {
  const err = (status: number) => new ApiError(status, { code: 'x', user_message: '', retryable: false, correlation_id: '', details: {} });
  expect([501, 500, 404].map((s) => notReady(err(s)))).toEqual([true, false, false]);
  expect(notReady(new Error('x'))).toBe(false);
});

test('the history ends at the value on the screen, and a silent meter has a gap, not zeros', async () => {
  const { meters } = await loadControl();
  const main = meters.find((m) => m.role === 'main') as ControlMeter;
  for (const range of ['hour', 'day', 'week', 'month'] as const) expect(historyOf(main, 'power', '', range).at(-1)?.v).toBeCloseTo(num(main, 'power') ?? 0, 2);
  for (const m of [meters.find((x) => x.status === 'stale'), meters.find(isOld)] as ControlMeter[]) {
    const h = historyOf(m, 'power', '', 'day');
    expect(h.at(-1)?.v, m.id).toBeNull();
    expect(h[0]?.v, m.id).not.toBeNull();
  }
});

test('the invented building is only in the development server; the product loads the page when it is opened', () => {
  const file = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
  for (const f of ['shell/nav.ts', 'shell/sw-app.ts', 'shell/lazy-screens.ts', 'screens/system-index.ts']) expect(file(f), f).not.toMatch(/(from|import\()\s*'[^']*meter-control\//);
  const screen = file('screens/infra-electricity.ts');
  // live.ts comes with the screen anyway (page-meters.ts asks it); the screen tells it when no answer will come
  expect(screen.match(/'\.\.\/meter-control\/[a-z-]+'/g)?.sort()).toEqual(["'../meter-control/boot'", "'../meter-control/control-page'", "'../meter-control/live'", "'../meter-control/start'"]);
  expect(screen, 'none of the three is fetched with the screen').not.toMatch(/^import [^\n]*meter-control\/(?!live')/m);
  expect(screen).toMatch(/if \(import\.meta\.env\.DEV && MOCKUP[^\n]*import\('\.\.\/meter-control\/boot'\)/);
  // nothing the product loads reaches the building, its fixtures or its rules
  for (const f of ['control-page', 'start', 'store', 'data', 'overview', 'diagram', 'compare', 'alerts', 'meter-page', 'meter-now', 'parts', 'touches', 'lines', 'history', 'tree', 'chart', 'model']) expect(file(`meter-control/${f}.ts`), f).not.toMatch(/from '\.\/(fixtures|building|boot|rules)'/);
  // the pages that exist today ask live.ts alone, so they carry nothing of the page itself
  for (const f of ['electricity/meter-card.ts', 'electricity/elec-account-page.ts', 'electricity/elec-customers.ts', 'screens/electricity/page-meters.ts']) expect(file(f).match(/from '[^']*meter-control\/[^']*'/g), f).toEqual([expect.stringMatching(/meter-control\/live'$/)]);
});
