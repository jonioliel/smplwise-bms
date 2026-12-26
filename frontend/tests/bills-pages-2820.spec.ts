import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { EL, open, screen } from './electricity-ui';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// WATER-BILLS-200-2820: the screens read the first 200 water bills (500 of electricity) and counted them themselves. Every number is of the server, and
// the list goes on page by page. All is invented: 5 water bills and 230 older ones, of which 77 are drafts and 153 were sent and are late.
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. In all the sizes: the gate reads them from the next line.
//   SHOTS=<folder> npx playwright test tests/bills-pages-2820.spec.ts --workers=2 --project=desktop --project=tablet --project=mobile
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

  test('a filter that is pressed right after typing takes the search along, and so does the file', async ({ page }) => {
    await water(page);
    await page.locator('[data-bill-pager] [data-pager-next]').click();
    await expect(at(page)).toHaveText(/^2 /);
    const asked = page.waitForRequest(/infra\/water\/bills\?.*state=sent/);
    // in one turn of the page, so that no time passes between the typing and the press
    await page.locator('[data-bill-search]').evaluate((box: HTMLInputElement) => {
      box.value = 'OLD-022';
      box.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      const filter = (box.getRootNode() as ShadowRoot).querySelector('[data-bill-filter]');
      (filter?.shadowRoot ?? filter)?.querySelector<HTMLElement>('[data-filter="sent"]')?.click();
    });
    expect(new URL((await asked).url()).searchParams.get('q')).toBe('OLD-022');
    await expect(rows(page)).toHaveCount(7);
    await expect(page.locator('[data-bill-search]')).toHaveValue('OLD-022');
    const file = page.waitForEvent('download');
    await page.locator('[data-bill-search]').evaluate((box: HTMLInputElement) => {
      box.value = 'OLD-0229';
      box.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      (box.getRootNode() as ShadowRoot).querySelector<HTMLElement>('[data-csv]')?.click();
    });
    expect((await readFile(await (await file).path(), 'utf8')).trim().split('\r\n'), 'the file is of what is typed').toHaveLength(1 + 1);
  });

  test('the bills of one customer, with the way back to all of them', async ({ page }, info) => {
    await installWaterMock(page, { olderBills: OLDER });
    await page.goto(waterUrl('/infra/water/bills?customer=c3'));
    await expect(rows(page).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-bills-of="c3"] b')).toHaveText(/^החשבונות של \S/);
    await expect(page.locator('[data-filter=""]')).toContainText('231');
    await page.locator('[data-bill-search]').fill('OLD-0229');
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('[data-filter=""]'), 'the numbers are of this customer also during a search').toContainText('231');
    await shot(page, info, 'water-of-one');
    await rows(page).first().click();
    await page.locator('[data-back]').click();
    await expect(rows(page).first()).toBeVisible();
    await expect(page.locator('[data-filter=""]'), 'the way back is to the bills he came from').toContainText('231');
    await page.locator('[data-filter="void"]').click();
    await expect(page.locator('[data-water="bills"]')).toHaveAttribute('data-state', 'filtered-empty');
    await expect(page.locator('[data-bills-of="c3"] b'), 'whose they are is said also when none is left').toHaveText(/^החשבונות של \S/);
    await page.locator('[data-bills-of] a').click();
    await expect(page.locator('[data-bills-of]')).toHaveCount(0);
    await expect(page.locator('[data-filter=""]')).toContainText('235');
    await expect(page.locator('[data-bill-search]')).toHaveValue('');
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
  test('the bills of one customer, with the way back to all of them', async ({ page }, info) => {
    await open(page, `${EL}/bills?customer=c1`, { ctl: { history: 600 } });
    await screen(page, 'bills');
    await expect(page.locator('[data-bills-of="c1"] b')).toHaveText(/^החשבונות של \S/);
    const of = async () => Number((await page.locator('[data-filter=""]').innerText()).match(/\d+/)?.[0]);
    const his = await of();
    expect(his).toBeGreaterThan(0);
    await shot(page, info, 'electricity-of-one');
    await rows(page).first().click();
    await page.locator('[data-back]').click();
    await expect(page.locator('[data-bills-of="c1"] b')).toHaveText(/^החשבונות של \S/);
    await page.locator('[data-bills-of] a').click();
    await expect(page.locator('[data-bills-of]')).toHaveCount(0);
    await expect(page.locator('[data-filter=""]')).toContainText('612');
    expect(his).toBeLessThan(612);
  });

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

// In the frame of the application. At these sizes a page of both utilities is 11 rows.
test.describe('BILLS-FIT-ROWS-2820: how many bills are on each page', () => {
  test('electricity, 60 bills in a window of 1366x768: the pager is inside the window', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'it sets its own size');
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(() => localStorage.setItem('sw.demo.electricity', JSON.stringify({ history: 48 })));
    await page.goto(waterUrl('/infra/electricity/bills'));
    await expect(at(page)).toHaveText(/^1 /, { timeout: 25_000 });
    expect(await page.locator('[data-bill-pager]').evaluate((e) => Math.round(e.getBoundingClientRect().bottom - innerHeight))).toBeLessThanOrEqual(0);
  });

  test('water, 12 bills on one page: no pager comes while a filter is on its way', async ({ page }, info) => {
    test.skip(info.project.name !== 'tablet', 'it sets its own size');
    await page.setViewportSize({ width: 1024, height: 880 });
    await installWaterMock(page, { olderBills: 7 });
    let free = () => {};
    const held = new Promise<void>((done) => (free = done));
    await page.route(/infra\/water\/bills\?.*state=paid/, async (route) => {
      await held;
      await route.fallback();
    });
    await page.goto(waterUrl('/infra/water/bills'));
    await expect(rows(page)).toHaveCount(12, { timeout: 25_000 });
    const asked = page.waitForRequest(/state=paid/);
    await page.locator('[data-filter="paid"]').click();
    await asked;
    await expect(page.locator('.page[aria-busy="true"]')).toHaveCount(1);
    await settle(page);
    await expect(rows(page)).toHaveCount(12);
    await expect(page.locator('[data-bill-pager]')).toHaveCount(0);
    free();
    await expect(rows(page)).toHaveCount(1);
  });

  for (const [what, height, bills, pages] of [
    ['water', 880, 11, [11]], ['water', 880, 12, [12]], ['water', 880, 13, [11, 2]], ['water', 880, 24, [11, 11, 2]],
    ['electricity', 790, 12, [12]], ['electricity', 768, 12, [12]], ['electricity', 768, 13, [11, 2]], ['electricity', 768, 24, [11, 11, 2]],
  ] as const) {
    test(`${what}, ${bills} bills in a window of ${height}: ${pages.join(', ')}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'tablet', 'it sets its own size');
      await page.setViewportSize({ width: 1024, height });
      if (what === 'water') await installWaterMock(page, { olderBills: bills - 5 });
      else await page.addInitScript((history) => localStorage.setItem('sw.demo.electricity', JSON.stringify({ history })), bills - 12);
      await page.goto(waterUrl(`/infra/${what}/bills`));
      const ids = () => rows(page).evaluateAll((all) => all.map((e) => e.getAttribute('data-bill-row') ?? ''));
      const seen: string[] = [];
      for (const [i, n] of pages.entries()) {
        if (i) await page.locator('[data-bill-pager] [data-pager-next]').click();
        if (pages.length > 1) await expect(at(page)).toHaveText(`${i + 1} / ${pages.length}`, { timeout: 25_000 });
        await expect(rows(page)).toHaveCount(n, { timeout: 25_000 });
        await expect(page.locator('.page[aria-busy="false"]')).toHaveCount(1);
        seen.push(...(await ids()));
      }
      expect(new Set(seen).size, 'every bill once, and none is missing').toBe(bills);
      expect(seen).toHaveLength(bills);
      await expect(page.locator('[data-filter=""]')).toContainText(String(bills));
      if (pages.length === 1) return expect(page.locator('[data-bill-pager]')).toHaveCount(0);
      for (let i = pages.length; i > 1; i--) await page.locator('[data-bill-pager] [data-pager-prev]').click();
      await expect(at(page)).toHaveText(`1 / ${pages.length}`);
      await expect.poll(ids, 'the first page is as it was').toEqual(seen.slice(0, pages[0]));
    });
  }
});
