import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { BillNotMade } from '../src/api/generated/wire-consumption';
import { EL, noOverflow, open, screen } from './electricity-ui';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';
import { settle } from './helpers/settle';

// BILL-FAIL-SHOWN-2820: the automatic bills that were not made, over the list of the bills, and a read that failed is never said to be an empty list.
// Needs the Vite DEV server, as electricity-accounts.spec.ts, in all the sizes: --project=desktop --project=tablet --project=mobile. Invented data only.
test.describe.configure({ timeout: 300_000 });
const box = '[data-bills-not-made]';
const OUT = process.env.SW_BILLS_OUT;
const shot = async (page: Page, name: string) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true }); };
const NOT_MADE: BillNotMade[] = [
  { account_id: 'ac1', account_name: 'מסעדה - מים', customer_name: 'דנה לוי', period: { from: '2026-08-01', to: '2026-08-31' }, periods: 1, reason: 'tariff_missing', attempts: 3, next_try_at: '2026-10-02T15:00:00Z' },
];
const english = (page: Page) => page.addInitScript(() => {
  try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ }
});
const water = async (page: Page, at: string, o: WaterMockOptions = {}) => {
  await installWaterMock(page, o);
  await page.goto(waterUrl(at));
};

test('one closed line over the bills: in how many groups; open, who, which days, why and when again', async ({ page }, info) => {
  await open(page, `${EL}/bills`, { ctl: { not_made: 3 } });
  await screen(page, 'bills');
  await expect(page.locator(`${box} summary`)).toHaveText('ב־3 קבוצות מונים החשבון לא הופק');
  await expect(page.locator(`${box} li`).first()).toBeHidden();
  await shot(page, `not-made-closed-${info.project.name}`);
  await page.locator(`${box} summary`).click();
  const rows = page.locator(`${box} [data-not-made]`);
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('סטודיו אורן - קומה 1');
  await expect(rows.first()).toContainText('ועוד תקופה אחת');
  await expect(rows.first()).toContainText('אין מחיר בתוקף בתאריך הזה');
  await expect(rows.first()).toContainText('ניסיון הבא:');
  await expect(rows.first().locator('a')).toHaveAttribute('href', '#/infra/electricity/accounts/a1');
  await expect(rows.nth(2), 'a fault of the system is said as one, without its code').toContainText('הייתה תקלה בהפקה.');
  await expect(page.locator(box)).not.toContainText('internal');
  await noOverflow(page);
  await shot(page, `not-made-open-${info.project.name}`);
});

test('every bill was made: the page is as it was; the read failed: said, and read again', async ({ page }) => {
  await open(page, `${EL}/bills`);
  await screen(page, 'bills');
  await expect(page.locator(`bills-not-made details, bills-not-made [data-load-failed]`)).toHaveCount(0);
  await open(page, `${EL}/bills`, { ctl: { fail: 'not_made' } });
  await screen(page, 'bills');
  await expect(page.locator('bills-not-made [data-load-failed]')).toContainText('לא ידוע אם יש חשבונות שלא הופקו');
  await page.evaluate(() => localStorage.setItem('sw.demo.electricity', JSON.stringify({ not_made: 1 })));
  await page.locator('bills-not-made').getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(page.locator(`${box} summary`)).toHaveText('בקבוצת מונים אחת החשבון לא הופק');
});

test('the first month: no bill at all was made, and it is said over the empty list', async ({ page }) => {
  await open(page, `${EL}/bills`, { ctl: { empty: true, not_made: 2 } });
  await screen(page, 'bills', 'empty');
  await expect(page.locator(`${box} summary`)).toHaveText('ב־2 קבוצות מונים החשבון לא הופק');
});

