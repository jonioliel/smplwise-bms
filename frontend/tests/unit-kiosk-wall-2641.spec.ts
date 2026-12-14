import { test, expect } from '@playwright/test';
import { DECODE_STARVED_AFTER, NOT_SEEN, seenStep, type DecodeHealth, type DecodeSeen } from '../src/api/video-policy';
import { AFRESH_MAX_MS, AFRESH_MS, DecodeShortage, RECOVER_MAX_MS, RECOVER_MS, SHED_MIN_LIVE, SHED_SETTLE_MS, type ShortageStep, type TurnSeen } from '../src/screens/wall-paging';

// KIOSK-WALL-2641: the camera wall's answer to a device that cannot decode its page (WALL-PERF-2640, `DecodeShortage`) on the displays
// nobody operates - the kiosk wall and the wall display. Two things are different there: the page turns by itself, often before a tile
// has been watched long enough to say `starved` (20 s of playing; a page may stay 15), and nobody presses "try all again" for weeks.
// Node only: the pure decisions with the time passed in. The screens themselves: tests/evidence-kiosk-wall-2641.spec.ts.

const ids = (n: number, from = 1) => Array.from({ length: n }, (_, i) => `c${from + i}`);
const seenAll = (cams: string[], run: number, share: number | null = run ? 0.2 : 1) => new Map<string, TurnSeen>(cams.map((id) => [id, { run, share }]));
const round = (s: DecodeShortage, who: string[], live: string[], now: number, share: number | null = null): ShortageStep[] =>
  who.map((id) => s.report(id, new Set(live), now, share)).filter((r) => r != null);

test.describe('seenStep: what a connection has seen so far', () => {
  const run = (samples: [DecodeHealth, number | null][]): DecodeSeen => samples.reduce((prev, [h, share]) => seenStep(prev, h, share), NOT_SEEN);
  test('starved samples in a row are counted on (the player itself starts over after every third); any other starts again', () => {
    expect(run([['starved', 0.2], ['starved', 0.2], ['starved', 0.3], ['starved', 0.25]])).toEqual({ judged: true, run: 4, share: 0.25, hold: false });
    expect(run([['starved', 0.2], ['starved', 0.2], ['ok', 1]])).toEqual({ judged: true, run: 0, share: 1, hold: false });
  });
  test('the first sample has nothing to compare with: not judged; a stream that barely arrives is judged and is not starved', () => {
    expect(run([['unknown', null]]).judged).toBe(false);
    expect(run([['unknown', null], ['unknown', 0.9]])).toEqual({ judged: true, run: 0, share: 0.9, hold: false });
  });
  test('a lossy sample starts again and spoils the one after it, as for the player itself (M4)', () => {
    expect(run([['starved', 0.2], ['loss', 0.2], ['starved', 0.2]])).toMatchObject({ judged: true, run: 0 });
    expect(run([['starved', 0.2], ['loss', 0.2], ['starved', 0.2], ['starved', 0.2]])).toMatchObject({ judged: true, run: 1 });
  });
});

