import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_PLACES, BOUNDS, LOG_REASONS, REASON_ICON, canGoNext, chosen, customRange, defaultMonth, doorCounts, doorLines, fmtChange, fmtDayText, fmtHM, fmtMoney, fmtMS, fmtPct, fromForm, inPlace,
  logRowView, monthLabel, numErrors, pickable, picksDoc, placeTree, reasonWords, reportEmpty, reportFigures, shiftMonth, splitOmitted, storedPicks, timelineSpan, toForm,
  wasteCounts, wasteLines,
} from '../src/insights/model';
import { pairTaken, withPair } from '../src/insights/settings-edit';
import { IX_KEYS, IX_TABLES, ix } from '../src/i18n/insights';
import { LEGACY_SECTION_IDS, SECTION_IDS, fieldErrors, isOff, type DoorsAnswer, type InsightSettings, type ReportModel, type WasteAnswer } from '../src/api/insights';
import { ApiError } from '../src/api/client';
import { TICKETS_REPORTS_HREF, TICKETS_REPORTS_PAGES, TICKETS_TABS, applyInfraInsights, applyTicketsHidden, ticketsSectionOf, ticketsPageOf, visibleTabs } from '../src/shell/nav';
import { parseRoute } from '../src/router';

// CR-INSIGHT215: the pure logic of the insight screens, the strings and the navigation gate. No browser:
//   npx playwright test -c playwright.unit.config.ts tests/unit-insights.spec.ts

const err = (status: number, details: Record<string, unknown> = {}) => new ApiError(status, { code: 'x', user_message: '', retryable: false, correlation_id: '', details });

test('months: previous by default, shifting over a year, never past the current month', () => {
  const now = new Date('2026-10-23T10:00:00Z');
  expect(defaultMonth(now, 'Asia/Jerusalem')).toBe('2026-09');
  expect(defaultMonth(new Date('2027-01-02T10:00:00Z'), 'Asia/Jerusalem')).toBe('2026-12');
  expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  expect(canGoNext('2026-09', now, 'Asia/Jerusalem')).toBe(true);
  expect(canGoNext('2026-10', now, 'Asia/Jerusalem')).toBe(false);
  expect(monthLabel('2026-09', 'he')).toContain('2026');
  expect(monthLabel('2026-09', 'en')).toContain('September');
});

test('LOST-EDITS-REST-B-2830: a door has one pair, and an edited pair is found by the door it had when its window was opened', () => {
  const pair = (door: string, lock: string | null = null) => ({ sensor_entity_id: door, lock_entity_id: lock, rex_entity_ids: [], invert: false });
  const list = [pair('front', 'lock.front'), pair('back')];
  expect(pairTaken(list, { door: '', pair: pair('back') })).toBe(true);
  expect(pairTaken(list, { door: 'front', pair: pair('back') })).toBe(true);
  expect(pairTaken(list, { door: 'back', pair: pair('back', 'lock.back') })).toBe(false);
  expect(pairTaken(list, { door: '', pair: pair('side') })).toBe(false);
  expect(withPair(list, { door: '', pair: pair('side') })).toEqual([...list, pair('side')]);
  expect(withPair(list, { door: 'back', pair: pair('side') })).toEqual([list[0], pair('side')]);
  // the list was read again meanwhile: the order is another one, or the pair is gone
  expect(withPair([list[1]!, list[0]!], { door: 'back', pair: pair('back', 'lock.back') })).toEqual([pair('back', 'lock.back'), list[0]]);
  expect(withPair([list[0]!], { door: 'back', pair: pair('back', 'lock.back') })).toEqual([list[0], pair('back', 'lock.back')]);
});

test('durations and the change sign', () => {
  expect(fmtHM(165)).toBe('2:45');
  expect(fmtHM(0)).toBe('-');
  expect(fmtMS(48)).toBe('0:48');
  expect(fmtMS(3725)).toBe('62:05');
  expect(fmtChange(-6, 'he')).toBe('6%-');
  expect(fmtChange(6.5, 'en')).toBe('+6.5%');
  expect(fmtChange(null, 'he')).toBe('-');
});

