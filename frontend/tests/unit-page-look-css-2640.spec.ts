import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { leavesNoGlobals } from './helpers/page-globals';

// SW-TOGGLE-LTR-2640 (theme / skin rules): the calendars' dark hues, sw-plan-3d's chip fields and sw-wall's bubble corners were keyed
// on :host-context(html[data-theme / data-skin ...]) - Chromium only; Safari and Firefox drop the rule. They now key on the host's
// data-page-theme / data-page-skin, which PageLookController copies from <html> (its own node test: unit-page-look-2640.spec.ts).
//
// Each rule is read from the REAL source and adopted in a test shadow root inside the app (its tokens, demo mode), for every scheme x
// skin the page can carry. Four sheets per case: the base alone (off), the base + the old :host-context rule (verbatim from e7a97b509),
// the base + the rule as shipped (the host carrying the mirror, as the controller sets it) and the base + the rule on :host alone
// when the old condition holds (expected). The shipped rule must draw the expected value everywhere; in an engine that has
// :host-context() (Chromium) the old rule must draw exactly the same - Chrome unchanged; elsewhere the old rule draws nothing (the
// bug). A page spec (the built app or the Vite dev server):
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5173/ npx playwright test -c playwright.unit.config.ts tests/unit-page-look-css-2640.spec.ts --workers=1

type Theme = 'light' | 'dark';
type Rule = {
  id: string;
  file: string;
  /** the start of the shipped rule in the source (unique) */
  head: string;
  /** the selector list as it was before (e7a97b509) */
  old: string;
  /** the start of a base rule in the source (unique), adopted first */
  base?: string;
  html: string;
  /** the element read (':host' = the test host) */
  target: string;
  props: string[];
  on: (theme: Theme, skin: string) => boolean;
};

const RULES: Rule[] = [
  {
    id: 'calendars: the dark hues',
    file: 'calendars/styles.ts',
    head: ":host([data-page-theme='dark']) {",
    old: ":host-context(html[data-theme='dark'])",
    base: ':host {\n    /* taste-skill-ignore',
    html: '<i></i>',
    target: ':host',
    props: ['--cal-blue', '--cal-slate', '--ev-fill', '--ev-ink'],
    on: (t) => t === 'dark',
  },
  {
    id: 'sw-plan-3d: the dark chip field',
    file: 'map/sw-plan-3d.ts',
    head: ":host([data-page-theme='dark']) .bar {",
    old: ":host-context(html[data-theme='dark']) .bar",
    html: '<div class="bar"></div>',
    target: '.bar',
    props: ['--sw-accent-soft'],
    on: (t) => t === 'dark',
  },
  {
    id: 'sw-plan-3d: the light chip field outside classic / infra',
    file: 'map/sw-plan-3d.ts',
    head: ":host(:not([data-page-theme='dark']):not([data-page-skin='classic']):not([data-page-skin='infra'])) .bar {",
    old: ":host-context(html:not([data-theme='dark']):not([data-skin='classic']):not([data-skin='infra'])) .bar",
    html: '<div class="bar"></div>',
    target: '.bar',
    props: ['--sw-accent-soft'],
    on: (t, s) => t !== 'dark' && s !== 'classic' && s !== 'infra',
  },
  {
    id: 'sw-plan-3d: the tesla alpha',
    file: 'map/sw-plan-3d.ts',
    head: ":host([data-page-skin='tesla']) .bar {",
    old: ":host-context(html[data-skin='tesla']) .bar",
    html: '<div class="bar"></div>',
    target: '.bar',
    props: ['--p3d-soft-alpha'],
    on: (_t, s) => s === 'tesla',
  },
  {
    id: 'sw-plan-3d: the crystal / soft alpha',
    file: 'map/sw-plan-3d.ts',
    head: ":host([data-page-skin='crystal']) .bar,",
    old: ":host-context(html[data-skin='crystal']) .bar, :host-context(html[data-skin='soft']) .bar",
    html: '<div class="bar"></div>',
    target: '.bar',
    props: ['--p3d-soft-alpha'],
    on: (_t, s) => s === 'crystal' || s === 'soft',
  },
  {
    id: 'sw-wall: the bubble strip',
    file: 'wall/sw-wall.ts',
    head: ":host([data-page-skin='bubble']) .strip,",
    old: ":host-context(html[data-skin='bubble']) .strip, :host-context(html[data-skin='bubble']) .panel",
    base: '.strip {\n      display: flex;',
    html: '<div class="strip"></div>',
    target: '.strip',
    props: ['border-top-left-radius'],
    on: (_t, s) => s === 'bubble',
  },
  {
    id: 'sw-wall: the bubble panel',
    file: 'wall/sw-wall.ts',
    head: ":host([data-page-skin='bubble']) .strip,",
    old: ":host-context(html[data-skin='bubble']) .strip, :host-context(html[data-skin='bubble']) .panel",
    html: '<div class="panel"></div>',
    target: '.panel',
    props: ['border-top-left-radius'],
    on: (_t, s) => s === 'bubble',
  },
];

