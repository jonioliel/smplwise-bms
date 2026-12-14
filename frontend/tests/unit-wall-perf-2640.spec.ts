import { test, expect } from '@playwright/test';
import { DECODE_HEALTH_POLL_MS, DECODE_STARVED_AFTER, NO_STREAK, aheadInRange, decodeHealth, decodedShare, mseFreezeStarved, mseHealth, mseShare, streakStep, type DecodeHealth, type MseMark, type RtpMark } from '../src/api/video-policy';
import { DecodeShortage, IDLE_STEPS, MSE_GROUP_MIN, mseGroupWide, PAGE_KEPT_PART, RECOVER_MAX_MS, RECOVER_MS, RELAX_MS, TOTAL_HOLD, shortageCarries, type ShortagePage, SHED_COLLECT_MS, SHED_MIN_LIVE, SHED_SETTLE_MS, STREAM_QUIET_MS, STREAM_REPORTS, shedLive, wallWide, type ShortageStep } from '../src/screens/wall-paging';

// WALL-PERF-2640 (measured 12-13.12, private note wall_perf_rootcause_2026-12-13): a viewing device that cannot decode its wall does
// not slow down gracefully. Over WebRTC every frame still arrives (25 a second, nothing lost) while the browser decodes a few and asks
// for a key frame 3-4 times a second; over MSE the playhead falls behind a buffer that keeps growing. The pure decisions: reading that
// signature from the counters / the picture, and what a page does about it (`DecodeShortage`). Node only; the numbers are the measured
// ones. The second half follows the review of 13.12 (H1-H3, M4, M5) and the lead's decisions on it.

const mark = (at: number, received: number, decoded: number, pli: number, lost = 0, nack = 0): RtpMark => ({ at, received, decoded, pli, lost, nack });

test.describe('decodeHealth: the starved signature of a WebRTC tile', () => {
  test('the measured 31-tile wall: 25 received, 3 decoded, 3.3 key frame requests a second, no loss', () => {
    expect(decodeHealth(mark(0, 1000, 1000, 10), mark(5000, 1125, 1015, 26))).toBe('starved');
    expect(decodedShare(mark(0, 1000, 1000, 10), mark(5000, 1125, 1015, 26))).toBeCloseTo(0.12, 2);
  });
  test('the milder measured case - 13 of 25 decoded, a key frame request every 2 s - is the same shortage', () => {
    expect(decodeHealth(mark(0, 1000, 1000, 0), mark(5000, 1125, 1066, 3))).toBe('starved');
  });
  test('the measured single tile and the 12-tile wall are healthy', () => {
    expect(decodeHealth(mark(0, 1000, 1000, 0), mark(5000, 1125, 1125, 0))).toBe('ok'); // 25 of 25, no request
    expect(decodeHealth(mark(0, 1000, 1000, 0), mark(5000, 1125, 1094, 4))).toBe('ok'); // 18.7 of 25, 0.9 requests a second
  });
  test('few frames decoded without key frame requests is not this shortage (a paused or throttled picture)', () => {
    expect(decodeHealth(mark(0, 0, 0, 0), mark(5000, 125, 20, 0))).toBe('ok');
  });
  test('never judged: the first sample, a short span, a restarted counter, a stream that barely arrives', () => {
    expect(decodeHealth(null, mark(5000, 125, 10, 20))).toBe('unknown');
    expect(decodeHealth(mark(0, 0, 0, 0), mark(1500, 40, 3, 6))).toBe('unknown');
    expect(decodeHealth(mark(0, 900, 900, 50), mark(5000, 125, 10, 20))).toBe('unknown');
    expect(decodeHealth(mark(0, 0, 0, 0), mark(5000, 10, 1, 20))).toBe('unknown');
    expect(decodedShare(null, mark(5000, 125, 10, 20))).toBeNull();
  });
  test('M4: loss on the way is its own answer - packets lost, a lost count that went DOWN (late packets), a retransmission request', () => {
    expect(decodeHealth(mark(0, 0, 0, 0, 0), mark(5000, 125, 10, 20, 3))).toBe('loss');
    expect(decodeHealth(mark(0, 0, 0, 0, 5), mark(5000, 125, 10, 20, 3))).toBe('loss');
    expect(decodeHealth(mark(0, 0, 0, 0, 0, 0), mark(5000, 125, 10, 20, 0, 2))).toBe('loss');
  });
});

const run = (samples: DecodeHealth[]): boolean[] => {
  let streak = NO_STREAK;
  return samples.map((h) => {
    const r = streakStep(streak, h);
    streak = r.streak;
    return r.say;
  });
};

test.describe('streakStep (M4): the player speaks after three starved samples in a row, and only in a row', () => {
  test('15 s of it, then again every further 15 s', () => {
    expect(DECODE_HEALTH_POLL_MS * DECODE_STARVED_AFTER).toBe(15000);
    expect(run(['starved', 'starved', 'starved', 'starved', 'starved', 'starved'])).toEqual([false, false, true, false, false, true]);
  });
  test('a sample that was not judged breaks the row, as a healthy one does', () => {
    expect(run(['starved', 'starved', 'unknown', 'starved', 'starved'])).toEqual([false, false, false, false, false]);
    expect(run(['starved', 'starved', 'ok', 'starved', 'starved'])).toEqual([false, false, false, false, false]);
  });
  test('the window right after a loss is not counted: loss / starved / starved / loss / starved never adds up', () => {
    expect(run(['loss', 'starved', 'starved', 'loss', 'starved', 'starved', 'loss', 'starved'])).toEqual(Array(8).fill(false));
    // after the loss and the window it spoils, three clean starved samples still count
    expect(run(['loss', 'starved', 'starved', 'starved', 'starved'])).toEqual([false, false, false, false, true]);
  });
});

