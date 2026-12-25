import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { EL, noOverflow, open, screen, watchErrors } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-PDF-ENGLISH-2810: the file in English stands beside the download of the bill, for electricity and water, in both languages of the screen and in
// three sizes. Needs the Vite DEV server, as electricity-accounts.spec.ts. Invented bills only.
//   SW_BILLS_OUT=<folder> keeps the pictures; with SW_BILLS_TODAY=1 as well, on the tree of before this row, only the pictures of "today" are taken.
const today = !!process.env.SW_BILLS_TODAY;
const picture = async (page: Page, name: string, project: string) => {
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${today ? 'today' : 'after'}-${name}-${project}.png`) });
};
const english = (page: Page) => page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
const WORDS = { he: ['הורדת PDF', 'PDF באנגלית'], en: ['Download PDF', 'PDF in English'] } as const;

/** Both buttons whole, side by side when there is room, the bill's own file first. */
async function beside(page: Page, lang: 'he' | 'en', project: string) {
  const [bill, translation] = [page.locator('[data-act="pdf"]'), page.locator('[data-act="pdf-en"]')];
  await expect(bill).toHaveText(WORDS[lang][0]);
  await expect(translation).toHaveText(WORDS[lang][1]);
  const [a, b] = [(await bill.boundingBox())!, (await translation.boundingBox())!];
  const width = page.viewportSize()!.width;
  for (const x of [a, b]) expect(x.x >= 0 && x.x + x.width <= width, 'inside the page').toBe(true);
  if (project !== 'mobile') {
    expect(Math.abs(a.y - b.y), 'in one row').toBeLessThan(2);
    expect(lang === 'he' ? b.x + b.width <= a.x : a.x + a.width <= b.x, 'after it, in the direction of the language').toBe(true);
  }
  await noOverflow(page);
}

for (const lang of ['he', 'en'] as const) {
  test(`electricity, ${lang}`, async ({ page }, info) => {
    const errs = watchErrors(page);
    if (lang === 'en') await english(page);
    await open(page, `${EL}/bills/b104`);
    await screen(page, 'bill');
    await picture(page, `electricity-${lang}`, info.project.name);
    test.skip(today, 'only the picture of today');
    await beside(page, lang, info.project.name);
    errs.expectNone();
  });

  test(`water, ${lang}`, async ({ page }, info) => {
    await installWaterMock(page);
    if (lang === 'en') await page.route('**/api/v1/me/prefs', (route) => route.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
    await page.goto(waterUrl('/infra/water/bills/b1'));
    await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 25_000 });
    await picture(page, `water-${lang}`, info.project.name);
    test.skip(today, 'only the picture of today');
    await beside(page, lang, info.project.name);
  });
}