const model = (data: ReportModel['data'], omitted: ReportModel['omitted'] = [], sections: ReportModel['sections'] = ['summary', 'tickets']): ReportModel => ({
  v: 1, lang: 'he', month: '2026-09', zone: 'Asia/Jerusalem', from: 0, to: 1, generated: 1, sections, omitted, data, digest: 'd', filename: 'f.pdf',
});

test('report: figures, picks, omitted sections and the empty month', () => {
  const m = model({
    tickets: { opened: 42, closed: 38, open_end: 4, overdue: 1, median_close_h: 3, by_department: [], oldest_open: [], truncated: false },
    energy: { available: true, meters: [], total_kwh: 18420, prev_total_kwh: 19600, change_pct: -6 },
    doors: { configured: true, total: { openings: 10, explained: 8, unexplained: 2, unverifiable: 0 }, ranking: [], doors: [] },
    temperature: { units: [], alarms: 5, out_min: 0 },
  });
  const f = reportFigures(m);
  expect(f.map((x) => x.id)).toEqual(['energy', 'tickets', 'doors', 'temp']);
  expect(f[0].tone).toBe('down');
  expect(reportFigures(model({ doors: { configured: false, total: { openings: 0, explained: 0, unexplained: 0, unverifiable: 0 }, ranking: [], doors: [] } })).length).toBe(0);
  const om: ReportModel['omitted'] = [{ section: 'cameras', reason: 'not_permitted' }, { section: 'elevators', reason: 'module_off' }];
  expect(pickable(SECTION_IDS, om)).not.toContain('cameras');
  expect(chosen(SECTION_IDS, new Set(['summary', 'cameras', 'tickets']), om)).toEqual(['summary', 'tickets']);
  expect(reportEmpty(model({}, [], []))).toBe(true);
  expect(reportEmpty(m)).toBe(false);
  expect(reportEmpty(model({ tickets: { opened: 0, closed: 0, open_end: 0, overdue: 0, median_close_h: null, by_department: [], oldest_open: [], truncated: false } }))).toBe(true);
});

test('stored section picks survive junk', () => {
  expect([...storedPicks('["tickets","nope"]', SECTION_IDS)]).toEqual(['tickets']);
  expect(storedPicks('garbage', SECTION_IDS).size).toBe(SECTION_IDS.length);
  expect(storedPicks(null, SECTION_IDS).size).toBe(SECTION_IDS.length);
});

test('MONTHLY-REPORT-EMAIL-2650: a section added later joins an old choice once; one left out later stays out', () => {
  const added = SECTION_IDS.filter((s) => !LEGACY_SECTION_IDS.includes(s));
  expect(added).toEqual(['costs', 'water', 'incidents', 'uptime', 'recording']);
  // a choice saved before 2.64.0 (a plain array, made from the old nine): the new sections are picked
  expect([...storedPicks('["tickets","doors"]', SECTION_IDS, LEGACY_SECTION_IDS)].sort()).toEqual(['tickets', 'doors', ...added].sort());
  // saved from every section, water left out: it stays out
  const doc = picksDoc(new Set(SECTION_IDS.filter((s) => s !== 'water')), SECTION_IDS);
  expect(JSON.parse(doc).known).toEqual([...SECTION_IDS]);
  const back = storedPicks(doc, SECTION_IDS, LEGACY_SECTION_IDS);
  expect(back.has('water')).toBe(false);
  expect(back.size).toBe(SECTION_IDS.length - 1);
  expect(storedPicks('{"picked":"x"}', SECTION_IDS, LEGACY_SECTION_IDS).size).toBe(SECTION_IDS.length);
});

