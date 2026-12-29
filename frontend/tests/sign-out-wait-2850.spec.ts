import { test, expect, type Page, type WebSocketRoute } from '@playwright/test';
import { sendTo } from './helpers/one-step-route';
import { installMfaMock, isPhone } from './mfa-screens-mocks';

// SIGN-OUT-WAIT-2850: what the user sees between the press on a sign-out and the sign-in page, on the remote entry (the built client under
// /arx/, every answer mocked). From the press the page says "מתנתק…" and nothing else of it can be seen or reached; the connections that the
// sign-out itself closes raise no "no connection" line; an answer that does not come ends in the sign-in page, whose words claim only what is
// known; a refusal gives the page back.
//   npx playwright test tests/sign-out-wait-2850.spec.ts
test.use({ serviceWorkers: 'block' });

const LEAVING = 'מתנתק…';
const OUT = 'יצאת מ־SmplWise Arx.';
const OUT_EVERYWHERE = 'יצאת מ־SmplWise Arx בכל המכשירים.';
const OUT_UNCONFIRMED = 'יצאת מ־SmplWise Arx במכשיר הזה. השרת לא אישר את היציאה.';
const OUT_OTHERS_UNKNOWN = 'יצאת מ־SmplWise Arx במכשיר הזה. לא ידוע אם שאר המכשירים נותקו. אחרי כניסה אפשר לבדוק ב"הכניסות שלי".';

type Answer = 'ok' | 'none' | 'refused' | Promise<void>;
interface Server {
  /** Is the session cookie of this browser still good at the server? */
  signedIn: boolean;
  /** How the server answers `DELETE auth/session` (this device) and `DELETE auth/sessions` (every device). */
  one: Answer;
  all: Answer;
  closeSockets: () => Promise<void>;
}

const row = (id: string, current: boolean) => ({ id, user_id: 'l_01', username: 'admin', display_name: 'מנהל', created_at: '2026-12-28T05:00:00Z', last_seen_at: '2026-12-28T06:00:00Z',
  address: '203.0.113.0/24', country: null, agent: 'Chrome · Android', channel: 'cookie', current, live_streams: 0 });
const refusal = (status: number, code: string, user_message: string) => ({ status, json: { code, user_message, retryable: false, correlation_id: 'c', details: {} } });

/** The remote entry, signed in as a user of the product's own accounts (the session is a cookie; the page keeps no tokens). */
async function open(page: Page, baseURL: string | undefined, hash = '#/live'): Promise<Server> {
  const origin = new URL(baseURL ?? 'http://127.0.0.1:4173/').origin;
  const sockets: WebSocketRoute[] = [];
  const st: Server = { signedIn: true, one: 'ok', all: 'ok', closeSockets: async () => { for (const ws of sockets.splice(0)) await ws.close({ code: 4401 }); } };
  await sendTo(page, '**/arx/**', (u) => `${origin}${u.pathname.replace(/^\/arx/, '')}${u.search}`);
  await installMfaMock(page);
  await page.routeWebSocket(/\/(me|ha)\/ws/, (ws) => void sockets.push(ws));
  await page.route('**/arx/api/v1/auth/remote-config', (route) => route.fulfill({ json: { enabled: true, local_identity: true, local_password_min: 12, path: '/arx/' } }));
  await page.route('**/arx/api/v1/auth/session', async (route) => {
    const how = st.one;
    if (how === 'none') return; // never answered
    if (how instanceof Promise) await how;
    st.signedIn = false;
    return route.fulfill({ status: 204, body: '' }).catch(() => undefined);
  });
  await page.route('**/arx/api/v1/auth/sessions**', async (route) => {
    if (route.request().method() !== 'DELETE') return route.fulfill({ json: { scope: 'own', can_manage: false, channel: 'remote', sessions: [row('a'.repeat(20), true), row('b'.repeat(20), false)] } });
    const how = st.all;
    if (how === 'refused') return route.fulfill(refusal(503, 'database_busy', 'המערכת עמוסה.'));
    await st.closeSockets(); // the server closes the connections of the ended sign-ins before it answers
    if (how === 'none') return;
    if (how instanceof Promise) await how;
    st.signedIn = false;
    return route.fulfill({ json: { sessions_ended: 2, ha_sign_ins_ended: 0, current_ended: true } });
  });
  await page.route('**/arx/api/v1/auth/local/sign-in', (route) => {
    st.signedIn = true;
    return route.fulfill({ json: { user: { id: 'l_01', username: 'admin', display_name: 'מנהל', source: 'local' }, session_expires_in: 1800 } });
  });
  const me = { user: { id: 'l_01', username: 'admin', display_name: 'מנהל', source: 'local' }, channel: 'remote', remote: { path: '/arx/' }, active: true, bindings: [], permissions_installation: ['video.live'],
    permissions_any: ['video.live'], has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' };
  await page.route('**/arx/api/v1/me', (route) => (st.signedIn ? route.fulfill({ json: me }) : route.fulfill(refusal(401, 'remote_login_required', 'נדרשת כניסה'))));
  await page.goto(`/arx/?design=a${hash}`);
  await expect(page.locator('sw-app')).toBeVisible();
  return st;
}

async function openMenu(page: Page) {
  await page.locator(isPhone(page) ? 'sw-app [data-nav-me]' : 'sw-app [data-profile-menu]').click();
  return page.locator('sw-app sw-user-menu [data-profile-menu-panel]');
}

async function pressOut(page: Page) {
  await (await openMenu(page)).locator('[data-arx-signout]').click();
}

async function pressEverywhere(page: Page) {
  const menu = await openMenu(page);
  await menu.locator('[data-menu-account]').click();
  await menu.locator('[data-my-sessions] summary').click();
  const button = menu.locator('[data-signout-everywhere]');
  await button.click();
  await expect(button).toContainText('לאשר?');
  await button.click();
  return button;
}

/** The page says "מתנתק…" as a status, over all of it, and nothing under it can be seen, pressed or read out. */
async function saysLeaving(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: LEAVING })).toBeVisible({ timeout: 1500 });
  const seen = await page.evaluate(() => {
    const at: string[] = [];
    for (const x of [0.02, 0.5, 0.98]) for (const y of [0.02, 0.5, 0.98]) at.push(document.elementFromPoint(innerWidth * x, innerHeight * y)?.closest('[data-signing-out]') ? 'leaving' : 'page');
    return [...new Set(at)];
  });
  expect(seen).toEqual(['leaving']);
  // what a screen reader is given: the browser's own accessibility tree, which leaves out what is inert (getByRole does not)
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const read = nodes.filter((n) => !n.ignored).map((n) => ({ role: String(n.role?.value ?? ''), name: String(n.name?.value ?? '') }));
  expect(read.filter((n) => /^(button|link|tab|textbox|menuitem)$/.test(n.role)), 'nothing to press').toEqual([]);
  expect(read.filter((n) => n.name.includes('אין חיבור')), 'no line about the connection').toEqual([]);
  expect(read.some((n) => n.name.includes(LEAVING))).toBe(true);
}

