/**
 * METER-NOW-FIT-2790: every value of a meter can be read on its first screen - with an alert over it, and in both languages (the invented
 * building as it is, no extreme data).
 * `@unit-page-spec`: it runs against the development server (a build has no invented building, and every test here is skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test -c playwright.unit.config.ts tests/unit-meter-now-fit-2790.spec.ts
 */
import { expect, test } from '@playwright/test';

for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080], [1024, 768], [768, 1024], [390, 844], [360, 740]] as const) {
  for (const lang of ['he', 'en']) {
    test(`the values of a meter with an alert, and of one without, are whole: ${width}x${height}, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((l) => localStorage.setItem('sw.ui.lang', l), lang);
      for (const meter of ['sh2', 'sh3']) {
        await page.goto(`/?mockup=meters#/infra/electricity/control?meter=${meter}`);
        await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
        test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
        // the mark of the mockup takes a line of its own on a phone, and no real page has it
        await page.locator('[data-mockup]').evaluate((e) => ((e as HTMLElement).style.display = 'none'));
        const card = page.locator('mc-meter-now .mxs');
        await expect(card.locator('.whole b').last()).toHaveText(/\d/, { timeout: 30_000 });
        const wrong = () => card.evaluate((e) => {
          const box = e.getBoundingClientRect();
          const root = e.getRootNode() as ShadowRoot;
          const words = [...e.querySelectorAll('*')].flatMap((x) => [...x.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()).flatMap((n) => {
            const r = document.createRange();
            r.selectNodeContents(n);
            return [...r.getClientRects()].filter((k) => k.width > 1).map((k) => ({ t: n.textContent?.trim() ?? '', n, x: k.left, r: k.right, y: k.top, b: k.bottom }));
          }));
          const out: string[] = [];
          for (const w of words) {
            if (w.b > box.bottom - 2 || w.y < box.top || w.x < box.left || w.r > box.right) out.push(`"${w.t}" leaves the card`);
            else if (!e.contains(root.elementFromPoint((w.x + w.r) / 2, (w.y + w.b) / 2))) out.push(`"${w.t}" is covered`);
          }
          words.forEach((a, i) => words.slice(i + 1).forEach((c) => {
            if (a.n !== c.n && Math.min(a.r, c.r) - Math.max(a.x, c.x) > 2 && Math.min(a.b, c.b) - Math.max(a.y, c.y) > 6) out.push(`"${a.t}" and "${c.t}" lie on each other`);
          }));
          const page = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
          if (page && page.scrollHeight > page.clientHeight + 1) out.push(`the page scrolls: ${page.scrollHeight} in ${page.clientHeight}`);
          return out;
        });
        await expect.poll(wrong, `${meter}, the values by phase`).toEqual([]);
      }
    });
  }
}
