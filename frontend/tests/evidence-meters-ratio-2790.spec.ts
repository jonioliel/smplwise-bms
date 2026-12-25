import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url, type MockOptions } from './electricity-mocks';
import { EL, open as openBilling, screen } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METERS-RATIO-2790: the pictures of the evidence folder (an invented building; no real meter, name or number). Needs the Vite DEV server (the electricity harness page). Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-meters-ratio-2790.spec.ts --project=desktop --workers=1
// SW_EVIDENCE_AS=today takes the screens that were there before, for the pair "today / after" (run on the code before this row).
const AS = process.env.SW_EVIDENCE_AS === 'today' ? 'today' : 'after';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'METERS-RATIO-2790');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const NOW = '2026-12-23T08:00:00Z';
const CARD = 'sw-app elec-meters-page elec-meter-card';
const RATIO: MockOptions['ratio'] = { id: 'm3', ratio: 40, value_kwh: 40000, shown_kwh: 5000 };
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const;

async function card(page: Page, opts: MockOptions, scheme: 'light' | 'dark' = 'light') {
  await page.clock.setFixedTime(new Date(NOW));
  await installElectricityMock(page, { perms: PERMS.bills, now: NOW, ...opts });
  await page.goto(url('/infra/electricity/meters?meter=m3', 'classic', scheme));
  await page.locator(`${CARD} [data-meter-spot]`).waitFor();
}
const press = (page: Page, sel: string) => page.locator(`${CARD} ${sel}`).evaluate((el) => (el as HTMLElement).click());

for (const [size, width, height] of SIZES) {
  const shot = async (page: Page, name: string) => {
    mkdirSync(OUT, { recursive: true });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, `${name}-${size}.png`) });
  };
  test.describe(size, () => {
    test.beforeEach(({ page }) => page.setViewportSize({ width, height }));

    test('the card of a meter with a transformer ratio, and its replacement', async ({ page }) => {
      await card(page, { ratio: RATIO });
      await page.locator(`${CARD} [data-meter-ratio]`).scrollIntoViewIfNeeded();
      await shot(page, `1-card-${AS}`);
      await press(page, '[data-meter-replace]');
      await page.locator(`${CARD} [data-replace-start]`).fill('125');
      await shot(page, `2-replace-${AS}`);
    });

    test('correcting the ratio', async ({ page }) => {
      test.skip(AS === 'today', 'new in this row');
      await card(page, {});
      await press(page, '[data-meter-ratio-fix]');
      const dlg = (s: string) => page.locator(`${CARD} elec-ratio-dialog ${s}`);
      await dlg('[data-ratio-value]').fill('200/5');
      await dlg('[data-ratio-date]').fill('2026-12-10');
      await dlg('[data-ratio-preview]').waitFor();
      await shot(page, '3-correct');
      await dlg('[data-ratio-date]').fill('2026-11-15');
      await dlg('[data-ratio-stop]').waitFor();
      await shot(page, '4-billed');
    });

    test('correcting the ratio of a meter that was replaced and calibrated', async ({ page }) => {
      test.skip(AS === 'today', 'new in this row');
      await card(page, { noBills: true, ratioSays: { log: { stays: '2026-12-09' }, preview: { estimated: true, calibration: { factor: '1.3333', offset_kwh: null, effective_date: '2026-12-01' } } } });
      await press(page, '[data-meter-ratio-fix]');
      const dlg = (s: string) => page.locator(`${CARD} elec-ratio-dialog ${s}`);
      await dlg('[data-ratio-value]').fill('200/5');
      await dlg('[data-ratio-date]').fill('2026-12-10');
      await dlg('[data-ratio-calibration]').waitFor();
      await shot(page, '9-notes');
    });

    test('a long correction, dark', async ({ page }) => {
      test.skip(AS === 'today', 'new in this row');
      await card(page, { noBills: true, ratio: RATIO }, 'dark');
      await press(page, '[data-meter-ratio-fix]');
      const dlg = (s: string) => page.locator(`${CARD} elec-ratio-dialog ${s}`);
      await dlg('[data-ratio-value]').fill('10000/5');
      await dlg('[data-ratio-date]').fill('2025-03-12');
      await dlg('[data-ratio-preview]').waitFor();
      await shot(page, '5-long-dark');
    });

    test('the bill of a meter with a ratio', async ({ page }) => {
      test.skip(AS === 'today', 'new in this row');
      await openBilling(page, `${EL}/bills/b101`, { ctl: { ratio: true } });
      await screen(page, 'bill');
      await page.locator('[data-elec-paper] [data-ratio]').first().scrollIntoViewIfNeeded();
      await shot(page, '6-bill');
    });

    test('the place of the water meters', async ({ page }) => {
      const at = (unit: string | null) => ({ floor_id: 'p2', floor_name: 'קומה 2', building_id: 'b', building_name: 'מגדל', unit_id: unit && `u${unit}`, unit_label: unit, unit_kind: unit ? 'office' : null });
      await installWaterMock(page, { places: { w2: at('14'), w3: at('15'), w5: at(null) } });
      await page.goto(waterUrl('/infra/water/meters'));
      await page.locator('[data-water="meters"][data-state="ready"]').waitFor();
      await shot(page, `7-water-list-${AS}`);
      await page.goto(waterUrl('/infra/water/meters?meter=w2'));
      await page.locator('water-meter-card dl').first().waitFor();
      await shot(page, `8-water-card-${AS}`);
    });
  });
}
