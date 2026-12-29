import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// PASSWORD-CHANGE-2860 (owner 29.12): a signed-in Arx user changes their own password in My account > Security, and the administrator's
// button for another user says "change the password". The real components, bundled as they are, on a mocked same-origin page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-password-change-2860.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const V1 = '/arx/api/v1';
const PUT_OWN = `${V1}/auth/local/password`;
const OLD = 'old blue kettle 17';
const NEW = 'seven green boats 91';
const ME = 'l_01JTEST0000000000000000011';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: { contents: "import '../design/boot';\nimport { loadSession } from '../api/session';\nimport '../components/sw-account-security';\nimport '../screens/system-local-users';\nwindow.__ready = loadSession();\n", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"' },
  })).outputFiles[0].text;
  return bundled;
}

type Answer = { status: number; body: unknown };
const refusal = (status: number, code: string, user_message: string): Answer => ({ status, body: { code, user_message, details: {} } });

const row = (id: string, username: string, display_name: string, over: Record<string, unknown> = {}) => ({ id, username, display_name, email: null, notes: null, status: 'active', active: true,
  created_at: '2026-12-01T08:00:00Z', last_sign_in_at: null, last_sign_in_from: null, role_id: 'viewer', role_name: 'צופה', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', admin: false,
  second_factor: false, reset_mode: 'manager_only', must_change_password: false, sessions: 0, ha_user_id: null, passkeys: 0, ...over });

