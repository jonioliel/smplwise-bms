import { test, expect } from '@playwright/test';
import { installTicketsMock, url } from './tickets-mocks';

// FLAKE-TICKETS-CAL-2730: the list's view switch must not move under a press. The managers' board key joins the group when the user's rights
// arrive (tickets/meta), and the calendar key sits after it; the keys are held disabled until then, so no press lands on a key that is about
// to move (it hit the board key and left the list for the board - the calendar never appeared).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tickets-view-switch-2730.spec.ts --project=mobile --project=desktop
const L = 'sw-app tickets-list';

test.use({ timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });

test('the view switch is held until the rights arrive, then offers the board key and the calendar key stays where the press lands', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await installTicketsMock(page, { schedule: true });
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  // registered after the mock: it answers first and hands the request on to the mock once released
  await page.route('**/api/v1/tickets/meta', async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto('about:blank');
  await page.goto(url('/tickets/mine'));
  const keys = page.locator(`${L} [data-view-switch] [data-view]`);
  const cal = page.locator(`${L} [data-view-switch] [data-view="calendar"]`);
  await expect(cal).toHaveCount(1);
  // the rights have not arrived: nothing to press yet, and no board key
  await expect(cal).toBeDisabled();
  await expect(page.locator(`${L} [data-view-switch] [data-view="board"]`)).toHaveCount(0);
  const before = await keys.count();
  release();
  // the rights arrived (a manager): the board key joined, the keys are live
  await expect(page.locator(`${L} [data-view-switch] [data-view="board"]`)).toHaveCount(1);
  expect(await keys.count()).toBe(before + 1);
  await expect(cal).toBeEnabled();
  await cal.click();
  await expect(page.locator(`${L} tickets-calendar [data-cal]`)).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#/tickets/mine');
});
