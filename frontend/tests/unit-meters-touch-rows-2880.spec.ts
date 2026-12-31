/**
 * SMALL-LEFTOVERS-2880: on a wide touch screen (1024 by 768, 1180 by 820, 1366 by 1024) the buttons that turn a page are 44 px high, and the table of meter control still
 * draws whole rows only, whatever look the tab rows have.
 * `@unit-page-spec`: it runs against the development server:
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-touch-rows-2880.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const SIZES = [[1024, 768], [1180, 820], [1366, 1024]] as const;
const styled = (style: string) => ({ 'ui.tabs': Object.fromEntries(['infra.electricity', 'infra.electricity.control', 'infra.electricity.meter'].map((id) => [id, { order: [], hidden: [], style }])) });
const LOOKS: Record<string, Record<string, unknown>> = {
  pill: styled('pill'), underline: styled('underline'), hybrid: { 'ui.tabs_mode': 'hybrid' }, menu: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'auto' }, capsule: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule', 'ui.dd_size': 'lg' },
};

async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || (e.shadowRoot && busy(e.shadowRoot)));
    return !busy(document);
  }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(500);
}

/** The rows of the table (the tiles, when all the meters are shown at once) that are not whole in the box that cuts them, and whether that box can be turned. */
const rows = (page: Page): Promise<{ drawn: number; cut: string[]; pager: number }> =>
  page.locator('mc-overview').evaluate((el) => {
    const root = el.shadowRoot as ShadowRoot;
    const all = [...(root.querySelector('sw-table')?.shadowRoot?.querySelectorAll('tbody tr') ?? root.querySelectorAll('[data-mc-tiles] > *'))];
    const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? (e.getRootNode() instanceof ShadowRoot ? (e.getRootNode() as ShadowRoot).host : null);
    const cut = all.flatMap((r) => {
      const b = r.getBoundingClientRect();
      for (let p = up(r); p; p = up(p)) {
        if (getComputedStyle(p).overflowY === 'visible') continue;
        const c = p.getBoundingClientRect();
        if (b.bottom > c.bottom + 1 || b.top < c.top - 1) return [`${(r.textContent ?? '').trim().slice(0, 24)}: ${Math.round(b.bottom - c.bottom)} px under ${p.localName}.${p.className}`];
      }
      return [];
    });
    return { drawn: all.length, cut, pager: Math.round(root.querySelector('sw-pager')?.shadowRoot?.querySelector('button')?.getBoundingClientRect().height ?? 0) };
  });

for (const lang of ['he', 'en']) {
  for (const [w, h] of SIZES) {
    test(`every row of the table is whole on a touch screen: ${lang} ${w}x${h}`, async ({ page }) => {
      test.setTimeout(300_000);
      await page.setViewportSize({ width: w, height: h });
      await page.addInitScript((l) => {
        performance.setResourceTimingBufferSize(5000);
        localStorage.setItem('sw.ui.lang', l);
      }, lang);
      await page.goto('/?mockup=meters&data=extreme&scheme=light#/infra/electricity/control?view=overview');
      await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
      test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
      await page.locator('[data-mockup]').evaluate((e) => ((e as HTMLElement).style.display = 'none'));
      await settled(page);
      const bad: Record<string, unknown> = {};
      for (const [look, set] of Object.entries(LOOKS)) {
        await page.evaluate(async (s) => {
          const at = (f: string) => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).pathname === f).pop() ?? f;
          const [nav, mode] = await Promise.all([import(/* @vite-ignore */ at('/src/shell/nav.ts')), import(/* @vite-ignore */ at('/src/shell/tabs-mode.ts'))]);
          nav.applyTabsConfig(s);
          mode.setInstallationTabsMode(s);
        }, set);
        for (const words of ['view=overview', 'view=overview&page=2', 'view=overview&dense=1']) {
          await page.evaluate((x) => void (location.hash = `#/infra/electricity/control?${x}`), words);
          await settled(page);
          const got = await rows(page);
          if (!got.drawn || got.cut.length) bad[`${look} ${words}`] = got;
        }
      }
      expect(bad).toEqual({});
    });
  }
}
