import { test, expect } from '@playwright/test';
import { cacheFirst, networkFirst, type ShellStore } from '../src/pwa/shell-cache';

// FLAKY-LOAD-2790: the worker answers the page with the file it fetched and keeps the copy beside the answer. No browser: the store, the
// network and the event's waitUntil are fakes; the browser proof is evidence-sw-slow-disk-2790.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-sw-shell-cache-2790.spec.ts
const URL_A = 'https://arx.example.test/assets/a.js';

function world(put: (r: Response) => Promise<void>, network: () => Promise<Response>, hit?: Response) {
  const kept: Array<Promise<unknown>> = [];
  const seen = { puts: [] as string[], fetches: 0 };
  const store: ShellStore = {
    match: async () => hit,
    put: (key, r) => { seen.puts.push(typeof key === 'string' ? key : key.url); return put(r); },
  };
  const fetcher = async () => { seen.fetches += 1; return network(); };
  return { store, fetcher, later: (p: Promise<unknown>) => { kept.push(p); }, kept, seen };
}
/** What the browser gives a same-origin file ("basic"); a Response made in Node says "default". */
const basic = (text: string, status = 200) => Object.defineProperty(new Response(text, { status }), 'type', { value: 'basic' });
const soon = <T,>(p: Promise<T>) => Promise.race([p, new Promise<'late'>((r) => { setTimeout(r, 500, 'late'); })]);

for (const [name, get] of [['cacheFirst', cacheFirst], ['networkFirst', networkFirst]] as const) {
  test(`${name}: the answer does not wait for a copy that is never finished`, async () => {
    const w = world(() => new Promise(() => undefined), async () => basic('file'));
    const r = await soon(get(w.store, new Request(URL_A), w.fetcher, w.later));
    expect(r).not.toBe('late');
    expect(await (r as Response).text()).toBe('file');
    expect(w.seen.puts).toEqual([URL_A]);
    expect(w.kept).toHaveLength(1); // the worker is kept alive for the copy
  });

  test(`${name}: a copy that cannot be written does not fail the answer`, async () => {
    const w = world(async () => { throw new Error('QuotaExceededError'); }, async () => basic('file'));
    const r = await get(w.store, new Request(URL_A), w.fetcher, w.later);
    expect(await r.text()).toBe('file');
    await expect(Promise.all(w.kept)).resolves.toBeTruthy(); // and nothing is left rejected
  });

  test(`${name}: the copy is the whole file, and an answer that is not a good file is not kept`, async () => {
    let stored = '';
    const w = world(async (r) => { stored = await r.text(); }, async () => basic('whole file'));
    expect(await (await get(w.store, new Request(URL_A), w.fetcher, w.later)).text()).toBe('whole file');
    await Promise.all(w.kept);
    expect(stored).toBe('whole file');
    const bad = world(async () => undefined, async () => basic('gone', 404));
    expect((await get(bad.store, new Request(URL_A), bad.fetcher, bad.later)).status).toBe(404);
    expect(bad.seen.puts).toEqual([]);
  });
}

test('cacheFirst: a stored file is answered without the network, under the key it was given', async () => {
  const w = world(async () => undefined, async () => basic('new'), basic('stored'));
  expect(await (await cacheFirst(w.store, new Request(`${URL_A}?retry=1`), w.fetcher, w.later, URL_A)).text()).toBe('stored');
  expect(w.seen.fetches).toBe(0);
  const miss = world(async () => undefined, async () => basic('new'));
  await cacheFirst(miss.store, new Request(`${URL_A}?retry=1`), miss.fetcher, miss.later, URL_A);
  expect(miss.seen.puts).toEqual([URL_A]);
});

test('networkFirst: no network - the stored file, else the network\'s own error', async () => {
  const down = async (): Promise<Response> => { throw new TypeError('Failed to fetch'); };
  const w = world(async () => undefined, down, basic('stored'));
  expect(await (await networkFirst(w.store, new Request(URL_A), w.fetcher, w.later)).text()).toBe('stored');
  const none = world(async () => undefined, down);
  await expect(networkFirst(none.store, new Request(URL_A), none.fetcher, none.later)).rejects.toThrow(/Failed to fetch/);
});

test('networkFirst: a connection that breaks in the middle of the file ends in the stored file, never in half of the new one', async () => {
  const cut = async () => {
    let sent = false;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent) return c.error(new TypeError('network error'));
        sent = true;
        c.enqueue(new TextEncoder().encode('half of the n'));
      },
    });
    return Object.defineProperty(new Response(body), 'type', { value: 'basic' });
  };
  const w = world(async () => undefined, cut, basic('stored'));
  expect(await (await networkFirst(w.store, new Request(URL_A), w.fetcher, w.later)).text()).toBe('stored');
  expect(w.seen.puts, 'half a file is never handed to the store').toEqual([]);
  const none = world(async () => undefined, cut);
  await expect(networkFirst(none.store, new Request(URL_A), none.fetcher, none.later)).rejects.toThrow(/network error/);
});
