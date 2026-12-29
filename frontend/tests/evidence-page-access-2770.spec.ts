import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { VIEWER } from './page-access-fixtures';
import { at, installPageAccessMock, type Person } from './page-access-mock';

// PAGE-ACCESS-2770: the pictures of the evidence folder (invented people, recorders and views only). Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-page-access-2770.spec.ts --workers=1
// SW_SHOTS: another folder.
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'PAGE-ACCESS-2770');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const screen = (page: Page) => page.locator('page-access-screen');
const LOOKS = [['he', 'light'], ['he', 'dark'], ['en', 'light'], ['en', 'dark']] as const;
const viewer = (open: string[], home = ''): Person => ({ id: 'dana', name: 'דנה לוי', permissions: VIEWER, page_access: { open, home, recordings: false, views: null, sources_limited: false } });

for (const [lang, scheme] of LOOKS) {
  test(`the screen, ${lang} ${scheme}`, async ({ page }, info) => {
    mkdirSync(OUT, { recursive: true });
    const shot = async (name: string) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}-${lang}-${scheme}.png`) });
    };
    await installPageAccessMock(page, { lang });
    for (const [name, hash] of [['pages', 'user/dana'], ['recorders', 'user/dana?tab=recorders'], ['preview', 'user/dana?tab=preview'], ['role', 'role/night']] as const) {
      if (name === 'preview' && info.project.name === 'desktop') continue; // beside the card there
      await gotoApp(page, at(`/system/access/pages/${hash}`, scheme));
      await expect(screen(page).locator('[data-card]')).toBeVisible();
      await shot(name);
    }
    await gotoApp(page, at('/system/access', scheme));
    await expect(page.locator('system-access [data-page-mark]').first()).toBeVisible();
    await shot('marks');
    await gotoApp(page, at('/system/access?tab=roles', scheme));
    await expect(page.locator('system-access [data-page-mark]').first()).toBeVisible();
    await shot('role-marks');
  });

  test(`a limited person, ${lang} ${scheme}`, async ({ page }, info) => {
    mkdirSync(OUT, { recursive: true });
    const shot = async (name: string) => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}-${lang}-${scheme}.png`) });
    };
    const mock = await installPageAccessMock(page, { lang, person: viewer(['#/live/wall', '#/live/views', '#/investigate/events'], '#/live/views') });
    await gotoApp(page, at('/system/storage', scheme));
    await expect(page.locator('sw-app [data-page-closed]')).toBeVisible();
    await shot('no-access');
    mock.change({ page_access: { open: ['#/live/views'], home: '#/live/views', recordings: false, views: null, sources_limited: false } });
    await page.locator('sw-app [data-page-closed] sw-button, sw-app [data-page-closed] button').first().click();
    await expect(page.locator('live-views')).toBeVisible();
    await expect(page.locator('sw-app nav.rail')).toHaveCount(0);
    await shot('one-page');
  });
}
