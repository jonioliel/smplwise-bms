import { test, expect, type Page } from '@playwright/test';
import { url } from './generator-mocks';

// CAL-MINE-SPECS-2580: הגדרות › חיבורי יומן hides "שיוך יומן" on a connection the user may not link through (the server answers
// `mine: false`; since FIX-CALENDAR-2570 it refuses the binding with a 403). The demo store (no network) has no `mine`; the spec gives
// the cards the flag the server would give for the demo user (u0: the iCal connection is his, the two of Ronit are not) and checks the
// buttons. The same run writes the before / after pictures of the compare page (SW_MINE_SHOTS=<folder>; light + dark, desktop + phone).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-cal-mine-2580.spec.ts --workers=1
const CLOCK = new Date('2026-10-29T10:40:00+02:00');
const Y = 'sw-app system-calendar-sync';
const SHOTS = process.env.SW_MINE_SHOTS ?? '';
const phone = () => test.info().project.name === 'mobile';

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.clock.setFixedTime(CLOCK);
  await page.goto('about:blank');
  await page.goto(url('/system/calendar-sync', 'classic', scheme));
  await expect(page.locator(`${Y} [data-sync-screen]`)).toBeVisible();
}

async function card(page: Page, p: 'ical' | 'google' | 'microsoft') {
  if (phone()) await page.locator(`${Y} [data-provider-tab="${p}"]`).click();
  const c = page.locator(`${Y} [data-provider="${p}"]`);
  await expect(c).toBeVisible();
  return c;
}

test.describe('the link button follows the mine flag (CAL-MINE-SPECS-2580)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`another person's connection has no "שיוך יומן" ${scheme}`, async ({ page }) => {
      await open(page, scheme);
      // before: no flag from the server (an older server, or the demo) -> the button stays, as it always was
      const google = await card(page, 'google');
      await expect(google.locator('[data-bind]')).toBeVisible();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/before-${phone() ? 'phone' : 'desktop'}-${scheme}.png` });
      // after: the flag the server gives the demo user
      await page.locator(Y).evaluate((el) => {
        const s = el as unknown as { conns: { owner: { id: string }; mine?: boolean }[] };
        s.conns = s.conns.map((c) => ({ ...c, mine: c.owner.id === 'u0' }));
      });
      await expect(google.locator('[data-bind]')).toHaveCount(0);
      await expect(google.locator('[data-conn-error], [data-bind]')).toHaveCount(0);
      const ical = await card(page, 'ical');
      await expect(ical.locator('[data-bind]')).toBeVisible(); // his own connection keeps the button
      if (phone()) await card(page, 'google');
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/after-${phone() ? 'phone' : 'desktop'}-${scheme}.png` });
    });
  }
});
