import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { url } from './access-control-mocks';
import { installDoorwinMock } from './door-windows-mocks';
import { settlePage } from './pixel-settle';

// FIX-WA3-2572 (DEEP-REVIEW-2571 WA3-02, owner decision a): a release that left a door held is offered again on the door screen - the
// same hold, then one confirm; the server sends it in the name of the person who presses it. Mocked backend only (tests/door-windows-mocks.ts):
// nothing reaches access control, a station or a door. Screenshots: SW_SHOTS_DIR (default test-results/release-again-2572), light + dark.
const SCREEN = 'sw-app door-windows-screen';
const OUT = process.env.SW_SHOTS_DIR || path.resolve('test-results', 'release-again-2572');

async function boot(page: Page, scheme: 'light' | 'dark') {
  const mock = await installDoorwinMock(page, { emergency: { enabled: true }, releaseAgain: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('about:blank');
  await page.goto(url('/wiskey/door-windows', 'classic', scheme));
  await expect(page.locator(`${SCREEN} [data-dw-week]`)).toBeVisible({ timeout: 30_000 });
  return { mock, errors };
}

async function shot(page: Page, info: TestInfo, name: string) {
  fs.mkdirSync(OUT, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`a partly released incident offers "release again" (${scheme})`, async ({ page }, info) => {
    const { mock, errors } = await boot(page, scheme);
    await shot(page, info, `release-again-${scheme}`); // taken first: on a build without the fix this is the "before" picture
    const strip = page.locator(`${SCREEN} door-emergency-strip`);
    await expect(strip.locator('[data-em-strip="lock_secure"][data-em-again]')).toContainText('דלתות שלא שוחררו: 1');
    await expect(strip).toContainText('השחרור נשלח בשמך');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
    const b = page.locator(`${SCREEN} door-emergency-strip door-hold-button[data-em-release] button`);
    await b.scrollIntoViewIfNeeded();
    const box = (await b.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1700);
    await page.mouse.up();
    await expect(strip.locator('[data-em-release-confirm]')).toHaveText('שחרור חוזר');
    await shot(page, info, `release-again-confirm-${scheme}`);
    await strip.locator('[data-em-release-confirm]').click();
    await expect.poll(() => mock.posts.find((p) => /incidents\/inc-1\/release$/.test(p.path))?.body).toMatchObject({ confirmed: true });
    await expect.poll(() => mock.posts.find((p) => p.path === 'doors/emergency/prepare')?.body).toMatchObject({ action: 'release', incident_id: 'inc-1' });
    expect(errors).toEqual([]);
  });
}
