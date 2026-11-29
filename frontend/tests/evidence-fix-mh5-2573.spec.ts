import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { settle } from './helpers/settle';
import { mockP2 } from './home-v3-p2-mocks';

// FIX-MH5-2573 (fifth deep review of maps and the home interface, docs/review/DEEP-REVIEW-2573-MAPS-HOME.md): the built app against a
// MOCKED backend (nothing is sent anywhere). Fails on the build before the change (release/2570-train b1c3d343d), passes after it:
//   MH5-10  "who is home": a phone that stopped reporting (`home: null`) is "not known" with its last report, never "not home", and the
//           tile does not say "nobody is home" while someone is not known.
// With SHOTS_DIR set it also writes the pictures of the compare page (private/planning/fix_mh5_2573_compare_2026-11-29.html).
//   npx playwright test tests/evidence-fix-mh5-2573.spec.ts --project=desktop --project=mobile --workers=2

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
test.use({ launchOptions: { args: ['--disable-lcd-text'] } });
const OUT = process.env.SHOTS_DIR;
const SIDE = process.env.SHOTS_SIDE === 'before' ? 'before' : 'after';

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const home = (page: Page) => page.locator('sw-home');

async function shot(page: Page, name: string, project: string) {
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await settle(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${project}-${SIDE}.png`) });
}

async function openPresence(page: Page, scheme: 'light' | 'dark', people: unknown[]) {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
  await mockP2(page, { now: Date.now() });
  const layout = { welcomed: true, theme: scheme === 'dark' ? 'midnight' : 'classic', scheme };
  await page.route('**/api/v1/home/prefs', (r) => json(r, { favourites: {}, layout, seed: {} }));
  await page.route('**/api/v1/home/presence', (r) => json(r, { enabled: true, me_hidden: false, people, home_count: 1, unknown_count: 2 }));
  await page.goto('about:blank');
  await page.goto('/#/home/presence');
  await home(page).waitFor();
  await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2'))).toBe(true);
  await settle(page);
}

test.describe('MH5-10: who is home - unknown is not "not home"', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`a phone that stopped reporting is "not known" with its last report (${scheme})`, async ({ page }, info) => {
      if (scheme === 'dark' && !OUT) test.skip(true, 'the dark run only takes the pictures');
      const iso = (minAgo: number) => new Date(Date.now() - minAgo * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
      await openPresence(page, scheme, [
        { user_id: 'dev-noa', name: 'נועה', me: true, home: true, at: iso(150), seen_at: iso(2) },
        { user_id: 'dev-yon', name: 'יונתן', me: false, home: null, at: null, seen_at: iso(400) },
        { user_id: 'dev-maya', name: 'מאיה', me: false, home: null, at: null, seen_at: iso(95) },
        { user_id: 'dev-yuval', name: 'יובל', me: false, home: false, at: iso(202), seen_at: iso(202) },
      ]);
      const rows = home(page).locator('.prow');
      await expect(rows).toHaveCount(4);
      await shot(page, 'presence', info.project.name + (scheme === 'dark' ? '-dark' : '')); // before the checks: the base's picture too
      const yon = rows.filter({ hasText: 'יונתן' });
      await expect(yon).toContainText('לא ידוע');
      await expect(yon).not.toContainText('לא בבית');
      await expect(yon).toContainText('דיווח אחרון');
      await expect(rows.filter({ hasText: 'יובל' })).toContainText('לא בבית');
    });
  }
});
