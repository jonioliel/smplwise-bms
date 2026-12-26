import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { noOverflow } from './electricity-ui';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';
// Every project: desktop, tablet, mobile. SW_SHOTS keeps pictures. Invented data only.

// WATER-METER-MID-MONTH-2820: a draft whose meter was measured for only a part of the period says so at its head, and from when. The sum is what was
// measured, and the bill can be issued.
const LATE = { meter_id: 'w2', name: 'מסעדה', start: { at: '2026-10-15T08:00:00Z', kind: 'first_reading' } };
const box = (page: Page) => page.locator('[data-measured-from]');
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.SW_SHOTS) return;
  mkdirSync(process.env.SW_SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${name}-${info.project.name}.png`) });
};
const bill = async (page: Page, o: WaterMockOptions, id = 'b4', lang?: 'en') => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installWaterMock(page, o);
  if (lang) await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } })); // else the page goes back to Hebrew
  await page.goto('about:blank');
  await page.goto(waterUrl(`/infra/water/bills/${id}`));
  await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 30_000 });
};

test('the draft says from when, and leads to the card of the meter', async ({ page }, info) => {
  await bill(page, { billMeters: [LATE] });
  await expect(box(page)).toContainText('המונה מסעדה נמדד רק מ־15.10.2026, והתקופה מתחילה ב־01.10.2026. הצריכה שלפני כן לא נכללת בחשבון.');
  await expect(box(page)).toContainText('אפשר להזין בכרטיס המונה את הקריאה של 01.10.2026, ואז ללחוץ כאן "חישוב מחדש".');
  await expect(page.locator('[data-act="issue"]'), 'the issue is not held').toBeEnabled();
  await noOverflow(page);
  await shot(page, info, 'water-mid-month-he');
  await box(page).locator('a').click();
  await expect(page).toHaveURL(/#\/infra\/water\/meters\?meter=w2$/);
});

test('in English', async ({ page }, info) => {
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await bill(page, { billMeters: [{ ...LATE, name: 'Restaurant' }] }, 'b4', 'en');
  await expect(box(page)).toContainText('The meter Restaurant was measured only from 15.10.2026, and the period begins on 01.10.2026. The consumption before that is not in the bill.');
  await expect(box(page)).not.toContainText(/[א-ת]/);
  await noOverflow(page);
  await shot(page, info, 'water-mid-month-en');
});

test('each meter by itself, and not one that was measured from the first day', async ({ page }) => {
  await bill(page, { billMeters: [LATE, { meter_id: 'w3', name: 'גינה', start: { at: '2026-10-01T05:00:00Z', kind: 'first_reading' } },
    { meter_id: 'w4', name: 'משרדים', start: { at: '2026-09-30T21:00:00Z', kind: 'reading' } }, { meter_id: 'w5', name: 'חניון', start: { at: '2026-10-20T08:00:00Z', kind: 'first_reading' } }] });
  await expect(box(page)).toHaveCount(2);
  await expect(box(page).last()).toContainText('המונה חניון נמדד רק מ־20.10.2026');
});

test('who may not type a reading is told of the days alone', async ({ page }) => {
  await bill(page, { billMeters: [LATE], rights: { can_manage: false } });
  await expect(box(page)).toContainText('נמדד רק מ־15.10.2026');
  await expect(box(page)).not.toContainText('אפשר להזין');
  await expect(box(page).locator('a')).toHaveCount(0);
});

test('a reading that the system would refuse is not offered: more than 62 days back', async ({ page }) => {
  await bill(page, { billMeters: [{ ...LATE, start: { at: '2026-12-10T08:00:00Z', kind: 'first_reading' } }] });
  await expect(box(page)).toContainText('נמדד רק מ־10.12.2026');
  await expect(box(page)).not.toContainText('אפשר להזין');
});

test('the draft that corrects an issued bill does not offer a reading: its days are billed, and it would not be counted', async ({ page }) => {
  await bill(page, { billMeters: [LATE], bill: { b4: { replaces_bill_id: 'b1' } } });
  await expect(box(page)).toContainText('נמדד רק מ־15.10.2026');
  await expect(box(page)).not.toContainText('אפשר להזין');
  await expect(box(page).locator('a')).toHaveCount(0);
});

test('not on an issued bill, nor on an older draft without meters', async ({ page }) => {
  await bill(page, { billMeters: [LATE] }, 'b1');
  await expect(box(page)).toHaveCount(0);
  await bill(page, {});
  await expect(box(page)).toHaveCount(0);
});
