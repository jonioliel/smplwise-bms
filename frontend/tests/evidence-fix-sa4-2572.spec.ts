import { test, expect, type Page } from '@playwright/test';

// FIX-SA4-2572 (fourth deep review SA4-07 item 6), demo mode (no backend): "הרשאת בניין לפי" in הגדרות › בניינים ומיפוי decides who
// reaches devices through the area mapping. It used to be saved on one press of the segmented control; now the press opens a
// confirmation that says what changes, "ביטול" leaves the setting as it was and "שנה" applies it.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-fix-sa4-2572.spec.ts --project=desktop --workers=1

async function boot(page: Page, mb = 'off') {
  await page.route('**/api/v1/**', (route) => route.abort());
  await page.clock.install({ time: new Date('2026-11-29T09:00:00Z') });
  await page.addInitScript(() => {
    try {
      const nav = navigator as Navigator & { deviceMemory?: number };
      const sig = `${nav.hardwareConcurrency ?? '?'}/${nav.deviceMemory ?? '?'}/${Math.round(devicePixelRatio * 100) / 100}`;
      localStorage.setItem('sw.ui.performance', JSON.stringify({ tier: 'full', sig, at: Date.now() }));
    } catch {
      /* storage unavailable */
    }
  });
  await page.goto('about:blank');
  await page.goto(`/?design=a&mb=${mb}#/system/diagnostics?tab=buildings`);
  await page.locator('system-mapping [data-mapping-switch]').waitFor();
}

test('SA4-07 item 6: "building permission by" changes only through a confirmation', async ({ page }) => {
  await boot(page);
  const row = page.locator('system-mapping [data-mapping-setting="building_reach"]');
  await expect(row.locator('[data-mapping-option="map_and_mapping"]')).toHaveAttribute('aria-pressed', 'true');
  await row.locator('[data-mapping-option="map"]').click();
  const dlg = page.locator('system-mapping sw-dialog[data-mapping-reach-confirm]');
  await expect(dlg.locator('[data-mapping-reach-apply]')).toBeVisible();
  // nothing is saved by the press itself
  await expect(row.locator('[data-mapping-option="map_and_mapping"]')).toHaveAttribute('aria-pressed', 'true');
  await dlg.locator('sw-button[variant="ghost"]').click();
  await expect(page.locator('system-mapping sw-dialog[data-mapping-reach-confirm]')).toHaveCount(0);
  await expect(row.locator('[data-mapping-option="map_and_mapping"]')).toHaveAttribute('aria-pressed', 'true');
  // confirmed: applied
  await row.locator('[data-mapping-option="map"]').click();
  await page.locator('system-mapping sw-dialog[data-mapping-reach-confirm] [data-mapping-reach-apply]').click();
  await expect(row.locator('[data-mapping-option="map"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('system-mapping sw-dialog[data-mapping-reach-confirm]')).toHaveCount(0);
});

test('AREA-RULE-2830: what decides about a marked device whose area is denied changes only through a confirmation', async ({ page }) => {
  await boot(page);
  const row = page.locator('system-mapping [data-mapping-setting="area_rule"]');
  const chosen = (key: string) => expect(row.locator(`[data-mapping-option="${key}"]`)).toHaveAttribute('aria-pressed', 'true');
  await chosen('map');
  await row.locator('[data-mapping-option="area"]').click();
  await page.locator('sw-confirm-dialog [data-confirm-cancel]').click();
  await chosen('map');
  await row.locator('[data-mapping-option="area"]').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await chosen('area');
  await expect(row).toContainText('האזור קובע');
});

test('AREA-RULE-DOORS-2830: opening a door has its own choice, asked only while it changes anything', async ({ page }) => {
  await boot(page);
  await expect(page.locator('system-mapping [data-mapping-setting="area_rule"]')).toBeVisible();
  await expect(page.locator('system-mapping [data-mapping-setting="area_rule_doors"]')).toHaveCount(0); // the mapping does not count
  await boot(page, 'on');
  const row = page.locator('system-mapping [data-mapping-setting="area_rule_doors"]');
  const chosen = (key: string) => expect(row.locator(`[data-mapping-option="${key}"]`)).toHaveAttribute('aria-pressed', 'true');
  await chosen('area');
  await row.locator('[data-mapping-option="map"]').click();
  await page.locator('sw-confirm-dialog [data-confirm-cancel]').click();
  await chosen('area');
  await row.locator('[data-mapping-option="map"]').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await chosen('map');
  await expect(row).toContainText('הסימון במפה קובע');
  await page.locator('system-mapping [data-mapping-setting="area_rule"] [data-mapping-option="area"]').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(row).toHaveCount(0); // the area decides about everything
});
