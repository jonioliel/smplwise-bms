import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { globalsChanged, globalsNow, keepGlobals, leavesNoGlobals, WATCHED, withGlobals } from './helpers/page-globals';

leavesNoGlobals();

// UNIT-WINDOW-LEAK-2800: a node-only spec that replaces a global puts it back, because the next spec of the same Playwright worker runs in the
// same process. The first half holds the helper's own rules; the second half reads every unit spec: one that touches a global calls
// `leavesNoGlobals()`, and writes only names the helper watches.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-globals-2800.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const g = globalThis as Record<string, unknown>;

// ---------------------------------------------------------------- what counts as left behind

test('a value that stayed, an empty name, a swapped function and a name that is gone are each told; nothing changed says nothing', () => {
  const was = globalsNow();
  expect(globalsChanged(was)).toEqual([]);
  const back = keepGlobals('window', 'document', 'fetch', 'navigator');
  const now = Date.now;
  try {
    g.window = new EventTarget();
    g.document = undefined;
    g.fetch = async () => new Response('');
    delete g.navigator;
    Date.now = () => 0;
    expect(globalsChanged(was)).toEqual([
      'window stayed',
      "document stayed as an empty name (`'document' in globalThis` is true now)",
      'navigator is gone',
      'fetch is another one',
      'Date.now is another one',
    ]);
  } finally {
    Date.now = now;
    back();
  }
  expect(globalsChanged(was)).toEqual([]);
});

test("Node's own globals that load at the first read are not a change, and lit's registry may come but not go", () => {
  const was = globalsNow();
  expect(typeof WebSocket).toBe('function');
  expect(typeof navigator).toBe('object');
  expect(globalsChanged(was)).toEqual([]);
  const back = keepGlobals('customElements');
  try {
    delete g.customElements;
    const bare = globalsNow();
    class CustomElementRegistry {}
    g.customElements = new CustomElementRegistry();
    const withLit = globalsNow();
    expect(globalsChanged(bare)).toEqual([]);
    delete g.customElements;
    expect(globalsChanged(withLit)).toEqual(['customElements is gone']);
    g.customElements = { get: () => undefined };
    expect(globalsChanged(bare), "a spec's own registry").toEqual(['customElements stayed']);
  } finally {
    back();
  }
});

test('the chain of the 2.79 gate: a window put back by its value stays as a name, and the next `in` check takes it for a real one', async () => {
  const back = keepGlobals('window');
  try {
    delete g.window;
    const had = g.window;
    g.window = {};
    g.window = had; // how unit-load-lab-2790 did it
    expect('window' in globalThis).toBe(true);
    delete g.window;
    await withGlobals({ window: {} }, () => expect('window' in globalThis).toBe(true));
    expect('window' in globalThis).toBe(false);
    await expect(withGlobals({ window: {} }, () => { throw new Error('a test that fails'); })).rejects.toThrow('a test that fails');
    expect('window' in globalThis).toBe(false);
  } finally {
    back();
  }
});

// ---------------------------------------------------------------- every unit spec

/** It names globalThis to write to it (an alias, a property, defineProperty), swaps a shared function, or draws on one of the fake documents. */
const TOUCHES = [/\bglobalThis(?: as |, '|\)? *;|\.\w+ *(?:\?\?)?=[^=>])/, /\b(?:Date\.now|Math\.random|console\.\w+|URL\.\w+) = /, /helpers\/(?:fake-document|mini-dom)'/];
const touches = (code: string) => TOUCHES.some((re) => re.test(code));
/** the call is the last line: after every `afterAll` of the file, which run in the order they are written */
const guarded = (code: string) => /^leavesNoGlobals\(\);\s*$(?![\s\S])/m.test(code);

/** The global names a spec writes, by any alias of globalThis it declares; an alias counts in the block it stands in (another `g` elsewhere is not it). */
function written(code: string): string[] {
  const names = new Set<string>();
  const add = (text: string, on: string) => {
    for (const m of text.matchAll(new RegExp(String.raw`(?<![\w.])(?:${on})\.(\w+) *(?:\?\?)?=[^=>]`, 'g'))) names.add(m[1]);
  };
  add(code, String.raw`globalThis|\(globalThis as [^;\n]*?\)`);
  for (const m of code.matchAll(/^( *)(?:const|let) (\w+) = globalThis\b/gm)) {
    const rest = code.slice(m.index);
    const end = m[1] ? rest.search(new RegExp(`^ {0,${m[1].length - 1}}\\}`, 'm')) : -1;
    add(end < 0 ? rest : rest.slice(0, end), m[2]);
  }
  for (const m of code.matchAll(/defineProperty\(globalThis, '(\w+)'/g)) names.add(m[1]);
  return [...names];
}

test('the two readings of a spec, on short pieces of code', () => {
  for (const code of ["const g = globalThis as { document?: unknown };", 'globalThis.fetch = f;', "Object.defineProperty(globalThis, 'navigator', x)", 'Date.now = () => 0;', "import { installMiniDom } from './helpers/mini-dom';", 'const g = globalThis;'])
    expect(touches(code), code).toBe(true);
  for (const code of ['const a = globalThis.fetch === f;', 'const now = Date.now();', "/(?:window|globalThis|self)/", 'const t = globalThis.setTimeout(f, 1);']) expect(touches(code), code).toBe(false);
  expect(written("const g = globalThis as G;\ng.window = 1; g.document ??= {}; g.fetch === f; x.g.other = 2; (globalThis as { localStorage?: unknown }).localStorage = s;\nObject.defineProperty(globalThis, 'navigator', {})").sort())
    .toEqual(['document', 'localStorage', 'navigator', 'window']);
  expect(written("test('a', () => {\n  const g = globalThis as G;\n  g.window = 1;\n});\ntest('b', () => {\n  const g = draft();\n  g.actions = [];\n});"), 'another g').toEqual(['window']);
  expect(guarded("import x from 'y';\n\ntest.afterAll(back);\n\nleavesNoGlobals();\n")).toBe(true);
  expect(guarded('leavesNoGlobals();\n\ntest.afterAll(back);\n'), 'before the hook that puts back').toBe(false);
  expect(guarded("test('a', () => {\n  leavesNoGlobals();\n});\n// leavesNoGlobals();\n")).toBe(false);
});

test('every unit spec that touches a global fails when it leaves one behind, and writes only names that are watched', () => {
  const open: string[] = [];
  const unwatched: string[] = [];
  let seen = 0;
  const self = path.basename(fileURLToPath(import.meta.url)); // it carries the samples above
  for (const f of readdirSync(HERE).filter((n) => /^unit-.*\.spec\.ts$/.test(n) && n !== self)) {
    const code = readFileSync(path.join(HERE, f), 'utf8');
    if (!touches(code)) continue;
    seen += 1;
    if (!guarded(code)) open.push(f);
    for (const name of written(code)) if (!(WATCHED as readonly string[]).includes(name)) unwatched.push(`${f}: ${name}`);
  }
  expect(open, 'add `leavesNoGlobals();` as the last line (helpers/page-globals.ts)').toEqual([]);
  expect(unwatched, 'add the name to WATCHED (helpers/page-globals.ts)').toEqual([]);
  expect(seen, 'the reading finds the specs at all').toBeGreaterThan(60);
});
