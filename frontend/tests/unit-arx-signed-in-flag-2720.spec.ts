import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// REMOTE-SIGNIN-TESTS-2720 (review REVIEW_REMOTE_SIGNIN_2700, gap 1): who sends the `platform` mark on `arx-signed-in`.
// FLAKES-2700 made arx/boot.ts skip the "who am I" lookup for a sign-in marked `detail.platform` - safe only while every route of a LOCAL
// (Arx user) sign-in sends the event WITHOUT the mark (a support-window installer must still get the support page) and every route of the
// platform's own sign-in sends it WITH the mark. unit-arx-platform-signin-2700 sends the event by hand and so tests boot.ts only; this one
// drives the real sign-in page and reads the event it dispatches. arx-login.ts is bundled as it is and run on a mocked same-origin page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-arx-signed-in-flag-2720.spec.ts
// Not covered here (a passkey ceremony and the forced password change need more than a mocked page): the passkey routes
// (arx-login.ts onHaPasskeyFactor / onEnrolPasskey, platform) and the local change-password route (afterLocal -> signedIn).

const HERE = path.dirname(fileURLToPath(import.meta.url));
// a secure context (localhost): the home-system sign-in's PKCE needs crypto.subtle, which a plain-http host does not have (nothing listens: every request is routed)
const ORIGIN = 'http://localhost:4399';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: { contents: "import '../design/boot';\nimport './arx-login';\n", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"' },
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

type Answer = { status: number; body: unknown };
type Handler = (req: { method: string; headers: Record<string, string> }) => Answer | undefined;

async function setup(page: Page, answers: Record<string, Answer | Handler>): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/arx/' || url.pathname === '/arx/index.html') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    }
    const a = answers[`${req.method()} ${url.pathname}`];
    const r = typeof a === 'function' ? a({ method: req.method(), headers: req.headers() }) : a;
    if (r) return route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"code":"not_found"}' });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
}

/** The sign-in page; every `arx-signed-in` it dispatches is recorded as the JSON of its `detail` (null -> "null"). */
async function mountLogin(page: Page, localEnabled: boolean): Promise<void> {
  await page.evaluate((on) => {
    const el = document.createElement('arx-login') as HTMLElement & { localEnabled: boolean };
    el.localEnabled = on;
    el.addEventListener('arx-signed-in', (e) => {
      const w = window as unknown as { __signedIn?: string[] };
      (w.__signedIn ??= []).push(JSON.stringify((e as CustomEvent).detail ?? null));
    });
    document.body.appendChild(el);
  }, localEnabled);
}

const events = (page: Page) => page.evaluate(() => (window as unknown as { __signedIn?: string[] }).__signedIn ?? []);

const ME_LOCAL = { user: { id: 'l_X', source: 'local' }, local_identity: { gate: null, admin_permissions_blocked: false, must_change_password: false } };
const SESSION_OK = { user: { id: 'u-viewer', username: 'dana', display_name: 'dana' }, session_expires_in: 3600 };
const HA_FLOW: Record<string, Answer> = {
  'GET /auth/providers': { status: 200, body: [{ type: 'homeassistant', id: null, name: 'x' }] },
  'POST /auth/login_flow': { status: 200, body: { type: 'form', flow_id: 'f1', step_id: 'init', errors: {} } },
  'POST /auth/login_flow/f1': { status: 200, body: { type: 'create_entry', result: 'c1' } },
  'POST /auth/token': { status: 200, body: { access_token: 'h.e.y', refresh_token: 'r1', expires_in: 1800, token_type: 'Bearer' } },
};

async function credentials(page: Page, mode: 'local' | 'infra' | null): Promise<void> {
  if (mode) await page.locator(`arx-login [data-arx-mode="${mode}"]`).click();
  await page.locator('arx-login #username').fill('dana');
  await page.locator('arx-login #password').fill('tree river lamp 47');
  await page.locator('arx-login [data-arx-submit]').click();
}

test('a local (Arx user) sign-in with a password sends the event without the mark', async ({ page }) => {
  await setup(page, {
    'POST /arx/api/v1/auth/local/sign-in': { status: 200, body: { second_factor: 'none', user: { id: 'l_X', source: 'local' } } },
    'GET /arx/api/v1/me': { status: 200, body: ME_LOCAL },
  });
  await mountLogin(page, true);
  await credentials(page, 'local');
  await expect.poll(() => events(page)).toHaveLength(1);
  expect(await events(page)).toEqual(['null']);
});

test('a local (Arx user) sign-in with the second-step code sends the event without the mark', async ({ page }) => {
  await setup(page, {
    'POST /arx/api/v1/auth/local/sign-in': { status: 202, body: { second_factor: 'required' } },
    'POST /arx/api/v1/auth/local/sign-in/second-factor': { status: 200, body: { second_factor: 'none', user: { id: 'l_X', source: 'local' } } },
    'GET /arx/api/v1/me': { status: 200, body: ME_LOCAL },
  });
  await mountLogin(page, true);
  await credentials(page, 'local');
  await page.locator('arx-login #code').fill('123 456');
  await page.locator('arx-login [data-arx-verify]').click();
  await expect.poll(() => events(page)).toHaveLength(1);
  expect(await events(page)).toEqual(['null']);
});

test('a home-system sign-in with a password only sends the event with the mark', async ({ page }) => {
  await setup(page, { ...HA_FLOW, 'POST /arx/api/v1/auth/session': { status: 200, body: SESSION_OK } });
  await mountLogin(page, false);
  await credentials(page, null);
  await expect.poll(() => events(page)).toHaveLength(1);
  expect(await events(page)).toEqual([JSON.stringify({ platform: true })]);
});

test('a home-system sign-in with the second-step code sends the event with the mark', async ({ page }) => {
  await setup(page, {
    ...HA_FLOW,
    'POST /arx/api/v1/auth/session': ({ headers }) =>
      headers['x-arx-second-factor']
        ? { status: 200, body: SESSION_OK }
        : { status: 401, body: { code: 'second_factor_required', user_message: 'x', retryable: false, correlation_id: 'mock', details: { methods: ['totp'] } } },
  });
  await mountLogin(page, false);
  await credentials(page, null);
  await expect(page.locator('arx-login #code')).toBeVisible();
  expect(await events(page)).toEqual([]); // not signed in before the code
  await page.locator('arx-login #code').fill('123456');
  await page.locator('arx-login [data-arx-verify]').click();
  await expect.poll(() => events(page)).toHaveLength(1);
  expect(await events(page)).toEqual([JSON.stringify({ platform: true })]);
});
