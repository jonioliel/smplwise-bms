import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { cut } from './helpers/diagram-all';

// METERS-DIAGRAM-ALL-2830: pictures of the whole tree in the product's own page, on the invented buildings of the development server, at the three sizes and on
// a low screen of 1366x768; "before" is the diagram of one board, which is what there was.
//   SW_EVIDENCE=1 SW_SHOTS=<folder> SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-diagram-all-2830.spec.ts --workers=1
const OUT = process.env.SW_SHOTS ?? '';
test.skip(process.env.SW_EVIDENCE !== '1' || !OUT, 'pictures only on request');
test.setTimeout(240_000); // a dev server's first load on a busy PC
test.use({ launchOptions: { args: ['--disable-gpu', '--disable-gpu-rasterization', '--disable-partial-raster'] } });

type Size = 'desktop' | 'low' | 'tablet' | 'mobile';
interface Shot { name: string; data: string; q?: string; en?: boolean; dark?: boolean; only?: Size[]; act?: (page: Page) => Promise<void> }
const SHOTS: readonly Shot[] = [
  { name: 'before', data: 'tower', q: '&tree=one' },
  { name: 'after', data: 'tower' },
  { name: 'after-en', data: 'tower', en: true },
  { name: 'after-dark', data: 'tower', dark: true },
  { name: 'operator', data: 'tower', q: '&perm=view&tree=whole', only: ['desktop', 'mobile'] },
  { name: 'computed', data: 'states' },
  { name: 'computed-en-dark', data: 'states', en: true, dark: true },
  { name: 'computed-folded', data: 'deepstates', only: ['desktop', 'low', 'tablet'] },
  { name: 'loose', data: 'tower', only: ['tablet'], act: (page) => page.locator('mc-whole [data-list]').click() },
  { name: 'loose', data: 'tower', q: '&open=_loose', only: ['mobile'] },
  { name: 'floor-silent', data: 'tower', q: '&open=fl2', only: ['mobile'] },
  { name: 'floor', data: 'tower', q: '&open=fl3', only: ['mobile'] },
  { name: 'floor-en-dark', data: 'tower', q: '&open=fl3', en: true, dark: true, only: ['mobile'] },
  { name: 'keyboard', data: 'tower', only: ['desktop'], act: async (page) => {
    await page.locator('mc-whole [data-board="fl1"] > .hd .nm').focus();
    await page.keyboard.press('ArrowDown');
  } },
  { name: '300', data: 'tower300' },
  { name: '300-page-2', data: 'tower300', q: '&page=2', only: ['desktop', 'low', 'tablet'] },
  { name: '300-floor', data: 'tower300', q: '&open=fl2', only: ['mobile'] },
  { name: 'crowd', data: 'crowd' },
  { name: 'crowd-list', data: 'crowd', only: ['desktop', 'low'], act: (page) => page.locator('mc-whole [data-more]').click() },
  { name: 'six-levels', data: 'deep' },
  { name: 'six-levels-open', data: 'deep', q: '&open=k2', only: ['mobile'] },
  { name: 'fourteen-levels', data: 'deeper' },
  { name: 'three-transformers', data: 'mains' },
  { name: 'long-names', data: 'names' },
  { name: 'nothing-placed', data: 'unplaced' },
  { name: 'no-meters', data: 'none', only: ['desktop', 'mobile'] },
];
for (const s of SHOTS) {
  for (const low of [false, true]) {
    test(`${s.name}${s.q ?? ''}${low ? ' 1366x768' : ''}`, async ({ page }, info) => {
      const size = (low ? 'low' : info.project.name) as Size;
      test.skip((low && info.project.name !== 'desktop') || (!!s.only && !s.only.includes(size)), 'another size shows it');
      if (low) await page.setViewportSize({ width: 1366, height: 768 });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      if (s.en) await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank keeps nothing */ } });
      await gotoApp(page, `/?mockup=meters&data=${s.data}&design=a&skin=classic&scheme=${s.dark ? 'dark' : 'light'}#/infra/electricity/control?view=diagram${s.q ?? ''}`);
      await page.locator('sw-app elec-control-page[data-mc-ready]').first().waitFor();
      await s.act?.(page);
      mkdirSync(OUT, { recursive: true });
      await page.waitForTimeout(1500);
      await page.screenshot({ animations: 'disabled' });
      await page.screenshot({ animations: 'disabled', path: path.join(OUT, `${s.name}-${size === 'mobile' ? 'phone' : size}.png`) });
      expect.soft(errors).toEqual([]);
      if (s.name === 'before') return;
      expect.soft(await cut(page)).toEqual([]);
      if (s.name.startsWith('after') && size !== 'mobile') expect.soft(await page.locator('mc-whole .hd .nm').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)), 'the names of the boards are whole').toEqual([]);
    });
  }
}
/** The windows between the three sizes: a browser with its bars on a 768 screen, a small tablet, and a phone on its side. */
for (const [width, height] of [[1366, 650], [1024, 600], [844, 390]] as const) {
  for (const [name, words] of [['window', ''], ['window-floor', '&open=fl3']] as const) {
    test(`${name} ${width}x${height}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'one browser is enough');
      await page.setViewportSize({ width, height });
      await gotoApp(page, `/?mockup=meters&data=tower&design=a&skin=classic&scheme=light#/infra/electricity/control?view=diagram${words}`);
      await page.locator('sw-app elec-control-page[data-mc-ready]').first().waitFor();
      mkdirSync(OUT, { recursive: true });
      await page.waitForTimeout(1500);
      await page.screenshot({ animations: 'disabled', path: path.join(OUT, `${name}-${width}x${height}.png`) });
    });
  }
}
