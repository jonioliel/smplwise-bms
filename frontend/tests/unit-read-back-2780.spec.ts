import { test, expect, type Page, type Request } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SCREEN-FIXES-2780: a screen saves, reads its data again and says "done". When the save was answered and the second read was not, the
// screen still showed the old state - with "done" beside it. The rule: the result is announced only with the state that proves it. Until
// then the screen says the action was sent and the state is not confirmed, with a key that reads again (it never sends the action again).
// The components as they are, on a mocked same-origin page (no backend, no device, no home system):
//   npx playwright test -c playwright.unit.config.ts tests/unit-read-back-2780.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://arx.test'; // https: the browser offers push only on a secure page
const HEADING = 'הפעולה נשלחה, אבל המצב לא אומת';
const UNREAD = 'הנתונים לא נטענו מחדש, ולכן ייתכן שמוצג כאן המצב שלפני הפעולה.';
const DIFFERS = 'השרת עדיין מציג את המצב הקודם.';

test.use({ serviceWorkers: 'block' });
test.describe.configure({ mode: 'parallel' });

let bundled: Promise<string> | null = null;
const bundle = () => (bundled ??= build({
  stdin: {
    contents: `import './design/boot';
import { session } from './api/session';
import './screens/system-local-users';
import './components/sw-factor-policy-admin';
import './components/sw-csp-reports';
import './pwa/notifications-settings';
import './home/sw-home-admin';
session.mode = 'api';
`, resolveDir: path.join(HERE, '../src'), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
  define: { 'import.meta.env.BASE_URL': '"/arx/"' }, loader: { '.css': 'text' }, external: ['./lang/*'], logLevel: 'silent',
}).then((o) => o.outputFiles[0].text));
// The bundle of six screens took more than the 30 s of a test on a busy machine, and the first two tests of the file paid for it. It has its own time now.
test.beforeAll(async () => {
  test.setTimeout(180_000);
  await bundle();
});

/** The server of a case: what it stores, the write that changes it, and how it answers a read now. */
interface Server {
  on: boolean;
  /** ok | down: the read is not answered | old: the read is answered, with the state of before the write */
  reads: 'ok' | 'down' | 'old';
  writes: string[];
  readCount: number;
}

interface Case {
  name: string;
  tag: string;
  props?: Record<string, unknown>;
  /** the paths (under api/v1/) of the read whose failure is the case, and the answer for a state */
  read: string;
  answer: (on: boolean) => unknown;
  /** other reads the component makes, always answered */
  others?: Record<string, unknown>;
  /** the write, as "METHOD path" */
  write: string;
  written?: unknown;
  press: (page: Page) => Promise<void>;
  /** where the result is announced, and its words */
  done: string;
  words: string;
  /** a switch: the read itself shows whether the action took hold */
  proves: boolean;
  start?: boolean;
}

const POLICY = (mode: string) => ({ policy: 'admins', mode, wall_exempt: true, long_lived_tokens: 'allow',
  compliance: { policy: 'admins', users_total: 2, covered: 1, enrolled: 1, missing_count: 0, missing: [], exempt_count: 0, exempt: [], ha_mfa_seen: 0, legacy_required: 0 } });
const PERSON = (guests: boolean) => ({ user_id: 'u-dan', username: 'dan', display_name: 'דן כהן', system_admin: false, admin: false, source: 'ingress', default_interface: 'full', may_switch: true,
  home_only: false, kiosk: false, kiosk_area_id: null, building_id: null, rooms: null, modules: ['lights'], configured: true, guests, can_invite: true });
const HASH = '0f'.repeat(32); // a SHA-256; the server lists its first 32 characters

const CASES: Case[] = [
  {
    name: 'Arx users: turned on', tag: 'system-local-users', props: { roles: [], scopes: [] }, read: 'identity/local-users',
    answer: (on) => ({ enabled: on, can_manage: true, can_switch: true, channel: 'local', users: [], public_url: null }),
    write: 'PATCH settings',
    press: async (page) => {
      await page.locator('[data-local-switch="on"]').click();
      await page.locator('[data-local-switch-confirm]').click();
    },
    done: '[data-local-switched]', words: 'משתמשי Arx הופעלו.', proves: true,
  },
  {
    name: 'Arx users: turned off', tag: 'system-local-users', props: { roles: [], scopes: [] }, read: 'identity/local-users', start: true,
    answer: (on) => ({ enabled: on, can_manage: true, can_switch: true, channel: 'local', users: [], public_url: null }),
    write: 'PATCH settings',
    press: async (page) => {
      await page.locator('[data-local-switch="off"]').click();
      await page.locator('[data-local-switch-confirm]').click();
    },
    done: '[data-local-switched]', words: 'משתמשי Arx כובו. כל הכניסות שלהם הסתיימו.', proves: true,
  },
  {
    name: 'the second factor policy: saved', tag: 'sw-factor-policy-admin', props: { canEdit: true }, read: 'security/factor-policy',
    answer: () => POLICY('report'),
    others: { settings: { settings: { 'security.factor_policy': 'admins', 'security.factor_policy_mode': 'report', 'security.factor_wall_exempt': 'on', 'security.step_up': 'off' } } },
    write: 'PATCH settings',
    press: async (page) => {
      await page.locator('sw-toggle[data-fp-passkey]').click();
      await page.locator('[data-fp-save]').click();
    },
    done: '[data-fp-message]', words: 'נשמר', proves: false,
  },
  {
    name: 'the stricter page policy: enforced', tag: 'sw-csp-reports', props: { canEdit: true }, read: 'csp-reports',
    answer: (on) => ({ mode: on ? 'enforce' : 'report_only', rows: [], total: 0, policy: { enforced: '', report_only: null } }),
    write: 'PATCH settings',
    press: async (page) => {
      await page.locator('[data-csp-enforce]').click();
      await page.locator('[data-csp-enforce]').click(); // the second press confirms
    },
    done: '.ok[role="status"]', words: 'המדיניות המחמירה נאכפת מעכשיו.', proves: true,
  },
  {
    name: 'push notifications: turned on on this device', tag: 'arx-notifications-settings', props: { devicesOnly: true }, read: 'push/subscriptions',
    answer: (on) => ({ subscriptions: on ? [{ id: 's1', endpoint_host: 'push.example', endpoint_hash: HASH.slice(0, 32), user_agent: null, channel: 'local', created_at: '2026-12-22T08:00:00Z', last_seen_at: '2026-12-22T08:00:00Z', last_ok_at: null, failures: 0, last_error: null }] : [] }),
    others: { 'push/vapid-key': { public_key: 'BAAA' } },
    write: 'POST push/subscriptions',
    press: async (page) => page.locator('[data-push-enable]').click(),
    done: '[data-push-message]', words: 'ההתראות הופעלו במכשיר הזה.', proves: true,
  },
  {
    name: 'the home interface: a person\'s switch saved', tag: 'sw-home-admin', read: 'home/policies',
    answer: (on) => ({ users: [PERSON(on)], modules: ['lights'], buildings: [], seed: {}, kiosk_code_set: false }),
    others: { 'home/overview': { rooms: [] }, 'home/settings': { settings: {}, values: {}, gallery: [] } },
    write: 'PATCH home/policies/u-dan',
    press: async (page) => page.locator('sw-toggle[data-home-guests]').click(),
    done: '.msg.ok', words: 'נשמר.', proves: false,
  },
];

async function open(page: Page, c: Case): Promise<Server> {
  const server: Server = { on: c.start ?? false, reads: 'ok', writes: [], readCount: 0 };
  let before = server.on;
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route(`${ORIGIN}/**`, (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^\/arx\//, '');
    if (p === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    const at = p.replace(/^api\/v1\//, '');
    if (`${req.method()} ${at}` === c.write) {
      server.writes.push(req.postData() ?? '');
      before = server.on;
      server.on = !server.on;
      return route.fulfill(json(c.written ?? {}));
    }
    if (req.method() === 'GET' && at === c.read) {
      server.readCount += 1;
      if (server.reads === 'down') return route.abort('internetdisconnected');
      return route.fulfill(json(c.answer(server.reads === 'old' ? before : server.on)));
    }
    if (req.method() === 'GET' && c.others && at in c.others) return route.fulfill(json(c.others[at]));
    return route.fulfill(json({ code: 'not_found', user_message: 'not found' }, 404));
  });
  // this browser's push: a worker with a subscription the page may make (nothing leaves the page)
  await page.addInitScript((hash) => {
    let sub: unknown = null;
    const made = { endpoint: 'https://push.example/one', options: { applicationServerKey: null }, toJSON: () => ({ keys: { p256dh: 'k', auth: 'a' } }), unsubscribe: async () => { sub = null; return true; } };
    const reg = { active: {}, pushManager: { getSubscription: async () => sub, subscribe: async () => (sub = made) } };
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => reg, ready: Promise.resolve(reg), addEventListener: () => undefined, controller: null } });
    Object.defineProperty(window, 'Notification', { configurable: true, value: { permission: 'default', requestPermission: async () => 'granted' } });
    // the hash the server lists for that subscription
    const bytes = new Uint8Array(hash.match(/../g)!.map((h) => parseInt(h, 16)));
    Object.defineProperty(crypto.subtle, 'digest', { configurable: true, value: async () => bytes.buffer });
  }, HASH);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction((tag) => !!customElements.get(tag), c.tag);
  await page.evaluate(([tag, props]) => document.body.appendChild(Object.assign(document.createElement(tag as string), props)), [c.tag, c.props ?? {}] as const);
  await expect.poll(() => server.readCount).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  return server;
}

