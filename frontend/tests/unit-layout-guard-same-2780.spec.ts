import { test, expect, type Page } from '@playwright/test';
import { inPageCheck, type Finding, type GuardArgs } from './layout-guard';
import { inPageCheckBefore } from './helpers/layout-guard-before-2780';

// GATE-SHORTER-2780 (docs/changes/GATE-SHORTER-2780.md): the layout guard reads each fact of an element once instead of once per pair of
// elements. 56 spec files measure with it, so this spec holds the two promises of that change:
//   1. the SAME findings in the SAME order as the version of 2.76.0 (tests/helpers/layout-guard-before-2780.ts), on generated pages full of
//      defects - nested bubbles, shadow roots, slots, scrollers, fixed and absolute layers, open sheets, menus, hidden and skipped parts;
//   2. a selector is tried a few times per element (it was tried again for every pair of a bubble and an element in it).
// The pages are generated from a seed (no Math.random): every run measures the same pages. No product code, no server data.
//   npx playwright test tests/unit-layout-guard-same-2780.spec.ts --project=desktop

const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const VIEWPORTS = [{ width: 390, height: 844 }, { width: 1440, height: 900 }] as const;

/** Runs inside the page: a random page of `size` elements, drawn from `seed`. */
const build = ([seed, size, sheet]: [number, number, boolean]) => {
  let s = seed * 7919 + 17;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000;
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  document.body.innerHTML = '';
  document.documentElement.style.cssText = rnd() < 0.5 ? '--sw-touch-desktop: 32px' : '';
  document.body.style.cssText = 'margin:0;font:14px/1.4 sans-serif;position:relative';
  const app = document.createElement('sw-app');
  const root = app.attachShadow({ mode: 'open' });
  const main = document.createElement('main');
  main.style.cssText = `display:block;width:${pick(['100%', '320px', '900px'])};overflow-x:${pick(['visible', 'hidden', 'auto'])}`;
  root.append(main);
  document.body.append(app);
  const tags = ['div', 'div', 'div', 'span', 'button', 'a', 'input', 'sw-pill', 'sw-card', 'sw-icon', 'section'];
  const classes = ['', '', '', 'btn', 'chip', 'card', 'row', 'seg', 'tree-row', 'sheet', 'pop', 'menu', 'sr', 'grab', 'float', 'big', 'x', 'custom', 'nomeasure', 'scope'];
  const spots: (Element | ShadowRoot)[] = [main, main];
  for (let i = 0; i < size; i++) {
    const el = document.createElement(pick(tags)) as HTMLElement;
    const c = pick(classes);
    if (c) el.className = c;
    if (el.localName === 'a') el.setAttribute('href', '#x');
    if (rnd() < 0.05) el.setAttribute('role', pick(['menu', 'button', 'switch', 'slider']));
    if (rnd() < 0.03) el.setAttribute('aria-hidden', 'true');
    if (rnd() < 0.03) el.setAttribute('inert', '');
    if (rnd() < 0.05) el.setAttribute('tabindex', pick(['0', '-1']));
    if (rnd() < 0.03 && el instanceof HTMLButtonElement) el.disabled = true;
    const pos = rnd();
    el.style.cssText = [
      `display:${pick(['block', 'inline-block', 'flex', 'inline-block', rnd() < 0.05 ? 'none' : 'block'])}`,
      rnd() < 0.7 ? `width:${Math.round(12 + rnd() * 420)}px` : '',
      rnd() < 0.7 ? `height:${Math.round(10 + rnd() * 160)}px` : '',
      rnd() < 0.4 ? `overflow:${pick(['hidden', 'auto', 'visible', 'clip', 'scroll'])}` : '',
      rnd() < 0.3 ? `border-radius:${Math.round(rnd() * 40)}px` : '',
      rnd() < 0.2 ? `margin:${Math.round(rnd() * 40 - 20)}px` : '',
      rnd() < 0.1 ? 'text-overflow:ellipsis;white-space:nowrap' : '',
      rnd() < 0.04 ? 'opacity:0' : '',
      pos < 0.1 ? `position:absolute;left:${Math.round(rnd() * 500 - 40)}px;top:${Math.round(rnd() * 500 - 40)}px` : pos < 0.14 ? `position:fixed;left:${Math.round(rnd() * 300)}px;top:${Math.round(rnd() * 600)}px` : pos < 0.17 ? 'position:sticky;top:0' : pos < 0.4 ? 'position:relative' : '',
    ].filter(Boolean).join(';');
    if (rnd() < 0.6) el.append(document.createTextNode(pick(['טקסט קצר', 'a longer line of words that does not fit in a small box', 'OK', 'שורה ארוכה של מילים שלא נכנסת לקופסה קטנה', '12'])));
    pick(spots).append(el);
    if (el.localName !== 'input' && rnd() < 0.75) spots.push(el);
    if (/^(sw-|div|section|span)/.test(el.localName) && el.localName !== 'sw-icon' && rnd() < 0.15) {
      const shadow = el.attachShadow({ mode: 'open' });
      const inner = document.createElement('div');
      inner.className = pick(classes);
      inner.style.cssText = `overflow:${pick(['visible', 'hidden', 'auto'])};border-radius:${Math.round(rnd() * 24)}px;position:${pick(['static', 'relative'])}`;
      if (rnd() < 0.7) inner.append(document.createElement('slot'));
      shadow.append(inner);
      spots.push(inner);
    }
  }
  if (sheet) {
    const sh = document.createElement('sw-sheet');
    sh.setAttribute('open', '');
    const sr = sh.attachShadow({ mode: 'open' });
    sr.innerHTML = '<div class="sheet" style="position:fixed;inset:80px 20px 20px 20px;border-radius:24px"><div class="body" style="width:260px;overflow:auto"><slot></slot></div></div>';
    sh.innerHTML = '<button class="btn" style="width:30px;height:30px">ok</button><div class="card" style="width:120px"><span style="display:block;width:400px">a line that leaves its card</span></div>';
    main.append(sh);
  }
};

