import { expect, test } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { at, installPageAccessMock } from './page-access-mock';

// PAGE-ACCESS-SELECT-2830: the two lists of the page access screen, the home page and (on a phone) the ready templates, show the choice that is applied.
// The `selected` attribute of an option is only its default: once somebody picked an option by hand, the browser no longer reads its attribute, so a list that
// marked its value with the attribute stayed on the wrong option when the code changed the value.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/page-access-select-2830.spec.ts --workers=1
test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

test('page access: after "cancel" the list shows the home page that is applied', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  await gotoApp(page, at('/system/access/pages/user/dana'));
  const screen = page.locator('page-access-screen');
  const home = screen.locator('[data-home]');
  await expect(home).toHaveValue('#/live/wall', { timeout: 30_000 });
  await home.selectOption('#/live/views', { timeout: 10_000 });
  await screen.locator('[data-save]').click();
  await expect.poll(() => mock.puts.map((p) => p.access.home)).toEqual(['#/live/views']);
  await expect(screen.locator('[data-save]')).toHaveAttribute('disabled', '');
  await home.selectOption('#/devices/notices', { timeout: 10_000 });
  await expect(screen.locator('[data-save]')).not.toHaveAttribute('disabled', '');
  await screen.locator('[data-cancel]').click();
  await expect(screen.locator('[data-save]')).toHaveAttribute('disabled', '');
  await expect.soft(home, 'the home page that is shown').toHaveValue('#/live/views');
  // something else is changed and saved: the home page goes out as it was
  await screen.locator('[data-mode] button').nth(2).click();
  await screen.locator('[data-save]').click();
  await expect.poll(() => mock.puts.map((p) => p.access.home)).toEqual(['#/live/views', '#/live/views']);
});

test('page access on a phone: the list shows the template that is applied', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'a list on a phone only');
  const mock = await installPageAccessMock(page);
  await gotoApp(page, at('/system/access/pages/user/noa'));
  const screen = page.locator('page-access-screen');
  const templates = screen.locator('[data-templates]');
  const mode = (i: number) => expect(screen.locator('[data-mode] button').nth(i)).toHaveAttribute('aria-pressed', 'true');
  await expect(templates).toHaveValue('', { timeout: 30_000 });
  await templates.selectOption('live');
  await mode(1);
  await expect.soft(templates, 'after the first choice').toHaveValue('live');
  await templates.selectOption('norec');
  await mode(2);
  await expect.soft(templates, 'after the second choice').toHaveValue('norec');
  await screen.locator('[data-save]').click();
  await expect.poll(() => mock.puts.map((p) => p.access.mode)).toEqual(['except']);
  await expect(screen.locator('[data-save]')).toHaveAttribute('disabled', '');
  await expect.soft(templates, 'after the save').toHaveValue('norec');
});
