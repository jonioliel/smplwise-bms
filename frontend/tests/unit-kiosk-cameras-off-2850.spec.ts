import { test, expect, type Page } from '@playwright/test';
import { mount, openForms } from './helpers/form-page';

// CAMERAS-OFF-ZERO-2850: on the camera screen of a post, the tile of the disconnected cameras is red only while a camera is disconnected.
//   npx playwright test -c playwright.unit.config.ts tests/unit-kiosk-cameras-off-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.describe.configure({ timeout: 90_000 }); // the first case of a run also builds the page

const SIZES = [
  ['desktop', { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }],
  ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
  ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
] as const;

/** Three cameras: a page of the phone holds that many, and the tiles count the cameras of the page. */
async function open(page: Page, off: number) {
  const cameras = Array.from({ length: 3 }, (_, i) => ({ id: `c${i}`, name: `camera ${i}`, recorder_id: 'r', channel: i + 1, enabled: true, status: i < off ? 'offline' : 'online', sort_order: i }));
  await openForms(page, ["import '../screens/kiosk-wall';"], (s) => {
    if (s.path === 'cameras') return { body: { cameras, floors: [], rooms: [], recorder: null } };
    if (s.path === 'health/summary') return { body: { status: 'ok', items: [], checked_at: '2026-12-28T10:00:00Z', version: 'x' } };
    if (s.path === 'settings') return { body: { settings: {} } };
    return undefined;
  });
  await mount(page, 'kiosk-wall', {});
  const tile = (name: string) => page.locator('.stat').filter({ hasText: name });
  await expect(tile('מצלמות מחוברות').locator('b')).toHaveText(`${3 - off}/3`);
  const look = (name: string) => tile(name).evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el.querySelector('.ic')!).backgroundColor]);
  return { off: tile('מצלמות מנותקות'), look };
}

for (const [size, use] of SIZES) {
  test.describe(size, () => {
    test.use(use);

    test('no camera is disconnected: the tile looks like the tile beside it', async ({ page }) => {
      const { off, look } = await open(page, 0);
      await expect(off.locator('b')).toHaveText('0');
      expect(await look('מצלמות מנותקות')).toEqual(await look('מצלמות מחוברות'));
    });

    test('one camera is disconnected: the tile is red', async ({ page }) => {
      const { off, look } = await open(page, 1);
      await expect(off.locator('b')).toHaveText('1');
      const [tile, icon] = await look('מצלמות מנותקות');
      const [plainTile, plainIcon] = await look('מצלמות מחוברות');
      expect(tile).not.toBe(plainTile);
      expect(icon).not.toBe(plainIcon);
    });
  });
}
