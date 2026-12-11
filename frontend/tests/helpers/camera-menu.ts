import { expect, type Page } from '@playwright/test';

// CAMWALL-REDESIGN-2630 step 2 (owner decision 15): quality, transport, keep-the-screen-on, refresh, cast, show on the map and the
// ticket action of the camera screen live under "עוד". The menu's rows exist only while it is open.

/** Opens the camera screen's "עוד" (a no-op when it is already open). */
export async function openCameraMore(page: Page): Promise<void> {
  const screen = page.locator('live-camera');
  const menu = screen.locator('[data-camera-menu] .menu');
  if (!(await menu.isVisible().catch(() => false))) await screen.locator('[data-camera-more]').click();
  await expect(menu).toBeVisible();
}

/** Closes "עוד" (Escape), for a test that goes on to press what the menu covers. */
export async function closeCameraMore(page: Page): Promise<void> {
  const menu = page.locator('live-camera [data-camera-menu] .menu');
  if (await menu.isVisible().catch(() => false)) await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
}
