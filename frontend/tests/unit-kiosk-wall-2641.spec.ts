import { test, expect } from '@playwright/test';
import { DECODE_HEALTH_POLL_MS, DECODE_STARVED_AFTER, NOT_SEEN, decodeHealth, decodedShare, seenStep, type DecodeHealth, type DecodeSeen, type RtpMark, type TurnSeen } from '../src/api/video-policy';
import { liveOrder } from '../src/wall/wall-logic';
import { AFRESH_MAX_MS, AFRESH_MS, DecodeShortage, RECOVER_MAX_MS, RECOVER_MS, SHED_MIN_LIVE, SHED_SETTLE_MS, type ShortageStep } from '../src/screens/wall-paging';

// KIOSK-WALL-2641: the camera wall's answer to a device that cannot decode its page (WALL-PERF-2640, `DecodeShortage`) on the displays
// nobody operates - the kiosk wall and the wall display. Two things are different there: the page turns by itself, often before a tile
// has been watched long enough to say `starved` (20 s of playing; a page may stay 15), and nobody presses "try all again" for weeks.
// Node only: the pure decisions with the time passed in. The screens themselves: tests/evidence-kiosk-wall-2641.spec.ts.

const ids = (n: number, from = 1) => Array.from({ length: n }, (_, i) => `c${from + i}`);
/** what the tiles of a page have seen when it leaves; their samples are from well after the page was up (`from` / `at`) */
const seenAll = (cams: string[], run: number, share: number | null = run ? 0.2 : 1) => new Map<string, TurnSeen>(cams.map((id) => [id, { run, share, from: -Infinity, at: Infinity }]));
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
    const leave = (page: string[], run: number, now: number) => { s.sized(page.length, 12); return s.turn(seenAll(page, run), new Set(page), now); };
    expect(leave(big, 1, 15000)).toBeNull();
    expect(leave(small, 0, 30000)).toBeNull(); // three tiles decode: no news about twelve
    expect(leave(big, 1, 45000)).toBeNull();
    expect(leave(small, 0, 60000)).toBeNull();
    expect(leave(big, 1, 75000)).toBe('lean');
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
    // a large page still starting its streams when it leaves: the ten tiles that were judged do not stand for the other 38
    const big = new DecodeShortage(AFRESH_MS);
    const wall = ids(48);
    for (let i = 1; i <= 40; i++) expect(big.turn(seenAll(wall.slice(0, 10), 1), new Set(wall), i * 15000)).toBeNull();
    expect(big.active).toBe(false);
  });
  test('streams that fail (online, no video) are not waited for: the page is up when four fifths of the others play; half of the whole page has to be starved still', () => {
    const live = ids(12);
    const leave = (s: DecodeShortage, dead: number, i: number, failing = new Set(live.slice(0, dead))) => s.turn(seenAll(live.slice(dead), 1), new Set(live), i * 15000, failing);
    for (const dead of [3, 6]) {
      const s = new DecodeShortage(AFRESH_MS);
      expect([dead, ...[1, 2, 3].map((i) => leave(s, dead, i))]).toEqual([dead, null, null, 'lean']);
    }
    // seven of twelve fail: the five that play are less than half of the page
    const s = new DecodeShortage(AFRESH_MS);
    for (let i = 1; i <= 40; i++) expect(leave(s, 7, i)).toBeNull();
    // a stream that is only slow is still waited for
    const slow = new DecodeShortage(AFRESH_MS);
    for (let i = 1; i <= 40; i++) expect(leave(slow, 3, i, new Set())).toBeNull();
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
    s.sized(7, 12);
    expect(s.turn(seenAll(page(7), 4, 0.1), new Set(page(7)), 90000)).toBe('shed'); // seven tiles, short too: one step, not weighed against twelve
    expect([s.ceiling, s.stalled]).toEqual([4, false]);
    const t = new DecodeShortage(AFRESH_MS);
    t.turn(seenAll(page(31), 4, 0.04), new Set(page(31)), 30000);
    t.turn(seenAll(page(31), 4, 0.04), new Set(page(31)), 60000); // -> 20
    expect(t.turn(seenAll(page(20), 4, 0.04), new Set(page(20)), 90000)).toBe('shed'); // the total fell with the tiles: once
    expect(t.turn(seenAll(page(13), 4, 0.04), new Set(page(13)), 120000)).toBe('stalled');
    expect([t.ceiling, t.stalled, t.lean]).toEqual([undefined, true, true]);
  });
});