const mse = (at: number, o: Partial<MseMark>): MseMark => ({ at, t: 0, ahead: 0, jumps: 0, jumped: 0, ...o });

test.describe('mseHealth (H3, M5): the MSE face of the shortage, from the picture itself', () => {
  test('the measure is the part of real time\'s pictures that reached the screen: under 70 % is starved', () => {
    // a third or more of the frames thrown away, the playhead at real time
    expect(mseHealth(mse(0, { total: 1000, dropped: 0, t: 10, ahead: 0.4 }), mse(5000, { total: 1125, dropped: 60, t: 15, ahead: 0.4 }))).toBe('starved');
    expect(mseShare(mse(0, { total: 1000, dropped: 0, t: 10 }), mse(5000, { total: 1125, dropped: 60, t: 15 }))).toBeCloseTo(0.52, 2);
    expect(mseHealth(mse(0, { total: 1000, dropped: 0, t: 10, ahead: 0.4 }), mse(5000, { total: 1125, dropped: 6, t: 15, ahead: 0.4 }))).toBe('ok');
  });
  test('the real wall, the built app, forced MSE (13.12): 48 % dropped at 0.44 of real time; in the plain step 30 % dropped at 0.73 - both starved', () => {
    const open = [mse(0, { total: 1000, dropped: 0, t: 100, ahead: 1.5 }), mse(5000, { total: 1023, dropped: 11, t: 102.2, ahead: 2.1 })] as const;
    expect(mseHealth(...open)).toBe('starved');
    expect(mseShare(...open)).toBeCloseTo(0.23, 2);
    const plain = [mse(0, { total: 1000, dropped: 0, t: 100, ahead: 1.2 }), mse(5000, { total: 1090, dropped: 27, t: 103.65, ahead: 1.5 })] as const;
    expect(mseHealth(...plain)).toBe('starved');
    expect(mseShare(...plain)).toBeCloseTo(0.51, 2);
    // and the 20-24 pictures a second measured once tiles were taken off: healthy
    expect(mseHealth(mse(0, { total: 1000, dropped: 0, t: 100, ahead: 0.6 }), mse(5000, { total: 1120, dropped: 8, t: 104.9, ahead: 0.6 }))).toBe('ok');
  });
  test('the playhead crawls while data piles up ahead of it in the same range (no frame statistics needed)', () => {
    expect(mseHealth(mse(0, { t: 10, ahead: 2 }), mse(5000, { t: 11, ahead: 6 }))).toBe('starved');
  });
  test('edge jumps are only seconds that were not played: a slow playhead is not hidden by them, a jump at real time is nothing', () => {
    // 0.5 s played in 5 s, thrown forward twice, data in hand all along: starved
    expect(mseHealth(mse(0, { t: 10, ahead: 2.6 }), mse(5000, { t: 16, ahead: 0.6, jumps: 2, jumped: 5.5 }))).toBe('starved');
    // one jump, the playhead at real time otherwise: healthy
    expect(mseHealth(mse(0, { t: 10, ahead: 3 }), mse(5000, { t: 17.3, ahead: 0.5, jumps: 1, jumped: 2.5 }))).toBe('ok');
  });
  test('a network stall then a burst is never three starved samples', () => {
    const a = mse(0, { t: 10, ahead: 0.6, total: 500, dropped: 0 });
    const stall = mse(5000, { t: 11, ahead: 0, dry: 1, total: 525, dropped: 0 }); // data stopped: the playhead ran out
    const burst = mse(10000, { t: 11.2, ahead: 3.4, dry: 2, total: 530, dropped: 0 }); // it all arrives at once: the buffer spikes
    const drained = mse(15000, { t: 18.6, ahead: 0.5, dry: 2, jumps: 1, jumped: 2.6, total: 650, dropped: 0 }); // one jump, then real time
    const seq = [mseHealth(a, stall), mseHealth(stall, burst), mseHealth(burst, drained)];
    expect(seq).toEqual(['unknown', 'unknown', 'ok']); // out of data: slow, but not the device's matter
    expect(run(seq)).toEqual([false, false, false]);
  });
  test('a link that stalls and bursts in every window (the remote tunnel) - a jump and frames discarded by the seek each time - is never judged', () => {
    const marks = [0, 1, 2, 3, 4, 5].map((i) => mse(i * 5000, { t: 10 + i * 5, ahead: 0.5, dry: i * 2, jumps: i, jumped: i * 2.8, total: 500 + i * 70, dropped: i * 40 }));
    const seq = marks.slice(1).map((m, i) => mseHealth(marks[i], m));
    expect(seq).toEqual(Array(5).fill('unknown'));
    expect(run(seq)).toEqual(Array(5).fill(false));
  });
  test('M5: a hole in the buffered ranges (a camera timestamp jump) leaves nothing ahead in the same range', () => {
    expect(aheadInRange([[0, 20]], 12)).toBe(8);
    expect(aheadInRange([[0, 10], [12, 20]], 10)).toBe(0); // the new data is behind the gap
    expect(aheadInRange([[0, 10], [12, 20]], 11)).toBe(0); // the playhead is in no range
    expect(aheadInRange([], 3)).toBe(0);
    // still playhead, the buffer END grew by 8 s - but beyond a gap: not judged
    expect(mseHealth(mse(0, { t: 10, ahead: aheadInRange([[0, 10]], 10) }), mse(5000, { t: 10, ahead: aheadInRange([[0, 10], [12, 20]], 10) }))).toBe('unknown');
  });
  test('never judged: a hidden tab (either end of the window), a paused picture, the first sample, a short span', () => {
    const slowA = { t: 10, ahead: 2 };
    const slowB = { t: 11, ahead: 6 };
    expect(mseHealth(mse(0, slowA), mse(5000, slowB))).toBe('starved');
    expect(mseHealth(mse(0, { ...slowA, hidden: true }), mse(5000, slowB))).toBe('unknown');
    expect(mseHealth(mse(0, slowA), mse(5000, { ...slowB, hidden: true }))).toBe('unknown');
    expect(mseHealth(mse(0, slowA), mse(5000, { ...slowB, paused: true }))).toBe('unknown');
    expect(mseHealth(null, mse(5000, slowB))).toBe('unknown');
    expect(mseHealth(mse(0, slowA), mse(1500, slowB))).toBe('unknown');
    expect(mseShare(null, mse(5000, slowB))).toBeNull();
  });
  test('a browser without getVideoPlaybackQuality is judged by the playhead alone', () => {
    expect(mseShare(mse(0, { t: 10 }), mse(5000, { t: 15 }))).toBe(1);
    expect(mseHealth(mse(0, { t: 10, ahead: 0.5 }), mse(5000, { t: 15, ahead: 0.5 }))).toBe('ok');
  });
  test('a frozen picture is the device only when its own range grew on three polls in a row and at least 1 s is ahead', () => {
    expect(mseFreezeStarved(3, 2)).toBe(true);
    expect(mseFreezeStarved(2, 5)).toBe(false);
    expect(mseFreezeStarved(4, 0.2)).toBe(false); // nothing ahead in the same range (no data, or a gap)
  });
});

