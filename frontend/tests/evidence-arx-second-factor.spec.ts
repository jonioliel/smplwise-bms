import { test, expect, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import { sendTo } from './helpers/one-step-route';

// K11 (the optional TOTP second factor), end to end against tests/fixtures/arx_fake_ha.py (the real backend with the remote
// channel ON at /arx/, a fake Home Assistant core). Run like evidence-arx-remote.spec.ts: SW_LIVE=1 SW_ARX_FIXTURE=1
// SW_API_PORT=<port>. Desktop only. It proves, with the real backend: a user turns the factor on in החשבון שלי (QR / key,
// first code), the next sign-in (a fresh browser) shows HA's password step and then OUR code step, a wrong code is refused
// and keeps the step, a right code signs in, the same code cannot be used twice, and an administrator's reset from the
// remote channel (audited) lets the user in without a code. What it does not prove: a real authenticator app scanning the QR
// (the secret is read from the key shown beside it and the code computed here with RFC 6238).

const ENABLED = process.env.SW_ARX_FIXTURE === '1';
const PORT = process.env.SW_API_PORT || '8349';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const FAKE = `http://127.0.0.1:${process.env.SW_FAKE_HA_PORT || String(Number(PORT) + 2)}`;
const ARX = `${ORIGIN}/arx/`;

test.skip(!ENABLED, 'needs the Arx fixture backend (SW_ARX_FIXTURE=1, tests/fixtures/arx_fake_ha.py)');
test.describe.configure({ mode: 'serial' });
test.use({ serviceWorkers: 'block' });

function base32(text: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/[\s=]/g, '').toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** RFC 6238 SHA-1, 6 digits, 30 s steps; `offset` steps from now. */
function totp(secret: Buffer, offset = 0): string {
  const counter = Math.floor(Date.now() / 30_000) + offset;
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac('sha1', secret).update(msg).digest();
  const o = mac[mac.length - 1] & 0x0f;
  const value = (mac.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}

async function device(browser: import('@playwright/test').Browser) {
  const run = 1 + Math.floor(Math.random() * 250);
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { 'CF-Connecting-IP': `198.19.${run}.${1 + Math.floor(Math.random() * 250)}` } });
  const page = await context.newPage();
  await sendTo(page, `${ORIGIN}/auth/**`, (asked) => `${FAKE}${asked.pathname}${asked.search}`);
  return { context, page };
}

async function credentials(page: Page, username: string, password: string) {
  await page.goto(ARX);
  const login = page.locator('arx-login');
  await expect(login).toBeVisible({ timeout: ANSWER_MS }); // the page's first answer (remote-config) comes before the form
  await login.locator('#username').fill(username);
  await login.locator('#password').fill(password);
  await login.locator('[data-arx-submit]').click();
}

// GATE-RUN3-FIX-2570: the code-step answers come from the real backend, which under the release gate's load took seconds to refuse a
// wrong code (run 3 at c3a352e63: the wrong code was counted at 19:13:42.1 UTC, its refusal audited only at 19:13:44, and the 5 s
// default ran out before the message showed). The assertions are unchanged; only the wait for the server's answer is longer.
const ANSWER_MS = 20_000;

/** The administrator's reset of dana's factors (the name typed as confirmation), from a page signed in as an administrator. */
async function resetDana(page: Page): Promise<{ status: number; body: unknown }> {
  return page.evaluate(async () => {
    const r = await fetch('api/v1/auth/second-factor/users/u-viewer', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'dana' }) });
    return { status: r.status, body: await r.json().catch(() => null) };
  });
}

/**
 * FLAKES-2700: the application is on screen after a sign-in. Wait for that state, and say what the sign-in page showed if it never came.
 * From the click to the shell the page makes about eight requests one after the other (the platform's login flow, the token, the Arx session,
 * then `me` and the shell's chunks); measured on the fixture, 0.7-1.2 s alone and 3.6 s with the machine's cores all busy, so the 5 s default of a
 * bare `toBeVisible()` is spent on server answers, as ANSWER_MS says above. Nothing in the page's own sign-in code (boot.ts, arx-login.ts) waits
 * for a request it does not need on this path (checked, FLAKES-2700), so the product is not slowed by the wait, only the test's budget was short.
 */
async function shellShown(page: Page) {
  const shell = page.locator('sw-app');
  const refused = page.locator('arx-login [data-arx-error]');
  await expect
    .poll(async () => ((await shell.isVisible()) ? 'shell' : (await refused.isVisible()) ? `the sign-in page says: ${await refused.innerText()}` : 'waiting'), { timeout: ANSWER_MS })
    .toBe('shell');
}

const resetCount = (audit: unknown) => (JSON.stringify(audit).match(/auth\.second_factor\.reset/g) ?? []).length;

// GATE-RUN3-FIX-2570: a failed attempt left dana enrolled in the shared fixture backend, so the gate's retry ("failed again alone")
// stopped at step 1 for that reason only. After a failure the administrator removes dana's factor, so a retry starts as the first run did.
test.afterEach(async ({ browser }, info) => {
  if (info.status === info.expectedStatus || info.project.name !== 'desktop') return;
  const admin = await device(browser);
  try {
    await credentials(admin.page, 'joni', 'pw-joni');
    await expect(admin.page.locator('sw-app')).toBeVisible({ timeout: ANSWER_MS });
    await resetDana(admin.page);
  } finally {
    await admin.context.close();
  }
});

