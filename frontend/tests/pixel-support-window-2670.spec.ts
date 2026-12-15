import { expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { settle } from './helpers/settle';
import { CARD, PAST, SUMMARY, inst, installer, manager, windowOf } from './support-window-2670-mocks';

// SUPPORT-WINDOW-2670 pixel baselines (titles carry `pixel-stable`): the installer's support page (the state of the system, and the page
// after the window closed) and the manager's card while a window is open - desktop 1440, tablet 1024 and phone 390, the mocked backend of
// support-window-2670-mocks.ts, a fixed clock. The time left counts on the page's own steady clock, so it is masked. Baselines are per OS:
// the Linux ones are generated on the runner with `--update-snapshots`; on an OS without a baseline the check is skipped, not failed.
test.use({ launchOptions: { args: ['--disable-lcd-text'] } });

const noBaseline = (info: { snapshotPath: (...name: string[]) => string; config: { updateSnapshots: string } }, name: string) =>
  !['all', 'changed'].includes(info.config.updateSnapshots) && !fs.existsSync(info.snapshotPath(name));

const WIDTH: Record<string, string> = { desktop: '1440', tablet: '1024', mobile: '390' };

async function compare(page: Page, target: Locator | Page, name: string, mask: Locator[]) {
  const info = test.info();
  const file = `${name}-${WIDTH[info.project.name] ?? info.project.name}.png`;
  await page.evaluate(async () => {
    await Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 16px Heebo`, 'אבג abc 123')));
    await document.fonts.ready;
  });
  await settle(page);
  if (noBaseline(info, file)) info.annotations.push({ type: 'skipped-pixel', description: `${file}: no baseline on ${process.platform}` });
  else await expect(target).toHaveScreenshot(file, { maxDiffPixels: 250, animations: 'disabled', caret: 'hide', mask, timeout: 15_000 });
}

test.describe('pixel: support window', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });
  test.afterEach(async ({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

  test('pixel-stable: the installer page, the state of the system', async ({ page }) => {
    await installer(page, inst({ live: true, diagnostics: true }));
    const p = page.locator('arx-support');
    await expect(p.locator('[data-support-grid] .item').first()).toBeVisible({ timeout: 30_000 });
    await compare(page, page, 'support-installer-system', [p.locator('[data-support-left]')]);
  });

  test('pixel-stable: the installer page after the window closed', async ({ page }) => {
    // reached the way the installer meets it: the page is open, the window ends, the next request says so (a closed window has no
    // session left, so a reload shows the sign-in page instead - the real-backend walk covers that)
    const st = inst();
    await installer(page, st);
    const p = page.locator('arx-support');
    await expect(p.locator('[data-support-grid] .item').first()).toBeVisible({ timeout: 30_000 });
    st.closed = true;
    await p.locator('[data-support-check]').click();
    await expect(p.locator('[data-support-ended]')).toBeVisible({ timeout: 30_000 });
    await compare(page, page, 'support-installer-closed', []);
  });

  test("pixel-stable: the manager's card while a window is open", async ({ page }) => {
    const open = windowOf({ live: true, signed_in: 1, summary: { ...SUMMARY, sign_ins: 1, checks: 2, last_seen_at: PAST.opened_at } });
    await manager(page, { open, recent: [PAST], bodies: [], ended: [] });
    const card = page.locator(CARD);
    await expect(card.locator('[data-support-end]')).toBeVisible();
    await compare(page, card, 'support-card-open', [card.locator('[data-support-left]')]);
  });
});
