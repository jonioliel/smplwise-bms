import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installLangPack } from '../src/i18n/lang-packs';
import { PACK } from '../src/i18n/lang/en';
import { tr } from '../src/i18n/msg/shell';
import { IT_KEYS } from '../src/i18n/incidents';

// ALARM-FOLLOWUPS-2641 (node-only): what the shell keeps of the live event mode. That the pages' calls, the dictionary and the station's
// jump stay out of the entry chunk is scripts/lazy-tags-check.mjs (NOT_IN_ENTRY), run by unit-entry-diet-2610; here the two things that
// make it possible - the pill's words are the shell's own, and the store reaches the rest only through import().
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const src = (f: string) => readFileSync(path.join(SRC, ...f.split('/')), 'utf8');

const WORDS: Record<string, string> = {
  'אירוע פעיל': 'Active incident',
  '{n} אירועים פעילים': '{n} active incidents',
  'אירוע פעיל - {title}': 'Active incident - {title}',
  'אירוע חדש · מעבר': 'New incident · Go',
};

test('the pill and the red dot speak from the shell catalogue, in both languages, and exist once', () => {
  installLangPack('en', PACK);
  const app = src('shell/sw-app.ts');
  for (const [he, en] of Object.entries(WORDS)) {
    expect(tr(he)).toBe(he); // no document here: Hebrew
    expect(tr.en[he]).toBe(en);
    expect(app).toContain(`tr('${he}'`);
  }
  expect(tr('{n} אירועים פעילים', { n: 12 })).toBe('12 אירועים פעילים');
  for (const k of ['activePill', 'activePillN', 'activeAria', 'jumpPill', 'railDot']) expect(IT_KEYS as readonly string[]).not.toContain(k);
});

test('the entry keeps incidents/store.ts alone: the pages\' calls and the station jump are reached through import() only', () => {
  const store = src('incidents/store.ts');
  expect(store).toContain("import type { IncidentSummary } from '../api/incidents';");
  expect(store).not.toMatch(/^import (?!type)[^\n]*(api\/incidents|i18n\/incidents|\.\/jump)/m);
  expect(store).toContain("() => import('./jump')");
  // the chunk is asked for before the first summary read of the same tick, whatever the page is
  const tick = store.slice(store.indexOf('function tick()'));
  expect(tick.indexOf('loadStation()')).toBeLessThan(tick.indexOf('refreshIncidents()'));
  const guard = readFileSync(path.join(SRC, '..', 'scripts', 'lazy-tags-check.mjs'), 'utf8');
  for (const m of ['api/incidents.ts', 'i18n/incidents.ts', 'incidents/jump.ts']) expect(guard).toContain(`'${m}',`);
});