const THEMES: Theme[] = ['light', 'dark'];
const SKINS = ['classic', 'infra', 'domus', 'tesla', 'crystal', 'soft', 'bubble'];

/** The rule block that starts at `head` (exactly once in the file), as plain CSS. */
function blockAt(src: string, head: string, file: string): { selectors: string; body: string } {
  const at = src.indexOf(head);
  if (at < 0 || src.indexOf(head, at + 1) >= 0) throw new Error(`${file}: "${head}" must be found exactly once`);
  const open = src.indexOf('{', at);
  const close = src.indexOf('}', open);
  const block = src.slice(at, close + 1);
  if (/\$\{|\\|`/.test(block)) throw new Error(`${file}: not plain CSS: ${block}`);
  return { selectors: src.slice(at, open).trim(), body: src.slice(open, close + 1) };
}

const SRC = new URL('../src/', import.meta.url);
const CASES = RULES.map((r) => {
  const src = readFileSync(fileURLToPath(new URL(r.file, SRC)), 'utf8');
  const rule = blockAt(src, r.head, r.file);
  const base = r.base ? blockAt(src, r.base, r.file) : null;
  const baseCss = base ? `${base.selectors} ${base.body}` : '';
  // every host part of the shipped selectors (`:host([...])`, `:host(:not(...)...)`) on the plain host
  const forced = rule.selectors.replace(/:host\((?:[^()]|\([^()]*\))*\)/g, ':host');
  return {
    id: r.id,
    html: r.html,
    target: r.target,
    props: r.props,
    shippedSelectors: rule.selectors,
    off: baseCss,
    old: `${baseCss}\n${r.old} ${rule.body}`,
    shipped: `${baseCss}\n${rule.selectors} ${rule.body}`,
    forced: `${baseCss}\n${forced} ${rule.body}`,
    on: Object.fromEntries(THEMES.flatMap((t) => SKINS.map((s) => [`${t}/${s}`, r.on(t, s)]))) as Record<string, boolean>,
  };
});
type Case = (typeof CASES)[number];
type Values = Record<string, string>;
type Row = { id: string; state: string; on: boolean; off: Values; old: Values; shipped: Values; expected: Values };

/** Every case under one scheme / skin of the page. */
async function measure({ cases, theme, skin }: { cases: Case[]; theme: Theme; skin: string }): Promise<{ hostContext: boolean; rows: Row[] }> {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-skin', skin);
  document.getElementById('look2640')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'look2640';
  document.body.append(wrap);
  const mount = (c: Case, cssText: string, mirror: boolean) => {
    const host = document.createElement('div');
    if (mirror) {
      // what PageLookController does
      host.setAttribute('data-page-theme', root.getAttribute('data-theme') ?? '');
      host.setAttribute('data-page-skin', root.getAttribute('data-skin') ?? '');
    }
    wrap.append(host);
    const sr = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(cssText);
    sr.adoptedStyleSheets = [sheet];
    sr.innerHTML = c.html;
    const el = c.target === ':host' ? host : sr.querySelector(c.target);
    if (!el) throw new Error(`${c.id}: no ${c.target}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries(c.props.map((p) => [p, cs.getPropertyValue(p).trim()]));
  };
  const state = `${theme}/${skin}`;
  const rows = cases.map((c) => {
    const on = c.on[state];
    return {
      id: c.id,
      state,
      on,
      off: mount(c, c.off, false),
      old: mount(c, c.old, false),
      shipped: mount(c, c.shipped, true),
      expected: mount(c, on ? c.forced : c.off, false),
    };
  });
  wrap.remove();
  const css = (globalThis as unknown as { CSS?: { supports?: (s: string) => boolean } }).CSS;
  return { hostContext: !!css?.supports?.('selector(:host-context(*))'), rows };
}

async function measureAll(page: Page) {
  const out: { hostContext: boolean; rows: Row[] }[] = [];
  for (const theme of THEMES) for (const skin of SKINS) out.push(await page.evaluate(measure, { cases: CASES, theme, skin }));
  return { hostContext: out[0].hostContext, rows: out.flatMap((o) => o.rows) };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?skin=classic');
  await page.waitForFunction(() => !!customElements.get('sw-toggle'), undefined, { timeout: 60_000 });
});

