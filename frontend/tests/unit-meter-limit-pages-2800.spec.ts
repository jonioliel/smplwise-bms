/**
 * METER-LIMIT-FIELD-2800, in the pages themselves, on the invented building of METER-CONTROL-2780. `@unit-page-spec`: it runs against the development server:
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5279/ npx playwright test -c playwright.unit.config.ts tests/unit-meter-limit-pages-2800.spec.ts
 * A build has no invented building, so the tests are skipped there.
 */
import { expect, test, type Page } from '@playwright/test';

const go = (page: Page, hash: string) => page.evaluate((h) => { window.location.hash = h; }, hash);

test.beforeEach(async ({ page }) => {
  await page.goto('/?mockup=meters#/infra/electricity/control');
  await expect(page.locator('elec-control-page')).toHaveAttribute('data-mc-ready', '', { timeout: 60_000 });
  test.skip((await page.locator('[data-mockup]').count()) === 0, 'the invented building is in the development server only');
});

test('a meter behind a transformer takes what the transformer can carry', async ({ page }, info) => {
  const card = page.locator('elec-meter-page');
  await go(page, '#/infra/electricity/control?meter=main&part=manage');
  await card.locator('[data-meter-limit]').click();
  const dialog = page.locator('elec-limit-dialog');
  await expect(dialog.locator('[data-limit-value]')).toHaveValue('1000');
  await expect(dialog).toContainText('שנאי של 1,000 אמפר: עד 690 קילוואט');
  await page.screenshot({ path: info.outputPath('limit.png') });
  await expect(dialog.locator('[data-limit-save]'), 'nothing changed yet').toHaveAttribute('disabled', '');
  await dialog.locator('[data-limit-offer]').click();
  await expect(dialog.locator('[data-limit-value]')).toHaveValue('690');
  await expect(dialog.locator('[data-limit-offer]'), 'it is taken').toHaveCount(0);
  await dialog.locator('[data-limit-save]').click();
  await expect(dialog).toHaveCount(0);
  await card.locator('[data-meter-limit]').click();
  await expect(dialog.locator('[data-limit-value]')).toHaveValue('690');
});

test('a meter without one is offered nothing, and a wrong number is not saved', async ({ page }) => {
  await go(page, '#/infra/electricity/meters?meter=sh1');
  const card = page.locator('elec-meter-card');
  await expect(card.locator('[data-meter-limit-now]')).toHaveText('40 קילוואט');
  await card.locator('[data-meter-limit]').click();
  const dialog = page.locator('elec-limit-dialog');
  await expect(dialog.locator('[data-limit-offer]')).toHaveCount(0);
  await dialog.locator('[data-limit-value]').fill('0');
  await expect(dialog.locator('[data-limit-bad]')).toHaveText('מספר גדול מ־0, עד 10,000');
  await expect(dialog.locator('[data-limit-save]')).toHaveAttribute('disabled', '');
  await dialog.locator('[data-limit-value]').fill('62.5');
  await dialog.locator('[data-limit-save]').click();
  await expect(card.locator('[data-meter-limit-now]')).toHaveText('62.5 קילוואט');
});

type Opt = { medium?: 'electricity' | 'water'; value: number; ratio?: number; other?: number };
/** The dialog alone in the page of the app; what it asks to store goes to window.__saves. `other`: the limit that somebody else stored before the first save. */
async function alone(page: Page, o: Opt) {
  await page.evaluate(async (o) => {
    await import(/* @vite-ignore */ '/src/electricity/limit-dialog.ts' as string);
    const saves: number[] = ((window as unknown as { __saves: number[] }).__saves = []);
    const el = Object.assign(document.createElement('elec-limit-dialog'), { medium: 'electricity', ...o, save: (n: number) => Promise.resolve(saves.push(n) === 1 && o.other ? o.other : null) });
    el.addEventListener('saved', () => el.remove());
    document.body.append(el);
  }, o);
  const dialog = page.locator('body > elec-limit-dialog');
  await expect(dialog.locator('[data-limit-value]')).toBeVisible();
  return { dialog, field: dialog.locator('[data-limit-value]'), save: dialog.locator('[data-limit-save]'), saves: () => page.evaluate(() => (window as unknown as { __saves: number[] }).__saves) };
}

for (const medium of ['electricity', 'water'] as const)
  test(`${medium}: it is said before saving that past days and bills do not change`, async ({ page }) => {
    const { dialog } = await alone(page, { medium, value: 100 });
    await expect(dialog).toContainText('שינוי חל מהקריאה הבאה, וימים וחשבונות שעברו לא משתנים.');
  });

test('enter on the number that is stored already, typing, and leaving the field store nothing', async ({ page }) => {
  const { field, saves } = await alone(page, { value: 1000, ratio: 200 });
  await field.press('Enter');
  await field.fill('250');
  await field.blur();
  expect(await saves()).toEqual([]);
});

for (const [name, o, typed, n, said] of [
  ['MW and not kW', { value: 1000 }, '0.69', 0.69, 'קטן פי 1,449 מהמגבלה עכשיו, 1,000 קילוואט.'],
  ['a decimal comma', { value: 1000 }, '0,125', 0.125, 'קטן פי 8,000 מהמגבלה עכשיו, 1,000 קילוואט.'],
  ['cubic metres and not litres', { medium: 'water', value: 20_000 }, '6', 6, 'קטן פי 3,333 מהמגבלה עכשיו, 20,000 ליטר לשעה.'],
  ['watts and not kW', { value: 100 }, '5000', 5000, 'גדול פי 50 מהמגבלה עכשיו, 100 קילוואט.'],
] as [string, Opt, string, number, string][])
  test(`a number that is far from the limit is asked about before it is stored: ${name}`, async ({ page }, info) => {
    const { dialog, field, save, saves } = await alone(page, o);
    await field.fill(typed);
    await expect(dialog.locator('[data-limit-far]')).toHaveText(said);
    await field.press('Enter');
    await expect(dialog.locator('[data-limit-ask]')).toBeVisible();
    await expect(save).toHaveText('כן, לשמור');
    await page.screenshot({ path: info.outputPath('far.png') });
    expect(await saves()).toEqual([]);
    await field.fill(`${typed}1`);
    await expect(dialog.locator('[data-limit-ask]'), 'another number is asked about again').toHaveCount(0);
    await field.fill(typed);
    await save.click();
    expect(await saves()).toEqual([]);
    await save.click();
    await expect(dialog).toHaveCount(0);
    expect(await saves()).toEqual([n]);
  });

test('a limit that somebody else stored meanwhile is said, and written over only when it is saved again', async ({ page }, info) => {
  const { dialog, field, save, saves } = await alone(page, { value: 1000, other: 690 });
  await field.fill('250');
  await save.click();
  await expect(dialog.locator('[data-limit-changed]')).toHaveText('המגבלה השתנתה בינתיים ל־690 קילוואט. שמירה תחליף אותה.');
  await page.screenshot({ path: info.outputPath('changed.png') });
  expect(await saves()).toEqual([250]);
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(await saves()).toEqual([250, 250]);
});

test('the same limit that somebody else stored meanwhile is a saved one', async ({ page }) => {
  const { dialog, field, save, saves } = await alone(page, { value: 1000, other: 690 });
  await field.fill('690');
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(await saves()).toEqual([690]);
});
