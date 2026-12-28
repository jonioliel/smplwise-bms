import { test, expect, type Page } from '@playwright/test';
import { mount, openForms, type Answer, type Sent } from './helpers/form-page';

// ALARM-USER-CLEAN-2850: the alarm card of a user opens clean: another user starts from a fresh card, and an answer that comes late is not drawn on it.
// The password form of the users of Arx opens the same way.
// The real components, bundled with esbuild on a mocked page (helpers/form-page.ts); no server.
//   npx playwright test -c playwright.unit.config.ts tests/unit-alarm-user-clean-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1280, height: 900 } });

const policy = (id: string, arm: string) => ({ user_id: id, arm_policy: arm, disarm_policy: 'code_required', pin_set: false, pin_set_at: null, pin_set_by: null });
const NO: Answer = { status: 409, body: { code: 'refused_here', user_message: 'לא התקבל', retryable: false, correlation_id: 'c', details: {} } };
const api = (s: Sent): Answer | undefined => {
  if (s.method !== 'GET') return NO;
  return s.path.startsWith('alarm/users/') ? { body: policy(s.path.split('/')[2], s.path.endsWith('u3') ? 'no_code' : 'code_required') } : undefined;
};
const next = (page: Page, id: string) => page.locator('system-alarm-user').evaluate((el, to) => ((el as HTMLElement & { userId: string }).userId = to), id);
const settled = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
};

test('another user starts from a fresh card', async ({ page }) => {
  await openForms(page, ["import '../screens/system-alarm';"], api);
  await mount(page, 'system-alarm-user', { canEdit: true, userId: 'u2' });
  await page.locator('[data-alarm-policy="arm_policy"]').selectOption('no_code');
  await expect(page.locator('system-alarm-user [role="alert"]')).toBeVisible();
  await page.locator('[data-user-pin]').fill('4321');
  await next(page, 'u3');
  await expect(page.locator('[data-alarm-user="u3"]')).toBeVisible();
  await settled(page);
  await expect.soft(page.locator('[data-user-pin]'), 'the field').toHaveValue('', { timeout: 1000 });
  await expect.soft(page.locator('system-alarm-user [role="alert"]'), 'the message').toHaveCount(0, { timeout: 1000 });
  await expect.soft(page.locator('[data-alarm-policy="arm_policy"]')).toHaveValue('no_code', { timeout: 1000 });
  await expect.soft(page.locator('[data-alarm-policy="disarm_policy"]')).toHaveValue('code_required', { timeout: 1000 });
});

test('a card that was closed opens clean', async ({ page }) => {
  await openForms(page, ["import '../screens/system-alarm';"], api);
  await mount(page, 'system-alarm-user', { canEdit: true, userId: 'u2' });
  await page.locator('[data-user-pin]').fill('4321');
  await page.locator('system-alarm-user').evaluate((el) => el.remove());
  await mount(page, 'system-alarm-user', { canEdit: true, userId: 'u2' });
  await expect(page.locator('[data-user-pin]')).toHaveValue('');
});

test('an answer that comes late is not drawn on the card of another user', async ({ page }) => {
  await openForms(page, ["import '../screens/system-alarm';"], api);
  let answer = (): void => undefined;
  const wait = new Promise<void>((r) => (answer = r));
  await page.route('**/alarm/users/u2/policy', async (r) => {
    await wait;
    await r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify(NO.body) });
  });
  await mount(page, 'system-alarm-user', { canEdit: true, userId: 'u2' });
  const sent = page.waitForRequest('**/alarm/users/u2/policy');
  await page.locator('[data-alarm-policy="arm_policy"]').selectOption('no_code');
  await sent;
  await next(page, 'u3');
  await expect(page.locator('[data-alarm-user="u3"]')).toBeVisible();
  await expect(page.locator('[data-alarm-policy="arm_policy"]')).toHaveValue('no_code');
  await expect(page.locator('[data-alarm-policy="disarm_policy"]')).toHaveValue('code_required');
  answer();
  await expect(page.locator('[data-alarm-policy="arm_policy"]')).toBeEnabled();
  await settled(page);
  await expect(page.locator('system-alarm-user [role="alert"]')).toHaveCount(0);
  await expect(page.locator('[data-alarm-policy="arm_policy"]')).toHaveValue('no_code');
});

test('the password form of a user of Arx opens clean', async ({ page }) => {
  const user = (id: string) => ({
    id, username: id, display_name: id, active: true, status: 'active', admin: false, role_id: 'viewer', role_name: 'viewer', scope_type: 'installation', scope_id: '*', scope_name: 'all', reset_mode: 'manager_only', sessions: 0,
    last_sign_in_at: null, second_factor: false, passkeys: 0, ha_user_id: null, whatsapp: null, email: '', notes: '',
  });
  await openForms(page, ["import '../screens/system-local-users';"], (s) => (s.path === 'identity/local-users'
    ? { body: { enabled: true, can_manage: true, can_switch: true, channel: 'local', users: ['a1', 'a2'].map(user), public_url: null, whatsapp_ready: false, password_min: 12 } } : undefined));
  await mount(page, 'system-local-users', { roles: [], scopes: [] });
  const pick = async (id: string) => {
    await page.locator('system-local-users sw-table').evaluate((el, to) => el.dispatchEvent(new CustomEvent('row-select', { detail: { id: to } })), id);
    await expect(page.locator(`[data-local-user="${id}"]`)).toBeVisible();
  };
  const fields = page.locator('[data-local-pw-form] input[type="password"]');
  const type = async () => {
    await page.locator('[data-local-pw-set]').click();
    for (const i of [0, 1]) await fields.nth(i).fill('typed-and-not-saved');
  };
  await pick('a1');
  await type();
  await pick('a2');
  await expect(fields).toHaveCount(0);
  await page.locator('[data-local-pw-set]').click();
  for (const i of [0, 1]) await expect(fields.nth(i)).toHaveValue('');
  await page.locator('[data-local-pw-set]').click();
  await type();
  await page.locator('[data-local-user-close]').click();
  await pick('a2');
  await page.locator('[data-local-pw-set]').click();
  for (const i of [0, 1]) await expect(fields.nth(i)).toHaveValue('');
});
