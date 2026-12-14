import { test, expect } from '@playwright/test';
import { FAST_TRIES, LiveWaits, RETRY_MAX_MS, liveWaits, patientDelayMs, retryDelayMs } from '../src/api/live-waits';
import { videoService } from '../src/api/video-service';
import { backOnline } from '../src/screens/wall-refresh';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md): how long a wall waits before it asks again for a silent camera. Node only, the
// time passed in. The walls themselves: tests/evidence-wall-retry-2660.spec.ts.

const watch = () => {
  const t = { now: 0 };
  return { t, w: new LiveWaits(() => t.now) };
};
/** `n` silent tries one after the other, each as soon as the wait before it is over */
const tries = (w: LiveWaits, t: { now: number }, id: string, n: number): number[] =>
  Array.from({ length: n }, () => {
    t.now += w.left(id);
    return w.silent(id, 'x');
  });

test('the first waits are every player\'s; a wall tile then waits 1, 2 and 5 minutes', () => {
  expect([0, 1, 2, 3, 4, 5, 9].map(retryDelayMs)).toEqual([3000, 6000, 12000, 24000, 30000, 30000, 30000]);
  expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 500].map(patientDelayMs)).toEqual([3000, 6000, 12000, 24000, 30000, 60000, 120000, 300000, 300000, 300000]);
  expect(patientDelayMs(FAST_TRIES - 1)).toBe(RETRY_MAX_MS);
});

test('a dead camera costs a wall 12 tries an hour, not 120', () => {
  const { t, w } = watch();
  let n = 0;
  const day = 24 * 3_600_000;
  while (t.now < day) {
    t.now += w.silent('a', 'x');
    n += 1;
  }
  expect(n).toBeLessThanOrEqual(24 * 12 + 8);
});

test('the wait is the camera\'s: it goes on over a page turn, and no other camera waits for it', () => {
  const { t, w } = watch();
  tries(w, t, 'a', 6);
  expect(w.get('a')).toMatchObject({ fails: 6, delay: 60000, message: 'x' });
  t.now += 15000;
  expect([w.left('a'), w.left('b')]).toEqual([45000, 0]);
  t.now += 44990;
  expect(w.left('a')).toBe(0); // a timer may fire a few ms early
});

test('cleared (the camera is online again, a person asked): asked at once, from the first wait again; a waiting player is told once', () => {
  const { t, w } = watch();
  tries(w, t, 'a', 8);
  tries(w, t, 'b', 2);
  const woken: string[] = [];
  const off = w.onWake('a', () => woken.push('a'));
  w.onWake('b', () => woken.push('b'));
  w.clear(['a', 'nobody']);
  expect([woken, w.left('a'), w.silent('a', 'x')]).toEqual([['a'], 0, 3000]);
  off();
  w.clear();
  expect(woken).toEqual(['a', 'b']);
  expect([w.get('a'), w.get('b')]).toEqual([undefined, undefined]);
});

test('a camera that plays is forgotten; after a long silence the others are asked once too, and their count stays', () => {
  const { t, w } = watch();
  tries(w, t, 'a', 7);
  tries(w, t, 'b', 9);
  const woken: string[] = [];
  w.onWake('b', () => woken.push('b'));
  w.played('a');
  expect([woken, w.get('a'), w.left('b'), w.get('b')!.fails]).toEqual([['b'], undefined, 0, 9]);
  expect(w.silent('b', 'x')).toBe(300000); // still dead: the long wait at once
  // a stream that drops now and then says nothing about the others
  tries(w, t, 'c', 2);
  w.played('c');
  expect([woken.length, w.left('b') > 0]).toEqual([1, true]);
  w.played('never failed');
  expect(woken.length).toBe(1);
});

test('the video service is back: every camera is asked at once', () => {
  liveWaits.silent('a', 'x');
  videoService.markDown();
  expect(liveWaits.left('a')).toBeGreaterThan(0);
  (videoService as unknown as { apply(s: string): void }).apply('reachable');
  expect(liveWaits.left('a')).toBe(0);
  expect(liveWaits.get('a')).toBeUndefined();
});

test('the cameras a read of the list shows online again', () => {
  const cam = (id: string, status: string) => ({ id, status });
  expect(backOnline([cam('a', 'online'), cam('b', 'offline'), cam('c', 'unknown')], [cam('a', 'online'), cam('b', 'online'), cam('c', 'offline'), cam('d', 'online')])).toEqual(['b', 'd']);
  expect(backOnline(null, [cam('a', 'online')])).toEqual(['a']);
});
