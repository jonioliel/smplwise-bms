import { expect, type Locator, type Page } from '@playwright/test';

// CAMWALL-REDESIGN-2630: the wall's quality, columns, tile fill, kiosk and technical line moved into "עוד" (the ⋯ key); the recorder and
// area filters became the side tree (a wide screen) or the area dropdown (`f:<floor>` / `r:<recorder>`; a phone: a native select).

/** Opens the wall's "עוד" menu (a card beside the key; a sheet on a phone) and waits for its rows. */
export async function openWallMenu(page: Page): Promise<Locator> {
  const menu = page.locator('live-wall [data-wall-menu] .menu');
  if (await menu.isVisible().catch(() => false)) return menu;
  await page.locator('live-wall [data-wall-more]').first().click();
  await expect(menu).toBeVisible();
  return menu;
}

/** Closes the menu (Escape). */
export async function closeWallMenu(page: Page): Promise<void> {
  const menu = page.locator('live-wall [data-wall-menu] .menu');
  if (!(await menu.isVisible().catch(() => false))) return;
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
}

/** The wall's quality in force ('auto' / 'sub' / 'main'), read from "עוד". */
export async function wallQuality(page: Page): Promise<string> {
  const menu = await openWallMenu(page);
  const v = await menu.locator('sw-segmented[data-wall-quality]').evaluate((el) => (el as HTMLElement & { value: string }).value);
  await closeWallMenu(page);
  return v;
}

/** Picks the wall's quality in "עוד". */
export async function setWallQuality(page: Page, q: 'auto' | 'sub' | 'main'): Promise<void> {
  const menu = await openWallMenu(page);
  await menu.locator(`[data-wall-quality-key="${q}"]`).click();
  await closeWallMenu(page);
}

/** Picks the wall's columns in "עוד" (0 = auto). */
export async function setWallCols(page: Page, n: number): Promise<void> {
  const menu = await openWallMenu(page);
  await menu.locator('select[data-wall-cols-select]').selectOption(String(n));
  await closeWallMenu(page);
}

/** Narrows the wall to a recorder or a floor: `r:<id>` / `f:<id>` / `all` - the tree (a wide screen), else the area dropdown / select. */
export async function pickWallArea(page: Page, id: string): Promise<void> {
  const tree = page.locator('live-wall [data-wall-tree]');
  if (await tree.isVisible().catch(() => false)) {
    if (id === 'all') await tree.locator('[data-place-pick="all"]').click();
    else if (id.startsWith('f:')) await tree.locator(`[data-place-pick="${id.slice(2)}"]`).click();
    else await tree.locator(`[data-wall-recorder-chip="${id.slice(2)}"]`).click();
    return;
  }
  const el = page.locator('live-wall [data-wall-area]').first();
  if ((await el.evaluate((n) => n.localName)) === 'select') {
    await el.selectOption(id);
    return;
  }
  await el.locator('[data-dropdown-chip]').click();
  await el.locator(`[role="option"][data-id="${id}"]`).click();
}