const notice = (page: Page) => page.locator('arx-login [data-arx-notice]');

test('sign-out: the page says so from the press until the sign-in page', async ({ page, baseURL }) => {
  const st = await open(page, baseURL);
  let answer = () => {};
  st.one = new Promise<void>((done) => (answer = done));
  await pressOut(page);
  await saysLeaving(page);
  answer();
  await expect(notice(page)).toHaveText(OUT);
});

test('sign-out everywhere: the page says so, and the connections it closes raise no line', async ({ page, baseURL }) => {
  const st = await open(page, baseURL);
  let answer = () => {};
  st.all = new Promise<void>((done) => (answer = done));
  await pressEverywhere(page);
  await saysLeaving(page);
  await page.waitForTimeout(3000); // the lines about a lost connection come a moment after the connection went
  await saysLeaving(page);
  answer();
  await expect(notice(page)).toHaveText(OUT_EVERYWHERE);
});

test('sign-out without an answer: the sign-in page claims only this device, and a reload stays there', async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const st = await open(page, baseURL);
  st.one = 'none';
  await pressOut(page);
  await saysLeaving(page);
  await expect(notice(page)).toHaveText(OUT_UNCONFIRMED, { timeout: 25_000 });
  expect(st.signedIn, 'the server still holds the session').toBe(true);
  // the server still knows this browser: the page must not walk back in by itself
  await page.reload();
  await expect(page.locator('arx-login')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('sw-app')).toHaveCount(0);
  // the server answers again: the session ends there too, at the next load
  st.one = 'ok';
  await page.reload();
  await expect(page.locator('arx-login')).toBeVisible();
  expect(st.signedIn).toBe(false);
});

test('sign-out everywhere without an answer: nothing is said to be signed out but this device', async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const st = await open(page, baseURL);
  st.all = 'none';
  await pressEverywhere(page);
  await saysLeaving(page);
  await expect(notice(page)).toHaveText(OUT_OTHERS_UNKNOWN, { timeout: 25_000 });
  expect(st.signedIn, 'this device was signed out by its own request').toBe(false);
});

test('sign-out everywhere that is refused: the page comes back with the reason, still signed in', async ({ page, baseURL }) => {
  const st = await open(page, baseURL);
  st.all = 'refused';
  const button = await pressEverywhere(page);
  await expect(page.locator('sw-app [data-my-sessions] [role="alert"]')).toHaveText('המערכת עמוסה.');
  await expect(page.locator('[data-signing-out]')).toHaveCount(0);
  await expect(button.locator('button')).toBeEnabled();
  await expect(button.locator('button')).toBeFocused();
  expect(await page.evaluate(() => (document.querySelector('sw-app') as HTMLElement).inert)).toBe(false);
  expect(st.signedIn).toBe(true);
});

test('a new sign-in after an unconfirmed sign-out stays signed in', async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const st = await open(page, baseURL);
  st.one = 'none';
  await pressOut(page);
  await expect(notice(page)).toHaveText(OUT_UNCONFIRMED, { timeout: 25_000 });
  const login = page.locator('arx-login');
  await login.locator('[data-arx-mode="local"]').click();
  await login.locator('#username').fill('admin');
  await login.locator('#password').fill('a-long-password');
  await login.locator('[data-arx-submit]').click();
  await expect(page.locator('sw-app')).toBeVisible();
  st.one = 'ok'; // would end the new session if the page still asked for it
  await page.reload();
  await expect(page.locator('sw-app')).toBeVisible();
  expect(st.signedIn).toBe(true);
});
