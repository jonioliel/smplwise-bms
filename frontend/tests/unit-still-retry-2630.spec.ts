import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { STILL_RETRY_CAP_MS, STILL_RETRY_MAX, idFraction, isBusyAnswer, retryAfterSeconds, stillRetryDue, stillRetryMs, stillTickIds } from '../src/components/still-retry';

// CAMWALL-REDESIGN-2630 step 4 (the plan's performance item): the pure rules of "a busy recorder's still is asked again, with a growing
// wait, only by a tile on screen" (components/still-retry.ts) and of "the wall refreshes the stills of the tiles on screen only".
// No browser page: the module runs in Node.
//   npx playwright test tests/unit-still-retry-2630.spec.ts --project=desktop

const src = (rel: string) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

test('a busy answer is 503 / 429 WITH Retry-After; every other failure is not retried', () => {
  expect(isBusyAnswer(503, '2')).toBe(true);
  expect(isBusyAnswer(429, '10')).toBe(true);
  expect(isBusyAnswer(503, null)).toBe(false); // the recorder refused / is down: a real failure
  expect(isBusyAnswer(503, '')).toBe(false);
  expect(isBusyAnswer(503, 'soon')).toBe(false);
  for (const status of [200, 401, 403, 404, 500, 502, 504]) expect(isBusyAnswer(status, '2'), String(status)).toBe(false);
  expect([retryAfterSeconds('2'), retryAfterSeconds(' 7 '), retryAfterSeconds('0'), retryAfterSeconds('-1'), retryAfterSeconds(undefined)]).toEqual([2, 7, 0, null, null]);
});

test('the wait starts at the server\'s Retry-After, doubles each try, is capped, and is spread by the tile\'s id', () => {
  const zero = 'cam-zero';
  const f = idFraction(zero);
  expect(f).toBeGreaterThanOrEqual(0);
  expect(f).toBeLessThan(1);
  expect(idFraction(zero)).toBe(f); // stable
  const base = (attempt: number, after: number | null) => stillRetryMs(attempt, after, zero) / (1 + f / 4);
  expect(Math.round(base(0, 2))).toBe(2000);
  expect(Math.round(base(1, 2))).toBe(4000);
  expect(Math.round(base(2, 2))).toBe(8000);
  expect(Math.round(base(3, 2))).toBe(16000);
  expect(Math.round(base(4, 2))).toBe(STILL_RETRY_CAP_MS);
  expect(Math.round(base(40, 2))).toBe(STILL_RETRY_CAP_MS);
  expect(Math.round(base(0, null))).toBe(2000); // unknown: 2 s, the server's own value
  expect(Math.round(base(0, 0))).toBe(1000); // never a tight loop
  expect(Math.round(base(0, 600))).toBe(STILL_RETRY_CAP_MS);
  // 100 tiles of one wall do not ask again in the same instant: the waits cover a range up to a quarter over the base
  const waits = Array.from({ length: 100 }, (_, i) => stillRetryMs(0, 2, `c${i + 1}`));
  expect(Math.min(...waits)).toBeGreaterThanOrEqual(2000);
  expect(Math.max(...waits)).toBeLessThanOrEqual(2500);
  expect(new Set(waits).size).toBeGreaterThan(40);
});

test('only a tile on screen in a visible tab asks again, a limited number of times, and never after a real refusal', () => {
  const s = { attempt: 0, hidden: false, onScreen: true, dead: false };
  expect(stillRetryDue(s)).toBe(true);
  expect(stillRetryDue({ ...s, onScreen: false })).toBe(false);
  expect(stillRetryDue({ ...s, hidden: true })).toBe(false);
  expect(stillRetryDue({ ...s, dead: true })).toBe(false);
  expect(stillRetryDue({ ...s, attempt: STILL_RETRY_MAX - 1 })).toBe(true);
  expect(stillRetryDue({ ...s, attempt: STILL_RETRY_MAX })).toBe(false);
  // the whole of one picture's retries is bounded: 2 + 4 + 8 + 16 s (+ a quarter at most)
  const total = Array.from({ length: STILL_RETRY_MAX }, (_, i) => stillRetryMs(i, 2, 'c1')).reduce((a, b) => a + b, 0);
  expect(total).toBeLessThanOrEqual(30_000 * 1.25);
});

test('the wall refreshes the stills of the tiles on screen; without an observer, of the whole page', () => {
  const page = ['a', 'b', 'c', 'd'];
  expect(stillTickIds(page, new Set(['b', 'd', 'zz']), true)).toEqual(['b', 'd']);
  expect(stillTickIds(page, new Set(), true)).toEqual([]);
  expect(stillTickIds(page, new Set(), false)).toEqual(page);
});

test('the wiring: the wall ticks only what is on screen, the tile retries from its error handler and stops when it leaves', () => {
  const wall = src('screens/live-wall.ts');
  expect(wall).toContain("this.stills.tick(stillTickIds(this.pageIds, this.inView, typeof IntersectionObserver !== 'undefined'))");
  const tile = src('components/sw-camera-tile.ts');
  expect(tile).toContain('@error=${this.onPosterError} @load=${this.onPosterLoad}');
  expect(tile).toMatch(/disconnectedCallback\(\) \{[^}]*this\.stopRetry\(\);/s);
  expect(tile).toMatch(/if \(changed\.has\('poster'\)\) this\.stopRetry\(\);/);
  expect(tile).toMatch(/if \(isBusyAnswer\(r\.status, after\)\) this\.scheduleRetry\(url, retryAfterSeconds\(after\)\);\s*else this\.retryDead = true;/);
});
