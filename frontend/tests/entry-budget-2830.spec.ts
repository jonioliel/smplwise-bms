import { test, expect, type Page, type Route } from '@playwright/test';
import { sendTo } from './helpers/one-step-route';
import { settle } from './helpers/settle';
import { installMfaMock, isPhone } from './mfa-screens-mocks';

// ENTRY-BUDGET-2830: the sections of "החשבון שלי" are a chunk that the user menu fetches when that level opens (shell/account-sections.ts).
// Nobody fetches it before; every section opens and draws what is in it; a slow answer moves nothing and keeps the keyboard where it was; an
// answer that did not come says so and is asked for again; the language still changes the whole page; and the sign-out
// of the remote entry needs nothing of it.
// the app's service worker would answer for the chunk itself, past page.route
test.use({ serviceWorkers: 'block' });

const CHUNK = /\/account-sections-[^/?]*\.js(\?.*)?$/;
const SECTIONS = {
  'data-my-lang': 'sw-lang-prefs [data-my-ui-lang]',
  'data-my-video': 'sw-video-prefs [data-my-video-transport]',
  'data-my-wiskey': 'sw-wiskey-prefs [data-my-wiskey-density]',
  'data-my-sessions': 'sw-remote-sessions [data-remote-sessions-empty]',
  'data-my-device': 'sw-native-device-card [data-native-device]',
};

async function openMenu(page: Page) {
  await installMfaMock(page);
  await page.goto('/?design=a#/system/access');
  await page.locator(isPhone(page) ? 'sw-app [data-nav-me]' : 'sw-app [data-profile-menu]').click();
  const menu = page.locator('sw-app sw-user-menu [data-profile-menu-panel]');
  await expect(menu.locator('[data-menu-account]')).toBeVisible();
  return menu;
}

test('the sections of my account come when that level opens, and each one opens', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { ArxApp: unknown }).ArxApp = { platform: 'android', deviceStatus: () => ({}) };
  });
  const asked: string[] = [];
  page.on('request', (r) => { if (CHUNK.test(r.url())) asked.push(r.url()); });
  const menu = await openMenu(page);
  expect(asked, 'not before my account is opened').toHaveLength(0);
  await menu.locator('[data-menu-account]').click();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  for (const [section, content] of Object.entries(SECTIONS)) {
    await menu.locator(`[${section}] summary`).click();
    await expect(menu.locator(`[${section}] ${content}`), section).toBeVisible();
    await menu.locator(`[${section}] summary`).click();
    await expect(menu.locator(`[${section}] ${content}`), `${section} is taken down when it closes`).toHaveCount(0);
  }
});

test('a slow answer: the row says it is loading, nothing moves, and the keyboard stays on it', async ({ page }) => {
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route(CHUNK, async (route: Route) => {
    await held;
    await route.continue();
  });
  const menu = await openMenu(page);
  await menu.locator('[data-menu-account]').click();
  const row = menu.locator('[data-my-lang] summary');
  await row.focus();
  await settle(page);
  const boxes = () => menu.locator('ul[data-menu-level="account"] > li').evaluateAll((all) => all.map((li) => Math.round(li.getBoundingClientRect().height)));
  const before = await boxes();
  await page.keyboard.press('Enter');
  await expect(row.locator('[data-section-loading]')).toBeVisible();
  await settle(page);
  expect(await boxes()).toEqual(before);
  await expect(row).toBeFocused();
  answer();
  await expect(menu.locator('[data-my-lang] [data-my-ui-lang]')).toBeVisible();
  await expect(row.locator('[data-section-loading]')).toHaveCount(0);
  await expect(row).toBeFocused();
});

test('an answer that did not come is said, and "try again" brings the section', async ({ page }) => {
  let down = true;
  await page.route(CHUNK, (route: Route) => (down ? route.abort() : route.continue()));
  const menu = await openMenu(page);
  await menu.locator('[data-menu-account]').click();
  const row = menu.locator('[data-my-lang] summary');
  await row.click();
  const failed = menu.locator('[data-my-lang] [data-section-failed]');
  await expect(failed).toBeVisible();
  down = false;
  await failed.getByRole('button', { name: 'נסו שוב' }).click();
  await expect(menu.locator('[data-my-lang] [data-my-ui-lang]')).toBeVisible();
  await expect(failed).toHaveCount(0);
  await expect(row).toBeFocused();
});

test('the language that is picked there changes the whole page', async ({ page }) => {
  let prefs: Record<string, unknown> = {};
  const menu = await openMenu(page);
  await page.route('**/api/v1/me/prefs', (route) => {
    if (route.request().method() !== 'GET') prefs = { ...prefs, ...((route.request().postDataJSON() as { prefs?: object }).prefs ?? route.request().postDataJSON()) };
    return route.fulfill({ json: { prefs, stored: Object.keys(prefs), updated_at: null } });
  });
  await menu.locator('[data-menu-account]').click();
  await menu.locator('[data-my-lang] summary').click();
  await menu.locator('[data-my-ui-lang]').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.locator(isPhone(page) ? 'sw-app [data-nav-me]' : 'sw-app [data-profile-menu]').click();
  await expect(menu.locator('[data-menu-account]')).toContainText('My account');
});

test('the remote entry signs out also when the sections did not come', async ({ page, baseURL }) => {
  let signedIn = true;
  const origin = new URL(baseURL ?? 'http://127.0.0.1:4173/').origin;
  // the built client under the remote path, as the product serves it there
  await sendTo(page, '**/arx/**', (u) => `${origin}${u.pathname.replace(/^\/arx/, '')}${u.search}`);
  await installMfaMock(page);
  await page.route('**/arx/api/v1/auth/remote-config', (route) => route.fulfill({ json: { enabled: true, local_identity: true, local_password_min: 12, path: '/arx/' } }));
  await page.route('**/arx/api/v1/auth/session', (route) => {
    if (route.request().method() === 'DELETE') signedIn = false;
    return route.fulfill({ json: {} });
  });
  // a user of the product's own accounts: the session is a cookie, so the page keeps no tokens
  const me = { user: { id: 'l_01', username: 'admin', display_name: 'מנהל', source: 'local' }, channel: 'remote', remote: { path: '/arx/' }, active: true, bindings: [], permissions_installation: ['video.live'],
    permissions_any: ['video.live'], has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' };
  await page.route('**/arx/api/v1/me', (route) => (signedIn
    ? route.fulfill({ json: me })
    : route.fulfill({ status: 401, json: { code: 'remote_login_required', user_message: 'נדרשת כניסה', retryable: false } })));
  await page.route(CHUNK, (route) => route.abort());
  await page.goto('/arx/?design=a#/live');
  await page.locator(isPhone(page) ? 'sw-app [data-nav-me]' : 'sw-app [data-profile-menu]').click();
  const menu = page.locator('sw-app sw-user-menu [data-profile-menu-panel]');
  await menu.locator('[data-menu-account]').click();
  await menu.locator('[data-my-sessions] summary').click();
  await expect(menu.locator('[data-my-sessions] [data-section-failed]')).toBeVisible();
  await menu.locator('[data-menu-back]').click();
  await menu.locator('[data-arx-signout]').click();
  await expect(page.locator('arx-login')).toBeVisible();
  expect(signedIn).toBe(false);
});
