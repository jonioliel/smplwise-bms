import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// FLAKES-2700: a sign-in through the platform's own login (its password step, second factor or passkey) is never a local user's, so
// arx/boot.ts mounts the shell at once. Before, every sign-in of that kind on a site with the local-identity feature on waited for one
// more serial request (`GET api/v1/me`, "is this a support-window installer?") - a round trip on the critical path of every sign-in that
// can only answer "no" - which a loaded server stretched to seconds. A local user's sign-in still asks (its answer decides whether the
// support page replaces the shell). arx-login's `arx-signed-in` event says which kind it was (`detail.platform`).
// boot.ts is bundled as it is (esbuild) and run on a mocked same-origin page; the `me` answer is held back until the test lets it go.
// FLAKY-WAITS-2800: it used to be held for 4 s, and both tests measured the page against half of that: a loaded machine was late for either.
//   npx playwright test -c playwright.unit.config.ts tests/unit-arx-platform-signin-2700.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: ["import '../design/boot';", "import * as B from './boot';", 'Object.assign(window as unknown as Record<string, unknown>, { ArxBoot: B });'].join('\n'),
      resolveDir: path.join(HERE, '../src/arx'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

interface Net {
  holdMe: boolean;
  me: string[];
  /** The held answer leaves when the test calls `letGo`. */
  held: Promise<void>;
  letGo: () => void;
}
function network(): Net {
  let letGo = (): void => undefined;
  const held = new Promise<void>((r) => { letGo = r; });
  return { holdMe: false, me: [], held, letGo };
}

/** The sign-in page is up (local identity on, no stored sign-in); `me` answers "platform user" when the test lets it go once `holdMe` is set. */
async function setup(page: Page, net: Net): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === '/arx/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    if (p === '/arx/api/v1/auth/remote-config') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ path: '/arx/', session: 'rolling_90d', idle_lock_minutes: 720, local_identity: true, local_password_min: 12 }) });
    }
    if (p === '/arx/api/v1/me') {
      net.me.push(net.holdMe ? 'held' : 'answered');
      if (net.holdMe) await net.held;
      return route.fulfill({ status: net.holdMe ? 200 : 401, contentType: 'application/json', body: net.holdMe ? JSON.stringify({ user: { id: 'u1', source: 'platform' } }) : '{"code":"remote_login_required"}' }).catch(() => undefined);
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"code":"not_found"}' });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'ArxBoot' in window);
  void page.evaluate(() => (window as unknown as { ArxBoot: { bootRemote(): Promise<void> } }).ArxBoot.bootRemote());
  await expect(page.locator('arx-login')).toBeVisible();
}

const signedIn = (page: Page, detail: unknown) =>
  page.evaluate((d) => document.querySelector('arx-login')!.dispatchEvent(new CustomEvent('arx-signed-in', { bubbles: true, composed: true, detail: d })), detail);

test('a sign-in through the platform mounts the shell without asking "who am I" first', async ({ page }) => {
  const net = network();
  await setup(page, net);
  net.holdMe = true;
  const asked = net.me.length;
  await signedIn(page, { platform: true });
  await expect(page.locator('sw-app')).toHaveCount(1); // the held answer never leaves in this test
  expect(net.me.slice(asked)).not.toContain('held');
});

test('a local sign-in still asks first (its answer decides between the support page and the shell)', async ({ page }) => {
  const net = network();
  await setup(page, net);
  net.holdMe = true;
  await signedIn(page, null);
  await expect.poll(() => net.me.includes('held')).toBe(true);
  await expect(page.locator('arx-login')).toHaveCount(0); // the page took the sign-in
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await expect(page.locator('sw-app')).toHaveCount(0); // still waiting for the answer
  net.letGo();
  await expect(page.locator('sw-app')).toHaveCount(1); // and the shell comes when it arrives
});
