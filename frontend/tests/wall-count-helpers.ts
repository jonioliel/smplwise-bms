import type { Page } from '@playwright/test';

/** LV1: the wall's columns picker is the shared compact dropdown; `n` = 0 is the automatic best fit. */
/** CAMWALL-SCALE-2590: the layout (cameras a page) is the compact dropdown `data-wall-count-dd` on a desktop (it replaced the row of number
 * keys); `id` is a ladder step or 'all'. */
export async function pickCount(page: Page, id: string): Promise<void> {
  const dd = page.locator('live-wall sw-dropdown[data-wall-count-dd]');
  await dd.locator('[data-dropdown-chip]').click();
  await dd.locator(`.opt[data-id="${id}"]`).click();
}

/** CAMWALL-SCALE-2590: the ids the desktop layout dropdown offers, in order. */
export async function countOptions(page: Page): Promise<string[]> {
  const dd = page.locator('live-wall sw-dropdown[data-wall-count-dd]');
  await dd.locator('[data-dropdown-chip]').click();
  const ids = await dd.locator('.opt').evaluateAll((os) => os.map((o) => o.getAttribute('data-id') ?? ''));
  await page.keyboard.press('Escape');
  return ids;
}

export async function pickCols(page: Page, n: number): Promise<void> {
  const dd = page.locator('live-wall sw-dropdown[data-wall-cols-dd]');
  await dd.locator('[data-dropdown-chip]').click();
  await dd.locator(`.opt[data-id="${n}"]`).click();
}