const ARGS: GuardArgs[] = [
  { ctx: 'plain' },
  { ctx: 'own', bubble: '.card, .row, .custom', skip: '.nomeasure', roots: ['main'], targetSkip: '.seg' },
  { ctx: 'within', bubble: '.card', within: '.scope, .card' },
];

async function both(page: Page, args: GuardArgs): Promise<{ now: Finding[]; before: Finding[] }> {
  return { now: await page.evaluate(inPageCheck, args), before: await page.evaluate(inPageCheckBefore, args) };
}

test.describe('the layout guard answers as it did before it became faster', () => {
  test.beforeEach(({}, info) => {
    test.skip(/tablet|mobile/.test(info.project.name), 'the page sizes are set here: one project is enough');
  });

  test('the same findings in the same order on generated pages, with and without an open sheet', async ({ page }) => {
    test.setTimeout(180_000);
    const seen: Record<string, number> = {};
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      for (const seed of SEEDS) {
        await page.evaluate(build, [seed, 40 + seed * 12, seed % 4 === 0] as [number, number, boolean]);
        for (const args of ARGS) {
          const { now, before } = await both(page, args);
          expect(now, `seed ${seed} at ${viewport.width}, ${args.ctx}`).toEqual(before);
          for (const f of before) seen[f.cls] = (seen[f.cls] ?? 0) + 1;
        }
      }
    }
    console.log('layout guard, findings compared:', JSON.stringify(seen));
    for (const cls of ['escape', 'overflow', 'floating', 'clipped', 'target']) expect(seen[cls] ?? 0, `the pages hold findings of the class ${cls}`).toBeGreaterThan(20);
  });

  test('a selector is tried a few times per element, not again for every pair of elements', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS[1]);
    const cost: Record<number, number> = {};
    for (const size of [200, 800]) {
      await page.evaluate(build, [5, size, false] as [number, number, boolean]);
      await page.evaluate(() => {
        const w = window as unknown as { __matches: number; __real?: typeof Element.prototype.matches };
        w.__real ??= Element.prototype.matches;
        w.__matches = 0;
        const real = w.__real;
        Element.prototype.matches = function (this: Element, sel: string) {
          w.__matches += 1;
          return real.call(this, sel);
        };
      });
      await page.evaluate(inPageCheck, ARGS[1]);
      cost[size] = await page.evaluate(() => {
        const w = window as unknown as { __matches: number; __real: typeof Element.prototype.matches };
        Element.prototype.matches = w.__real;
        return Math.round(w.__matches / document.querySelector('sw-app')!.shadowRoot!.querySelectorAll('*').length);
      });
    }
    console.log('layout guard, selector matches per element:', JSON.stringify(cost));
    expect(cost[200]).toBeLessThanOrEqual(20);
    expect(cost[800]).toBeLessThanOrEqual(20);
  });
});
