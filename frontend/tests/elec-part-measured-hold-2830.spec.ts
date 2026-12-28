import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
// Needs the Vite DEV server (the electricity harness page). Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// ELEC-PART-MEASURED-HOLD-2830: an automatic electricity bill with a meter that was measured for only a part of the period, or did not report, waits for a person, unless
// the billing settings say otherwise. The water of it, with the same card, is water-part-measured-hold-2830.spec.ts.
const DIR = process.env.SW_SHOTS ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'test-results', 'ELEC-PART-MEASURED-HOLD-2830');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const english = (page: Page) => page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
async function settings(page: Page, ctl: Ctl = {}) {
  await open(page, '/system/infra/prices', { ctl });
  await screen(page, 'settings-prices');
  const card = page.locator('[data-elec="settings-prices"] [data-card="climb"]');
  await card.scrollIntoViewIfNeeded();
  return card;
}

test('the settings: a draft is the choice, and the other one is saved at once and alone', async ({ page }, info) => {
  const errs = watchErrors(page);
  const card = await settings(page);
  await expect(card).toContainText('כשמונה נמדד רק בחלק מהתקופה');
  await expect(card.locator('[data-part="draft"]')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, info, 'settings-draft');
  await noOverflow(page);
  await card.locator('[data-part="send"]').click();
  await expect(card.locator('[data-part="send"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-climb="draft"]')).toHaveAttribute('aria-pressed', 'true');
  errs.expectNone();
});

test('the settings in English', async ({ page }, info) => {
  await english(page);
  await expect(await settings(page)).toContainText('When a meter was measured for only a part of the period');
  await shot(page, info, 'settings-en');
  await noOverflow(page);
});

test('whoever does not manage the tariffs sees the choice and cannot change it', async ({ page }) => {
  await expect((await settings(page, { persona: 'bills_only' })).locator('[data-part="send"]')).toBeDisabled();
});

for (const [lang, words] of [['he', 'מונה אחד או יותר נמדד רק בחלק מהתקופה'], ['en', 'one or more meters were measured for only a part of the period']] as const) {
  test(`a bill that waits says why, in the list and on its page: ${lang}`, async ({ page }, info) => {
    if (lang === 'en') await english(page);
    await open(page, `${EL}/bills`, { ctl: { sameDays: 'part' } });
    await expect(page.locator('[data-waits]').first()).toContainText(words);
    await shot(page, info, `list-${lang}`);
    await noOverflow(page);
    await open(page, `${EL}/bills/b101`, { ctl: { sameDays: 'part' } });
    await screen(page, 'bill');
    await expect(page.locator('[data-waits]')).toContainText(words);
    await shot(page, info, `bill-${lang}`);
    await noOverflow(page);
  });
}
