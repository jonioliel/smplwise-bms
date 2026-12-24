import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { at } from './page-access-mock';

// CUSTOMER-ROLE-2800: the screens of a person who holds the built-in role "customer management" and nothing else. The server refuses by itself
// (tests/test_customer_role_2800.py); here: the screens open on what the role has, draw no button that would be refused, and ask for nothing
// that is closed. Every name and number is invented.
//   npx playwright test tests/customer-role-2800.spec.ts --workers=1        SW_SHOTS=<folder> keeps a picture of every state
const ROLE = { id: 'rona', name: 'רונה', permissions: ['customers.manage', 'customers.bills', 'tenants.view'] };
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const phone = () => test.info().project.name === 'mobile';

/** What the role has no way to: the prices, the settings, the meters with their readings, and the residents' own details. */
const CLOSED = [
  /^energy\/(tariffs|tou|vat-rates|calendar|settings|candidates|meters|consumption|connect|measurements|meter-tree|control|totals|auto-runs)(\/|$)/, /^energy\/billing-settings$/,
  /^infra\/water\/(billing|tariffs|candidates|meters|consumption|settings|events|alerts)(\/|$)/, /^tenants\/(settings|cards\/[^/]+\/(phones?|file|reveal))(\/|$)/,
];
/** Everything the screens asked for that the server refuses to this role. */
function watch(page: Page): string[] {
  const asked: string[] = [];
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname.split('/api/v1/')[1] ?? '';
    if (CLOSED.some((c) => c.test(p))) asked.push(`${r.method()} ${p}`);
  });
  return asked;
}
const shot = async (page: Page, name: string, lang: string) => {
  const out = process.env.SW_SHOTS;
  if (!out) return;
  mkdirSync(out, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, `${name}-${lang}-${test.info().project.name}.png`) });
};
const whole = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll').toBe(true);

const CHOICES = { tariffs: [{ id: 't1', name: 'תעריף הבניין' }, { id: 't2', name: 'תעריף לילה' }], meters: [{ id: 'm1', name: 'מונה קומה 3' }, { id: 'm2', name: 'מונה קומה 4' }] };
async function world(page: Page, lang: 'he' | 'en') {
  const asked = watch(page);
  const mock = await bills(page, lang, true, ROLE);
  await page.route('**/api/v1/customers/account-choices*', (route) => json(route, CHOICES));
  await page.route(/\/api\/v1\/energy\/(accounts|bills)(\?|$)/, (route) => (route.request().method() === 'GET' ? json(route, { items: [], total: 0 }) : route.fallback()));
  return { asked, mock };
}

