import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METER-REPLACE-START-2800: the start reading of a new meter in the dialog, electricity and water, at every size (an invented building).
// The pictures of docs/design/evidence are written only with SW_EVIDENCE=1.
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'METER-REPLACE-START-2800');
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const;

async function shot(page: Page, name: string): Promise<void> {
  if (process.env.SW_EVIDENCE !== '1') return;
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

/** Nothing of the dialog is cut and nothing in it scrolls sideways. */
async function fits(page: Page, dlg: Locator): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const key = (await dlg.locator('[data-replace-proposal]').boundingBox())!;
  const view = page.viewportSize()!;
  expect(key.x).toBeGreaterThanOrEqual(0);
  expect(key.x + key.width).toBeLessThanOrEqual(view.width);
}

for (const [size, width, height] of SIZES) {
  test(`electricity: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installElectricityMock(page, { perms: PERMS.bills, shown: { id: 'm3', kwh: 12.5 } });
    await page.goto(url('/infra/electricity/meters?meter=m3'));
    const card = page.locator('sw-app elec-meters-page elec-meter-card');
    await card.locator('[data-meter-replace]').click();
    const dlg = card.locator('[data-meter-replace-dialog]');
    await expect(dlg.locator('[data-replace-start]')).toHaveValue('');
    await expect(dlg.locator('[data-replace-proposal]')).toContainText('12.5');
    await fits(page, dlg);
    await shot(page, `elec-1-empty-${size}`);
    await dlg.locator('[data-replace-start]').fill('0');
    await dlg.locator('[data-replace-save]').click();
    await expect(dlg.locator('[data-replace-warning="start_jump"]')).toContainText('12.5');
    await shot(page, `elec-2-far-${size}`);
    await dlg.locator('[data-replace-start]').fill('');
    await dlg.locator('[data-replace-proposal]').click();
    await expect(dlg.locator('[data-replace-start]')).toHaveValue('12.5');
    await dlg.locator('[data-replace-save]').click();
    await expect(dlg.locator('[data-replace-preview="ok"]')).toBeVisible();
  });

  test(`electricity, the old number still arrives: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installElectricityMock(page, { perms: PERMS.bills });
    await page.goto(url('/infra/electricity/meters?meter=m3'));
    const card = page.locator('sw-app elec-meters-page elec-meter-card');
    await card.locator('[data-meter-replace]').click();
    const dlg = card.locator('[data-meter-replace-dialog]');
    await expect(dlg.locator('[data-replace-proposal]')).toHaveCount(0);
    await dlg.locator('[data-replace-start]').fill('0');
    await dlg.locator('[data-replace-save]').click();
    await expect(dlg.locator('[data-replace-old-shown]')).toBeVisible();
    await expect(dlg.locator('[data-replace-confirm]')).toHaveCount(0);
    await shot(page, `elec-3-old-number-${size}`);
  });

  test(`water: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installWaterMock(page, { shown: { id: 'w2', litres: 2500 } });
    await page.goto(waterUrl('/infra/water/meters?meter=w2'));
    const card = page.locator('water-meter-card');
    await card.locator('[data-meter-replace]').click();
    const dlg = card.locator('[data-meter-replace-dialog]');
    await expect(dlg.locator('#wsr')).toHaveValue('');
    await expect(dlg.locator('[data-replace-proposal]')).toContainText('2.500');
    await fits(page, dlg);
    await shot(page, `water-1-empty-${size}`);
    await dlg.locator('#wsr').fill('0');
    await dlg.locator('[data-dialog-save]').click();
    await expect(dlg.locator('[data-replace-warning="start_jump"]')).toContainText('2.500');
    await shot(page, `water-2-far-${size}`);
  });
}