test('enrol, sign in with the code, no replay, administrator reset', async ({ browser }) => {
  test.skip(test.info().project.name !== 'desktop', 'desktop only');
  const errors: string[] = [];

  // 1. dana signs in (no factor yet) and turns it on in החשבון שלי
  const first = await device(browser);
  first.page.on('pageerror', (e) => errors.push(e.message));
  await credentials(first.page, 'dana', 'pw-dana');
  await shellShown(first.page);
  await first.page.reload(); // let the shell settle (a late permission refresh closes an open menu)
  await shellShown(first.page);
  const menu = first.page.locator('sw-app sw-user-menu [data-profile-menu-panel]');
  // a late refresh of the shell can close a menu that was just opened: open it again until the account level shows
  // GATE-RUN3-FIX-2570: ... and until the second-factor section is open (on a loaded PC the refresh came after the account level showed,
  // and the summary click then waited for a menu that had closed)
  const section = menu.locator('[data-my-second-factor] sw-second-factor');
  await expect(async () => {
    if (!(await first.page.locator('sw-app sw-user-menu[open]').count())) await first.page.locator('sw-app [data-profile-menu]').click();
    await expect(first.page.locator('sw-app sw-user-menu[open]')).toHaveCount(1, { timeout: 2000 });
    if (!(await menu.locator('[data-menu-level="account"]').isVisible())) await menu.locator('[data-menu-account]').click({ timeout: 3000 });
    await expect(menu.locator('[data-menu-level="account"]')).toBeVisible({ timeout: 2000 });
    if (!(await menu.locator('details[data-my-second-factor][open]').count())) await menu.locator('[data-my-second-factor] summary').click({ timeout: 3000 });
    await expect(section.locator('[data-sf-state]')).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 40_000 });
  await expect(section.locator('[data-sf-state]')).toHaveText('כבוי');
  await section.locator('[data-sf-enable]').click();
  await expect(section.locator('svg[data-sf-qr]')).toBeVisible();
  const secret = base32((await section.locator('[data-sf-key]').innerText()) ?? '');
  expect(secret.length).toBe(20);
  const confirmCode = totp(secret);
  await section.locator('[data-sf-code]').fill(confirmCode);
  await section.locator('[data-sf-confirm]').click();
  await expect(section.locator('[data-sf-state]')).toContainText('פעיל');
  await first.page.screenshot({ path: test.info().outputPath('k11-enrolled.png') });

  // 2. a fresh browser: HA's password step, then OUR code step
  const second = await device(browser);
  second.page.on('pageerror', (e) => errors.push(e.message));
  await credentials(second.page, 'dana', 'pw-dana');
  const login = second.page.locator('arx-login');
  await expect(login.locator('h1')).toHaveText('אימות דו־שלבי', { timeout: ANSWER_MS });
  await expect(login.locator('#code')).toBeVisible();
  await expect(second.page.locator('sw-app')).toHaveCount(0);
  await second.page.screenshot({ path: test.info().outputPath('k11-login-code-step.png') });
  // a wrong code is refused and the step stays
  await login.locator('#code').fill('000000');
  await login.locator('[data-arx-verify]').click();
  await expect(login.locator('[data-arx-error]')).toContainText('קוד האימות אינו נכון', { timeout: ANSWER_MS });
  await expect(login.locator('#code')).toBeVisible();
  // the confirm code of step 1 is spent (same 30 s step): replay refused; the next step's code is accepted
  await login.locator('#code').fill(confirmCode);
  await login.locator('[data-arx-verify]').click();
  await expect(login.locator('[data-arx-error]')).toBeVisible({ timeout: ANSWER_MS });
  await login.locator('#code').fill(totp(secret, 1));
  await login.locator('[data-arx-verify]').click();
  await expect(second.page.locator('sw-app')).toBeVisible({ timeout: ANSWER_MS });
  await expect(second.page.locator('arx-login')).toHaveCount(0);
  expect((await second.page.request.get(`${ARX}api/v1/me`)).status()).toBe(200);

  // 3. the administrator resets dana's factor from the remote channel; it is audited
  const adminDev = await device(browser);
  adminDev.page.on('pageerror', (e) => errors.push(e.message));
  await credentials(adminDev.page, 'joni', 'pw-joni');
  await shellShown(adminDev.page);
  // FIX-SECURITY2-2570 (SA2-05 c, the spec joined the gate): since MFA-RESET-HARDENING-2510 the administrator types the user's name
  // (`{"confirm"}`), and the answer also names each factor kind removed (MFA-SECFIX-2500 SR-2)
  // GATE-RUN3-FIX-2570: counted before and after, so a reset left by an earlier attempt (the afterEach above) never satisfies the check
  const resetsBefore = resetCount(await adminDev.page.evaluate(async () => (await fetch('api/v1/audit?prefix=auth.second_factor&limit=200')).json()));
  const reset = await resetDana(adminDev.page);
  expect(reset.status, JSON.stringify(reset.body)).toBe(200);
  expect(reset.body).toMatchObject({ user_id: 'u-viewer', removed: true });
  const audit = await adminDev.page.evaluate(async () => (await fetch('api/v1/audit?prefix=auth.second_factor&limit=200')).json());
  expect(resetCount(audit)).toBe(resetsBefore + 1);

  // 4. dana signs in again without a code
  const third = await device(browser);
  await credentials(third.page, 'dana', 'pw-dana');
  await shellShown(third.page);
  await expect(third.page.locator('arx-login')).toHaveCount(0);

  expect(errors).toEqual([]);
  for (const d of [first, second, adminDev, third]) await d.context.close();
});
