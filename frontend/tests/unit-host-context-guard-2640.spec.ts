import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOFT_COMPONENT_RULES } from '../src/design/skins/arx-components';

// SW-TOGGLE-LTR-2640: two `:host-context()` shapes that never match, read from the source (node only, no browser):
//   1. a direction and a HOST attribute in one compound - `:host-context([dir='ltr'][checked])`: :host-context() needs ONE element (the
//      host or an ancestor) carrying both, but `checked` is on the host and `dir` on an ancestor (the ON switch knob drew outside its
//      track in English);
//   2. `:host` after `:host-context(...)` with a combinator - `:host-context([dir='ltr']) :host([mode='drawer'])`: the host has no
//      ancestor inside its own shadow tree. In Safari / Firefox (no :host-context) such a selector also drops every other selector of
//      its rule (the area quick sheet's data-ltr fallback went with it).
// The direction of the host itself is `:host(...:dir(ltr))`. The fixed rules are pinned below.

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? tsFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/** The source without comments (the notes that quote the old selectors are not CSS). */
const code = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('no :host-context() puts a direction beside another attribute, and no :host follows :host-context()', () => {
  const sameCompound = /:host-context\(\s*[^)]*(\[dir=[^\]]*\]\s*\[|\]\s*\[dir=)/;
  const hostAfter = /:host-context\([^)]*\)[^{},;]*?\s:host\b/;
  const bad: string[] = [];
  for (const f of tsFiles(SRC)) {
    code(f).split('\n').forEach((line, i) => {
      if (sameCompound.test(line) || hostAfter.test(line)) bad.push(`${path.relative(SRC, f)}:${i + 1}: ${line.trim()}`);
    });
  }
  expect(bad, 'use :host(...:dir(ltr)) for the host\'s own direction').toEqual([]);
});

test('the fixed rules read the host\'s own direction with :dir(ltr)', () => {
  const toggle = code(path.join(SRC, 'components', 'sw-toggle.ts'));
  expect(toggle).toContain(":host([checked]:dir(ltr)) button::after {\n      transform: translateX(18px);");
  expect(toggle).toContain(":host([size='sm'][checked]:dir(ltr)) button::after {\n      transform: translateX(14px);");
  expect(toggle).not.toContain(':host-context(');
  expect(SOFT_COMPONENT_RULES).toContain(':host(sw-toggle[checked]:dir(ltr)) button::after { transform: translateX(20px); }');
  expect(SOFT_COMPONENT_RULES).not.toContain("[dir='ltr']");
  const sheet = code(path.join(SRC, 'screens', 'area-quick-sheet-css.ts'));
  expect(sheet).toMatch(/:host\(\[mode='drawer'\]:dir\(ltr\)\) \.panel,\s*:host\(\[mode='drawer'\]\[data-ltr\]\) \.panel \{\s*--qc-out: -100%;/);
  expect(sheet).not.toContain(':host-context(');
});
