// NIGHTLY-SPECS-2850: node --test scripts/on-request-rule.test.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { darkSkip, onRequestSpec } from './on-request-rule.mjs';

// The types of the parser and of the rule are looser than those of eslint; what runs is the same.
const parser = /** @type {any} */ (tseslint.parser);
const dark = (src) => Boolean(darkSkip(parser.parseForESLint(src, { range: true, loc: true }).ast));

test('a file that only a variable switches on is dark', () => {
  for (const src of [
    "test.skip(process.env.SW_EVIDENCE !== '1', 'on request'); test('a', async () => {});",
    "const OUT = process.env.OUT ?? ''; test.skip(!OUT, 'on request'); test('a', () => {});",
    "const LIVE = process.env.SW_LIVE === '1' && process.env.SW_X === '1'; test.describe('d', () => { test.skip(!LIVE, 'x'); for (const n of [1]) test(`a ${n}`, () => {}); });",
    "test('a', () => { const dir = process.env.DIR; test.skip(!dir, 'x'); });",
    "test.skip(process.env.A !== '1' || info(), 'x'); test('a', () => {});",
  ]) assert.equal(dark(src), true, src);
});

test('a file that a plain run runs, in whole or in part, is not', () => {
  for (const src of [
    "test('a', () => {});",
    "test.skip(process.env.SW_LIVE === '1', 'the demo part'); test('a', () => {});",
    "test('a', () => { test.skip(!process.env.SHOTS, 'x'); }); test('b', () => {});",
    "test.skip(({ browserName }) => browserName !== 'chromium', 'x'); test('a', () => {});",
    "test.skip(!process.env.SW_RESIDENT_BUNDLE, 'the gate gives it'); test('a', () => {});",
    "test.describe('d', () => { test.skip(process.env.X !== '1', 'x'); test('a', () => {}); }); test('b', () => {});",
    "const x = 1;",
  ]) assert.equal(dark(src), false, src);
});

test('the rule: a new file is reported, a grouped and a known one are not, a list that is no longer true is', () => {
  const root = mkdtempSync(join(tmpdir(), 'on-request-'));
  try {
    const dir = join(root, 'tests');
    mkdirSync(join(dir, 'fixtures'), { recursive: true });
    writeFileSync(join(dir, 'fixtures', 'fixture_specs.json'), JSON.stringify({ groups: { g: { specs: { 'grouped.spec.ts': { nightly: true }, 'both.spec.ts': {} } } } }));
    writeFileSync(join(dir, 'on-request-known.json'), JSON.stringify({ files: ['old.spec.ts', 'both.spec.ts'] }));
    const config = /** @type {any} */ ([{ files: ['**/*.ts'], languageOptions: { parser }, plugins: { arx: { rules: { r: onRequestSpec } } }, rules: { 'arx/r': 'error' } }]);
    const ids = (name, src) => new Linter({ cwd: root }).verify(src, config, { filename: join(dir, name) }).map((m) => m.messageId ?? m.message);
    const off = "test.skip(process.env.X !== '1', 'x'); test('a', () => {});";
    assert.deepEqual(ids('new.spec.ts', off), ['nobody']);
    assert.deepEqual(ids('grouped.spec.ts', off), []);
    assert.deepEqual(ids('old.spec.ts', off), []);
    assert.deepEqual(ids('old.spec.ts', "test('a', () => {});"), ['stale']);
    assert.deepEqual(ids('both.spec.ts', off), ['stale']);
    assert.deepEqual(ids('helper.ts', off), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
