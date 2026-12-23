import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import vm from 'node:vm';

// FLAKY-LOAD-2790: the worker's store is named after the release, so the first start after an update has to CREATE it - on a full disk that
// can be refused, and a store on a damaged disk can refuse to be read. Either is "no copy", never a failed file: with a connection every
// screen still opens. The real pwa/sw.ts, bundled as it is and asked through its own `fetch` listener; the store and the network are fakes.
//   npx playwright test -c playwright.unit.config.ts tests/unit-sw-no-store-2790.spec.ts
const BASE = 'https://arx.example.test/arx/';
type Answer = { status: number; text: string };
type Store = { match(key: unknown): Promise<Response | undefined>; put(key: unknown, res: Response): Promise<void> };

let code = '';
test.beforeAll(async () => {
  const out = await build({ entryPoints: ['src/pwa/sw.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', define: { __ARX_BUILD__: '"9.9.9"' } });
  code = out.outputFiles[0].text;
});

const full = () => new DOMException('no room', 'QuotaExceededError');
const REFUSED_OPEN = async (): Promise<Store> => { throw full(); };

function worker(open: () => Promise<Store>, network: () => Promise<Response>) {
  const on: Record<string, (e: unknown) => void> = {};
  const self = { registration: { scope: BASE }, clients: {}, navigator: {}, skipWaiting: async () => undefined, addEventListener: (type: string, fn: (e: unknown) => void) => { on[type] = fn; } };
  vm.runInNewContext(code, { self, caches: { open }, fetch: network, URL, Response, Headers });
  const work: Array<Promise<unknown>> = [];
  return {
    work,
    ask: async (path: string, page = false): Promise<Answer> => {
      let answer: Promise<Response> | undefined;
      on.fetch({
        request: { url: BASE + path, method: 'GET', headers: new Headers(), mode: page ? 'navigate' : 'no-cors', destination: page ? 'document' : 'script' },
        waitUntil: (p: Promise<unknown>) => { work.push(p); },
        respondWith: (r: Promise<Response>) => { answer = r; },
      });
      const res = await answer!;
      return { status: res.status, text: await res.text() };
    },
  };
}
/** What the browser gives a same-origin file ("basic"); a Response made in Node says "default". */
const up = (text: string) => async () => Object.defineProperty(new Response(text, { headers: { 'content-type': 'text/html' } }), 'type', { value: 'basic' });
const down = async (): Promise<Response> => { throw new TypeError('Failed to fetch'); };

const WAYS = [
  ['a hashed file', 'assets/screen-abc123.js', false],
  ['a file without a hash', 'fonts/heebo.woff2', false],
  ['the page itself', '', true],
] as const;

for (const [what, path, page] of WAYS) {
  test(`${what}: the store cannot be opened - the network's answer is given, and nothing is kept`, async () => {
    const w = worker(REFUSED_OPEN, up('from the network'));
    expect(await w.ask(path, page)).toEqual({ status: 200, text: 'from the network' });
    await expect(Promise.all(w.work), 'nothing is left rejected').resolves.toBeTruthy();
  });

  test(`${what}: the store cannot be read - the network's answer is given`, async () => {
    const puts: unknown[] = [];
    const w = worker(async () => ({ match: async () => { throw full(); }, put: async (key) => { puts.push(key); } }), up('from the network'));
    expect(await w.ask(path, page)).toEqual({ status: 200, text: 'from the network' });
    await expect(Promise.all(w.work)).resolves.toBeTruthy();
    if (path.startsWith('assets/')) expect(puts, 'a store that cannot be read is not written to either').toEqual([]);
  });
}

for (const [what, open] of [
  ['cannot be opened', REFUSED_OPEN],
  ['cannot be read', async () => ({ match: async () => { throw full(); }, put: async () => undefined })],
] as const) {
  test(`no connection and a store that ${what}: the page is the "no connection" page, a file is the network's own error`, async () => {
    const w = worker(open, down);
    const page = await w.ask('', true);
    expect(page.status).toBe(503);
    expect(page.text).toContain('<html lang="he"');
    await expect(w.ask('assets/screen-abc123.js')).rejects.toThrow(/Failed to fetch/);
    await expect(w.ask('fonts/heebo.woff2')).rejects.toThrow(/Failed to fetch/);
  });
}
