import { expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { installShiftArea, type AreaMock, type AreaOpts } from './shift-area-mocks';

// SHIFT-FOLLOWUPS-2850: the screens of SHIFT-FOLLOWUPS-2830 and SHIFT-REMIND-WORKER-2830 - two settings, a slot more than a year ahead, too many open requests to swap.
// Fake people only; the real build. SW_SHOTS=<dir> keeps the pictures.
const OUT = process.env.SW_SHOTS;
const size = () => test.info().project.name;
const wide = () => size() === 'desktop';
const FAR = 'התאריך רחוק יותר משנה מהיום. כדאי לבדוק את השנה.';
const LIMIT = 'יש לך כבר המספר המרבי של בקשות החלפה פתוחות. אפשר לבטל בקשה או לחכות לתשובה.';

async function open(page: Page, at: string, o: AreaOpts = {}, before: (st: AreaMock) => void = () => {}) {
  const st = await installShiftArea(page, o);
  before(st);
  await page.goto(url(at, 'classic', o.dark ? 'dark' : 'light'));
  await expect(page.locator('sw-app main')).toBeVisible({ timeout: 30_000 });
  await settle(page);
  return st;
}
async function shot(page: Page, name: string) {
  await settle(page);
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${size()}.png`) });
}
/** Nothing in any shadow root scrolls, and nothing is wider than the page. */
async function noScroll(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const out: string[] = [];
    const walk = (root: Document | ShadowRoot) => {
      for (const el of root.querySelectorAll<HTMLElement>('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (!el.clientHeight || !el.getClientRects().length) continue;
        if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) out.push(`${el.tagName.toLowerCase()}.${el.className} ${el.scrollHeight}>${el.clientHeight}`);
      }
    };
    walk(document);
    const d = document.documentElement;
    if (d.scrollWidth > d.clientWidth + 1) out.push(`page x ${d.scrollWidth}>${d.clientWidth}`);
    return out;
  }), { message: 'nothing scrolls', timeout: 5000 }).toEqual([]);
}
const cards = (p: Page) => p.locator('sw-app system-shift shift-area-settings');
const board = (p: Page) => p.locator('sw-app shift-board');
const changes = () => `/shift/board${wide() ? '' : '?view=changes'}`;
async function turnTo(list: Locator, row: Locator) {
  await expect(list.locator('[data-user]').first()).toBeVisible();
  for (let i = 0; i < 6 && !(await row.count()); i++) await list.locator('[data-pager-next]:enabled').first().click();
  await expect(row).toBeVisible();
}

for (const v of [{ name: 'he' }, { name: 'en', en: true }, { name: 'dark', dark: true }] as const) {
  test(`the two settings of the teams stand on one screen, ${v.name}`, async ({ page }) => {
    await open(page, '/system/shift', v);
    await expect(cards(page).locator('[data-setting="remind_workers"]')).toBeVisible();
    await expect(cards(page).locator('[data-setting="swaps_open"] output')).toHaveText('10');
    await noScroll(page);
    await shot(page, `settings-${v.name}`);
  });
}
test('each setting is saved alone, and the switch beside it does not go along', async ({ page }) => {
  const st = await open(page, '/system/shift');
  await cards(page).locator('[data-setting="remind_workers"]').click();
  await cards(page).locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, tasks: { remind_workers: false } });
  await expect(cards(page).locator('.bar [role="status"]')).toHaveText('נשמר');
  await cards(page).locator('[data-setting="swaps_open"]').getByRole('button').last().click();
  await cards(page).locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 2, swaps: { max_open: 11 } });
  expect(st.settings.tasks).toEqual({ tell_nobody: true, remind_workers: false });
});
test('changing the notice of the manager keeps what was chosen for the workers', async ({ page }) => {
  const st = await open(page, '/system/shift');
  await cards(page).locator('[data-setting="remind_workers"]').click();
  await cards(page).locator('[data-setting="tell_nobody"]').click();
  await expect(cards(page).locator('[data-setting="remind_workers"]')).toHaveJSProperty('checked', false);
  await cards(page).locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, tasks: { tell_nobody: false, remind_workers: false } });
});
test('the number stops at the ends of its range', async ({ page }) => {
  await open(page, '/system/shift', {}, (st) => { st.settings.swaps = { max_open: 1 }; });
  await expect(cards(page).locator('[data-setting="swaps_open"] sw-button').first()).toHaveAttribute('disabled', '');
});
test('a server without the two settings: their rows are not there, and the others are saved', async ({ page }) => {
  const st = await open(page, '/system/shift', {}, (s) => { s.settings.tasks = { tell_nobody: true }; delete s.settings.swaps; delete s.settings.ranges.swaps_open; });
  await expect(cards(page).locator('[data-setting="tell_nobody"]')).toBeVisible();
  await expect(cards(page).locator('[data-setting="remind_workers"], [data-setting="swaps_open"]')).toHaveCount(0);
  await cards(page).locator('[data-setting="tell_nobody"]').click();
  await cards(page).locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, tasks: { tell_nobody: false } });
});

test('a slot more than a year ahead says so before the save and after it, and is saved', async ({ page }) => {
  const st = await open(page, changes(), { as: 'manager', far: true });
  await board(page).locator('[data-missing] sw-button').first().click();
  const dlg = board(page).locator('shift-slot-dialog');
  await expect(dlg.locator('[data-far]')).toHaveText(FAR);
  await turnTo(dlg, dlg.locator('[data-user="u-yael"]'));
  await dlg.locator('[data-user="u-yael"]').click();
  await noScroll(page);
  await shot(page, 'far');
  await dlg.locator('[data-save]').click();
  await expect(board(page).locator('.toast')).toHaveText(new RegExp(`המשמרת עודכנה\\.\\s*${FAR.replace(/\./g, '\\.')}`));
  expect(st.calls.at(-1)?.method).toBe('PUT');
});
test('an ordinary slot has no such line', async ({ page }) => {
  await open(page, changes(), { as: 'manager' });
  await board(page).locator('[data-missing] sw-button').first().click();
  await expect(board(page).locator('shift-slot-dialog [data-count]')).toBeVisible();
  await expect(board(page).locator('shift-slot-dialog [data-far]')).toHaveCount(0);
});

for (const en of [false, true]) {
  test(`too many open requests to swap: the dialog stays with what was written, ${en ? 'en' : 'he'}`, async ({ page }) => {
    const st = await open(page, changes(), { as: 'worker', swapLimit: true, en });
    await board(page).locator('[data-new-swap]').click();
    const dlg = board(page).locator('shift-slot-dialog');
    await dlg.locator('[data-note]').fill('תודה');
    await turnTo(dlg, dlg.locator('[data-user="u-lior"]'));
    await dlg.locator('[data-user="u-lior"]').click();
    await dlg.locator('[data-send]').click();
    await expect(dlg.getByRole('alert')).toHaveText(en ? 'You already have the most open swap requests allowed. You can cancel one or wait for an answer.' : LIMIT);
    expect(st.calls.at(-1)?.path).toBe('swaps');
    await expect(dlg.locator('[data-note]')).toHaveValue('תודה');
    await expect(dlg.locator('[data-user="u-lior"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(dlg.locator('[data-send]')).not.toHaveAttribute('disabled');
    await noScroll(page);
    await shot(page, `swap-limit-${en ? 'en' : 'he'}`);
  });
}
