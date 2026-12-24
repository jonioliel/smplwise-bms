import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { at } from './page-access-mock';
import type { TurnoverAsk, TurnoverSaveAsk } from '../src/api/customer-turnover';
import type { DemoState } from '../src/customer-card/turnover-demo';

// TURNOVER-HOUR-AND-CARD-2800, the hour in the turnover window: a place that passes inside a day, and what a person read on the meters
// (invented customers only).
//   npx playwright test tests/turnover-hour-2800.spec.ts --workers=2

const stage = (page: Page, name: string) => page.locator(`[data-stage=${name}]`);
const field = (page: Page, name: string) => page.locator(`[data-field="${name}"]`);
const read = (page: Page, meter = 'energy/m-e412/closing') => field(page, `read-${meter}`);

async function open(page: Page, state: DemoState = 'preview', lang: 'he' | 'en' = 'he') {
  const m = await installTurnoverMock(page, state, { lang });
  await gotoApp(page, at(TURNOVER));
  await expect(stage(page, 'choose')).toBeVisible({ timeout: 20_000 });
  return { m, last: <T = TurnoverAsk>(call: string) => m.sent.filter((s) => s.call === call).at(-1)?.body as T };
}
async function inside(page: Page, day = '2026-12-12', hour = '14:00') {
  await field(page, 'name').fill('גל לדוגמה');
  await field(page, 'ends').fill(day);
  await field(page, 'ends-time').fill(hour);
}
async function look(page: Page) {
  await page.locator('[data-look]').click();
  await expect(stage(page, 'preview')).toBeVisible();
}
/** Nothing of a step is below the edge, except on a telephone. */
async function fits(page: Page, step: string) {
  await expect(stage(page, step)).toBeVisible();
  await settle(page);
  const box = await page.locator('customer-turnover-dialog sw-dialog').first().evaluate((dialog) => {
    const [body, stage] = [dialog.shadowRoot?.querySelector('.body'), dialog.querySelector('.stage')];
    return body && stage ? { tall: body.scrollHeight - body.clientHeight, wide: Math.max(body.scrollWidth - body.clientWidth, stage.scrollWidth - stage.clientWidth) } : null;
  });
  expect(box, step).not.toBeNull();
  expect(box?.wide, `${step}: wide`).toBeLessThanOrEqual(0);
  if (test.info().project.name !== 'mobile') expect(box?.tall, `${step}: tall`).toBeLessThanOrEqual(0);
}

test('an hour beside the day: the next customer starts then, and both sides say it', async ({ page }) => {
  const { last } = await open(page);
  await inside(page);
  await expect(field(page, 'starts')).toHaveValue('2026-12-12');
  await expect(field(page, 'starts-time')).toHaveValue('14:00');
  await expect(stage(page, 'choose')).toContainText('היום מתחלק בשעה 14:00');
  await fits(page, 'choose');
  await look(page);
  expect(last('preview')).toMatchObject({ ends_on: '2026-12-12', ends_time: '14:00', starts_on: '2026-12-12', starts_time: '14:00' });
  await expect(page.locator('[data-over] .out')).toContainText('עד 12.12.2026 בשעה 14:00');
  await expect(page.locator('[data-over] .in')).toContainText('מחויב מ־12.12.2026 בשעה 14:00');
  await expect(page.locator('[data-over] .gap')).toHaveAttribute('data-days', '0');
  await expect(page.locator('[data-final=a-e412]')).toContainText('12.12.2026 בשעה 14:00');
  await expect(page.locator('[data-opens=a-e412]')).toContainText('חשבונות מ־12.12.2026 בשעה 14:00');
  await fits(page, 'preview');
  await page.locator('[data-approve]').click();
  await expect(stage(page, 'saved')).toContainText('עד 12.12.2026 בשעה 14:00');
});

test('the hour is taken back, and everything is whole days again', async ({ page }) => {
  const { last } = await open(page);
  await inside(page);
  await field(page, 'ends-time').fill('');
  await expect(field(page, 'starts')).toHaveValue('2026-12-13');
  await expect(field(page, 'starts-time')).toHaveValue('');
  await look(page);
  expect(Object.keys(last<Record<string, unknown>>('preview')).filter((k) => /time|later|typed/.test(k))).toEqual([]);
  await expect(page.locator('[data-over] .out')).toContainText('עד 12.12.2026, כולל');
});

