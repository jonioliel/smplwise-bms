import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { noOverflow, open, screen, watchErrors } from './electricity-ui';

// PAY-DETAILS-CONFIRM-2800: a change of the bank account, the payment link or the free words opens a question, old beside new, unless the setting says that it is
// only logged. Needs the Vite DEV server, as electricity-accounts.spec.ts. Invented names and numbers only. SW_BILLS_OUT=<folder> keeps a picture.
const at = '/system/infra/business';
const dlg = '[data-confirm-dialog]';
const saved = '[data-elec="settings-business"] .alert.ok';
const save = (page: Page) => page.locator('[data-save]').click();
// the question opens only when the answer of the save is back: it is waited for, because allInnerTexts() by itself does not wait
const rows = async (page: Page) => {
  await page.locator('pay-change li').first().waitFor();
  return (await page.locator('pay-change li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
};
const picture = async (page: Page, name: string, project: string) => {
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}-${project}.png`) });
};

async function start(page: Page) {
  await open(page, at, { ctl: { resident_bills: true } });
  await screen(page, 'settings-business');
}
async function fill(page: Page, what: Record<string, string>) {
  for (const [k, v] of Object.entries(what)) await page.locator(`#h-${k}`).fill(v);
}
async function confirmed(page: Page) {
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(saved)).toContainText('נשמרו');
}

test('pay details: a change is asked about, old beside new, and nothing is saved before it is confirmed', async ({ page }, info) => {
  const errs = watchErrors(page);
  await start(page);
  await fill(page, { payee: 'נכסי הדוגמה בע״מ', bank: 'בנק הדוגמה', branch: '000', account: '12-0000000', phone: '03-0000000', text: 'אפשר גם בצ׳ק.' });
  await save(page);
  await expect(page.locator(dlg)).toContainText('לשנות את פרטי התשלום?');
  expect(await rows(page), 'the first time too; the phone says nothing of where to pay').toEqual([
    'למי משלמים עכשיו לא רשום אחרי השינוי נכסי הדוגמה בע״מ', 'בנק עכשיו לא רשום אחרי השינוי בנק הדוגמה', 'סניף עכשיו לא רשום אחרי השינוי 000', 'חשבון בנק עכשיו לא רשום אחרי השינוי 12-0000000', 'הסבר חופשי עכשיו לא רשום אחרי השינוי אפשר גם בצ׳ק.']);
  await confirmed(page);
  await expect(page.locator(dlg)).toHaveCount(0);

  await fill(page, { account: '34-0000000', link: 'https://pay.example.org/ela?building=7' });
  await save(page);
  await expect(page.locator('pay-change li')).toHaveCount(2);
  expect(await rows(page)).toEqual(['חשבון בנק עכשיו 12-0000000 אחרי השינוי 34-0000000', 'קישור לתשלום עכשיו לא רשום אחרי השינוי https://pay.example.org/ela?building=7']);
  await noOverflow(page);
  await page.waitForTimeout(400);
  await picture(page, 'pay-confirm', info.project.name);
  // a key held down or pressed by mistake does not confirm: the focus is on the way back
  await page.keyboard.press('Enter');
  await expect(page.locator(dlg)).toHaveCount(0);
  await expect(page.locator(saved)).toHaveCount(0);
  await expect(page.locator('[data-elec="settings-business"]')).toContainText('שום שינוי בעמוד הזה לא נשמר, וגם פרטי התשלום נשארו כמו שהיו.');
  await expect(page.locator('#h-account'), 'what was typed stays').toHaveValue('34-0000000');
  await expect(page.locator('[data-save]')).toBeFocused();
  await save(page);
  await confirmed(page);
  await expect(page.locator(dlg)).toHaveCount(0);
  await fill(page, { link: '' });
  await save(page);
  expect(await rows(page)).toEqual(['קישור לתשלום עכשיו https://pay.example.org/ela?building=7 אחרי השינוי יימחק']);
  await page.keyboard.press('Escape');
  errs.expectNone();
});

test('pay details: what does not say where to pay is saved without a question', async ({ page }) => {
  await start(page);
  await fill(page, { phone: '03-0000000' });
  await page.locator('#b-name').fill('עסק חדש בע״מ');
  await save(page);
  await expect(page.locator(saved)).toContainText('נשמרו');
  await expect(page.locator(dlg)).toHaveCount(0);
});

