import { expect, test, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { settle } from './helpers/settle';
import { english, inLang } from './helpers/page-lang';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-PAID-AMOUNT-2830: how much was paid of a bill, on its page: a part, more than the sum, a refund, and taking a payment back (all is invented).
//   SHOTS=<folder> npx playwright test tests/evidence-bill-paid-amount-2830.spec.ts --workers=2
const DIR = process.env.SHOTS ?? 'test-results/bill-paid-amount';
async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `after-${name}-${info.project.name}.png`) });
}

interface Item { id: string; bill_id: string; number: string; direction: 'in' | 'out'; amount: string; on: string; reference: string; by: string; at: string; cancelled: { at: string; by: string; reason: string } | null }
const item = (id: string, amount: string, more: Partial<Item> = {}): Item => ({
  id, bill_id: 'b3', number: 'W-2026-0031', direction: 'in', amount, on: '2026-10-05', reference: 'העברה 7', by: 'רונה כהן', at: '2026-10-05T09:00:00Z', cancelled: null, ...more });
const NONE = { items: [] as Item[], recorded: true, received: '0.00', left: '100.00', over: '0.00', next: 'in', to_refund: null as string | null, tell_to: 0 };
type State = { state?: string; paid?: { at: string; reference: string } | null; payments: typeof NONE | (Omit<typeof NONE, 'received' | 'left' | 'over'> & { received: null; left: null; over: null }); paid_before_moved?: boolean };

/** `after`: what the bill is once something was written. `lose`: the first answer never comes. */
async function bill(page: Page, now: State, after: State = now, o: { lang?: 'he' | 'en'; theme?: 'light' | 'dark'; lose?: boolean } = {}) {
  const sent: { path: string; body: Record<string, unknown> }[] = [];
  const kept: Record<string, Record<string, unknown>> = { b3: { total: '100.00', ...now } };
  await installWaterMock(page, { bill: kept });
  await page.route(/\/water\/bills\/b3\/(paid|payments)/, async (route) => {
    sent.push({ path: new URL(route.request().url()).pathname.replace(/^.*\/bills\/b3/, ''), body: route.request().postDataJSON() as Record<string, unknown> });
    if (o.lose && sent.length === 1) return route.abort();
    Object.assign(kept.b3, after);
    const got = await page.evaluate(async (u) => (await fetch(u)).json() as Promise<unknown>, route.request().url().replace(/\/b3\/.*$/, '/b3'));
    return route.fulfill({ json: got });
  });
  if (o.lang === 'en') await english(page);
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b3', 'classic', o.theme ?? 'light'));
  await inLang(page, o.lang ?? 'he');
  await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 20_000 });
  return sent;
}
const dialog = (page: Page) => page.locator('[data-dialog="paid"]');
const back = (page: Page) => page.locator('[data-dialog="payment-cancel"]');
const card = (page: Page) => page.locator('[data-card="payments"]');
const inside = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
test.describe.configure({ timeout: 180_000 });

for (const [lang, theme, will, left] of [['he', 'light', 'יישאר לתשלום 60.00 ₪', 'נשאר לתשלום'], ['he', 'dark', 'יישאר לתשלום 60.00 ₪', 'נשאר לתשלום'], ['en', 'light', '60.00 ₪ is left to pay', 'Left to pay']] as const) {
  test(`a part is written and the rest is still to pay, ${lang} ${theme}`, async ({ page }, info) => {
    const sent = await bill(page, { payments: NONE }, { payments: { ...NONE, items: [item('p1', '40.00')], received: '40.00', left: '60.00' } }, { lang, theme });
    await expect(card(page), 'nothing was paid, so there is nothing to list').toHaveCount(0);
    await page.locator('[data-act="paid"]').click();
    const amount = dialog(page).locator('[data-amount]');
    await expect(amount, 'the whole of what is left is suggested').toHaveValue('100.00');
    await amount.fill('40');
    await expect(dialog(page).locator('[data-pay-will]')).toContainText(will);
    await shot(page, info, `part-asked-${lang}-${theme}`);
    await dialog(page).locator('[data-reference]').fill('העברה 7');
    await dialog(page).locator('[data-confirm]').click();
    await expect(card(page).locator('[data-payments-sum="received"]')).toHaveText('40.00 ₪');
    await expect(card(page).locator('[data-payments-sum="left"]')).toHaveText('60.00 ₪');
    await expect(card(page)).toContainText(left);
    expect(sent.map((s) => [s.path, s.body.amount, s.body.reference])).toEqual([['/paid', '40.00', 'העברה 7']]);
    expect(String(sent[0].body.client_request_id)).toMatch(/^[A-Za-z0-9_-]{8,80}$/);
    expect(await inside(page)).toBe(true);
    await card(page).scrollIntoViewIfNeeded();
    await shot(page, info, `part-${lang}-${theme}`);
  });
}

