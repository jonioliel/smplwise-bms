import { test, expect, request as pwRequest } from '@playwright/test';
import fs from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerChanged, sendTo } from './helpers/one-step-route';

// TEXTS-FLAKES-2660 (REPORTS-FLAKES-2641, open point 2): no spec copies an answer through Node in two steps (`route.fetch`, then
// `route.fulfill` with that response), and a page closed in the middle of a load through the one-step forms leaves no error behind.

const HERE = path.dirname(fileURLToPath(import.meta.url));

let server: Server;
let base = '';
let hits = 0;

test.beforeAll(async () => {
  server = createServer((req, res) => {
    hits += 1;
    if (req.url?.startsWith('/real/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ asked: req.url, method: req.method, n: hits, pad: 'x'.repeat(40_000) }));
    } else {
      res.writeHead(req.url === '/' ? 200 : 404, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><title>t</title>');
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.afterAll(() => {
  server.closeAllConnections();
  server.close();
});

test('no spec fetches an answer and fulfils the request with it', () => {
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []);
  const found: string[] = [];
  for (const file of walk(HERE)) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (!/^\s*(?:\/\/|\/?\*)/.test(line) && /=\s*await\s+(?:r|rt|route)\.fetch\(/.test(line)) found.push(`${path.relative(HERE, file)}:${i + 1}`);
    });
  }
  expect(found, 'use a form of tests/helpers/one-step-route.ts').toEqual([]);
});

test('the forms: another address, and a changed answer that follows the server', async ({ page }) => {
  const api = await pwRequest.newContext();
  await sendTo(page, `${base}/auth/**`, (asked) => `${base}/real${asked.pathname}${asked.search}`);
  await answerChanged<{ asked: string; mine?: boolean }>(page, /\/real\/map/, api, (body) => (body.mine = true));
  await page.goto(`${base}/`);
  const seen = await page.evaluate(async () => {
    const post = await fetch('/auth/token?x=1', { method: 'POST', body: 'a=1' });
    const one = await (await fetch('/real/map?v=1')).json();
    const two = await (await fetch('/real/map?v=2')).json();
    return { url: new URL(post.url).pathname, post: await post.json(), one, two };
  });
  expect(seen.url).toBe('/auth/token'); // the page does not see the change of address
  expect(seen.post).toMatchObject({ asked: '/real/auth/token?x=1', method: 'POST' });
  expect(seen.one).toMatchObject({ asked: '/real/map?v=1', mine: true });
  expect(seen.two).toMatchObject({ asked: '/real/map?v=2', mine: true });
  expect(seen.two.n).toBeGreaterThan(seen.one.n);
  await api.dispose();
});

test('a page closed in the middle of a load leaves no error behind', async ({ browser }) => {
  const api = await pwRequest.newContext();
  for (let round = 0; round < 5; round++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await sendTo(page, `${base}/auth/**`, (asked) => `${base}/real${asked.pathname}${asked.search}`);
    await answerChanged<{ mine?: boolean }>(page, /\/real\/map/, api, (body) => (body.mine = true));
    await page.goto(`${base}/`);
    const before = hits;
    await page.evaluate(() => {
      for (let n = 0; n < 6; n++) {
        const at = n % 2 ? '/auth/part' : '/real/map';
        void (async () => { for (let i = 0; ; i++) await fetch(`${at}?${n}-${i}`).then((r) => r.text()).catch(() => undefined); })();
      }
    });
    await expect.poll(() => hits - before, { intervals: [10] }).toBeGreaterThan(20);
    // a handler that fails now is an unhandled rejection in this worker: Playwright fails the running test with it, as it did in the gates
    await context.close();
  }
  await api.dispose();
});
