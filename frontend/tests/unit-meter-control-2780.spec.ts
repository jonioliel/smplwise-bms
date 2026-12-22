/**
 * METER-CONTROL-2780 (mockup): the rules of the meter control page, and that the invented building says the same numbers on every page of the
 * electricity area - each page through its own real code (the meters list, the meter's card, an account's status, what was measured now).
 * The pages themselves are in unit-meter-control-pages-2780.spec.ts.
 */
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_VALUES, ALERT_KINDS, alertsOf, childrenOf, clockState, fixed, gapOf, groupMeters, isLate, isOld, lookOf, matches, neverCounted, num, pageLines, read, readingsOf, show, showLoad, shown, spread, statsOf, ticksOf, tileGrid,
  type ControlMeter, type Measured, type Reading,
} from '../src/meter-control/model';
import { FLOORS, INSTALLED, NOW, counterAt, dayOf, historyOf, measurementsNow, nextDay, usedIn } from '../src/meter-control/fixtures';
import { useBuilding } from '../src/meter-control/building';
import { loadControl } from '../src/meter-control/data';
import { buildAreaTree, getMeter, listMeters, meterSeries, summarize, withoutMain } from '../src/api/electricity-meters';
import { getReadingLog } from '../src/api/electricity-readings';
import { elec } from '../src/api/electricity-billing';

const ok = (value: number): Reading => ({ value, state: 'ok', reason: null, readAt: 1, last: value });
const meter = (id: string, values: Record<string, Reading>, more: Partial<ControlMeter> = {}): ControlMeter => ({
  id, name: id, status: 'reporting', model: 'm', role: 'unit', parent: null, floor: 'f0', floorName: 'f0', spotId: 's', spot: 's', type: 'apt', customer: null, customerId: null, accounts: [], address: 1, gateway: 1, powerReadAt: 1, detailReadAt: 1,
  values, reading: 0, today: 0, month: 0, ...more,
});
const kinds = (m: ControlMeter, all: ControlMeter[] = [m]) => alertsOf(m, all).map((a) => a.kind);

// the first reading of the building works out a year of days for 107 meters
test.setTimeout(90_000);
test.beforeAll(() => useBuilding());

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
  expect(units.filter((m) => !m.customer).length, 'a few units stand empty').toBeLessThan(10);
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
const measured = (state: Measured['state'], v: Partial<Measured['values'][number]>): Measured => ({
  meter_id: 'x', state, link: { state: 'ok', power_read_at: null, detail_read_at: null }, values: [{ role: 'power', slot: null, value: null, state: 'ok', reason: null, read_at: '2026-12-22T12:00:00Z', last_value: null, ...v }],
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
  const { meters, alerts, silentAfter } = await loadControl();
  const sent = measurementsNow();
  expect(ALL_VALUES.length).toBe(25);
  expect(silentAfter * 60).toBe(sent.not_reporting_after_seconds);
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
  for (const m of meters.filter((x) => x.role === 'board' || x.role === 'main')) expect(gapOf(m, meters)?.gap).toBeGreaterThanOrEqual(0);
});

// ---- the rules
test('a fresh 0 is a value; a meter that never counted is told from one that is quiet now', () => {
  const quiet = meter('q', { 'power:': ok(0), 'energy_import:': ok(512) });
  const never = meter('n', { 'power:': ok(0), 'energy_import:': ok(0) });
  const gone = meter('g', { 'power:': { value: null, state: 'missing', reason: 'communication_error', readAt: 1, last: 4 } }, { status: 'stale' });
  const paused = meter('p', {}, { status: 'paused' });
  expect(kinds(quiet)).toEqual([]);
  expect(neverCounted(never)).toBe(true);
  expect([quiet, never, gone, paused].map((m) => lookOf(m, alertsOf(m, [m])))).toEqual(['ok', 'never', 'silent', 'paused']);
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

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
test('the mockup is reached only from its address and only in the development server', () => {
  const file = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
  for (const f of ['shell/nav.ts', 'shell/sw-app.ts', 'shell/lazy-screens.ts', 'screens/system-index.ts']) expect(file(f), f).not.toContain('meter-control');
  const screen = file('screens/infra-electricity.ts');
  expect(screen.match(/meter-control\//g)?.length).toBe(1);
  expect(screen).toMatch(/if \(import\.meta\.env\.DEV && MOCKUP[^\n]*import\('\.\.\/meter-control\/boot'\)/);
  // the pages that exist today ask live.ts, which is empty until the mockup fills it; none of them imports the mockup itself
  for (const f of ['electricity/meter-card.ts', 'electricity/elec-account-page.ts', 'electricity/elec-customers.ts', 'screens/electricity/page-meters.ts']) expect(file(f).match(/from '[^']*meter-control\/[^']*'/g), f).toEqual([expect.stringMatching(/meter-control\/live'$/)]);
});
