/**
 * METERS-TABLE-FIT-2820: the table of the meters page is never wider than its card, so nothing on the page scrolls sideways.
 * `@unit-page-spec`: it runs against the development server with the invented building (a build has none, and every test here is skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-table-fit-2820.spec.ts
 */
import { expect, test } from '@playwright/test';

const WIDTHS = [900, 960, 1024, 1099, 1100, 1180, 1280, 1366, 1440];

for (const lang of ['he', 'en'] as const) for (const names of ['', '&data=worst']) {
  test(`the meters table fits its card at every width, ${lang}${names ? ', the longest names' : ''}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.addInitScript((l) => {
      if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l);
    }, lang);
    await page.goto(`/?mockup=meters&virtual=some${names}#/infra/electricity/meters`);
    await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
    test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
    const table = page.locator('sw-table[data-meters-table]');
    // the mark of an alert joins the rows a moment after them, and it is the widest thing in its column
    await expect(table.locator('[data-meter-alert]').first()).toBeAttached({ timeout: 60_000 });
    const wide: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 768 });
      await page.waitForTimeout(400);
      const got = await table.evaluate((el) => {
        const root = el.shadowRoot!;
        const name = root.querySelector<HTMLElement>('td.k-truncate .trunc')!;
        return { over: el.scrollWidth - el.clientWidth, name: Math.round(name.getBoundingClientRect().width), heads: [...root.querySelectorAll('th')].map((x) => Math.round(x.getBoundingClientRect().width)),
          // the place of a virtual meter (the first rows) and of a usual one: in a column of its own, or below 1024 px under the name
          places: [...root.querySelectorAll<HTMLElement>('tbody tr[data-meter]')].map((tr) => tr.querySelector<HTMLElement>('[data-meter-place]')).map((x) => (x ? { cut: x.scrollWidth - x.clientWidth, under: !!x.closest('td.k-truncate'), wide: Math.round(x.getBoundingClientRect().width), words: x.textContent!.trim() } : null)),
          rows: Math.max(...[...root.querySelectorAll<HTMLElement>('tbody tr[data-meter]')].map((x) => x.offsetHeight)) };
      });
      const { places, ...sizes } = got;
      test.info().annotations.push({ type: String(width), description: JSON.stringify(sizes) });
      const lost = places.filter((p) => !p || !p.words || !p.wide || p.under !== width < 1024);
      if (lost.length) wide.push(`${width}: ${lost.length} of ${places.length} places are not where they belong`);
      // a line under the name ends with an ellipsis; in the column a word that is too long breaks, and is never cut without a sign
      const cut = places.filter((p) => p && !p.under && p.cut > 1);
      if (cut.length) wide.push(`${width}: ${cut.length} places are cut in the middle of a word`);
      if (process.env.SW_FIT_OUT) {
        console.log('FIT', lang, names, width, JSON.stringify(sizes));
        await page.screenshot({ path: `${process.env.SW_FIT_OUT}/${lang}${names ? '-worst' : ''}-${width}.png` });
      }
      if (got.over > 1) wide.push(`${width}: ${got.over} px too wide`);
      if (got.name < 100) wide.push(`${width}: ${got.name} px are left for the name`);
    }
    expect(wide).toEqual([]);
  });
}

for (const lang of ['he', 'en'] as const) {
  test(`below 1024 px a virtual meter that a new meter fits says so, and its place stands under it, ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 768 });
    await page.addInitScript((l) => {
      if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l);
    }, lang);
    await page.goto('/?mockup=meters&virtual=new#/infra/electricity/meters');
    await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
    test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
    const row = page.locator('sw-table[data-meters-table] tbody tr[data-meter]').filter({ has: page.locator('[data-virtual-fits]') }).first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    const got = await row.evaluate((tr) => {
      const box = (q: string) => tr.querySelector(q)!.getBoundingClientRect();
      const cell = box('td.k-truncate .trunc');
      const fits = box('[data-virtual-fits]');
      const place = box('[data-meter-place]');
      return { inside: fits.left >= cell.left - 1 && fits.right <= cell.right + 1, below: place.top >= fits.bottom - 2, title: tr.querySelector('td.k-truncate')!.getAttribute('title'), says: tr.querySelector('[data-virtual-fits]')!.textContent!.replace('·', '').trim() };
    });
    expect(got.inside, 'the mark of the new meter is seen whole').toBe(true);
    expect(got.below, 'the place has a line of its own').toBe(true);
    expect(got.title).toContain(got.says);
  });
}
