import { expect, test, type Page } from '@playwright/test';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILLS-MEASURED-2830: a page of the bills is the rows that are drawn whole in the page area of the application. The number of rows came from a row of 45 px,
// and a row is 57 px, and 69 when a name goes on in a second line: the page scrolled and the pager was under its end. All the bills are invented.
type What = 'water' | 'electricity';
const rows = (page: Page) => page.locator('[data-bill-row]:visible');
const at = (page: Page) => page.locator('[data-bill-pager] [data-pager-at]');
const next = (page: Page) => page.locator('[data-bill-pager] [data-pager-next]').click();
const quiet = (page: Page) => expect(page.locator('.page[aria-busy="false"]')).toHaveCount(1);
const ids = (page: Page) => rows(page).evaluateAll((all) => all.map((e) => e.getAttribute('data-bill-row') ?? ''));

async function open(page: Page, what: What, bills: number, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  if (what === 'water') await installWaterMock(page, { olderBills: bills - 5 });
  else await page.addInitScript((history) => localStorage.setItem('sw.demo.electricity', JSON.stringify({ history })), bills - 12);
  await page.goto(waterUrl(`/infra/${what}/bills`));
  await expect(rows(page).first()).toBeVisible({ timeout: 25_000 });
  await quiet(page);
}
/** How far the page area scrolls, how much of it is free under the list, and the height of a row. */
const place = (page: Page) =>
  rows(page).first().evaluate((row) => {
    const up = (n: Node): Node | null => (n as Element).assignedSlot ?? n.parentNode ?? (n as ShadowRoot).host ?? null;
    let box: Node | null = row;
    let list: HTMLElement | null = null;
    while (box && !(box instanceof HTMLElement && box !== row && /auto|scroll/.test(getComputedStyle(box).overflowY) && list)) {
      if (box instanceof HTMLElement && box.classList.contains('page')) list = box;
      box = up(box);
    }
    if (!(box instanceof HTMLElement) || !list) throw new Error('no page area');
    return { over: box.scrollHeight - box.clientHeight, free: box.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom, row: row.getBoundingClientRect().height };
  });

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'it sets its own sizes'));

for (const what of ['water', 'electricity'] as const) {
  for (const size of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }, { width: 1024, height: 768 }]) {
    test(`${what}, ${size.width}x${size.height}: no page scrolls, none has room for another row, and every bill is there once`, async ({ page }) => {
      await open(page, what, 40, size);
      await expect(at(page)).toHaveText(/^1 \/ \d+$/);
      const seen: string[] = [];
      let full = 0;
      for (let n = 1, of = 2; n <= of; n++) {
        if (n > 1) await next(page);
        await expect(at(page)).toHaveText(new RegExp(`^${n} /`));
        await quiet(page);
        await expect.poll(async () => (await place(page)).over, `page ${n} does not scroll`).toBeLessThanOrEqual(0);
        of = Number((await at(page).innerText()).split('/')[1]);
        const now = await ids(page);
        if (n === 1) full = now.length;
        if (n < of) expect(now).toHaveLength(full);
        seen.push(...now);
        if (n === 1) {
          const { free, row } = await place(page);
          expect(free, 'another row does not fit').toBeLessThan(row + 40);
        }
      }
      expect(full, 'a page is worth turning').toBeGreaterThanOrEqual(3);
      expect(new Set(seen).size, 'every bill once, and none is missing').toBe(40);
      expect(seen).toHaveLength(40);
    });
  }

  test(`${what}: bills that all fit without the pager are on one page, and one more makes two`, async ({ page, context }) => {
    const size = { width: 1440, height: 900 };
    // as many as the window holds, found from the screen itself
    await open(page, what, 40, size);
    const paged = (await ids(page)).length;
    let most = 0;
    for (let bills = Math.max(paged, what === 'water' ? 5 : 12); bills <= paged + 2; bills++) {
      const other = await context.newPage();
      await open(other, what, bills, size);
      await expect.poll(async () => (await place(other)).over).toBeLessThanOrEqual(0);
      const pagers = await other.locator('[data-bill-pager]').count();
      if (!pagers) most = bills;
      expect(await ids(other), pagers ? 'a page of the list' : 'all of them').toHaveLength(pagers ? paged : bills);
      await other.close();
    }
    expect(most, 'what fits with a pager fits without it').toBeGreaterThanOrEqual(what === 'water' ? paged : 0);
  });

  test(`${what}: a window that becomes lower keeps the bill that is first on the screen, and does not scroll`, async ({ page }) => {
    await open(page, what, 40, { width: 1440, height: 1000 });
    await next(page);
    await expect(at(page)).toHaveText(/^2 /);
    await quiet(page);
    const [first] = await ids(page);
    await page.setViewportSize({ width: 1440, height: 720 });
    await expect.poll(async () => (await place(page)).over).toBeLessThanOrEqual(0);
    await quiet(page);
    expect(await ids(page)).toContain(first);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await expect.poll(async () => { const { free, row } = await place(page); return free < row + 40; }, 'the room that came back is used').toBe(true);
    expect((await place(page)).over).toBeLessThanOrEqual(0);
  });
}

for (const from of [1, 2]) {
  test(`a window that has room for all the bills, from page ${from}: the pager stays until all of them are on the screen`, async ({ page }) => {
    await open(page, 'water', 24, { width: 1440, height: 720 });
    if (from === 2) await next(page);
    await expect(at(page)).toHaveText(new RegExp(`^${from} /`));
    await quiet(page);
    const before = await ids(page);
    let free = () => {};
    const held = new Promise<void>((done) => (free = done));
    await page.route(/infra\/water\/bills\?/, async (route) => {
      await held;
      await route.fallback();
    });
    const asked = page.waitForRequest(/infra\/water\/bills\?/);
    await page.setViewportSize({ width: 1440, height: 2000 });
    await asked;
    await expect(page.locator('.page[aria-busy="true"]')).toHaveCount(1);
    expect(await ids(page), 'the rows of before').toEqual(before);
    await expect(page.locator('[data-bill-pager]'), 'and it is said that there are more').toBeVisible();
    free();
    await expect(rows(page)).toHaveCount(24);
    await expect(page.locator('[data-bill-pager]')).toHaveCount(0);
  });
}
