import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page). Every project: desktop, tablet, mobile. SW_SHOTS keeps pictures. Invented data only.
//   --project=desktop --project=tablet --project=mobile

// BILL-DAYS-NOT-BILLED-2820: days that no bill will ever have are said on the page of their group, each kind in its own words, and in one closed line over
// the bills. Several periods from before the group was made are one message, three on a page.
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.SW_SHOTS) return;
  mkdirSync(process.env.SW_SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${name}-${info.project.name}.png`) });
};
const english = (page: Page) => page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
const gap = (page: Page) => page.locator('[data-billing-gap]');
const account = async (page: Page, ctl: Ctl) => {
  await open(page, `${EL}/accounts/a1`, { ctl });
  await screen(page, 'account');
};
const water = async (page: Page, at: string, o: WaterMockOptions) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installWaterMock(page, o);
  await page.goto('about:blank');
  await page.goto(waterUrl(at));
};
const REST = { from: '2026-08-16', to: '2026-08-31', cancelled: false };

for (const [why, words] of [
  ['part', 'הימים 16.08.2026 - 31.08.2026 בלי חשבון. הוכן חשבון רק לחלק מהתקופה, והמערכת לא תכין חשבון לשאר הימים.'],
  ['deleted', 'הימים 16.08.2026 - 31.08.2026 בלי חשבון. הטיוטה שלהם נמחקה, והמערכת לא תכין טיוטה חדשה.'],
  ['before', 'הימים 16.08.2026 - 31.08.2026 בלי חשבון. התקופה הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון.'],
] as const) {
  test(`${why}: said in its own words, with the two answers, in water`, async ({ page }, info) => {
    await water(page, '/infra/water/accounts/ac1', { gaps: [{ ...REST, why }] });
    await expect(gap(page)).toHaveText(words, { timeout: 30_000 });
    await expect(page.locator('[data-gap-draft]')).toHaveCount(1);
    await expect(page.locator('[data-gap-give-up]')).toHaveCount(1);
    await expect(page.locator('[data-gap-all]')).toHaveCount(0);
    await gap(page).scrollIntoViewIfNeeded();
    await shot(page, info, `water-${why}-he`);
    await noOverflow(page);
    await page.locator('[data-gap-draft]').click();
    await expect(page).toHaveURL(/#\/infra\/water\/bills\/[^/]+$/);
  });
}

test('days that are not over yet are said, with nothing to press', async ({ page }, info) => {
  await water(page, '/infra/water/accounts/ac1', { gaps: [{ from: '2026-10-05', to: '2026-10-31', cancelled: false, why: 'ahead' }] });
  await expect(gap(page)).toHaveText('הימים 05.10.2026 - 31.10.2026 לא ייכנסו לחשבון אוטומטי, כי כבר הוכן חשבון לחלק מהתקופה. כשהתקופה תסתיים אפשר יהיה להכין להם טיוטה כאן.', { timeout: 30_000 });
  await expect(page.locator('[data-gap-draft], [data-gap-give-up]')).toHaveCount(0);
  await shot(page, info, 'water-ahead-he');
  await noOverflow(page);
});

test('five periods from before the group: one message, three on a page, each with a draft of its own', async ({ page }, info) => {
  const errs = watchErrors(page);
  await account(page, { days_lost: 'before' });
  const box = page.locator('[data-gaps-before]');
  await expect(box).toHaveCount(1);
  await expect(box).toContainText('5 תקופות בלי חשבון. הן הסתיימו לפני שקבוצת המונים נוצרה, והמערכת לא תכין להן חשבון.');
  await expect(gap(page)).toHaveCount(3);
  await expect(gap(page).first()).toHaveAttribute('data-billing-gap', '2026-02-01');
  await box.scrollIntoViewIfNeeded();
  await shot(page, info, 'elec-before-he');
  await noOverflow(page);
  await box.locator('sw-pager button').last().click();
  await expect(gap(page)).toHaveCount(2);
  await expect(gap(page).first()).toHaveAttribute('data-billing-gap', '2026-05-01');
  await page.locator('[data-gap-draft]').first().click();
  await screen(page, 'bill');
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
  errs.expectNone();
});

test('all of them are closed with one reason, and come back together', async ({ page }) => {
  await account(page, { days_lost: 'before' });
  await page.locator('[data-gap-all]').click();
  const dialog = page.locator('[data-dialog="give-up"]');
  await expect(dialog).toContainText('01.02.2026');
  await expect(dialog).toContainText('30.06.2026');
  await dialog.locator('[data-reason]').fill('לפני כניסת הלקוח');
  await dialog.locator('[data-confirm]').click();
  await expect(gap(page)).toHaveCount(0);
  await expect(page.locator('[data-given-up]')).toHaveCount(1);
  await page.locator('[data-take-back]').click();
  await expect(gap(page)).toHaveCount(3);
});

test('periods that do not follow each other are answered one by one', async ({ page }) => {
  await water(page, '/infra/water/accounts/ac1', { gaps: [{ from: '2026-05-01', to: '2026-05-31', cancelled: false, why: 'before' }, { from: '2026-07-01', to: '2026-07-31', cancelled: false, why: 'before' }] });
  await expect(gap(page)).toHaveCount(2, { timeout: 30_000 });
  await expect(page.locator('[data-gap-all]')).toHaveCount(0);
  await expect(page.locator('[data-gaps-before] sw-pager button')).toHaveCount(0);
});

test('a reader without the bills right sees the days alone', async ({ page }) => {
  await account(page, { days_lost: 'before', persona: 'view' });
  await expect(gap(page)).toHaveCount(3);
  await expect(page.locator('[data-gap-draft], [data-gap-give-up], [data-gap-all]')).toHaveCount(0);
});

test('in English', async ({ page }, info) => {
  await english(page);
  await account(page, { days_lost: 'before' });
  await expect(page.locator('[data-gaps-before]')).toContainText('5 periods have no bill. They ended before the account was created, and the system will not make bills for them.');
  await expect(page.locator('[data-gaps-before]')).not.toContainText(/[א-ת]/);
  await page.locator('[data-gaps-before]').scrollIntoViewIfNeeded();
  await shot(page, info, 'elec-before-en');
  await noOverflow(page);
});

test('one closed line over the bills: in how many groups, and open, whose days and why', async ({ page }, info) => {
  const errs = watchErrors(page);
  await open(page, `${EL}/bills`, { ctl: { unbilled: 3, not_made: 1 } });
  await screen(page, 'bills');
  const box = page.locator('[data-days-not-billed]');
  await expect(page.locator('[data-bills-not-made] summary')).toHaveText('בקבוצת מונים אחת החשבון לא הופק');
  await expect(box.locator('summary')).toHaveText('ב־3 קבוצות מונים יש ימים בלי חשבון');
  await expect(box.locator('li').first()).toBeHidden();
  await shot(page, info, 'elec-list-closed-he');
  await box.locator('summary').click();
  const rows = box.locator('[data-unbilled]');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('ועוד תקופה אחת');
  await expect(rows.first()).toContainText('התקופה הסתיימה לפני שקבוצת המונים נוצרה');
  await expect(rows.nth(1)).toContainText('הוכן חשבון רק לחלק מהתקופה');
  await expect(rows.first().locator('a')).toHaveAttribute('href', '#/infra/electricity/accounts/a1');
  await noOverflow(page);
  await shot(page, info, 'elec-list-open-he');
  await rows.first().locator('a').click();
  await screen(page, 'account');
  errs.expectNone();
});

test('water has the same line, and none when nothing is missing', async ({ page }, info) => {
  await water(page, '/infra/water/bills', { unbilled: [{ account_id: 'ac1', account_name: 'מסעדה - מים', customer_name: 'דנה לוי', period: { from: '2026-08-16', to: '2026-08-31' }, periods: 1, why: 'deleted' }] });
  await expect(page.locator('[data-days-not-billed] summary')).toHaveText('בקבוצת מונים אחת יש ימים בלי חשבון', { timeout: 30_000 });
  await page.locator('[data-days-not-billed] summary').click();
  await expect(page.locator('[data-unbilled="ac1"]')).toContainText('הטיוטה נמחקה');
  await shot(page, info, 'water-list-open-he');
  await noOverflow(page);
  await water(page, '/infra/water/bills', {});
  await expect(page.locator('[data-water="bills"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-days-not-billed]')).toHaveCount(0);
});
