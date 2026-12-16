#!/usr/bin/env node
// TEXTS-FLAKES-2660: counted texts that read wrong for one ("1 אירועים פעילים", "1 active incidents"). Every text of the registered catalogues
// (Hebrew and English) is filled through i18n/core.ts `fill` with 1 in each of its placeholders in turn; a plural that still stands right
// after the 1 is a finding: a counted word that frontend/src/i18n/count-words.ts does not know yet. Then the sources are read for a count
// written beside a translated plural (`${n} ${tr('מועדים')}`) or beside a word looked up in a table (`${list.length} ${t('devices')}`), which no
// filling ever sees: use fill(), counted() or countHtml() there.
//
//   node scripts/count_forms_check.mjs          the findings, one a line; exit 1 when there are any
//   node scripts/count_forms_check.mjs --json   the same as JSON (frontend/tests/unit-count-forms-2660.spec.ts reads it)
//   node scripts/count_forms_check.mjs --sync   writes the server's copy of the word lists (smplwise_vms/backend/smplwise/count_words.json)
//
// A finding that is right as it is (a word that only looks like a plural, a placeholder that is never a count) goes to ALLOW with its reason.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FRONTEND = join(ROOT, 'frontend');
const SRC = join(FRONTEND, 'src');
export const SERVER_WORDS = join(ROOT, 'smplwise_vms', 'backend', 'smplwise', 'count_words.json');

/** "<the word after the number>": why it stays as it is. */
const JOINED = 'a joined prefix: the word belongs to the next part of the sentence';
const VERB = 'a verb after a name, not a counted noun';
const ALLOW_WORDS = {
  בתבניות: JOINED, באחוזים: JOINED, ומדביקים: JOINED, כאזורים: JOINED, מהנמענים: JOINED, ובקשות: JOINED, בשבועיים: JOINED,
  יסתיים: 'a singular verb after a name', הופכות: 'after a whole phrase ("7 אירועים"), never a number',
  ends: VERB, returns: VERB, stays: VERB, overlaps: VERB, equals: VERB, decides: VERB, happens: VERB, chooses: VERB, opens: VERB, waits: VERB,
  needs: VERB, exists: VERB, points: VERB, judges: VERB,
  passes: VERB, gets: VERB, towards: 'not a noun', ms: 'a unit', בהתנגשות: JOINED, אימות: 'a singular noun', האפשרות: 'a singular noun',
  mains: '"mains failures": the power network', stairs: '"stairs, ramps and elevators": the heading of a list', pts: 'a unit',
};
/** "<file>: <word>" of a count beside a plural in the source: why it is right there. */
const ALLOW_SOURCE = {
  'calendars/event-drawer.ts: המועדים': 'drawn only for a series (n > 1)',
  "tickets/intake-queue.ts: itx('more')": 'drawn only for more than one message',
  'i18n/building-presence.ts: חדרים': 'the line has its own text for one',
  'transit/model.ts: שעות': 'only from 180 minutes up', 'transit/model.ts: דקות': 'the windows start at 15 minutes',
  'xsection/xs-mini-widget.ts: דולקות': 'a ratio ("3/8 דולקות")',
};
/** English words that end the noun phrase after a number: nothing past them is counted by it. */
const EN_STOP = new Set(('a all an and are as at because before between by can cannot for from had has have if in into is it its more-than no not of off on once only or over per so than that the their then this to was were '
  + 'when which while will with without does do did still already also always').split(' '));

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}
const rel = (p) => relative(SRC, p).split(sep).join('/');
const files = walk(SRC);

