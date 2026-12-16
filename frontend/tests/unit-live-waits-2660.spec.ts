import { test, expect } from '@playwright/test';
import { FAST_TRIES, LiveWaits, RETRY_MAX_MS, WAKE_GAP_MS, clearWhenSeen, liveWaits, patientDelayMs, retryDelayMs } from '../src/api/live-waits';
import { videoService } from '../src/api/video-service';
import { KIOSK_START_GAP_MS } from '../src/screens/wall-paging';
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

test.describe('the independent review of 15.12', () => {
  const WHOLE = 20_000; // the player's bound for a first picture (sw-live-player MSE_TIMEOUT_MS)
  /** a visit of a 15 s page: the tile starts 0.4 s late, the server accepts at once, the page turns */
  const VISIT = 14_580;

  test('1. a try that a page turn cut off is not a whole silent one: the cut time adds up, one silent try per whole try of it', () => {
    const { t, w } = watch();
    const per: number[] = [];
    for (let visit = 0; visit < 6; visit++) {
      t.now += 30_000; // the kiosk shows the other page in between
      per.push(w.cut('a', VISIT, WHOLE, 'x'));
    }
    // a camera that says nothing on a page of 15 s is still found silent, at about three visits in four; the waits are the first ones
    expect(per).toEqual([0, 3000, 6000, 0, 12000, 24000]);
    expect(w.get('a')!.fails).toBe(4);
    // before: every cut try of 8 s and more was a silent try - six visits without a picture were already the long wait
    expect(patientDelayMs(5)).toBeGreaterThan(RETRY_MAX_MS);
    expect(w.get('a')!.delay).toBeLessThanOrEqual(RETRY_MAX_MS);
  });

  test('1. a cut try is one silent try at most; nothing is counted without accepted time or a bound; the camera that plays starts afresh', () => {
    const { t, w } = watch();
    expect(w.cut('a', 50_000, WHOLE, 'x')).toBe(3000);
    t.now += w.left('a'); // WALL-MORE-2670 (finding 5): the next try comes after the wait, as a tile makes it
    expect(w.cut('a', 1, WHOLE, 'x')).toBe(6000); // what was left over (less than a whole try) carries
    expect(w.get('a')!.fails).toBe(2);
    expect([w.cut('b', 0, WHOLE, 'x'), w.cut('b', -5, WHOLE, 'x'), w.cut('b', 5000, 0, 'x'), w.get('b')]).toEqual([0, 0, 0, undefined]);
    w.cut('c', 15_000, WHOLE, 'x');
    w.played('c');
    expect(w.cut('c', 15_000, WHOLE, 'x')).toBe(0); // the 15 s before the picture are forgotten
    w.clear(['c']);
    expect(w.cut('c', 15_000, WHOLE, 'x')).toBe(0);
    w.clear();
    expect(w.cut('c', 15_000, WHOLE, 'x')).toBe(0);
  });

  test('2. players woken together are spread WAKE_GAP_MS apart, as the kiosk starts a page; one camera\'s two tiles too', () => {
    expect(WAKE_GAP_MS).toBe(KIOSK_START_GAP_MS);
    const { t, w } = watch();
    for (const id of ['a', 'b', 'c']) tries(w, t, id, 7);
    const woken: [string, number][] = [];
    const offs = ['a', 'b', 'b', 'c'].map((id) => w.onWake(id, (after) => woken.push([id, after])));
    w.clear();
    expect(woken).toEqual([['a', 0], ['b', 400], ['b', 800], ['c', 1200]]);
    // a camera that plays after a long silence (its tiles wait no more): the others, spread
    woken.length = 0;
    for (const id of ['a', 'b', 'c']) tries(w, t, id, 7);
    offs[1]();
    offs[2]();
    w.played('b');
    expect(woken).toEqual([['a', 0], ['c', 400]]);
    // only the cameras named
    woken.length = 0;
    w.clear(['c', 'a']);
    expect(woken).toEqual([['c', 0], ['a', 400]]);
  });

  test('3. the page seen again or the network back asks every camera again; a page that is hidden does not', () => {
    const { t, w } = watch();
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
    const off = clearWhenSeen(w, win, doc);
    tries(w, t, 'a', 8);
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(w.get('a')!.fails).toBe(8);
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(w.get('a')).toBeUndefined();
    tries(w, t, 'a', 8);
    win.dispatchEvent(new Event('online'));
    expect(w.get('a')).toBeUndefined();
    off();
    tries(w, t, 'a', 8);
    win.dispatchEvent(new Event('online'));
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(w.get('a')!.fails).toBe(8);
  });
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

// WALL-MORE-2670 (docs/changes/WALL-MORE-2670.md): the review of 15.12, findings 5 and 6, written before the fix.
test.describe('the review of 15.12, the later findings', () => {
  test('5. two tiles of one camera: a silent try while the wait another tile set still runs adds nothing, the tile waits for its rest', () => {
    const { t, w } = watch();
    tries(w, t, 'a', 5);
    t.now += w.left('a');
    // the camera wall's focus tile and the same camera in the grid fail together: one try of the camera, not two
    expect(w.silent('a', 'x')).toBe(60_000);
    t.now += 1500;
    expect(w.silent('a', 'x')).toBe(58_500);
    expect(w.get('a')).toMatchObject({ fails: 6, delay: 60_000 });
    // round after round, two tiles reach the 5-minute wait after as many rounds as one tile does (eight), not after four
    const two = watch();
    const rounds: number[] = [];
    for (let round = 0; round < 8; round++) {
      two.t.now += two.w.left('b');
      rounds.push(two.w.silent('b', 'x'));
      two.w.silent('b', 'x'); // the second tile, a moment later in the same round
    }
    expect(rounds).toEqual([3000, 6000, 12_000, 24_000, 30_000, 60_000, 120_000, 300_000]);
    expect(two.w.get('b')!.fails).toBe(8);
    // what ends a wait early still ends it for both: the next silent try counts again
    two.w.played('b');
    expect(two.w.silent('b', 'x')).toBe(3000);
  });

  test('6. the shared watch reset (a test helper) keeps the waits\' own listener: the video service back still asks every camera', () => {
    videoService.reset();
    liveWaits.silent('reset-a', 'x');
    videoService.markDown();
    (videoService as unknown as { apply(s: string): void }).apply('reachable');
    expect(liveWaits.get('reset-a')).toBeUndefined();
    videoService.reset();
  });
});
