import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { customerOf } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { partsWire, rowsWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { mockP3 } from './home-v3p3-mocks';
import { at } from './page-access-mock';

// BILL-PAID-DIFFERENCE-2820: a bill that corrects a paid one, on the customer's card and in the list of the home (every name and sum is invented).
// By hand: 743.40 paid and 460.20 now leaves nothing; 100.00 paid and 150.00 now leaves 50.00; an ordinary bill of 300.00. Together 350.00.
//   SHOTS=<folder> npx playwright test tests/evidence-bill-paid-difference-2820.spec.ts --workers=2

const DIR = process.env.SHOTS ?? 'test-results/bill-paid-difference';
const shot = (page: Page, info: TestInfo, name: string) => page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });

const c = customerOf('c1', 'demo');
const item = { account_id: 'a1', starts_on: '2026-10-01', ends_on: '2026-10-31' };
const items = [
  { ...item, id: 'add', utility: 'water', number: '2026-10-1002B', due_date: null, total: '150.00', state: 'corrected', to_pay: '50.00', difference: '50.00' },
  { ...item, id: 'usual', utility: 'power', number: '2026-11-1002A', starts_on: '2026-11-01', ends_on: '2026-11-30', due_date: '2027-01-15', total: '300.00', state: 'open' },
  { ...item, id: 'refund', utility: 'power', number: '2026-10-1002B', due_date: null, total: '460.20', state: 'corrected', to_pay: '0.00', difference: '-283.20' },
];

async function card(page: Page, info: TestInfo, lang: 'he' | 'en', theme: 'light' | 'dark') {
  await bills(page, lang);
  const parts = partsWire(c);
  const owed = { to_pay: '350.00', open: 2, late: 0 };
  await page.route(`**/api/v1/customers/${c.id}/parts`, (r) => r.fulfill({ json: { ...parts, bills: { ...owed, items }, dues: [] } }));
  const rows = rowsWire();
  for (const row of rows.items) if (row.id === c.id) row.bills = owed;
  await page.route('**/api/v1/customers/overview', (r) => r.fulfill({ json: rows }));
  await gotoApp(page, at(`/infra/electricity/customers/e-${c.id}${info.project.name === 'mobile' ? '?part=bills' : ''}`, theme));
  const box = page.locator('customer-card-view');
  await expect(box.locator('[data-part]').first()).toBeVisible({ timeout: 20_000 });
  // The bills stand beside the other parts on a desktop, and behind the second tab on a tablet (two parts at a time, CUSTOMER-CARD-2780).
  if (info.project.name === 'tablet') await box.getByRole('tab').nth(1).click();
  await expect(box.locator('[data-part="bills"] [role="listitem"]', { hasText: '150.00' })).toBeVisible({ timeout: 20_000 });
  await settle(page);
  return box;
}

for (const [lang, corrected, left] of [['he', 'תוקן אחרי תשלום', 'להשלמה'], ['en', 'Corrected after payment', 'Balance due']] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`the card says which bill was corrected after it was paid, and counts what is left, ${lang} ${theme}`, async ({ page }, info) => {
      const box = await card(page, info, lang, theme);
      await expect(box.getByText(corrected, { exact: true })).toHaveCount(2);
      await expect(box.getByText(left).first()).toContainText('50');
      const cut = await box.evaluate((h) => [...(h.shadowRoot?.querySelectorAll<HTMLElement>('.tag') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      expect(cut, 'the words are whole').toEqual([]);
      await shot(page, info, `card-${lang}-${theme}`);
    });
  }
}

test('the list of the home does not ask for a paid bill again', async ({ page }, info) => {
  await mockP3(page, {});
  await page.route('**/api/v1/energy/accounts/*/periods?**', async (r) => {
    const bill = { id: 'b', account_id: 'a', account_name: 'בית', customer: { id: 'e', customer_number: '1002', name: 'דנה לוי' }, number: 'n', revision: 2, state: 'issued', origin: 'manual', issue_date: '2026-11-02',
      due_date: '2026-11-15', kwh: '700', replaces_bill_id: 'a0', replaced_by_bill_id: null, row_version: 1, created_at: '', updated_at: '', waits_for: null, waits_for_period: null };
    const month = (from: string, to: string, more: object) => ({ from, to, end_exclusive: '', state: 'billed', bill: { ...bill, id: from, period: { from, to }, ...more } });
    await r.fulfill({ json: { periods: [month('2026-10-01', '2026-10-31', { total: '460.20', after_payment: true }), month('2026-09-01', '2026-09-30', { total: '300.00' })] } });
  });
  await page.goto('/#/home/bills');
  const rows = page.locator('sw-home .blr');
  await expect(rows).toHaveCount(2, { timeout: 20_000 });
  const [fixed, usual] = [rows.filter({ hasText: '460' }), rows.filter({ hasText: '300' })];
  await expect(fixed).toContainText('תוקן אחרי תשלום');
  await expect(fixed).not.toContainText('לתשלום');
  await expect(usual).toContainText('לתשלום עד 15.11.2026');
  await settle(page);
  await shot(page, info, 'home-bills');
});