const ids = (n: number, from = 1) => Array.from({ length: n }, (_, i) => `c${from + i}`);
/** every tile of `who` says starved at `now`; the steps the page took */
const round = (s: DecodeShortage, who: string[], live: string[], now: number, share: number | null = null): ShortageStep[] =>
  who.map((id) => s.report(id, new Set(live), now, share)).filter((r) => r != null);
const SETTLED = SHED_SETTLE_MS + 1000;

test.describe('shedLive / wallWide', () => {
  test('two thirds a step, down to the floor, and never below it', () => {
    const steps: number[] = [];
    for (let live = 31; ; ) {
      const next = shedLive(live);
      if (next == null) break;
      steps.push(next);
      live = next;
    }
    expect(steps).toEqual([20, 13, 8, 5, 4]);
    expect(shedLive(SHED_MIN_LIVE)).toBeNull();
    expect(shedLive(1)).toBeNull();
  });
  test('H2: wall-wide = half of the live tiles, 3 at least', () => {
    expect([31, 12, 6, 5, 4, 2].map(wallWide)).toEqual([16, 6, 3, 3, 3, 3]);
  });
});

test.describe('DecodeShortage H2: only a wall-wide shortage is the device', () => {
  test('every tile starved: the plain look at once, and nothing is taken off yet', () => {
    const s = new DecodeShortage();
    const wall = ids(31);
    expect(round(s, wall.slice(0, 30), wall, 1000)).toEqual([]); // not all have spoken yet: the page is still being weighed
    expect(s.report('c31', new Set(wall), 1200)).toBe('lean');
    expect(s.lean).toBe(true);
    expect(s.ceiling).toBeUndefined();
  });
  test('half of the tiles: a step, but only once every starved tile had its turn (16 s), so the share weighed is the page\'s', () => {
    const s = new DecodeShortage();
    const wall = ids(31);
    expect(round(s, wall.slice(0, 16), wall, 1000)).toEqual([]);
    expect(round(s, wall.slice(0, 16), wall, 1000 + SHED_COLLECT_MS)).toEqual(['lean']);
  });
  test('fewer than half - 15 of 31, round after round - never changes the page; those tiles are marked for their own stream', () => {
    const s = new DecodeShortage();
    const wall = ids(31);
    const steps: ShortageStep[] = [];
    for (let i = 0; i < 6; i++) steps.push(...round(s, wall.slice(0, 15), wall, 1000 + i * 15000));
    expect(s.lean).toBe(false);
    expect(s.ceiling).toBeUndefined();
    expect(s.active).toBe(false);
    expect(new Set(steps)).toEqual(new Set(['stream']));
    expect(wall.slice(0, 15).every((id) => s.own(id))).toBe(true);
    expect(s.own('c16')).toBe(false);
  });
  test('two broken streams on a 6-tile wall (the first rule shed for them): no step; each is marked after three rounds', () => {
    const s = new DecodeShortage();
    const wall = ids(6);
    for (let i = 0; i < 8; i++) round(s, ['c2', 'c5'], wall, 1000 + i * 15000);
    expect(STREAM_REPORTS).toBe(3);
    expect(s.active).toBe(false);
    expect([s.own('c2'), s.own('c5'), s.own('c1')]).toEqual([true, true, false]);
    // a marked tile is no longer counted: 3 of the other 4 are now a wall-wide shortage
    expect(round(s, ['c1', 'c3', 'c4'], wall, 200000)).toEqual([]);
    expect(round(s, ['c1', 'c3', 'c4'], wall, 200000 + SHED_COLLECT_MS)).toEqual(['lean']);
  });
  test('a marked tile that went quiet for a minute loses its mark', () => {
    const s = new DecodeShortage();
    const wall = ids(6);
    for (let i = 0; i < 3; i++) round(s, ['c2'], wall, 1000 + i * 15000);
    expect(s.own('c2')).toBe(true);
    s.report('c2', new Set(wall), 50000); // still saying so: the mark stays
    expect(s.tick(50000 + STREAM_QUIET_MS - 1)).toBe(false);
    expect(s.tick(50000 + STREAM_QUIET_MS)).toBe(true);
    expect(s.own('c2')).toBe(false);
  });
  test('a page of fewer than 3 live tiles is never stepped; a tile outside the live set is not heard', () => {
    const s = new DecodeShortage();
    for (let i = 0; i < 2; i++) expect(round(s, ['c1', 'c2'], ['c1', 'c2'], 1000 + i * 15000)).toEqual([]);
    expect(s.active).toBe(false);
    expect(s.report('zz', new Set(ids(6)), 1000)).toBeNull();
  });
});