for (const lang of ['he', 'en'] as const) {
  const say = (he: string, en: string) => (lang === 'he' ? he : en);

  test.describe(lang, () => {
    test('the electricity opens on the accounts, with the pages of the role and no other', async ({ page }) => {
      const { asked } = await world(page, lang);
      await gotoApp(page, at('/infra/electricity'));
      await expect(page).toHaveURL(/electricity\/accounts$/);
      await expect(page.locator('[data-elec="accounts"][data-state]')).not.toHaveAttribute('data-state', 'forbidden');
      await expect(page.locator('[data-new-account]').first()).toBeVisible();
      if (!phone()) await expect(page.locator('[data-infra-pages]').getByRole('tab')).toHaveText([say('קבוצות מונים', 'Accounts'), say('חשבונות', 'Bills'), say('לקוחות', 'Customers')]);
      await whole(page);
      await shot(page, 'role-accounts', lang);
      await gotoApp(page, at('/infra/electricity/meters'));
      await expect(page.locator('[data-elec="meters"]')).toHaveAttribute('data-state', 'forbidden');
      expect(asked).toEqual([]);
    });

    test('an account is opened with the names of the meters and of the tariffs: no price, no new tariff, no automatic issue', async ({ page }) => {
      const { asked } = await world(page, lang);
      const sent: Record<string, unknown>[] = [];
      await page.route('**/api/v1/energy/formula/check', (route) => json(route, { ok: true, errors: [], warnings: [], preview: null }));
      await page.route('**/api/v1/energy/accounts', (route) => {
        if (route.request().method() === 'GET') return json(route, { items: [], total: 0 });
        sent.push(route.request().postDataJSON() as Record<string, unknown>);
        return json(route, { code: 'stop', user_message: say('נעצר כאן', 'Stopped here'), retryable: false, correlation_id: '' }, 409);
      });
      await gotoApp(page, at('/infra/electricity/accounts/new'));
      const wizard = page.locator('[data-elec="wizard"]');
      const next = page.locator('[data-next]');
      await page.locator('[data-picker-item="m1"]').click();
      await expect(page.locator('[data-picker-item="m1"]')).not.toContainText('kWh');
      await shot(page, 'role-meters', lang);
      await next.click();
      await expect(page.locator('[data-formula-state="ok"]')).toBeVisible();
      await next.click();
      await expect(wizard).toHaveAttribute('data-step', '3');
      await expect(page.locator('[data-tariff-row]')).toHaveText([/תעריף הבניין/, /תעריף לילה/]);
      await expect(page.locator('[data-new-tariff], [data-price-card]')).toHaveCount(0);
      await expect(wizard.getByRole('alert')).toHaveCount(0);
      await page.locator('[data-tariff-row="t1"]').click();
      await whole(page);
      await shot(page, 'role-tariffs', lang);
      await next.click();
      await next.click();
      await page.locator('[data-cust-mode="existing"]').click();
      await page.locator('[data-cust-row]').first().click();
      await page.locator('[data-account-name]').fill('חשבון בדיקה');
      await next.click();
      await expect(wizard).toHaveAttribute('data-step', '6');
      await expect(page.locator('input[name="auto"]')).toHaveCount(2);
      await shot(page, 'role-summary', lang);
      await page.locator('[data-save]').click();
      await expect(page.getByText(say('נעצר כאן', 'Stopped here'))).toBeVisible();
      expect(sent[0]).toMatchObject({ tariff_id: 't1', auto_mode: 'draft' });
      expect(asked).toEqual([]);
    });

    test('the card of a customer: edited, passed on, no way to a meter, and no deleting', async ({ page }) => {
      const { asked } = await world(page, lang);
      await gotoApp(page, at('/infra/electricity/customers'));
      await expect(page.locator('[data-new-customer]').first()).toBeVisible();
      await gotoApp(page, at('/infra/electricity/customers/e-c1'));
      const card = page.locator('customer-card-view');
      await expect(card.locator('[data-customer]').first()).toBeVisible();
      await expect(card.locator('[data-edit]')).toBeVisible();
      await expect(card.locator('customer-meter-use, [data-meter]')).toHaveCount(0);
      await settle(page);
      await whole(page);
      await shot(page, 'role-card', lang);
      await card.locator('[data-edit]').click();
      await expect(page).toHaveURL(/\?edit=1$/);
      await expect(page.locator('[data-delete], [data-delete-customer]')).toHaveCount(0);
      expect(asked).toEqual([]);
    });

    test('while the customers are off the electricity is not offered, and an address of it opens nothing', async ({ page }) => {
      const reads: string[] = [];
      page.on('request', (r) => /api\/v1\/(energy|infra\/water)\/(accounts|bills|customers)/.test(r.url()) && reads.push(r.url()));
      await bills(page, lang, false, ROLE);
      await gotoApp(page, at('/infra/electricity/accounts'));
      await settle(page);
      await expect(page.locator('[data-new-account], [data-account-row]')).toHaveCount(0);
      await expect(page.locator('a[href*="infra/electricity"], a[href*="infra/water"]')).toHaveCount(0);
      await shot(page, 'role-customers-off', lang);
      expect(reads).toEqual([]);
    });

    test('the residents show the customer beside the unit, and the name of his meter leads nowhere', async ({ page }) => {
      const asked = watch(page);
      await residents(page, true, lang, [], ROLE.permissions);
      await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
      const strip = page.locator('sw-app tenants-residents customer-unit-strip');
      await expect(strip.locator('[data-customer]').first()).toBeVisible({ timeout: 20_000 });
      await expect(strip.locator('[data-meter]')).toHaveCount(0);
      await whole(page);
      await shot(page, 'role-residents', lang);
      expect(asked).toEqual([]);
    });
  });
}
