import { expect, test } from '@playwright/test';

// PAGE-ACCESS-2770: a read that belongs to a closed page (403 `page_closed`) is "not shown", not a fault; a refused press keeps the server's words.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-closed-2770.spec.ts --workers=1

test('a refused read says "not shown", a refused press says why, another 403 stays as it was', async () => {
  const g = globalThis as unknown as { document?: unknown; fetch: typeof fetch };
  const before = { document: g.document, fetch: g.fetch };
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
    Object.assign(g, before);
  }
});
