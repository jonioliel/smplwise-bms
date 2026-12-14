import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/lang/en/i18n/viewing-report';
import { VR_KEYS, VR_TABLES, vrt } from '../src/i18n/viewing-report';
import {
  KINDS, MAX_DAYS, PHONE_ROWS, ROWS_PER_PAGE, VIEWING_HREF, addDays, csvViewOf, daysBetween, documentPath, durText, filtered, pageOf, phoneRows, presetOf, presetRange, queryString,
  rangeProblem, toggleKind, zoneDay, type ViewingQuery,
} from '../src/api/viewing-report';
import { demoReport } from '../src/api/viewing-report-demo';
import { TAB_PERMISSIONS } from '../src/shell/nav';

// VIEWING-REPORT-2640 (Node only): the viewing report screen's pure parts - the question's query string (only what is set, kinds only
// when narrowed), the CSV / PDF paths, the presets and the range check (the server's rules: local days, no future end, at most a year),
// the local day in an IANA zone at the clock changes, the length text the documents print, the kind chips (never empty), the pages, the
// words (Hebrew / English parity), the demo answer and the shell (the audit tab's permission covers the sub-route).
//   npx playwright test -c playwright.unit.config.ts tests/unit-viewing-report-2640.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = readFileSync(path.join(HERE, '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'viewing_report.py'), 'utf8');
const DOC_PY = readFileSync(path.join(HERE, '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'viewing_report_doc.py'), 'utf8');
const placeholders = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const Q = (extra: Partial<ViewingQuery> = {}): ViewingQuery => ({ from: '2026-12-04', to: '2026-12-10', user: '', camera: '', area: '', kinds: KINDS, ...extra });

test('the kinds and the longest period are the server\'s', () => {
  expect(PY).toContain('KINDS = ("live", "playback", "export", "refused")');
  expect([...KINDS]).toEqual(['live', 'playback', 'export', 'refused']);
  expect(PY).toContain(`MAX_DAYS = ${MAX_DAYS} `);
});

test('the query string carries only what is set, and the kinds only when narrowed', () => {
  expect(queryString(Q())).toBe('from=2026-12-04&to=2026-12-10');
  expect(queryString({ ...Q(), from: '', to: '' })).toBe('');
  expect(queryString(Q({ user: 'u 1', camera: 'camera.front', area: 'floor:f2', kinds: ['refused', 'live'] })))
    .toBe('from=2026-12-04&to=2026-12-10&user=u+1&camera=camera.front&area=floor%3Af2&kinds=live%2Crefused');
  expect(documentPath(Q(), 'csv', 'he', 'users')).toBe('reports/viewing.csv?from=2026-12-04&to=2026-12-10&lang=he&view=users');
  expect(documentPath(Q(), 'pdf', 'en')).toBe('reports/viewing.pdf?from=2026-12-04&to=2026-12-10&lang=en');
  expect(documentPath({ ...Q(), from: '', to: '' }, 'pdf', 'he')).toBe('reports/viewing.pdf?lang=he');
  expect([csvViewOf('people'), csvViewOf('cameras'), csvViewOf('lines')]).toEqual(['users', 'cameras', 'lines']);
});

test('presets end today and a range is checked as the server checks it', () => {
  expect(presetRange('today', '2026-12-10')).toEqual({ from: '2026-12-10', to: '2026-12-10' });
  expect(presetRange('7', '2026-12-10')).toEqual({ from: '2026-12-04', to: '2026-12-10' });
  expect(presetRange('30', '2026-03-01')).toEqual({ from: '2026-01-31', to: '2026-03-01' });
  expect(presetOf('2026-12-04', '2026-12-10', '2026-12-10')).toBe('7');
  expect(presetOf('2026-12-03', '2026-12-10', '2026-12-10')).toBe('custom');
  expect(rangeProblem('2026-12-01', '2026-12-10', '2026-12-10')).toBeNull();
  expect(rangeProblem('2026-12-01', '2026-12-11', '2026-12-10')).toBe('future');
  expect(rangeProblem('2026-12-10', '2026-12-01', '2026-12-10')).toBe('order');
  expect(rangeProblem('2025-12-09', '2026-12-10', '2026-12-10')).toBe('long'); // 367 days
  expect(rangeProblem('2025-12-10', '2026-12-10', '2026-12-10')).toBeNull(); // 366 days
  expect(rangeProblem('', '2026-12-10', '2026-12-10')).toBe('date');
  expect(rangeProblem('2026-13-01', '2026-12-10', '2026-12-10')).toBe('date');
  expect(addDays('2026-03-27', 3)).toBe('2026-03-30'); // calendar days: the clock change does not move a day
  expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
});

test('today is the local day of the installation\'s zone, not the browser\'s', () => {
  const at = new Date('2026-12-09T22:30:00Z');
  expect(zoneDay(at, 'Asia/Jerusalem')).toBe('2026-12-10');
  expect(zoneDay(at, 'America/New_York')).toBe('2026-12-09');
  expect(zoneDay(new Date('2026-11-01T04:30:00Z'), 'America/New_York')).toBe('2026-11-01'); // 00:30 EDT, the day the clock goes back
  expect(zoneDay(new Date('2026-11-01T03:59:00Z'), 'America/New_York')).toBe('2026-10-31');
  expect(zoneDay(at, 'Not/AZone')).toMatch(/^\d{4}-\d{2}-\d{2}$/); // an unknown name falls back to the browser's zone
});

test('a length is H:MM:SS, as the CSV and the PDF print it', () => {
  expect([null, undefined, 0, 59, 3600, 3725, 90061, -5].map((s) => durText(s))).toEqual(['', '', '0:00:00', '0:00:59', '1:00:00', '1:02:05', '25:01:01', '0:00:00']);
  expect(DOC_PY).toContain('return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}"');
});

test('a kind chip toggles, and the last kind never leaves', () => {
  expect(toggleKind(KINDS, 'export')).toEqual(['live', 'playback', 'refused']);
  expect(toggleKind(['live', 'refused'], 'export')).toEqual(['live', 'export', 'refused']);
  expect(toggleKind(['live'], 'live')).toEqual(['live']);
  expect(filtered(Q())).toBe(false);
  expect(filtered(Q({ kinds: ['live'] }))).toBe(true);
  expect(filtered(Q({ area: 'site:s' }))).toBe(true);
});

test('pages: 8 rows on a wide screen, 4 on a phone (both fit the screen); a page past the end shows the last', () => {
  const rows = Array.from({ length: 17 }, (_, i) => i);
  expect(pageOf(rows, 1, ROWS_PER_PAGE)).toEqual({ rows: [0, 1, 2, 3, 4, 5, 6, 7], page: 1, pages: 3 });
  expect(pageOf(rows, 9, ROWS_PER_PAGE)).toEqual({ rows: [16], page: 3, pages: 3 });
  expect(pageOf([], 1, PHONE_ROWS)).toEqual({ rows: [], page: 1, pages: 1 });
  expect([ROWS_PER_PAGE, PHONE_ROWS]).toEqual([8, 4]);
  expect(['today', '7', '30', 'custom'].map((p) => phoneRows(p as Parameters<typeof phoneRows>[0]))).toEqual([4, 4, 4, 3]);
});

test('every word has its English, with the same placeholders', () => {
  expect(Object.keys(en).sort()).toEqual([...VR_KEYS].sort());
  for (const k of VR_KEYS) {
    expect(en[k].trim(), k).not.toBe('');
    expect(placeholders(en[k]), k).toBe(placeholders(VR_TABLES.he[k]));
    expect(/[֐-׿]/.test(en[k]), k).toBe(false);
  }
  expect(vrt('errLong', { days: MAX_DAYS }, 'he')).toBe('אפשר להציג עד 366 ימים בדוח אחד.');
  expect(vrt('dNow', { n: 2 }, 'en')).toBe('2 watching now');
});

test('the demo answer follows the filters and its totals are the sums of its lines', () => {
  const all = demoReport(Q());
  expect(all.totals.lines).toBe(all.lines.length);
  expect(all.totals.sessions).toBe(all.by_user.reduce((n, u) => n + u.sessions, 0));
  expect(all.totals.watch_seconds).toBe(all.by_camera.reduce((n, c) => n + c.watch_seconds, 0));
  expect(all.lines.map((l) => l.start)).toEqual([...all.lines.map((l) => l.start)].sort().reverse());
  expect([all.totals.users, all.totals.cameras], 'the figures are the tables (the server\'s one rule)').toEqual([all.by_user.length, all.by_camera.length]);
  const one = demoReport(Q({ user: 'u-guard', kinds: ['live'] }));
  expect(new Set(one.lines.map((l) => l.user_id))).toEqual(new Set(['u-guard']));
  expect(one.lines.every((l) => l.kind === 'live')).toBe(true);
  expect(demoReport(Q({ camera: 'nope' })).totals.lines).toBe(0);
});

test('the report is a page of the audit tab: the same permission, and its own address', () => {
  expect(TAB_PERMISSIONS['#/system/audit']).toEqual(['audit.read']);
  expect(VIEWING_HREF.startsWith('#/system/audit/')).toBe(true);
});
