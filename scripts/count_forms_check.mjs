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
//
// COUNT-NOUNS-2670 taught it three more forms the names alone missed, and a count with no noun:
//  - a count written as an expression (`${list.filter((c) => c.on).length} ${t.word}`);
//  - a number beside a word of a table looked up by its key (`<b>${hot.v}</b> ${T.granted}`, `${list.unreviewed[l]} ${r.unreviewed}`): the key's
//    texts are read from the catalogues and from the `key: tr('...')` tables of the sources, and a counted word among them is a finding;
//  - a plural helper of its own (`n === 1 ? one : \`${n} ${many}\``), which knows one but not the Hebrew dual ("2 שעות" for "שעתיים");
//  - a count of one with no noun after it whose words take the masculine because nothing tells the gender ("{n} נסגרו" -> "1 נסגר" for a
//    request): the text writes its noun ("{n} בקשות נסגרו"), or it is listed in contracts/count_bare_reviewed.json with what it counts.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FRONTEND = join(ROOT, 'frontend');
const SRC = join(FRONTEND, 'src');
export const SERVER_WORDS = join(ROOT, 'smplwise_vms', 'backend', 'smplwise', 'count_words.json');
/** COUNT-NOUNS-2670: the texts whose count of one has no noun and whose subject was checked (the server's part is read by test_count_nouns_2670.py). */
export const BARE_REVIEWED = join(ROOT, 'contracts', 'count_bare_reviewed.json');

