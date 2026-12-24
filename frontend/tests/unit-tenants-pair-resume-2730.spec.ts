import { test, expect } from '@playwright/test';
import { instantDayTime, pairingHeldUntil } from '../src/tenants/residents-logic';
import { resumePairing } from '../src/tenants/residents-api';
import { leavesNoGlobals } from './helpers/page-globals';

// TENANTS-GATE-PAIR-RESUME-2730: the resident card's "resume pairing" key - when it shows, the end time it names, and the call it
// makes (the existing POST /tenants/cards/{id}/pairing/resume, `tenants.manage`). Node only, a stubbed fetch; invented ids only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-pair-resume-2730.spec.ts

const NOW = Date.parse('2026-12-19T10:00:00Z');

test('the key shows only while the number\'s new pairings are held, and only for the management', () => {
  const held = { pairing_blocked_until: '2026-12-20T08:30:00Z' };
  expect(pairingHeldUntil(held, true, NOW)).toBe('2026-12-20T08:30:00Z');
  expect(pairingHeldUntil(held, false, NOW)).toBeNull(); // no tenants.manage on the building: no key
  expect(pairingHeldUntil({ pairing_blocked_until: null }, true, NOW)).toBeNull(); // nothing held: no key
  expect(pairingHeldUntil({}, true, NOW)).toBeNull(); // the server leaves the field out for a caller who does not manage the card
  expect(pairingHeldUntil({ pairing_blocked_until: '2026-12-19T09:59:59Z' }, true, NOW)).toBeNull(); // already over
  expect(pairingHeldUntil({ pairing_blocked_until: 'not a time' }, true, NOW)).toBeNull();
});

test('the end of the hold as the local day and time', () => {
  expect(instantDayTime('2026-12-20T08:30:00Z')).toBe('20.12 10:30'); // Asia/Jerusalem (the specs' zone)
  expect(instantDayTime('2026-12-19T22:05:00Z')).toBe('20.12 00:05'); // already the next day there
  expect(instantDayTime('nope')).toBe('');
  expect(instantDayTime(null)).toBe('');
});

test('the key calls the existing resume route once and returns the number\'s pairing state', async () => {
  const g = globalThis as Record<string, unknown>;
  const orig = { fetch: globalThis.fetch, window: g.window, document: g.document };
  const calls: { path: string; method: string }[] = [];
  g.window = { dispatchEvent: () => true };
  g.document = { baseURI: 'http://h/app/' };
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ path: new URL(String(url)).pathname.replace(/^.*\/api\/v1\//, ''), method: init?.method ?? 'GET' });
    const body = { card_id: 'c-1', devices: [], pairing: { paused: false, paused_until: null, attempts_today: 0, last_attempt_at: null } };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const r = await resumePairing('c-1');
    expect(calls).toEqual([{ path: 'tenants/cards/c-1/pairing/resume', method: 'POST' }]);
    expect(r.pairing.paused).toBe(false);
    await resumePairing('a/b');
    expect(calls[1].path).toBe('tenants/cards/a%2Fb/pairing/resume'); // the id stays one segment
  } finally {
    globalThis.fetch = orig.fetch;
    for (const k of ['window', 'document'] as const) {
      if (orig[k] === undefined) delete g[k];
      else g[k] = orig[k];
    }
  }
});

leavesNoGlobals();
