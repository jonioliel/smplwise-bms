import { expect, test, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METER-LIMIT-FIELD-2800: a dialog of the card of a meter is about the meter it was opened on. The card stays on the page when it goes to another meter
// (the back button of the browser), so what was typed for one meter must not be saved for the other. Against the mock server: an invented building.

const MEDIA = {
  electricity: { a: 'm3', b: 'm4', card: 'elec-meter-card', at: (id: string) => `/infra/electricity/meters?meter=${id}`,
    dialogs: ['rename', 'place', 'silent', 'limit', 'ratio-fix', 'replace', 'remove'].map((k) => `[data-meter-${k}]`).concat('[data-reading-add]') },
  water: { a: 'w2', b: 'w3', card: 'water-meter-card', at: (id: string) => `/infra/water/meters?meter=${id}`, dialogs: ['rename', 'limit', 'replace', 'remove'].map((k) => `[data-meter-${k}]`).concat('[data-reading]') },
} as const;
type Medium = keyof typeof MEDIA;

const install = (page: Page, medium: Medium) => (medium === 'water' ? installWaterMock(page) : installElectricityMock(page, { perms: PERMS.bills }));
const shows = (page: Page, medium: Medium, id: string) => page.locator(`${MEDIA[medium].card} [data-meter-card="${id}"]`).waitFor({ state: 'attached' });

/** The card on meter `a`, and then on meter `b`: "back" goes to `a`. */
async function onTheSecond(page: Page, medium: Medium) {
  const { a, b, at } = MEDIA[medium];
  await page.goto('about:blank');
  await page.goto((medium === 'water' ? waterUrl : url)(at(a)));
  await shows(page, medium, a);
  await page.evaluate((h) => { window.location.hash = h; }, at(b));
  await shows(page, medium, b);
}

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one project');
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const medium of ['electricity', 'water'] as const) {
  const { a, b, card, dialogs } = MEDIA[medium];
  const open = `${card} sw-dialog[open]`;

  test(`${medium}: every dialog of the card closes when the card goes to another meter`, async ({ page }) => {
    test.setTimeout(180_000);
    await install(page, medium);
    for (const button of dialogs) {
      await onTheSecond(page, medium);
      await page.locator(`${card} ${button}`).click();
      await expect(page.locator(open), button).toHaveCount(1);
      await page.goBack();
      await shows(page, medium, a);
      await expect.soft(page.locator(open), button).toHaveCount(0, { timeout: 2_000 });
    }
  });

  test(`${medium}: "remove" removes only the meter it was opened on`, async ({ page }) => {
    await install(page, medium);
    const removed: string[] = [];
    await page.route(/\/(energy|water)\/meters\/[^/?]+(\?.*)?$/, (route) => {
      if (route.request().method() !== 'DELETE') return route.fallback();
      removed.push(new URL(route.request().url()).pathname.split('/').at(-1)!);
      return route.fulfill({ json: {} });
    });
    const dialog = page.locator(`${card} [data-meter-remove-dialog]`);
    const yes = dialog.locator('[data-meter-remove-confirm], [data-dialog-save]');
    await onTheSecond(page, medium);
    await page.locator(`${card} [data-meter-remove]`).click();
    await expect(yes).toBeVisible();
    await page.goBack();
    await shows(page, medium, a);
    if (await yes.isVisible()) await yes.click(); // whoever does not see that the meter changed
    await expect(page.locator(open)).toHaveCount(0);
    expect(removed, 'nobody asked to remove this one').toEqual([]);
    await page.locator(`${card} [data-meter-remove]`).click();
    await yes.click();
    await expect.poll(() => removed).toEqual([a]);
  });

  test(`${medium}: a limit that is being saved stays the limit of its meter`, async ({ page }) => {
    await install(page, medium);
    const saved: string[] = [];
    let answer = () => {};
    const left = new Promise<void>((go) => { answer = go; });
    await page.route(/\/(energy|water)\/meters\/[^/?]+$/, async (route) => {
      if (route.request().method() !== 'PATCH') return route.fallback();
      saved.push(new URL(route.request().url()).pathname.split('/').at(-1)!);
      if (saved.length > 1) return route.fulfill({ json: {} });
      await left; // somebody else changed the meter meanwhile: it is read again, and saved again
      return route.fulfill({ status: 409, json: { code: 'revision_conflict', user_message: 'x', retryable: false, correlation_id: 'x', details: {} } });
    });
    await onTheSecond(page, medium);
    await page.locator(`${card} [data-meter-limit]`).click();
    await page.locator(`${card} [data-limit-value]`).fill('3999');
    await page.locator(`${card} [data-limit-save]`).click();
    await expect.poll(() => saved).toEqual([b]);
    await page.goBack();
    await shows(page, medium, a);
    answer();
    await expect.poll(() => saved.length).toBe(2);
    expect(saved).toEqual([b, b]);
    await shows(page, medium, a);
  });
}
