import { test, expect, type Page } from '@playwright/test';
import { EL, open, screen, watchErrors } from './electricity-ui';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), like electricity-bills.spec.ts.

// BILL-DRAFT-CLEANUP-2800: days whose bill was cancelled are named on the account until they are on another bill, or until somebody writes why
// there will be none. BILL-CORRECT-CUSTOMER-2800: a draft says what changed in the details of its customer, and when the account moved on.
// Fixture ids of electricity: b103 paid, b104 issued (account a2, September 2026).

const gap = (page: Page) => page.locator('[data-billing-gap]');
type InPage = { mock: typeof import('../src/api/electricity-billing-mock').mockBackend };
/** `window.mock` is the in-memory server that the screens of this page use; only the hash changes after this, so it stays. */
const server = (page: Page) => page.evaluate(async (path) => { (window as unknown as InPage).mock = ((await import(path)) as { mockBackend: InPage['mock'] }).mockBackend; }, '/src/api/electricity-billing-mock.ts');
const goTo = (page: Page, hash: string) => page.evaluate((h) => { location.hash = h; }, hash);

async function cancelled(page: Page) {
  await open(page, `${EL}/bills/b104`);
  await screen(page, 'bill');
  await server(page);
  const b = await page.evaluate(async () => {
    const m = (window as unknown as InPage).mock;
    const { account_id, period } = await m.voidBill('b104', 'טעות');
    return { account: account_id, ...period };
  });
  await goTo(page, `${EL}/accounts/${b.account}`);
  await screen(page, 'account');
  return b;
}

test.describe('electricity: the days of a cancelled bill', () => {
  test('are named with the reason, and one click prepares a draft of exactly these days', async ({ page }) => {
    const errs = watchErrors(page);
    const b = await cancelled(page);
    await expect(gap(page)).toHaveCount(1);
    await expect(gap(page)).toHaveAttribute('data-billing-gap', b.from);
    await expect(gap(page)).toContainText('בלי חשבון. בוטל חשבון שכלל ימים מהם.');
    await page.locator('[data-gap-draft]').click();
    await screen(page, 'bill');
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
    const days = await page.evaluate(async () => (await (window as unknown as InPage).mock.getBill(location.hash.split('/').pop()!)).period);
    expect(days).toEqual({ from: b.from, to: b.to });
    await goTo(page, `${EL}/accounts/${b.account}`);
    await screen(page, 'account');
    await expect(gap(page)).toHaveCount(0);
    errs.expectNone();
  });

  test('a warning is closed only with a reason; the decision stays on the page and can be taken back', async ({ page }) => {
    const errs = watchErrors(page);
    await cancelled(page);
    await page.locator('[data-gap-give-up]').click();
    const dialog = page.locator('[data-dialog="give-up"]');
    const confirm = dialog.locator('[data-confirm] button'); // inside the sw-button
    await expect(confirm).toBeDisabled();
    await dialog.locator('[data-reason]').fill('   ');
    await expect(dialog.locator('[data-reason-error]')).toBeVisible();
    await expect(confirm).toBeDisabled();
    await dialog.locator('[data-reason]').fill('הדירה הייתה ריקה');
    await confirm.click();
    await expect(gap(page)).toHaveCount(0);
    const settled = page.locator('[data-given-up]');
    await expect(settled).toHaveCount(1);
    await expect(settled).toContainText('הדירה הייתה ריקה');
    await settled.locator('[data-take-back]').click();
    await expect(settled).toHaveCount(0);
    await expect(gap(page)).toHaveCount(1);
    errs.expectNone();
  });

  test('a draft that is refused leaves the warning and says why', async ({ page }) => {
    await cancelled(page);
    await page.evaluate(() => localStorage.setItem('sw.demo.electricity', JSON.stringify({ create_error: 'tariff_missing' })));
    await page.locator('[data-gap-draft]').click();
    await expect(page.locator('bill-gaps .alert.err')).toContainText('אין מחיר בתוקף');
    await expect(gap(page)).toHaveCount(1);
  });
});

