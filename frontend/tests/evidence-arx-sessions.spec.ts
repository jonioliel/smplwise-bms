import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { sendTo } from './helpers/one-step-route';

// CR-008 P2 (remote-access hardening), end to end against tests/fixtures/arx_fake_ha.py (the real backend with /arx on,
// a fake Home Assistant core). Run like evidence-arx-remote.spec.ts: SW_LIVE=1 SW_ARX_FIXTURE=1 SW_API_PORT=<port>.
// Desktop only. It proves: the administrator's "כניסות פעילות מרחוק" card lists every remote sign-in with the current
// one marked; revoking one ends it at once (the revoked browser lands on the sign-in page and says why, and cannot
// come back with a refreshed token); the profile menu's "הסשנים שלי" lists the user's own sign-ins and "התנתק מכל
// המקומות" ends every one of them - the other browser included - and the HA refresh tokens behind them.

const ENABLED = process.env.SW_ARX_FIXTURE === '1';
const PORT = process.env.SW_API_PORT || '8349';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const FAKE = `http://127.0.0.1:${process.env.SW_FAKE_HA_PORT || String(Number(PORT) + 2)}`;
const ARX = `${ORIGIN}/arx/`;
/** SIGN-OUT-WAIT-2850: how long a page may take to load from a server that has just started (a workstation under load); a wait of the test,
 * not a requirement of the product. */
const PAGE_LOAD_MS = 15_000;

test.skip(!ENABLED, 'needs the Arx fixture backend (SW_ARX_FIXTURE=1, tests/fixtures/arx_fake_ha.py)');
test.describe.configure({ mode: 'serial' });

/** One "device": its own browser context and its own client address (the tunnel's CF-Connecting-IP), so the three
 * devices' sign-ins do not share the per-address sign-in limit (10 a minute) with each other or with other specs. */
async function device(browser: Browser, address: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { 'CF-Connecting-IP': address } });
  const page = await context.newPage();
  await sendTo(page, `${ORIGIN}/auth/**`, (asked) => `${FAKE}${asked.pathname}${asked.search}`);
  return { context, page };
}

/** A revoked browser starts its own navigation to the sign-in page; a reload that meets it fails with "Not attached to an active page"
 * (CAL-MINE-SPECS-2580): reload again until one lands. */
async function reload(page: Page) {
  await expect(async () => {
    await page.reload();
  }).toPass({ timeout: 15_000 });
}

async function signIn(page: Page, username: string, password: string) {
  await page.goto(ARX);
  const login = page.locator('arx-login');
  await expect(login).toBeVisible({ timeout: PAGE_LOAD_MS });
  await login.locator('#username').fill(username);
  await login.locator('#password').fill(password);
  await login.locator('[data-arx-submit]').click();
  await expect(page.locator('sw-app')).toBeVisible();
  await expect(page.locator('arx-login')).toHaveCount(0);
}

async function currentSessionId(page: Page): Promise<string> {
  const list = await page.evaluate(async () => (await fetch('api/v1/auth/sessions')).json());
  return list.sessions.find((s: { current: boolean }) => s.current).id;
}

/** The HA refresh token of this browser's Arx sign-in, as the fake HA lists it (by its last 8 characters). */
async function refreshTokenState(page: Page, tail: string): Promise<{ revoked: boolean } | undefined> {
  const state = await (await page.request.get(`${FAKE}/fake/state`)).json();
  return state.refresh_tokens.find((t: { tail: string }) => t.tail === tail);
}

async function refreshTail(page: Page): Promise<string> {
  return page.evaluate(() => (JSON.parse(localStorage.getItem('arx.auth.v1') ?? '{}').refresh_token ?? '').slice(-8));
}

