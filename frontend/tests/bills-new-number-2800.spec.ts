import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { gotoApp } from './helpers/app-ready';
import { serveNumber, type NumberServer } from './helpers/new-number-data';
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
    if (up!.matches('.rcard') && up!.scrollHeight > up!.clientHeight + 1) return `the card is cut by ${up!.scrollHeight - up!.clientHeight} px`;
    return mine.width > 0 && mine.left >= card.left - 1 && mine.right <= card.right + 1 && mine.bottom <= card.bottom + 1 && [...el.querySelectorAll<HTMLElement>('.v, button')].every((x) => x.scrollWidth <= x.clientWidth + 1);
  }), 'nothing of the row is cut').toBe(true);
};
/** The invented server of the residents first: what is registered later answers first. */
async function openResident(page: Page, number: Parameters<typeof serveNumber>[1] = {}, more = BILLS, lang: 'he' | 'en' = 'he', scheme: 'light' | 'dark' = 'light') {
  await residents(page, true, lang, more);
  const s = await serveNumber(page, number);
  await gotoApp(page, at(RESIDENT, scheme));
  const card = page.locator('tenants-resident-card [data-tenants-card]');
  await page.locator('tenants-residents').first().waitFor();
  if (!(await card.count())) await page.locator('[data-person]').first().click();
  await expect(card).toBeVisible({ timeout: 20_000 });
  return s;
}

test('resident: the bills wait for the word, it is given after a question that names what it opens, and it may be taken back', async ({ page }) => {
  const s = await openResident(page);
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
    await openResident(page, { may_confirm: false, why_not: why });
    await expect(page.locator(row)).toContainText(said);
    await expect(page.locator(`${row} button`)).toHaveCount(0);
    await whole(page, page.locator(row));
    await picture(page, `resident-${why}`);
  });
}

test('resident: a card that changed in the meantime is read again, and the refusal is said', async ({ page }) => {
  const s = await openResident(page);
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  await expect(page.locator(row)).toContainText('מחכים לאישור');
  s.now = { ...s.now, revision: 9 };
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('new-number-bills [role="alert"]')).toHaveText('הכרטיס השתנה בינתיים.');
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר');
  expect(s.calls.at(-1), 'with the revision that was read again').toMatch(/^confirm \S+ \{"revision":9\}$/);
});

test('resident: no number was replaced, he may not see it, or residents get no bills here: the card is as it was', async ({ page }) => {
  const s = await openResident(page, { state: 'none' });
  await expect.poll(() => s.calls.length).toBeGreaterThan(0);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 404, code: 'not_found', user_message: 'לא נמצא' };
  const before = s.calls.length;
  await page.reload();
  await expect.poll(() => s.calls.length).toBeGreaterThan(before);
  await expect(page.locator('tenants-resident-card')).toHaveCount(1);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 500, code: 'internal', user_message: 'תקלה' };
  await page.reload();
  await expect(page.locator(row), 'a reading that failed says so').toContainText('המצב לא נטען');
  delete s.refuse;
  s.now = { ...s.now, state: 'waiting' };
  await page.locator(`${row} button`).click();
  await expect(page.locator(row)).toContainText('מחכים לאישור');
});

test('resident: who does not keep the bills does not ask at all', async ({ page }) => {
  const s = await openResident(page, {}, []);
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

/** CUSTOMER-CARD-RESIDENT-VIEW-2810: the customer's card asks about all his people at once; the answer about each number is the server's own of now. */
async function serveCard(page: Page, s: NumberServer, asked: string[]) {
  const none = { count: 0, first: null, last: null };
  await page.route('**/api/v1/customers/*/resident-view', (route) => {
    asked.push(new URL(route.request().url()).pathname);
    const people = ['c1-p1', 'c1-p2'].map((card_id) => ({ card_id, app: true, since: null, until: null, bills: none, with_mark: null, waiting: none, opens_on: null, why: [], new_number: card_id === 'c1-p1' ? { ...s.now, card_id } : null }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ customer_id: 'c1', kinds: ['electricity', 'water'], app_on: true, issued: 2, people, elsewhere: false, hidden: [] }) });
  });
}

test('customer: the same row stands over his people, with the name of whose number it is; one request for all of them', async ({ page }) => {
  await bills(page);
  const s = await serveNumber(page);
  const asked: string[] = [];
  await serveCard(page, s, asked);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  const card = page.locator('customer-card-view');
  await expect(card.locator('[data-customer], [data-part]').first()).toBeVisible({ timeout: 20_000 });
  if (test.info().project.name === 'mobile') await card.locator('[data-open="people"]').click();
  const r = card.locator('[data-new-number]').first();
  await expect(r).toContainText('2 חשבונות מחכים לאישור שזה אותו דייר');
  await whole(page, r);
  await picture(page, 'customer-waiting');
  await r.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await picture(page, 'customer-confirmed');
  expect(s.calls.map((c) => c.split(' ')[0]), 'the word, and no reading of one person').toEqual(['confirm']);
  await expect.poll(() => asked.length, 'the card, and once more after the word').toBe(2);
});

test('in English, on a dark screen: the row and the question', async ({ page }) => {
  await openResident(page, { changed_by: 'Example Manager' }, BILLS, 'en', 'dark');
  const r = page.locator(row);
  await expect(r).toContainText('2 earlier bills wait for confirmation');
  await picture(page, 'resident-en');
  await whole(page, r);
  await r.locator('[data-number-confirm]').click();
  await expect(page.locator(dlg)).toContainText('Is it the same resident?');
  await expect(page.locator(dlg)).not.toContainText(/[א-ת]/);
  await picture(page, 'resident-question-en');
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('Confirmed, 2 earlier bills are open');
  await whole(page, r);
});