// review of f329ee76a, 14.12
test.describe('a small page says nothing about the device', () => {
  // pages of 12, 12 and 5; three cameras of the last page have trouble of their own (a bad stream), the device plays everything
  const sizes = [12, 12, 5];
  const pageOf = (n: number) => ids(sizes[n], n * 12 + 1);
  const bad = new Set(pageOf(2).slice(0, 3));
  test('its tiles say so on every round: the pages of twelve keep all their tiles', () => {
    for (const stay of [15000, 60000]) {
      const s = new DecodeShortage(AFRESH_MS);
      for (let t = stay, i = 0; t < 12 * 3_600_000; t += stay, i++) {
        const all = pageOf(i % 3);
        s.sized(all.length, 12);
        const live = all.slice(0, s.ceiling ?? all.length);
        if (stay > 20000) for (let at = t - stay + 20000; at < t; at += 15000) round(s, live.filter((c) => bad.has(c)), live, at, 0.1);
        s.turn(new Map([...seenAll(live, 0), ...seenAll(live.filter((c) => bad.has(c)), stay > 20000 ? 8 : 1)]), new Set(live), t);
        s.tick(t);
        expect([stay, t, s.ceiling]).toEqual([stay, t, undefined]);
      }
    }
  });
  test('nor does it keep the tiles of the large pages away: the three quiet minutes are the large pages\'', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const big = ids(12);
    s.sized(12, 12);
    s.turn(seenAll(big, 4), new Set(big), 30000);
    s.turn(seenAll(big, 4), new Set(big), 60000);
    expect(s.ceiling).toBe(8);
    let now = 60000;
    for (let i = 0; i < 8 && s.ceiling != null; i++) {
      now += 30000;
      const small = i % 2 === 0;
      const live = small ? pageOf(2) : big.slice(0, 8);
      s.sized(small ? 5 : 12, 12);
      if (small) round(s, live.slice(0, 3), live, now - 5000, 0.1);
      s.turn(new Map([...seenAll(live, 0), ...(small ? seenAll(live.slice(0, 3), 4) : new Map())]), new Set(live), now);
      s.tick(now);
    }
    expect([s.ceiling, now]).toEqual([undefined, 60000 + RECOVER_MS]);
  });
  test('a page that fills what the device is given may lower it, also when it is not the largest', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const turn = (n: number, now: number) => { s.sized(n, 12); const live = ids(n).slice(0, s.ceiling ?? n); return s.turn(seenAll(live, 4), new Set(live), now); };
    expect([turn(12, 30000), turn(12, 60000), s.ceiling]).toEqual(['lean', 'shed', 8]);
    expect([turn(6, 90000), s.ceiling]).toEqual([null, 8]);
    expect([turn(9, 120000), s.ceiling]).toEqual(['shed', 5]);
  });
  test('a camera that keeps saying so on a small page is marked for its own stream, as on the main wall', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const live = pageOf(2);
    s.sized(5, 12);
    const steps = [20000, 37000, 54000, 71000].flatMap((now) => round(s, live.slice(0, 3), live, now, 0.1));
    expect(steps).toContain('stream');
    expect([s.lean, s.ceiling]).toEqual([false, undefined]);
  });
  test('the main wall never says a size: every page of it is weighed as before', () => {
    const s = new DecodeShortage();
    expect(round(s, ids(5).slice(0, 3), ids(5), 1000)).toEqual([]);
    expect(round(s, ids(5).slice(0, 3), ids(5), 1000 + 16000)).toEqual(['lean']);
  });
});

test.describe('proof does not last over a break', () => {
  test('complaints from before the picture frame or the night are not heard at the first turn after it', () => {
    const s = new DecodeShortage(AFRESH_MS);
    const live = ids(6);
    expect(round(s, live.slice(0, 4), live, 1000)).toEqual([]);
    expect(s.turn(new Map(), new Set(live), 1000 + 8 * 3_600_000)).toBeNull(); // the frame was over the page: no tile has seen anything
    expect(s.active).toBe(false);
  });
  test('nor do the short pages from before it add up with the ones after it', () => {
    const live = ids(12);
    for (const resumed of [true, false]) {
      const s = new DecodeShortage(AFRESH_MS);
      s.turn(seenAll(live, 1), new Set(live), 15000);
      s.turn(seenAll(live, 1), new Set(live), 30000);
      const later = 8 * 3_600_000;
      if (resumed) s.resume(later); // the display's own clock may look before or after the first turn
      expect([resumed, s.turn(seenAll(live, 1), new Set(live), later + 15000)]).toEqual([resumed, null]);
      s.turn(seenAll(live, 1), new Set(live), later + 30000);
      expect(s.turn(seenAll(live, 1), new Set(live), later + 45000)).toBe('lean');
    }
  });
});

