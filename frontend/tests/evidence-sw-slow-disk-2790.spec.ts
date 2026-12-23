import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import http from 'node:http';
import { installStats } from './alarm-stats-mocks';
import { gotoApp } from './helpers/app-ready';

// FLAKY-LOAD-2790: the service worker keeps a copy of every file it fetches (pwa/sw.ts), and the page must not wait for the copy. On a busy
// disk the page got its file only once the copy was written, so a screen whose file was still being stored stayed empty for seconds (the
// 2.77 gate: `layout-alarm-stats-2670` at its second page load, the first one the worker controls); and a copy that could not be written
// at all (no room left) failed the file itself, as did a store that cannot be opened: it is named after the release, so a full disk can refuse
// it right after an update. The REAL build and its real worker, whose Cache.put (or caches.open) is made slow, or to fail, from here.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-sw-slow-disk-2790.spec.ts --project=desktop
const LIST = '/?design=a&skin=classic&scheme=light#/devices/building';
const STATS = '/?design=a&skin=classic&scheme=light#/investigate/incidents?view=stats';

async function controlledPage(page: Page, context: BrowserContext) {
  await page.clock.setFixedTime(new Date('2027-01-18T10:00:00Z'));
  await installStats(page);
  await gotoApp(page, LIST); // another page: the statistics' own file is not in the worker's cache yet
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 15_000 });
  const worker = context.serviceWorkers()[0];
  expect(worker, 'the worker runs').toBeTruthy();
  return worker;
}

