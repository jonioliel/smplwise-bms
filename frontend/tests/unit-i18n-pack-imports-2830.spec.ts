import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Two branches that each add a table to a language pack can pick the same import name (`t186`, December 2026): git merges both lines without a
// conflict, and the pack does not load. The files are read as text here, so that a repeated name is told by its name and file. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-i18n-pack-imports-2830.spec.ts --workers=1

const I18N = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/i18n');
const files = (readdirSync(I18N, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => f.split(path.sep).join('/'));
const packs = files.filter((f) => /^lang\/[a-z]+\.ts$/.test(f));
const read = (f: string) => readFileSync(path.join(I18N, f), 'utf8');

const imports = (src: string) => [...src.matchAll(/^import \* as (\w+) from '([^']+)'/gm)].map((m) => ({ name: m[1], from: m[2] }));
const entries = (src: string) => [...src.matchAll(/^ {2}'([^']+)': (\w+),/gm)].map((m) => ({ module: m[1], name: m[2] }));
const repeated = (names: string[]) => [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];

test('the check itself finds a repeated import name', () => {
  const src = "import * as t1 from './en/a';\nimport * as t2 from './en/b';\nimport * as t1 from './en/c';\n";
  expect(repeated(imports(src).map((i) => i.name))).toEqual(['t1']);
});

test('no dictionary file imports two tables under one name', () => {
  expect(packs).toEqual(expect.arrayContaining(['lang/ar.ts', 'lang/en.ts', 'lang/ru.ts']));
  const bad = files.map((f) => ({ file: f, names: repeated(imports(read(f)).map((i) => i.name)) })).filter((x) => x.names.length);
  expect(bad).toEqual([]);
});

for (const f of packs) {
  test(`${f}: every table is listed once, under the module it was imported from`, () => {
    const src = read(f);
    const from = imports(src);
    const listed = entries(src);
    expect(from.length).toBeGreaterThan(0);
    expect(repeated(listed.map((e) => e.module))).toEqual([]);
    const dir = `./${path.basename(f, '.ts')}/`;
    const pairs = (rows: { name: string; module: string }[]) => rows.map((r) => `${r.name} = ${r.module}`).sort();
    expect(pairs(listed)).toEqual(pairs(from.map((i) => ({ name: i.name, module: i.from.replace(dir, '') }))));
  });
}
