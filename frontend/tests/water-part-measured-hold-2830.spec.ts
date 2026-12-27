import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { noOverflow } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server. Every project: desktop, tablet, mobile.

// WATER-PART-MEASURED-HOLD-2830: an automatic water bill with a meter that was measured for only a part of the period waits for a person, unless the settings say otherwise.
const DIR = process.env.SW_SHOTS ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'test-results', 'WATER-PART-MEASURED-HOLD-2830');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const CLIMB = 'water.auto_bill_hold_climb';
const PART = 'water.auto_bill_hold_part_measured';
/** This browser knows the language too, as after the first visit: without it the page opens in Hebrew and loads a second time, and `goto` waits for the first alone. */
const english = async (page: Page) => {
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
};
const inLang = (page: Page, lang: string) => expect(page.locator('html')).toHaveAttribute('lang', lang);

/** `part` null: a server without the choice. */
async function settingsPage(page: Page, part: boolean | null, o: { lang?: 'en'; manage?: boolean } = {}) {
  const saved: Record<string, unknown>[] = [];
  const now: Record<string, boolean> = { [CLIMB]: true, ...(part === null ? {} : { [PART]: part }) };
  const manage = o.manage ?? true;
  await installWaterMock(page, { rights: { can_manage: manage } });
  if (o.lang) await english(page);
  await page.route(/infra\/water\/settings$/, (r) => {
    if (r.request().method() === 'PUT') {
      const body = r.request().postDataJSON() as Record<string, boolean>;
      saved.push(body);
      Object.assign(now, body);
    }
    return r.fulfill({ json: { values: { 'water.enabled': true, ...now }, editable: { [CLIMB]: manage, [PART]: manage }, ranges: {}, sampler_running: true } });
  });
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/settings?set=prices'));
  await inLang(page, o.lang ?? 'he');
  const card = page.locator('[data-card="climb"]');
  await expect(card).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  return { card, saved };
}

test('the settings: a draft is the choice, and the other one is saved at once and alone', async ({ page }, info) => {
  const { card, saved } = await settingsPage(page, true);
  await expect(card).toContainText('כשמונה נמדד רק בחלק מהתקופה');
  await expect(card.locator('[data-part="draft"]')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, info, 'settings-draft');
  await noOverflow(page);
  await card.locator('[data-part="send"]').click();
  await expect(card.locator('[data-part="send"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-climb="draft"]')).toHaveAttribute('aria-pressed', 'true');
  expect(saved).toEqual([{ [PART]: false }]);
});

test('the settings in English', async ({ page }, info) => {
  const { card } = await settingsPage(page, true, { lang: 'en' });
  await expect(card).toContainText('When a meter was measured for only a part of the period');
  await shot(page, info, 'settings-en');
  await noOverflow(page);
});

test('a server without the choice, and whoever does not manage the prices', async ({ page }) => {
  await expect((await settingsPage(page, null)).card.locator('[data-part]')).toHaveCount(0);
  await expect((await settingsPage(page, true, { manage: false })).card.locator('[data-part="send"]')).toBeDisabled();
});

for (const [lang, words] of [['he', 'מונה אחד או יותר נמדד רק בחלק מהתקופה'], ['en', 'one or more meters were measured for only a part of the period']] as const) {
  test(`a bill that waits says why, in the list and on its page: ${lang}`, async ({ page }, info) => {
    await installWaterMock(page, { bill: { b4: { origin: 'auto', waits_for: 'part_measured' } },
      events: { b4: [{ at: '2026-11-01T06:05:00Z', action: 'auto_held', actor: { kind: 'system', display_name: null }, details: { why: ['part_measured'] } }] } });
    if (lang === 'en') await english(page);
    await page.goto(waterUrl('/infra/water/bills'));
    await inLang(page, lang);
    await expect(page.locator('[data-waits]').first()).toContainText(words);
    await shot(page, info, `list-${lang}`);
    await noOverflow(page);
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await expect(page.locator('[data-waits]')).toContainText(words);
    await shot(page, info, `bill-${lang}`);
    await noOverflow(page);
  });
}
