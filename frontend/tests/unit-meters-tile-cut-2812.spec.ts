/**
 * METERS-TILE-CUT-2812: a number of the meter control page is never cut. A tile that had no room for its number and its unit lost the first digit, and 107,288
 * was read as 7,288. The text of the number itself is measured, against the tile and against everything between them that hides what is outside it. So is the
 * mark of a sum that counts a part of its meters (7/8): without it, it looks like a whole one.
 * `@unit-page-spec`: Needs the Vite DEV server (the gate reads these words; a build has no invented building, and the tests are skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-tile-cut-2812.spec.ts
 * SW_SHOTS=<folder> keeps a picture of every screen, and writes how many pages were measured.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SIZES = { desktop: [1440, 900], tablet: [1024, 768], upright: [768, 1024], phone: [390, 844] } as const;
const SHOTS = process.env.SW_SHOTS;
// a phone has a list in place of the tiles, also when the address asks for tiles
const ITEMS = { tiles: '[data-mc-tiles] a.tile', rows: '[data-mc-rows] a.row' } as const;

/** Every number of the tiles (or of a phone's list) and every mark of a partial sum: its text, and whether all of it is seen. */
const numbers = (page: Page, items: string): Promise<{ text: string; cut: boolean }[]> =>
  page.locator(items).evaluateAll((list) => list.flatMap((item) => {
    const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    const out: { text: string; cut: boolean }[] = [];
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = (n.textContent ?? '').trim();
      if (!n.parentElement?.closest('b.num, .v, .part') || !/^([-−]?\d[\d,.]*|\d+\/\d+)$/.test(text)) continue; // a name, a unit, or a word of a state
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      let cut = r.width < 1;
      for (let e: HTMLElement | null = n.parentElement; e; e = e === item ? null : e.parentElement) {
        if (e !== item && getComputedStyle(e).overflowX === 'visible') continue;
        const box = e.getBoundingClientRect();
        cut ||= r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 2 || r.bottom > box.bottom + 2;
      }
      out.push({ text, cut });
    }
    return out;
  }));

async function settled(page: Page, items: string): Promise<void> {
  await expect(page.locator(items).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await page.waitForTimeout(600); // how many tiles have room is measured after they are drawn
}

for (const size of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
  for (const lang of ['he', 'en'] as const) {
    test(`every number is seen whole: ${size}, ${lang}`, async ({ page }) => {
      test.setTimeout(600_000);
      await page.setViewportSize({ width: SIZES[size][0], height: SIZES[size][1] });
      await page.addInitScript((l) => {
        if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l);
      }, lang);
      await page.goto('/?mockup=meters&data=worst&virtual=some#/infra/electricity/control?dense=1');
      await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
      test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'he' ? 'rtl' : 'ltr');
      const items = ITEMS[size === 'phone' ? 'rows' : 'tiles'];
      const content = async () => (await page.locator(items).allTextContents()).join('|');
      const seen: string[] = [];
      let [before, pages] = ['', 0];
      for (const values of ['power', 'energy', 'phases', 'quality']) {
        // every page: the address asks for the next one until the list stays as it was, which is the last
        for (let at = 1; at < 40; at += 1) {
          await page.evaluate((h) => void (location.hash = h), `#/infra/electricity/control?dense=1&values=${values}&page=${at}`);
          for (let i = 0; i < 12 && (await content()) === before; i += 1) await page.waitForTimeout(250);
          await settled(page, items);
          const now = await content();
          if (at > 1 && now === before) break;
          before = now;
          pages += 1;
          if (SHOTS && at === 1) {
            mkdirSync(SHOTS, { recursive: true });
            await page.screenshot({ path: path.join(SHOTS, `${values}-${size}-${lang}.png`) });
          }
          await expect.poll(async () => (await numbers(page, items)).filter((n) => n.cut).map((n) => n.text), { message: `${values}, page ${at}` }).toEqual([]);
          seen.push(...(await numbers(page, items)).map((n) => n.text));
        }
      }
      if (SHOTS) appendFileSync(path.join(SHOTS, 'pages.txt'), `${size} ${lang}: ${pages} pages, ${seen.length} numbers\n`);
      // the two numbers that were cut are really among those that were measured
      expect(seen.filter((t) => /^\d{3},\d{3}$/.test(t)), 'a number of six digits').not.toEqual([]);
      expect(seen, 'a load of 112.5').toContain('112.5');
      if (size !== 'phone') expect(seen.filter((t) => t.includes('/')), 'how many meters of a sum were counted').not.toEqual([]);
    });
  }
}
