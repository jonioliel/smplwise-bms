import { expect, test, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { NOW, installShiftArea } from './shift-area-mocks';

// WHATSAPP-WHO-GETS-2870: on the page of the team, a worker who confirmed the number and was not chosen to receive alerts in WhatsApp is said to be so, and is
// not asked to connect again. The whole application on a mocked page; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-not-chosen-2870.spec.ts --workers=1
//   SW_SHOTS=<folder> also keeps the pictures
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);
const WHO = 'u-david';

/** Who is on the page of the list and which page it is, once the list has measured itself: it draws three rows first and then as many as its box holds, so a row that is
 * seen before that can leave the page. Done is: every row is whole in the box (one row stays also when it is higher), and two frames later nothing else is drawn. */
async function measured(page: Page): Promise<string> {
  let now = '';
  await expect.poll(async () => {
    now = await page.locator('[data-people] [data-fit]').evaluate(async (box) => {
      const drawn = () => [...[...box.children].map((r) => (r as HTMLElement).dataset['person']), (box.parentElement!.querySelector('sw-pager') as { page?: number } | null)?.page ?? 1].join(' ');
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const was = drawn();
      await frame();
      await frame();
      const end = box.getBoundingClientRect().bottom + 1, whole = [...box.children].every((r) => r.getBoundingClientRect().bottom <= end);
      return box.childElementCount && (whole || box.childElementCount === 1) && drawn() === was ? was : '';
    });
    return now;
  }, { message: 'the list measured itself' }).not.toBe('');
  return now;
}

for (const [width, height, scheme] of [[1440, 900, 'light'], [1440, 900, 'dark'], [390, 844, 'light'], [320, 568, 'light']] as const)
  test.describe(`${width}x${height} ${scheme}`, () => {
    test.use({ viewport: { width, height } });
    test('the row and the card of a worker who was not chosen', async ({ page }) => {
      await serveApp(page, NOW);
      await installShiftArea(page, { notChosen: WHO });
      await page.goto(`${ORIGIN}/?scheme=${scheme}#/shift/team`);
      const row = page.locator(`[data-person="${WHO}"]`);
      await expect(page.locator('[data-person]').first()).toBeVisible({ timeout: 45_000 });
      for (let now = await measured(page); !now.split(' ').includes(WHO);) {
        const was = now;
        await page.locator('[data-people] [data-pager-next]:enabled').first().click();
        await expect.poll(async () => (now = await measured(page)), { message: 'the next page is drawn' }).not.toBe(was);
      }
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
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page does not scroll to the side').toBe(true);
    });
  });