test('MONTHLY-REPORT-EMAIL-2650: availability, money and the new figures', () => {
  expect(fmtPct(99.5)).toBe('99.5%');
  expect(fmtPct(99.999)).toBe('100%');
  expect(fmtPct(100)).toBe('100%');
  expect(fmtPct(null)).toBe('-');
  expect(fmtMoney(120000, 'ILS')).toBe('₪1,200');
  expect(fmtMoney(12345, 'ILS')).toBe('₪123.45');
  expect(fmtMoney(-500, 'USD')).toBe('-$5');
  expect(fmtMoney(100, 'SEK')).toBe('SEK 1');
  expect(fmtMoney(null, 'ILS')).toBe('-');
  const m = model({
    water: { available: true, meters: [], total_m3: 60, prev_total_m3: 31, change_pct: 93.5, daily: [], alerts: 1, alarms: 0, alert_kinds: [] },
    incidents: { opened: 3, closed: 2, open_end: 1, median_ack_min: 7, median_close_min: 60, by_source: [], by_floor: [] },
    uptime: { cameras: 2, full: 1, avg_pct: 98.6, outages: 3, down_min: 240, lowest: [], recorders: [] },
    costs: { totals: [{ currency: 'ILS', approved_minor: 140000, pending_minor: 45000, claims: 3, tickets: 3, labor_minor: 0, parts_minor: 0, travel_minor: 0, other_minor: 0 }], departments: [], claims: 3 },
  }, [], ['water', 'incidents', 'uptime', 'costs']);
  const f = reportFigures(m, 'he');
  expect(f.map((x) => x.id)).toEqual(['water', 'incidents', 'uptime', 'costs']);
  expect(f[0].tone).toBe('up');
  expect(f[2]).toMatchObject({ value: '98.6%', tone: 'up' });
  expect(f[3].value).toBe('₪1,400');
  expect(f[3].note).toContain('₪450');
  expect(reportEmpty(m)).toBe(false);
});

// REPORTS-FLAKES-2641: the server built a recording section from 2.64.0 on that no screen asked for - a manager could not leave it out
test('REPORTS-FLAKES-2641: the screen knows every section the server builds, in the report order', () => {
  const py = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'insights_common.py'), 'utf8');
  const tuple = (name: string) => [...(new RegExp(`^${name} = \\(([^)]*)\\)`, 'm').exec(py)?.[1] ?? '').matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  expect(tuple('SECTIONS').length).toBeGreaterThan(10);
  expect([...SECTION_IDS]).toEqual(tuple('SECTIONS'));
  expect([...LEGACY_SECTION_IDS]).toEqual(tuple('LEGACY_SECTIONS'));
  for (const s of SECTION_IDS) for (const lang of ['he', 'en'] as const) expect(IX_TABLES[lang][`sec_${s}`], `${s} ${lang}`).toBeTruthy();
});

test('REPORTS-FLAKES-2641: the recording proof - a figure when there is room, a report of its own, left out like any empty section', () => {
  const recording: NonNullable<ReportModel['data']['recording']> = {
    timezone: 'Asia/Jerusalem', first_day: '2026-09-01', last_day: '2026-09-30', gap_min: 30,
    cameras: [{ name: 'לובי', days_checked: 30, recorded_s: 2_500_000, gaps: 2, gap_s: 5400, days_kept_min: 13.5, days_kept_last: 15, target_days: 14, below_days: 1, events_days: 0 }],
    totals: { cameras: 1, days: 30, gaps: 2, gap_s: 5400, below: 1, unknown_days: 0, clean: false, events_days: 0, filling: 0 },
  };
  const m = model({ recording }, [], ['recording']);
  expect(reportEmpty(m)).toBe(false);
  expect(reportFigures(m, 'he')).toEqual([expect.objectContaining({ id: 'recording', value: '2', tone: 'up' })]);
  expect(reportFigures(m, 'en')[0].note).toBe('Cameras 1');
  // PROOF-FIX-2641: "0 gaps" never stands without the nights that were only partly checked or not known
  const weak = model({ recording: { ...recording, totals: { ...recording.totals, gaps: 0, events_days: 11, unknown_days: 3 } } }, [], ['recording']);
  expect(reportFigures(weak, 'he')[0]).toEqual(expect.objectContaining({ value: '0', note: 'מצלמות 1 · 11 לילות נבדקו חלקית · 3 לילות לא ידועים' }));
  expect(reportFigures(weak, 'en')[0].note).toBe('Cameras 1 · 11 nights partly checked · 3 unknown nights');
  expect(fmtDayText('2026-09-01')).toBe('01.09.2026');
  // PROOF-FIX-2641: the proof is on and no night was checked - a sentence of its own, never part of "nothing to report"
  const none: ReportModel['omitted'] = [{ section: 'recording', reason: 'no_night' }];
  expect(splitOmitted(none, 'he')).toEqual({ listed: none, quiet: '' });
  expect(ix('reason_no_night', undefined, 'he')).toBe('לא נבדק אף לילה בחודש הזה');
  expect(ix('reason_no_night', undefined, 'en')).toBe('No night was checked this month');
  expect(REASON_ICON.no_night).toBeTruthy();
  expect(pickable(SECTION_IDS, none)).not.toContain('recording');
  // the proof switched off: the server says `no_data` - no row, named once in the closing line, not pickable
  const off: ReportModel['omitted'] = [{ section: 'recording', reason: 'no_data' }];
  expect(splitOmitted(off, 'he')).toEqual({ listed: [], quiet: 'אין מה לדווח החודש: הוכחת הקלטה' });
  expect(splitOmitted(off, 'en').quiet).toContain('Recording proof');
  expect(pickable(SECTION_IDS, off)).not.toContain('recording');
  // a choice saved by 2.64.0 (which did not list the section) picks it up once; a manager who unticks it keeps it out
  const saved2640 = JSON.stringify({ picked: ['summary', 'tickets'], known: SECTION_IDS.filter((s) => s !== 'recording') });
  expect([...storedPicks(saved2640, SECTION_IDS, LEGACY_SECTION_IDS)]).toEqual(['summary', 'tickets', 'recording']);
  const without = picksDoc(new Set(SECTION_IDS.filter((s) => s !== 'recording')), SECTION_IDS);
  expect(storedPicks(without, SECTION_IDS, LEGACY_SECTION_IDS).has('recording')).toBe(false);
});

