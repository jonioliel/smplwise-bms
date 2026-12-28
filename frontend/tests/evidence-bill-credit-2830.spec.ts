import { expect, test, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { settle } from './helpers/settle';
import { english, inLang } from './helpers/page-lang';
import { EL, open, screen } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-CREDIT-NEXT-2830: what was paid above a bill comes off the next one, on the pages of an electricity and a water bill and in the settings (all is invented).
// Needs the vite dev server: the electricity pages are opened on their harness page, which is not part of a build.
//   --project=desktop --project=tablet --project=mobile
//   SHOTS=<folder> npx playwright test tests/evidence-bill-credit-2830.spec.ts --workers=2
const DIR = process.env.SHOTS ?? 'test-results/bill-credit';
async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `after-${name}-${info.project.name}.png`), fullPage: true });
}
const inside = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

// 424.80 less 10.00 = 414.80, by hand
const CREDIT = { items: [{ bill_id: 'b1', number: '2026-10-1007', amount: '10.00' }], total: '10.00', to_pay: '414.80' };
const PAYMENTS = { recorded: true, received: '0.00', credit_in: '10.00', credit_out: null as string | null, over_goes_on: true, tell_to: 0, left: '414.80', over: '0.00', next: 'in', to_refund: null, items: [
  { id: 'c1', bill_id: 'x', number: '2026-11-1007', direction: 'in', amount: '10.00', on: '2026-12-10', reference: '', by: 'רונה כהן', at: '2026-12-10T09:00:00Z', cancelled: null, credit: { bill_id: 'b1', number: '2026-10-1007' }, returns: [] as object[] }] };
/** The bill on the page with other details, as the server would send them. */
const give = (page: Page, change: { credit?: object | null; top?: object }) => page.evaluate(({ credit, top }) => {
  const all = (root: Document | ShadowRoot): Element[] => [...root.querySelectorAll('*')].flatMap((el) => [el, ...(el.shadowRoot ? all(el.shadowRoot) : [])]);
  for (const el of all(document) as (Element & { bill?: { snapshot?: { totals: object } } })[])
    if (el.bill?.snapshot) el.bill = { ...el.bill, total: '424.80', ...top, snapshot: { ...el.bill.snapshot, totals: { ...el.bill.snapshot.totals, total: '424.80' }, ...(credit ? { credit } : {}) } } as typeof el.bill;
}, change);
const water = async (page: Page, o: { lang?: 'he' | 'en'; theme?: 'light' | 'dark' } = {}) => {
  await installWaterMock(page, {});
  if (o.lang === 'en') await english(page);
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b3', 'classic', o.theme ?? 'light'));
  await inLang(page, o.lang ?? 'he');
  await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 20_000 });
};
test.describe.configure({ timeout: 180_000 });

for (const [lang, theme] of [['he', 'light'], ['he', 'dark'], ['en', 'light']] as const)
  test(`a water bill that a credit comes off: the bill, the credit, and what is to pay, ${lang} ${theme}`, async ({ page }, info) => {
    await water(page, { lang, theme });
    await give(page, { credit: CREDIT, top: { payments: PAYMENTS } });
    for (const where of ['[data-bill-details]', '[data-paper-credit]']) {
      await expect(page.locator(`${where} [data-credit]`)).toContainText('10.00');
      await expect(page.locator(`${where} [data-credit-to-pay]`)).toContainText('414.80');
    }
    await expect(page.locator('[data-bill-paper] .tot'), 'the bill itself is whole').toContainText('424.80');
    await expect(page.locator('[data-bill-paper] .tot')).toContainText(lang === 'he' ? 'סה״כ החשבון' : 'Bill total');
    const card = page.locator('[data-card="payments"]');
    await expect(card.locator('[data-payments-sum="credit_in"]')).toContainText('10.00');
    await expect(card.locator('[data-payments-sum="received"]'), 'no money came in').toHaveCount(0);
    await expect(card.locator('[data-payment="c1"]')).toContainText('2026-10-1007');
    await expect(card.locator('[data-payment-cancel]'), 'a credit is not a payment that can be cancelled').toHaveCount(0);
    expect(await inside(page)).toBe(true);
    await shot(page, info, `water-${lang}-${theme}`);
  });

