import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { systemAdminOf } from '../src/api/system-admin';

// ARX-SYSTEM-ADMIN-2860: the system administrator role on the Arx users tab. The real component, bundled as it is, on a mocked page: who is offered
// the role, the question before it is given, the roles that wait after a restore, and what is hidden from outside.
//   npx playwright test tests/unit-arx-system-admin-2860.spec.ts --project=desktop --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const API = '/arx/api/v1/identity/local-users';
const TAB = 'system-local-users';
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: { contents: "import '../design/boot';\nimport '../screens/system-local-users';\n", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"' },
  })).outputFiles[0]!.text;
  return bundled;
}

const user = (n: number, username: string, display_name: string, role_id: string, role_name: string) => ({
  id: `l_01JTEST00000000000000000${n}`, username, display_name, email: null, notes: null, status: 'active', active: true, created_at: '2026-12-01T08:00:00Z',
  last_sign_in_at: null, last_sign_in_from: null, role_id, role_name, scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', admin: role_id !== 'viewer',
  second_factor: false, reset_mode: 'manager_only', must_change_password: false, sessions: 0, ha_user_id: null, passkeys: 0 });
const DANA = user(11, 'dana', 'דנה כהן', 'system_admin', 'מנהל מערכת');
const NOA = user(13, 'noa', 'נועה בר', 'viewer', 'צופה');
const at = '2026-12-29T08:00:00Z';
const RON = { id: 'l_01JTEST0000000000000000014', kind: 'user', username: 'ron', display_name: 'רון שגב', at };
const HELD = [RON, { id: '7f3a0c1e52b94d6f8a1b2c3d4e5f6071', kind: 'user', username: 'michal', display_name: 'מיכל אור', at },
  { id: 'grp-night', kind: 'group', username: '', display_name: 'צוות לילה', at }];
const WAITING = '/arx/api/v1/identity/held-admins';

type Call = { path: string; method: string; body: string };

async function open(page: Page, over: Record<string, unknown> = {}): Promise<Call[]> {
  const calls: Call[] = [];
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/arx/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    if (req.method() !== 'GET') {
      calls.push({ path: p, method: req.method(), body: req.postData() ?? '' });
      return route.fulfill(json(NOA));
    }
    if (p === API) {
      return route.fulfill(json({ enabled: true, can_manage: true, can_switch: true, can_appoint: true, held_admins: [], channel: 'local', users: [DANA, NOA], password_min: 12, whatsapp_ready: false, ...over }));
    }
    if (p.endsWith('/passkeys')) return route.fulfill(json({ credentials: [] }));
    return route.fulfill(json({ code: 'not_found', user_message: '', details: {} }, 404));
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.evaluate(() => {
    const el = document.createElement('system-local-users') as HTMLElement & { roles: unknown[]; scopes: unknown[] };
    el.roles = [{ id: 'viewer', name: 'צופה', permissions: ['map.read'] }, { id: 'system_admin', name: 'מנהל מערכת', permissions: ['system.configure'], system_role: true }];
    el.scopes = [{ type: 'installation', id: '*', name: 'כל ההתקנה' }];
    document.body.appendChild(el);
  });
  await expect(page.locator(`${TAB} [data-local-users]`)).toBeVisible();
  return calls;
}

const pick = (page: Page, name: string) => page.locator(`${TAB} sw-table`).getByText(name).first().click();

test('the role is explained and asked once, by name, before it is given', async ({ page }) => {
  const calls = await open(page);
  await pick(page, 'נועה בר');
  const card = page.locator(`${TAB} [data-local-user]`);
  await card.locator('[data-local-change-role]').click();
  await card.locator('[data-local-edit-role]').selectOption('system_admin');
  await expect(card.locator('[data-local-system-admin]')).toContainText('Google Authenticator');
  await expect(card.locator('[data-local-system-admin]')).toContainText('פתיחת דלתות, הפעלת אוטומציות');
  await card.getByText('שמירה', { exact: true }).click();
  await expect(page.getByText('למשתמש נועה בר תהיה גישה')).toBeVisible();
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: 'מינוי מנהל מערכת' }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0]).toMatchObject({ method: 'PUT', path: `${API}/${NOA.id}/role` });
  expect(JSON.parse(calls[0]!.body)).toEqual({ role_id: 'system_admin', scope_type: 'installation', scope_id: '*' });
});