test('more than is left is asked about again, and what is no sum of money is not sent', async ({ page }, info) => {
  const sent = await bill(page, { payments: NONE });
  await page.locator('[data-act="paid"]').click();
  const amount = dialog(page).locator('[data-amount]'), save = dialog(page).locator('[data-confirm]');
  for (const wrong of ['', '0', '-5', '1.234', '100,50', 'אלף']) {
    await amount.fill(wrong);
    await expect(save, wrong).toHaveAttribute('disabled', '');
  }
  await amount.fill('110');
  await expect(dialog(page).locator('[data-pay-will] .alert')).toContainText('10.00 ₪');
  await expect(save).toContainText('רישום בכל זאת');
  await shot(page, info, 'over-asked');
  await amount.fill('100.00');
  await expect(dialog(page).locator('[data-pay-will]')).toContainText('החשבון יסומן כשולם');
  expect(sent).toEqual([]);
});

test('an answer that was lost is asked for again with the same id', async ({ page }) => {
  const sent = await bill(page, { payments: NONE }, { state: 'paid', payments: { ...NONE, items: [item('p1', '100.00')], received: '100.00', left: '0.00' } }, { lose: true });
  await page.locator('[data-act="paid"]').click();
  await dialog(page).locator('[data-confirm]').click();
  await expect(dialog(page).locator('.alert')).toBeVisible();
  await dialog(page).locator('[data-confirm]').click();
  await expect(card(page).locator('[data-payments-sum="received"]')).toHaveText('100.00 ₪');
  expect(sent).toHaveLength(2);
  expect(sent[1].body).toEqual(sent[0].body);
});

test('a payment is cancelled with a reason and stays in the list', async ({ page }, info) => {
  const p = item('p1', '100.00');
  const sent = await bill(page, { state: 'paid', paid: { at: '2026-10-05', reference: 'העברה 7' }, payments: { ...NONE, items: [p], received: '100.00', left: '0.00' } },
    { state: 'issued', paid: null, payments: { ...NONE, items: [{ ...p, cancelled: { at: '2026-10-07T08:00:00Z', by: 'רונה כהן', reason: 'נרשם בחשבון הלא נכון' } }] } });
  await card(page).locator('[data-payment-cancel]').click();
  await expect(back(page).locator('[data-confirm]')).toHaveAttribute('disabled', '');
  await back(page).locator('[data-reason]').fill('נרשם בחשבון הלא נכון');
  await shot(page, info, 'cancel-asked');
  await back(page).locator('[data-confirm]').click();
  await expect(card(page).locator('[data-payment="p1"][data-cancelled]')).toContainText('נרשם בחשבון הלא נכון');
  await expect(card(page).locator('[data-payment-cancel]'), 'it is cancelled once').toHaveCount(0);
  expect(sent.map((s) => [s.path, s.body.reason])).toEqual([['/payments/p1/cancel', 'נרשם בחשבון הלא נכון']]);
  await card(page).scrollIntoViewIfNeeded();
  await shot(page, info, 'cancelled');
});

test('a mark without a sum says so, and can be taken back', async ({ page }, info) => {
  const sent = await bill(page, { state: 'paid', paid: { at: '2026-10-05', reference: '' }, payments: { ...NONE, recorded: false, received: null, left: null, over: null } }, { state: 'issued', paid: null, payments: NONE });
  await expect(card(page).locator('[data-payment="mark"]')).toContainText('הסכום לא נרשם');
  await expect(card(page).locator('[data-payments-sum]')).toHaveCount(0);
  await shot(page, info, 'no-sum');
  await card(page).locator('[data-payment-cancel]').click();
  await back(page).locator('[data-reason]').fill('נלחץ בטעות');
  await back(page).locator('[data-confirm]').click();
  await expect(card(page)).toHaveCount(0);
  expect(sent.map((s) => s.path)).toEqual(['/paid/cancel']);
});

