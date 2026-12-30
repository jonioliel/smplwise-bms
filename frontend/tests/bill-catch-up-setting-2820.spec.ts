import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { gotoApp } from './helpers/app-ready';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page). Every project: desktop, tablet, mobile. SW_SHOTS keeps pictures.
//   --project=desktop --project=tablet --project=mobile

// METER-CATCH-UP-HOLD-2820, the decision of the owner of 2026-12-25: a bill with a completion goes out by itself with a note in it. Two choices in the settings of
// electricity and of water, and on the page of a bill the note is on the paper, or beside it for the staff only.
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.SW_SHOTS) return;
  mkdirSync(process.env.SW_SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${name}-${info.project.name}.png`) });
};
const english = (page: Page) => page.addInitScript(() => { if (location.protocol !== 'about:') localStorage.setItem('sw.ui.lang', 'en'); });
const NOTE = 'נרשמה יחד ביום האחרון. כל הכמות נספרה פעם אחת.';

async function elecCard(page: Page, ctl: Ctl = {}) {
  await open(page, '/system/infra/prices', { ctl });
  await screen(page, 'settings-prices');
  return page.locator('[data-card="catch-up"]');
}
const HOLD = 'water.auto_bill_hold_catch_up';
const TELL = 'water.bill_tell_catch_up';
async function waterCard(page: Page, o: { lang?: 'en'; manage?: boolean; old?: boolean } = {}) {
  const saved: Record<string, unknown>[] = [];
  let now: Record<string, boolean> = o.old ? {} : { [HOLD]: false, [TELL]: true };
  await installWaterMock(page, { rights: { can_manage: o.manage ?? true } });
  // STEADY-SPECS-2870: this browser knows the language too. With the server alone knowing it, the page starts in Hebrew and loads itself again when the answer
  // comes, and the card had to be there within the few seconds of an assertion while the whole application started for the second time.
  if (o.lang) await english(page);
  if (o.lang) await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': o.lang }, stored: ['ui.lang'] } }));
  await page.route(/infra\/water\/settings$/, (r) => {
    if (r.request().method() === 'PUT') {
      const body = r.request().postDataJSON() as Record<string, boolean>;
      saved.push(body);
      now = { ...now, ...body };
    }
    return r.fulfill({ json: { values: { 'water.enabled': true, 'water.auto_bill_hold_climb': true, ...now }, editable: { [HOLD]: o.manage ?? true, [TELL]: o.manage ?? true }, ranges: {}, sampler_running: true } });
  });
  await page.goto('about:blank');
  await gotoApp(page, waterUrl('/infra/water/settings?set=prices'));
  await expect(page.locator('[data-card="shared"]')).toBeVisible();
  return { card: page.locator('[data-card="catch-up"]'), saved };
}

test('electricity: both choices as they come, each is saved by itself', async ({ page }, info) => {
  const errs = watchErrors(page);
  const card = await elecCard(page);
  await expect(card.locator('[data-catch-up="send"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-catch-up-note="bill"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-catch-up-always]')).toContainText('מחכות לעובד בכל מקרה');
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'elec-settings-he');
  await noOverflow(page);
  await card.locator('[data-catch-up-note="office"]').click();
  await expect(card.locator('[data-catch-up-note="office"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-catch-up="send"]'), 'the other choice stays').toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-catch-up="draft"]').click();
  await expect(card.locator('[data-catch-up="draft"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-catch-up-note="office"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-card="climb"] [data-climb="draft"]'), 'and so does the card above').toHaveAttribute('aria-pressed', 'true');
  await shot(page, info, 'elec-settings-changed-he');
  errs.expectNone();
});

test('electricity in English, and whoever cannot change it', async ({ page }, info) => {
  await english(page);
  const card = await elecCard(page, { persona: 'bills_only' });
  await expect(card).toContainText('A bill in which a meter caught up');
  await expect(card).toContainText('wait for a person in any case');
  await expect(card).not.toContainText(/[א-ת]/);
  await expect(card.locator('[data-catch-up="draft"]')).toBeDisabled();
  await expect(card.locator('[data-catch-up-note="office"]')).toBeDisabled();
  await expect(card.locator('[data-catch-up-who]')).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'elec-settings-en');
  await noOverflow(page);
});

test('water: each choice is a request of its own, and pressing what is chosen asks nothing', async ({ page }, info) => {
  const { card, saved } = await waterCard(page);
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'water-settings-he');
  await noOverflow(page);
  await card.locator('[data-catch-up="send"]').click();
  await card.locator('[data-catch-up="draft"]').click();
  await expect(card.locator('[data-catch-up="draft"]')).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-catch-up-note="office"]').click();
  await expect(card.locator('[data-catch-up-note="office"]')).toHaveAttribute('aria-pressed', 'true');
  expect(saved).toEqual([{ [HOLD]: true }, { [TELL]: false }]);
});

test('water in English, without the right to change it, and a server without the settings', async ({ page }, info) => {
  const { card } = await waterCard(page, { lang: 'en', manage: false });
  await expect(card).toContainText('For the staff only');
  await expect(card).not.toContainText(/[א-ת]/);
  await expect(card.locator('[data-catch-up="draft"]')).toBeDisabled();
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'water-settings-en');
  await noOverflow(page);
  const { card: missing } = await waterCard(page, { lang: 'en', old: true });
  await expect(page.locator('[data-card="climb"]'), 'the settings were read: the card of the same answer is there').toBeVisible();
  await expect(missing).toHaveCount(0);
});

for (const hidden of [false, true]) {
  test(`electricity, a bill whose note is ${hidden ? 'for the staff only' : 'for the customer'}`, async ({ page }, info) => {
    await open(page, `${EL}/bills/b101`, { ctl: { sameDays: hidden ? 'caughtUpHidden' : 'caughtUpTold' } });
    await screen(page, 'bill');
    const paper = page.locator('elec-bill-paper');
    await expect(paper).toBeVisible();
    await expect(paper.locator('[data-note="catch_up"]')).toHaveCount(hidden ? 0 : 1);
    await expect(page.locator('[data-staff-note]')).toHaveCount(hidden ? 1 : 0);
    const said = hidden ? page.locator('[data-staff-note]') : paper.locator('[data-note="catch_up"]');
    await expect(said).toContainText(NOTE);
    if (hidden) await expect(said).toContainText('רק לצוות, לא מופיע בחשבון של הלקוח:');
    await said.scrollIntoViewIfNeeded();
    await shot(page, info, `elec-bill-${hidden ? 'hidden' : 'told'}-he`);
    await noOverflow(page);
  });

  test(`water, a bill whose note is ${hidden ? 'for the staff only' : 'for the customer'}`, async ({ page }, info) => {
    const text = `הצריכה של המונה משרדים צפון מ-07.09.2026 עד 10.09.2026, 3.600 מ״ק, ${NOTE}`;
    await installWaterMock(page, { note: { code: 'catch_up', text_he: text, text, ...(hidden ? { staff_only: true } : {}) } });
    await page.goto(waterUrl('/infra/water/bills/b4'));
    const paper = page.locator('[data-bill-paper]');
    await expect(paper).toBeVisible();
    await expect(page.locator('[data-staff-note]')).toHaveCount(hidden ? 1 : 0);
    if (hidden) await expect(paper).not.toContainText(NOTE);
    else await expect(paper).toContainText(NOTE);
    await (hidden ? page.locator('[data-staff-note]') : paper).scrollIntoViewIfNeeded();
    await shot(page, info, `water-bill-${hidden ? 'hidden' : 'told'}-he`);
    await noOverflow(page);
  });
}

test('the staff note in English', async ({ page }, info) => {
  await english(page);
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays: 'caughtUpHidden' } });
  await screen(page, 'bill');
  await expect(page.locator('[data-staff-note]')).toContainText("For the staff only, not on the customer's bill:");
  await shot(page, info, 'elec-bill-hidden-en');
  await noOverflow(page);
});

test('a completion that waits for nobody: the dialog tells it, asks for no reason, and it can be taken off', async ({ page }, info) => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays: 'caughtUpTold' } });
  await screen(page, 'bill');
  await page.locator('[data-act="issue"]').click();
  const d = page.locator('[data-dialog="issue"]');
  await expect(d.locator('[data-small-steps]')).toContainText(/לא השתנה 3 ימים .*זו השלמה.*אין צורך באישור\./);
  await expect(d.locator('[data-issue-reason]')).toHaveCount(0);
  await expect(d.locator('[data-odd-readings]')).toHaveCount(0);
  await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
  await shot(page, info, 'elec-issue-told-he');
  await noOverflow(page);
  await d.locator('[data-small-steps] [data-take-off]').click();
  await expect(page.locator('[data-dialog="jump"] [data-jump-amount]')).toHaveValue('');
});
