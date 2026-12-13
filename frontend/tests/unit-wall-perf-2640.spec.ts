import { test, expect } from '@playwright/test';
import { DECODE_HEALTH_POLL_MS, DECODE_STARVED_AFTER, EDGE_JUMP_WINDOW_MS, decodeHealth, edgeJumpsStarved, mseStarved, type RtpMark } from '../src/api/video-policy';
import { SHED_MIN_LIVE, shedLive } from '../src/screens/wall-paging';

// WALL-PERF-2640 (measured 12-13.12, private note wall_perf_rootcause_2026-12-13): a viewing device that cannot decode its wall does
// not slow down gracefully. Over WebRTC every frame still arrives (25 a second, nothing lost) while the browser decodes a few and asks
// for a key frame 3-4 times a second; over MSE the playhead falls behind a buffer that keeps growing. The pure decisions: reading that
// signature from the counters, and how many live tiles a page keeps. Node only; the numbers are the measured ones.

const mark = (at: number, received: number, decoded: number, pli: number, lost = 0): RtpMark => ({ at, received, decoded, pli, lost });

test.describe('decodeHealth: the starved signature of a WebRTC tile', () => {
  test('the measured 31-tile wall: 25 received, 3 decoded, 3.3 key frame requests a second, no loss', () => {
    expect(decodeHealth(mark(0, 1000, 1000, 10), mark(5000, 1125, 1015, 26))).toBe('starved');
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
  test('never judged: the first sample, a short span, a restarted counter, a stream that barely arrives, packet loss', () => {
    expect(decodeHealth(null, mark(5000, 125, 10, 20))).toBe('unknown');
    expect(decodeHealth(mark(0, 0, 0, 0), mark(1500, 40, 3, 6))).toBe('unknown');
    expect(decodeHealth(mark(0, 900, 900, 50), mark(5000, 125, 10, 20))).toBe('unknown');
    expect(decodeHealth(mark(0, 0, 0, 0), mark(5000, 10, 1, 20))).toBe('unknown');
    expect(decodeHealth(mark(0, 0, 0, 0, 0), mark(5000, 125, 10, 20, 3))).toBe('unknown'); // a lossy network asks for key frames too
  });
  test('the player speaks after 15 s of it', () => {
    expect(DECODE_HEALTH_POLL_MS * DECODE_STARVED_AFTER).toBe(15000);
  });
});

test.describe('the MSE face of the same shortage', () => {
  test('a frozen playhead whose buffer kept growing is the device; one with no new data is the stream', () => {
    expect(mseStarved({ t: 10, end: 12, at: 0 }, 20)).toBe(true);
    expect(mseStarved({ t: 10, end: 12, at: 0 }, 12.4)).toBe(false);
    expect(mseStarved(null, 20)).toBe(false);
  });
  test('thrown to the live edge three times within 20 s', () => {
    expect(edgeJumpsStarved([1000, 8000, 15000], 15000)).toBe(true);
    expect(edgeJumpsStarved([1000, 8000], 15000)).toBe(false);
    expect(edgeJumpsStarved([1000, 8000, 15000], 1000 + EDGE_JUMP_WINDOW_MS + 1)).toBe(false); // the first one is too old
  });
});

test.describe('shedLive: how many live tiles the page keeps', () => {
  test('a quarter of the live tiles (at least 2) must say so', () => {
    expect(shedLive(31, 7)).toBeNull();
    expect(shedLive(31, 8)).toBe(20);
    expect(shedLive(6, 1)).toBeNull();
    expect(shedLive(6, 2)).toBe(4);
  });
  test('two thirds a step, down to the floor, and never below it', () => {
    const steps: number[] = [];
    for (let live = 31; ; ) {
      const next = shedLive(live, live);
      if (next == null) break;
      steps.push(next);
      live = next;
    }
    expect(steps).toEqual([20, 13, 8, 5, 4]);
    expect(shedLive(SHED_MIN_LIVE, SHED_MIN_LIVE)).toBeNull();
    expect(shedLive(1, 1)).toBeNull();
  });
});