const door = (name: string, floor: string | null, area: string | null, over: Partial<DoorsAnswer['doors'][number]> = {}): DoorsAnswer['doors'][number] => ({
  key: name, name, floor, area, openings: 10, explained: 7, unexplained: 2, unverifiable: 1, by_reason: { lock: 5, unlocked: 0, command: 2, rex: 0, window: 0 }, judgeable: true, items_more: 0,
  items: [{ at: '2026-10-22T20:41:00Z', duration_s: 48, open_at_end: false, verdict: 'unexplained', why: null }, { at: '2026-10-22T21:00:00Z', duration_s: 5, open_at_end: false, verdict: 'unverifiable', why: 'lock_unknown' }], ...over,
});
const answer = (doors: DoorsAnswer['doors']): DoorsAnswer => ({ from: 'a', to: 'b', window: { before_s: 30, after_s: 10 }, doors, total: { openings: 0, explained: 0, unexplained: 0, unverifiable: 0 }, ranking: [], configured: true });

test('doors: lines newest first, counts and the places filter', () => {
  const a = answer([door('אחורית', 'קומה 1', 'מבואה'), door('גג', 'גג', null, { items: [], unexplained: 0, unverifiable: 0 })]);
  expect(doorLines(a, ALL_PLACES).map((l) => l.verdict)).toEqual(['unverifiable', 'unexplained']);
  expect(doorCounts(a, ALL_PLACES)).toEqual({ unexplained: 2, unverifiable: 1, explained: 14, all: 3 });
  expect(doorCounts(a, 'floor:גג').all).toBe(0);
  expect(doorLines(a, 'floor:קומה 1').length).toBe(2);
  expect(timelineSpan(30, 10, 50).start).toBeCloseTo(33.33, 1);
});

test('places tree: floors with areas, rows without a place, collapse, weights', () => {
  const rows = [{ floor: 'קומה 1', area: 'מבואה', w: 4 }, { floor: 'קומה 1', area: 'משרד', w: 1 }, { floor: null, area: 'חצר', w: 2 }, { floor: null, area: null, w: 3 }];
  const t = placeTree(rows);
  expect(t.map((n) => [n.kind, n.count])).toEqual([['all', 10], ['floor', 5], ['area', 4], ['area', 1], ['area', 2], ['none', 3]]);
  expect(placeTree(rows, new Set(['floor:קומה 1'])).filter((n) => n.kind === 'area').length).toBe(1);
  expect(placeTree([])).toEqual([]);
  expect(inPlace({ floor: null, area: null }, 'none')).toBe(true);
  expect(inPlace({ floor: 'קומה 1', area: 'מבואה' }, 'area:קומה 1|מבואה')).toBe(true);
});

