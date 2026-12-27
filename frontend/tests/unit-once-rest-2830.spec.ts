import { expect, test } from '@playwright/test';
import { askOnce } from '../src/api/ask-once';
import { ApiError } from '../src/api/client';
import { leavesNoGlobals } from './helpers/page-globals';

// ONCE-REST-2830: which presses carry the id of the one before (node only).
//   npx playwright test -c playwright.unit.config.ts tests/unit-once-rest-2830.spec.ts

const answer = (status: number, code = 'x') => new ApiError(status, { code, user_message: '', retryable: false, correlation_id: '', details: {} });

/** The ids that went out, press by press; `ends[i]` is how press i ended (null: answered). */
async function ids(ends: unknown[], bodies: { note: string }[] = []): Promise<string[]> {
  const out: string[] = [];
  const press = askOnce((body: { note: string; request_id: string }) => {
    out.push(body.request_id);
    const end = ends[out.length - 1];
    return end ? Promise.reject(end) : Promise.resolve('done');
  });
  for (let i = 0; i < ends.length; i++) await press(bodies[i] ?? { note: 'a' }).catch(() => undefined);
  return out;
}

test('no answer: the next press is the same request', async () => {
  for (const lost of [new TypeError('Failed to fetch'), answer(502), answer(504)]) {
    const [a, b, c] = await ids([lost, null, null]);
    expect(b, String(lost)).toBe(a);
    expect(c, 'answered: a new press is a new request').not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9-]{16,64}$/);
  }
});

test('still running: the same request is asked about until its answer comes', async () => {
  const out: string[] = [];
  const press = askOnce((body: { request_id: string }) => (out.push(body.request_id) < 4 ? Promise.reject(answer(409, 'backup_running')) : Promise.resolve('done')), 0);
  expect(await press({})).toBe('done');
  expect(out).toHaveLength(4);
  expect(new Set(out).size).toBe(1);
});

test('a refusal is an answer, and a changed request is another one', async () => {
  const [a, b] = await ids([answer(422), null]);
  expect(b).not.toBe(a);
  const [c, d] = await ids([new TypeError('Failed to fetch'), null], [{ note: 'a' }, { note: 'b' }]);
  expect(d).not.toBe(c);
});

test('the three requests of the screens go out with the id, and a second press while the first is out has the same one', async () => {
  const was = { fetch: globalThis.fetch, document: Object.getOwnPropertyDescriptor(globalThis, 'document') };
  const out: { url: string; body: Record<string, unknown> }[] = [];
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { baseURI: 'http://localhost/' } });
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    out.push({ url: String(url), body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    await new Promise((go) => setTimeout(go, 20));
    return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const { createBackup } = await import('../src/api/backup');
    const { sendReport, sendReportLink } = await import('../src/api/temperature');
    for (const press of [() => createBackup({ note: 'a' }), () => sendReport({ units: ['u1'], range: '24h', lang: 'he', recipients: [] }), () => sendReportLink('l1')]) {
      out.length = 0;
      await Promise.all([press(), press()]);
      expect(out).toHaveLength(2);
      expect(String(out[0]?.body.request_id), out[0]?.url).toMatch(/^[A-Za-z0-9-]{16,64}$/);
      expect(out[1]?.body.request_id, out[0]?.url).toBe(out[0]?.body.request_id);
    }
  } finally {
    globalThis.fetch = was.fetch;
    if (was.document) Object.defineProperty(globalThis, 'document', was.document);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

leavesNoGlobals();
