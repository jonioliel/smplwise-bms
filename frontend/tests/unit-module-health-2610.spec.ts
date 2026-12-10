import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registeredCatalogues } from '../src/i18n/core';
import { mhtId } from '../src/i18n/module-health';
import { en } from '../src/i18n/lang/en/i18n/module-health';
import { asStatus, fmtMs, pageOf, phaseBars, readyDelta, sortModules, statusCounts, MODULES_PER_PAGE, type ModuleRow } from '../src/api/module-health';
import { demoModuleHealth } from '../src/api/module-health-demo';

// MODULE-HEALTH-2610 (Node only): the module health card's pure parts - the pages of module tiles (eight to a page, the ones that need
// a look first), the counts strip, the slowest-phase bars, the durations, "slower / faster than usual" against the kept starts - and
// its words: every module, background task, start phase, Home Assistant component and state the SERVER can send has its Hebrew label
// and its English (read from services/module_health.py, so a new id on the server fails here until it is named).
//   npx playwright test -c playwright.unit.config.ts tests/unit-module-health-2610.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = readFileSync(path.join(HERE, '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'module_health.py'), 'utf8');
const between = (start: string, end: string): string => PY.slice(PY.indexOf(start), PY.indexOf(end, PY.indexOf(start)));
const HEBREW = /[֐-׿]/;
const placeholders = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

const mod = (id: string, status: string): ModuleRow => ({ id, status, level: status === 'warn' ? 'warning' : status === 'error' ? 'error' : 'ok', on: null, active_since: null, since_kind: null, checks: [], workers: [] });

test('pages of module tiles: eight to a page, clamped, the ones that need a look first', () => {
  const rows = ['ok', 'off', 'warn', 'ok', 'error', 'ok', 'off', 'ok', 'warn', 'ok'].map((s, i) => mod(`m${i}`, s));
  const sorted = sortModules(rows);
  expect(sorted.map((m) => m.status)).toEqual(['error', 'warn', 'warn', 'ok', 'ok', 'ok', 'ok', 'ok', 'off', 'off']);
  expect(sorted.filter((m) => m.status === 'ok').map((m) => m.id)).toEqual(['m0', 'm3', 'm5', 'm7', 'm9']); // the server's order inside a status
  expect(MODULES_PER_PAGE).toBe(8);
  const p1 = pageOf(sorted, 1);
  expect([p1.page, p1.pages, p1.rows.length]).toEqual([1, 2, 8]);
  const p2 = pageOf(sorted, 2);
  expect(p2.rows.map((m) => m.id)).toEqual(sorted.slice(8).map((m) => m.id));
  expect(pageOf(sorted, 9).page).toBe(2);
  expect(pageOf(sorted, 0).page).toBe(1);
  expect(pageOf([], 1)).toEqual({ rows: [], page: 1, pages: 1 });
  expect(statusCounts(rows)).toEqual({ ok: 5, warn: 2, error: 1, off: 2 });
  expect(asStatus('weird')).toBe('off');
});

test('slowest phases as bars: only finished ones, slowest first, a share of the slowest', () => {
  const bars = phaseBars([
    { id: 'routes', group: 'start', at_ms: 0, ms: 2000, state: 'done' },
    { id: 'discovery', group: 'background', at_ms: 1, ms: null, state: 'running' },
    { id: 'repairs', group: 'start', at_ms: 2, ms: 10, state: 'done' },
    { id: 'migrations', group: 'start', at_ms: 3, ms: 500, state: 'done' },
  ]);
  expect(bars.map((b) => [b.id, b.pct])).toEqual([['routes', 100], ['migrations', 25], ['repairs', 2]]);
  expect(phaseBars([])).toEqual([]);
});