async function open(page: Page, tag: string, o: { source?: string; answers?: Answer[]; lang?: 'he' | 'en'; channel?: 'local' | 'remote' } = {}) {
  const sent: Record<string, unknown>[] = [];
  const answers = [...(o.answers ?? [])];
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (a: Answer) => route.fulfill({ status: a.status, contentType: 'application/json', body: JSON.stringify(a.body) });
    if (p === '/arx/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="${o.lang ?? 'he'}" dir="${o.lang === 'en' ? 'ltr' : 'rtl'}"><head><title>t</title></head><body></body></html>` });
    if (p === `${V1}/me`) {
      return json({ status: 200, body: { user: { id: ME, username: 'noa', display_name: 'נועה', source: o.source ?? 'local' }, has_access: true, permissions_installation: [], permissions_any: [] } });
    }
    if (p === PUT_OWN && req.method() === 'PUT') {
      sent.push(req.postDataJSON() as Record<string, unknown>);
      return json(answers.shift() ?? { status: 200, body: { other_sessions_ended: 0 } });
    }
    if (p === `${V1}/identity/local-users`) {
      return json({ status: 200, body: { enabled: true, can_manage: true, channel: o.channel ?? 'local', password_min: 12, users: [row(ME, 'noa', 'נועה'), row('l_2', 'dana', 'דנה כהן'), row('l_3', 'new.one', 'רון שגב', { status: 'pending_first_login' }), row('l_4', 'boss', 'אבי לוי', { admin: true }), row('l_5', 'new.boss', 'יעל אדר', { admin: true, status: 'pending_first_login' })] } });
    }
    return json(refusal(404, 'not_found', ''));
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.evaluate(async (t) => {
    await (window as unknown as { __ready: Promise<unknown> }).__ready;
    const el = document.createElement(t) as HTMLElement & { roles?: unknown[]; scopes?: unknown[] };
    el.roles = [{ id: 'viewer', name: 'צופה', permissions: ['map.read'] }];
    el.scopes = [{ type: 'installation', id: '*', name: 'כל ההתקנה' }];
    document.body.appendChild(el);
  }, tag);
  return sent;
}

const field = (page: Page, key: 'current' | 'next' | 'again') => page.locator(`[data-pwc="${key}"]`);
async function type(page: Page, current: string, next: string, again = next) {
  await field(page, 'current').fill(current);
  await field(page, 'next').fill(next);
  await field(page, 'again').fill(again);
}

test('only an Arx user has the password block', async ({ page }) => {
  await open(page, 'sw-account-security', { source: 'remote' });
  await expect(page.locator('[data-sec-block="totp"]')).toBeVisible();
  await expect(page.locator('sw-password-change')).toHaveCount(0);
});

test('what is missing or does not match is said before anything is sent', async ({ page }) => {
  const sent = await open(page, 'sw-account-security');
  await page.locator('[data-pwc-open]').click();
  await expect(field(page, 'current')).toBeFocused();
  const err = page.locator('[data-pwc-error]');
  const save = page.locator('[data-pwc-save]');
  await save.click();
  await expect(err).toHaveText('יש להזין את הסיסמה הנוכחית.');
  await type(page, OLD, NEW, '');
  await save.click();
  await expect(err).toHaveText('יש להזין את הסיסמה החדשה פעמיים.');
  await type(page, OLD, NEW, `${NEW}x`);
  await save.click();
  await expect(err).toHaveText('שתי הסיסמאות אינן זהות.');
  await type(page, OLD, 'short one');
  await save.click();
  await expect(err).toHaveText('הסיסמה קצרה מדי: נדרשים לפחות 12 תווים.');
  expect(sent).toEqual([]);
});

test('a wrong current password keeps the form; the change closes it, says how many devices ended, and keeps nothing', async ({ page }) => {
  const sent = await open(page, 'sw-account-security', { answers: [refusal(400, 'current_password_invalid', 'הסיסמה הנוכחית אינה נכונה.'), { status: 200, body: { other_sessions_ended: 2 } }] });
  await page.locator('[data-pwc-open]').click();
  await type(page, 'not this one', NEW);
  await page.locator('[data-pwc-save]').click();
  await expect(page.locator('[data-pwc-error]')).toHaveText('הסיסמה הנוכחית אינה נכונה.');
  await expect(field(page, 'next')).toHaveValue(NEW);
  await field(page, 'current').fill(OLD);
  await field(page, 'again').press('Enter');
  await expect(page.locator('[data-pwc-done]')).toHaveText('הסיסמה הוחלפה. 2 מכשירים אחרים נותקו.');
  await expect(page.locator('[data-pwc-form]')).toHaveCount(0);
  expect(sent).toEqual([{ current_password: 'not this one', new_password: NEW }, { current_password: OLD, new_password: NEW }]);
  await page.locator('[data-pwc-open]').click();
  for (const k of ['current', 'next', 'again'] as const) await expect(field(page, k)).toHaveValue('');
  const kept = await page.evaluate(() => JSON.stringify({ ...window.localStorage, ...window.sessionStorage }) + window.location.href);
  expect(kept).not.toContain(NEW);
  expect(kept).not.toContain(OLD);
});

test('the authentication code is asked for only when the server wants it', async ({ page }) => {
  const sent = await open(page, 'sw-account-security', { answers: [refusal(400, 'second_factor_required', 'נדרש קוד'), { status: 200, body: { other_sessions_ended: 1 } }] });
  await page.locator('[data-pwc-open]').click();
  await expect(page.locator('[data-pwc-code]')).toHaveCount(0);
  await type(page, OLD, NEW);
  await page.locator('[data-pwc-save]').click();
  await expect(page.locator('[data-pwc-code]')).toBeFocused();
  await page.locator('[data-pwc-save]').click();
  await expect(page.locator('[data-pwc-error]')).toHaveText('יש להזין את קוד האימות.');
  await page.locator('[data-pwc-code]').fill('123 456');
  await page.locator('[data-pwc-save]').click();
  await expect(page.locator('[data-pwc-done]')).toHaveText('הסיסמה הוחלפה. מכשיר אחד אחר נותק.');
  expect(sent[1]).toEqual({ current_password: OLD, new_password: NEW, code: '123456' });
});

test('the window needs no scrolling with everything in it, and closing it does not close the panel around it', async ({ page }) => {
  await open(page, 'sw-account-security', { answers: [refusal(400, 'second_factor_required', 'נדרש קוד')] });
  await page.evaluate(() => document.querySelector('sw-account-security')!.addEventListener('close', () => document.body.setAttribute('data-closed', '1')));
  await page.locator('[data-pwc-open]').click();
  await type(page, OLD, NEW);
  await page.locator('[data-pwc-save]').click();
  await expect(page.locator('[data-pwc-code]')).toBeFocused();
  await page.locator('[data-pwc-save]').click();
  await expect(page.locator('[data-pwc-error]')).toBeVisible();
  for (const [width, height] of [[1280, 720], [390, 844], [375, 667]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.locator('[data-pwc-dialog]').evaluate((el) => (el as HTMLElement & { bodyOverflow: number }).bodyOverflow), `${width}x${height}`).toBe(0);
    await expect(page.locator('[data-pwc-save]')).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-pwc-form]')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.hasAttribute('data-closed'))).toBe(false);
  await expect(page.locator('[data-pwc-open] button')).toBeFocused();
});

test('cancel drops what was typed; the passwords are shown only on request; English', async ({ page }) => {
  await open(page, 'sw-account-security', { lang: 'en' });
  await page.locator('[data-pwc-open]').click();
  await type(page, OLD, NEW);
  await expect(field(page, 'next')).toHaveAttribute('type', 'password');
  await page.locator('[data-pwc-show]').click();
  await expect(field(page, 'next')).toHaveAttribute('type', 'text');
  await expect(page.locator('[data-pwc-form]')).not.toContainText(/[֐-׿]/);
  await page.locator('[data-pwc-cancel]').click();
  await page.locator('[data-pwc-open]').click();
  await expect(field(page, 'current')).toHaveValue('');
  await expect(field(page, 'current')).toHaveAttribute('type', 'password');
});

test("the administrator's list: change for another user, set for a new one, neither for oneself", async ({ page }) => {
  await open(page, 'system-local-users', { source: 'local' });
  const pick = async (name: string) => page.locator('system-local-users sw-table').getByText(name, { exact: true }).first().click();
  const button = page.locator('system-local-users [data-local-pw-set]');
  await pick('דנה כהן');
  await expect(button).toHaveText('החלפת סיסמה');
  await pick('רון שגב');
  await expect(button).toHaveText('קביעת סיסמה');
  await pick('נועה');
  await expect(page.locator('system-local-users [data-local-self-note]')).toContainText('את הסיסמה שלך מחליפים בחשבון שלי');
  await expect(button).toHaveCount(0);
  await expect(page.locator('system-local-users [data-local-issue]')).toHaveCount(0);
});

test("from outside: another administrator's password is changed, a first password and the links are not offered", async ({ page }) => {
  await open(page, 'system-local-users', { source: 'local', channel: 'remote' });
  const pick = async (name: string) => page.locator('system-local-users sw-table').getByText(name, { exact: true }).first().click();
  const button = page.locator('system-local-users [data-local-pw-set]');
  await pick('אבי לוי');
  await expect(button).toHaveText('החלפת סיסמה');
  await button.click();
  await expect(page.locator('system-local-users [data-local-pw-form]')).toBeVisible();
  await expect(page.locator('system-local-users [data-local-issue]')).toHaveCount(0);
  await expect(page.locator('system-local-users [data-local-only]')).toHaveText('קישורים זמינים רק בכניסה מקומית');
  await pick('יעל אדר');
  await expect(button).toHaveCount(0);
  await expect(page.locator('system-local-users [data-local-pw-form]')).toHaveCount(0);
});
