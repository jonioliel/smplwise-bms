import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { noOverflow } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server. Every project: desktop, tablet, mobile.

// WATER-CLIMB-WARN-2810: the meter climbed at once below its limit, and also fell beside the bill. The issue dialog warns, and nothing has to be approved.
const DIR = process.env.SW_SHOTS ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'WATER-CLIMB-WARN-2810');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const line = (o: object = {}) => ({ meter: { id: 'w2', name: 'משרדים צפון' }, kind: 'climbed', at: '2026-10-05T05:00:00Z', day: '2026-10-05', last_day: '2026-10-05', amount: '21.932', count: 1, pace: null, take_off: null, partly: false, subtracted: false, ...o });
const none = { billed: [], readings: [], small: [] as object[], removed: [], unbilled_hours: [], also: [], unchecked_until: null, revision: null, reason_required: false };

/** This browser knows the language too, as after the first visit: without it the page opens in Hebrew and loads a second time, and `goto` waits for the first alone. */
const english = async (page: Page) => {
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
};
const inLang = (page: Page, lang: string) => expect(page.locator('html')).toHaveAttribute('lang', lang);

async function dialog(page: Page, small: object[], lang?: 'en') {
  const sent: Record<string, unknown>[] = [];
  await installWaterMock(page);
  if (lang) await english(page);
  await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: { ...none, small } }));
  await page.route(/infra\/water\/bills\/b4\/issue$/, (r) => {
    sent.push(r.request().postDataJSON() as Record<string, unknown>);
    return r.fulfill({ status: 409, json: { code: 'draft_stale', user_message: 'x', retryable: false, correlation_id: '', details: {} } });
  });
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await inLang(page, lang ?? 'he');
  await page.locator('[data-act="issue"]').click();
  await expect(page.locator('[data-dialog="issue"]')).toBeAttached();
  await settle(page);
  return { d: page.locator('[data-dialog="issue"]'), sent };
}
const scrolls = (page: Page) =>
  page.locator('[data-dialog="issue"]').evaluate((d) => {
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).map((e) => `${e.localName}.${e.className}`);
  });

test('nothing to say: no warning', async ({ page }, info) => {
  const { d } = await dialog(page, []);
  await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
  await expect(d.locator('[data-climbed]')).toHaveCount(0);
  await shot(page, info, 'water-today');
});

test('a climb beside a fall: a warning, without a reason, and the bill can be issued', async ({ page }, info) => {
  const { d, sent } = await dialog(page, [line()]);
  await expect(d.locator('[data-climbed]')).toContainText('המונה משרדים צפון עלה ב־5 באוקטובר בבת אחת ב־21.932 מ״ק, וסמוך לתקופת החשבון גם ירד.');
  await expect(d.locator('[data-small-steps]')).toHaveCount(0);
  await expect(d.locator('[data-issue-reason]')).toHaveCount(0);
  await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
  await shot(page, info, 'water-climbed');
  expect(await scrolls(page)).toEqual([]);
  await noOverflow(page);
  await d.locator('[data-confirm]').click();
  await expect.poll(() => sent.length).toBe(1);
});

test('the longest: several meters, one of them subtracted, and a small line beside them', async ({ page }, info) => {
  const many = line({ count: 2, amount: '12884.372', last_day: '2026-10-28', subtracted: true });
  const { d } = await dialog(page, [many, line(), line(), line({ kind: 'jump' })]);
  await expect(d.locator('[data-climbed]')).toContainText('ועוד 1');
  await expect(d.locator('[data-climbed]')).toContainText('המונה הזה מוחסר בחשבון.');
  await expect(d.locator('[data-small-steps] > div')).toHaveCount(1);
  await shot(page, info, 'water-climbed-many');
  expect(await scrolls(page)).toEqual([]);
  await noOverflow(page);
});

test('English', async ({ page }, info) => {
  const { d } = await dialog(page, [line()], 'en');
  await expect(d.locator('[data-climbed]')).toContainText('rose by 21.932');
  await shot(page, info, 'water-climbed-en');
  await noOverflow(page);
});

// ---- an automatic bill: nobody sees the dialog, so a large climb keeps it a draft, unless the settings of the water say otherwise

