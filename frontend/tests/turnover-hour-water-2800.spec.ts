import { expect, test } from '@playwright/test';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// TURNOVER-HOUR-AND-CARD-2800: the office screen of a water bill says the hour of a turnover beside the days, as an electricity bill does
// (invented bills only: tests/wkwater-mocks.ts).
//   npx playwright test tests/turnover-hour-water-2800.spec.ts --workers=2

for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]] as const) {
  test(`the hour of a turnover is beside the days of a water bill, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const open = async (hours?: { from_time?: string; to_time?: string }) => {
      await installWaterMock(page, { hours });
      await page.goto(waterUrl('/infra/water/bills/b4'));
      await page.reload();
      await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 25_000 });
    };
    const days = page.locator('[data-period]');
    const whole = /^\d\d[./]\d\d[./]\d{4} - \d\d[./]\d\d[./]\d{4}$/;

    await open({ to_time: '14:30' });
    const places = { paper: page.locator('[data-bill-paper] [data-period]'), details: page.locator('[data-bill-details] [data-period]') };
    for (const [name, place] of Object.entries(places)) await expect(place, `${name}: only the last day was cut`).toHaveText(/^\S+ - \S+ 14:30$/);

    await open({ from_time: '09:15', to_time: '14:30' });
    for (const [name, place] of Object.entries(places)) await expect(place, name).toHaveText(/^\S+ 09:15 - \S+ 14:30$/);
    await page.locator('[data-act="issue"]').click();
    const dialog = page.locator('[data-dialog="issue"]');
    await expect(dialog.locator('[data-period]'), 'before the bill is issued').toHaveText(/^\S+ 09:15 - \S+ 14:30$/);
    await expect(dialog.locator('[data-confirm]')).toBeVisible();
    await settle(page);
    const cut = await days.evaluateAll((all) => all.filter((e) => {
      const box = e.getBoundingClientRect();
      return e.scrollWidth > e.clientWidth + 1 || box.left < 0 || box.right > innerWidth + 1;
    }).length);
    expect(cut, 'nothing is cut').toBe(0);

    await open();
    for (const [name, place] of Object.entries(places)) await expect(place, `${name}: whole days, no hour`).toHaveText(whole);
  });
}
