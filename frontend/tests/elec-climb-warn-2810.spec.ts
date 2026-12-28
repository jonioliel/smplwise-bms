import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
// Needs the Vite DEV server (the electricity harness page). Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// ELEC-CLIMB-WARN-2810: an automatic electricity bill with a large doubtful climb of a meter stays a draft, unless the billing settings say otherwise. The water of
// it, with the same card, is water-climb-warn-2810.spec.ts.
const DIR = process.env.SW_SHOTS ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'ELEC-CLIMB-WARN-2810');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const english = (page: Page) => page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
async function settings(page: Page, ctl: Ctl = {}) {
  await open(page, '/system/infra/prices', { ctl });
  await screen(page, 'settings-prices');
  return page.locator('[data-elec="settings-prices"] [data-card="climb"]');
}
async function bill(page: Page, ctl: Ctl, id = 'b101') {
  await open(page, `${EL}/bills/${id}`, { ctl });
  await screen(page, 'bill');
}

test('the settings: a draft is the choice, the other one is saved at once and is there afterwards', async ({ page }, info) => {
  const errs = watchErrors(page);
  const card = await settings(page);
  await expect(card).toContainText('חשבון חשמל שיוצא אוטומטית');
  await expect(card.locator('[data-climb="draft"]')).toHaveAttribute('aria-pressed', 'true');
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-draft');
  await noOverflow(page);
  await card.locator('[data-climb="send"]').click();
  await expect(card.locator('[data-climb="send"]')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, info, 'settings-send');
  errs.expectNone();
});

test('the settings in English', async ({ page }, info) => {
  await english(page);
  const card = await settings(page);
  await expect(card).toContainText('Automatic electricity bills');
  await expect(card).toContainText('Keep a draft to check');
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-en');
  await noOverflow(page);
});

test('whoever does not manage the tariffs sees the choice and cannot change it', async ({ page }) => {
  const card = await settings(page, { persona: 'bills_only' });
  await expect(card.locator('[data-climb="send"]')).toBeDisabled();
  await expect(card.locator('[data-climb-who]')).toContainText('תעריפי החשמל');
});

test('a bill that stayed a draft says why, in the list and on its page, and is issued without a reason', async ({ page }, info) => {
  await open(page, `${EL}/bills`, { ctl: { sameDays: 'climb' } });
  await expect(page.locator('[data-waits]').first()).toContainText('ייתכן שנספר יותר מדי חשמל, בגלל עלייה פתאומית של מונה');
  await shot(page, info, 'list-held');
  await noOverflow(page);
  await bill(page, { sameDays: 'climb' });
  await expect(page.locator('[data-waits]')).toContainText('ייתכן שנספר יותר מדי חשמל');
  await shot(page, info, 'bill-held');
  await noOverflow(page);
  await page.locator('[data-act="issue"]').click();
  const d = page.locator('[data-dialog="issue"]');
  await expect(d.locator('[data-climbed]')).toContainText('עלה ב־10 בספטמבר בבת אחת ב־412.50 קוט״ש, וסמוך לתקופת החשבון גם ירד.');
  await expect(d.locator('[data-issue-reason]')).toHaveCount(0);
  await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
  await shot(page, info, 'issue-dialog');
  await d.locator('[data-confirm]').click();
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
});

test('a draft that waits, in English', async ({ page }, info) => {
  await english(page);
  await bill(page, { sameDays: 'climb' });
  await expect(page.locator('[data-waits]')).toContainText('too much electricity may have been counted');
  await shot(page, info, 'bill-held-en');
  await noOverflow(page);
});

test('a bill that was sent all the same keeps the warning on its page and in its history', async ({ page }, info) => {
  await open(page, `${EL}/bills`, { ctl: { sameDays: 'climbSent' } });
  const id = await page.locator('[data-bill-row][data-bill-state="issued"]').first().getAttribute('data-bill-row');
  await bill(page, { sameDays: 'climbSent' }, id!);
  const said = 'החשבון יצא אוטומטית עם אזהרה: המונה';
  await expect(page.locator('[data-climb-told]')).toContainText(said);
  await expect(page.locator('[data-bill-log]')).toContainText(said);
  await shot(page, info, 'bill-sent-with-warning');
  await noOverflow(page);
});
