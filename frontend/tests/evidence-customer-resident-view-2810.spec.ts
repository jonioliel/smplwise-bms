import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { gotoApp } from './helpers/app-ready';
import { newNumber } from './helpers/new-number-data';
import { FAMILY, MOVED_IN, SETTLED, serveView, type OneOfThem, type ViewServer } from './helpers/resident-view-data';
import { at } from './page-access-mock';

// CUSTOMER-CARD-RESIDENT-VIEW-2810: the pairs "today / after" of the customer's card, of the real product on one list of invented people. Today: the same
// build with a server that does not say what the residents' app shows. Off unless asked for:
//   SW_EVIDENCE=1 SW_SHOTS=<folder> npx playwright test tests/evidence-customer-resident-view-2810.spec.ts --workers=1
const OUT = process.env.SW_SHOTS ?? 'test-results/resident-view-2810';
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const shot = async (page: Page, name: string) => {
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(500);
  await expect(page.locator('[data-perf-probe]'), 'the drawing speed is measured once after the page opens').toHaveCount(0);
  await page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });
};
async function open(page: Page, lang: 'he' | 'en', people: readonly OneOfThem[] = FAMILY, today = false, scheme: 'light' | 'dark' = 'light', over: Parameters<typeof serveView>[2] = {}): Promise<ViewServer> {
  await bills(page, lang);
  const s = await serveView(page, people, over);
  if (today) s.refuse = { status: 404 };
  await gotoApp(page, at('/infra/electricity/customers/e-c2', scheme));
  const card = page.locator('customer-card-view');
  await expect(card.locator('[data-customer]')).toBeVisible({ timeout: 20_000 });
  return s;
}
const toPeople = async (page: Page) => {
  const { name } = test.info().project;
  if (name === 'mobile') await page.locator('customer-card-view [data-open="people"]').click();
  await expect(page.locator('customer-card-view [data-part="people"] [role="listitem"]').first()).toBeVisible();
};
const watch = async (page: Page, id: string) => {
  const row = page.locator(`customer-card-view [data-person="${id}"] [data-sees]`);
  while (!(await row.count())) await page.locator('customer-card-view [data-part="people"] sw-pager button').last().click();
  await row.click();
  await expect(page.locator('customer-resident-view .since')).toBeVisible();
  await expect(page.locator('customer-resident-view sw-state-panel[state="loading"]')).toHaveCount(0);
};

for (const lang of ['he', 'en'] as const) {
  for (const when of ['today', 'after'] as const) {
    test(`the people of the card, ${when}, ${lang}`, async ({ page }) => {
      await open(page, lang, FAMILY, when === 'today');
      if (test.info().project.name === 'mobile') {
        if (when === 'after') await expect(page.locator('customer-card-view [data-open="people"]')).toContainText(lang === 'he' ? 'רואים חשבונות' : 'see bills');
        await shot(page, `0-hub-${when}-${lang}`);
      }
      await toPeople(page);
      if (when === 'after') await expect(page.locator('customer-card-view [data-sees]').first()).toBeVisible();
      await shot(page, `1-people-${when}-${lang}`);
    });
  }

  test(`what one of them sees, ${lang}`, async ({ page }) => {
    await open(page, lang);
    await toPeople(page);
    await expect(page.locator('customer-card-view [data-sees]').first()).toBeVisible();
    for (const [name, id] of [['sees', 'c2-p1'], ['new-number', 'c2-p2'], ['not-connected', 'c2-p4'], ['not-marked', 'c2-p3']] as const) {
      await watch(page, id);
      await shot(page, `2-${name}-after-${lang}`);
      await page.keyboard.press('Escape');
      await expect(page.locator('customer-resident-view')).toHaveCount(0);
    }
  });
}

for (const lang of ['he', 'en'] as const) {
  test(`2830: the bills worded as in the app, and whoever keeps one kind, ${lang}`, async ({ page }) => {
    await open(page, lang, [...FAMILY.slice(0, 1), MOVED_IN]);
    await toPeople(page);
    await watch(page, 'c2-p6');
    await shot(page, `2-corrected-after-${lang}`);
  });

  test(`2830: a corrected bill that is to pay, and one that was paid, ${lang}`, async ({ page }) => {
    await open(page, lang, [...FAMILY.slice(0, 1), SETTLED]);
    await toPeople(page);
    await watch(page, 'c2-p7');
    await shot(page, `2-only-the-difference-${lang}`);
  });

  test(`2830: a number that was changed, with no bill of the days before it, ${lang}`, async ({ page }) => {
    const changed = newNumber({ card_id: 'c2-p1', changed_at: '2026-11-12T08:00:00Z', number: '77', number_before: '66', bills: { count: 0, first: null, last: null } });
    await open(page, lang, FAMILY.map((p) => (p.id === 'c2-p1' ? { ...p, view: { ...p.view, new_number: changed } } : p)));
    await toPeople(page);
    await expect(page.locator('customer-card-view [data-number-changed]').first()).toBeVisible();
    await shot(page, `1-people-changed-${lang}`);
  });

  test(`2830: the residents' app is closed, ${lang}`, async ({ page }) => {
    await open(page, lang, FAMILY, false, 'light', { app_on: false });
    await toPeople(page);
    await expect(page.locator('customer-card-view [data-app-off]')).toBeVisible();
    await shot(page, `1-people-app-closed-${lang}`);
    await watch(page, 'c2-p1');
    await shot(page, `2-app-closed-after-${lang}`);
  });
}

test('after, on a dark screen', async ({ page }) => {
  await open(page, 'he', FAMILY, false, 'dark');
  await toPeople(page);
  await expect(page.locator('customer-card-view [data-sees]').first()).toBeVisible();
  await shot(page, '3-people-dark-he');
  await watch(page, 'c2-p2');
  await shot(page, '3-new-number-dark-he');
});
