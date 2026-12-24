import { test, expect } from '@playwright/test';
import { del, get, inflightGetCount } from '../src/api/client';
import { leavesNoGlobals } from './helpers/page-globals';

// GATE-FLAKES-2720: plain GETs of one address that are in flight together share one request (PERF-HOME-DEVICES-2342) - but a GET asked
// after a write went out never joins a read sent before that write: that read may predate the write. evidence-mfa-screens-2510 flickered
// in the 2.70 full run: the step-up confirmation re-read the security overview (GET auth/device-keys) just before the revoke was re-sent,
// the phone keys' own reload after the revoke joined that older read, and the revoked key stayed listed.
// Node only: `fetch` is a fake whose answers the test releases by hand; the "server" reads its state when a request ARRIVES.
//   npx playwright test -c playwright.unit.config.ts tests/unit-api-shared-get-2720.spec.ts

interface Sent {
  method: string;
  path: string;
  release: () => void;
}

function server() {
  const sent: Sent[] = [];
  let keys = 2; // what GET auth/device-keys lists
  const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = new URL(String(input)).pathname.replace(/^\/api\/v1\//, '');
    if (method === 'DELETE') keys -= 1;
    const body = method === 'GET' ? JSON.stringify({ keys }) : '';
    return new Promise((resolve) => {
      sent.push({ method, path, release: () => resolve(new Response(body || null, { status: body ? 200 : 204, headers: { 'Content-Type': 'application/json' } })) });
    });
  };
  return { sent, fetch };
}

const g = globalThis as unknown as { fetch: typeof fetch; document?: { baseURI: string } };
let saved: { fetch: typeof fetch; document?: { baseURI: string } };

test.beforeEach(() => {
  saved = { fetch: g.fetch, document: g.document };
  g.document = { baseURI: 'http://arx.test/' };
});
test.afterEach(() => {
  g.fetch = saved.fetch;
  if (saved.document) g.document = saved.document;
  else delete g.document;
});

test('two reads of one address in flight together still share one request', async () => {
  const s = server();
  g.fetch = s.fetch as typeof fetch;
  const a = get<{ keys: number }>('auth/device-keys');
  const b = get<{ keys: number }>('auth/device-keys');
  expect(s.sent.map((x) => `${x.method} ${x.path}`)).toEqual(['GET auth/device-keys']);
  s.sent[0].release();
  expect(await a).toEqual({ keys: 2 });
  expect(await b).toEqual({ keys: 2 });
  expect(inflightGetCount()).toBe(0);
});

test('a read asked after a write went out never joins a read sent before it', async () => {
  const s = server();
  g.fetch = s.fetch as typeof fetch;
  const before = get<{ keys: number }>('auth/device-keys'); // still open while the write goes out and is answered
  const write = del('auth/device-keys/dk1');
  s.sent[1].release();
  await write;
  const after = get<{ keys: number }>('auth/device-keys');
  const again = get<{ keys: number }>('auth/device-keys'); // asked with no write since `after`: shares it
  expect(s.sent.map((x) => `${x.method} ${x.path}`)).toEqual(['GET auth/device-keys', 'DELETE auth/device-keys/dk1', 'GET auth/device-keys']);
  s.sent[2].release(); // the newer read is answered first; the older one's end must not drop the newer from the shared slot early
  expect(await after).toEqual({ keys: 1 });
  expect(await again).toEqual({ keys: 1 });
  s.sent[0].release();
  expect(await before).toEqual({ keys: 2 }); // what it read when it arrived: only its own callers get it
  expect(inflightGetCount()).toBe(0);
});

test('the older read ending first leaves the newer one shared', async () => {
  const s = server();
  g.fetch = s.fetch as typeof fetch;
  const before = get<{ keys: number }>('auth/device-keys');
  const write = del('auth/device-keys/dk1');
  s.sent[1].release();
  await write;
  const after = get<{ keys: number }>('auth/device-keys');
  s.sent[0].release();
  expect(await before).toEqual({ keys: 2 });
  const joined = get<{ keys: number }>('auth/device-keys'); // the newer read is still open: this one joins it, no third request
  expect(s.sent.filter((x) => x.method === 'GET')).toHaveLength(2);
  s.sent[2].release();
  expect(await after).toEqual({ keys: 1 });
  expect(await joined).toEqual({ keys: 1 });
  expect(inflightGetCount()).toBe(0);
});

leavesNoGlobals();