test.describe('DecodeShortage H2 / N2 / N12: steps that did not help are given back, after two in a row', () => {
  test('a real shortage (the device decodes 2.5 tiles\' worth): each step leaves the page decoding as much in all, down to the floor', () => {
    const s = new DecodeShortage();
    let live = ids(31);
    let now = 1000;
    expect(round(s, live, live, now, 0.08)).toEqual(['lean']);
    const seen: number[] = [];
    for (const share of [0.08, 0.125, 0.19, 0.31, 0.5]) {
      now += SETTLED;
      expect(round(s, live, live, now, share)).toEqual(['shed']);
      seen.push(s.ceiling!);
      live = live.slice(0, s.ceiling);
    }
    expect(seen).toEqual([20, 13, 8, 5, 4]);
    now += SETTLED;
    expect(round(s, live, live, now, 0.62)).toEqual([]); // at the floor: nothing further
    expect(s.ceiling).toBe(SHED_MIN_LIVE);
    expect(s.stalled).toBe(false);
  });
  test('a report during the 20 s after a step is not heard', () => {
    const s = new DecodeShortage();
    const live = ids(12);
    expect(round(s, live, live, 1000)).toEqual(['lean']);
    expect(round(s, live, live, 1000 + SHED_SETTLE_MS - 1)).toEqual([]);
    expect(round(s, live, live, 1000 + SHED_SETTLE_MS)).toEqual(['shed']);
  });
  test('N2 the cliff: a device that needs 13 tiles gets there although 31 -> 20 changed nothing at all', () => {
    const s = new DecodeShortage();
    let live = ids(31);
    expect(round(s, live, live, 1000, 0.13)).toEqual(['lean']);
    expect(round(s, live, live, 1000 + SETTLED, 0.13)).toEqual(['shed']);
    live = live.slice(0, 20);
    // every tile still gets its key frames only: no progress - ONE such step is not yet "it is not capacity"
    expect(round(s, live, live, 1000 + 2 * SETTLED, 0.13)).toEqual(['shed']);
    expect([s.ceiling, s.stalled]).toEqual([13, false]);
    // 13 fit: nobody reports, and the page stays there
    expect(s.tick(1000 + 3 * SETTLED)).toBe(false);
    expect(s.ceiling).toBe(13);
  });
  test('N2 a device that needs 8: a step without progress, then one that holds the total, and on to 8', () => {
    const s = new DecodeShortage();
    let live = ids(31);
    expect(round(s, live, live, 1000, 0.13)).toEqual(['lean']);
    expect(round(s, live, live, 1000 + SETTLED, 0.13)).toEqual(['shed']); // 4.0 tiles' worth decoded
    live = live.slice(0, 20);
    expect(round(s, live, live, 1000 + 2 * SETTLED, 0.14)).toEqual(['shed']); // 2.8: fell with the tiles (no progress, once)
    live = live.slice(0, 13);
    expect(round(s, live, live, 1000 + 3 * SETTLED, 0.2)).toEqual(['shed']); // 2.6 of 2.8: held - capacity; the count starts again
    expect([s.ceiling, s.stalled]).toEqual([8, false]);
    expect(TOTAL_HOLD).toBe(0.8);
  });
  test('N2 two steps in a row with the total falling by the tiles taken (not capacity): both are given back, nothing more is taken', () => {
    const s = new DecodeShortage();
    let live = ids(31);
    expect(round(s, live, live, 1000, 0.04)).toEqual(['lean']);
    expect(round(s, live, live, 1000 + SETTLED, 0.04)).toEqual(['shed']); // the plain look is not weighed: tiles are tried
    live = live.slice(0, 20);
    expect(round(s, live, live, 1000 + 2 * SETTLED, 0.04)).toEqual(['shed']);
    expect(s.ceiling).toBe(13);
    live = live.slice(0, 13);
    expect(IDLE_STEPS).toBe(2);
    expect(round(s, live, live, 1000 + 3 * SETTLED, 0.04)).toEqual(['stalled']);
    expect([s.ceiling, s.stalled, s.lean]).toEqual([undefined, true, true]); // both given back; the look stays
  });
  test('N12 after the give-back the page settles: nothing is taken and nothing is given for as long as it lasts; retry starts over', () => {
    const s = new DecodeShortage();
    let live = ids(31);
    round(s, live, live, 1000, 0.2);
    round(s, live, live, 1000 + SETTLED, 0.2); // -> 20, 6.2 tiles' worth
    live = live.slice(0, 20);
    expect(round(s, live, live, 1000 + 2 * SETTLED, 0.31)).toEqual(['shed']); // 6.2 again: it helped -> 13
    live = live.slice(0, 13);
    expect(round(s, live, live, 1000 + 3 * SETTLED, 0.31)).toEqual(['shed']); // 4.0: no progress -> 8
    live = live.slice(0, 8);
    expect(round(s, live, live, 1000 + 4 * SETTLED, 0.31)).toEqual(['stalled']); // 2.5: twice
    expect([s.ceiling, s.stalled]).toEqual([20, true]); // the best level reached: the step that helped is kept
    live = ids(20);
    let now = 1000 + 5 * SETTLED;
    for (let i = 0; i < 240; i++, now += 15000) {
      expect(round(s, live, live, now, 0.31)).toEqual([]);
      expect(s.tick(now + 1)).toBe(false);
    }
    expect([s.ceiling, s.stalled, s.lean, s.recoverMs]).toEqual([20, true, true, RECOVER_MS]); // an hour later: the same
    s.retry(now);
    expect([s.ceiling, s.stalled, s.lean]).toEqual([undefined, false, false]);
  });
  test('progress is also a smaller starved share with nothing known about the decoded part', () => {
    const s = new DecodeShortage();
    let live = ids(12);
    expect(round(s, live, live, 1000)).toEqual(['lean']);
    expect(round(s, live, live, 1000 + SETTLED)).toEqual(['shed']); // 12 of 12 starved -> 8 live
    live = live.slice(0, 8);
    // 6 of 8 still starved (0.75 < 1): it helped, one more step
    expect(round(s, live.slice(0, 6), live, 1000 + 2 * SETTLED)).toEqual([]);
    expect(round(s, live.slice(0, 6), live, 1000 + 2 * SETTLED + SHED_COLLECT_MS)).toEqual(['shed']);
    expect(s.ceiling).toBe(5);
  });
});

