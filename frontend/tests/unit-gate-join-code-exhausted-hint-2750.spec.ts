import { test, expect } from '@playwright/test';
import { joinCodeSpent, NO_PAIRING } from '../src/tenants/residents-logic';
import { deviceSource } from '../src/tenants/residents-api';
import { en } from '../src/i18n/lang/en/i18n/msg/tenants-residents';
import { leavesNoGlobals } from './helpers/page-globals';

// GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the resident card tells the system administrator that the tries of the number's join code are
// spent (the review of GATE-JOIN-CODE-EDGES, L2-2, owner answer 3a) - the devices view's closed reason `pairing.join_code = "spent"`,
// read through the existing device source; the card's text and its English. Node only, a stubbed fetch; invented ids only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-gate-join-code-exhausted-hint-2750.spec.ts

const SPENT_TEXT = 'הניסיונות נוצלו, צרו קוד חדש';

test('only the closed reason "spent" counts as spent', () => {
  expect(joinCodeSpent({ join_code: 'spent' })).toBe(true);
  expect(joinCodeSpent({ join_code: null })).toBe(false);
  expect(joinCodeSpent({})).toBe(false); // an older server leaves the field out
  expect(joinCodeSpent(null)).toBe(false);
  expect(joinCodeSpent({ join_code: 'live' } as unknown as { join_code: 'spent' })).toBe(false); // a reason this screen does not know
  expect(NO_PAIRING.join_code ?? null).toBeNull();
});

test('the card\'s text has its English, without a place for a value', () => {
  const english = (en as Record<string, string>)[SPENT_TEXT];
  expect(english).toBe('Tries used up, make a new code');
  expect(english.match(/\{\w+\}/g)).toBeNull();
});

test('the devices view passes the reason through, from the existing route, once', async () => {
  const g = globalThis as Record<string, unknown>;
  const orig = { fetch: globalThis.fetch, window: g.window, document: g.document };
  const calls: { path: string; method: string }[] = [];
  g.window = { dispatchEvent: () => true };
  g.document = { baseURI: 'http://h/app/' };
  let reason: string | null | undefined = 'spent';
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ path: new URL(String(url)).pathname.replace(/^.*\/api\/v1\//, ''), method: init?.method ?? 'GET' });
    const pairing: Record<string, unknown> = { paused: true, paused_until: '2026-12-20T08:30:00Z', attempts_today: 4, last_attempt_at: null };
    if (reason !== undefined) pairing.join_code = reason;
    return new Response(JSON.stringify({ card_id: 'c-1', devices: [], pairing }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const v = await deviceSource().view('c-1');
    expect(calls).toEqual([{ path: 'tenants/cards/c-1/devices', method: 'GET' }]);
    expect(joinCodeSpent(v.pairing)).toBe(true);
    reason = undefined; // an older server: no field, not spent
    expect(joinCodeSpent((await deviceSource().view('c-1')).pairing)).toBe(false);
  } finally {
    globalThis.fetch = orig.fetch;
    for (const k of ['window', 'document'] as const) {
      if (orig[k] === undefined) delete g[k];
      else g[k] = orig[k];
    }
  }
});

leavesNoGlobals();
