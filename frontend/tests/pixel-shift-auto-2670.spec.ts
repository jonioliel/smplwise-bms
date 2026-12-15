import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { ON, installShift, installViewing, viewingRunning } from './shift-auto-2670-mocks';

// SHIFT-AUTO-2670 pixel baselines (titles carry `pixel-stable`: the gate's pixel shard runs only those): the "send the summary automatically"
// card of הגדרות › אבטחה › סיכום ומסירת משמרת, switched on with a last result, and the camera viewing report's part of the monthly delivery
// card - desktop 1440 and phone 390, light and dark, domus, mocked backend, a fixed clock. Baselines are per OS: the Linux ones are taken
// on the runner with `--update-snapshots=missing`; on an OS without a baseline the check is skipped, not failed.
test.use({ launchOptions: { args: ['--disable-lcd-text'] } });

const NOW = new Date('2026-10-12T12:00:00+03:00');

const noBaseline = (info: { snapshotPath: (...name: string[]) => string; config: { updateSnapshots: string } }, name: string) =>
  !['all', 'changed', 'missing'].includes(info.config.updateSnapshots) && !fs.existsSync(info.snapshotPath(name));

async function fonts(page: Page) {
  await page.evaluate(async () => { await Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 16px Heebo`, 'אבג abc 123'))); await document.fonts.ready; });
  await settle(page);
}

test.describe('pixel: the shift summary and the viewing report that send themselves', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone only');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`pixel-stable: the automatic shift summary card, on, with its last result ${scheme}`, async ({ page }, info) => {
      await page.clock.setFixedTime(NOW);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await installShift(page, { view: ON });
      await page.goto(url('/system/security/shift', 'domus', scheme));
      await expect(page.locator('sw-app system-security shift-settings-form [data-shift-settings]')).toBeVisible({ timeout: 30_000 });
      const pane = page.locator('sw-app system-security shift-settings-page [data-shift-settings-panes]');
      if (await pane.isVisible()) await pane.locator('[data-pane="auto"]').click();
      const card = page.locator('sw-app system-security shift-delivery-card [data-shift-delivery]');
      await expect(card.locator('[data-delivery-state="on"]')).toContainText('נשלח כל בוקר ב־07:00');
      await fonts(page);
      const file = `shift-auto-card-${scheme}-${info.project.name === 'mobile' ? '390' : '1440'}.png`;
      if (noBaseline(info, file)) test.info().annotations.push({ type: 'skipped-pixel', description: `${file}: no baseline on ${process.platform}` });
      else await expect(card).toHaveScreenshot(file, { maxDiffPixels: 250, animations: 'disabled', caret: 'hide', timeout: 15_000 });
    });

    test(`pixel-stable: the camera viewing report's part of the monthly delivery card, on ${scheme}`, async ({ page }, info) => {
      await page.clock.setFixedTime(NOW);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await installViewing(page, { view: viewingRunning() });
      await page.goto(url('/system/infra/insights', 'domus', scheme));
      const part = page.locator('viewing-delivery');
      await expect(part.locator('[data-viewing-state]')).toHaveText('פעילה');
      // the part is taller than a phone: the window grows to hold it whole, so the phone's fixed top controls do not cover its first rows
      const size = page.viewportSize()!;
      const box = await part.boundingBox();
      await page.setViewportSize({ width: size.width, height: Math.max(size.height, Math.ceil((box?.height ?? 0) + 400)) });
      await part.scrollIntoViewIfNeeded();
      await fonts(page);
      const file = `viewing-auto-part-${scheme}-${info.project.name === 'mobile' ? '390' : '1440'}.png`;
      if (noBaseline(info, file)) test.info().annotations.push({ type: 'skipped-pixel', description: `${file}: no baseline on ${process.platform}` });
      else await expect(part).toHaveScreenshot(file, { maxDiffPixels: 250, animations: 'disabled', caret: 'hide', timeout: 15_000 });
    });
  }
});