test('waste: kinds, night anomalies and the filter', () => {
  const w = {
    from: 'a', to: 'b', zone: 'Asia/Jerusalem', night: { from: '22:00', to: '06:00' },
    devices: { items: [
      { key: 'a', kind: 'empty_room', name: 'מזגן', area: 'ישיבות', floor: 'קומה 2', domain: 'climate', minutes: 30, segments: 1, longest_min: 30, first_at: '', last_at: '' },
      { key: 'b', kind: 'after_hours', name: 'תאורה', area: 'משרד', floor: 'קומה 1', domain: 'light', minutes: 90, segments: 1, longest_min: 90, first_at: '', last_at: '' },
    ], items_more: 0, judged: 2, truncated: false, minutes: { empty_room: 30, after_hours: 90 } },
    energy: { available: true, meters: 1, items: [{ key: 'n', kind: 'energy', name: 'מונה', night: '2026-10-20', from: '', to: '', kwh: 10, baseline_kwh: 5, ratio: 2, baseline_nights: 4 }] },
  } as WasteAnswer;
  expect(wasteCounts(w, ALL_PLACES)).toEqual({ all: 2, empty_room: 1, after_hours: 1, night: 1 });
  expect(wasteLines(w, ALL_PLACES, 'all').map((i) => i.key)).toEqual(['b', 'a']);
  expect(wasteLines(w, ALL_PLACES, 'empty_room').length).toBe(1);
  expect(wasteLines(w, 'floor:קומה 1', 'all').length).toBe(1);
  expect(customRange('', '')).toEqual({ range: '7d' });
  expect(customRange('2026-10-01', '2026-10-05').range).toBe('custom');
});

const settings = (): InsightSettings => ({
  doors: { before_s: 30, after_s: 10, min_open_s: 2, pairs: [{ sensor_entity_id: 'binary_sensor.d', lock_entity_id: null, rex_entity_ids: [], invert: false }] },
  waste: { empty_after_min: 20, min_waste_min: 30, night_min_min: 60, energy_factor: 1.5, energy_min_kwh: 1, baseline_weeks: 4, baseline_min_coverage: 0.8, domains: ['light'], night_from: '22:00', night_to: '06:00' },
  generator: { min_run_s: 60 },
  report: { sections: ['summary'], generator_runs: 'report_readers' },
});

test('settings form: round trip, comma decimals, bad input left for the server, 422 field names', () => {
  const s = settings();
  const f = toForm(s);
  expect(f.nums.min_open_s).toBe('2');
  expect(fromForm(f, s)).toEqual(s);
  f.nums.energy_factor = '2,5';
  f.nums.min_waste_min = 'abc';
  const doc = fromForm(f, s);
  expect(doc.waste.energy_factor).toBe(2.5);
  expect(Number.isNaN(doc.waste.min_waste_min)).toBe(true);
  expect(JSON.stringify(doc)).toContain('"min_waste_min":null');
  expect([...numErrors(['waste.min_waste_min', 'doors.pairs[0].lock_entity_id', 'doors.before_s'])].sort()).toEqual(['before_s', 'min_waste_min']);
  expect(BOUNDS.min_waste_min).toEqual({ group: 'waste', lo: 5, hi: 720 });
  expect(BOUNDS.min_run_s).toEqual({ group: 'generator', lo: 0, hi: 3600 });
  f.nums.min_run_s = '120';
  expect(fromForm(f, s).generator.min_run_s).toBe(120);
  expect([...numErrors(['generator.min_run_s'])]).toEqual(['min_run_s']);
  expect(fieldErrors(err(422, { fields: ['waste.min_waste_min'] }))).toEqual(['waste.min_waste_min']);
  expect(fieldErrors(err(500))).toEqual([]);
  expect(isOff(err(404))).toBe(true);
  expect(isOff(err(403))).toBe(false);
});

test('strings: every English key exists in Hebrew, placeholders match, nothing names the platform', () => {
  const he = IX_TABLES.he;
  for (const k of Object.keys(IX_TABLES.en) as (keyof typeof he)[]) {
    expect(IX_KEYS, k).toContain(k);
    const a = (he[k] ?? '').match(/\{\w+\}/g)?.sort().join() ?? '';
    const b = (IX_TABLES.en[k] ?? '').match(/\{\w+\}/g)?.sort().join() ?? '';
    expect(b, k).toBe(a);
  }
  for (const v of Object.values(he)) expect(v).not.toMatch(/Home Assistant|\bHA\b|Ingress/i);
  expect(ix('emptyMonthTitle', { month: 'ספטמבר' }, 'he')).toBe('אין נתונים לספטמבר');
  expect(ix('download', undefined, 'en')).toBe('Download PDF');
});

