import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { noOverflow, open, screen, watchErrors } from './electricity-ui';

// BILL-NOTE-OK-2810: the fixed note at the foot of a bill is asked about like the payment details, in the same window. Needs the Vite DEV server, as
// pay-details-confirm-2800.spec.ts. Invented names and numbers only. SW_BILLS_OUT=<folder> keeps a picture.
const page_ = '[data-elec="settings-business"]';
const dlg = '[data-confirm-dialog]';
const NOTE = 'אפשר להעביר לחשבון 12-0000000.\nשעות המשרד 8 עד 16.';
const EN_NOTE = 'You may transfer to account 12-0000000.\nThe office is open from 8 to 16.';
const save = (page: Page) => page.locator('[data-save]').click();
const rows = (page: Page) => page.locator('pay-change li').allInnerTexts().then((all) => all.map((x) => x.replace(/\s+/g, ' ').trim()));
const picture = async (page: Page, name: string) => {
  if (!process.env.SW_BILLS_OUT) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}-${test.info().project.name}.png`) });
};
async function start(page: Page, lang: 'he' | 'en' = 'he') {
  await page.addInitScript((l) => {
    try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank has no storage */ }
  }, lang);
  await open(page, '/system/infra/business', { ctl: { resident_bills: true } });
  await screen(page, 'settings-business');
}
async function confirmed(page: Page) {
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(`${page_} .alert.ok`)).toBeVisible();
  await expect(page.locator(dlg)).toHaveCount(0);
}

test('bill note: a change is asked about, old beside new with its lines, and nothing is saved before it is confirmed', async ({ page }) => {
  const errs = watchErrors(page);
  await start(page);
  const was = await page.locator('#b-footer_note').inputValue();
  await page.locator('#b-footer_note').fill(NOTE);
  await save(page);
  await expect(page.locator(dlg)).toContainText('לשנות את ההערה הקבועה בחשבונות?');
  expect(await rows(page)).toEqual([`הערה קבועה בתחתית החשבון עכשיו ${was || 'לא רשום'} אחרי השינוי ${NOTE.replace('\n', ' ')}`]);
  await expect(page.locator(dlg)).toContainText('השינוי בהערה יופיע בחשבונות שיופקו מעכשיו.');
  await expect(page.locator(dlg), 'nothing is said of the details').not.toContainText('הפרטים החדשים');
  await noOverflow(page);
  await picture(page, 'note-confirm-he');
  await page.keyboard.press('Enter'); // the focus is on the way back
  await expect(page.locator(dlg)).toHaveCount(0);
  await expect(page.locator(page_)).toContainText('שום שינוי בעמוד הזה לא נשמר');
  await expect(page.locator('#b-footer_note'), 'what was typed stays').toHaveValue(NOTE);
  await save(page);
  await confirmed(page);
  await page.locator('#b-footer_note').fill('');
  await save(page);
  expect(await rows(page), 'taking it out too').toEqual([`הערה קבועה בתחתית החשבון עכשיו ${NOTE.replace('\n', ' ')} אחרי השינוי יימחק`]);
  await expect(page.locator(dlg)).toContainText('חשבון שכבר הופק נשאר כפי שהודפס');
  await confirmed(page);
  errs.expectNone();
});

test('bill note: a save that leaves the note as it is asks nothing', async ({ page }) => {
  await start(page);
  await page.locator('#b-name').fill('עסק חדש בע״מ');
  await save(page);
  await expect(page.locator(`${page_} .alert.ok`)).toBeVisible();
  await expect(page.locator(dlg)).toHaveCount(0);
});

test('bill note: the note and an account are one question', async ({ page }) => {
  await start(page);
  await page.locator('#b-footer_note').fill(NOTE);
  await page.locator('#h-account').fill('34-0000000');
  await save(page);
  await expect(page.locator(dlg)).toContainText('לשנות את פרטי התשלום?');
  await expect(page.locator('pay-change li')).toHaveCount(2);
  await expect(page.locator(dlg)).toContainText('הפרטים החדשים יופיעו');
  await expect(page.locator(dlg)).toContainText('השינוי בהערה יופיע בחשבונות שיופקו מעכשיו.');
  await noOverflow(page);
  await picture(page, 'note-and-account-he');
  await confirmed(page);
});

test('bill note: the settings say that the note is asked about too', async ({ page }) => {
  await start(page);
  await expect(page.locator('[data-how]')).toContainText('ההגדרה חלה גם על ההערה הקבועה בתחתית החשבון.');
  await page.locator('[data-pay-confirm="log"]').click();
  await save(page);
  await expect(page.locator(`${page_} .alert.ok`)).toBeVisible();
  await page.locator('#b-footer_note').fill(NOTE);
  await save(page);
  await expect(page.locator(`${page_} .alert.ok`)).toBeVisible();
  await expect(page.locator(dlg), 'only logged, by the setting').toHaveCount(0);
});

test('bill note: the window in English', async ({ page }) => {
  await start(page, 'en');
  await page.locator('#b-footer_note').fill(EN_NOTE);
  await save(page);
  await expect(page.locator(dlg)).toContainText('Change the fixed note on the bills?');
  await expect(page.locator(dlg)).toContainText('The change of the note will appear on bills issued from now on.');
  const words = await page.locator(dlg).evaluate((el) => (el as HTMLElement).innerText);
  expect(words.replace(await page.locator('pay-change li div').first().innerText(), '')).not.toMatch(/[א-ת]/);
  await noOverflow(page);
  await picture(page, 'note-confirm-en');
});

test('bill note: the longest note is read to its end in the window', async ({ page }) => {
  await start(page);
  await page.locator('#b-footer_note').fill('הערה ארוכה מאוד '.repeat(31).trim());
  await save(page);
  const ok = page.locator('[data-confirm-ok]');
  await expect(ok).toBeInViewport();
  await page.locator('pay-change p').scrollIntoViewIfNeeded();
  await expect(page.locator('pay-change p')).toBeInViewport();
  await noOverflow(page);
  await picture(page, 'note-longest-he');
});