const KEY = 'water.auto_bill_hold_climb';

/** The settings as the server has them: `hold` null is a server without the setting, as today. */
async function settingsPage(page: Page, hold: boolean | null, o: { lang?: 'en'; manage?: boolean } = {}) {
  const saved: Record<string, unknown>[] = [];
  let now = hold;
  await installWaterMock(page, { rights: { can_manage: o.manage ?? true } });
  if (o.lang) await english(page);
  await page.route(/infra\/water\/settings$/, (r) => {
    if (r.request().method() === 'PUT') {
      const body = r.request().postDataJSON() as Record<string, boolean>;
      saved.push(body);
      now = body[KEY];
    }
    const mine = now === null ? {} : { [KEY]: now };
    return r.fulfill({ json: { values: { 'water.enabled': true, ...mine }, editable: { [KEY]: o.manage ?? true }, ranges: {}, sampler_running: true } });
  });
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/settings?set=prices'));
  await inLang(page, o.lang ?? 'he');
  await expect(page.locator('[data-card="shared"]')).toBeVisible();
  return { card: page.locator('[data-card="climb"]'), saved };
}

test('the settings today: nothing about automatic bills', async ({ page }, info) => {
  const { card } = await settingsPage(page, null);
  await expect(card).toHaveCount(0);
  await shot(page, info, 'settings-today');
});

test('the settings: a draft is the choice, and the other one is saved at once', async ({ page }, info) => {
  const { card, saved } = await settingsPage(page, true);
  await expect(card.locator('[data-climb="draft"]')).toHaveAttribute('aria-pressed', 'true');
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-draft');
  await noOverflow(page);
  await card.locator('[data-climb="draft"]').click(); // the choice that is there already
  await card.locator('[data-climb="send"]').click();
  await expect(card.locator('[data-climb="send"]')).toHaveAttribute('aria-pressed', 'true');
  expect(saved).toEqual([{ [KEY]: false }]);
  await shot(page, info, 'settings-send');
});

test('the settings in English', async ({ page }, info) => {
  const { card } = await settingsPage(page, true, { lang: 'en' });
  await expect(card).toContainText('Keep a draft to check');
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-en');
  await noOverflow(page);
});

test('whoever does not manage the tariffs sees the choice and cannot change it', async ({ page }) => {
  const { card } = await settingsPage(page, true, { manage: false });
  await expect(card.locator('[data-climb="send"]')).toBeDisabled();
  await expect(card.locator('[data-climb-who]')).toBeVisible();
});

test('an automatic bill that stayed a draft says why, in the list and on its page', async ({ page }, info) => {
  const held = { b4: { origin: 'auto', waits_for: 'meter_climb' } };
  await installWaterMock(page, { bill: held, events: { b4: [{ at: '2026-11-01T06:05:00Z', action: 'auto_held', actor: { kind: 'system', display_name: null }, details: { why: ['meter_climb'] } }] } });
  await page.goto(waterUrl('/infra/water/bills'));
  await expect(page.locator('[data-waits]').first()).toContainText('עלייה פתאומית של מונה');
  await noOverflow(page);
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await expect(page.locator('[data-waits]')).toContainText('ייתכן שנספרו יותר מדי מים');
  await expect(page.locator('[data-bill-log]')).toContainText('השאירה טיוטה');
  await shot(page, info, 'bill-held');
  await noOverflow(page);
});

test('an automatic bill that was sent all the same keeps the warning on its page', async ({ page }, info) => {
  const told = { at: '2026-11-01T06:05:00Z', action: 'climb_told', actor: { kind: 'system', display_name: null }, details: { meter: 'משרדים צפון', m3: '21.932', day: '2026-10-05', last_day: '2026-10-05' } };
  await installWaterMock(page, { bill: { b1: { origin: 'auto' } }, events: { b1: [told] } });
  await page.goto(waterUrl('/infra/water/bills/b1'));
  await expect(page.locator('[data-climb-told]')).toContainText('יצא אוטומטית עם אזהרה: המונה משרדים צפון עלה בבת אחת ב־21.932 מ״ק ב־5 באוקטובר');
  await shot(page, info, 'bill-sent-with-warning');
  await noOverflow(page);
});