test('the administrator revokes a sign-in; the user signs out everywhere', async ({ browser }) => {
  test.skip(test.info().project.name !== 'desktop', 'desktop only');
  const run = 1 + Math.floor(Math.random() * 250); // a fresh /24 per run: back-to-back runs do not share the budget
  const phone = await device(browser, `198.19.${run}.21`);
  const laptop = await device(browser, `198.19.${run}.22`);
  const admin = await device(browser, `198.19.${run}.23`);
  // CAL-MINE-SPECS-2580: this spec has its own two users (ofer = administrator, ron = the user with two devices); no other spec signs them
  // in, so what the card lists for them is exactly what this spec made. The card lists every remote sign-in of the fixture, so the
  // counts below are taken over the rows of these two users only.
  await signIn(admin.page, 'ofer', 'pw-ofer');
  // a clean start on a reused fixture: no earlier sign-ins of ron, no other sign-ins of the administrator
  await admin.page.evaluate(async () => {
    await fetch('api/v1/auth/sessions?user_id=u-sess-user', { method: 'DELETE' });
    const mine = (await (await fetch('api/v1/auth/sessions')).json()).sessions as { id: string; current: boolean }[];
    for (const s of mine.filter((x) => !x.current)) await fetch(`api/v1/auth/sessions/${s.id}`, { method: 'DELETE' });
  });
  await signIn(phone.page, 'ron', 'pw-ron');
  await signIn(laptop.page, 'ron', 'pw-ron');
  const laptopId = await currentSessionId(laptop.page);

  // הגדרות › גישה מרחוק: every remote sign-in, the administrator's own marked
  await admin.page.goto(`${ARX}#/system/diagnostics?tab=remote`);
  const card = admin.page.locator('system-diagnostics [data-remote-sessions-card]');
  await expect(card).toBeVisible({ timeout: PAGE_LOAD_MS });
  const rows = card.locator('sw-remote-sessions [data-remote-session]').filter({ hasText: /רון דגן|עופר שגיא/ });
  await expect(rows).toHaveCount(3);
  await expect(rows.locator('[data-current]')).toHaveCount(1);
  await expect(card.locator(`[data-remote-session="${laptopId}"]`)).toContainText('רון דגן');
  await expect(card.locator(`[data-remote-session="${laptopId}"]`)).toContainText('דפדפן');
  await card.scrollIntoViewIfNeeded();
  await admin.page.screenshot({ path: test.info().outputPath('arx-p2-sessions-card.png'), fullPage: true });

  // revoke the laptop: gone from the list at once
  await card.locator(`[data-remote-session="${laptopId}"] [data-revoke]`).click();
  await expect(card.locator('sw-remote-sessions [data-remote-sessions-message]')).toHaveText('הכניסה נותקה.');
  await expect(rows).toHaveCount(2);
  // the laptop's next load: the sign-in page, saying why (its refreshed token is refused too)
  await reload(laptop.page);
  await expect(laptop.page.locator('arx-login')).toBeVisible();
  await expect(laptop.page.locator('arx-login [data-arx-notice]')).toContainText('הכניסה במכשיר הזה נותקה');
  expect((await laptop.page.request.get(`${ARX}api/v1/me`)).status()).toBe(401);
  const revoked = await admin.page.evaluate(async () => (await fetch('api/v1/audit?prefix=&view=remote_sign_ins&limit=20')).json());
  expect(revoked.rows.some((r: { action: string; reason: string }) => r.action === 'auth.remote_session.revoked' && r.reason === 'revoked_by_admin')).toBe(true);

  // the laptop signs in again; from the phone, the profile menu's "הסשנים שלי" lists both
  await signIn(laptop.page, 'ron', 'pw-ron');
  const tails = [await refreshTail(phone.page), await refreshTail(laptop.page)];
  for (const tail of tails) expect(await refreshTokenState(phone.page, tail)).toMatchObject({ revoked: false });
  await reload(phone.page);
  await expect(phone.page.locator('sw-app')).toBeVisible();
  // CR-013: the user menu opens from the avatar (these contexts are 1440 px wide: the rail's foot); "הכניסות שלי" is a section of it
  await phone.page.locator('sw-app [data-profile-menu]').click();
  const menu = phone.page.locator('sw-app sw-user-menu [data-profile-menu-panel]');
  await expect(menu).toBeVisible();
  await menu.locator('[data-menu-account]').click(); // "החשבון שלי": the menu's second level
  await menu.locator('[data-my-sessions] summary').click();
  await expect(menu.locator('[data-my-sessions] [data-remote-session]')).toHaveCount(2);
  await expect(menu.locator('[data-my-sessions] [data-current]')).toHaveCount(1);
  await phone.page.screenshot({ path: test.info().outputPath('arx-p2-my-sessions.png') });

  // "התנתק מכל המקומות": asks once, then ends every sign-in of the user - this browser and the laptop
  const everywhere = menu.locator('[data-signout-everywhere]');
  await everywhere.click();
  await expect(everywhere).toContainText('לאשר?');
  await everywhere.click();
  // SIGN-OUT-WAIT-2850: the page says so at once; the answer has 10 s (arx/auth.ts SIGN_OUT_WAIT_MS), then the sign-in page loads
  await expect(phone.page.getByRole('status').filter({ hasText: 'מתנתק…' })).toBeVisible({ timeout: 2000 });
  await expect(phone.page.locator('arx-login')).toBeVisible({ timeout: 20_000 });
  await expect(phone.page.locator('arx-login [data-arx-notice]')).toHaveText('יצאת מ־SmplWise Arx בכל המכשירים.');
  await reload(laptop.page);
  await expect(laptop.page.locator('arx-login')).toBeVisible({ timeout: PAGE_LOAD_MS }); // its own load and this reload may both run
  for (const tail of tails) expect(await refreshTokenState(phone.page, tail)).toMatchObject({ revoked: true }); // the HA sign-ins too
  const stores = await phone.page.evaluate(() => ({ hass: localStorage.getItem('hassTokens'), arx: localStorage.getItem('arx.auth.v1') }));
  expect(stores).toEqual({ hass: null, arx: null });

  // the administrator is untouched
  await reload(admin.page);
  await expect(admin.page.locator('system-diagnostics [data-remote-sessions-card] [data-remote-session]').filter({ hasText: /רון דגן|עופר שגיא/ })).toHaveCount(1);
  for (const d of [phone, laptop, admin]) await d.context.close();
});
