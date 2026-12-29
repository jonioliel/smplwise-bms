import { test, expect, type Locator, type Page } from '@playwright/test';
import path from 'node:path';
import { EL, noOverflow, open, screen, watchErrors } from './electricity-ui';
import { english, inLang } from './helpers/page-lang';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-PAPER-HOW-TO-PAY-2800: the bill itself says how to pay, as it was on the day it was issued, unless the setting says it does not.
// Needs the Vite DEV server, as electricity-accounts.spec.ts. Invented names and numbers only. SW_BILLS_OUT=<folder> keeps a picture.
//   --project=desktop --project=tablet --project=mobile
const at = '/system/infra/business';
const PAY = { payee: 'נכסי הדוגמה בע״מ', bank: 'בנק הדוגמה', branch: '000', account: '12-0000000', phone: '03-0000000', link: 'https://pay.example.org/ela?building=7', text: 'אפשר גם בצ׳ק בתיבת ההנהלה בלובי.' };
const box = '[data-paper-pay]';
const printed = '[data-pay-paper]';
const words = async (l: Locator) => (await l.innerText()).replace(/\s+/g, ' ').trim();
const picture = async (page: Page, name: string, project: string) => {
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}-${project}.png`), fullPage: true });
};
/** To another screen of the same page: what was saved in the invented server stays. */
const go = async (page: Page, route: string, name: string) => {
  await page.evaluate((r) => { location.hash = r; }, route);
  await screen(page, name);
};
async function written(page: Page, ctl = {}) {
  await open(page, at, { ctl });
  await screen(page, 'settings-business');
  for (const [k, v] of Object.entries(PAY)) await page.locator(`#h-${k}`).fill(v);
}
async function saved(page: Page, asks = true) {
  await page.locator('[data-save]').click();
  if (asks) await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
}
/** A number that breaks between two lines is read wrong: each of them stands in one line. */
const unbroken = async (pay: Locator) => {
  for (const v of [PAY.branch, PAY.account, PAY.phone]) {
    expect(await pay.locator('b, bdi').filter({ hasText: new RegExp(`^\\s*${v}\\s*$`) }).evaluateAll((all) => all.map((el) => el.getClientRects().length)), v).not.toContain(2);
  }
};
const issue = async (page: Page) => {
  await page.locator('[data-act="issue"]').click();
  await page.locator('[data-dialog="issue"] [data-confirm]').click();
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
};

test('paper: a bill that is issued says how to pay right after the sum, and one that was issued before stays as it was', async ({ page }, info) => {
  const errs = watchErrors(page);
  await written(page);
  await expect(page.locator(`${printed} button`), 'printed unless somebody says otherwise').toHaveAttribute('aria-checked', 'true');
  await expect(page.locator(`[data-preview] ${box}`), 'the preview shows it while it is typed').toContainText('12-0000000');
  await noOverflow(page);
  await picture(page, 'settings', info.project.name);
  await page.locator('[data-save]').click();
  await expect(page.locator('pay-change')).toContainText('חשבון שכבר הופק נשאר כפי שהודפס, ולכן כדאי להודיע למי שעוד לא שילם.');
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');

  await go(page, `${EL}/bills/b101`, 'bill');
  await issue(page);
  const pay = page.locator(`[data-elec-paper] ${box}`);
  expect(await words(pay)).toBe(`איך משלמים למי משלמים: ${PAY.payee} בנק: ${PAY.bank} סניף: 000 חשבון בנק: 12-0000000 קישור לתשלום: ${PAY.link} טלפון לבירורים: 03-0000000 ${PAY.text}`);
  expect(await pay.evaluate((el) => (el.previousElementSibling as HTMLElement).className), 'beside what is to pay').toBe('big');
  await expect(pay.locator('a'), 'on paper an address is text').toHaveCount(0);
  const left = await pay.evaluate((el) => {
    const n = [...el.querySelectorAll('b')].find((x) => x.textContent!.trim() === '12-0000000')!.firstElementChild ?? el;
    return getComputedStyle(n).direction;
  });
  expect(left, 'the number is read from left to right').toBe('ltr');
  await unbroken(pay);
  await noOverflow(page);
  await picture(page, 'bill', info.project.name);

  await go(page, `${EL}/bills/b102`, 'bill');
  await expect(page.locator('[data-elec-paper]')).toContainText('סה״כ לתשלום');
  await expect(page.locator(box)).toHaveCount(0);
  errs.expectNone();
});

test('paper: by the setting it is not printed, and turning it off is no change of where to pay', async ({ page }) => {
  await written(page);
  await saved(page);
  await page.locator(`${printed} button`).click();
  await expect(page.locator(`[data-preview] ${box}`)).toHaveCount(0);
  await saved(page, false);
  await go(page, `${EL}/bills/b101`, 'bill');
  await issue(page);
  await expect(page.locator(box)).toHaveCount(0);
});

test('paper: with residents the words say both places', async ({ page }) => {
  await written(page, { resident_bills: true });
  await expect(page.locator('[data-how]')).toContainText('הדייר רואה באפליקציה, בחשבון שעוד לא שולם, את הפרטים שהודפסו בו.');
  await expect(page.locator(printed)).toContainText('בחשבון שכבר הופק לא משתנה דבר');
});

test('paper: the longest details stay on the sheet', async ({ page }, info) => {
  await open(page, at);
  await screen(page, 'settings-business');
  const long = { payee: 'ח'.repeat(100), bank: 'בנק '.repeat(15).trim(), branch: '0'.repeat(20), account: '0'.repeat(40), phone: '0'.repeat(40), link: `https://pay.example.org/${'a'.repeat(176)}`, text: 'מילה '.repeat(100).trim() };
  for (const [k, v] of Object.entries(long)) await page.locator(`#h-${k}`).fill(v);
  await saved(page);
  await go(page, `${EL}/bills/b101`, 'bill');
  await issue(page);
  const over = await page.locator(`[data-elec-paper] ${box}`).evaluate((el) => {
    const sheet = el.closest('.paper')!.getBoundingClientRect();
    return [el, ...el.querySelectorAll('*')].filter((x) => { const r = x.getBoundingClientRect(); return r.left < sheet.left || r.right > sheet.right; }).length;
  });
  expect(over).toBe(0);
  await picture(page, 'bill-long', info.project.name);
});

for (const lang of ['he', 'en'] as const) {
  test(`paper: the water bill says it too, ${lang}`, async ({ page }, info) => {
    await installWaterMock(page, { pay: PAY });
    if (lang === 'en') await english(page);
    await page.goto(waterUrl('/infra/water/bills/b1'));
    await inLang(page, lang);
    const pay = page.locator(`[data-bill-paper] ${box}`);
    await expect(pay).toBeVisible({ timeout: 20_000 });
    expect(await words(pay)).toContain(lang === 'he' ? 'איך משלמים' : 'How to pay');
    for (const v of Object.values(PAY)) await expect(pay).toContainText(v);
    await expect(pay.locator('a')).toHaveCount(0);
    await unbroken(pay);
    await noOverflow(page);
    await picture(page, `water-${lang}`, info.project.name);
  });
}