test('navigation: the building report is a page of "סקירה ודוחות", hidden until a part is on, then offered to the permission holder', () => {
  // release/2150 (SERVICEIA1-295 x CR-INSIGHT215): the page sits after the manager overview in the reports section
  const tab = TICKETS_REPORTS_PAGES.find((t) => t.id === 'reports');
  expect(tab?.href).toBe(TICKETS_REPORTS_HREF);
  expect(TICKETS_REPORTS_PAGES.map((t) => t.id)).toEqual(['overview', 'reports', 'recordings']); // recordings: REPORTS-ACCESS-2660
  const can = (p: string) => p === 'insights.read';
  applyTicketsHidden({ 'tickets.enabled': 'true' });
  applyInfraInsights({ report: false, doors: false, waste: false });
  expect(visibleTabs(TICKETS_REPORTS_PAGES, true, can).some((t) => t.id === 'reports')).toBe(false);
  expect(visibleTabs(TICKETS_TABS, true, can).some((t) => t.id === 'reports')).toBe(false); // no page of the section for this user
  applyInfraInsights({ report: false, doors: true, waste: false });
  expect(visibleTabs(TICKETS_REPORTS_PAGES, true, can).some((t) => t.id === 'reports')).toBe(true);
  expect(visibleTabs(TICKETS_TABS, true, can).find((t) => t.id === 'reports')?.href).toBe(TICKETS_REPORTS_HREF); // the section opens on it
  expect(visibleTabs(TICKETS_REPORTS_PAGES, true, () => false).some((t) => t.id === 'reports')).toBe(false);
  for (const path of ['#/tickets/reports/building', '#/tickets/reports/doors', '#/tickets/reports/waste']) {
    expect([ticketsSectionOf(parseRoute(path)), ticketsPageOf(parseRoute(path))], path).toEqual(['reports', 'reports']);
  }
  applyInfraInsights({ report: false, doors: false, waste: false });
});

test('no user-visible insights string says "waste" (owner review 24.10: the word is "energy consumption" / צריכת אנרגיה)', () => {
  for (const lang of ['he', 'en'] as const) {
    for (const [key, text] of Object.entries(IX_TABLES[lang])) {
      expect(text, `${lang}.${key}`).not.toMatch(/בזבוז|\bwaste\b/i);
    }
  }
  expect(ix('tabWaste', undefined, 'he')).toBe('צריכת אנרגיה');
  expect(ix('wasteTitle', undefined, 'en')).toBe('Energy consumption');
});

test('MONTHLY-REPORT-EMAIL-2650 review: every ledger reason has words in both languages; a row being sent is "sending"; a late month says so', () => {
  for (const r of LOG_REASONS) {
    expect(IX_TABLES.he[`why_${r}` as keyof typeof IX_TABLES.he], `why_${r} (he)`).toBeTruthy();
    expect(IX_TABLES.en[`why_${r}` as keyof typeof IX_TABLES.en], `why_${r} (en)`).toBeTruthy();
  }
  for (const r of ['no_user', 'restart_before_send', 'not_sent', 'claimed', 'missed']) expect(reasonWords(r, 'he')).not.toBe(ix('why_other', undefined, 'he'));
  expect(reasonWords('something_new', 'he')).toBe(ix('why_other', undefined, 'he'));
  expect(reasonWords(null)).toBe('');

  const sending = logRowView({ status: 'failed', reason: 'claimed', attempts: 0, late: false }, 'he');
  expect(sending.status).toBe('sending');
  expect(sending.label).toBe('בשליחה');
  expect(sending.tone).toBe('warn');
  expect(sending.detail).toBe('');
  expect(logRowView({ status: 'failed', reason: 'claimed', attempts: 0, late: false }, 'en').label).toBe('Sending');

  const late = logRowView({ status: 'sent', reason: null, attempts: 1, late: true }, 'he');
  expect(late.label).toBe('נשלח');
  expect(late.detail).toBe('נשלח באיחור');
  expect(late.tone).toBe('warn');
  expect(logRowView({ status: 'sent', reason: 'pdf_too_large', attempts: 2, late: true }, 'he').detail).toBe('נשלח באיחור · בלי קובץ PDF: הקובץ גדול מדי · 2 ניסיונות');
  expect(logRowView({ status: 'sent', reason: null, attempts: 3, late: false }, 'he').detail).toBe('');  // the attempts only beside something else
  expect(logRowView({ status: 'retry', reason: 'restart_before_send', attempts: 1, late: false }, 'he').detail).toBe('המערכת הופעלה מחדש לפני השליחה');
  expect(logRowView({ status: 'failed', reason: 'unknown_outcome', attempts: 1, late: false }, 'he').tone).toBe('bad');
  expect(logRowView({ status: 'skipped', reason: 'missed', attempts: 0, late: false }, 'en').detail).toBe('The system was not running at the send time');
});

