import { expect, test } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { NOW, installShiftArea } from './shift-area-mocks';

// WHATSAPP-WHO-GETS-2870: on the page of the team, a worker who confirmed the number and was not chosen to receive alerts in WhatsApp is said to be so, and is
// not asked to connect again. The whole application on a mocked page; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-not-chosen-2870.spec.ts --workers=1
//   SW_SHOTS=<folder> also keeps the pictures
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);
const WHO = 'u-david';

for (const [width, height, scheme] of [[1440, 900, 'light'], [1440, 900, 'dark'], [390, 844, 'light'], [320, 568, 'light']] as const)
  test.describe(`${width}x${height} ${scheme}`, () => {
    test.use({ viewport: { width, height } });
    test('the row and the card of a worker who was not chosen', async ({ page }) => {
      await serveApp(page, NOW);
      await installShiftArea(page, { notChosen: WHO });
      await page.goto(`${ORIGIN}/?scheme=${scheme}#/shift/team`);
      const row = page.locator(`[data-person="${WHO}"]`);
      await expect(page.locator('[data-person]').first()).toBeVisible({ timeout: 45_000 });
      for (let i = 0; i < 20 && !(await row.count()); i++) await page.locator('[data-people] [data-pager-next]:enabled').first().click();
      const tag = row.locator('[data-not-chosen]');
      await expect(tag).toHaveText('לא נבחר לקבל');
      await expect(row.locator('[data-connect]'), 'the number is confirmed: nothing to connect').toHaveCount(0);
      expect(await tag.locator('.cut').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'the whole of it is seen').toBe(true);
      const shot = async (name: string) => { if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/19-team-${name}-${width}-${scheme}.png` }); };
      await shot('row');
      await row.locator('button.open').click();
      const card = page.locator(`[data-one-person="${WHO}"]`);
      await expect(card).toContainText('וואטסאפ, לא נבחר לקבל');
      await shot('card');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page does not scroll to the side').toBe(true);
    });
  });
