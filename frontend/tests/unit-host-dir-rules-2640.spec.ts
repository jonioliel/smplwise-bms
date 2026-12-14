import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DIR_RULES, rulePair } from './helpers/dir-rules-2640';

// SW-TOGGLE-LTR-2640 (follow-up): twelve LTR overrides moved from `:host-context([dir='ltr']) X` (Chromium only: Safari and Firefox drop
// the rule, so the hand-built switches drew the knob outside the track in English there, and the chevrons, tree arrows, select arrow
// and accent bars kept their Hebrew side) to `:host(:dir(ltr)) X`, the host's own direction.
//
// Each rule pair is read from the REAL source (tests/helpers/dir-rules-2640.ts) and adopted in a test shadow root inside the app (its
// tokens, demo mode). Three sheets per case: the RTL rule alone (what Hebrew draws), the RTL rule + the override as written (what the
// screen ships) and the RTL rule + the override on `:host` alone (what LTR draws). The shipped sheet must equal the Hebrew one in a Hebrew
// page and the LTR one in an English page, and the two must differ. In a direction block the nearest `dir` decides: an LTR block in a
// Hebrew page draws LTR (as before), an RTL block in an English page draws RTL (the old any-ancestor rule drew LTR there; no screen
// places these components in such a block). A page spec (the built app or the Vite dev server):
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5173/ npx playwright test -c playwright.unit.config.ts tests/unit-host-dir-rules-2640.spec.ts --workers=1

const SRC = new URL('../src/', import.meta.url);
const CASES = DIR_RULES.map((r) => ({
  id: `${r.file} ${r.ltr}`,
  html: r.html,
  target: r.target,
  pseudo: r.pseudo ?? null,
  prop: r.prop,
  box: r.box ?? '',
  ...rulePair(readFileSync(fileURLToPath(new URL(r.file, SRC)), 'utf8'), r),
}));
type Case = (typeof CASES)[number];
type Row = { id: string; rtl: string; ltr: string; shipped: string };

type Where = { cases: Case[]; htmlDir: 'rtl' | 'ltr'; blockDir: 'rtl' | 'ltr' | null };

/** Measures every case in one direction context: the page's `dir`, and the `dir` of a block around the host (null: no block). */
async function measure({ cases, htmlDir, blockDir }: Where): Promise<Row[]> {
  document.documentElement.dir = htmlDir;
  document.getElementById('dir2640')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'dir2640';
  if (blockDir) wrap.dir = blockDir;
  document.body.append(wrap);
  const rendering: Promise<unknown>[] = [];
  const mount = (c: Case, cssText: string) => {
    const host = document.createElement('div');
    wrap.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(cssText);
    root.adoptedStyleSheets = [sheet];
    root.innerHTML = c.html;
    for (const el of root.querySelectorAll('*')) {
      const done = (el as Element & { updateComplete?: Promise<unknown> }).updateComplete;
      if (done) rendering.push(done);
    }
    const el = root.querySelector(c.target);
    if (!el) throw new Error(`${c.id}: no ${c.target}`);
    return el;
  };
  const built = cases.map((c) => ({
    c,
    rtl: mount(c, `${c.box}\n${c.baseRule}`),
    ltr: mount(c, `${c.box}\n${c.baseRule}\n${c.forcedRule}`),
    shipped: mount(c, `${c.box}\n${c.baseRule}\n${c.ltrRule}`),
  }));
  // a component in a fixture (sw-dialog, sw-icon) renders its own shadow tree after a microtask; a child of it is only in the flat tree,
  // and only then has a computed style, once its slot exists
  await Promise.all(rendering);
  await new Promise((done) => requestAnimationFrame(() => done(null)));
  const read = (c: Case, el: Element) => getComputedStyle(el, c.pseudo).getPropertyValue(c.prop);
  const rows = built.map(({ c, rtl, ltr, shipped }) => ({ id: c.id, rtl: read(c, rtl), ltr: read(c, ltr), shipped: read(c, shipped) }));
  wrap.remove();
  return rows;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?skin=classic');
  await page.waitForFunction(() => !!customElements.get('sw-toggle'), undefined, { timeout: 60_000 });
});

test('the rules are read from the source: twelve pairs, each a plain RTL rule and its override', () => {
  expect(CASES).toHaveLength(12);
  for (const c of CASES) {
    expect(c.ltrRule, c.id).toMatch(/^:host\(:dir\(ltr\)\)/);
    expect(c.forcedRule, c.id).toMatch(/^:host[ {]/);
  }
});

async function rows(page: Page, htmlDir: Where['htmlDir'], blockDir: Where['blockDir']) {
  return page.evaluate(measure, { cases: CASES, htmlDir, blockDir });
}

function expectDrawn(all: Row[], as: 'rtl' | 'ltr') {
  for (const r of all) {
    expect(r.rtl, `${r.id}: no computed value`).not.toBe('');
    expect(r.rtl, `${r.id}: the override changes nothing`).not.toBe(r.ltr);
    expect(r.shipped, `${r.id}: draws as ${as === 'rtl' ? 'Hebrew' : 'LTR'}`).toBe(as === 'rtl' ? r.rtl : r.ltr);
  }
}

test('a Hebrew page draws every pair as Hebrew, an English page as LTR', async ({ page }) => {
  expectDrawn(await rows(page, 'rtl', null), 'rtl');
  expectDrawn(await rows(page, 'ltr', null), 'ltr');
});

test('in a direction block the nearest dir decides', async ({ page }) => {
  expectDrawn(await rows(page, 'rtl', 'ltr'), 'ltr');
  expectDrawn(await rows(page, 'ltr', 'rtl'), 'rtl');
});