test('pay details: the free words are asked about too, with their lines', async ({ page }) => {
  await start(page);
  await fill(page, { phone: '03-0000000', text: 'אפשר גם בצ׳ק.\nקומה 1, בימי חול.' });
  await save(page);
  expect(await rows(page)).toEqual(['הסבר חופשי עכשיו לא רשום אחרי השינוי אפשר גם בצ׳ק. קומה 1, בימי חול.']);
  expect(await page.locator('pay-change li .will bdi').evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  }), 'two lines stay two').toBe(2);
  await confirmed(page);
});

test('pay details: the setting has three answers, and the one that was saved decides', async ({ page }, info) => {
  await start(page);
  const by = (v: string) => page.locator(`[data-pay-confirm="${v}"]`);
  await expect(by('ask')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-how]')).toContainText('כל שינוי נרשם ביומן, גם שינוי של ההגדרה הזאת.');
  await page.locator('[data-how]').scrollIntoViewIfNeeded();
  await noOverflow(page);
  await picture(page, 'pay-setting', info.project.name);

  await by('ask_and_tell').click();
  await save(page);
  await expect(page.locator(saved)).toContainText('נשמרו');
  await fill(page, { account: '12-0000000' });
  await by('log').click();
  await save(page);
  await expect(page.locator(dlg), 'the saved one tells, whatever is chosen now').toContainText('הודעה על השינוי תישלח לכל מנהלי המערכת.');
  await confirmed(page);
  await expect(by('log')).toHaveAttribute('aria-pressed', 'true');

  await fill(page, { account: '34-0000000' });
  await save(page);
  await expect(page.locator(saved)).toContainText('נשמרו');
  await expect(page.locator(dlg)).toHaveCount(0);
});

test('pay details: who may not manage the settings cannot change the setting', async ({ page }) => {
  await open(page, at, { ctl: { persona: 'bills_only', resident_bills: true } });
  await screen(page, 'settings-business');
  for (const v of ['ask', 'ask_and_tell', 'log']) await expect(page.locator(`[data-pay-confirm="${v}"]`)).toBeDisabled();
});

test('pay details: the longest details are read to the end in the window', async ({ page }, info) => {
  await start(page);
  await fill(page, { payee: 'ח'.repeat(100), bank: 'בנק '.repeat(15).trim(), branch: '0'.repeat(20), account: '0'.repeat(40), link: `https://pay.example.org/${'a'.repeat(176)}` });
  await save(page);
  await expect(page.locator('pay-change li')).toHaveCount(5);
  await confirmed(page);
  await fill(page, { payee: 'ט'.repeat(100), bank: '', branch: '1'.repeat(20), account: '1'.repeat(40), link: '', text: 'מילה '.repeat(100).trim() });
  await save(page);
  await confirmed(page);
  await fill(page, { payee: 'ח'.repeat(100), bank: 'בנק '.repeat(15).trim(), branch: '0'.repeat(20), account: '0'.repeat(40), link: `https://pay.example.org/${'a'.repeat(176)}`, text: 'אחרת '.repeat(100).trim() });
  await save(page);
  await expect(page.locator('pay-change li')).toHaveCount(6);
  await noOverflow(page);
  const over = await page.locator('pay-change').evaluate((el) => [...el.shadowRoot!.querySelectorAll('li, li *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').length);
  expect(over, 'nothing is cut').toBe(0);
  await expect(page.locator('[data-confirm-ok]')).toBeInViewport();
  await page.waitForTimeout(400);
  await picture(page, 'pay-confirm-long', info.project.name);
});

test('pay details: in English, on a dark screen, the window and the setting say the same', async ({ page }, info) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ }
  });
  await open(page, at, { ctl: { resident_bills: true }, scheme: 'dark' });
  await screen(page, 'settings-business');
  await expect(page.locator('[data-how]')).toContainText('Ask to confirm');
  await fill(page, { bank: 'Example Bank', account: '12-0000000' });
  await save(page);
  await expect(page.locator(dlg)).toContainText('Change the payment details?');
  await expect(page.locator(dlg)).not.toContainText(/[א-ת]/);
  await noOverflow(page);
  await page.waitForTimeout(400);
  await picture(page, 'pay-confirm-en', info.project.name);
});
