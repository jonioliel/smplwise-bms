import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { customerOf } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { partsWire, rowsWire, unitWire } from './customer-card-wire';
import { EL, noOverflow, open, screen } from './electricity-ui';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { at } from './page-access-mock';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-CORRECTED-LIST-2820: a paid bill that was corrected - the tile "paid" of the water bills, the customers and the card (all is invented).
// By hand: 743.40 paid and 460.20 now: 283.20 to refund. 100.00 paid and 150.00 now: 50.00 to add, a part of what is to pay (350.00 with an ordinary bill of 300.00).
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. In all the sizes: the gate reads them from the next line.
//   SHOTS=<folder> npx playwright test tests/evidence-bill-corrected-list-2820.spec.ts --workers=2 --project=desktop --project=tablet --project=mobile
// BEFORE=1: the answers of 2.81, for the pictures of before; run it on that version. Nothing is checked then.
const BEFORE = !!process.env.BEFORE;
const DIR = process.env.SHOTS ?? 'test-results/bill-corrected-list';
async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${BEFORE ? 'before' : 'after'}-${name}-${info.project.name}.png`) });
}
/** The elements whose words are cut, through the shadow root of `host`. */
const cut = (page: Page, host: string, what: string) => page.locator(host).first().evaluate((h, w) =>
  [...((h.shadowRoot ?? h).querySelectorAll<HTMLElement>(w))].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1).map((e) => e.textContent?.trim()), what);

const KINDS = {
  refund: { now: { open: '1696.90', paid: '1291.61', corrected: { paid: '1008.41', to_refund: '283.20' } }, was: { open: '2157.10', paid: '548.21' }, he: ['לאחר תיקון 1,008.41 ₪', 'להחזר 283.20 ₪'], en: ['After correction 1,008.41 ₪', 'Refund due 283.20 ₪'] },
  both: { now: { open: '1746.90', paid: '1391.61', corrected: { paid: '1158.41', to_refund: '283.20', to_add: '50.00' } }, was: { open: '2307.10', paid: '548.21' },
    he: ['לאחר תיקון 1,158.41 ₪', 'להחזר 283.20 ₪', 'להשלמה 50.00 ₪'], en: ['After correction 1,158.41 ₪', 'Refund due 283.20 ₪', 'Balance due 50.00 ₪'] },
  marked: { now: { open: '1696.90', paid: '1008.41', refund_marked: '283.20' }, was: { open: '1696.90', paid: '1008.41' }, he: ['סומנו כשולמו עם 283.20 ₪ להחזר'], en: ['Marked as paid with 283.20 ₪ to refund'] },
} as const;

async function waterBills(page: Page, sums: object | undefined, lang: 'he' | 'en', theme: 'light' | 'dark') {
  await installWaterMock(page, { sums });
  if (lang === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } }));
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills', 'classic', theme));
  await expect(page.locator('[data-tiles]')).toBeVisible({ timeout: 20_000 });
}

for (const [kind, k] of Object.entries(KINDS)) {
  for (const [lang, theme] of [['he', 'light'], ['he', 'dark'], ['en', 'light']] as const) {
    test(`the tile says what was paid, the sum after the correction and the difference: ${kind}, ${lang} ${theme}`, async ({ page }, info) => {
      await waterBills(page, BEFORE ? k.was : k.now, lang, theme);
      await shot(page, info, `tile-${kind}-${lang}-${theme}`);
      if (BEFORE) return;
      await expect(page.locator('[data-bt="paid"]')).toHaveText({ refund: '1,291.61', both: '1,391.61', marked: '1,008.41' }[kind]!);
      const said = page.locator('[data-bt="corrected"] > span');
      await expect(said).toHaveCount(k[lang].length);
      for (const [i, words] of k[lang].entries()) await expect(said.nth(i)).toContainText(words);
      expect(await page.locator('[data-bt="corrected"]').evaluate((e) => [e, ...e.querySelectorAll('span')].filter((x) => x.scrollWidth > x.clientWidth + 1).length), 'nothing is cut').toBe(0);
    });
  }
}

test('while no such bill waits the tile is as it was', async ({ page }) => {
  test.skip(BEFORE);
  await waterBills(page, undefined, 'he', 'light');
  await expect(page.locator('[data-bt="paid"]')).toHaveText('548.21');
  await expect(page.locator('[data-bt="corrected"]')).toHaveCount(0);
});

const c = customerOf('c1', 'demo');
const bill = { account_id: 'a1', starts_on: '2026-10-01', ends_on: '2026-10-31', due_date: '2027-01-15' };
const items = [
  { ...bill, id: 'add', utility: 'water', number: '2026-10-1002B', total: '150.00', ...(BEFORE ? { state: 'open' } : { state: 'corrected', due_date: null, to_pay: '50.00', difference: '50.00', refund_marked: '90.00' }) },
  { ...bill, id: 'usual', utility: 'power', number: '2026-11-1002A', starts_on: '2026-11-01', ends_on: '2026-11-30', total: '300.00', state: 'open' },
  { ...bill, id: 'refund', utility: 'power', number: '2026-10-1002B', total: '460.20', ...(BEFORE ? { state: 'open' } : { state: 'corrected', due_date: null, to_pay: '0.00', difference: '-283.20' }) },
  { ...bill, id: 'marked', utility: 'water', number: '2026-09-1002B', starts_on: '2026-09-01', ends_on: '2026-09-30', total: '410.00', state: 'paid' },
];
const owed = BEFORE ? { to_pay: '910.20', open: 3, late: 0 } : { to_pay: '350.00', open: 2, late: 0, to_refund: '283.20', to_add: '50.00', refund_marked: '90.00' };

for (const [lang, theme] of [['he', 'light'], ['he', 'dark'], ['en', 'light']] as const) {
  const [refund, add] = lang === 'he' ? ['להחזר 283.20 ₪', 'להשלמה 50.00 ₪'] : ['Refund due 283.20 ₪', 'alance due 50.00 ₪'];
  test(`the list of customers and the card say it, ${lang} ${theme}`, async ({ page }, info) => {
    await bills(page, lang);
    const parts = partsWire(c);
    await page.route(`**/api/v1/customers/${c.id}/parts`, (r) => r.fulfill({ json: { ...parts, bills: { ...owed, items }, dues: [] } }));
    const rows = rowsWire();
    for (const row of rows.items) if (row.id === c.id) Object.assign(row, { bills: owed });
    await page.route('**/api/v1/customers/overview', (r) => r.fulfill({ json: rows }));
    await gotoApp(page, at('/infra/electricity/customers', theme));
    const row = page.locator(`customer-list-view [data-customer-row="e-${c.id}"]`);
    await expect(row).toBeVisible({ timeout: 20_000 });
    await shot(page, info, `list-${lang}-${theme}`);
    if (!BEFORE) {
      await expect(row.locator('[data-difference]')).toContainText(refund);
      await expect(row.locator('[data-difference]')).toContainText(add);
      await expect(row.locator('[data-difference]'), 'a refund that was marked stays').toContainText('90.00');
      await expect(page.locator('customer-list-view [data-difference]'), 'only of whoever has such a bill').toHaveCount(1);
      expect(await cut(page, 'customer-list-view', '.sides, .sides span')).toEqual([]);
    }
    await row.locator('a').first().click();
    const card = page.locator('customer-card-view');
    await expect(card).toBeVisible({ timeout: 20_000 });
    if (info.project.name === 'mobile') await card.locator('[data-open="bills"]').click();
    if (info.project.name === 'tablet') { // the card shows two parts at a time there: the bills are behind the second tab, the tiles are over both
      await expect(card.locator('[data-part]').first()).toBeVisible({ timeout: 20_000 });
      await card.getByRole('tab').nth(1).click();
    }
    // the list has pages where the room is small: each bill is looked for from the first one
    const line = async (sum: string) => {
      const one = card.locator('[data-fit="bills"] [role="listitem"]', { hasText: sum }), pager = card.locator('[data-fit="bills"] + sw-pager');
      const turn = async (way: 'prev' | 'next') => {
        const key = pager.locator(`[data-pager-${way}]`);
        while (!(await one.count()) && (await key.count()) && (await key.isEnabled())) await key.click();
      };
      await turn('prev');
      await turn('next');
      return one;
    };
    await expect(card.locator('[role="listitem"]').first()).toBeVisible({ timeout: 20_000 });
    await shot(page, info, `card-${lang}-${theme}`);
    if (BEFORE) return;
    await expect(await line('460.20')).toContainText(refund);
    const both = await line('150.00');
    await expect(both).toContainText(add);
    await expect(both, 'both, and neither hides the other').toContainText('90.00');
    if (info.project.name !== 'mobile') await expect(card.locator('.kpi [data-difference]')).toHaveCount(3);
    expect(await cut(page, 'customer-card-view', '.kpi [data-difference], [role="listitem"] small, [role="listitem"] .tag')).toEqual([]);
  });
}

test('the strip of the unit says it', async ({ page }, info) => {
  await residents(page, true, 'he', ['energy.view', 'energy.bills', 'energy.manage', 'water.view', 'water.manage', 'water.bills']);
  await page.route('**/api/v1/customers/units/u412', (r) => r.fulfill({ json: { ...unitWire('u412'), bills: owed } }));
  await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
  const strip = page.locator('customer-unit-strip').first();
  await expect(strip).toContainText(BEFORE ? '910.20' : '350.00', { timeout: 20_000 });
  await shot(page, info, 'unit-he-light');
  if (!BEFORE && await strip.locator('dl').count()) await expect(strip).toContainText('283.20');
});

for (const [lang, words] of [['he', 'כדאי לסמן אחרי שהכסף הוחזר'], ['en', 'after the money was returned']] as const) {
  test(`before a corrected bill is marked as paid the refund is said, electricity, ${lang}`, async ({ page }, info) => {
    test.skip(BEFORE);
    if (lang === 'en') await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await open(page, `${EL}/bills/b106`); // it was marked as paid
    await screen(page, 'bill');
    for (const act of ['correct', 'issue']) {
      await page.locator(`[data-act="${act}"]`).click();
      await page.locator(`[data-dialog="${act}"] [data-confirm]`).click();
      await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', act === 'issue' ? 'issued' : 'draft');
    }
    await page.locator('[data-act="paid"]').click();
    const said = page.locator('[data-dialog="paid"] [data-mark-difference]');
    const way = await page.locator('[data-elec="bill"] [data-paid-difference]').first().getAttribute('data-paid-difference');
    await expect(said).toHaveCount(way === 'none' ? 0 : 1);
    if (way === 'refund') await expect(said).toContainText(words);
    await noOverflow(page);
    await shot(page, info, `mark-electricity-${lang}`);
  });

  test(`before a corrected bill is marked as paid the refund is said, water, ${lang}`, async ({ page }, info) => {
    test.skip(BEFORE);
    await installWaterMock(page, { paidBefore: { number: 'W-2026-0028', total: '743.40', on: '2026-10-02', difference: '-283.20' } });
    if (lang === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } }));
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b3'));
    await page.locator('[data-act="paid"]').click();
    await expect(page.locator('[data-dialog="paid"] [data-mark-difference]')).toContainText(words);
    await expect(page.locator('[data-dialog="paid"] [data-mark-difference]')).toContainText('283.20');
    await shot(page, info, `mark-water-${lang}`);
  });
}
