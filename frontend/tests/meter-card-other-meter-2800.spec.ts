import { expect, test, type Page, type Route } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import { installWaterMock, waterUrl } from './wkwater-mocks';
import { demoControl } from '../src/electricity/control-mock';

// METER-LIMIT-FIELD-2800: a dialog of the card of a meter is about the meter it was opened on. The card stays on the page when it goes to another meter
// (the back button of the browser, "next" on the page of a meter), so what was typed for one meter must not be saved for the other, and what the server says
// about one is not shown on the other. Against the mock server: an invented building.

const MEDIA = {
  electricity: { a: 'm3', b: 'm4', card: 'elec-meter-card', at: (id: string) => `/infra/electricity/meters?meter=${id}`,
    dialogs: ['rename', 'place', 'silent', 'limit', 'ratio-fix', 'replace', 'remove'].map((k) => `[data-meter-${k}]`).concat('[data-reading-add]') },
  water: { a: 'w2', b: 'w3', card: 'water-meter-card', at: (id: string) => `/infra/water/meters?meter=${id}`, dialogs: ['rename', 'limit', 'replace', 'remove'].map((k) => `[data-meter-${k}]`).concat('[data-reading]') },
} as const;
type Medium = keyof typeof MEDIA;
const YES = '[data-meter-remove-dialog] :is([data-meter-remove-confirm], [data-dialog-save])';
const CHECK = '[data-meter-replace-dialog] :is([data-replace-save], [data-dialog-save])';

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

const meterOf = (r: Route) => new URL(r.request().url()).pathname.split('/meters/')[1]!.split('/')[0]!;

/** The meters that were asked to be removed. `answer`: what the server says, and when. */
async function removals(page: Page, answer: (r: Route) => Promise<void> = (r) => r.fulfill({ json: {} })) {
  const removed: string[] = [];
  await page.route(/\/(energy|water)\/meters\/[^/?]+(\?.*)?$/, (r) => {
    if (r.request().method() !== 'DELETE') return r.fallback();
    removed.push(meterOf(r));
    return answer(r);
  });
  return removed;
}

/** Something that waits until it is let go. */
function gate() {
  let open = () => {};
  const passed = new Promise<void>((go) => { open = go; });
  return { passed, open };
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
    const removed = await removals(page);
    const yes = page.locator(`${card} ${YES}`);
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
    const left = gate();
    await page.route(/\/(energy|water)\/meters\/[^/?]+$/, async (route) => {
      if (route.request().method() !== 'PATCH') return route.fallback();
      saved.push(meterOf(route));
      if (saved.length > 1) return route.fulfill({ json: {} });
      await left.passed; // somebody else changed the meter meanwhile: it is read again, and saved again
      return route.fulfill({ status: 409, json: { code: 'revision_conflict', user_message: 'x', retryable: false, correlation_id: 'x', details: {} } });
    });
    await onTheSecond(page, medium);
    await page.locator(`${card} [data-meter-limit]`).click();
    await page.locator(`${card} [data-limit-value]`).fill('3999');
    await page.locator(`${card} [data-limit-save]`).click();
    await expect.poll(() => saved).toEqual([b]);
    await page.goBack();
    await shows(page, medium, a);
    left.open();
    await expect.poll(() => saved.length).toBe(2);
    expect(saved).toEqual([b, b]);
    await shows(page, medium, a);
  });

  test(`${medium}: what a replacement would do is shown on its own meter only`, async ({ page }) => {
    await install(page, medium);
    const left = gate();
    const asked: string[] = [];
    await page.route(/\/(energy|water)\/meters\/[^/?]+\/replace\/preview$/, async (route) => {
      asked.push(meterOf(route));
      await left.passed;
      return route.fulfill({ json: { at: '2026-10-04T18:49:00Z', warnings: [], needs_confirm: false, undo_window_hours: 24, final: null } });
    });
    const check = page.locator(`${card} ${CHECK}`);
    await onTheSecond(page, medium);
    await page.locator(`${card} [data-meter-replace]`).click();
    await page.locator(`${card} ${medium === 'water' ? '#wsr' : '[data-replace-start]'}`).fill('0'); // METER-REPLACE-START-2800: nothing is asked without it
    await check.click();
    await expect.poll(() => asked).toEqual([b]);
    await page.goBack();
    await shows(page, medium, a);
    await page.locator(`${card} [data-meter-replace]`).click();
    left.open();
    await expect(check, 'the answer is here').not.toHaveAttribute('disabled', '');
    await expect(page.locator(`${card} [data-replace-preview]`)).toHaveCount(0);
  });

  for (const [said, status] of [['removed', 200], ['not removed', 500]] as const)
    test(`${medium}: "${said}" is about its own meter only`, async ({ page }) => {
      await install(page, medium);
      const left = gate();
      const removed = await removals(page, async (route) => {
        await left.passed;
        return route.fulfill({ status, json: status === 200 ? {} : { code: 'internal', user_message: 'x', retryable: false, correlation_id: 'x', details: {} } });
      });
      const yes = page.locator(`${card} ${YES}`);
      await onTheSecond(page, medium);
      await page.locator(`${card} [data-meter-remove]`).click();
      await yes.click();
      await expect.poll(() => removed).toEqual([b]);
      await page.goBack();
      await shows(page, medium, a);
      await page.locator(`${card} [data-meter-remove]`).click();
      left.open();
      await expect(yes, 'the answer is here, and the dialog of this meter is still open').not.toHaveAttribute('disabled', '');
      await expect(page.locator(open)).toHaveCount(1);
      await expect(page.locator(`${open} [role="alert"]`)).toHaveCount(0);
      expect(removed).toEqual([b]);
    });
}

for (const button of ['remove', 'replace'] as const)
  test(`the page of a meter: "${button}" is not about the last meter once the next one is on its way`, async ({ page }) => {
    await install(page, 'electricity');
    const control = demoControl();
    const answers: [string, () => Promise<unknown>][] = [['control', () => control.control('')], ['measurements', () => control.measured()], ['control/lines*', () => control.lines('')],
      ['control/alerts*', () => control.alerts({ state: 'open', kind: null, limit: 50, before: null })]];
    for (const [path, answer] of answers) await page.route(`**/api/v1/energy/${path}`, async (r) => r.fulfill({ json: await answer() }));
    const removed = await removals(page);
    const here = page.locator('sw-app elec-meter-page');
    const yes = here.locator(YES);
    await page.goto(url('/infra/electricity/control?meter=m3&part=manage'));
    await here.locator('[data-meter-card="m3"]').waitFor();
    const left = gate();
    const asked: string[] = [];
    await page.route(/\/energy\/meters\/[^/?]+$/, async (route) => {
      if (route.request().method() === 'GET') asked.push(meterOf(route));
      await left.passed;
      return route.fallback();
    });
    await here.locator('.nav sw-button').last().click();
    await expect.poll(() => asked.length).toBe(1);
    await here.locator(`[data-meter-${button}]`).click(); // the page shows the last meter until the next one is here
    left.open();
    await here.locator(`[data-meter-card="${asked[0]}"]`).waitFor();
    await expect.soft(here.locator('sw-dialog[open]')).toHaveCount(0);
    if (await yes.isVisible()) await yes.click(); // whoever does not see that the meter changed
    else await here.locator('[data-meter-remove]').click();
    expect(removed, 'nobody confirmed it').toEqual([]);
    await expect(here.locator('[data-meter-remove-dialog]'), 'it says which one').toContainText((await here.locator('[data-meter-name]').textContent())!);
  });