test.describe('turn: a page that leaves before its tiles could say anything', () => {
  test('15 s a page, one starved sample a tile: three pages in a row are the same proof - the plain look, then fewer tiles', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const steps: ShortageStep[] = [];
    let now = 0;
    for (let page = 0; page < 6; page++) {
      now += 15000;
      const live = ids(12, page * 12 + 1).slice(0, s.ceiling ?? 12);
      steps.push(s.turn(seenAll(live, 1), new Set(live), now));
    }
    expect(DECODE_STARVED_AFTER).toBe(3);
    expect(steps).toEqual([null, null, 'lean', null, null, 'shed']);
    expect([s.lean, s.ceiling]).toEqual([true, 8]); // and it holds for every page: the device's, not one page's
  });
  test('30 s a page: the tiles have four starved samples each - one page is enough', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const live = ids(6);
    expect(s.turn(seenAll(live, 4), new Set(live), 30000)).toBe('lean');
    expect(s.turn(seenAll(live, 4), new Set(live), 60000)).toBe('shed');
    expect(s.ceiling).toBe(SHED_MIN_LIVE);
    expect(s.turn(seenAll(ids(4), 4), new Set(ids(4)), 90000)).toBeNull(); // the floor
    expect(s.ceiling).toBe(SHED_MIN_LIVE);
  });
  test('wall-wide only: five starved of twelve say nothing about the device, whatever the number of pages', () => {
    const s = new DecodeShortage(AFRESH_MS);
    for (let page = 1; page < 40; page++) {
      const live = ids(12);
      expect(s.turn(new Map([...seenAll(live, 0), ...seenAll(live.slice(0, 5), 3)]), new Set(live), page * 30000)).toBeNull();
    }
    expect(s.active).toBe(false);
  });
  test('a page that was fine starts the count again; a smaller page (the last of the rotation) does not', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const big = ids(12);
    const small = ids(3, 13);
    expect(s.turn(seenAll(big, 1), new Set(big), 15000)).toBeNull();
    expect(s.turn(seenAll(small, 0), new Set(small), 30000)).toBeNull(); // three tiles decode: no news about twelve
    expect(s.turn(seenAll(big, 1), new Set(big), 45000)).toBeNull();
    expect(s.turn(seenAll(small, 0), new Set(small), 60000)).toBeNull();
    expect(s.turn(seenAll(big, 1), new Set(big), 75000)).toBe('lean');
    const t = new DecodeShortage(AFRESH_MS);
    for (let i = 0; i < 20; i++) expect(t.turn(seenAll(big, i % 2), new Set(big), (i + 1) * 15000)).toBeNull(); // every other page of twelve is fine
  });
  test('tiles with no judged sample are not evidence either way: too few judged, nothing counted and nothing forgotten', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const live = ids(12);
    s.turn(seenAll(live, 2), new Set(live), 30000);
    expect(s.turn(seenAll(live.slice(0, 2), 0), new Set(live), 33000)).toBeNull(); // turned by hand after 3 s
    expect(s.turn(new Map(), new Set(live), 34000)).toBeNull();
    expect(s.turn(seenAll(live, 1), new Set(live), 49000)).toBe('lean');
    // a large page still starting its streams: the ten tiles that were judged stand for it, the step is taken from the whole page
    const big = new DecodeShortage(AFRESH_MS);
    const wall = ids(48);
    for (let i = 1; i <= 3; i++) big.turn(seenAll(wall.slice(0, 10), 1), new Set(wall), i * 15000);
    expect(big.lean).toBe(true);
    for (let i = 4; i <= 6; i++) big.turn(seenAll(wall.slice(0, 10), 1), new Set(wall), i * 15000);
    expect(big.ceiling).toBe(32);
  });
  test('a tile that said so and is reconnecting at the turn (a frozen MSE tile) counts as having said so', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const live = ids(6);
    for (const id of live.slice(0, 3)) s.report(id, new Set(live), 14000, 0, new Map(live.map((c) => [c, true])), 'mse');
    expect(s.turn(seenAll(live.slice(3, 5), 0), new Set(live), 15000)).toBe('lean'); // three of the five known tiles
  });
  test('a complaint of the page left behind is not heard on the next one; a step taken just before the turn is given its time', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const a = ids(12);
    const b = ids(12, 13);
    expect(round(s, a.slice(0, 6), a, 25000)).toEqual([]);
    s.turn(seenAll(a, 0), new Set(a), 30000);
    expect(round(s, b.slice(0, 5), b, 55000)).toEqual([]); // with the six of page A it would have been a page
    expect(round(s, b.slice(0, 5), b, 72000)).toEqual([]);
    expect(s.active).toBe(false);
    const t = new DecodeShortage(AFRESH_MS);
    expect(round(t, a, a, 25000)).toEqual(['lean']);
    expect(t.turn(seenAll(a, 4), new Set(a), 30000)).toBeNull(); // the samples are from before the plain look
    expect(t.ceiling).toBeUndefined();
    expect(t.turn(seenAll(b, 4), new Set(b), 60000)).toBe('shed');
  });
  test('steps that did not help are recognised across pages, and a short last page is no proof of that', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const page = (n: number) => ids(n);
    expect(s.turn(seenAll(page(12), 4, 0.1), new Set(page(12)), 30000)).toBe('lean');
    expect(s.turn(seenAll(page(12), 4, 0.1), new Set(page(12)), 60000)).toBe('shed'); // 12 -> 8
    expect(s.turn(seenAll(page(5), 4, 0.1), new Set(page(5)), 90000)).toBe('shed'); // five tiles, short too: one step, not weighed against twelve
    expect([s.ceiling, s.stalled]).toEqual([4, false]);
    const t = new DecodeShortage(AFRESH_MS);
    t.turn(seenAll(page(31), 4, 0.04), new Set(page(31)), 30000);
    t.turn(seenAll(page(31), 4, 0.04), new Set(page(31)), 60000); // -> 20
    expect(t.turn(seenAll(page(20), 4, 0.04), new Set(page(20)), 90000)).toBe('shed'); // the total fell with the tiles: once
    expect(t.turn(seenAll(page(13), 4, 0.04), new Set(page(13)), 120000)).toBe('stalled');
    expect([t.ceiling, t.stalled, t.lean]).toEqual([undefined, true, true]);
  });
});