test.describe('the service worker\'s copies never hold the page', () => {
  test.beforeEach(({}, info) => {
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
    test.skip(info.project.name !== 'desktop', 'nothing here depends on the size');
  });

  for (const [what, how] of [['a disk that never finishes the copy', 'never'], ['no room for the copy', 'refused'], ['no store can be opened', 'closed']] as const) {
    test(`${what}: the next screen opens`, async ({ page, context }) => {
      const worker = await controlledPage(page, context);
      await worker.evaluate((mode) => {
        const g = globalThis as unknown as { __puts: number };
        g.__puts = 0;
        if (mode === 'closed') {
          CacheStorage.prototype.open = function () {
            g.__puts += 1;
            return Promise.reject(new DOMException('no room', 'QuotaExceededError'));
          };
          return;
        }
        Cache.prototype.put = function () {
          g.__puts += 1;
          return mode === 'never' ? new Promise<void>(() => undefined) : Promise.reject(new DOMException('no room', 'QuotaExceededError'));
        };
      }, how);
      await page.goto('about:blank');
      await gotoApp(page, STATS); // the first load has no budget of its own (helpers/app-ready.ts): with the page held it never ends
      await expect(page.locator('sw-app investigate-incidents incident-stats').locator('[data-stats-advice]')).toBeVisible();
      expect(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the page came through the worker').toBe(true);
      expect(await worker.evaluate(() => (globalThis as unknown as { __puts: number }).__puts), 'the worker did try to keep copies').toBeGreaterThan(0);
    });
  }
});

/** The build under test through a small server of this test's own, so that the connection can go down or break and the worker can change. */
async function throughOwnServer(base: string) {
  const line = { state: 'up' as 'up' | 'down', cut: null as RegExp | null, worker: (text: string) => text };
  const server = http.createServer((req, res) => {
    void (async () => {
      if (line.state === 'down') return req.socket.destroy();
      const from = await fetch(new URL((req.url ?? '/').replace(/^\//, ''), base));
      let body = Buffer.from(await from.arrayBuffer());
      if (/arx-sw\.js/.test(req.url ?? '')) body = Buffer.from(line.worker(body.toString('utf8')));
      res.writeHead(from.status, { 'content-type': from.headers.get('content-type') ?? 'application/octet-stream', 'content-length': body.length, 'cache-control': 'no-store' });
      if (!line.cut?.test(req.url ?? '')) return res.end(body);
      res.write(body.subarray(0, Math.floor(body.length / 2)), () => setTimeout(() => req.socket.destroy(), 100)); // half the file, then nothing
    })().catch(() => req.socket.destroy());
  });
  await new Promise<void>((ok) => { server.listen(0, '127.0.0.1', ok); });
  return {
    line,
    origin: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    close: () => new Promise<void>((ok) => { server.close(() => ok()); server.closeAllConnections(); }),
  };
}
const kept = (page: Page) => page.evaluate(async () => {
  const urls: string[] = [];
  for (const name of await caches.keys()) if (name.startsWith('arx-shell-')) for (const r of await (await caches.open(name)).keys()) urls.push(new URL(r.url).pathname);
  return urls.sort();
});
/** No copy is on its way any more: the list is the same a second later. */
async function copiesDone(page: Page) {
  let last = '';
  await expect.poll(async () => { const now = JSON.stringify(await kept(page)); const same = now === last && now !== '[]'; last = now; return same; }, { intervals: [1000], timeout: 30_000 }).toBe(true);
}
const MAIN = 'sw-app[data-shell-ready]';

test.describe('what the copies are for still works', () => {
  test.describe.configure({ timeout: 120_000 });
  test.beforeEach(({}, info) => {
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
    test.skip(info.project.name !== 'desktop', 'nothing here depends on the size');
  });

  test('no connection: the application opens from its copies; a page that breaks in the middle opens from its copy too', async ({ page, baseURL }) => {
    const own = await throughOwnServer(baseURL!);
    try {
      await installStats(page);
      await gotoApp(page, own.origin + LIST);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 15_000 });
      await gotoApp(page, `${own.origin}${LIST.replace('#', '&again=1#')}`); // through the worker: now every file of this screen has a copy
      await copiesDone(page);
      own.line.state = 'down';
      await page.goto('about:blank');
      await page.goto(own.origin + LIST);
      await expect(page.locator(MAIN), 'the server is gone').toBeAttached({ timeout: 30_000 });
      own.line.state = 'up';
      own.line.cut = /^\/(\?|$)/;
      await page.goto('about:blank');
      await page.goto(own.origin + LIST);
      await expect(page.locator(MAIN), 'half of the page came').toBeAttached({ timeout: 30_000 });
    } finally {
      await page.goto('about:blank');
      await own.close();
    }
  });

  test('a file that broke in the middle leaves no copy; the next try gets the whole file', async ({ page, baseURL }) => {
    const own = await throughOwnServer(baseURL!);
    try {
      await installStats(page);
      await gotoApp(page, own.origin + LIST);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 15_000 });
      await copiesDone(page).catch(() => undefined); // the first load is not the worker's: there may be nothing at all
      const name = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).find((p) => /\/assets\/index-.*\.js$/.test(p)) ?? '');
      expect(name).not.toBe('');
      const probe = `${name}?retry=1`; // stored under the clean address, like the file itself
      own.line.cut = /\/assets\//;
      expect(await page.evaluate((u) => fetch(u).then((r) => r.text()).then(() => 'whole', () => 'broken'), probe)).toBe('broken');
      await page.waitForTimeout(1000); // a copy of the broken file would be written now
      expect(await kept(page)).not.toContain(name);
      own.line.cut = null;
      expect(await page.evaluate((u) => fetch(u).then((r) => r.text()).then(() => 'whole', () => 'broken'), probe)).toBe('whole');
      await expect.poll(() => kept(page)).toContain(name);
    } finally {
      await page.goto('about:blank');
      await own.close();
    }
  });

  test('a new release takes over while copies are still being written, and the old release leaves nothing behind', async ({ page, baseURL }) => {
    const own = await throughOwnServer(baseURL!);
    const slow = '(()=>{const p=Cache.prototype.put;Cache.prototype.put=async function(...a){await new Promise((r)=>setTimeout(r,1500));return p.apply(this,a)}})();\n';
    let old = '';
    own.line.worker = (text) => { old = /arx-shell-[0-9A-Za-z.\-]+/.exec(text)?.[0] ?? ''; return slow + text; };
    const shells = () => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('arx-shell-')));
    try {
      await installStats(page);
      await gotoApp(page, own.origin + LIST);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 15_000 });
      await gotoApp(page, `${own.origin}${LIST.replace('#', '&again=1#')}`);
      expect(old).toMatch(/^arx-shell-.+/);
      own.line.worker = (text) => slow + text.split(old).join(`${old}-next`);
      await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
      const toast = page.locator('arx-pwa-prompts [data-pwa-update]');
      await expect(toast).toBeVisible({ timeout: 20_000 });
      await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state ?? ''), { timeout: 20_000 }).toBe('installed');
      await Promise.all([page.waitForEvent('load', { timeout: 40_000 }), toast.locator('sw-button[data-pwa-update-go]').click()]);
      await expect.poll(shells, { timeout: 30_000 }).toEqual([`${old}-next`]);
      await expect(page.locator(MAIN)).toBeAttached({ timeout: 30_000 });
      await page.waitForTimeout(3000); // longer than a slow copy: a late one must not bring the old release's store back
      expect(await shells()).toEqual([`${old}-next`]);
    } finally {
      await page.goto('about:blank');
      await own.close();
    }
  });
});