test('a credit is said and can be written as refunded', async ({ page }, info) => {
  const over = { ...NONE, items: [item('p1', '110.00')], received: '110.00', left: '0.00', over: '10.00', next: 'out', to_refund: '10.00' };
  const sent = await bill(page, { state: 'paid', paid: { at: '2026-10-05', reference: '' }, payments: over },
    { payments: { ...over, items: [...over.items, item('p2', '10.00', { direction: 'out', on: '2026-10-09' })], received: '100.00', over: '0.00', next: 'in', to_refund: null } });
  await expect(card(page).locator('[data-payments-sum="over"]')).toHaveText('10.00 ₪');
  await page.locator('[data-act="refund"]').click();
  await expect(dialog(page).locator('[data-amount]')).toHaveValue('10.00');
  await expect(dialog(page)).toContainText('כמה הוחזר');
  await shot(page, info, 'refund-asked');
  await dialog(page).locator('[data-confirm]').click();
  await expect(card(page).locator('[data-payment="p2"]')).toContainText('החזר');
  await expect(page.locator('[data-act="refund"]')).toHaveCount(0);
  expect(sent.map((s) => [s.path, s.body.amount])).toEqual([['/paid', '10.00']]);
});

test('many payments: the newest are seen, and the rest when asked', async ({ page }) => {
  await bill(page, { payments: { ...NONE, items: Array.from({ length: 6 }, (_, i) => item(`p${i}`, '10.00')), received: '60.00', left: '40.00' } });
  await expect(card(page).locator('[data-payment]')).toHaveCount(3);
  await card(page).locator('[data-payments-all]').click();
  await expect(card(page).locator('[data-payment]')).toHaveCount(6);
});

test('what was paid before it has changed since: the page says so', async ({ page }) => {
  await bill(page, { payments: NONE, paid_before_moved: true });
  await expect(page.locator('[data-paid-moved]')).toBeVisible();
});

// BILL-PAYMENT-TELL-2830: whoever cancels a payment may also tell the resident; it is off every time the window opens
for (const [lang, theme] of [['he', 'light'], ['he', 'dark'], ['en', 'light']] as const)
  test(`telling the resident is a choice, and off, ${lang} ${theme}`, async ({ page }, info) => {
    const sent = await bill(page, { payments: { ...NONE, items: [item('p1', '40.00')], received: '40.00', left: '60.00', tell_to: 1 } }, undefined, { lang, theme });
    const open = () => card(page).locator('[data-payment-cancel]').first().click();
    const tell = back(page).locator('[data-tell]');
    await open();
    await expect(tell).toContainText(lang === 'he' ? 'לשלוח לדייר הודעה שאישור התשלום בוטל' : 'Send the resident a message that the payment confirmation was cancelled');
    await expect(tell.getByRole('checkbox')).not.toBeChecked();
    await tell.getByRole('checkbox').click();
    await expect(tell.getByRole('checkbox')).toBeChecked();
    await shot(page, info, `tell-${lang}-${theme}`);
    await back(page).locator('[data-cancel]').click();
    await open();
    await expect(tell.getByRole('checkbox'), 'the choice is made each time').not.toBeChecked();
    await back(page).locator('[data-reason]').fill('נרשם בטעות');
    await back(page).locator('[data-confirm]').click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0].body.tell, 'not chosen, so not sent').toBeUndefined();
    await expect(back(page).locator('[data-confirm]'), 'the answer came').toBeHidden();
    await open();
    await tell.getByRole('checkbox').click();
    await back(page).locator('[data-reason]').fill('נרשם בטעות');
    await back(page).locator('[data-confirm]').click();
    await expect.poll(() => sent[1]?.body.tell).toBe(true);
    await expect(back(page).locator('[data-confirm]'), 'and it is not left on its way').toBeHidden();
  });

test('nobody to tell, or a refund: nothing is offered', async ({ page }) => {
  await bill(page, { payments: { ...NONE, items: [item('p1', '40.00')], received: '40.00', left: '60.00', tell_to: 0 } });
  await card(page).locator('[data-payment-cancel]').click();
  await expect(back(page).locator('[data-reason]')).toBeVisible();
  await expect(back(page).locator('[data-tell]')).toHaveCount(0);
  await bill(page, { payments: { ...NONE, items: [item('r1', '40.00', { direction: 'out' })], tell_to: 1 } });
  await card(page).locator('[data-payment-cancel]').click();
  await expect(back(page).locator('[data-reason]')).toBeVisible();
  await expect(back(page).locator('[data-tell]')).toHaveCount(0);
});
