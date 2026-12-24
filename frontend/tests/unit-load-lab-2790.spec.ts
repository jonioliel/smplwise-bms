import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { delayFetches, delaySizes, loadRules } from './helpers/load-lab';
import { keepGlobals, leavesNoGlobals } from './helpers/page-globals';

// FLAKY-LOAD-2790: the harness side. No browser.
//   npx playwright test -c playwright.unit.config.ts tests/unit-load-lab-2790.spec.ts
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('every configuration whose specs take pictures installs the guard of a refused picture', () => {
  // FLAKY-CAPTURE-SCREENSHOT-2490 put it in playwright.config.ts only; the residents' page and the public pages have configurations of
  // their own, and a picture the browser refused failed their tests at once
  const configs = fs.readdirSync(ROOT).filter((f) => /^playwright.*\.config\.ts$/.test(f));
  expect(configs.length).toBeGreaterThan(10);
  const without = configs.filter((f) => !/^installCaptureGuard\(\);$/m.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  expect(without, 'the node-only configuration takes no pictures').toEqual(['playwright.unit.config.ts']);
});

test('the rules of a late answer: a pattern and its delay; a rule that cannot be read is an error, not a run with no delay', () => {
  expect(loadRules(undefined)).toEqual([]);
  expect(loadRules('')).toEqual([]);
  const two = loadRules('people/p3/editor=2500; incidents\\?view=1=40');
  expect(two.map((r) => [r.re.source, r.ms])).toEqual([['people\\/p3\\/editor', 2500], ['incidents\\?view=1', 40]]);
  for (const bad of ['people', '=5', 'people=soon', 'people=-1']) expect(() => loadRules(bad)).toThrow(/SW_LOAD_FETCH/);
});

test('a matching request leaves late, any other at once', async () => {
  const g = globalThis as unknown as { window?: unknown };
  const back = keepGlobals('window');
  const left: string[] = [];
  const win = { fetch: async (u: string) => { left.push(u); return new Response('ok'); }, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) } as unknown as Window & typeof globalThis;
  g.window = win;
  try {
    delayFetches([{ source: 'slow$', ms: 80 }]);
    const slow = win.fetch('/api/slow');
    await win.fetch('/api/quick');
    expect(left).toEqual(['/api/quick']);
    await slow;
    expect(left).toEqual(['/api/quick', '/api/slow']);
  } finally {
    back();
  }
});

test('a new size is told late, in order, and not to an observer that let go', async () => {
  const g = globalThis as unknown as { window?: unknown };
  const back = keepGlobals('window');
  const tell: Array<() => void> = [];
  const told: string[] = [];
  class Observer {
    constructor(fn: (entries: string[], self: unknown) => void) { tell.push(() => fn(['size'], this)); }
    observe() { /* the test tells */ }
    disconnect() { /* the test tells */ }
  }
  const win = { ResizeObserver: Observer, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) } as unknown as Window & typeof globalThis;
  g.window = win;
  try {
    delaySizes(40);
    const make = (name: string) => new win.ResizeObserver(() => told.push(name));
    make('first');
    const gone = make('let go');
    make('last');
    tell.forEach((t) => t());
    gone.disconnect();
    expect(told, 'not at once').toEqual([]);
    await expect.poll(() => told).toEqual(['first', 'last']);
  } finally {
    back();
  }
});

leavesNoGlobals();
