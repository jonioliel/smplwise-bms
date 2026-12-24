import { test, expect } from '@playwright/test';
import { EL, open as openBilling, screen } from './electricity-ui';

// METERS-RATIO-2790: the number written on the meter beside the reading of a bill. Needs the Vite DEV server, as electricity-accounts.spec.ts:
// the page of the billing harness is not part of the built interface. Invented names and numbers only.

test.describe('the bill of a meter with a transformer ratio', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one project'));

  test('the number written on the meter is beside the reading, at the start and at the end; without a ratio the paper is as it was', async ({ page }) => {
    await openBilling(page, `${EL}/bills/b101`, { ctl: { ratio: true } });
    await screen(page, 'bill');
    const rows = page.locator('[data-elec-paper] tr[data-meter]');
    await expect(rows.nth(0).locator('[data-ratio]')).toHaveText('יחס שנאי 40');
    await expect(rows.nth(0).locator('[data-face]')).toHaveText(['על המונה: 1,000.00', 'על המונה: 1,456.01']);
    await expect(rows.nth(0)).toContainText('40,000.00');
    await expect(rows.nth(0)).toContainText('58,240.50'); // 456.01 on the meter, times 40: what is billed
    await expect(rows.nth(1).locator('[data-face]')).toHaveCount(1); // the ratio was corrected inside the period
    await openBilling(page, `${EL}/bills/b101`);
    await screen(page, 'bill');
    await expect(page.locator('[data-elec-paper] tr[data-meter]').first()).toBeVisible();
    await expect(page.locator('[data-elec-paper] [data-face], [data-elec-paper] [data-ratio]')).toHaveCount(0);
  });
});
