import { expect, test, type Page, type Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import { installOnboardingMock } from './onboarding-mocks';
import { mockHome } from './home-simple-mocks';

// LANDING-KEEPS-CHOICE-2880: an address without a screen opens the start screen once the settings were read. Whoever chose a screen before that stays
// on it; everything else lands as it always did (mocked backend; the answer of the settings is held).
//   npx playwright test tests/landing-keeps-choice-2880.spec.ts --project=desktop --project=tablet --project=mobile

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The settings are read, and their answer waits for `go`. */
async function held(page: Page, more: Record<string, string> = {}, status = 200) {
  let go: () => void = () => {};
  const gate = new Promise<void>((done) => (go = done));
  const seen = { asked: 0 };
  await page.route('**/api/v1/settings', async (route) => {
    seen.asked += 1;
    await gate;
    return status === 200 ? json(route, { settings: { 'ui.design': 'a', 'ui.start_route': 'devices', ...more }, can_edit: false }) : json(route, { code: 'x', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, status);
  });
  return { seen, go };
}

const hash = (page: Page) => page.evaluate(() => window.location.hash);
/** The landing is over: the settings were taken in, and a frame later the address is still the same. */
async function landed(page: Page) {
  await expect.poll(() => page.evaluate(() => (document.querySelector('sw-app') as unknown as { startResolved: boolean }).startResolved)).toBe(true);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return hash(page);
}

for (const [name, status] of [['read', 200], ['not read', 500]] as const) {
  test(`a screen that is chosen before the settings are ${name} stays`, async ({ page }) => {
    await installGeneratorMock(page, { count: 0 });
    const settings = await held(page, {}, status);
    await page.goto('/?design=a&skin=classic');
    await expect.poll(() => settings.seen.asked).toBeGreaterThan(0);
    await expect(page.locator('sw-app nav a').first()).toBeAttached(); // the shell is drawn; on a phone its rail is a closed drawer
    await page.evaluate(() => (window.location.hash = '#/system/readiness')); // what a link of the rail does
    settings.go();
    expect(await landed(page)).toBe('#/system/readiness');
  });
}

test('without an address the start screen of the settings opens', async ({ page }) => {
  await installGeneratorMock(page, { count: 0, perms: ['map.read', 'devices.read', 'generator.view', 'system.configure'] });
  const settings = await held(page);
  await page.goto('/?design=a&skin=classic');
  await expect.poll(() => settings.seen.asked).toBeGreaterThan(0);
  expect(await hash(page)).toBe('');
  settings.go();
  expect(await landed(page)).toBe('#/devices/building');
});

test('a link to a screen opens that screen', async ({ page }) => {
  await installGeneratorMock(page, { count: 0 });
  const settings = await held(page);
  await page.goto('/?design=a&skin=classic#/system/readiness?from=mail');
  await expect.poll(() => settings.seen.asked).toBeGreaterThan(0);
  settings.go();
  expect(await landed(page)).toBe('#/system/readiness?from=mail');
});

test('the first entry to a fresh installation: the checklist, unless a screen was chosen', async ({ page }) => {
  await installOnboardingMock(page);
  await page.goto('/?design=a&skin=classic');
  await expect.poll(() => hash(page)).toBe('#/system/onboarding');
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('about:blank');
  const settings = await held(page, { 'onboarding.enabled': 'true' });
  await page.goto('/?design=a&skin=classic');
  await expect.poll(() => settings.seen.asked).toBeGreaterThan(0);
  await page.evaluate(() => (window.location.hash = '#/system/readiness'));
  settings.go();
  expect(await landed(page)).toBe('#/system/readiness');
});

test('an account that is only a wall display opens the wall, whatever was asked', async ({ page }) => {
  await installGeneratorMock(page, { count: 0, perms: ['map.read', 'video.live'] });
  await page.route('**/api/v1/me', (r) => json(r, { user: { id: 'k', username: 'wall', display_name: 'קיר', source: 'ingress' }, channel: 'local', remote: null, permissions_installation: ['map.read', 'video.live'], permissions_any: ['map.read', 'video.live'],
    bindings: [{ id: 'b', role_id: 'kiosk', role_name: 'x', scope_type: 'installation', scope_id: '*', scope_name: 'x', effect: 'allow' }], has_access: true }));
  for (const asked of ['', '#/devices/building']) {
    await page.goto('about:blank');
    await page.goto(`/?design=a&skin=classic${asked}`);
    await landed(page);
    await expect.poll(() => hash(page)).toBe('#/kiosk/all');
  }
});

test('a person of the home screen opens the home screen', async ({ page }) => {
  await mockHome(page);
  await page.goto('/');
  await expect.poll(() => hash(page)).toMatch(/^#\/home/);
  await expect(page.locator('sw-app sw-home')).toBeVisible();
});