test.describe('a device that is slow to start is not a short one', () => {
  /** One page of `n` tiles that stays `stay` ms: a tile starts every 400 ms (the kiosk's own pace) and plays `connect` ms later. The
   * device decodes a fifth of the pictures until `settled` ms after the turn and everything from then on; the samples are the player's. */
  const page = (n: number, stay: number, connect: number, settled: number, turnAt: number): Map<string, TurnSeen> => {
    const decodedBy = (t: number) => 25 * (Math.min(t, settled) * 0.2 + Math.max(0, t - settled)) / 1000;
    const out = new Map<string, TurnSeen>();
    for (let k = 0; k < n; k++) {
      const from = k * 400 + connect;
      if (from >= stay) continue;
      let mark: RtpMark | null = null;
      let seen: DecodeSeen = NOT_SEEN;
      let at: number | null = null;
      for (let t = from + DECODE_HEALTH_POLL_MS; t < stay; t += DECODE_HEALTH_POLL_MS) {
        const cur: RtpMark = { received: 25 * t / 1000, decoded: decodedBy(t), pli: 3.5 * Math.min(t, settled) / 1000, lost: 0, nack: 0, at: t };
        seen = seenStep(seen, decodeHealth(mark, cur), decodedShare(mark, cur));
        if (seen.judged) at = turnAt - stay + t;
        mark = cur;
      }
      out.set(`c${k + 1}`, { run: seen.run, share: seen.share, from: turnAt - stay + from, at });
    }
    return out;
  };
  const after = (pages: number, n: number, stay: number, connect: number, settled: number) => {
    const s = new DecodeShortage(AFRESH_MS);
    s.sized(n, n);
    for (let i = 1; i <= pages; i++) s.turn(page(s.ceiling ?? n, stay, connect, settled, i * stay), new Set(ids(s.ceiling ?? n)), i * stay);
    return s.active;
  };
  test('pages of 15 s: up within nine seconds of every turn is healthy, whatever the number of pages', () => {
    for (const connect of [200, 1000, 2500]) for (const settled of [0, 3000, 6000, 8000, 9000]) expect([connect, settled, after(200, 12, 15000, connect, settled)]).toEqual([connect, settled, false]);
  });
  test('pages of 30 s: up within twenty', () => {
    for (const connect of [200, 1000, 2500]) for (const settled of [9000, 15000, 20000]) expect([connect, settled, after(200, 12, 30000, connect, settled)]).toEqual([connect, settled, false]);
  });
  test('samples taken while most of the page was still starting say nothing: 48 tiles in 15 s', () => {
    expect(after(200, 48, 15000, 200, 15000)).toBe(false);
  });
  test('a device that never catches up is short: three pages of 15 s, also when its streams take two and a half seconds to start', () => {
    for (const connect of [200, 1000, 2500]) expect([connect, after(3, 12, 15000, connect, 15000)]).toEqual([connect, true]);
    for (const connect of [200, 1000]) expect([connect, after(3, 16, 15000, connect, 15000)]).toEqual([connect, true]);
    expect(after(3, 48, 30000, 1000, 30000)).toBe(true);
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
      s.sized(12, 12);
      s.turn(seenAll(eight, 1, 0.65), new Set(eight), now); // still short, a single sample each time (before it adds up, a small page passes)
      now += 30000;
      s.sized(3, 12);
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

test.describe('liveOrder: who keeps its stream on the wall display', () => {
  const alert = (id: string, severity: 'info' | 'alert' | 'critical', camera_id: string | null) => ({ id, severity, last_at: '', count: 1, camera_id });
  const none = () => false;
  test('cameras of open alerts that no alert tile shows come first, in the page order; information and shown ones change nothing', () => {
    const page = ids(6);
    expect(liveOrder(page, [], new Set(), none)).toEqual(page);
    expect(liveOrder(page, [alert('1', 'alert', 'c6'), alert('2', 'critical', 'c4'), alert('3', 'info', 'c5'), alert('4', 'alert', null), alert('5', 'alert', 'c99')], new Set(), none)).toEqual(['c4', 'c6', 'c1', 'c2', 'c3', 'c5']);
    expect(liveOrder(page, [alert('1', 'alert', 'c6'), alert('2', 'alert', 'c5')], new Set(['c6']), none)).toEqual(['c5', 'c1', 'c2', 'c3', 'c4', 'c6']);
  });
  test('a camera without video is not in it, an alert of its own or not', () => {
    expect(liveOrder(ids(6), [alert('1', 'alert', 'c2')], new Set(), (id) => id === 'c2' || id === 'c3')).toEqual(['c1', 'c4', 'c5', 'c6']);
  });
  test('a camera that was lost a moment ago comes last, also with an open alert, until it has proved itself', () => {
    const recent = (id: string) => id === 'c2';
    expect(liveOrder(ids(6), [], new Set(), none, recent)).toEqual(['c1', 'c3', 'c4', 'c5', 'c6', 'c2']);
    expect(liveOrder(ids(6), [alert('1', 'alert', 'c2'), alert('2', 'alert', 'c5')], new Set(), none, recent)).toEqual(['c5', 'c1', 'c3', 'c4', 'c6', 'c2']);
  });
});
