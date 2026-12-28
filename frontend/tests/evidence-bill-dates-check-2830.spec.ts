import { expect, test, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { EL, open, screen } from './electricity-ui';
import { settle } from './helpers/settle';
import { english, inLang } from './helpers/page-lang';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-DATES-CHECK-2830: the day of a payment and of "sent": one that has not come is refused by the field, one before the issue is confirmed (all is invented).
// Needs the vite dev server: the electricity pages are opened on their harness page, which is not part of a build.
//   --project=desktop --project=tablet --project=mobile
//   SHOTS=<folder> npx playwright test tests/evidence-bill-dates-check-2830.spec.ts --workers=2
const DIR = process.env.SHOTS ?? 'test-results/bill-dates-check';
async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `after-${name}-${info.project.name}.png`) });
}
const inside = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const dialog = (page: Page, name: 'paid' | 'sent') => page.locator(`[data-dialog="${name}"]`);
const REFUSED = { he: 'התאריך הזה עוד לא הגיע. אפשר לרשום עד היום, 05.10.2026.', en: 'This date has not come yet. Up to today, 05.10.2026, can be written.' };
test.describe.configure({ timeout: 180_000 });

/** The water bill was issued on 1 October 2026; the server says what day it is. */
async function water(page: Page, lang: 'he' | 'en', theme: 'light' | 'dark') {
  const sent: Record<string, unknown>[] = [];
  const bill: Record<string, unknown> = { total: '100.00', payments: { items: [], recorded: true, received: '0.00', left: '100.00', over: '0.00', next: 'in', to_refund: null, tell_to: 0 } };
  await installWaterMock(page, { bill: { b3: bill } });
  await page.route(/\/water\/bills\/b3\/paid/, async (route) => {
    const body = route.request().postDataJSON() as { at: string };
    sent.push(body);
    if (body.at > '2026-10-05') return route.fulfill({ status: 422, json: { code: 'bill_day_future', user_message: REFUSED[lang], details: { fields: ['at'], today: '2026-10-05' } } });
    Object.assign(bill, { state: 'paid', paid: { at: body.at, reference: '' } });
    const got = await page.evaluate(async (u) => (await fetch(u)).json() as Promise<unknown>, route.request().url().replace(/\/b3\/.*$/, '/b3'));
    return route.fulfill({ json: got });
  });
  if (lang === 'en') await english(page);
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b3', 'classic', theme));
  await inLang(page, lang);
  await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 20_000 });
  return sent;
}

for (const [lang, theme] of [['he', 'light'], ['he', 'dark'], ['en', 'light']] as const) {
  test(`a payment on a day that has not come, and on one before the issue, ${lang} ${theme}`, async ({ page }, info) => {
    const sent = await water(page, lang, theme);
    await page.locator('[data-act="paid"]').click();
    const d = dialog(page, 'paid'), day = d.locator('[data-date]'), save = d.locator('[data-confirm]'), why = d.locator('[data-day-refused]'), early = d.locator('[data-day-early]');
    await expect(why).toBeHidden();
    await expect(early).toHaveCount(0);

    await day.fill('2026-10-06');
    await save.click();
    await expect(why).toHaveText(REFUSED[lang]);
    await expect(day).toHaveAttribute('aria-invalid', 'true');
    await expect(d.locator('.alert'), 'it is said once, by the field').toHaveCount(0);
    await expect(save).toHaveAttribute('disabled', '');
    expect(await inside(page)).toBe(true);
    await shot(page, info, `future-${lang}-${theme}`);

    await day.fill('2026-09-28');
    await expect(why).toBeHidden();
    await expect(early).toContainText('01.10.2026');
    await expect(save, 'not before it is confirmed').toHaveAttribute('disabled', '');
    expect(await inside(page)).toBe(true);
    await shot(page, info, `early-${lang}-${theme}`);
    await early.getByRole('checkbox').click();
    await expect(save).not.toHaveAttribute('disabled', '');
    await day.fill('2026-09-27');
    await expect(save, 'another day is confirmed again').toHaveAttribute('disabled', '');
    await early.getByRole('checkbox').click();
    await save.click();
    await expect(d).not.toBeVisible();
    expect(sent.map((s) => [s.at, s.before_issue])).toEqual([['2026-10-06', undefined], ['2026-09-27', true]]);
  });
}

test('an electricity bill that was sent: the same field and the same question', async ({ page }, info) => {
  await open(page, `${EL}/bills/b104`); // issued on 2 October 2026; the demo is at the fourth
  await screen(page, 'bill');
  await page.locator('[data-act="sent"]').click();
  const d = dialog(page, 'sent'), day = d.locator('[data-date]'), save = d.locator('[data-confirm]');
  await day.fill('2026-10-05');
  await save.click();
  await expect(d.locator('[data-day-refused]')).toContainText('04.10.2026');
  await shot(page, info, 'sent-future-he-light');
  await day.fill('2026-10-01');
  await expect(d.locator('[data-day-early]')).toContainText('02.10.2026');
  await shot(page, info, 'sent-early-he-light');
  await d.locator('[data-day-early]').getByRole('checkbox').click();
  await save.click();
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'sent');
  await expect(page.locator('[data-bill-details] [data-sent-at]')).toHaveText('01.10.2026');
});
