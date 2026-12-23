/**
 * METER-LIMIT-FIELD-2800, in the pages themselves, on the invented building of METER-CONTROL-2780. `@unit-page-spec`: it runs against the development server:
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5279/ npx playwright test -c playwright.unit.config.ts tests/unit-meter-limit-pages-2800.spec.ts
 * A build has no invented building, so the tests are skipped there.
 */
import { expect, test, type Page } from '@playwright/test';

const go = (page: Page, hash: string) => page.evaluate((h) => { window.location.hash = h; }, hash);

test.beforeEach(async ({ page }) => {
  await page.goto('/?mockup=meters#/infra/electricity/control');
  await expect(page.locator('elec-control-page')).toHaveAttribute('data-mc-ready', '', { timeout: 60_000 });
  test.skip((await page.locator('[data-mockup]').count()) === 0, 'the invented building is in the development server only');
});

test('a meter behind a transformer takes what the transformer can carry', async ({ page }, info) => {
  const card = page.locator('elec-meter-page');
  await go(page, '#/infra/electricity/control?meter=main&part=manage');
  await card.locator('[data-meter-limit]').click();
  const dialog = page.locator('elec-limit-dialog');
  await expect(dialog.locator('[data-limit-value]')).toHaveValue('1000');
  await expect(dialog).toContainText('שנאי של 1,000 אמפר: עד 690 קילוואט');
  await page.screenshot({ path: info.outputPath('limit.png') });
  await expect(dialog.locator('[data-limit-save]'), 'nothing changed yet').toHaveAttribute('disabled', '');
  await dialog.locator('[data-limit-offer]').click();
  await expect(dialog.locator('[data-limit-value]')).toHaveValue('690');
  await expect(dialog.locator('[data-limit-offer]'), 'it is taken').toHaveCount(0);
  await dialog.locator('[data-limit-save]').click();
  await expect(dialog).toHaveCount(0);
  await card.locator('[data-meter-limit]').click();
  await expect(dialog.locator('[data-limit-value]')).toHaveValue('690');
});

test('a meter without one is offered nothing, and a wrong number is not saved', async ({ page }) => {
  await go(page, '#/infra/electricity/meters?meter=sh1');
  const card = page.locator('elec-meter-card');
  await expect(card.locator('[data-meter-limit-now]')).toHaveText('40 קילוואט');
  await card.locator('[data-meter-limit]').click();
  const dialog = page.locator('elec-limit-dialog');
  await expect(dialog.locator('[data-limit-offer]')).toHaveCount(0);
  await dialog.locator('[data-limit-value]').fill('0');
  await expect(dialog.locator('[data-limit-bad]')).toHaveText('מספר גדול מ־0, עד 10,000');
  await expect(dialog.locator('[data-limit-save]')).toHaveAttribute('disabled', '');
  await dialog.locator('[data-limit-value]').fill('62.5');
  await dialog.locator('[data-limit-save]').click();
  await expect(card.locator('[data-meter-limit-now]')).toHaveText('62.5 קילוואט');
});
