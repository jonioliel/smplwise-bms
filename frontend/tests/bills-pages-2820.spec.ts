import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { EL, open, screen } from './electricity-ui';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// WATER-BILLS-200-2820: the screens read the first 200 water bills (500 of electricity) and counted them themselves. Every number is of the server, and
// the list goes on page by page. All is invented: 5 water bills and 230 older ones, of which 77 are drafts and 153 were sent and are late.
//   SHOTS=<folder> npx playwright test tests/bills-pages-2820.spec.ts
const OLDER = 230;
const rows = (page: Page) => page.locator('[data-bill-row]:visible');
const at = (page: Page) => page.locator('[data-bill-pager] [data-pager-at]');
const numbers = async (page: Page) => (await rows(page).allInnerTexts()).flatMap((text) => text.match(/OLD-\d+/) ?? []);
async function shot(page: Page, info: TestInfo, name: string) {
  if (!process.env.SHOTS) return;
  await settle(page);
  await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-${info.project.name}.png`) });
}
async function water(page: Page, scheme: 'light' | 'dark' = 'light') {
  await installWaterMock(page, { olderBills: OLDER });
  await page.goto(waterUrl('/infra/water/bills', 'classic', scheme));
  await expect(rows(page).first()).toBeVisible({ timeout: 20_000 });
}
/** Turns to the last page and gives back how many rows were seen on the way. */
async function turnAll(page: Page): Promise<number> {
  let seen = await rows(page).count();
  const pages = Number((await at(page).innerText()).split('/')[1]);
  for (let n = 2; n <= pages; n++) {
    await page.locator('[data-bill-pager] [data-pager-next]').click();
    await expect(at(page)).toHaveText(`${n} / ${pages}`);
    await expect(page.locator('.page[aria-busy="false"]')).toHaveCount(1);
    seen += await rows(page).count();
  }
  return seen;
}

test.describe('water', () => {
  test('the numbers are of all the bills, and the list goes on to the oldest one', async ({ page }, info) => {
    await water(page);
    for (const [state, n] of [['', 235], ['draft', 78], ['issued', 1], ['sent', 154], ['paid', 1], ['void', 1]] as const) await expect(page.locator(`[data-filter="${state}"]`)).toContainText(String(n));
    await expect(page.locator('[data-bt="draft"]')).toHaveText('78');
    await expect(page.locator('[data-bt="late"]')).toHaveText('155');
    await shot(page, info, 'water-first');
    expect(await turnAll(page)).toBe(235);
    expect(await numbers(page)).toContain('OLD-0229');
    await shot(page, info, 'water-last');
  });

  test('a filter and a search are of all the bills and start at the first page, and the numbers above stay', async ({ page }) => {
    await water(page);
    await page.locator('[data-bill-pager] [data-pager-next]').click();
    await expect(at(page)).toHaveText(/^2 /);
    await page.locator('[data-filter="paid"]').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('[data-bill-pager]')).toHaveCount(0);
    await page.locator('[data-filter=""]').click();
    await expect(at(page)).toHaveText(/^1 /);
    await page.locator('[data-bill-search]').fill('OLD-0229');
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('[data-bt="late"]')).toHaveText('155');
    await expect(page.locator('[data-filter=""]')).toContainText('235');
    await page.locator('[data-bill-search]').fill('no such bill');
    await expect(page.locator('[data-water="bills"]')).toHaveAttribute('data-state', 'filtered-empty');
  });

  test('an answer that comes late does not take the place of a newer one', async ({ page }) => {
    await water(page);
    let free = () => {};
    const held = new Promise<void>((done) => (free = done));
    await page.route(/infra\/water\/bills\?.*state=void/, async (route) => {
      await held;
      await route.fallback();
    });
    const asked = page.waitForRequest(/state=void/);
    await page.locator('[data-filter="void"]').click();
    await asked;
    await page.locator('[data-filter="paid"]').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('W-2026-0032');
    const late = page.waitForResponse(/state=void/);
    free();
    await late;
    await settle(page);
    await expect(rows(page)).toContainText('W-2026-0032');
  });

  test('the file has every bill of the filter', async ({ page }) => {
    await water(page);
    await page.locator('[data-filter="sent"]').click();
    await expect(page.locator('.page[aria-busy="false"]')).toHaveCount(1);
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('[data-csv]').click()]);
    expect((await readFile(await file.path(), 'utf8')).trim().split('\r\n')).toHaveLength(1 + 154);
  });

  test('the screen does not scroll on a desktop', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a phone scrolls');
    for (const scheme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width: 1366, height: 768 });
      await water(page, scheme);
      const over = await page.locator('[data-bill-pager]').evaluate((e) => Math.round(e.getBoundingClientRect().bottom - innerHeight));
      expect(over, 'the pager is inside the window').toBeLessThanOrEqual(0);
      await shot(page, info, `water-1366-${scheme}`);
    }
  });
});

test('every customer is in the list of the water customers', async ({ page }) => {
  await installWaterMock(page, { moreCustomers: 620 });
  await page.goto(waterUrl('/infra/water/customers'));
  await expect(page.locator('[data-customer-row]:visible').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-cust-search]').fill('לקוח לדוגמה 619');
  await expect(page.locator('[data-customer-row]:visible')).toHaveCount(1);
});

test.describe('electricity', () => {
  test('600 older bills: the numbers, the months and the search are of all of them', async ({ page }, info) => {
    await open(page, `${EL}/bills`, { ctl: { history: 600 } });
    await screen(page, 'bills');
    await expect(page.locator('[data-filter=""]')).toContainText('612');
    await shot(page, info, 'electricity-first');
    if (info.project.name === 'desktop') expect(await page.locator('[data-bill-pager]').evaluate((e) => Math.round(e.getBoundingClientRect().bottom - innerHeight))).toBeLessThanOrEqual(0);
    await expect(page.locator('[data-month] option')).toHaveCount(1 + 3 + 600);
    await page.locator('[data-month]').selectOption('1976-07');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('OLD-0600');
    await expect(page.locator('[data-filter=""]')).toContainText('612');
    await page.locator('[data-month]').selectOption('');
    await page.locator('[data-search]').fill('OLD-0599');
    await expect(rows(page)).toHaveCount(1);
    await page.locator('[data-search]').fill('');
    await expect(at(page)).toHaveText(/^1 /);
    await page.locator('[data-bill-pager] [data-pager-next]').click();
    await expect(at(page)).toHaveText(/^2 /);
  });
});