test.describe('electricity: the customer of a draft', () => {
  test('a correction after the account moved stays with its customer and says what changed in the details', async ({ page }) => {
    const errs = watchErrors(page);
    await open(page, `${EL}/bills/b104`);
    await screen(page, 'bill');
    await server(page);
    const d = await page.evaluate(async () => {
      const m = (window as unknown as InPage).mock;
      const b = await m.getBill('b104');
      const c = await m.getCustomer(b.customer.id);
      await m.updateCustomer(c.id, c.revision, { name: c.name, address: 'רחוב הדוגמה 7' });
      const a = await m.getAccount(b.account_id);
      const next = (await m.listCustomers()).find((x) => x.id !== c.id)!;
      await m.updateAccount(a.id, a.revision, { customer_id: next.id });
      return { id: (await m.correctBill('b104')).id, was: c.name, next: next.name };
    });
    await goTo(page, `${EL}/bills/${d.id}`);
    await screen(page, 'bill');
    await expect(page.locator('[data-elec-paper]')).toContainText(d.was);
    await expect(page.locator('[data-elec-paper]')).not.toContainText(d.next);
    await expect(page.locator('[data-account-customer]')).toContainText(d.was);
    await expect(page.locator('[data-account-customer]')).toContainText(d.next);
    await expect(page.locator('[data-changed-details] [data-field]')).toHaveCount(1);
    await expect(page.locator('[data-changed-details] [data-field="address"]')).toContainText('רחוב הדוגמה 7');
    errs.expectNone();
  });

  test('an ordinary draft says nothing about its customer', async ({ page }) => {
    await open(page, `${EL}/bills/b101`);
    await screen(page, 'bill');
    await expect(page.locator('[data-account-customer], [data-changed-details]')).toHaveCount(0);
  });
});

const DAYS = { from: '2026-08-01', to: '2026-08-31' };
async function water(page: Page, hash: string, opts: WaterMockOptions) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installWaterMock(page, opts);
  await page.goto('about:blank');
  await page.goto(waterUrl(hash));
}

test.describe('water: the same on its pages', () => {
  test('the warning, the reason and the way back', async ({ page }) => {
    await water(page, '/infra/water/accounts/ac1', { gaps: [{ ...DAYS, cancelled: true }] });
    await expect(gap(page)).toContainText('בלי חשבון. בוטל חשבון שכלל ימים מהם.', { timeout: 30_000 });
    await page.locator('[data-gap-give-up]').click();
    await page.locator('[data-dialog="give-up"] [data-reason]').fill('ויתור על החשבון');
    await page.locator('[data-dialog="give-up"] [data-confirm]').click();
    await expect(gap(page)).toHaveCount(0);
    await expect(page.locator('[data-given-up]')).toContainText('ויתור על החשבון');
    await page.locator('[data-take-back]').click();
    await expect(gap(page)).toHaveCount(1);
    await page.locator('[data-gap-draft]').click();
    await expect(page).toHaveURL(/#\/infra\/water\/bills\/[^/]+$/);
  });

  test('a reader without the bills right sees the days, without actions and without the decisions', async ({ page }) => {
    await water(page, '/infra/water/accounts/ac1', { gaps: [{ ...DAYS, cancelled: false }], rights: { can_bills: false } });
    await expect(gap(page)).toContainText('נמצאים בין חשבונות שהונפקו', { timeout: 30_000 });
    await expect(page.locator('[data-gap-draft], [data-gap-give-up], [data-given-up]')).toHaveCount(0);
  });

  test('whoever keeps the customers makes a draft of the days, and is not offered what the server refuses: to leave them without a bill', async ({ page }) => {
    const settled = { from: '2026-06-01', to: '2026-06-30', reason: 'היחידה הייתה ריקה', at: '2026-10-01T08:00:00Z', by: 'דנה' };
    await water(page, '/infra/water/accounts/ac1', { gaps: [{ ...DAYS, cancelled: true }], givenUp: [settled], modules: { customers: true },
      rights: { can_view: false, can_manage: false, can_configure: false, can_ack: false, can_bills: false }, holds: ['customers.manage', 'customers.bills'] });
    await expect(gap(page)).toContainText('בלי חשבון. בוטל חשבון שכלל ימים מהם.', { timeout: 30_000 });
    await expect(page.locator('[data-given-up]')).toContainText(settled.reason);
    await expect(page.locator('[data-gap-give-up], [data-take-back]')).toHaveCount(0);
    await page.locator('[data-gap-draft]').click();
    await expect(page).toHaveURL(/#\/infra\/water\/bills\/[^/]+$/);
  });

  test('the draft says what changed and whose the account is today', async ({ page }) => {
    await water(page, '/infra/water/accounts/ac1', {});
    const id = await page.evaluate(async () => ((await (await fetch('/api/v1/infra/water/bills')).json()) as { items: { id: string; state: string }[] }).items.find((b) => b.state === 'draft')!.id);
    await water(page, `/infra/water/bills/${id}`, { draft: { changed_details: [{ field: 'tax_id', was: '', now: '000000018' }], account_customer: { id: 'x', name: 'דייר לדוגמה' } } });
    await expect(page.locator('[data-account-customer]')).toContainText('דייר לדוגמה', { timeout: 30_000 });
    await expect(page.locator('[data-changed-details] [data-field="tax_id"]')).toContainText('000000018');
  });
});
