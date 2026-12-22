/**
 * METER-CONTROL-2780 (mockup): the rules of the meter control screen - a fresh 0 is a value and a missing one is never 0, what is computed
 * and when it cannot be, the alerts, the pages of the list and the tile wall, and that the mockup stays out of the menu.
 */
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_VALUES, ALERT_KINDS, FRESH_S, alertsOf, childrenOf, fixed, gapOf, groupMeters, matches, neverCounted, num, pageLines, read, show, showLoad, spread, stateOf, statsOf, summarize, ticksOf, tileGrid,
  type ControlMeter, type Reading,
} from '../src/meter-control/model';
import { FLOORS, METERS, NOW, daysOf, historyOf } from '../src/meter-control/fixtures';

const ok = (value: number): Reading => ({ value, state: 'ok', reason: null, readAt: 1, last: value });
const meter = (id: string, values: Record<string, Reading>, more: Partial<ControlMeter> = {}): ControlMeter => ({
  id, name: id, model: 'm', role: 'unit', parent: null, floor: 'f0', area: 'a', type: 'apt', customer: null, address: 1, gateway: 1, powerReadAt: 1, detailReadAt: 1, values, today: 0, yesterday: 0, month: 0, ...more,
});
const kinds = (m: ControlMeter, all: ControlMeter[] = [m]) => alertsOf(m, all).map((a) => a.kind);

test('the sample building: 107 meters, 25 values each, every value fresh or with a reason', () => {
  expect(METERS.length).toBe(107);
  expect(ALL_VALUES.length).toBe(25);
  expect(new Set(METERS.map((m) => m.id)).size).toBe(107);
  for (const m of METERS) {
    for (const { key, slot } of ALL_VALUES) {
      const r = read(m, key, slot);
      if (r.state === 'ok') {
        expect(typeof r.value).toBe('number');
        expect(NOW - (r.readAt ?? 0)).toBeLessThanOrEqual(FRESH_S * 1000);
      } else {
        expect(r.value, 'a missing or old value is never a number').toBeNull();
        expect(r.reason).toBeTruthy();
      }
    }
    expect(FLOORS).toContain(m.floor);
    expect(m.parent === null).toBe(m.role === 'main');
  }
});

test('the physics of the sample holds: S² = P² + Q², the phases add up, a board carries its meters', () => {
  for (const m of METERS.filter((x) => num(x, 'power'))) {
    const p = num(m, 'power') ?? 0;
    const q = num(m, 'reactive_power') ?? 0;
    expect(Math.hypot(p, q) / (num(m, 'apparent_power') ?? 1)).toBeCloseTo(1, 1);
    expect((['1', '2', '3'] as const).reduce((a, s) => a + (num(m, 'power', s) ?? 0), 0)).toBeCloseTo(p, 1);
  }
  for (const m of METERS.filter((x) => x.role === 'board' || x.role === 'main')) expect(gapOf(m, METERS)?.gap).toBeGreaterThanOrEqual(0);
});

test('a fresh 0 is a value; a meter that never counted is told from one that is quiet now', () => {
  const quiet = meter('q', { 'power:': ok(0), 'energy_import:': ok(512) });
  const never = meter('n', { 'power:': ok(0), 'energy_import:': ok(0) });
  const gone = meter('g', { 'power:': { value: null, state: 'missing', reason: 'communication_error', readAt: 1, last: 4 } });
  expect(kinds(quiet)).toEqual([]);
  expect(neverCounted(never)).toBe(true);
  expect(kinds(never)).toEqual(['never']);
  expect(kinds(gone)).toEqual(['silent']);
  expect([quiet, never, gone].map((m) => stateOf(alertsOf(m, [m])))).toEqual(['ok', 'never', 'silent']);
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

test('the summary takes the load of the main meter, not the sum of all the meters', () => {
  const alerts = METERS.flatMap((m) => alertsOf(m, METERS));
  const s = summarize(METERS, alerts);
  const main = METERS.find((m) => m.role === 'main') as ControlMeter;
  expect(s.load).toBe(num(main, 'power'));
  expect(s.total).toBe(107);
  expect(s.answering).toBeLessThan(107);
  expect(s.never).toBeGreaterThan(10);
  expect(new Set(alerts.map((a) => a.kind)), 'the sample shows every kind of alert').toEqual(new Set(ALERT_KINDS));
});

test('pages: every meter once, a heading on top of every page, never a heading alone at the end', () => {
  const groups = groupMeters(METERS, (m) => m.floor, (id) => id, FLOORS);
  expect(groups.map((g) => g.id)).toEqual(FLOORS.filter((f) => METERS.some((m) => m.floor === f)));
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

test('the history ends at the value on the screen, and a silent meter has a gap, not zeros', () => {
  const main = METERS.find((m) => m.role === 'main') as ControlMeter;
  for (const range of ['hour', 'day', 'week', 'month'] as const) expect(historyOf(main, 'power', '', range).at(-1)?.v).toBeCloseTo(num(main, 'power') ?? 0, 5);
  const silent = METERS.find((m) => read(m, 'power').reason === 'communication_error') as ControlMeter;
  const h = historyOf(silent, 'power', '', 'day');
  expect(h.at(-1)?.v).toBeNull();
  expect(h[0]?.v).not.toBeNull();
  expect(daysOf(main, 14).length).toBe(14);
  expect(daysOf(silent, 14).at(-1), 'the day it fell silent in is not known').toMatchObject({ kwh: null, partial: true });
});

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
test('the mockup is fetched only when its address is opened, and the menu does not name it', () => {
  const file = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
  expect(file('shell/lazy-screens.ts')).toContain("'meter-control-mockup': () => import('../meter-control/meter-control-mockup')");
  expect(file('shell/sw-app.ts')).not.toMatch(/import[^\n]*meter-control/);
  expect(file('shell/nav.ts')).not.toContain('meter-control');
  expect(file('screens/system-index.ts')).not.toContain('meter-control');
});