test('the status of a group did not load: it is not called well, and it is read again', async ({ page }, info) => {
  await open(page, `${EL}/accounts`, { ctl: { status_fail: 'a4' } });
  await screen(page, 'accounts');
  await expect(page.locator('[data-elec="accounts"] [data-load-failed]')).toContainText('המצב של קבוצת מונים אחת לא נטען');
  const row = page.locator('[data-account-row="a4"]').first();
  await expect(row).toContainText('לא נטען');
  await expect(row).not.toContainText('תקין');
  await noOverflow(page);
  await shot(page, `status-lost-${info.project.name}`);
  await page.evaluate(() => localStorage.setItem('sw.demo.electricity', '{}'));
  await page.locator('[data-elec="accounts"]').getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(page.locator('[data-elec="accounts"] [data-load-failed]')).toHaveCount(0);
});

test('water: the same line, with the link to the water group', async ({ page }) => {
  await water(page, '/infra/water/bills', { notMade: NOT_MADE });
  await expect(page.locator(`${box} summary`)).toHaveText('בקבוצת מונים אחת החשבון לא הופק', { timeout: 90_000 });
  await page.locator(`${box} summary`).click();
  await expect(page.locator(`${box} a`)).toHaveAttribute('href', '#/infra/water/accounts/ac1');
});

test('water: bills, history and status that did not load are not an empty list', async ({ page }, info) => {
  const o: WaterMockOptions = { fails: /^accounts\/ac1\/(status|history|bills)$/ };
  await water(page, '/infra/water/accounts/ac1/bills', o);
  const acc = page.locator('[data-water="account"]');
  await expect(acc.locator('[data-load-failed]')).toContainText('לא ניתן לטעון את החשבונות', { timeout: 90_000 });
  await expect(acc).not.toContainText('אין חשבונות');
  await shot(page, `water-bills-lost-${info.project.name}`);
  await page.goto(waterUrl('/infra/water/accounts/ac1/history'));
  await expect(acc.locator('[data-load-failed]')).toContainText('ההיסטוריה לא נטענה');
  await page.goto(waterUrl('/infra/water/accounts/ac1'));
  await expect(acc.locator('[data-load-failed]')).toContainText('מצב קבוצת המונים לא נטען');
  await page.goto(waterUrl('/infra/water/accounts'));
  await expect(page.locator('[data-water="accounts"] [data-load-failed]')).toContainText('המצב של קבוצת מונים אחת לא נטען');
  await expect(page.locator('[data-account-row="ac1"]').filter({ visible: true }).first()).toContainText('לא נטען');
  await noOverflow(page);
  delete o.fails;
  await page.goto(waterUrl('/infra/water/accounts/ac1/bills'));
  await expect(acc.locator('[data-bill-row]').first()).toBeAttached();
});

test('in English, dark, with the text at twice its size: nothing runs over the card or out of the page', async ({ page }, info) => {
  await english(page);
  await open(page, `${EL}/bills`, { ctl: { not_made: 5 }, scheme: 'dark' });
  await screen(page, 'bills');
  await expect(page.locator(`${box} summary`)).toHaveText('In 5 accounts the bill was not made');
  await page.locator(`${box} summary`).click();
  await expect(page.locator(box)).toContainText('Next try:');
  await expect(page.locator(`${box} p`)).not.toContainText(/[א-ת]/);
  await shot(page, `not-made-en-${info.project.name}`);
  await settle(page);
  const out = await page.locator('bills-not-made').evaluate((el) => {
    for (const [name, px] of [['md', 14], ['sm', 13]] as const) (el as HTMLElement).style.setProperty(`--sw-fs-${name}`, `${px * 2}px`);
    const card = el.shadowRoot!.querySelector('details')!;
    const edge = card.getBoundingClientRect();
    return [...card.querySelectorAll('bdi, a, small, summary, p, .why')].filter((x) => {
      const r = x.getBoundingClientRect();
      return r.width > 0 && (r.left < edge.left - 1 || r.right > edge.right + 1);
    }).map((x) => x.textContent!.trim().slice(0, 40));
  });
  expect(out).toEqual([]);
  await noOverflow(page);
});