/** The catalogues and the fill the product uses, bundled for Node (as scripts/i18n_missing_keys.mjs does). */
async function load() {
  const registering = files.filter((p) => /\b(registerCatalogue|msgCatalogue)\(/.test(readFileSync(p, 'utf8')) && !/^i18n\/(core|msg)\.ts$/.test(rel(p)));
  const esbuild = createRequire(join(FRONTEND, 'package.json'))('esbuild');
  const dir = join(tmpdir(), `count-forms-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  const outfile = join(dir, 'bundle.mjs');
  await esbuild.build({
    stdin: {
      contents: [
        ...registering.map((p) => `import ${JSON.stringify(`./${rel(p).replace(/\.ts$/, '')}`)};`),
        "export { registeredCatalogues, fill } from './i18n/core';",
        "export { COUNT_WORDS } from './i18n/count-words';",
      ].join('\n'),
      resolveDir: SRC, sourcefile: 'count-forms-entry.ts', loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error', external: ['lit', 'lit/*', 'three', 'three/*'],
  });
  try {
    return await import(pathToFileURL(outfile).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const { registeredCatalogues, fill, COUNT_WORDS } = await load();

const wordsJson = `${JSON.stringify({ note: 'written by `node scripts/count_forms_check.mjs --sync` from frontend/src/i18n/count-words.ts; do not edit', ...COUNT_WORDS }, null, 1)}\n`;
if (process.argv.includes('--sync')) {
  writeFileSync(SERVER_WORDS, wordsJson, 'utf8');
  console.log('wrote smplwise_vms/backend/smplwise/count_words.json');
}

function* leaves(table, prefix = '') {
  for (const [k, v] of Object.entries(table ?? {})) {
    if (typeof v === 'string') yield [prefix + k, v];
    else if (v && typeof v === 'object') yield* leaves(v, `${prefix}${k}.`);
  }
}

// RELEASE-2660-FIX: a 1 after "מתוך" is a total and keeps its plural ("1 מתוך 1 מצלמות"; count-form.ts TOTAL)
const HE_LEFT = /(?:^|(?<!מתוך)[\s("“·:]|(?<=[א-ת])[־-])1[ \u00a0]([א-ת]+(?:ים|ות))(?![א-ת'"׳״־-])/;
const EN_AFTER = /(?:^|[^\d.#,:/–A-Za-z-])1((?:[ \u00a0][A-Za-z][A-Za-z-]*){1,4})(?![A-Za-z'’=-])/;
/** The words that are right after a 1: the nouns' singulars ("bus") and the verbs of one ("1 carries over"). */
const enOne = new Set([...COUNT_WORDS.en.split(' '), ...`${COUNT_WORDS.enOther} ${COUNT_WORDS.enVerbs}`.split(' ').map((e) => e.split(':')[0])]);
/** The plural that still stands after the 1 ("1 active incidents"), before any word that ends the phrase; '' when there is none. */
function enLeft(out) {
  for (const w of (EN_AFTER.exec(out)?.[1] ?? '').trim().toLowerCase().split(/[ \u00a0]/)) {
    if (EN_STOP.has(w) || enOne.has(w)) return '';
    if (/[^su]s$/.test(w)) return w;
  }
  return '';
}
const texts = [];
const seen = new Set();
for (const c of registeredCatalogues()) {
  for (const lang of ['he', 'en']) {
    const rows = [...leaves(c.tables[lang])];
    if (lang === 'he' && c.name.startsWith('msg/')) rows.push(...Object.keys(c.tables.en ?? {}).map((k) => [k, k])); // the key is the Hebrew text
    for (const [, text] of rows) {
      if (seen.has(`${lang}|${text}`)) continue;
      seen.add(`${lang}|${text}`);
      texts.push({ where: c.name, lang, text });
    }
  }
}
const findings = [];
for (const { where, lang, text } of texts) {
  const names = [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
  for (const name of names) {
    const out = fill(text, { ...Object.fromEntries(names.map((k) => [k, '#'])), [name]: 1 });
    const word = lang === 'he' ? HE_LEFT.exec(out)?.[1] : enLeft(out);
    if (word && !ALLOW_WORDS[word]) findings.push({ kind: 'text', lang, where, word, text });
  }
}

// a count beside a translated plural: `${x} ${tr('מועדים')}`, `<b>${x}</b> ${tr('מועדים')}`, `${x} ימים` inside a template literal
const BESIDE = /\$\{([^{}]{1,80})\}(?:<\/\w+>)?[ \u00a0]+(?:\$\{\w+\('|(?=[א-ת]))([א-ת]+(?:ים|ות))(?![א-ת])/g;
// the same beside a word of a table or a catalogue: `${list.length} ${t('devices')}`, `${c.total} ${m.noun}` -> counted(list.length, t('devices'))
const LOOKED_UP = /\$\{((?:ltrNum\()?[\w.!?]*(?:[cC]ount|length|total|active|unavailable|selected\.size)\)?)\}(?:<\/\w+>)?[ \u00a0]\$\{((?!tr\()[\w.!?[\]']+|(?!tr\()[\w.]+\([^(){}]*\))\}/g;
const NOT_A_COUNT = /^(?:ic|hi|hi3|icon|aIcon|nIcon|mIcon|xi|tr|t|c|it|T)\(|=== 1 \?|^n\(s\./;
for (const p of files) {
  if (/mock|fixtures/.test(rel(p))) continue;
  const src = readFileSync(p, 'utf8').split('\n');
  src.forEach((line, i) => {
    if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return;
    for (const m of line.matchAll(BESIDE)) {
      if (NOT_A_COUNT.test(m[1]) || ALLOW_WORDS[m[2]] || ALLOW_SOURCE[`${rel(p)}: ${m[2]}`] || /=== 1 \?[^`]*`[^`]*$/.test(line.slice(0, m.index))) continue;
      findings.push({ kind: 'source', lang: 'he', where: `${rel(p)}:${i + 1}`, word: m[2], text: m[0] });
    }
    for (const m of line.matchAll(LOOKED_UP)) {
      if (!ALLOW_SOURCE[`${rel(p)}: ${m[2]}`]) findings.push({ kind: 'source', lang: 'he', where: `${rel(p)}:${i + 1}`, word: m[2], text: m[0] });
    }
  });
}

let serverWords = '';
try {
  serverWords = readFileSync(SERVER_WORDS, 'utf8');
} catch {
  // not written yet
}
const synced = serverWords === wordsJson;
if (process.argv.includes('--json')) console.log(JSON.stringify({ texts: texts.length, findings, synced }));
else {
  for (const f of findings) console.log(`${f.where} [${f.lang}] 1 ${f.word}: ${f.text.slice(0, 120)}`);
  console.log(`${texts.length} texts read, ${findings.length} finding(s)${synced ? '' : '; count_words.json is out of date (--sync)'}`);
  if (findings.length || !synced) process.exit(1);
}
