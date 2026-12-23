import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { gotoApp } from './helpers/app-ready';
import { serveNumber } from './helpers/new-number-data';
import { at } from './page-access-mock';

// RESIDENT-BILLS-PHONE-OK-2800, the office's side: after a phone number was replaced on a resident's card, the card and his customer's card say whether
// the bills of the days before are shown to the new number, and who may say that it is the same resident. The built app; invented data only.
// SW_BILLS_OUT=<folder> keeps a picture.
const BILLS = ['energy.view', 'energy.bills', 'water.view', 'water.bills'];
const KEEPER = { id: 'dana', name: 'דנה לוי', permissions: [...BILLS, 'energy.manage', 'tenants.view', 'tenants.manage'] };
const RESIDENT = '/tenants/residents?building=b1&unit=u412';
const row = 'new-number-bills [data-new-number]';
const dlg = '[data-confirm-dialog]';
const picture = async (page: Page, name: string) => {
  if (!process.env.SW_BILLS_OUT) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}-${test.info().project.name}.png`) });
};
/** The row is whole inside its card, and the page does not scroll sideways. */
const whole = async (page: Page, r: Locator) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(await r.evaluate((el) => {
    const mine = el.getBoundingClientRect();
    let up: Element | null = (el.getRootNode() as ShadowRoot).host;
    while (up && !(up as HTMLElement).matches('.rcard, .panel, [data-part]')) up = up.parentElement ?? (up.getRootNode() as ShadowRoot).host ?? null;
    const card = up!.getBoundingClientRect();
    return mine.width > 0 && mine.left >= card.left - 1 && mine.right <= card.right + 1 && mine.bottom <= card.bottom + 1 && [...el.querySelectorAll<HTMLElement>('.v, button')].every((x) => x.scrollWidth <= x.clientWidth + 1);
  }), 'nothing of the row is cut').toBe(true);
};
async function openResident(page: Page, lang: 'he' | 'en' = 'he', more = BILLS, scheme: 'light' | 'dark' = 'light') {
  await residents(page, true, lang, more);
  await gotoApp(page, at(RESIDENT, scheme));
  const card = page.locator('tenants-resident-card [data-tenants-card]');
  await page.locator('tenants-residents').first().waitFor();
  if (!(await card.count())) await page.locator('[data-resident]').first().click();
  await expect(card).toBeVisible({ timeout: 20_000 });
}

test('resident: the bills wait for the word, it is given after a question that names what it opens, and it may be taken back', async ({ page }) => {
  const s = await serveNumber(page);
  await openResident(page);
  const r = page.locator(row);
  await expect(r).toContainText('2 חשבונות מחכים לאישור שזה אותו דייר');
  await whole(page, r);
  await picture(page, 'resident-waiting');
  await r.locator('[data-number-confirm]').click();
  await expect(page.locator(dlg)).toContainText('זה אותו דייר?');
  await expect(page.locator(dlg)).toContainText('מ־01.10.2026 עד 30.11.2026');
  await expect(page.locator(dlg)).toContainText('אם המספר עבר לאדם אחר, אין לאשר');
  await picture(page, 'resident-question');
  await page.keyboard.press('Enter');
  await expect(page.locator(dlg), 'a key pressed by mistake gives no word').toHaveCount(0);
  expect(s.calls.filter((c) => !c.startsWith('read'))).toEqual([]);

  await r.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await expect(r).toContainText('מנהל לדוגמה');
  await expect(r.locator('[data-number-withdraw]'), 'the keyboard stays at the row').toBeFocused();
  await whole(page, r);
  await picture(page, 'resident-confirmed');
  await r.locator('[data-number-withdraw]').click();
  await expect(page.locator(dlg)).toContainText('ייסגרו למספר החדש');
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('2 חשבונות סגורים, האישור הוסר');
  expect(s.calls.filter((c) => !c.startsWith('read')).map((c) => c.replace(/u412-0/, 'card')), 'the second write has the revision of the first answer').toEqual(['confirm card {"revision":7}', 'withdraw card {"revision":8}']);
});

for (const [why, said] of [['wrote_the_number', 'המספר נכתב על ידך, ולכן מנהל אחר מאשר.'], ['writer_unknown', 'לא ידוע מי כתב את המספר, ולכן אי אפשר לאשר.']] as const) {
  test(`resident: who may not give the word reads why, and has no button, ${why}`, async ({ page }) => {
    await serveNumber(page, { may_confirm: false, why_not: why });
    await openResident(page);
    await expect(page.locator(row)).toContainText(said);
    await expect(page.locator(`${row} button`)).toHaveCount(0);
    await whole(page, page.locator(row));
    await picture(page, `resident-${why}`);
  });
}

test('resident: a card that changed in the meantime is read again, and the refusal is said', async ({ page }) => {
  const s = await serveNumber(page, {}, { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' });
  await openResident(page);
  await expect(page.locator(row)).toContainText('מחכים לאישור');
  s.now = { ...s.now, revision: 9 };
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('new-number-bills [role="alert"]')).toHaveText('הכרטיס השתנה בינתיים.');
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר');
  expect(s.calls.at(-1) === undefined || s.calls.some((c) => c.endsWith('{"revision":9}'))).toBe(true);
});

test('resident: no number was replaced, he may not see it, or residents get no bills here: the card is as it was', async ({ page }) => {
  const s = await serveNumber(page, { state: 'none' });
  await openResident(page);
  await expect.poll(() => s.calls.length).toBeGreaterThan(0);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 404, code: 'not_found', user_message: 'לא נמצא' };
  await page.reload();
  await expect(page.locator('tenants-resident-card')).toHaveCount(1);
  await expect(page.locator(row)).toHaveCount(0);
});

test('resident: who does not keep the bills does not ask at all', async ({ page }) => {
  const s = await serveNumber(page);
  await openResident(page, 'he', []);
  await expect(page.locator(row)).toHaveCount(0);
  expect(s.calls).toEqual([]);
});

test('customer: who has the card without the residents\' page does not ask', async ({ page }) => {
  await bills(page, 'he', true, { ...KEEPER, page_access: { open: ['#/infra/electricity/customers', '#/infra/electricity/bills'], home: '', recordings: false, views: null, sources_limited: false } });
  const s = await serveNumber(page);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  await expect(page.locator('customer-card-view [data-customer], customer-card-view [data-part]').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(row)).toHaveCount(0);
  expect(s.calls).toEqual([]);
});

test('customer: the same row stands over his people, with the name of whose number it is', async ({ page }) => {
  await bills(page);
  const s = await serveNumber(page);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  const card = page.locator('customer-card-view');
  await expect(card.locator('[data-customer], [data-part]').first()).toBeVisible({ timeout: 20_000 });
  if (test.info().project.name === 'mobile') await card.locator('[data-open="people"], [data-part="people"]').first().click();
  else if (!(await card.locator('new-number-bills').count())) await card.locator('[role="tab"]').first().click();
  const r = card.locator('[data-new-number]').first();
  await expect(r).toContainText('2 חשבונות מחכים לאישור שזה אותו דייר');
  await whole(page, r);
  await picture(page, 'customer-waiting');
  await r.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await picture(page, 'customer-confirmed');
  expect(s.calls.filter((c) => c.startsWith('confirm'))).toHaveLength(1);
});

test('in English, on a dark screen: the row and the question', async ({ page }) => {
  await serveNumber(page, { changed_by: 'Example Manager' });
  await openResident(page, 'en', BILLS, 'dark');
  const r = page.locator(row);
  await expect(r).toContainText('2 bills wait for the word that it is the same resident');
  await whole(page, r);
  await picture(page, 'resident-en');
  await r.locator('[data-number-confirm]').click();
  await expect(page.locator(dlg)).toContainText('Is it the same resident?');
  await expect(page.locator(dlg)).not.toContainText(/[א-ת]/);
  await picture(page, 'resident-question-en');
});