test.describe('DecodeShortage H1 / N1 / N3 / N9: the way back', () => {
  const shedTo20 = (s: DecodeShortage, t0: number) => {
    const wall = ids(31);
    expect(round(s, wall, wall, t0, 0.1)).toEqual(['lean']);
    expect(round(s, wall, wall, t0 + SETTLED, 0.3)).toEqual(['shed']);
    return t0 + SETTLED;
  };
  test('3 quiet minutes: the tiles come back; N1 the plain look never does on its own; a report restarts the wait', () => {
    const s = new DecodeShortage();
    const at = shedTo20(s, 1000);
    expect(s.tick(at + RECOVER_MS - 1)).toBe(false);
    expect(s.tick(at + RECOVER_MS)).toBe(true);
    expect([s.ceiling, s.lean]).toEqual([undefined, true]);
    // hours of quiet: the look stays (it is what gives this device its frames; giving it back would only test the picture)
    for (let i = 2; i < 200; i++) expect(s.tick(at + i * RECOVER_MS)).toBe(false);
    expect([s.ceiling, s.lean, s.active]).toEqual([undefined, true, true]);
    // only the note's key, or another page, gives it back
    s.retry(at + 200 * RECOVER_MS);
    expect(s.lean).toBe(false);
    // a report from a counted tile (not enough for a step) restarts the quiet wait
    const s2 = new DecodeShortage();
    const at2 = shedTo20(s2, 1000);
    s2.report('c1', new Set(ids(20)), at2 + RECOVER_MS - 5000);
    expect(s2.tick(at2 + RECOVER_MS)).toBe(false);
    expect(s2.tick(at2 + 2 * RECOVER_MS - 5000)).toBe(true);
  });
  test('the steps come back in the order they were taken: 13 -> 20 -> all, and there it ends', () => {
    const s = new DecodeShortage();
    let at = shedTo20(s, 1000);
    const live = ids(20);
    at += SETTLED;
    expect(round(s, live, live, at, 0.5)).toEqual(['shed']);
    expect(s.ceiling).toBe(13);
    const back: (number | undefined)[] = [];
    for (let i = 1; i <= 2; i++) {
      expect(s.tick(at + i * RECOVER_MS)).toBe(true);
      back.push(s.ceiling);
    }
    expect(back).toEqual([20, undefined]);
    expect(s.tick(at + 3 * RECOVER_MS)).toBe(false);
    expect(s.lean).toBe(true);
  });
  test('back-off: a shortage that returns after a step up doubles the wait, up to 30 minutes', () => {
    const s = new DecodeShortage();
    let at = shedTo20(s, 1000);
    const waits: number[] = [];
    for (let i = 0; i < 6; i++) {
      at += s.recoverMs;
      expect(s.tick(at)).toBe(true); // 20 -> all
      expect(s.ceiling).toBeUndefined();
      at += SETTLED;
      const wall = ids(31);
      expect(round(s, wall, wall, at, 0.1)).toEqual(['shed']); // it returns
      waits.push(s.recoverMs);
      expect(s.tick(at + waits[i] - 1)).toBe(false);
    }
    expect(waits.map((w) => w / 60000)).toEqual([6, 12, 24, 30, 30, 30]);
    expect(RECOVER_MAX_MS).toBe(30 * 60000);
  });
  test('N9: 30 clean minutes with nothing left to give back forget the doubled wait - a shortage hours later is a first one', () => {
    const s = new DecodeShortage();
    let at = shedTo20(s, 1000);
    at += RECOVER_MS;
    s.tick(at); // 20 -> all
    at += SETTLED;
    const wall = ids(31);
    expect(round(s, wall, wall, at, 0.1)).toEqual(['shed']);
    expect(s.recoverMs).toBe(2 * RECOVER_MS);
    at += 2 * RECOVER_MS;
    expect(s.tick(at)).toBe(true); // all again, after 6 minutes
    expect(RELAX_MS).toBe(30 * 60000);
    expect(s.tick(at + RELAX_MS - 1000)).toBe(false);
    expect(s.recoverMs).toBe(2 * RECOVER_MS); // not yet
    expect(s.tick(at + RELAX_MS)).toBe(false);
    expect(s.recoverMs).toBe(RECOVER_MS);
    // ten hours later the page is short again: a first shortage, the wait is 3 minutes
    const later = at + 10 * 3600000;
    expect(round(s, wall, wall, later, 0.1)).toEqual(['shed']);
    expect(s.recoverMs).toBe(RECOVER_MS);
  });
  test('N3: time the tab was hidden is not quiet - coming back does not step up, the wait starts then', () => {
    const s = new DecodeShortage();
    const at = shedTo20(s, 1000);
    const back = at + 10 * 60000; // hidden for ten minutes: nobody reported, nobody looked
    s.resume(back);
    expect(s.tick(back + 1)).toBe(false);
    expect([s.ceiling, s.recoverMs]).toEqual([20, RECOVER_MS]);
    expect(s.tick(back + RECOVER_MS - 1)).toBe(false);
    expect(s.tick(back + RECOVER_MS)).toBe(true);
    expect(s.ceiling).toBeUndefined();
    // without it the first tick after the return would have stepped up
    const s2 = new DecodeShortage();
    const at2 = shedTo20(s2, 1000);
    expect(s2.tick(at2 + 10 * 60000 + 1)).toBe(true);
  });
  test('"נסה שוב את כולן" clears the ceiling AND the plain look, and the page is judged again only after it settled', () => {
    const s = new DecodeShortage();
    const at = shedTo20(s, 1000);
    s.retry(at + 5000);
    expect([s.ceiling, s.lean, s.active, s.stalled]).toEqual([undefined, false, false, false]);
    const wall = ids(31);
    expect(round(s, wall, wall, at + 5000 + SHED_SETTLE_MS - 1)).toEqual([]);
    expect(round(s, wall, wall, at + 5000 + SHED_SETTLE_MS)).toEqual(['lean']);
  });
});