test.describe('a rotation and the way back', () => {
  /** pages of 12 every `stay` ms from `from` to `to`; `short(now)` = the device is short at that moment */
  const rotate = (s: DecodeShortage, from: number, to: number, stay: number, short: (now: number, live: number) => boolean) => {
    const at: [number, string][] = [];
    const note = (now: number, was: string) => { const is = `${s.lean ? 'lean' : 'full'}/${s.ceiling ?? 'all'}`; if (is !== was) at.push([now, is]); return is; };
    let was = `${s.lean ? 'lean' : 'full'}/${s.ceiling ?? 'all'}`;
    for (let now = from + stay, page = 0; now <= to; now += stay, page++) {
      const live = ids(12, (page % 10) * 12 + 1).slice(0, s.ceiling ?? 12);
      for (let t = now - stay + 15000; t <= now; t += 15000) { s.tick(t); was = note(t, was); }
      s.turn(seenAll(live, short(now, live.length) ? Math.floor(stay / 15000) * 3 - 2 : 0), new Set(live), now);
      was = note(now, was);
    }
    return at;
  };
  test('a turn is not quiet while the pages are short; three quiet minutes of good pages give the tiles back, the look stays', () => {
    const s = new DecodeShortage(AFRESH_MS);
    // the device holds 9 tiles in the plain look: 12 -> 8, then every page is fine, and the tiles are tried again every now and then
    const at = rotate(s, 0, 60 * 60_000, 30000, (_now, live) => live > 9);
    const kinds = at.map(([, k]) => k);
    expect(kinds.slice(0, 3)).toEqual(['lean/all', 'lean/8', 'lean/all']);
    expect(at[2][0] - at[1][0]).toBe(RECOVER_MS);
    const tries = at.filter(([, k]) => k === 'lean/all').map(([t]) => t).slice(1);
    const gaps = tries.slice(1).map((t, i) => t - tries[i]);
    expect(gaps.every((g, i) => i === 0 || g >= gaps[i - 1])).toBe(true); // each failed try waits longer (6, 12, 24 minutes)
    expect(s.recoverMs).toBeLessThanOrEqual(RECOVER_MAX_MS);
    expect(kinds).not.toContain('full/all');
  });
  test('a small page that is fine is not quiet for the large one that is short', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const big = ids(12);
    s.turn(seenAll(big, 4), new Set(big), 30000);
    s.turn(seenAll(big, 4), new Set(big), 60000); // -> 8
    const eight = big.slice(0, 8);
    let now = 60000;
    for (let i = 0; i < 20; i++) {
      now += 30000;
      s.turn(seenAll(eight, 1, 0.65), new Set(eight), now); // still short, a single sample each time (before it adds up, a small page passes)
      now += 30000;
      s.turn(seenAll(ids(3, 13), 0), new Set(ids(3, 13)), now);
      expect(s.tick(now)).toBe(false);
    }
    expect(s.ceiling).toBeLessThanOrEqual(8);
  });
  test('weeks: a busy hour once a day never leaves anything behind - the display is back to its usual look, and nothing grows', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const DAY = 24 * 3_600_000;
    const busy = (now: number) => now % DAY < 3_600_000;
    for (let day = 0; day < 21; day++) {
      rotate(s, day * DAY, (day + 1) * DAY - 30000, 30000, (now) => busy(now)); // the last page ends before the next busy hour
      expect([day, s.lean, s.ceiling, s.stalled]).toEqual([day, false, undefined, false]);
    }
    const inside = s as unknown as Record<string, { size?: number; length?: number }>;
    for (const k of ['marked', 'starved', 'rounds', 'moved', 'still']) expect([k, inside[k].size]).toEqual([k, 0]);
    expect(inside.history.length).toBe(0);
  });
});

