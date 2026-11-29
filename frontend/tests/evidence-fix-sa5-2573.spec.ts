import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PERMS, installCastMock, session } from './cast-mocks';

// FIX-SA5-2573 / SA5-01 (owner decision a for Q2): turning a cast switch off - the screen's own "allowed to cast", or casting for the whole
// installation - ends the running casts it no longer allows AT ONCE, and the settings screen says how many were stopped. Against the
// mocked backend of tests/cast-mocks.ts (it ends the sessions as the server does and answers `stopped`). Desktop and phone, light and dark.
const OUT = process.env.SHOTS_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/FIX-SA5-2573');

async function openCast(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const m = await installCastMock(page, { perms: PERMS.admin, sessions: [session({ session_id: 'cs-1', device_key: 'md-living', permanent: true, expires_at: null })] });
  await page.goto('/?design=a#/system/multimedia?tab=cast');
  await page.waitForSelector('sw-app system-cast [data-cast-general]', { timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
  return m;
}

const cast = (page: Page) => page.locator('sw-app system-cast');

for (const scheme of ['light', 'dark'] as const) {
  test(`the screen's switch off: the running cast ends and the toast says so (${scheme})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: scheme });
    const m = await openCast(page);
    await cast(page).locator('sw-toggle[data-cast-allow="md-living"]').click();
    await expect.poll(() => m.calls.filter((c) => c.method === 'PUT' && c.path === 'screens/md-living').map((c) => c.body)).toContainEqual({ allow: false });
    await expect(cast(page).locator('[data-cast-saved]')).toHaveText('נשמר · שידורים פעילים שהופסקו: 1');
    fs.mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, `cast-screen-off-${info.project.name}-${scheme}.png`) });
  });
}

test('casting off for the installation: every running cast ends; a change that ends nothing says only "saved"', async ({ page }) => {
  const m = await openCast(page);
  await cast(page).locator('[data-cast-max]').fill('4');
  await cast(page).locator('[data-cast-max]').blur();
  await expect(cast(page).locator('[data-cast-saved]')).toHaveText('נשמר');
  await cast(page).locator('[data-cast-enabled]').click();
  await expect.poll(() => m.calls.filter((c) => c.method === 'PUT' && c.path === 'config').map((c) => c.body)).toContainEqual({ enabled: false });
  await expect(cast(page).locator('[data-cast-saved]')).toHaveText('נשמר · שידורים פעילים שהופסקו: 1');
});
