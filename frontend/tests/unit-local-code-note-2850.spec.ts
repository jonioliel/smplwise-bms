import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * STEP-UP-LOCAL-METHOD-2850: the message on the authenticator card after the code was removed while the local network still asks. The real card
 * on a page that is made here, against a mocked `auth/*`. Needs no server.
 */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '../src');
const ORIGIN = 'http://localhost'; // answered by the test; a passkey needs a secure page
const SHOTS = process.env.SW_SHOTS || '';

let files: Map<string, string> | null = null;
async function bundle(): Promise<Map<string, string>> {
  files ??= new Map((await build({
    stdin: { contents: "import './design/boot';\nimport './components/sw-second-factor';\nimport './components/sw-passkeys';\nObject.assign(window, { READY: true });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
    bundle: true, splitting: true, outdir: SRC, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error', entryNames: 'app',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles.map((f) => [path.basename(f.path), f.text]));
  return files;
}

interface State { code: boolean; others: string[]; on: boolean; local: boolean; stepUpFails: boolean }

async function open(page: Page, init: Partial<State> = {}) {
  const st: State = { code: true, others: ['device_key'], on: true, local: true, stepUpFails: false, ...init };
  const parts = await bundle();
  await page.route(`${ORIGIN}/**`, async (route) => {
    const p = decodeURI(new URL(route.request().url()).pathname).replace(/^\/app\/(api\/v1\/)?/, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const status = { enabled: st.code, enabled_at: st.code ? '2026-12-01T09:00:00Z' : null, last_used_at: null };
    if (!p) return route.fulfill({ contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><script type="module" src="/app/app.js"></script></head><body></body></html>' });
    if (parts.has(p)) return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: parts.get(p)! });
    if (p === 'auth/second-factor') return json({ ...status, policy: 'optional', must_enroll: false, must_enroll_enforced: false });
    if (p === 'auth/second-factor/enroll') return json({ secret: 'JBSWY3DPEHPK3PXP', otpauth_uri: 'otpauth://totp/Arx:x?secret=JBSWY3DPEHPK3PXP', issuer: 'SmplWise Arx' });
    if (p === 'auth/second-factor/confirm') { st.code = true; return json({ ...status, enabled: true, recovery_codes: ['7KQ2-M9XD'] }); }
    if (p === 'auth/second-factor/disable') { st.code = false; return json({ enabled: false, enabled_at: null, last_used_at: null }); }
    if (p === 'auth/recovery-codes') return json({ available: st.code, remaining: 9, total: 10, created_at: null, last_used_at: null, low: false, low_at: 3 });
    const key = { id: 'pk_1', label: 'א', created_at: '2026-12-01T09:00:00Z', last_used_at: null, synced: true, backed_up: true, transports: ['internal'], usable: true, user_verifying: true };
    if (p === 'auth/passkeys') return json({ available: true, rp_id: 'localhost', origin: ORIGIN, first_allowed: false, first_on: false, only_on: false, only_effective: false,
      credentials: st.others.includes('passkey') ? [key] : [], recent_auth: true, recent_auth_left_s: 240, totp: st.code, user_kind: 'user' });
    if (p === 'auth/passkeys/register/options') return json({ user_verification_required: false, publicKey: { rp: { id: 'localhost', name: 'Arx' }, user: { id: 'dXNlcg', name: 'x', displayName: 'x' }, challenge: 'Y2hhbGxlbmdl',
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }], timeout: 60000, attestation: 'none', authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'preferred' }, excludeCredentials: [] } });
    if (p === 'auth/passkeys/register') { st.others = ['passkey']; return json({ passkey: key, first_factor: true, other_sessions_ended: 0 }, 201); }
    if (p === 'auth/passkeys/pk_1') { st.others = []; return json({ removed: true, other_sessions_ended: 0 }); }
    if (p === 'auth/step-up' && !st.stepUpFails) {
      const methods = [...(st.code ? ['totp'] : []), ...st.others];
      return json({ enabled: st.on, minutes: 5, local_channel: st.local, applies: st.on && st.local && methods.length > 0, reason: null, methods, valid_until: null });
    }
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, 404);
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'READY' in window, undefined, { timeout: 45_000 });
  await mount(page);
  return st;
}

/** The account closed and opened again: another card on the same page. */
const mount = (page: Page) => page.evaluate(() => {
  document.querySelector('sw-second-factor')?.remove();
  document.body.append(document.createElement('sw-second-factor'));
});

async function removeCode(page: Page, how: 'code' | 'recovery' = 'recovery') {
  await page.locator('[data-sf-disable]').click();
  if (how === 'recovery') await page.locator('[data-sf-use-recovery]').click();
  await page.locator('[data-sf-code]').fill(how === 'recovery' ? 'H4TW-2PRB' : '654321');
  const asked = page.waitForResponse('**/auth/step-up');
  await page.locator('[data-sf-confirm]').click();
  await asked;
  await expect(page.locator('[data-sf-message]')).toBeVisible();
}

const note = (page: Page) => page.locator('[data-sf-local-note]');

for (const [size, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
  test(`a new phone: the message stands beside its button until the new code works, ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(page.locator('[data-sf-state]')).toBeVisible();
    await expect(note(page)).toHaveCount(0);
    await removeCode(page);
    await expect(note(page)).toContainText('ברשת המקומית עדיין צריך אישור');
    await expect(page.locator('[data-sf-local-add]')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('[data-sf-enable]')).toHaveCount(0); // one button, beside the message
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `note-${size}.png`) });
    await mount(page);
    await expect(note(page)).toBeVisible(); // the account closed and opened again
    await page.locator('[data-sf-local-add]').click();
    await expect(page.locator('[data-sf-qr]')).toBeVisible();
    await expect(note(page)).toBeVisible();
    await page.locator('[data-sf-code]').fill('123456');
    await page.locator('[data-sf-confirm]').click();
    await expect(page.locator('[data-sf-recovery-codes]')).toBeVisible();
    await expect(note(page)).toHaveCount(0);
    await mount(page);
    await expect(page.locator('[data-sf-disable]')).toBeVisible();
    await expect(note(page)).toHaveCount(0);
  });
}

test('closed, it does not come back, and the code can still be added', async ({ page }) => {
  await open(page);
  await removeCode(page, 'code');
  await page.locator('[data-sf-local-close]').click();
  await expect(note(page)).toHaveCount(0);
  await expect(page.locator('[data-sf-enable]')).toBeVisible();
  await mount(page);
  await expect(page.locator('[data-sf-enable]')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
});

for (const [why, init] of [['the main switch is off', { on: false }], ['the local network does not ask', { local: false }], ['no other method is left, so nothing is asked', { others: [] }]] as const) {
  test(`no message: ${why}`, async ({ page }) => {
    await open(page, { ...init, others: 'others' in init ? [] : ['device_key'] });
    await removeCode(page);
    await expect(page.locator('[data-sf-enable]')).toBeVisible();
    await expect(note(page)).toHaveCount(0);
  });
}

const passkeys = (page: Page) => page.evaluate(() => document.body.append(document.createElement('sw-passkeys')));

test('the code was removed and then the passkey too: nothing is asked, and the message goes', async ({ page }) => {
  await open(page, { others: ['passkey'] });
  await passkeys(page);
  await removeCode(page);
  await expect(note(page)).toBeVisible();
  await page.locator('[data-pk-remove]').click();
  await page.locator('[data-pk-remove-confirm]').click();
  await expect(page.locator('[data-pk-item]')).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
  await expect(page.locator('[data-sf-enable]')).toBeVisible();
});

test('the code was removed and then a passkey was added: the message comes', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await open(page, { others: [] });
  await passkeys(page);
  await removeCode(page);
  await expect(page.locator('[data-sf-enable]')).toBeVisible();
  await expect(note(page)).toHaveCount(0); // nothing is left, so nothing is asked
  await page.locator('[data-pk-add]').click();
  await expect(page.locator('[data-pk-item]')).toHaveCount(1);
  await expect(note(page)).toBeVisible();
});

test('not read after the removal: it is read again when the account is opened', async ({ page }) => {
  const st = await open(page, { stepUpFails: true });
  await removeCode(page);
  await expect(page.locator('[data-sf-enable]')).toBeVisible();
  st.stepUpFails = false;
  await mount(page);
  await expect(note(page)).toBeVisible();
});