test.describe('afresh: the display presses "try all again" itself', () => {
  const plain = (s: DecodeShortage, now: number) => round(s, ids(6), ids(6), now, 0.2);
  test('after six quiet hours the usual look returns; a shortage that is back soon doubles the wait, up to a day; a later one does not', () => {
    const s = new DecodeShortage(AFRESH_MS);
    expect(plain(s, 1000)).toEqual(['lean']);
    expect(s.tick(1000 + AFRESH_MS - 1)).toBe(false);
    expect(s.tick(1000 + AFRESH_MS)).toBe(true);
    expect(s.lean).toBe(false);
    let now = 1000 + AFRESH_MS;
    for (const hours of [12, 24, 24]) {
      now += SHED_SETTLE_MS;
      expect(plain(s, now)).toEqual(['lean']); // back at once
      expect(s.tick(now + hours * 3_600_000 - 1)).toBe(false);
      expect(s.tick(now + hours * 3_600_000)).toBe(true);
      now += hours * 3_600_000;
    }
    expect(AFRESH_MAX_MS).toBe(24 * 3_600_000);
    // a week later something else loads the device: a first shortage again
    now += 7 * 24 * 3_600_000;
    expect(plain(s, now)).toEqual(['lean']);
    expect(s.tick(now + AFRESH_MS)).toBe(true);
  });
  test('tiles and stills come back first (3 minutes a step), the look only with everything live', () => {
    const s = new DecodeShortage(AFRESH_MS);
    plain(s, 1000);
    const at = 1000 + SHED_SETTLE_MS;
    expect(plain(s, at)).toEqual(['shed']);
    expect(s.tick(at + RECOVER_MS)).toBe(true);
    expect([s.ceiling, s.lean]).toEqual([undefined, true]);
    expect(s.tick(at + RECOVER_MS + AFRESH_MS - 1)).toBe(false);
    expect(s.tick(at + RECOVER_MS + AFRESH_MS)).toBe(true);
    expect(s.active).toBe(false);
  });
  test('a stalled page (trouble that is not capacity) is judged afresh too - it would stay so for weeks', () => {
    const s = new DecodeShortage(AFRESH_MS);
    let live = ids(31);
    let now = 1000;
    for (const step of ['lean', 'shed', 'shed', 'stalled']) {
      expect(round(s, live, live, now, 0.04)).toEqual([step]);
      live = live.slice(0, s.ceiling);
      now += SHED_SETTLE_MS;
    }
    const stalledAt = now - SHED_SETTLE_MS;
    for (let t = now; t < stalledAt + AFRESH_MS - 15000; t += 600_000) round(s, ids(31), ids(31), t, 0.04); // it goes on: not heard
    expect(s.stalled).toBe(true);
    expect(s.tick(stalledAt + AFRESH_MS)).toBe(true);
    expect([s.stalled, s.lean, s.ceiling]).toEqual([false, false, undefined]);
  });
  test('the main wall (no argument) never does: the look is given back by its key or another page only (N1)', () => {
    const s = new DecodeShortage();
    plain(s, 1000);
    for (let h = 1; h < 24 * 21; h++) expect(s.tick(1000 + h * 3_600_000)).toBe(false);
    expect(s.lean).toBe(true);
  });
});

test.describe('room / fewer: what a page may hold', () => {
  test('the smaller of its budget and the ceiling, less the slots of its own stills', () => {
    const s = new DecodeShortage();
    const order = ids(12);
    expect([s.room(order, 12), s.room(order, 4), s.fewer(12)]).toEqual([12, 4, false]);
    round(s, order, order, 1000);
    expect([s.room(order, 12), s.fewer(12)]).toEqual([12, false]);
    round(s, order, order, 1000 + SHED_SETTLE_MS);
    expect([s.room(order, 12), s.room(order, 6), s.fewer(12), s.fewer(8)]).toEqual([8, 6, true, false]);
    s.still = new Set(['c2', 'zz']);
    expect(s.room(order, 12)).toBe(7);
  });
});