test('time between the two is said with its hours, and an entry before the other one left is refused here', async ({ page }) => {
  await open(page);
  await inside(page);
  await field(page, 'starts-time').fill('16:30');
  await expect(page.locator('[data-gap]')).toContainText('12.12.2026 בשעה 14:00 עד 12.12.2026 בשעה 16:30');
  await look(page);
  await expect(page.locator('[data-over] .gap')).toContainText('זמן ריק');
  await page.locator('[data-back]').click();
  await field(page, 'starts-time').fill('13:00');
  await page.locator('[data-look]').click();
  await expect(page.locator('#err-starts')).toHaveText('הלקוח הבא נכנס לפני שהיוצא עזב.');
});

test('an hour that came twice that night: which one is asked once, and is sent for both', async ({ page }) => {
  const { last } = await open(page);
  await inside(page, '2026-10-25', '01:30');
  await look(page);
  const ask = page.locator('[data-twice]');
  await expect(ask).toHaveCount(1);
  await expect(ask).toContainText('השעה 01:30 הייתה פעמיים');
  await expect(ask.locator('[data-hour=first]')).toHaveAttribute('aria-pressed', 'true');
  await ask.locator('[data-hour=second]').click();
  await expect.poll(() => last('preview')).toMatchObject({ ends_later: true, starts_later: true });
  await expect(ask.locator('[data-hour=second]')).toHaveAttribute('aria-pressed', 'true');
  await fits(page, 'preview');
});

test('what is written on the meter: checked against the measurement, and forgotten with its moment', async ({ page }) => {
  const { last } = await open(page);
  await inside(page);
  await look(page);
  await page.locator('[data-read-meters]').click();
  await expect(stage(page, 'typed')).toContainText('המדידה: 84,210 קוט״ש');
  await fits(page, 'typed');
  await read(page).fill('12,34');
  await page.locator('[data-typed-done]').click();
  await expect(read(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(read(page)).toBeFocused();
  await read(page).fill('84,210.5');
  await page.locator('[data-typed-done]').click();
  await expect(stage(page, 'preview')).toBeVisible();
  expect(last('preview').typed).toEqual([{ medium: 'energy', meter_id: 'm-e412', side: 'closing', value: '84210.5' }]);
  await expect(page.locator('[data-final=a-e412]')).toContainText('הוקלד: 84,210.5 קוט״ש');
  await expect(page.locator('[data-approve]')).toBeEnabled();
  await page.locator('[data-back]').click();
  await field(page, 'ends-time').fill('15:00');
  await look(page);
  expect(last('preview')).not.toHaveProperty('typed');
});

test('a number that is far off: a reason is written, or the number is corrected', async ({ page }) => {
  const { last } = await open(page);
  await inside(page);
  await look(page);
  await page.locator('[data-read-meters]').click();
  await read(page).fill('84300');
  await page.locator('[data-typed-done]').click();
  await expect(page.locator('[data-missing=m-e412]')).toContainText('יותר מהמותר');
  await fits(page, 'preview');
  await page.locator('[data-accept]').getByRole('checkbox').click();
  await expect(page.locator('[data-approve]'), 'the mark alone is not enough').toBeDisabled();
  await field(page, 'reason').fill('הצג של המונה הוחלף');
  await page.locator('[data-approve]').click();
  await expect(stage(page, 'saved')).toBeVisible();
  expect(last<TurnoverSaveAsk>('save')).toMatchObject({ reason: 'הצג של המונה הוחלף', accept_missing: true });
  await expect(page.locator('[data-reason]')).toContainText('הצג של המונה הוחלף');
});

test('in English every new text is English', async ({ page }) => {
  await open(page, 'preview', 'en');
  await inside(page);
  await expect(stage(page, 'choose')).toContainText('The day is split at 14:00');
  await look(page);
  await expect(page.locator('[data-over] .out')).toContainText('Until 12.12.2026 at 14:00');
  await page.locator('[data-read-meters]').click();
  await expect(stage(page, 'typed')).toContainText('What the meters say');
});