test('the rules are read from the source: seven cases, no :host-context() left in them', () => {
  expect(CASES).toHaveLength(7);
  for (const c of CASES) {
    expect(c.shippedSelectors, c.id).not.toContain(':host-context(');
    expect(c.shippedSelectors, c.id).toMatch(/^:host\(/);
  }
});

test('every scheme and skin: the shipped rule draws what the old condition asked for; Chromium draws the old rule the same', async ({ page, browserName }) => {
  const { hostContext, rows } = await measureAll(page);
  expect(rows).toHaveLength(7 * THEMES.length * SKINS.length);
  if (browserName === 'chromium') expect(hostContext, 'Chromium knows :host-context()').toBe(true);
  for (const id of new Set(rows.map((r) => r.id))) {
    const mine = rows.filter((r) => r.id === id);
    expect(mine.some((r) => r.on), `${id}: some state turns the rule on`).toBe(true);
    expect(mine.some((r) => !r.on), `${id}: some state leaves it off`).toBe(true);
    for (const r of mine) {
      const at = `${r.id} @ ${r.state}`;
      if (r.on) expect(r.expected, `${at}: the rule changes something`).not.toEqual(r.off);
      expect(r.shipped, `${at}: shipped`).toEqual(r.expected);
      if (hostContext) expect(r.old, `${at}: the old rule (Chromium)`).toEqual(r.shipped);
      else expect(r.old, `${at}: the old rule is dropped here`).toEqual(r.off);
    }
  }
});

test('the controller itself in this engine: <html> changes reach a connected host, not a disconnected one (Vite dev server only)', async ({ page }) => {
  const r = await page.evaluate(async () => {
    type Ctl = { hostConnected(): void; hostDisconnected(): void };
    const url = '/src/design/page-look.ts';
    let mod: { PageLookController: new (h: HTMLElement & { addController(c: Ctl): void }) => Ctl };
    try {
      mod = await import(/* @vite-ignore */ url);
    } catch {
      return null; // the built app does not serve the source
    }
    const root = document.documentElement;
    const keep = { theme: root.getAttribute('data-theme'), skin: root.getAttribute('data-skin') };
    const ctls: Ctl[] = [];
    const host = Object.assign(document.createElement('div'), { addController: (c: Ctl) => ctls.push(c) });
    new mod.PageLookController(host);
    document.body.append(host);
    ctls.forEach((c) => c.hostConnected());
    const at = () => ({ theme: host.getAttribute('data-page-theme'), skin: host.getAttribute('data-page-skin') });
    const tick = () => new Promise((done) => setTimeout(done, 0));
    const first = at();
    root.setAttribute('data-theme', keep.theme === 'dark' ? 'light' : 'dark');
    root.setAttribute('data-skin', 'bubble');
    await tick();
    const changed = at();
    const wanted = { theme: root.getAttribute('data-theme'), skin: 'bubble' };
    ctls.forEach((c) => c.hostDisconnected());
    root.setAttribute('data-skin', 'tesla');
    await tick();
    const gone = at();
    host.remove();
    if (keep.theme === null) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', keep.theme);
    if (keep.skin === null) root.removeAttribute('data-skin');
    else root.setAttribute('data-skin', keep.skin);
    return { keep, first, changed, wanted, gone };
  });
  test.skip(r === null, 'the built app does not serve src/design/page-look.ts');
  if (!r) return;
  expect(r.first).toEqual(r.keep);
  expect(r.changed).toEqual(r.wanted);
  expect(r.gone).toEqual(r.wanted);
});

leavesNoGlobals();
