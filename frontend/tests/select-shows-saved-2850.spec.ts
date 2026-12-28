import { expect, test } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';
import { installIntakeSettings } from './report-sticker-mocks';

// SELECT-SELECTED-2850: a list shows the value that is saved, also after a save that was refused.
// The `selected` attribute of an option is only its default: once somebody picked an option by hand, the browser no longer reads its attribute, so a list that
// marked its value with the attribute stayed on the wrong option when the code changed the value.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/select-shows-saved-2850.spec.ts --workers=1
test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

test('requests: a default department that was refused is not shown as chosen', async ({ page }) => {
  const site = await installIntakeSettings(page, { stickers: false });
  await gotoApp(page, at('/system/tickets?tab=channel'));
  const list = page.locator('[data-intake="default_department"]');
  await expect(list).toHaveValue('', { timeout: 30_000 });
  const ids = await list.locator('option').evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
  expect(ids.length, 'two departments to choose from').toBeGreaterThan(1);
  site.refuse = true;
  const answered = () => page.waitForResponse((r) => r.url().endsWith('/tickets/settings') && r.request().method() === 'PUT');
  await Promise.all([answered(), list.selectOption(ids[0]!)]);
  await expect(list).toBeEnabled();
  await expect.soft(list, 'nothing was saved').toHaveValue('');
  site.refuse = false;
  await Promise.all([answered(), list.selectOption(ids[0]!)]);
  await expect(list).toBeEnabled();
  await expect(list).toHaveValue(ids[0]!);
  site.refuse = true;
  await Promise.all([answered(), list.selectOption(ids[1]!)]);
  await expect(list).toBeEnabled();
  await expect(list).toHaveValue(ids[0]!);
  expect(site.saved).toEqual([{ default_department: ids[0] }]);
});