/** "<the word after the number>": why it stays as it is. */
const JOINED = 'a joined prefix: the word belongs to the next part of the sentence';
const VERB = 'a verb after a name, not a counted noun';
const ALLOW_WORDS = {
  בתבניות: JOINED, באחוזים: JOINED, ומדביקים: JOINED, כאזורים: JOINED, מהנמענים: JOINED, מהמקומות: JOINED, מהימים: JOINED, ובקשות: JOINED, בשבועיים: JOINED,
  יסתיים: 'a singular verb after a name', תסתיים: 'a singular verb after a name', הופכות: 'after a whole phrase ("7 אירועים"), never a number',
  ends: VERB, returns: VERB, stays: VERB, overlaps: VERB, equals: VERB, decides: VERB, happens: VERB, chooses: VERB, opens: VERB, waits: VERB,
  fits: VERB, holds: VERB, מתאים: 'a singular verb after a name', פחות: 'a minus between two names',
  needs: VERB, exists: VERB, points: VERB, judges: VERB, takes: VERB, measures: VERB,
  passes: VERB, gets: VERB, hangs: VERB, מוחקים: VERB, towards: 'not a noun', ms: 'a unit', בהתנגשות: JOINED, אימות: 'a singular noun', האפשרות: 'a singular noun',
  mains: '"mains failures": the power network', stairs: '"stairs, ramps and elevators": the heading of a list', pts: 'a unit',
};
/** "<file>: <word>" of a count beside a plural in the source: why it is right there. */
const ALLOW_SOURCE = {
  'calendars/event-drawer.ts: המועדים': 'drawn only for a series (n > 1)',
  "tickets/intake-queue.ts: itx('more')": 'drawn only for more than one message',
  'i18n/building-presence.ts: חדרים': 'the line has its own text for one',
  'transit/model.ts: שעות': 'only from 180 minutes up', 'transit/model.ts: דקות': 'the windows start at 15 minutes',
  'xsection/xs-mini-widget.ts: דולקות': 'a ratio ("3/8 דולקות")',
  "generator/gen-log-page.ts: glt('min')": 'an abbreviation ("דק׳") that stays the same after any number',
  "generator/gen-log-page.ts: glt('h')": 'an abbreviation ("ש׳") that stays the same after any number',
  'components/sw-camera-tile.ts: he.frigate.live.seconds': 'an abbreviation ("שנ׳") that stays the same after any number',
  'format/bytes.ts: units.b': 'a unit symbol ("B")',
  'generator/gen-live-page.ts: G.rows.hoursUnit': 'the run hours are written with one decimal ("2.0 שעות")',
  // RELEASE-2690-TRAIN: the Tenant Relations words are keyed by site kind ('unit.r', 'residentsCount.r'), so a key `r` now holds counted words
  'map/sw-plan-canvas.ts: a.r': 'an arc radius in pixels beside another (an SVG path), not a word',
  // RELEASE-2780-TRAIN
  'meter-control/chart.ts: e.at': 'the height in pixels of the line to a name (an SVG path), not a word',
  'map/sw-plan-canvas.ts: arc.r': 'an arc radius in pixels beside another (an SVG path), not a word',
  'screens/system-call-screens.ts: detail.dirty': 'true or false, in a key that tells whether the state changed; never shown',
  'tenants/tenants-structure.ts: x.label': 'the unit word before the unit\'s own label ("דירה 12"), not a count',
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
const reviewed = JSON.parse(readFileSync(BARE_REVIEWED, 'utf8')).frontend;
/** COUNT-NOUNS-2670: whether the count `name` of `text` is one with no noun after it whose words took the masculine only because nothing told the
 * gender: "{n} נסגרו" -> "1 נסגר" (also "נסגרה" with a feminine noun), but not "{n} פתוחות" -> "1 פתוחה" nor "{n} פעילים" -> "1 פעיל". */
function bare(text, names, name) {
  const base = Object.fromEntries(names.map((k) => [k, '#']));
  const slot = `{${name}}`;
  const before = fill(text.slice(0, text.indexOf(slot)), base);
  const one = fill(text, { ...base, [name]: 1 });
  if (!one.startsWith(`${before}1`)) return false; // a noun took the number's place
  const plain = fill(text, { ...base, [name]: 7 }).replace(`${before}7`, `${before}1`);
  const as = (noun, form) => fill(text.replace(slot, `${slot} ${noun}`), { ...base, [name]: 1 }).replace(form, '1');
  const fem = as('מצלמות', 'מצלמה אחת');
  return one !== plain && one === as('חיישנים', 'חיישן אחד') && fem !== one && fem !== plain;
}
const bareSeen = new Set();
for (const { where, lang, text } of texts) {
  const names = [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
  for (const name of names) {
    const out = fill(text, { ...Object.fromEntries(names.map((k) => [k, '#'])), [name]: 1 });
    const word = lang === 'he' ? HE_LEFT.exec(out)?.[1] : enLeft(out);
    if (word && !ALLOW_WORDS[word]) findings.push({ kind: 'text', lang, where, word, text });
    if (lang === 'he' && !reviewed[text] && !bareSeen.has(text) && bare(text, names, name)) {
      bareSeen.add(text);
      findings.push({ kind: 'bare', lang, where, word: `{${name}}`, text });
    }
  }
}
const staleReviewed = Object.keys(reviewed).filter((t) => !texts.some((x) => x.lang === 'he' && x.text === t));

// a count beside a translated plural: `${x} ${tr('מועדים')}`, `<b>${x}</b> ${tr('מועדים')}`, `${x} ימים` inside a template literal
const BESIDE = /\$\{([^{}]{1,80})\}(?:<\/\w+>)?[ \u00a0]+(?:\$\{\w+\('|(?=[א-ת]))([א-ת]+(?:ים|ות))(?![א-ת])/g;
// the same beside a word of a table or a catalogue: `${list.length} ${t('devices')}`, `${c.total} ${m.noun}` -> counted(list.length, t('devices'))
const LOOKED_UP = /\$\{((?:ltrNum\()?[\w.!?]*(?:[cC]ount|length|total|active|unavailable|selected\.size)\)?)\}(?:<\/\w+>)?[ \u00a0]\$\{((?!tr\()[\w.!?[\]']+|(?!tr\()[\w.]+\([^(){}]*\))\}/g;
const NOT_A_COUNT = /^(?:ic|hi|hi3|icon|aIcon|nIcon|mIcon|xi|tr|t|c|it|T)\(|=== 1 \?|^n\(s\./;
// COUNT-NOUNS-2670: the same with the count written as an expression (`${pol.classes.filter((c) => c.enabled).length} ${t.classesOn}`)
const LOOKED_UP_EXPR = /\$\{((?:[\w.!?]|\([^{}]*?\))*\([^{}]*?\)[\w.!?]*(?:[cC]ount|length|total|size))\}(?:<\/\w+>)?[ \u00a0]\$\{((?!tr\()[\w.!?[\]']+|(?!tr\()[\w.]+\([^(){}]*\))\}/g;
// a number beside a word looked up by its key (`<b>${hot.v}</b> ${T.granted}`, `${list.unreviewed[l]} ${r.unreviewed}`, `${n} ${this.label}`)
const BY_KEY = /\$\{([^{}]{1,100})\}(?:<\/\w+>)?[ \u00a0]\$\{((?:[A-Za-z_]\w*\.)+([A-Za-z_]\w*)|\w+\('([A-Za-z_][\w.]*)'\))\}/g;
/** what is surely not a number: a text looked up or built (`T.granted`, `KIND[c.kind]`, `dayLabel(d.day)`, `this.fmt(p.at)`), a name of something */
const A_TEXT = /^(?:\w+\('|tr\(|t\(|fill\(|[A-Z][A-Z\d_]*\[|[A-Z]\w*(?:\.\w+)+$|(?:this\.)?(?:\w*(?:Label|Text|Name|Date|Time)|fmt)\()|(?:name|label|title|text|reason|message|fix|dest|line|unit|kind|type|icon|cls|Label|Name|Title|Text|Word|word|words|key|id)\)?$/;
/** keys that hold a value or a name, not the word of a count (`${base} ${d.value}`, `${KIND[c.kind]} ${c.name}`, `${t.number} ${t.title}`) */
const B_VALUE = /^(?:value|unit|\w*name\w*|title|time|due)$/i;
// a plural helper of its own: one is written, the rest is `${n} ${many}` - no dual ("2 שעות" for "שעתיים"), and no agreement after it
const OWN_PLURAL = /===\s*1\s*\?\s*\w+\s*:\s*`\$\{(\w+)\} \$\{(\w+)\}`/g;
/** The Hebrew texts each key may hold: the leaves of the catalogues and the `key: tr('...')` / `key: '...'` tables of the sources. */
const byKey = new Map();
const keyText = (k, v) => (byKey.get(k) ?? byKey.set(k, new Set()).get(k)).add(v);
for (const c of registeredCatalogues()) for (const [path, v] of leaves(c.tables.he)) if (/[א-ת]/.test(v)) keyText(path.split('.').pop(), v);
for (const p of files) for (const m of readFileSync(p, 'utf8').matchAll(/\b(\w+): (?:\w+\()?'([^'\\]*[א-ת][^'\\]*)'/g)) keyText(m[1], m[2]);
const singular = new Set([...`${COUNT_WORDS.heM} ${COUNT_WORDS.heF} ${COUNT_WORDS.heIt} ${COUNT_WORDS.heAdjA} ${COUNT_WORDS.heAdjB} ${COUNT_WORDS.heAdjH} ${COUNT_WORDS.heAdjY}`.split(' '),
  ...COUNT_WORDS.heOther.split(' ').map((e) => e.split(':')[0])]);
/** a text that takes a form after a count: a plural the forms know, a past plural ("אושרו"), or a singular word that has a plural ("חדש") */
const countedText = (v) => fill(`{n} ${v}`, { n: 1 }) !== `1 ${v}` || singular.has(v.split(/[\s,.;:]/)[0]);
for (const p of files) {
  if (/mock|fixtures/.test(rel(p))) continue;
  const src = readFileSync(p, 'utf8').split('\n');
  src.forEach((line, i) => {
    if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return;
    for (const m of line.matchAll(BESIDE)) {
      if (NOT_A_COUNT.test(m[1]) || ALLOW_WORDS[m[2]] || ALLOW_SOURCE[`${rel(p)}: ${m[2]}`] || /=== 1 \?[^`]*`[^`]*$/.test(line.slice(0, m.index))) continue;
      findings.push({ kind: 'source', lang: 'he', where: `${rel(p)}:${i + 1}`, word: m[2], text: m[0] });
    }
    const seen = new Set();
    const found = (word, text) => {
      if (seen.has(text) || ALLOW_SOURCE[`${rel(p)}: ${word}`]) return;
      seen.add(text);
      findings.push({ kind: 'source', lang: 'he', where: `${rel(p)}:${i + 1}`, word, text });
    };
    for (const m of line.matchAll(LOOKED_UP)) found(m[2], m[0]);
    for (const m of line.matchAll(LOOKED_UP_EXPR)) found(m[2], m[0]);
    for (const m of line.matchAll(BY_KEY)) {
      const key = m[3] ?? m[4];
      // a ratio ("<b>3/8</b> דולקים") is not a count of the word after it
      if (A_TEXT.test(m[1].trim()) || NOT_A_COUNT.test(m[1]) || B_VALUE.test(key) || line[m.index - 1] === '/' || ![...(byKey.get(key) ?? [])].some(countedText)) continue;
      found(m[2], m[0]);
    }
    for (const m of line.matchAll(OWN_PLURAL)) found(`plural ${m[2]}`, m[0]);
  });
}

let serverWords = '';
try {
  serverWords = readFileSync(SERVER_WORDS, 'utf8');
} catch {
  // not written yet
}
const synced = serverWords === wordsJson;
if (process.argv.includes('--json')) console.log(JSON.stringify({ texts: texts.length, findings, synced, reviewed: Object.keys(reviewed).length, staleReviewed }));
else {
  for (const f of findings) console.log(`${f.where} [${f.lang}${f.kind === 'text' ? '' : ` ${f.kind}`}] 1 ${f.word}: ${f.text.slice(0, 120)}`);
  for (const t of staleReviewed) console.log(`contracts/count_bare_reviewed.json: no text reads "${t}" any more`);
  console.log(`${texts.length} texts read, ${findings.length} finding(s)${synced ? '' : '; count_words.json is out of date (--sync)'}`);
  if (findings.length || staleReviewed.length || !synced) process.exit(1);
}