test('MONTHLY-REPORT-EMAIL-2650 review: the confirmation, the quiet line and the availability reasons have words', () => {
  expect(ix('sectionsNew', undefined, 'he')).toBe('נוספו חלקים חדשים לדוח - בחרו אם לכלול אותם');
  expect(ix('sectionsNew', undefined, 'en')).toContain('New sections');
  expect(ix('logRetryUnknownConfirm', { n: 3 }, 'he')).toContain('3 נמענים');
  expect(ix('logRetryUnknownConfirm', { n: 3 }, 'en')).toContain('3 recipients');
  expect(ix('upMeasuredFrom', { d: '12.09.2026' }, 'he')).toBe('נמדד מ־12.09.2026');
  for (const r of ['source_off', 'short_history'] as const) {
    expect(REASON_ICON[r]).toBeTruthy();
    expect(ix(`reason_${r}`, undefined, 'he')).not.toBe(`reason_${r}`);
    expect(ix(`reason_${r}`, undefined, 'en')).not.toBe(`reason_${r}`);
  }
});

test('re-review M3 / L1: the recording-certificate switch and its waiting reasons have words in both languages', () => {
  expect(ix('deliveryCertificate', undefined, 'he')).toBe('צרף תעודת הקלטה חודשית');
  expect(ix('deliveryCertificate', undefined, 'en')).toBe('Attach the monthly recording certificate');
  expect(ix('deliveryCertificateNote', undefined, 'he')).toContain('כל המצלמות');
  expect(ix('deliveryCertificateNote', undefined, 'en')).toContain('every camera');
  for (const k of ['deliveryCertificateNeedsPdf', 'deliveryCertificateNeedsReport'] as const) {
    expect(ix(k, undefined, 'he')).toBeTruthy();
    expect(ix(k, undefined, 'en')).toBeTruthy();
  }
  for (const r of ['certificate_wait', 'certificate_unavailable']) {
    expect(reasonWords(r, 'he')).not.toBe(ix('why_other', undefined, 'he'));
    expect(reasonWords(r, 'en')).not.toBe(ix('why_other', undefined, 'en'));
  }
  expect(reasonWords('certificate_wait', 'he')).toBe('ממתין לתעודת ההקלטה של החודש');
});

test('owner 13.12: an empty section gets no row - the empty ones are named once in one short line', () => {
  const om: ReportModel['omitted'] = [
    { section: 'summary', reason: 'no_data' }, { section: 'water', reason: 'no_data' }, { section: 'costs', reason: 'not_permitted' }, { section: 'incidents', reason: 'no_data' },
  ];
  const he = splitOmitted(om, 'he');
  expect(he.listed).toEqual([{ section: 'costs', reason: 'not_permitted' }]);
  expect(he.quiet).toBe('אין מה לדווח החודש: מים, אירועים');  // the summary is not a module: never named
  expect(splitOmitted(om, 'en').quiet).toBe('Nothing to report this month: Water, Incidents');
  expect(splitOmitted([{ section: 'costs', reason: 'module_off' }], 'he')).toEqual({ listed: [{ section: 'costs', reason: 'module_off' }], quiet: '' });
  expect(splitOmitted(null)).toEqual({ listed: [], quiet: '' });
});
