import { expect, test } from '@playwright/test';
import { keepGlobals, leavesNoGlobals } from './helpers/page-globals';

// PAGE-ACCESS-2770: a read that belongs to a closed page (403 `page_closed`) is "not shown", not a fault; a refused press keeps the server's words.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-closed-2770.spec.ts --workers=1

test('a refused read says "not shown", a refused press says why, another 403 stays as it was', async () => {
  const g = globalThis as unknown as { document?: unknown; fetch: typeof fetch };
  const back = keepGlobals('document', 'fetch');
  g.document = { baseURI: 'http://127.0.0.1/', documentElement: { lang: 'he' } };
  let code = 'page_closed';
  g.fetch = (async () => new Response(JSON.stringify({ code, user_message: 'הדף הזה לא פתוח עבורך.', details: {} }), { status: 403 })) as typeof fetch;
  try {
    const { ApiError, get, post } = await import('../src/api/client');
    const message = async (p: Promise<unknown>) => p.then(() => '', (e: unknown) => (e instanceof ApiError ? `${e.code}: ${e.message}` : String(e)));
    expect(await message(get('events'))).toBe('page_closed: לא מוצג');
    expect(await message(post('events/1/ack'))).toBe('page_closed: הדף הזה לא פתוח עבורך.');
    code = 'forbidden';
    expect(await message(get('events'))).toBe('forbidden: הדף הזה לא פתוח עבורך.');
  } finally {
    back();
  }
});

test('the live push of the devices opens only for a person with a page it belongs to, and the list is the one of the server', async () => {
  const { readFileSync } = await import('node:fs');
  const table = JSON.parse(readFileSync(new URL('../../smplwise_vms/backend/smplwise/page_routes.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  const rules = Object.values(table).flat().filter((r): r is { path: string; pages: string[] } => !!r && typeof r === 'object' && 'pages' in r);
  const { PUSH_PAGES, subscribeHa } = await import('../src/api/ha');
  expect([...PUSH_PAGES].sort()).toEqual([...rules.find((r) => r.path === '/ha/ws')!.pages].sort());
  const { applyPageLimits } = await import('../src/shell/page-gate');
  let opened = 0;
  const env: import('../src/api/reconnecting-socket').SocketEnv = {
    now: () => 0, setTimeout: () => 0, clearTimeout: () => undefined, visible: () => true, onResume: () => () => undefined, random: () => 0.5,
    create: () => { opened++; throw new Error('no socket here'); },
  };
  const g = globalThis as unknown as { document?: unknown; location?: unknown };
  const back = keepGlobals('document', 'location');
  g.document = { baseURI: 'http://127.0.0.1/' };
  g.location = { protocol: 'http:' };
  const limits = (open: string[]) => ({ open, home: '', recordings: false, views: null, sources_limited: false });
  try {
    applyPageLimits(limits(['#/live/wall']));
    subscribeHa(() => undefined, undefined, env)();
    expect(opened).toBe(0);
    applyPageLimits(limits(['#/live/wall', '#/home']));
    subscribeHa(() => undefined, undefined, env)();
    expect(opened).toBe(1);
  } finally {
    applyPageLimits(null);
    back();
  }
});

leavesNoGlobals();
