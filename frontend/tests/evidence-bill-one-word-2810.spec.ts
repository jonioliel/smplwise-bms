import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { EL, noOverflow, open, screen, type Ctl } from './electricity-ui';
import { wizardTo } from './electricity-wizard-helpers';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-ONE-WORD-2810: the pictures the owner approves by, of every screen whose words change (invented data only). The same file runs on the
// base and on the branch, so it looks for places and never for words. Needs the Vite DEV server (the electricity harness page). Off unless asked for:
//   SW_EVIDENCE=1 SW_SHOTS=<folder> npx playwright test tests/evidence-bill-one-word-2810.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-ONE-WORD-2810');
const LANGS = (process.env.SW_LANGS ?? 'he,en').split(',') as ('he' | 'en')[];
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

type Act = (page: Page) => Promise<void>;
const press = (what: string): Act => async (page) => {
  await page.locator(what).first().click();
  await page.waitForTimeout(300);
};
const ELECTRICITY: { name: string; route: string; screen: string; ctl?: Ctl; act?: Act }[] = [
  { name: 'el-1-accounts', route: `${EL}/accounts`, screen: 'accounts' },
  { name: 'el-2-account', route: `${EL}/accounts/a1`, screen: 'account' },
  { name: 'el-3-account-bills', route: `${EL}/accounts/a1/bills`, screen: 'account' },
  { name: 'el-4-create-bill', route: `${EL}/accounts/a1`, screen: 'account', act: press('[data-create-bill]') },
  { name: 'el-5-wizard-formula', route: `${EL}/accounts/new`, screen: 'wizard', act: (page) => wizardTo(page, 2) },
  { name: 'el-6-wizard-customer', route: `${EL}/accounts/new`, screen: 'wizard', act: (page) => wizardTo(page, 5) },
  { name: 'el-7-bills', route: `${EL}/bills`, screen: 'bills' },
  { name: 'el-8-draft', route: `${EL}/bills/b101`, screen: 'bill' },
  { name: 'el-9-issue', route: `${EL}/bills/b101`, screen: 'bill', act: press('[data-act="issue"]') },
  { name: 'el-10-void', route: `${EL}/bills/b104`, screen: 'bill', act: press('[data-act="void"]') },
  { name: 'el-11-customer', route: `${EL}/customers/c2`, screen: 'customers' },
];
const WATER: { name: string; route: string; ready: string; act?: Act }[] = [
  { name: 'wa-1-accounts', route: '/infra/water/accounts', ready: '[data-account-row="ac1"]:visible' },
  { name: 'wa-2-account', route: '/infra/water/accounts/ac1', ready: '[data-water="account"]' },
  { name: 'wa-3-bills', route: '/infra/water/bills', ready: '[data-bill-row="b1"]:visible' },
  { name: 'wa-4-draft', route: '/infra/water/bills/b4', ready: '[data-water="bill"][data-bill-id="b4"]' },
  { name: 'wa-5-void', route: '/infra/water/bills/b1', ready: '[data-water="bill"][data-bill-id="b1"]', act: press('[data-act="void"]') },
];

for (const lang of LANGS) {
  const keep = async (page: Page, name: string, size: string) => {
    mkdirSync(OUT, { recursive: true });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `${name}-${lang}-${size}.png`) });
    await noOverflow(page);
  };
  test.describe(lang, () => {
    test.beforeEach(async ({ page }) => {
      if (lang === 'en') await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    });

    for (const s of ELECTRICITY) {
      test(s.name, async ({ page }, info) => {
        await open(page, s.route, { ctl: s.ctl });
        await screen(page, s.screen);
        await s.act?.(page);
        await keep(page, s.name, info.project.name);
      });
    }

    for (const s of WATER) {
      test(s.name, async ({ page }, info) => {
        await installWaterMock(page, { lastDraft: true });
        if (lang === 'en') await page.route('**/api/v1/me/prefs', (route) => route.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
        await page.goto(waterUrl(s.route));
        await expect(page.locator(s.ready).first()).toBeVisible({ timeout: 25_000 });
        await s.act?.(page);
        await keep(page, s.name, info.project.name);
      });
    }

    test('customers', async ({ page }, info) => {
      test.setTimeout(120_000);
      await bills(page, lang);
      await gotoApp(page, at('/infra/electricity/customers', 'light'));
      await expect(page.locator('customer-card-list, [data-elec="customers"]').first()).toBeVisible({ timeout: 25_000 });
      // the rows arrive after the screen: without this the picture could be taken of an empty list
      await expect(page.getByText('050-555-0142').first()).toBeVisible({ timeout: 25_000 });
      await keep(page, 'cu-1-list', info.project.name);
      await page.goto('about:blank');
      await gotoApp(page, at('/infra/electricity/customers/e-c1', 'light'));
      await expect(page.locator('customer-card-view')).toBeVisible({ timeout: 25_000 });
      await keep(page, 'cu-2-card', info.project.name);
    });

    test('turnover', async ({ page }, info) => {
      test.setTimeout(120_000);
      await installTurnoverMock(page, 'preview', { lang });
      await gotoApp(page, at(TURNOVER, 'light'));
      await expect(page.locator('[data-stage=choose]')).toBeVisible({ timeout: 25_000 });
      await page.locator('[data-field=ends]').fill('2026-12-15');
      await page.locator('[data-field=starts]').fill('2026-12-18');
      await page.locator('[data-resident=p9]').click();
      await page.locator('[data-field=phone]').fill('050-555-0186');
      await page.locator('[data-look]').click();
      await expect(page.locator('[data-stage=preview]')).toBeVisible();
      await keep(page, 'cu-3-turnover', info.project.name);
    });
  });
}
