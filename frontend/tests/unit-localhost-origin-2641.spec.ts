import { test, expect } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { localhostOrigin } from './helpers/localhost-origin';

// REPORTS-FLAKES-2641: the WebAuthn specs open the app at http://localhost:<port> through helpers/localhost-origin.ts. Six release gates lost
// unit-mfa-reset-channel-ui-2520.spec.ts:104 once to "route.fulfill: Fetch response has been disposed": the test was over and its page still
// loading modules; the helper copied every answer in two steps (route.fetch, then route.fulfill), and closing the context throws the fetched
// answers away between the two. These tests close a context in the middle of such a load, many times over, against a small server of their own
// (no app, no preview server), and check what the helper promises: the page stays on localhost and only the real base address is contacted.

let server: Server;
let base = '';
let hosts: string[] = [];
let hits = 0;

test.beforeAll(async () => {
  server = createServer((req, res) => {
    hosts.push(String(req.headers.host));
    hits += 1;
    if (req.url?.startsWith('/part')) {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      res.end('x'.repeat(40_000));
    } else if (req.url?.startsWith('/mod.js')) {
      res.writeHead(200, { 'Content-Type': 'text/javascript', 'X-Asked': String(req.url) });
      res.end('document.documentElement.dataset.mod = "ran";');
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><title>t</title><script type="module" src="/mod.js?v=1"></script>');
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
test.afterAll(() => {
  server.closeAllConnections();
  server.close();
});

test('the page is a localhost page, its modules run, a mock of the spec wins, and only the base address is contacted', async ({ page }) => {
  hosts = [];
  const origin = await localhostOrigin(page, base);
  expect(origin).toBe(`http://localhost:${new URL(base).port}`);
  await page.route('**/api/v1/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"mock":true}' }));
  await page.goto(`${origin}/?q=1`);
  expect(new URL(page.url()).hostname).toBe('localhost');
  await expect(page.locator('html')).toHaveAttribute('data-mod', 'ran');
  const seen = await page.evaluate(async () => ({
    secure: window.isSecureContext, webauthn: typeof navigator.credentials?.create, origin: window.location.origin,
    mock: await (await fetch('/api/v1/me')).json(), part: (await (await fetch('/part?1')).text()).length, asked: (await fetch('/mod.js?v=2')).headers.get('x-asked'),
  }));
  expect(seen).toEqual({ secure: true, webauthn: 'function', origin, mock: { mock: true }, part: 40_000, asked: '/mod.js?v=2' });
  expect([...new Set(hosts)]).toEqual([new URL(base).host]);
});

test('a page closed in the middle of a load through the helper leaves no error behind', async ({ browser }) => {
  for (let round = 0; round < 5; round++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${await localhostOrigin(page, base)}/`);
    const before = hits;
    // six loaders that never stop: at any moment several requests are between the page and the server
    await page.evaluate(() => {
      for (let n = 0; n < 6; n++) void (async () => { for (let i = 0; ; i++) await fetch(`/part?${n}-${i}`).then((r) => r.text()).catch(() => undefined); })();
    });
    await expect.poll(() => hits - before, { intervals: [10] }).toBeGreaterThan(20);
    // a handler that fails now is an unhandled rejection in this worker: Playwright fails the running test with it, as it did in the gates
    await context.close();
  }
});
