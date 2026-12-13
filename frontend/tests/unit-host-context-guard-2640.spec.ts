import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOFT_COMPONENT_RULES } from '../src/design/skins/arx-components';
import { DIR_RULES } from './helpers/dir-rules-2640';

// SW-TOGGLE-LTR-2640: two `:host-context()` shapes that never match, read from the source (node only, no browser):
//   1. a direction and a HOST attribute in one compound - `:host-context([dir='ltr'][checked])`: :host-context() needs ONE element (the
//      host or an ancestor) carrying both, but `checked` is on the host and `dir` on an ancestor (the ON switch knob drew outside its
//      track in English);
//   2. `:host` after `:host-context(...)` with a combinator - `:host-context([dir='ltr']) :host([mode='drawer'])`: the host has no
//      ancestor inside its own shadow tree. In Safari / Firefox (no :host-context) such a selector also drops every other selector of
//      its rule (the area quick sheet's data-ltr fallback went with it).
// The direction of the host itself is `:host(...:dir(ltr))`. The fixed rules are pinned below.
//
// Follow-ups: any `:host-context()` is flagged - of any kind. It is valid but Chromium only: Safari and Firefox drop the whole rule.
//   - a direction: the app sets `dir` on <html>, so "the nearest dir" (:dir()) and "any ancestor with dir" (:host-context) match the
//     same way, and `:host(:dir(ltr))` works in every engine;
//   - the page's scheme / skin (`html[data-theme]`, `html[data-skin]`): PageLookController (design/page-look.ts) mirrors them on the
//     host as `data-page-theme` / `data-page-skin`, so the rule is `:host([data-page-theme='dark'])`.
// A rule stays only where "any ancestor" is the wanted match and the other engines get a fallback; it is listed in HOST_CONTEXT_KEPT.
// `selector(:host-context(*))` (a CSS.supports feature query, components/dir-context.ts) is not a rule and is not counted.

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? tsFiles(p) : /\.(ts|css)$/.test(p) ? [p] : [];
  });
}

/** The source without comments (the notes that quote the old selectors are not CSS); a comment keeps its line breaks. */
const code = (p: string) =>
  readFileSync(p, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
    .replace(/^\s*\/\/.*$/gm, '');

/**
 * The only `:host-context()` rules kept on purpose (file under src -> the rule's first line, trimmed).
 * sw-icon: a chevron mirrors under ANY rtl ancestor, so an LTR island inside a Hebrew page keeps the mirrored chevron
 * (RTL-CHEVRON-2600, pinned by tests/unit-rtl-chevron-page-2600.spec.ts); Safari / Firefox get the same match from `data-rtl`
 * (components/dir-context.ts).
 */
const HOST_CONTEXT_KEPT: Record<string, string[]> = {
  'components/sw-icon.ts': [":host-context([dir='rtl']) svg[data-dir] {"],
};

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

test('no :host-context() of any kind, except the kept rules', () => {
  const hostContext = /(?<!selector\():host-context\(/g;
  const kept = new Map(Object.entries(HOST_CONTEXT_KEPT).map(([f, rules]) => [f, [...rules]]));
  const bad: string[] = [];
  for (const f of tsFiles(SRC)) {
    const rel = path.relative(SRC, f).split(path.sep).join('/');
    const text = code(f);
    const lines = text.split('\n');
    for (const m of text.matchAll(hostContext)) {
      const at = text.slice(0, m.index).split('\n').length;
      const line = lines[at - 1].trim();
      const left = kept.get(rel);
      const k = left ? left.indexOf(line) : -1;
      if (left && k >= 0) left.splice(k, 1);
      else bad.push(`${rel}:${at}: ${line}`);
    }
  }
  expect(bad, "Safari and Firefox ignore :host-context(): use :host(:dir(ltr)) for a direction, :host([data-page-theme / data-page-skin]) with PageLookController for the page's scheme / skin").toEqual([]);
  expect([...kept].filter(([, left]) => left.length), 'a kept rule is gone: drop it from HOST_CONTEXT_KEPT').toEqual([]);
});

test('the converted LTR overrides read the host\'s own direction', () => {
  expect(DIR_RULES.length).toBe(12);
  for (const r of DIR_RULES) {
    const src = code(path.join(SRC, ...r.file.split('/')));
    expect(src, r.file).toContain(`${r.ltr} {`);
    expect(src, r.file).toContain(`${r.base} {`);
    expect(src, r.file).not.toContain(':host-context(');
  }
});

test('the theme / skin rules key on the mirrored host attributes, and every host that adopts them creates PageLookController', () => {
  const look = (f: string) => code(path.join(SRC, ...f.split('/')));
  expect(look('calendars/styles.ts')).toContain(":host([data-page-theme='dark']) {");
  const plan = look('map/sw-plan-3d.ts');
  for (const sel of [
    ":host([data-page-theme='dark']) .bar {",
    ":host(:not([data-page-theme='dark']):not([data-page-skin='classic']):not([data-page-skin='infra'])) .bar {",
    ":host([data-page-skin='tesla']) .bar {",
    ":host([data-page-skin='crystal']) .bar,",
    ":host([data-page-skin='soft']) .bar {",
  ])
    expect(plan).toContain(sel);
  const wall = look('wall/sw-wall.ts');
  expect(wall).toContain(":host([data-page-skin='bubble']) .strip,");
  expect(wall).toContain(":host([data-page-skin='bubble']) .panel {");
  const ctl = 'new PageLookController(this)';
  const count = (t: string, s: string) => t.split(s).length - 1;
  expect(count(plan, ctl), 'sw-plan-3d').toBe(1);
  expect(count(wall, ctl), 'sw-wall').toBe(1);
  // every element class that adopts calCss mirrors the scheme (calCss's dark hues key on it)
  let hosts = 0;
  for (const f of tsFiles(SRC)) {
    const t = code(f);
    const uses = count(t, 'static styles = [calCss');
    if (!uses) continue;
    hosts += uses;
    expect(count(t, ctl), path.relative(SRC, f)).toBe(uses);
  }
  expect(hosts).toBe(17);
});
