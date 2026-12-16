import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fill } from '../src/i18n/core';
import { setCountNames } from '../src/i18n/count-form';
import { countOne } from '../src/format/count-one';
import { ltrNum } from '../src/i18n/bidi';
import { en as incidentsEn } from '../src/i18n/lang/en/i18n/incidents';

// TEXTS-FLAKES-2660: a counted text reads right for one, and for two where Hebrew has a word for it ("1 אירועים פעילים" / "1 active incidents"
// before). The cases are shared with the server (contracts/count_forms_cases.json); the last test is the guard: a new counted text whose
// word the lists (src/i18n/count-words.ts) do not know, or a count written beside a translated plural, fails here.

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { cases } = JSON.parse(readFileSync(path.join(ROOT, 'contracts', 'count_forms_cases.json'), 'utf8')) as { cases: [string, Record<string, string | number>, string][] };

test('the cases both sides answer alike', () => {
  const wrong = cases.map(([text, vars, want]) => ({ text, vars: JSON.stringify(vars), want, got: fill(text, vars) })).filter((x) => x.got !== x.want);
  expect(wrong).toEqual([]);
});

test('the incident list, as reported', () => {
  expect(fill(incidentsEn.listSubOpen, { n: 1 })).toBe('1 active incident');
  expect(fill(incidentsEn.listSubOpen, { n: 3 })).toBe('3 active incidents');
});

test('a name set while the page runs is counted too (the tickets module names)', () => {
  setCountNames([{ many: 'קריאות', one: 'קריאה', g: 'f' }, { many: 'Work orders', one: 'Work order', g: 'm' }]);
  expect(fill('{n} קריאות פתוחות', { n: 1 })).toBe('קריאה אחת פתוחה');
  expect(fill('{n} Work orders are open', { n: 1 })).toBe('1 Work order is open');
  setCountNames([]);
});

test('a number written with a direction mark is counted too (ltrNum, the device and building screens)', () => {
  expect(fill('{n} התקנים', { n: ltrNum(1) })).toBe('התקן אחד');
  expect(fill('ל־{n} התקנים', { n: ltrNum(1) })).toBe('להתקן אחד');
  expect(fill('{n} פעילים', { n: ltrNum(1) }), 'the digit that stays keeps its mark').toBe('\u200e1 פעיל');
  expect(fill('{n} devices', { n: ltrNum(1) })).toBe('\u200e1 device');
  expect(fill('{n} ימים', { n: ltrNum(2) })).toBe('יומיים');
  expect(fill('{n} התקנים', { n: ltrNum(-1) })).toBe('\u200e-1 התקנים');
  expect(fill('{n} התקנים', { n: ltrNum(3) })).toBe('\u200e3 התקנים');
});

test('the board screen and the public pages (no catalogue there)', () => {
  expect(countOne('ועוד {n} הודעות', { n: 1 })).toBe('ועוד הודעה אחת');
  expect(countOne('{n} more notices', { n: 1 })).toBe('1 more notice');
  expect(countOne('נסו שוב בעוד {n} דקות.', { n: '1' })).toBe('נסו שוב בעוד דקה אחת.');
  expect(countOne('נסו שוב בעוד {n} דקות.', { n: 2 })).toBe('נסו שוב בעוד {n} דקות.');
  expect(countOne('{name} {n} days', { n: 1 })).toBe('{name} 1 day');
});

test('no text of the product keeps a plural after one, and the server reads the same word lists', () => {
  test.setTimeout(120_000);
  const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'count_forms_check.mjs'), '--json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const r = JSON.parse(out) as { texts: number; findings: { where: string; word: string; text: string }[]; synced: boolean };
  expect(r.texts).toBeGreaterThan(40_000);
  expect(r.findings.map((f) => `${f.where}: 1 ${f.word} - ${f.text}`), 'add the word to src/i18n/count-words.ts (then node scripts/count_forms_check.mjs --sync)').toEqual([]);
  expect(r.synced, 'run node scripts/count_forms_check.mjs --sync').toBe(true);
});
