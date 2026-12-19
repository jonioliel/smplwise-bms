import { test, expect } from '@playwright/test';
import { joinCodeHeldUntil } from '../src/tenants/residents-logic';
import { makeJoinCode } from '../src/tenants/residents-api';
import { en } from '../src/i18n/lang/en/i18n/msg/tenants-residents';

// GATE-JOIN-CODE-EDGES: the system administrator is told when the number of a join code is on hold - the join-code answer's
// `held_until` (UTC; the same time as the card's `pairing_blocked_until`) and the card's sentence beside the code. Node only, a stubbed
// fetch; invented ids only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-gate-join-code-edges.spec.ts

const NOW = Date.parse('2026-12-19T10:00:00Z');
// the card's hold row just below names until when ("מושהה עד D.M HH:MM"); the sentence says what the code and the resident do
const HELD_TEXT = 'הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.';

test('the card names the hold beside a new code only while the answer says the number is held', () => {
  const answer = { code: '482913', minutes: 30, expires_at: '2026-12-19T10:30:00Z' };
  expect(joinCodeHeldUntil({ ...answer, held_until: '2026-12-20T08:30:00Z' }, NOW)).toBe('2026-12-20T08:30:00Z');
  expect(joinCodeHeldUntil({ ...answer, held_until: null }, NOW)).toBeNull(); // nothing held
  const older: { held_until?: string | null } = {};
  expect(joinCodeHeldUntil(older, NOW)).toBeNull(); // an older server leaves the field out
  expect(joinCodeHeldUntil({ ...answer, held_until: '2026-12-19T09:59:59Z' }, NOW)).toBeNull(); // already over
  expect(joinCodeHeldUntil({ ...answer, held_until: 'not a time' }, NOW)).toBeNull();
});

test('the sentence has its English', () => {
  const english = (en as Record<string, string>)[HELD_TEXT];
  expect(english).toBe('The code gets past the pause: the resident starts again on the page and types it.');
  expect(english.match(/\{\w+\}/g)).toBeNull();
});

test('the join-code call is the existing route, once, and passes the hold through', async () => {
  const g = globalThis as Record<string, unknown>;
  const orig = { fetch: globalThis.fetch, window: g.window, document: g.document };
  const calls: { path: string; method: string }[] = [];
  g.window = { dispatchEvent: () => true };
  g.document = { baseURI: 'http://h/app/' };
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ path: new URL(String(url)).pathname.replace(/^.*\/api\/v1\//, ''), method: init?.method ?? 'GET' });
    const body = { code: '482913', minutes: 30, expires_at: '2026-12-19T10:30:00Z', held_until: '2026-12-20T08:30:00Z' };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const r = await makeJoinCode('c-1');
    expect(calls).toEqual([{ path: 'tenants/cards/c-1/join-code', method: 'POST' }]);
    expect(r.held_until).toBe('2026-12-20T08:30:00Z');
  } finally {
    globalThis.fetch = orig.fetch;
    for (const k of ['window', 'document'] as const) {
      if (orig[k] === undefined) delete g[k];
      else g[k] = orig[k];
    }
  }
});