test.describe('DecodeShortage H1 / N6: the state belongs to one page of one layout in one mode', () => {
  test('reset clears everything, the back-off and the marks too', () => {
    const s = new DecodeShortage();
    const wall = ids(31);
    round(s, wall, wall, 1000, 0.1);
    round(s, wall, wall, 1000 + SETTLED, 0.3);
    s.tick(1000 + SETTLED + RECOVER_MS);
    round(s, wall, wall, 1000 + 2 * SETTLED + RECOVER_MS, 0.1);
    expect(s.recoverMs).toBe(2 * RECOVER_MS);
    for (let i = 0; i < 3; i++) s.report('c1', new Set(ids(6)), 900000 + i * 15000);
    expect(s.own('c1')).toBe(true);
    expect(s.ownIds).toEqual(['c1']);
    s.reset();
    expect([s.lean, s.ceiling, s.active, s.stalled, s.recoverMs, s.own('c1')]).toEqual([false, undefined, false, false, RECOVER_MS, false]);
    // and it starts fresh: no settle left over
    expect(round(s, wall, wall, 5)).toEqual(['lean']);
  });
  test('N6 the same page: the same mode, full flag and layout with at least 80 % of the cameras in common', () => {
    const page = (o: Partial<ShortagePage> = {}): ShortagePage => ({ mode: 'grid', full: false, layout: '30', ids: ids(31), ...o });
    expect(PAGE_KEPT_PART).toBe(0.8);
    expect(shortageCarries(null, page())).toBe(false);
    expect(shortageCarries(page(), page({ ids: [...ids(31)].reverse() }))).toBe(true); // another order
    expect(shortageCarries(page(), page({ ids: ids(29) }))).toBe(true); // two cameras dropped out (the site, 13.12: 31 -> 29 -> 28 -> 31)
    expect(shortageCarries(page({ ids: ids(28) }), page())).toBe(true); // and came back
    expect(shortageCarries(page(), page({ ids: ids(25) }))).toBe(true); // 25 of 31 = 0.806
    expect(shortageCarries(page(), page({ ids: ids(24) }))).toBe(false); // the search box cut the page down: another page
    expect(shortageCarries(page(), page({ ids: [...ids(25), ...ids(6, 100)] }))).toBe(true); // six replaced
    expect(shortageCarries(page(), page({ ids: [...ids(24), ...ids(7, 100)] }))).toBe(false);
    expect(shortageCarries(page(), page({ ids: ids(31, 32) }))).toBe(false); // the next page of the wall
    expect(shortageCarries(page(), page({ mode: 'focus' }))).toBe(false);
    expect(shortageCarries(page(), page({ full: true }))).toBe(false);
    expect(shortageCarries(page(), page({ layout: '20' }))).toBe(false);
  });
  test('N6 reclamp keeps what was learned about the device and forgets the cameras that left', () => {
    const s = new DecodeShortage();
    const wall = ids(31);
    round(s, wall, wall, 1000, 0.1);
    round(s, wall, wall, 1000 + SETTLED, 0.3); // plain, 20 live
    s.tick(1000 + SETTLED + RECOVER_MS);
    round(s, wall, wall, 1000 + 2 * SETTLED + RECOVER_MS, 0.1); // relapse: the wait is doubled, 20 live again
    expect([s.lean, s.ceiling, s.recoverMs]).toEqual([true, 20, 2 * RECOVER_MS]);
    s.reclamp(new Set(ids(29)));
    expect([s.lean, s.ceiling, s.recoverMs]).toEqual([true, 20, 2 * RECOVER_MS]); // 29 cameras: all of it holds
    s.reclamp(new Set(ids(20)));
    expect([s.lean, s.ceiling, s.recoverMs]).toEqual([true, undefined, 2 * RECOVER_MS]); // the page is no larger than the ceiling
    // marks and stills of cameras that left go with them
    const m = new DecodeShortage();
    for (let i = 0; i < 6; i++) for (const c of ['c2', 'c5']) m.report(c, new Set(ids(6)), 1000 + i * 16100);
    expect(m.ownIds.sort()).toEqual(['c2', 'c5']);
    m.reclamp(new Set(['c1', 'c2', 'c3', 'c4', 'c6']));
    expect(m.ownIds).toEqual(['c2']);
  });
});

