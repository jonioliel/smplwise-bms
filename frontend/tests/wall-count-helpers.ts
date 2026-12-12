import type { Page } from '@playwright/test';
import { setWallCols } from './helpers/wall-menu';

/** CAMWALL-REDESIGN-2630: the layout (cameras a page) is the row of density keys `data-wall-density` on a desktop / tablet (12 / 20 / 30 /
 * 42 / "all", cut at the cameras shown; it replaced the layout dropdown of CAMWALL-SCALE-2590); `id` is a key or 'all'. */
export async function pickCount(page: Page, id: string): Promise<void> {
  await page.locator(`live-wall [data-wall-density] [data-wall-density-key="${id}"]`).click();
}

/** The ids the desktop density keys offer, in order (none: one page holds every camera, the control is not shown). */
export async function countOptions(page: Page): Promise<string[]> {
  return page.locator('live-wall [data-wall-density] [data-wall-density-key]').evaluateAll((els) => els.map((e) => e.getAttribute('data-wall-density-key') ?? ''));
}

/** CAMWALL-REDESIGN-2630: the columns moved into "עוד"; `n` = 0 is the automatic best fit. */
export async function pickCols(page: Page, n: number): Promise<void> {
  await setWallCols(page, n);
}
