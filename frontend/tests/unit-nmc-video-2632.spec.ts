import { test, expect } from '@playwright/test';
import { connectVerdict, transportFallbackReason, WEBRTC_ANSWER_MS, WEBRTC_CONNECT_REMOTE_MS, webrtcAnswerMs } from '../src/api/video-policy';

// NMC-VIDEO-2632 (private diagnosis nmc_webrtc_diag_2026-12-12, read-only): the live player started its 5 s / 8 s ICE bound BEFORE it
// sent the offer, so go2rtc's slow answer (it first starts the camera's ffmpeg producer: 2.4 s median, p90 3.4 s, max 7.2 s at NMC) ate
// it and ICE often had 1-2 s left - 90 `ice_timeout` fallbacks to MSE in a day on a site where WebRTC works. The answer wait now has its
// own bound (setting `media.webrtc_answer_s`, 10 s by default) and its own reason (`answer_timeout`), and the ICE bound starts when the
// answer arrives. The pure decisions the player executes; Node only.

const LAN = 5000; // WEBRTC_CONNECT_MS (sw-live-player.ts)

test.describe('the answer bound is a setting with a sane default', () => {
  test('seconds from the settings read, bounded like the server (3..30), the default otherwise', () => {
    expect(WEBRTC_ANSWER_MS).toBe(10000);
    expect(webrtcAnswerMs(undefined)).toBe(10000);
    expect(webrtcAnswerMs(null)).toBe(10000);
    expect(webrtcAnswerMs('')).toBe(10000);
    expect(webrtcAnswerMs('abc')).toBe(10000);
    expect(webrtcAnswerMs(15)).toBe(15000);
    expect(webrtcAnswerMs('8')).toBe(8000);
    expect(webrtcAnswerMs(1)).toBe(3000);
    expect(webrtcAnswerMs(600)).toBe(30000);
  });
});

test.describe('the connect clock', () => {
  test('before the answer only the answer bound runs - however long the ICE bound is', () => {
    const offerAt = 1000;
    expect(connectVerdict({ offerAt, answerAt: 0, now: offerAt + 9999, answerMs: 10000, connectMs: LAN, reached: false })).toBe('');
    expect(connectVerdict({ offerAt, answerAt: 0, now: offerAt + 10000, answerMs: 10000, connectMs: LAN, reached: false })).toBe('answer_timeout');
    // an explicit choice (no ICE bound) still has the answer bound: go2rtc that never answers is not a 30 s spinner
    expect(connectVerdict({ offerAt, answerAt: 0, now: offerAt + 10000, answerMs: 10000, connectMs: 0, reached: false })).toBe('answer_timeout');
  });

  test('the ICE bound starts when the answer arrives (the NMC case: a 7.2 s answer leaves ICE its full 5 s)', () => {
    const offerAt = 0;
    const answerAt = 7200;
    expect(connectVerdict({ offerAt, answerAt, now: 7200 + 4999, answerMs: 10000, connectMs: LAN, reached: false })).toBe('');
    expect(connectVerdict({ offerAt, answerAt, now: 7200 + 5000, answerMs: 10000, connectMs: LAN, reached: false })).toBe('ice_timeout');
    // the old clock (from before the offer) called it at 5 s - before the answer had even arrived; now 5 s is still the answer wait
    expect(connectVerdict({ offerAt, answerAt: 0, now: 5000, answerMs: 10000, connectMs: LAN, reached: false })).toBe('');
  });

  test('the field distribution: with ICE needing 1.5 s after the answer, no answer time seen at NMC leads to a fallback', () => {
    for (const answer of [1200, 2370, 3400, 7200]) {
      const v = connectVerdict({ offerAt: 0, answerAt: answer, now: answer + 1500, answerMs: 10000, connectMs: LAN, reached: false });
      expect(v, `answer after ${answer} ms`).toBe('');
      // ... and the attempt is judged connected at that moment (a byte or `connected`), never again
      expect(connectVerdict({ offerAt: 0, answerAt: answer, now: answer + 60000, answerMs: 10000, connectMs: LAN, reached: true })).toBe('');
    }
  });

  test('connected (a byte, or the peer connection says so) is never a timeout; no ICE bound = only the first-frame cap decides', () => {
    expect(connectVerdict({ offerAt: 0, answerAt: 3000, now: 30000, answerMs: 10000, connectMs: LAN, reached: true })).toBe('');
    expect(connectVerdict({ offerAt: 0, answerAt: 3000, now: 30000, answerMs: 10000, connectMs: 0, reached: false })).toBe('');
  });

  test('the total stays bounded: answer bound + ICE bound at most (a wall tile on the remote channel: 10 s + 8 s)', () => {
    const answerMs = 10000;
    const lastAnswer = answerMs - 1;
    expect(connectVerdict({ offerAt: 0, answerAt: lastAnswer, now: lastAnswer + WEBRTC_CONNECT_REMOTE_MS, answerMs, connectMs: WEBRTC_CONNECT_REMOTE_MS, reached: false })).toBe('ice_timeout');
    expect(lastAnswer + WEBRTC_CONNECT_REMOTE_MS).toBeLessThan(answerMs + WEBRTC_CONNECT_REMOTE_MS);
  });
});

test.describe('the reason the MSE socket names', () => {
  test('an answer the video server did not give in time is `answer_timeout` - never an ICE miss, never the tab memory', () => {
    expect(transportFallbackReason('mse', false, false, true)).toBe('answer_timeout');
    expect(transportFallbackReason('mse', false, true, true)).toBe('answer_timeout');
    expect(transportFallbackReason('mse', true, false, false)).toBe('ice_timeout');
    expect(transportFallbackReason('mse', false, true, false)).toBe('ice_remembered');
    expect(transportFallbackReason('webrtc', false, false, true)).toBe('');
    expect(transportFallbackReason('mse', false, false)).toBe('');
  });
});