test.describe('the MSE group (lead 13.12): the page is fine, its MSE tiles are not', () => {
  // the mixed wall measured at the site: 26 WebRTC tiles recovered, 5 MSE tiles stayed at 0-6 pictures a second
  const wall = ids(31);
  const mseIds = ids(5, 27); // c27..c31
  const live = new Set(wall);
  const can = (list: string[], movable = true) => new Map(list.map((c) => [c, movable] as const));
  const say = (s: DecodeShortage, who: string[], now: number, mse: ReadonlyMap<string, boolean>, on: ReadonlySet<string> = live): ShortageStep[] =>
    who.map((c, i) => s.report(c, on, now + i * 10, 0.2, mse)).filter((x) => x != null);

  test('how many make the group starved: two thirds, of at least three', () => {
    expect(MSE_GROUP_MIN).toBe(3);
    expect([2, 3, 4, 5, 6, 9, 20].map((n) => mseGroupWide(n))).toEqual([null, 2, 3, 4, 4, 6, 14]);
  });
  test('5 MSE tiles of 31, all starved, WebRTC fine: asked to move to WebRTC - never marked per stream, nothing shed, no plain look', () => {
    const s = new DecodeShortage();
    expect(say(s, mseIds, 1000, can(mseIds))).toEqual([]); // the round is still open (26 tiles have not spoken)
    expect(say(s, mseIds, 1000 + SHED_COLLECT_MS, can(mseIds))).toEqual(['mse-move']);
    expect([...s.moving].sort()).toEqual([...mseIds].sort());
    expect(mseIds.some((c) => s.own(c))).toBe(false);
    expect([s.lean, s.ceiling, s.still.size, s.active]).toEqual([false, undefined, 0, false]); // nothing to show yet: no note
    // the move helped: they play over WebRTC, nobody reports - and many rounds later nothing was marked or taken
    expect(s.tick(1000 + RECOVER_MS + 60000)).toBe(false);
    expect(s.active).toBe(false);
  });
  test('the move did not help (back on MSE, or starved over WebRTC): those tiles become stills, the WebRTC tiles stay live', () => {
    const s = new DecodeShortage();
    say(s, mseIds, 1000, can(mseIds));
    say(s, mseIds, 1000 + SHED_COLLECT_MS, can(mseIds));
    const t = 1000 + SHED_COLLECT_MS + SETTLED;
    // three fell back to MSE, two play WebRTC and are starved there: all five still belong to the group
    const back = can(mseIds.slice(0, 3));
    expect(say(s, mseIds, t, back)).toEqual([]);
    expect(say(s, mseIds, t + SHED_COLLECT_MS, back)).toEqual(['mse-still']);
    expect([...s.still].sort()).toEqual([...mseIds].sort());
    expect([s.active, s.lean, s.ceiling]).toEqual([true, false, undefined]); // the note of "עוד" shows; the page budget is whole
    expect(wall.slice(0, 26).some((c) => s.still.has(c) || s.own(c))).toBe(false);
  });
  test('a tile that moved and is healthy over WebRTC leaves the group', () => {
    const s = new DecodeShortage();
    say(s, mseIds, 1000, can(mseIds));
    say(s, mseIds, 1000 + SHED_COLLECT_MS, can(mseIds));
    // four play WebRTC well; one fell back to MSE and is starved alone: its own stream's matter (a group of one is no group)
    let t = 1000 + SHED_COLLECT_MS + SETTLED;
    const steps: ShortageStep[] = [];
    for (let i = 0; i < 4; i++, t += 15000) steps.push(...say(s, ['c31'], t, can(['c31'])));
    expect(steps).toEqual(['stream']);
    expect(s.own('c31')).toBe(true);
    expect(s.still.size).toBe(0);
  });
  test('MSE tiles that cannot move (an MSE-only wall, H.265 this browser plays over MSE only): stills at once', () => {
    const s = new DecodeShortage();
    say(s, mseIds, 1000, can(mseIds, false));
    expect(say(s, mseIds, 1000 + SHED_COLLECT_MS, can(mseIds, false))).toEqual(['mse-still']);
    expect(s.still.size).toBe(5);
    expect(s.moving).toEqual([]);
  });
  test('some can move and some cannot: the first move, the others become stills in the same step', () => {
    const s = new DecodeShortage();
    const mse = new Map<string, boolean>([['c27', true], ['c28', true], ['c29', false], ['c30', false], ['c31', true]]);
    say(s, mseIds, 1000, mse);
    expect(say(s, mseIds, 1000 + SHED_COLLECT_MS, mse)).toEqual(['mse-move']);
    expect([...s.moving].sort()).toEqual(['c27', 'c28', 'c31']);
    expect([...s.still].sort()).toEqual(['c29', 'c30']);
  });
  test('two thirds are needed: 3 starved of 5 MSE tiles is not the group - each is marked for its own stream after three rounds', () => {
    const s = new DecodeShortage();
    const steps: ShortageStep[] = [];
    for (let i = 0; i < 7; i++) steps.push(...say(s, mseIds.slice(0, 3), 1000 + i * 16100, can(mseIds)));
    expect([...new Set(steps)]).toEqual(['stream']);
    expect(mseIds.map((c) => s.own(c))).toEqual([true, true, true, false, false]);
    expect([s.still.size, s.moving.length]).toEqual([0, 0]);
  });
  test('ONE bad MSE stream among healthy MSE tiles is still per stream', () => {
    const s = new DecodeShortage();
    const steps: ShortageStep[] = [];
    for (let i = 0; i < 4; i++) steps.push(...say(s, ['c29'], 1000 + i * 16000, can(mseIds)));
    expect(steps).toEqual(['stream']);
    expect(s.own('c29')).toBe(true);
    expect([s.still.size, s.moving.length, s.active]).toEqual([0, 0, false]);
  });
  test('fewer than three MSE tiles are no group, even when both are starved', () => {
    const s = new DecodeShortage();
    const two = ['c30', 'c31'];
    const steps: ShortageStep[] = [];
    for (let i = 0; i < 4; i++) steps.push(...say(s, two, 1000 + i * 16000, can(two)));
    expect(steps).toEqual(['stream']);
    expect([s.own('c30'), s.own('c31')]).toEqual([true, true]);
  });
  test('a wall-wide shortage is weighed first: every tile on MSE and starved takes the plain look, not the group steps', () => {
    const s = new DecodeShortage();
    expect(say(s, wall, 1000, can(wall))).toEqual(['lean']);
    expect([s.still.size, s.moving.length]).toEqual([0, 0]);
  });
  test('the same way back: the stills play again after 3 quiet minutes; a relapse doubles the wait; retry and reset clear them', () => {
    const s = new DecodeShortage();
    const none = can(mseIds, false);
    say(s, mseIds, 1000, none);
    say(s, mseIds, 1000 + SHED_COLLECT_MS, none);
    const t0 = 1000 + SHED_COLLECT_MS;
    expect(s.still.size).toBe(5);
    expect(s.tick(t0 + RECOVER_MS - 5000)).toBe(false);
    expect(s.tick(t0 + RECOVER_MS + 1000)).toBe(true);
    expect([s.still.size, s.active, s.recoverMs]).toEqual([0, false, RECOVER_MS]);
    // the shortage returns
    const t1 = t0 + RECOVER_MS + 1000 + SETTLED;
    say(s, mseIds, t1, none);
    expect(say(s, mseIds, t1 + SHED_COLLECT_MS, none)).toEqual(['mse-still']);
    expect(s.recoverMs).toBe(RECOVER_MS * 2);
    expect(s.tick(t1 + SHED_COLLECT_MS + RECOVER_MS + 1000)).toBe(false); // 3 minutes are not enough now
    expect(s.tick(t1 + SHED_COLLECT_MS + RECOVER_MS * 2 + 1000)).toBe(true);
    expect(s.still.size).toBe(0);
    // "נסה שוב את כולן"
    const t2 = t1 + SHED_COLLECT_MS + RECOVER_MS * 2 + 1000 + SETTLED;
    say(s, mseIds, t2, none);
    say(s, mseIds, t2 + SHED_COLLECT_MS, none);
    expect(s.still.size).toBe(5);
    s.retry(t2 + 60000);
    expect([s.still.size, s.moving.length, s.active]).toEqual([0, 0, false]);
    // and a tile that was moved may be asked to move again after a retry
    const t3 = t2 + 60000 + SETTLED;
    say(s, mseIds, t3, can(mseIds));
    expect(say(s, mseIds, t3 + SHED_COLLECT_MS, can(mseIds))).toEqual(['mse-move']);
    s.reset();
    expect([s.still.size, s.moving.length, s.recoverMs]).toEqual([0, 0, RECOVER_MS]);
  });
  test('after the stills a wall-wide shortage of the rest still takes its own steps', () => {
    const s = new DecodeShortage();
    const none = can(mseIds, false);
    say(s, mseIds, 1000, none);
    say(s, mseIds, 1000 + SHED_COLLECT_MS, none);
    const rest = wall.slice(0, 26);
    expect(say(s, rest, 1000 + SHED_COLLECT_MS + SETTLED, new Map(), new Set(rest))).toEqual(['lean']);
    expect([s.lean, s.still.size]).toEqual([true, 5]);
  });
});

