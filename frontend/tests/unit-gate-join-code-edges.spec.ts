import { test, expect } from '@playwright/test';
import { joinCodeHeldUntil } from '../src/tenants/residents-logic';
import { makeJoinCode } from '../src/tenants/residents-api';
import { en } from '../src/i18n/lang/en/i18n/msg/tenants-residents';
import { leavesNoGlobals } from './helpers/page-globals';

// GATE-JOIN-CODE-EDGES: the system administrator is told when the number of a join code is on hold - the join-code dialog's sentence
// (until when, the code gets past the pause, the resident starts over) and the answer's `held_until` (UTC; the same time as the card's
// `pairing_blocked_until`), which makes a card read before the hold show it. Node only, a stubbed fetch; invented ids only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-gate-join-code-edges.spec.ts

const NOW = Date.parse('2026-12-19T10:00:00Z');
const HELD_TEXT = 'הצימוד של המספר מושהה עד {time}. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.';

test('the answer\'s hold counts only while it is not over', () => {
  const answer = { code: '482913', minutes: 30, expires_at: '2026-12-19T10:30:00Z' };
  expect(joinCodeHeldUntil({ ...answer, held_until: '2026-12-20T08:30:00Z' }, NOW)).toBe('2026-12-20T08:30:00Z');
  expect(joinCodeHeldUntil({ ...answer, held_until: null }, NOW)).toBeNull(); // nothing held
  const older: { held_until?: string | null } = {};
  expect(joinCodeHeldUntil(older, NOW)).toBeNull(); // an older server leaves the field out
  expect(joinCodeHeldUntil({ ...answer, held_until: '2026-12-19T09:59:59Z' }, NOW)).toBeNull(); // already over
  expect(joinCodeHeldUntil({ ...answer, held_until: 'not a time' }, NOW)).toBeNull();
});

test('the dialog\'s sentence has its English, with the same place for the time', () => {
  const english = (en as Record<string, string>)[HELD_TEXT];
  expect(english).toBe('Pairing for this number is paused until {time}. The code gets past the pause: the resident starts over on the page and types it.');
  expect(english.match(/\{\w+\}/g)).toEqual(['{time}']);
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

leavesNoGlobals();
