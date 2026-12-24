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
const none = { billed: [], readings: [], small: [] as object[], removed: [], unchecked_until: null, revision: null, reason_required: false };

async function dialog(page: Page, small: object[], lang?: 'en') {
  const sent: Record<string, unknown>[] = [];
  await installWaterMock(page);
  if (lang) await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } }));
  await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: { ...none, small } }));
  await page.route(/infra\/water\/bills\/b4\/issue$/, (r) => {
    sent.push(r.request().postDataJSON() as Record<string, unknown>);
    return r.fulfill({ status: 409, json: { code: 'draft_stale', user_message: 'x', retryable: false, correlation_id: '', details: {} } });
  });
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await page.locator('[data-act="issue"]').click();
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
