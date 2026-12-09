import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { appReady } from './helpers/app-ready';
import { settle } from './helpers/settle';

// AUTOMATION-HA2612-2590: the automations list picks several automations ("בחירה"), "מחק נבחרים" moves them to the recycle bin after a
// confirmation that names what will be skipped, a skipped item is reported with its reason, and the recycle bin has "שחזר הכל".
// Demo mode (api/automations-mock.ts), 1440 and 390, light and dark; the desktop project only (the tests set their own sizes).
// Pictures for the compare page go to SW_SHOTS_DIR (default: test-results/auto-2590):
//   SW_BASE_URL=http://127.0.0.1:4711/ npx playwright test tests/evidence-automation-ha2612-2590.spec.ts --project=desktop --workers=1

const OUT = process.env.SW_SHOTS_DIR || path.resolve('test-results/auto-2590');
const SIZES = { '1440': { width: 1440, height: 900 }, '390': { width: 390, height: 844 } } as const;
const scr = (page: Page) => page.locator('sw-app devices-automations');

async function open(page: Page, size: keyof typeof SIZES, scheme: 'light' | 'dark', view: 'rows' | 'cards' = 'rows', user: 'installer' | 'household' = 'installer', hash = '/devices/automations') {
  await page.setViewportSize(SIZES[size]);
  await page.emulateMedia({ colorScheme: scheme });
  await page.route('**/api/v1/**', (route) => route.abort());
  await page.addInitScript((c) => {
    try {
      localStorage.setItem('sw.demo.automations', JSON.stringify({ scheme: c.scheme, user: c.user }));
      localStorage.setItem('sw.automations.view', JSON.stringify(c.view));
    } catch {
      /* storage unavailable */
    }
  }, { scheme, view, user });
  await page.goto('about:blank');
  await page.goto(`/?design=a&fit=off#${hash}`);
  await appReady(page);
  await expect(scr(page).locator('[data-auto-grid]')).toBeVisible();
}

const tag = (view: 'rows' | 'cards') => (view === 'rows' ? 'automation-row' : 'automation-card');
/** The items this caller may delete (the demo also lists read-only YAML automations, which a bulk delete would skip). */
const deletable = (page: Page, view: 'rows' | 'cards' = 'rows') => scr(page).locator(tag(view)).filter({ has: page.locator('[data-deletable]') });
async function pick(page: Page, view: 'rows' | 'cards', n: number) {
  const items = deletable(page, view);
  for (let i = 0; i < n; i++) await items.nth(i).locator('[data-card-pick]').click();
  await settle(page); // the bulk bar slides in: callers measure the page after a pick
}
const pageHeight = (page: Page) => page.evaluate(() => document.scrollingElement!.scrollHeight);

test.describe('pictures for the compare page', () => {
  for (const size of ['1440', '390'] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`shots: the list, then picking (${size}, ${scheme})`, async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'desktop project only (it sets its own sizes)');
        fs.mkdirSync(OUT, { recursive: true });
        await open(page, size, scheme);
        await settle(page);
        await page.screenshot({ path: path.join(OUT, `list-${size}-${scheme}.png`) });
        await scr(page).locator('[data-bulk-start]').click();
        await pick(page, 'rows', 2);
        await settle(page);
        await page.screenshot({ path: path.join(OUT, `select-${size}-${scheme}.png`) });
        await scr(page).locator('[data-bulk-delete]').click();
        await expect(scr(page).locator('[data-dialog="bulk-delete"] [data-dialog-ok]')).toBeVisible();
        await settle(page);
        await page.screenshot({ path: path.join(OUT, `confirm-${size}-${scheme}.png`) });
        await scr(page).locator('[data-dialog="bulk-delete"] [data-dialog-ok]').click();
        await expect(scr(page).locator('[data-auto-note]')).toContainText('הועברו לסל המחזור');
        await page.evaluate(() => { location.hash = '#/devices/automations/trash'; });
        await expect(scr(page).locator('automation-drawer [data-trash-restore-all]')).toBeVisible();
        await settle(page);
        await page.screenshot({ path: path.join(OUT, `trash-${size}-${scheme}.png`) });
      });
    }
  }
});

