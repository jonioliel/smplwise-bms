import { expect, test, type Page } from '@playwright/test';
import { waterUrl } from './wkwater-mocks';

// BILLS-LIST-GUESS-2850: a page of the electricity bills on a computer is the rows that the window has room for. One row too many stood on it at two
// common sizes, and the page scrolled 22 to 36 px to its end. All the bills are invented. Needs the Vite DEV server, as bills-pages-2820.spec.ts.
//   npx playwright test tests/bills-list-guess-2850.spec.ts --project=desktop --project=tablet --project=mobile
const BILLS = 40;
const rows = (page: Page) => page.locator('[data-bill-row]:visible');
const at = (page: Page) => page.locator('[data-bill-pager] [data-pager-at]');
const quiet = (page: Page) => expect(page.locator('.page[aria-busy="false"]')).toHaveCount(1);

async function open(page: Page) {
  await page.addInitScript((history) => localStorage.setItem('sw.demo.electricity', JSON.stringify({ history })), BILLS - 12); // 12 stand in the demo
  await page.goto(waterUrl('/infra/electricity/bills'));
  await expect(rows(page).first()).toBeVisible({ timeout: 25_000 });
  await quiet(page);
}
/** How far the page area scrolls, how much of it is free under the list, and the height of a row. */
const place = (page: Page) =>
  rows(page).first().evaluate((row) => {
    const up = (n: Node): Node | null => (n as Element).assignedSlot ?? n.parentNode ?? (n as ShadowRoot).host ?? null;
    let box: Node | null = up(row);
    let list: HTMLElement | null = null;
    while (box && !(list && box instanceof HTMLElement && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
      if (box instanceof HTMLElement && box.classList.contains('page')) list = box;
      box = up(box);
    }
    if (!(box instanceof HTMLElement) || !list) throw new Error('no page area');
    return { over: box.scrollHeight - box.clientHeight, free: Math.round(box.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom), row: Math.round(row.getBoundingClientRect().height) };
  });

for (const [width, height, want] of [[1280, 760, 7], [1280, 800, 8], [1366, 768, 8], [1440, 900, 10], [1920, 1080, 13]] as const) {
  test(`${width}x${height}: ${want} bills, and the first page does not scroll`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the sizes of a computer');
    await page.setViewportSize({ width, height });
    await open(page);
    const got = { rows: await rows(page).count(), ...(await place(page)) };
    info.annotations.push({ type: 'measured', description: JSON.stringify(got) });
    expect(got.over, JSON.stringify(got)).toBeLessThanOrEqual(0); // at 1280x760 a guess that is 9 px short is seen
    expect(got.rows, JSON.stringify(got)).toBe(want);
  });
}

test('every bill is there once, page by page', async ({ page }) => {
  await open(page);
  const seen: string[] = [];
  for (let n = 1, of = 1; n <= of; n++) {
    if (n > 1) await page.locator('[data-bill-pager] [data-pager-next]').click();
    await expect(at(page)).toHaveText(new RegExp(`^${n} / \\d+$`));
    await quiet(page);
    of = Number((await at(page).innerText()).split('/')[1]);
    seen.push(...(await rows(page).evaluateAll((all) => all.map((e) => e.getAttribute('data-bill-row') ?? ''))));
  }
  expect(seen).toHaveLength(BILLS);
  expect(new Set(seen).size).toBe(BILLS);
});
