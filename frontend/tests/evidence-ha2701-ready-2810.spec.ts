import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gotoApp } from './helpers/app-ready';

// HA-2701-READY-2810: the compatibility card names a trigger whose own field sits inside `options` (refused from HA 2027.1) and the fields to
// move. Demo mode, RTL and English, 1440 / 1024 / 390. The card's other cases are in evidence-ha2610-compat.spec.ts.
//   npx playwright test tests/evidence-ha2701-ready-2810.spec.ts --project=desktop --workers=1
const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/HA-2701-READY-2810');
const SIZES = [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 390, height: 844 }];
const TEXT = { he: ['שדה טריגר במקום שגוי', 'יש להעביר אותם אל הטריגר עצמו'], en: ['Trigger field in the wrong place', 'move them to the trigger itself'] } as const;

test.beforeAll(() => fs.mkdirSync(EVIDENCE, { recursive: true }));

for (const lang of ['he', 'en'] as const) {
  for (const size of SIZES) {
    test(`trigger field in the wrong place ${lang} ${size.width}`, async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'the spec sets its own three sizes');
      await page.setViewportSize(size);
      await page.route('**/api/v1/**', (route) => route.abort()); // demo mode whatever runs behind the preview
      await page.addInitScript((l) => {
        localStorage.setItem('sw.demo.automations', JSON.stringify({ compat: true }));
        localStorage.setItem('sw.ui.lang', l);
      }, lang);
      await gotoApp(page, '/?design=a#/system/automations');
      const card = page.locator('[data-card="compat"]');
      await expect(card).toBeVisible({ timeout: 30_000 }); // the screen is a file of its own: a loaded machine needs more than 5 s for it
      const row = page.locator('[data-compat="automation:demo-compat-3"]');
      await expect(row.locator('[data-compat-code="trigger_options_base_key"]')).toHaveText(TEXT[lang][0]);
      await expect(row).toContainText(TEXT[lang][1]);
      await expect(row.locator('bdi')).toHaveText('enabled, id');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await card.scrollIntoViewIfNeeded();
      await card.screenshot({ path: path.join(EVIDENCE, `compat-${lang}-${size.width}.png`) });
    });
  }
}
