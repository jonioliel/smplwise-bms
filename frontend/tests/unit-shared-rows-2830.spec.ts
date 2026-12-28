import { test, expect } from '@playwright/test';
import { SharedRows, readAgain } from '../src/components/shared-rows';
import { draftOf, editSettings, openSettings, readSettings, settingsBody } from '../src/insights/settings-edit';
import { SECTION_IDS, type InsightSettings } from '../src/api/insights';

// LOST-EDITS-REST-B-2830: lists of rows that two people edit at once (src/components/shared-rows.ts). A row is found by its id; only a row that both changed waits.
interface Row { id: string; name: string; note?: string }
const row = (id: string, name = id): Row => ({ id, name });
const open = (rows: Row[], ordered = false) => new SharedRows<'places', Row>({ key: (r) => r.id, send: (r) => ({ id: r.id, name: r.name.trim() }), ordered: ordered ? ['places'] : [] }, { places: rows });
const ids = (f: ReturnType<typeof open>) => f.rows('places').map((r) => r.id);

test('two people who added, changed and took off different rows both keep it', () => {
  const f = open([row('a'), row('b'), row('c')]);
  f.setRows('places', [row('a', 'mine'), row('b'), row('new')]);
  f.rowsRead({ places: [row('a'), row('b', 'theirs'), row('c'), row('d')] });
  expect(f.rows('places').map((r) => r.name).sort()).toEqual(['d', 'mine', 'new', 'theirs']);
  expect(f.both).toEqual([]);
  expect([...f.theirs].sort()).toEqual(['places:b', 'places:d']);
  expect(f.ready).toBe(true);
});

test('a row that both changed waits, and nothing is sent before the choice', () => {
  for (const whose of ['mine', 'now'] as const) {
    const f = open([row('a'), row('b')]);
    f.setRows('places', [row('a', 'mine'), row('b')]);
    f.rowsRead({ places: [row('a', 'theirs'), row('b')] });
    expect([f.both, f.ready, f.row('places:a')?.name]).toEqual([['places:a'], false, 'theirs']);
    f.choose('places:a', whose);
    expect([f.ready, f.row('places:a')?.name]).toEqual([whose === 'mine', whose === 'mine' ? 'mine' : 'theirs']);
  }
});

test('a row that one took off and the other changed waits too, and has its name', () => {
  const f = open([row('a', 'Lobby'), row('b')]);
  f.setRows('places', [row('b')]);
  f.rowsRead({ places: [row('a', 'Hall'), row('b')] });
  expect([f.both, f.named('places:a')?.name]).toEqual([['places:a'], 'Hall']);
  f.choose('places:a', 'mine');
  expect(ids(f)).toEqual(['b']);

  const g = open([row('a', 'Lobby'), row('b')]);
  g.setRows('places', [row('a', 'Lobby'), row('b', 'mine')]);
  g.rowsRead({ places: [row('b')] });
  expect([g.theirs, g.row('places:a'), g.named('places:a')?.name]).toEqual([['places:a'], undefined, 'Lobby']);
});

test('the lists that were changed are sent whole, with what they were; spaces alone are no change', () => {
  const f = open([row('a'), row('b')]);
  f.setRows('places', [row('a', ' a '), row('b')]);
  expect(f.changed).toEqual([]);
  f.setRows('places', [row('b', 'B')]);
  expect(f.body()).toEqual({ changes: { places: [row('b', 'B')] }, was: { places: [row('a'), row('b')] } });
});

test('the order is a choice of its own only where the list has one', () => {
  for (const ordered of [true, false]) {
    const f = open([row('a'), row('b'), row('c')], ordered);
    f.setRows('places', [row('b'), row('a'), row('c')]);
    expect(f.changed).toEqual(ordered ? ['places/order'] : []);
  }
  const f = open([row('a'), row('b'), row('c')], true);
  f.setRows('places', [row('b'), row('a'), row('c')]);
  f.rowsRead({ places: [row('a'), row('b'), row('c'), row('d')] });
  expect([f.both, ids(f)]).toEqual([[], ['b', 'a', 'c', 'd']]);
  f.rowsRead({ places: [row('c'), row('a'), row('b'), row('d')] });
  expect(f.both).toEqual(['places/order']);
});

test('what was typed while the save was on its way stays', () => {
  const f = open([row('a')]);
  f.setRows('places', [row('a', 'one')]);
  const sent = f.draft;
  f.setRows('places', [row('a', 'one'), row('b')]);
  f.rowsSaved(sent, { places: [row('a', 'one')] });
  expect([f.changed, ids(f)]).toEqual([['places:b'], ['a', 'b']]);
});

test('a form without edits begins again from what is read; the answer to its own save wipes nothing that was said', () => {
  const f = open([row('a')]);
  f.rowsRead({ places: [row('a', 'theirs')] });
  expect([f.changed, f.theirs, f.row('places:a')?.name]).toEqual([[], [], 'theirs']);
  f.setRows('places', [row('a', 'theirs'), row('b')]);
  const now = { places: [row('a', 'again'), row('b')] };
  f.rowsSaved(f.draft, now);
  expect(f.theirs).toEqual(['places:a']);
  f.rowsRead(now);
  expect(f.theirs).toEqual(['places:a']);
  readAgain(f, f.base);
  expect(f.changed).toEqual([]);
});

// ---------------------------------------------------------------- the thresholds of the insights
const SAVED: InsightSettings = {
  doors: { before_s: 30, after_s: 10, min_open_s: 2, pairs: [{ sensor_entity_id: 'binary_sensor.back', lock_entity_id: null, rex_entity_ids: [], invert: false }] },
  waste: { empty_after_min: 20, min_waste_min: 30, night_min_min: 60, energy_factor: 1.5, energy_min_kwh: 1, baseline_weeks: 4, baseline_min_coverage: 0.8, domains: ['light'], night_from: '22:00', night_to: '06:00' },
  generator: { min_run_s: 60 }, report: { sections: [...SECTION_IDS], generator_runs: 'report_readers' },
} as InsightSettings;

test('the insights: numbers go out as numbers, and the sections always, as the answer about a new one', () => {
  const e = openSettings(SAVED);
  expect(e.changed).toEqual([]);
  expect(settingsBody(e)).toEqual({ changes: { 'report.sections': [...SECTION_IDS] }, was: { 'report.sections': [...SECTION_IDS] } });
  const d = draftOf(e);
  editSettings(e, { ...d, nums: { ...d.nums, energy_factor: '1,7' }, pairs: [] });
  expect(settingsBody(e)).toMatchObject({ changes: { 'waste.energy_factor': 1.7, 'doors.pairs': [] }, was: { 'waste.energy_factor': 1.5, 'doors.pairs': SAVED.doors.pairs } });
  readSettings(e, { ...SAVED, doors: { ...SAVED.doors, min_open_s: 9 }, waste: { ...SAVED.waste, energy_factor: 2 } });
  expect([e.both, e.theirs, draftOf(e).nums.min_open_s]).toEqual([['waste.energy_factor'], ['doors.min_open_s'], '9']);
});
