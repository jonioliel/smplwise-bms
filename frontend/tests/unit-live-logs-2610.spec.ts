import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/lang/en/i18n/live-logs';
import { lltLevel } from '../src/i18n/live-logs';
import {
  LEVEL_CHOICES, LOG_LEVELS, MAX_KEEP, MAX_SEARCHES, ROWS_PER_PAGE, levelKind, mergeNewer, normaliseSearches, pageOf, sameQuery, serverRestarted, withSearch, type LogRecord,
} from '../src/api/live-logs';
import { demoLiveLogs, demoSearches } from '../src/api/live-logs-demo';
import { TAB_PERMISSIONS, INSTALLATION_ONLY_HREFS, LIVE_LOGS_HREF } from '../src/shell/nav';

// LIVE-LOGS-2610 (Node only): the live log screen's pure parts - merging the lines a poll brings (newest first, no duplicates, capped),
// the pages (10 lines), the saved searches (replace by name, newest first, at most 12, normalised from whatever the preference holds), the filter
// identity that decides between "keep following" and "reload" - plus its words (every key in English, the same {placeholders}), the
// demo store (already redacted, filters like the server), and the shell: the route needs system.configure at the installation.
//   npx playwright test -c playwright.unit.config.ts tests/unit-live-logs-2610.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCREEN_SRC = readFileSync(path.join(HERE, '..', 'src', 'screens', 'system-live-logs.ts'), 'utf8');
const HE_SRC = readFileSync(path.join(HERE, '..', 'src', 'i18n', 'live-logs.ts'), 'utf8');
const PY_PREFS = readFileSync(path.join(HERE, '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'user_prefs.py'), 'utf8');
const placeholders = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const rec = (seq: number, level = 'INFO'): LogRecord => ({ seq, at: new Date(1_700_000_000_000 + seq * 1000).toISOString(), level, component: 'services.x', correlation_id: null, message: `line ${seq}` });

test('a poll merges newer lines first, never twice, at most MAX_KEEP', () => {
  const kept = [rec(5), rec(4), rec(3)];
  expect(mergeNewer(kept, [rec(7), rec(6), rec(5)]).map((r) => r.seq)).toEqual([7, 6, 5, 4, 3]);
  expect(mergeNewer(kept, []).map((r) => r.seq)).toEqual([5, 4, 3]);
  expect(mergeNewer(kept, [rec(9), rec(8)], 3).map((r) => r.seq)).toEqual([9, 8, 5]);
  const many = Array.from({ length: MAX_KEEP + 30 }, (_, i) => rec(i + 1)).reverse();
  expect(mergeNewer([], many)).toHaveLength(MAX_KEEP);
  expect(MAX_KEEP).toBeLessThanOrEqual(200); // the server's own limit (log_live.MAX_LIMIT)
});

test('pages: 10 lines a page, clamped at both ends', () => {
  expect(ROWS_PER_PAGE).toBe(10);
  const rows = Array.from({ length: 25 }, (_, i) => i);
  expect(pageOf(rows, 1, ROWS_PER_PAGE)).toEqual({ rows: rows.slice(0, 10), page: 1, pages: 3 });
  expect(pageOf(rows, 3, ROWS_PER_PAGE).rows).toEqual(rows.slice(20));
  expect(pageOf(rows, 9, ROWS_PER_PAGE).page).toBe(3);
  expect(pageOf(rows, 0, ROWS_PER_PAGE).page).toBe(1);
  expect(pageOf([], 1, ROWS_PER_PAGE)).toEqual({ rows: [], page: 1, pages: 1 });
});

test('saved searches: a name replaces its namesake, the newest goes first, at most 12; whatever the preference holds is normalised', () => {
  const a = { name: 'A', q: 'x', level: 'ERROR' as const, component: '' };
  const b = { name: 'B', q: '', level: 'INFO' as const, component: 'services.ha_sync' };
  expect(withSearch([a], b).map((s) => s.name)).toEqual(['B', 'A']);
  expect(withSearch([a, b], { ...a, name: ' a ', q: 'y' })).toEqual([{ ...a, name: 'a', q: 'y' }, b]);
  expect(withSearch([a], { ...b, name: '   ' })).toEqual([a]);
  const full = Array.from({ length: MAX_SEARCHES }, (_, i) => ({ ...a, name: `s${i}` }));
  const next = withSearch(full, { ...a, name: 'new' });
  expect(next).toHaveLength(MAX_SEARCHES);
  expect(next[0].name).toBe('new');
  expect(next.some((s) => s.name === `s${MAX_SEARCHES - 1}`)).toBe(false);
  expect(normaliseSearches(null)).toEqual([]);
  expect(normaliseSearches({ name: 'x' })).toEqual([]);
  expect(normaliseSearches([{ name: 'n', level: 'LOUD' }, 3, null, { q: 'no name' }])).toEqual([{ name: 'n', q: '', component: '', level: 'INFO' }]);
  // the server keeps the same limit and the same levels (services/user_prefs.py)
  expect(PY_PREFS).toContain(`LOG_SEARCHES_MAX = ${MAX_SEARCHES}`);
  for (const l of LOG_LEVELS) expect(PY_PREFS).toContain(`"${l}"`);
});

test('the same filters keep following; another level, component or search reloads', () => {
  const f = { level: 'INFO' as const, q: ' rtsp ', component: 'services.x' };
  expect(sameQuery(f, { ...f, q: 'rtsp' })).toBe(true);
  expect(sameQuery(f, { ...f, level: 'ERROR' })).toBe(false);
  expect(sameQuery(f, { ...f, component: '' })).toBe(false);
  expect(sameQuery(f, { ...f, q: 'other' })).toBe(false);
  expect(levelKind('ERROR')).toBe('error');
  expect(levelKind('CRITICAL')).toBe('error');
  expect(levelKind('WARNING')).toBe('stale');
  expect(levelKind('INFO')).toBe('neutral');
  expect(LEVEL_CHOICES).toEqual(['INFO', 'WARNING', 'ERROR']);
});

test('the demo store is already redacted and filters like the server', () => {
  const now = Date.UTC(2026, 11, 8, 12, 0, 0);
  const all = demoLiveLogs({ level: 'DEBUG', q: '', component: '' }, null, now);
  expect(all.records[0].seq).toBeGreaterThan(all.records[1].seq);
  for (const r of all.records) expect(r.message).not.toMatch(/\b\d{1,3}(\.\d{1,3}){3}\b/); // no raw address
  const errors = demoLiveLogs({ level: 'ERROR', q: '', component: '' }, null, now);
  expect(new Set(errors.records.map((r) => r.level))).toEqual(new Set(['ERROR']));
  expect(errors.totals.errors).toBe(all.totals.errors); // the counts never depend on the filter
  const after = demoLiveLogs({ level: 'DEBUG', q: '', component: '' }, all.last_seq - 3, now);
  expect(after.records.map((r) => r.seq)).toEqual([all.last_seq, all.last_seq - 1, all.last_seq - 2]);
  const comp = demoLiveLogs({ level: 'DEBUG', q: '', component: 'services' }, null, now);
  expect(comp.records.length).toBeGreaterThan(0);
  expect(demoLiveLogs({ level: 'DEBUG', q: 'RTSP', component: '' }, null, now).matched).toBeGreaterThan(0);
  expect(normaliseSearches(demoSearches())).toEqual(demoSearches());
});

test('words: every Hebrew key has its English with the same placeholders; every level has a word', () => {
  const heKeys = [...HE_SRC.slice(HE_SRC.indexOf('const he = {'), HE_SRC.indexOf('} as const;')).matchAll(/^ {2}(\w+): '(.*)',$/gm)];
  expect(heKeys.length).toBeGreaterThan(40);
  for (const [, key, text] of heKeys) {
    const english = (en as Record<string, string>)[key];
    expect(english, key).toBeTruthy();
    expect(placeholders(english), key).toBe(placeholders(text));
  }
  expect(Object.keys(en).sort()).toEqual(heKeys.map((m) => m[1]).sort());
  for (const l of [...LOG_LEVELS, 'CRITICAL']) expect(lltLevel(l)).not.toBe(l);
  expect(lltLevel('NEWLEVEL')).toBe('NEWLEVEL');
});

test('the shell: system.configure at the installation (the server also requires a system administrator)', () => {
  expect(LIVE_LOGS_HREF).toBe('#/system/logs');
  expect(TAB_PERMISSIONS[LIVE_LOGS_HREF]).toEqual(['system.configure']);
  expect(INSTALLATION_ONLY_HREFS.has(LIVE_LOGS_HREF)).toBe(true);
});

test('a server restart (the line numbers start again) reloads instead of merging (review finding 6)', () => {
  expect(serverRestarted(500, 12)).toBe(true);
  expect(serverRestarted(500, 500)).toBe(false);
  expect(serverRestarted(500, 503)).toBe(false);
  expect(serverRestarted(null, 3)).toBe(false);
  // merging after a restart would keep the old (higher) numbers on top and drop the new lines: the reason for the reload
  expect(mergeNewer([rec(500), rec(499)], [rec(2), rec(1)], 2).map((r) => r.seq)).toEqual([500, 499]);
  // the screen's poll checks it before it merges, and reloads
  const tick = SCREEN_SRC.slice(SCREEN_SRC.indexOf('private async tick()'), SCREEN_SRC.indexOf('private async loadSaved()'));
  const restart = tick.indexOf('serverRestarted(this.lastSeq, r.last_seq)');
  expect(restart).toBeGreaterThan(0);
  const reload = tick.indexOf('this.reload()', restart);
  expect(reload).toBeGreaterThan(restart);
  expect(tick.indexOf('mergeNewer(', restart)).toBeGreaterThan(reload);
});