test('durations and "slower / faster than usual"', () => {
  expect([fmtMs(850.4), fmtMs(4210), fmtMs(125_000), fmtMs(null), fmtMs(-1)]).toEqual(['850 ms', '4.2 s', '2:05 min', '—', '—']);
  expect(fmtMs(4210, { ms: '{n} מילישניות', s: '{n} שנ׳', min: '{n} דק׳' })).toBe('4.2 שנ׳');
  expect(readyDelta([{ ready_ms: 6000 }, { ready_ms: 5000 }, { ready_ms: 4000 }, { ready_ms: 9000 }])).toBe(1000); // median of the earlier 5000
  expect(readyDelta([{ ready_ms: 4000 }, { ready_ms: 5000 }, { ready_ms: 5500 }])).toBe(-1250);
  expect(readyDelta([{ ready_ms: 4000 }, { ready_ms: 5000 }])).toBeNull(); // one earlier start is no "usual"
  expect(readyDelta([{ ready_ms: null }, { ready_ms: 5000 }, { ready_ms: 5000 }])).toBeNull();
});

test('every id the server can send has its words, in Hebrew and in English', () => {
  const modules = [...between('MODULES: tuple', 'MODULE_IDS').matchAll(/\("([a-z_]+)", \(/g)].map((m) => m[1]);
  const workers = [...between('WORKERS: dict', 'SWITCHES').matchAll(/\("([a-z_]+)", "[a-z_.]+:[A-Z]+"\)/g)].map((m) => m[1]);
  const domains = [...between('HA_COMPONENTS: tuple', 'HA_OK').matchAll(/\("([a-z_]+)", (?:True|False)\)/g)].map((m) => m[1]);
  const states = [...between('HA_WAIT = ', '\n').matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  expect(modules).toHaveLength(14);
  expect(workers.length).toBeGreaterThanOrEqual(18);
  expect(domains).toContain('smplwise_bridge');
  const cat = registeredCatalogues().find((c) => c.name === 'i18n/module-health');
  expect(cat, 'the catalogue is registered').toBeTruthy();
  const he = cat!.tables.he as Record<string, string>;
  const need = [
    ...modules.map((m) => `m_${m}`), ...workers.map((w) => `w_${w}`), ...domains.map((d) => `c_${d}`),
    ...['loaded', 'not_installed', 'setup_error', 'not_loaded', 'failed_unload', 'migration_error', ...states].map((s) => `s_${s}`),
    ...['migrations', 'repairs', 'connections', 'routes', 'workers', 'discovery', 'warmup', 'warmup.routes', 'warmup.imports', 'warmup.settings', 'warmup.devices', 'warmup.catalog'].map((p) => `p_${p}`),
  ];
  expect(need.filter((k) => !(k in he)), 'server ids without a Hebrew label').toEqual([]);
  expect(Object.keys(he).filter((k) => !(k in en)), 'keys without English').toEqual([]);
  expect(Object.keys(en).filter((k) => !(k in he)), 'English keys the Hebrew does not have').toEqual([]);
  for (const [k, v] of Object.entries(en)) {
    expect(HEBREW.test(v), `${k} is English`).toBe(false);
    expect(placeholders(v), `${k} placeholders`).toBe(placeholders(he[k]));
  }
  expect(mhtId('m_', 'video')).toBe(he.m_video);
  expect(mhtId('m_', 'a_new_module')).toBe('a_new_module'); // a module this build does not know yet shows its id, never undefined
});

test('the demo answer has the shape the card draws (every module the server lists, statuses, phases, history)', () => {
  const d = demoModuleHealth(Date.parse('2026-12-08T10:00:00Z'));
  const modules = [...between('MODULES: tuple', 'MODULE_IDS').matchAll(/\("([a-z_]+)", \(/g)].map((m) => m[1]);
  expect(d.modules.map((m) => m.id)).toEqual(modules);
  expect(d.modules.every((m) => ['ok', 'warn', 'error', 'off'].includes(m.status))).toBe(true);
  expect(d.modules.filter((m) => m.status === 'off').every((m) => m.active_since === null)).toBe(true);
  expect(d.boot.loading).toEqual([]);
  expect(d.boot.history.length).toBeGreaterThan(1);
  expect(d.boot.slowest[0].ms).toBe(Math.max(...d.boot.phases.map((p) => p.ms ?? 0)));
  expect(d.ha.components.find((c) => c.domain === 'smplwise_bridge')?.required).toBe(true);
  expect(JSON.stringify(d)).not.toMatch(/\b\d{1,3}(?:\.\d{1,3}){3}\b/); // no network address, not even an invented one
});