test('the screens know an Arx user who is a system administrator', () => {
  const role = (role_id: string, effect: string) => ({ id: 'b', subject_kind: 'user', role_id, role_name: '', scope_type: 'installation', scope_id: '*', scope_name: '', effect });
  const me = (...bindings: ReturnType<typeof role>[]) => ({ user: { id: DANA.id }, bindings }) as unknown as Parameters<typeof systemAdminOf>[0];
  expect(systemAdminOf(me(role('system_admin', 'allow')))).toBe(true);
  expect(systemAdminOf(me(role('viewer', 'allow')))).toBe(false);
  expect(systemAdminOf(me(role('system_admin', 'allow'), role('system_admin', 'deny')))).toBe(false);
});

test('the role is given for the whole system only, and a smaller scope is not widened by itself', async ({ page }) => {
  await open(page);
  await page.evaluate((tab) => {
    (document.querySelector(tab) as HTMLElement & { scopes: unknown[] }).scopes = [{ type: 'installation', id: '*', name: 'כל ההתקנה' }, { type: 'floor', id: 'f1', name: 'קומה 1' }];
  }, TAB);
  await page.locator(`${TAB} [data-local-add]`).click();
  const scope = page.locator(`${TAB} [data-local-scope]`);
  await scope.selectOption('floor:f1');
  await page.locator(`${TAB} [data-local-role]`).selectOption('system_admin');
  await expect(scope).toHaveValue('');
  await expect(scope.locator('option:not([disabled])')).toHaveText(['כל ההתקנה']);
});

test('whoever may not appoint is not offered the role', async ({ page }) => {
  await open(page, { can_appoint: false, channel: 'remote' });
  await page.locator(`${TAB} [data-local-add]`).click();
  await expect(page.locator(`${TAB} [data-local-role] option[value="system_admin"]`)).toHaveCount(0);
  await expect(page.locator(`${TAB} [data-local-role] option[value="viewer"]`)).toHaveCount(1);
});

test('from outside, a system administrator is not changed, disabled or deleted', async ({ page }) => {
  await open(page, { can_appoint: false, channel: 'remote' });
  await pick(page, 'דנה כהן');
  const card = page.locator(`${TAB} [data-local-user]`);
  await expect(card.locator('[data-local-only]')).toBeVisible();
  for (const mark of ['[data-local-change-role]', '[data-local-active]', '[data-local-remove]', '[data-local-issue]']) await expect(card.locator(mark)).toHaveCount(0);
});

test('a role that a restore left waiting is given or declined', async ({ page }) => {
  const calls = await open(page, { held_admins: HELD });
  const held = page.locator(`${TAB} [data-local-held]`);
  for (const words of ['רון שגב', 'משתמש Arx', 'מיכל אור', 'משתמש של מערכת הבית', 'צוות לילה', 'קבוצה']) await expect(held).toContainText(words);
  await held.locator(`[data-local-held-no="${RON.id}"]`).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0]).toMatchObject({ method: 'DELETE', path: `${WAITING}/${RON.id}` });
  await held.locator(`[data-local-held-yes="${RON.id}"]`).click();
  await expect(page.getByText('Google Authenticator')).toBeVisible();
  await page.getByRole('button', { name: 'מינוי מנהל מערכת' }).click();
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[1]).toMatchObject({ method: 'POST', path: `${WAITING}/${RON.id}` });
});

test('a group that waits is asked about without the rules of an Arx sign-in', async ({ page }) => {
  const calls = await open(page, { held_admins: HELD });
  await page.locator(`${TAB} [data-local-held-yes="grp-night"]`).click();
  await expect(page.getByRole('button', { name: 'מינוי מנהל מערכת' })).toBeVisible();
  await expect(page.getByText('Google Authenticator')).toHaveCount(0);
  await page.getByRole('button', { name: 'מינוי מנהל מערכת' }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0]).toMatchObject({ method: 'POST', path: `${WAITING}/grp-night` });
});

for (const [name, width, height] of [['desktop', 1280, 720], ['phone', 390, 844]] as const) {
  test(`the waiting list is whole on the first screen, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, { held_admins: HELD });
    const held = page.locator(`${TAB} [data-local-held]`);
    await expect(held).toBeInViewport({ ratio: 1 });
    for (const h of HELD) for (const b of ['yes', 'no']) await expect(held.locator(`[data-local-held-${b}="${h.id}"]`)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (process.env.ARX_SHOTS) await page.screenshot({ path: path.join(process.env.ARX_SHOTS, `${name}-5-waiting.png`) });
  });
}

test('from outside the waiting roles are shown without an answer', async ({ page }) => {
  await open(page, { held_admins: HELD, can_appoint: false, channel: 'remote' });
  await expect(page.locator(`${TAB} [data-local-held-local]`)).toBeVisible();
  await expect(page.locator(`${TAB} [data-local-held-yes]`)).toHaveCount(0);
});
