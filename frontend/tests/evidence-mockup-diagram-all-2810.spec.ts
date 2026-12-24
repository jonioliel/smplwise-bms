import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';

// DIAGRAM-ALL-2810 (MOCKUP): the pictures for the owner, "today" (`?mockup=meters`) beside "after" (`?mockup=meters-all`), of the same invented tower of 118
// meters - and, on the way, what the view promises: every meter is on the screen, nothing is cut, nothing scrolls.
//   SW_EVIDENCE=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-mockup-diagram-all-2810.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'DIAGRAM-ALL-2810');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');
test.setTimeout(240_000); // a dev server's first load on a busy PC
test.use({ launchOptions: { args: ['--disable-gpu', '--disable-gpu-rasterization', '--disable-partial-raster'] } });

const DIAGRAM = '/infra/electricity/control?view=diagram';
type Size = 'desktop' | 'tablet' | 'mobile';
interface Shot { name: string; data: string; q?: string; today?: boolean; lang?: 'en'; dark?: boolean; only?: Size[]; all?: boolean; act?: (page: Page) => Promise<void> }
const SHOTS: readonly Shot[] = [
  { name: 'tower-today', data: 'tower', today: true },
  { name: 'tower', data: 'tower', all: true },
  { name: 'tower-en', data: 'tower', lang: 'en', all: true },
  { name: 'tower-dark', data: 'tower', dark: true, only: ['desktop', 'mobile'] },
  { name: 'tower-one', data: 'tower', q: '&tree=one' },
  { name: 'tower-loose', data: 'tower', only: ['tablet'], act: (page) => page.locator('[data-list]').click() },
  { name: 'tower-loose', data: 'tower', q: '&open=_loose', only: ['mobile'] },
  { name: 'tower-floor', data: 'tower', q: '&open=fl2', only: ['mobile'] },
  { name: 'tower-floor-3', data: 'tower', q: '&open=fl3', only: ['mobile'] },
  { name: 'tower300', data: 'tower300' },
  { name: 'tower300-floor', data: 'tower300', q: '&open=fl2', only: ['mobile'] },
  { name: 'deep', data: 'deep' },
  { name: 'deep-floor', data: 'deep', q: '&open=k2', only: ['mobile'] },
  { name: 'mains', data: 'mains' },
  { name: 'names', data: 'names' },
  { name: 'names-floor', data: 'names', q: '&open=fl2', only: ['mobile'] },
  { name: 'unplaced', data: 'unplaced' },
  { name: 'none', data: 'none' },
];

/** Boxes whose content is larger than they are, through every shadow root (3 to 4 px are a focus ring), and a page that scrolls. */
const cut = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const walk = (root: ParentNode, host: string) => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.shadowRoot) walk(el.shadowRoot, el.localName);
      if (!/^(md-|elec-control)/.test(host) || !el.matches('.top, .stage, .forest, .block, .kids, .cells, .box, .hd, .lf, .n, .rows, .r')) continue;
      const name = `${host} ${el.className} ${el.dataset.board ?? el.dataset.leaf ?? ''}`;
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 4) out.push(`${name}: ${el.scrollHeight - el.clientHeight}px too tall`);
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 4) out.push(`${name}: ${el.scrollWidth - el.clientWidth}px too wide`);
    }
  };
  walk(document, '');
  const main = document.scrollingElement as HTMLElement;
  if (main.scrollWidth > window.innerWidth + 1) out.push(`page: ${main.scrollWidth - window.innerWidth}px too wide`);
  if (main.scrollHeight > window.innerHeight + 1) out.push(`page scrolls: ${main.scrollHeight - window.innerHeight}px`);
  return out;
});
for (const s of SHOTS) {
  test(`${s.name} ${s.q ?? ''}`.trim(), async ({ page }, info) => {
    const size = info.project.name as Size;
    test.skip(!!s.only && !s.only.includes(size), 'another size shows it');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (s.lang) await page.addInitScript((l) => { try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank has no storage */ } }, s.lang);
    await gotoApp(page, `/?mockup=${s.today ? 'meters' : 'meters-all'}&data=${s.data}&design=a&skin=classic&scheme=${s.dark ? 'dark' : 'light'}#${DIAGRAM}${s.q ?? ''}`);
    await page.locator('sw-app elec-control-page[data-mc-ready]').first().waitFor();
    await s.act?.(page);
    mkdirSync(OUT, { recursive: true });
    await page.waitForTimeout(1500);
    await page.screenshot({ animations: 'disabled' });
    await page.screenshot({ animations: 'disabled', path: path.join(OUT, `${s.name}-${size === 'mobile' ? 'phone' : size}.png`) });
    expect.soft(errors).toEqual([]);
    if (s.today) return;
    expect.soft(await cut(page)).toEqual([]);
    // the whole tower on one screen: 89 meters in the tree, and the 29 nobody placed
    if (s.all && size !== 'mobile') {
      const boards = await page.locator('md-diagram .hd').count();
      const leaves = await page.locator('md-diagram .forest [data-leaf]').count();
      expect.soft(boards + leaves).toBe(89);
      expect.soft(await page.locator('md-diagram .hd .nm').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)), 'the names of the boards are whole').toEqual([]);
      await expect.soft(page.locator('md-diagram [data-loose] .n')).toHaveText('29');
    }
    if (s.all && size === 'mobile') expect.soft(await page.locator('md-phone [data-board]').count()).toBe(6);
  });
}
