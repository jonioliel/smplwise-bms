import { expect, test, type Page } from '@playwright/test';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';

// BILL-PAPER-WATER-2800: a water bill as a file, from the bill's page (invented bills only: tests/wkwater-mocks.ts).
//   npx playwright test tests/water-bill-pdf-2800.spec.ts --workers=2

const button = (page: Page) => page.locator('[data-act="pdf"]');
const line = (page: Page) => page.locator('[data-pdf-error]');

async function open(page: Page, id: string, opts: WaterMockOptions = {}) {
  await installWaterMock(page, opts);
  await page.goto(waterUrl(`/infra/water/bills/${id}`));
  await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 25_000 });
}

test('an issued bill is saved with its number, and a draft is only looked at', async ({ page }) => {
  await open(page, 'b1');
  await expect(button(page)).toHaveText('הורדת PDF');
  const saved = page.waitForEvent('download');
  await button(page).click();
  const number = (await page.locator('[data-bill-number]').innerText()).match(/W-[\d-]+/)?.[0];
  expect((await saved).suggestedFilename()).toBe(`${number}.pdf`);
  await expect(line(page)).toHaveCount(0);
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await expect(button(page)).toHaveText('תצוגת PDF');
  const [asked] = await Promise.all([page.waitForRequest(/bills\/b4\/pdf$/), button(page).click()]);
  expect(asked.method()).toBe('GET');
  await expect(line(page)).toHaveCount(0);
});

test('a file that was not made: why, and again only when it may help', async ({ page }) => {
  await open(page, 'b1', { pdfError: { code: 'pdf_timeout', user_message: 'הפקת ה-PDF ארכה זמן רב מדי. אפשר לנסות שוב.', retryable: true } });
  await expect(line(page), 'nothing before a request').toHaveCount(0);
  await button(page).click();
  await expect(line(page)).toContainText('זמן רב מדי');
  const [again] = await Promise.all([page.waitForRequest(/bills\/b1\/pdf$/), line(page).locator('[data-pdf-retry]').click()]);
  expect(again.method()).toBe('GET');
  await expect(line(page)).toContainText('זמן רב מדי');
});

test('a bill that is too long says so, and there is no "again"', async ({ page }) => {
  await open(page, 'b1', { pdfError: { code: 'pdf_page_limit', user_message: 'החשבון ארוך מדי לקובץ PDF (יותר מ-40 עמודים).', retryable: false } });
  await button(page).click();
  await expect(line(page)).toContainText('ארוך מדי');
  await expect(line(page).locator('[data-pdf-retry]')).toHaveCount(0);
});

test('an installation that cannot make files says it before anybody presses', async ({ page }) => {
  await open(page, 'b1', { pdfError: { code: 'pdf_unavailable', user_message: 'הפקת PDF אינה זמינה בגרסה זו.', retryable: false } });
  await expect(line(page)).toHaveText(/יצירת PDF אינה זמינה בהתקנה הזו/);
  await expect(button(page)).toHaveAttribute('disabled', '');
});