test.describe('the MSE group, re-review N4 / N15: who belongs to it', () => {
  const wall = ids(31);
  const live = new Set(wall);
  const four = ids(4, 28); // c28..c31
  test('N4: a starved MSE tile that is reconnecting when the page is weighed still belongs (its report said MSE)', () => {
    const s = new DecodeShortage();
    // each tile is in the wall's MSE list only while it plays - when it reports. At the weighing only the reporter is.
    four.forEach((c, i) => expect(s.report(c, live, 1000 + i * 10, 0.1, new Map([[c, true]]), 'mse')).toBeNull());
    const step = s.report('c28', live, 1000 + SHED_COLLECT_MS, 0.1, new Map([['c28', true]]), 'mse');
    expect(step).toBe('mse-move'); // four of four, not "a group of one"
    expect([...s.moving].sort()).toEqual([...four].sort());
    expect(four.some((c) => s.own(c))).toBe(false);
  });
  test('N4: a tile that reports over WebRTC is not in the group, whatever the list says a moment later', () => {
    const s = new DecodeShortage();
    const steps: ShortageStep[] = [];
    for (let i = 0; i < 4; i++) for (const c of ['c1', 'c2']) steps.push(s.report(c, live, 1000 + i * 16100, 0.1, new Map(), 'webrtc'));
    expect(steps.filter((x) => x != null).every((x) => x === 'stream')).toBe(true);
    expect([s.moving.length, s.still.size]).toEqual([0, 0]);
  });
  test('N15: a tile that plays again over another transport is a new connection - its old complaint is dropped', () => {
    const three = ids(3, 29);
    const run = (playedVia: 'mse' | 'webrtc') => {
      const s = new DecodeShortage();
      three.forEach((c, i) => s.report(c, live, 1000 + i * 10, 0.1, new Map(three.map((x) => [x, true] as const)), 'mse'));
      s.played('c31', playedVia); // its own freeze fallback reconnected it
      const now = new Map(playedVia === 'mse' ? three.map((x) => [x, true] as const) : [['c29', true] as const, ['c30', true] as const]);
      return ['c29', 'c30'].map((c, i) => s.report(c, live, 1000 + SHED_COLLECT_MS + i * 10, 0.1, now, 'mse')).filter((x) => x != null);
    };
    expect(run('webrtc')).toEqual([]); // two MSE tiles left: no group, and c31 is not counted against the page
    expect(run('mse')).toEqual(['mse-move']); // the same transport: the complaint stands (three of three)
  });
});