const row = (page: Page) => page.locator('[data-unverified]');
/** The screen has said something about the action: the row, or the result. */
const said = (page: Page, c: Case) => expect(page.locator(`[data-unverified], ${c.tag} ${c.done}`).first()).toBeVisible();
const again = (page: Page) => row(page).locator('sw-button');

/**
 * TEST-LOAD-SENSITIVE-2820: the action, and the end of the read that follows it. The write, the second read and the drawing shared the 5 s of one
 * `toBeVisible`; on a loaded machine they took longer, and the row was on the page a moment after the test gave up. The test now waits for the
 * read itself (its own time limit is the test's), and what is left for the 5 s is the drawing.
 */
async function act(page: Page, c: Case, server: Server): Promise<void> {
  const readAgain = (r: Request) => r.method() === 'GET' && server.writes.length > 0 && new URL(r.url()).pathname === `/arx/api/v1/${c.read}`;
  const over = server.reads === 'down' ? page.waitForEvent('requestfailed', readAgain) : page.waitForEvent('requestfinished', readAgain);
  await Promise.all([over, c.press(page)]);
  expect(server.writes).toHaveLength(1);
}

for (const c of CASES) {
  test(`${c.name}: with the second read answered, the result is announced as before`, async ({ page }) => {
    const server = await open(page, c);
    await act(page, c, server);
    await expect(page.locator(`${c.tag} ${c.done}`)).toHaveText(c.words);
    await expect(row(page)).toHaveCount(0);
    expect(server.writes).toHaveLength(1);
  });

  test(`${c.name}: the second read is not answered - sent and not confirmed, and the key reads again without sending again`, async ({ page }) => {
    const server = await open(page, c);
    server.reads = 'down';
    await act(page, c, server);
    await said(page, c);
    expect(await page.locator(c.tag).getByText(c.words, { exact: true }).count(), 'not announced beside the old state').toBe(0); // now: a toast leaves by itself
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    await expect(row(page).locator('p')).toHaveText(`אין חיבור לשרת. ${UNREAD}`); // why, and what it means for what is on screen
    await expect(page.locator(`${c.tag} [role="alert"]`)).toHaveCount(0); // one message, not two
    // still no answer: the row stays, nothing is sent again
    const reads = server.readCount;
    await again(page).click();
    await expect.poll(() => server.readCount).toBe(reads + 1);
    await expect(again(page)).toHaveText('נסה שוב');
    await expect(page.locator(c.tag).getByText(c.words, { exact: true })).toHaveCount(0);
    // the server answers: now it is announced
    server.reads = 'ok';
    await again(page).click();
    await expect(page.locator(`${c.tag} ${c.done}`)).toHaveText(c.words);
    await expect(row(page)).toHaveCount(0);
    expect(server.writes).toHaveLength(1);
  });

  if (c.proves) {
    test(`${c.name}: the server still answers the old state - not announced`, async ({ page }) => {
      const server = await open(page, c);
      server.reads = 'old';
      await act(page, c, server);
      await said(page, c);
      expect(await page.locator(c.tag).getByText(c.words, { exact: true }).count(), 'not announced beside the old state').toBe(0); // now: a toast leaves by itself
      await expect(row(page).locator('h4')).toHaveText(HEADING);
      await expect(row(page).locator('p')).toHaveText(DIFFERS);
      server.reads = 'ok';
      await again(page).click();
      await expect(page.locator(`${c.tag} ${c.done}`)).toHaveText(c.words);
      await expect(row(page)).toHaveCount(0);
      expect(server.writes).toHaveLength(1);
    });
  }
}

test('while the key reads, it says so and a second press asks nothing more', async ({ page }) => {
  const c = CASES[0];
  const server = await open(page, c);
  server.reads = 'down';
  await c.press(page);
  await expect(row(page)).toBeVisible();
  server.reads = 'ok';
  let asked = 0;
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(`${ORIGIN}/arx/api/v1/${c.read}`, async (route) => {
    asked += 1;
    await held;
    await route.fallback();
  });
  await again(page).click();
  await expect(again(page)).toHaveText('בודק…');
  await again(page).click();
  release();
  await expect(page.locator(c.done)).toHaveText(c.words);
  expect(asked).toBe(1);
});

test('a read that succeeds by another key of the screen settles the row too', async ({ page }) => {
  const c = CASES.find((x) => x.tag === 'sw-csp-reports')!;
  const server = await open(page, c);
  server.reads = 'down';
  await c.press(page);
  await expect(row(page)).toBeVisible();
  server.reads = 'ok';
  await page.locator('sw-csp-reports .foot sw-button[icon="refresh"]').click();
  await expect(page.locator(c.done)).toHaveText(c.words);
  await expect(row(page)).toHaveCount(0);
});