test('the electricity bill says it on its paper, and before it is issued', async ({ page }, info) => {
  await open(page, `${EL}/bills/b103`);
  await screen(page, 'bill');
  await give(page, { credit: CREDIT, top: { payments: PAYMENTS } });
  const paper = page.locator('[data-elec-paper]');
  await expect(paper.locator('.big')).toContainText('סה״כ החשבון');
  await expect(paper.locator('[data-paper-credit]')).toContainText('זכות מתשלום עודף בחשבון');
  await expect(paper.locator('[data-paper-credit] .res')).toContainText('414.80');
  await expect(page.locator('[data-bill-details] [data-credit-to-pay]')).toContainText('414.80');
  await shot(page, info, 'electricity');
});

test('before the overpayment is taken back the window names the bills that will ask for it again', async ({ page }, info) => {
  await water(page);
  await give(page, { top: { payments: { ...PAYMENTS, received: '110.00', credit_in: null, credit_out: '10.00', left: '0.00', items: [
    { ...PAYMENTS.items[0], id: 'p1', amount: '110.00', reference: 'העברה 7', credit: null, returns: [
      { bill_id: 'b4', number: '2026-11-1007', amount: '6.00', reopens: false }, { bill_id: 'b5', number: '2026-11-1008', amount: '4.00', reopens: true }] },
    { ...PAYMENTS.items[0], id: 'c2', direction: 'out', credit: { bill_id: 'b4', number: '2026-11-1007' } }] } } });
  const card = page.locator('[data-card="payments"]');
  await expect(card.locator('[data-payments-sum="credit_out"]')).toContainText('10.00');
  await expect(card.locator('[data-payment-cancel]')).toHaveCount(1);
  await card.locator('[data-payment-cancel]').click();
  const says = page.locator('[data-dialog="payment-cancel"] [data-returns]');
  await expect(says).toContainText('חשבון 2026-11-1007 יבקש עוד 6.00 ₪');
  await expect(says).toContainText('חשבון 2026-11-1008 כבר מסומן כשולם. הוא ייפתח מחדש ויבקש עוד 4.00 ₪');
  await shot(page, info, 'take-back');
});

test('more than is left: where the rest goes is said by the setting', async ({ page }) => {
  await water(page);
  const says = page.locator('[data-dialog="paid"] [data-pay-will]');
  for (const [goes, words] of [[true, 'ותרד מהחשבון הבא שלו'], [false, 'ולא תקוזז מחשבון אחר']] as const) {
    await give(page, { top: { state: 'issued', payments: { ...PAYMENTS, items: [], credit_in: null, left: '424.80', over_goes_on: goes } } });
    await page.locator('[data-act="paid"]').click();
    await page.locator('[data-dialog="paid"] [data-amount]').fill('434.80');
    await expect(says).toContainText(words);
    await page.locator('[data-dialog="paid"] [data-cancel]').click();
  }
});

test('the credit changed since the bill was issued: the page says so', async ({ page }) => {
  await water(page);
  await give(page, { credit: CREDIT, top: { credit_moved: true } });
  await expect(page.locator('[data-credit-moved]')).toBeVisible();
});

test('the setting: comes off the next bill by default, or only shown', async ({ page }, info) => {
  await open(page, '/system/infra/business');
  await screen(page, 'settings-business');
  const all = page.locator('[data-overpaid]');
  await expect(all.locator('[data-overpaid-as="next_bill"]')).toHaveAttribute('aria-pressed', 'true');
  await all.locator('[data-overpaid-as="show"]').click();
  await all.scrollIntoViewIfNeeded();
  await shot(page, info, 'setting');
  await page.locator('[data-save]').click();
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
  await expect(all.locator('[data-overpaid-as="show"]')).toHaveAttribute('aria-pressed', 'true');
});
