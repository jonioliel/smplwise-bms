import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { settle } from './helpers/settle';
import { openShades } from './shades-home-2590-mocks';

// SHADES-HOME-2590 pixel baselines: the shades screen of the home interface (state 1, the cards) and its panel (state 4, the big drawing,
// favourite positions, the slat tilt), light and dark, desktop 1440 and phone 390, mocked backend, fixed clock. Baselines are per OS: the
// Linux ones are generated on the runner with `--update-snapshots`; on an OS without a baseline the check is skipped, not failed.
//   npx playwright test tests/pixel-shades-home-2590.spec.ts --project=desktop --project=mobile -u --workers=1

const NOW = new Date('2026-12-08T12:00:00+02:00').getTime();
const home = (page: Page) => page.locator('sw-home');

const noBaseline = (info: { snapshotPath: (...name: string[]) => string; config: { updateSnapshots: string } }, name: string) =>
  !['all', 'changed'].includes(info.config.updateSnapshots) && !fs.existsSync(info.snapshotPath(name));

const fileOf = (info: { project: { name: string } }, name: string) => `${name}-${info.project.name === 'mobile' ? '390' : '1440'}.png`;

async function compare(page: Page, info: Parameters<typeof noBaseline>[0] & { project: { name: string } }, target: ReturnType<Page['locator']>, name: string) {
  const file = fileOf(info, name);
  await settle(page);
  if (noBaseline(info, file)) test.info().annotations.push({ type: 'skipped-pixel', description: `${file}: no baseline on ${process.platform}` });
  else await expect(target).toHaveScreenshot(file, { maxDiffPixels: 40, animations: 'disabled', caret: 'hide', timeout: 15_000 });
}

test.describe('pixel-stable: home shades (cards, panel)', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone only');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`shades cards ${scheme}`, async ({ page }, info) => {
      await page.clock.setFixedTime(NOW);
      await openShades(page, { scheme, now: NOW });
      await expect(home(page)).toHaveAttribute('data-hs-scheme', scheme);
      await compare(page, info, home(page).locator('main'), `home-shades-cards-${scheme}`);
    });

    test(`shades panel ${scheme}`, async ({ page }, info) => {
      await page.clock.setFixedTime(NOW);
      await openShades(page, { scheme, now: NOW });
      await home(page).locator('.lcard.shd', { has: page.locator('.ln b', { hasText: /^תריס גדול$/ }) }).locator('.ln').click();
      const sheet = home(page).locator('.shd-sheet');
      await expect(sheet).toBeVisible();
      await compare(page, info, sheet, `home-shades-panel-${scheme}`);
    });
  }
});