for (const view of ['rows', 'cards'] as const) {
  test(`picking in the ${view} view: a check box instead of the switch, no menu, the bar in the toolbar's line (no new height)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop project only (it sets its own sizes)');
    for (const size of ['1440', '390'] as const) {
      await open(page, size, 'light', view);
      const first = deletable(page, view).first();
      await expect(first.locator('[data-card-select]')).toHaveCount(0);
      const top = await scr(page).locator('[data-auto-grid]').boundingBox();
      const h0 = await pageHeight(page);
      await scr(page).locator('[data-bulk-start]').click();
      await expect(scr(page).locator('[data-bulk-bar]')).toBeVisible();
      await expect(scr(page).locator('[data-search]')).toHaveCount(0);
      await expect(first.locator('[data-card-select]')).toHaveCount(1);
      await expect(first.locator('[data-card-toggle]')).toHaveCount(0);
      await expect(first.locator('[data-card-menu]')).toHaveCount(0);
      // two where the page shows two deletable items (the cards view on a phone shows one card a page)
      const n = Math.min(2, await deletable(page, view).count());
      await pick(page, view, n);
      await expect(scr(page).locator('[data-bulk-count]')).toContainText(String(n));
      await expect(first.locator('[data-card-pick]')).toHaveAttribute('aria-pressed', 'true');
      // a press on a picked item un-picks it; the page's "select all" picks every item of the page
      await first.locator('[data-card-pick]').click();
      await expect(scr(page).locator('[data-bulk-count]')).toContainText(String(n - 1));
      await scr(page).locator('[data-bulk-page]').click();
      const onPage = await scr(page).locator(tag(view)).count();
      await expect(scr(page).locator('[data-bulk-count]')).toContainText(String(onPage));
      await settle(page);
      const after = await scr(page).locator('[data-auto-grid]').boundingBox();
      expect(Math.abs((after?.y ?? 0) - (top?.y ?? 0))).toBeLessThanOrEqual(1); // the bar takes the toolbar's own line
      expect(await pageHeight(page)).toBeLessThanOrEqual(h0); // picking adds no height (a control screen never scrolls)
      await scr(page).locator('[data-bulk-cancel]').click();
      await expect(scr(page).locator('[data-bulk-bar]')).toHaveCount(0);
      await expect(first.locator('[data-card-select]')).toHaveCount(0);
    }
  });
}

test('"מחק נבחרים" moves the picked to the recycle bin, "שחזור" brings them back, and "שחזר הכל" restores the bin', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop project only (it sets its own sizes)');
  await open(page, '1440', 'light');
  const firstTwo = () => deletable(page).locator('[data-card-open]').evaluateAll((els) => els.slice(0, 2).map((e) => e.textContent!.trim()));
  const names = await firstTwo();
  const d = scr(page).locator('automation-drawer');
  await scr(page).locator('[data-bulk-start]').click();
  await pick(page, 'rows', 2);
  await scr(page).locator('[data-bulk-delete]').click();
  const dlg = scr(page).locator('[data-dialog="bulk-delete"]');
  await expect(dlg).toContainText('סל המחזור');
  await dlg.locator('[data-dialog-ok]').click();
  await expect(scr(page).locator('[data-auto-note]')).toContainText('2 פריטים הועברו לסל המחזור');
  for (const n of names) await expect(scr(page).locator('automation-row', { hasText: n })).toHaveCount(0);
  await scr(page).locator('[data-note-action]').click(); // "שחזור" of the toast: both come back
  await expect(scr(page).locator('[data-auto-note]')).toContainText('שוחזרו');
  await page.evaluate(() => { location.hash = '#/devices/automations/trash'; });
  await expect(d.locator('[data-trash]').first()).toBeVisible();
  for (const n of names) await expect(d.locator('[data-trash]', { hasText: n })).toHaveCount(0); // back out of the bin
  await page.evaluate(() => { location.hash = '#/devices/automations'; });
  await expect(scr(page).locator('[data-bulk-start]')).toBeVisible();

  // again, then "שחזר הכל" in the recycle bin
  const names2 = await firstTwo();
  await scr(page).locator('[data-bulk-start]').click();
  await pick(page, 'rows', 2);
  await scr(page).locator('[data-bulk-delete]').click();
  await scr(page).locator('[data-dialog="bulk-delete"] [data-dialog-ok]').click();
  await expect(scr(page).locator('[data-auto-note]')).toContainText('הועברו לסל המחזור');
  await page.evaluate(() => { location.hash = '#/devices/automations/trash'; });
  await expect(d.locator('[data-trash-restore-all]')).toBeVisible();
  for (const n of names2) await expect(d.locator('[data-trash]', { hasText: n })).toHaveCount(1);
  expect(await d.locator('[data-trash]').count()).toBeGreaterThanOrEqual(2); // the two just deleted, beside what the demo bin holds
  await d.locator('[data-trash-restore-all]').click();
  await expect(scr(page).locator('[data-auto-note]')).toContainText('שוחזרו');
  for (const n of names2) await expect(d.locator('[data-trash]', { hasText: n })).toHaveCount(0);
  // whatever stayed in the bin is named with its reason above the list
  if (await d.locator('[data-trash]').count()) await expect(d.locator('[data-trash-skipped]')).toBeVisible();
});

test('a household editor: what may not be deleted is named before, and reported after - never silently', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop project only (it sets its own sizes)');
  await open(page, '1440', 'light', 'rows', 'household');
  await scr(page).locator('[data-bulk-start]').click();
  await scr(page).locator('[data-bulk-page]').click();
  await scr(page).locator('[data-bulk-delete]').click();
  const dlg = scr(page).locator('[data-dialog="bulk-delete"]');
  await expect(dlg.locator('[data-dialog-ok]')).toBeVisible();
  // the names are paged (never a scrolling list): the whole count is the list's data-bulk-total
  const blockedList = dlg.locator('[data-bulk-blocked]');
  const blocked = (await blockedList.count()) ? Number(await blockedList.getAttribute('data-bulk-total')) : 0;
  await dlg.locator('[data-dialog-ok]').click();
  if (blocked > 0) {
    const rep = scr(page).locator('[data-dialog="bulk-report"]');
    await expect(rep.locator('[data-bulk-skipped]')).toHaveAttribute('data-bulk-total', String(blocked));
    await expect(rep.locator('[data-bulk-skipped] li')).toHaveCount(Math.min(blocked, 8)); // one page of names (8 wide)
    await expect(rep.locator('[data-bulk-skipped] small').first()).not.toBeEmpty();
  } else {
    await expect(scr(page).locator('[data-auto-note]')).toContainText('הועברו לסל המחזור');
  }
});
