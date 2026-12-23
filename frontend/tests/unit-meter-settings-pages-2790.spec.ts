/**
 * METER-SETTINGS-2790, in the pages themselves, on the invented building of METER-CONTROL-2780. `@unit-page-spec`: it runs against the development server:
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5279/ npx playwright test -c playwright.unit.config.ts tests/unit-meter-settings-pages-2790.spec.ts
 * A build has no invented building, so the tests are skipped there; the same screens over the API are in electricity-meters.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';

const HOME = '/?mockup=meters#/infra/electricity/control';
const go = (page: Page, hash: string) => page.evaluate((h) => { window.location.hash = h; }, hash);

test.beforeEach(async ({ page }) => {
  await page.goto(HOME);
  await expect(page.locator('elec-control-page')).toHaveAttribute('data-mc-ready', '', { timeout: 60_000 });
  test.skip((await page.locator('[data-mockup]').count()) === 0, 'the invented building is in the development server only');
});

test('the time of all the meters is set beside the alert it opens', async ({ page }) => {
  await go(page, '#/system/infra/meter-alerts');
  const row = page.locator('[data-alert-kind="silent"]');
  await expect(row.locator('[data-limit="stale_after_minutes"]')).toHaveValue('60');
  await row.locator('[data-limit="stale_after_minutes"]').fill('10');
  await expect(row.locator('[data-limit-error]')).toHaveText('בין 15 ל־1440');
  await row.locator('[data-limit="stale_after_minutes"]').fill('90');
  await page.locator('[data-alerts-save]').click();
  await expect(page.locator('[data-saved]')).toBeVisible();
  // the page of the alerts says the same number
  await go(page, '#/infra/electricity/control?view=alerts');
  await expect(page.getByText('אין קריאה יותר מ־90 דקות').first()).toBeAttached();
});

test('a meter gets a time of its own from the settings, and gives it back from its own page', async ({ page }) => {
  await go(page, '#/system/infra/meter-alerts');
  const own = page.locator('[data-own-times]');
  await expect(own.locator('[data-own-time]')).toHaveCount(2);
  await own.locator('[data-own-add]').click();
  const dialog = page.locator('elec-silent-dialog');
  await expect(dialog.locator('[data-silent-save]')).toHaveAttribute('disabled', '');
  await expect(dialog.locator('[data-silent-time] option').first()).toHaveText('כמו כל המונים, 60 דקות');
  await dialog.locator('[data-silent-meter]').selectOption('st2');
  await expect(dialog.locator('[data-silent-time]'), 'the time the meter has now').toHaveValue('1560');
  await dialog.locator('[data-silent-meter]').selectOption('sh4');
  await expect(dialog.locator('[data-silent-time]'), 'never the time of the meter that was chosen before').toHaveValue('');
  await dialog.locator('[data-silent-time]').selectOption('1560');
  await dialog.locator('[data-silent-save]').click();
  await expect(dialog).toHaveCount(0);
  await expect(own.locator('[data-own-time="sh4"]')).toContainText('26 שעות');

  await go(page, '#/infra/electricity/control?meter=sh4&part=manage');
  const card = page.locator('elec-meter-page');
  await card.locator('[data-meter-silent]').click();
  await expect(dialog.locator('[data-silent-time]')).toHaveValue('1560');
  await expect(dialog.locator('[data-silent-time] option').first()).toHaveText('כמו כל המונים, 60 דקות');
  await dialog.locator('[data-silent-time]').selectOption('');
  await dialog.locator('[data-silent-save]').click();
  await expect(dialog).toHaveCount(0);
  await go(page, '#/system/infra/meter-alerts');
  await expect(own.locator('[data-own-time]')).toHaveCount(2);
});

test('the card of a meter says its own time, and nothing when it has none', async ({ page }) => {
  await go(page, '#/infra/electricity/meters?meter=st2');
  await expect(page.locator('elec-meter-card [data-meter-silent-after]')).toHaveText('26 שעות');
  await go(page, '#/infra/electricity/meters?meter=sh1');
  await expect(page.locator('elec-meter-card [data-meter-spot]')).toBeVisible();
  await expect(page.locator('elec-meter-card [data-meter-silent-after]')).toHaveCount(0);
});
