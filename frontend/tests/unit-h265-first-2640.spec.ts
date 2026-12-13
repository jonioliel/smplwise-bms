import { test, expect } from '@playwright/test';
import {
  detectH265,
  deviceWideH265Failure,
  failureExpiry,
  h265Blocked,
  h265EncodingSeen,
  h265EncodingToken,
  h265GraceMs,
  h265MemorySummary,
  h265Param,
  h265Probed,
  h265ProbePending,
  h265StepDown,
  h265StreamKey,
  H265_FAIL_KEY,
  H265_BUSY_TTL_MS,
  H265_FAIL_TTL_MS,
  H265_MAX_CAMS,
  H265_GRACE_MAX_MS,
  H265_GRACE_UNKNOWN_MS,
  HEVC_GO2RTC,
  hevcCodecString,
  hevcLevel,
  hevcMime,
  isDecodeError,
  isHevcAnswer,
  isHevcMime,
  isMediaFragment,
  isSmartCodec,
  mseCodecList,
  mseConstructor,
  mseDecodeVerdict,
  mseFirstMediaMs,
  noteH265Failed,
  noteH265Worked,
  orderForH265,
  parseResolution,
  primeH265Support,
  probeGeometry,
  probeH265,
  readH265Memory,
  resetH265Failures,
  rtcH265Verdict,
  shapeWideH265Failure,
  smartCodecName,
  smartCodecWaitHe,
  waitH265Probe,
  withoutFailures,
  withoutH265,
  type H265Env,
  type H265FailFacts,
  type H265Support,
} from '../src/api/h265-support';
import { lanLadder, type StepTransport } from '../src/api/video-policy';
import type { CameraEncoding } from '../src/api/types';

// H265-FIRST-2640: "H.265 first" - the device's own answer per transport (MediaCapabilities first, getCapabilities /
// isTypeSupported as the fallbacks, ManagedMediaSource on an iPhone), the 7-day memory of a transport that received H.265
// and decoded nothing, the step-down ladder (never a loop), the H.265+ (smart codec) tolerance, and the MSE helpers.
// Node only: every browser object is a mock. Real devices: NOT_RUN here (docs/changes/H265-FIRST-2640.md).

interface Asked {
  type: string;
  contentType: string;
  width: number;
  height: number;
  framerate: number;
  bitrate: number;
}

/** A browser as the probe sees it: what getCapabilities lists, what MediaCapabilities answers per type, what isTypeSupported
 * accepts, and which MSE class exists. `mc: 'throw-webrtc'` = a MediaCapabilities that does not know the `webrtc` type. */
function browser(o: {
  rtc: string[] | null;
  mc?: { webrtc?: boolean | 'throw'; mse?: boolean | ((codec: string) => boolean) } | null;
  mseTypes?: ((t: string) => boolean) | null;
  managed?: boolean;
}): { env: H265Env; asked: Asked[] } {
  const asked: Asked[] = [];
  const isTypeSupported = o.mseTypes ?? (() => false);
  const env: H265Env = {
    RTCRtpReceiver: o.rtc === null ? undefined : { getCapabilities: (kind: string) => (kind === 'video' ? { codecs: o.rtc!.map((mimeType) => ({ mimeType })) } : null) },
    MediaSource: o.mseTypes === null || o.managed ? undefined : { isTypeSupported },
    ManagedMediaSource: o.managed ? { isTypeSupported } : undefined,
    navigator: o.mc === null || o.mc === undefined ? { userAgent: 'x' } : {
      userAgent: 'x',
      mediaCapabilities: {
        decodingInfo: async (config: unknown) => {
          const c = config as { type: string; video: Omit<Asked, 'type'> };
          asked.push({ type: c.type, ...c.video });
          if (c.type === 'webrtc') {
            if (o.mc!.webrtc === 'throw' || o.mc!.webrtc === undefined) throw new TypeError('unknown type');
            return { supported: o.mc!.webrtc, smooth: o.mc!.webrtc, powerEfficient: o.mc!.webrtc };
          }
          const m = o.mc!.mse;
          if (m === undefined) throw new TypeError('x');
          return { supported: typeof m === 'function' ? m(c.video.contentType) : m, smooth: true, powerEfficient: true };
        },
      },
    },
  };
  return { env, asked };
}

const HEVC = /hvc1|hev1/;
const H265_ENTRY = { codec: 'H.265', profile: 'Main', resolution: '2560x1440', fps: 25 };

test.describe('detection per browser (mocked)', () => {
  test('Chrome with a hardware HEVC decoder: WebRTC and MSE, both by MediaCapabilities with the camera\'s own string', async () => {
    const { env, asked } = browser({ rtc: ['video/VP8', 'video/H264', 'video/H265'], mc: { webrtc: true, mse: true }, mseTypes: (t) => HEVC.test(t) || /avc1/.test(t) });
    const r = await probeH265(env, H265_ENTRY);
    expect(r.webrtc).toEqual({ ok: true, via: 'mediacapabilities', smooth: true, powerEfficient: true });
    expect(r.mse).toMatchObject({ ok: true, via: 'mediacapabilities' });
    expect(r.codec).toBe('hvc1.1.6.L150.B0');
    expect(asked.find((a) => a.type === 'webrtc')).toMatchObject({ contentType: 'video/H265', width: 2560, height: 1440, framerate: 25 });
    expect(asked.find((a) => a.type === 'media-source')?.contentType).toBe('video/mp4; codecs="hvc1.1.6.L150.B0"');
    expect(detectH265(env)).toEqual({ webrtc: true, mse: true }); // the quick answer agrees
  });

  test('Chrome without a hardware decoder: neither', async () => {
    const { env } = browser({ rtc: ['video/VP8', 'video/H264', 'video/AV1'], mc: { webrtc: false, mse: false }, mseTypes: (t) => /avc1/.test(t) });
    const r = await probeH265(env, H265_ENTRY);
    expect([r.webrtc.ok, r.mse.ok]).toEqual([false, false]);
    expect(detectH265(env)).toEqual({ webrtc: false, mse: false });
  });

  test('Edge (HEVC extension): MSE yes, WebRTC no - MediaCapabilities saying yes is not enough without H.265 in getCapabilities', async () => {
    const { env } = browser({ rtc: ['video/VP8', 'video/H264'], mc: { webrtc: true, mse: true }, mseTypes: (t) => HEVC.test(t) });
    const r = await probeH265(env, H265_ENTRY);
    expect(r.webrtc).toMatchObject({ ok: false, via: 'mediacapabilities' }); // the offer is built from getCapabilities
    expect(r.mse).toMatchObject({ ok: true, via: 'mediacapabilities' });
  });

  test('Firefox: no H.265 anywhere; a MediaCapabilities without the `webrtc` type falls back to getCapabilities', async () => {
    const { env } = browser({ rtc: ['video/VP8', 'video/H264'], mc: { webrtc: 'throw', mse: false }, mseTypes: () => false });
    const r = await probeH265(env, H265_ENTRY);
    expect(r.webrtc).toEqual({ ok: false, via: 'getcapabilities' });
    expect(r.mse).toMatchObject({ ok: false, via: 'mediacapabilities' });
  });

  test('Safari on a Mac (18+): both', async () => {
    const { env } = browser({ rtc: ['video/H264', 'video/H265'], mc: { webrtc: true, mse: true }, mseTypes: (t) => HEVC.test(t) });
    const r = await probeH265(env, { codec: 'H.265', profile: 'Main', resolution: '3840x2160', fps: 25 });
    expect([r.webrtc.ok, r.mse.ok, r.codec]).toEqual([true, true, 'hvc1.1.6.L150.B0']);
  });

  test('Safari on an iPhone: ManagedMediaSource only (no MediaSource) still counts as MSE', async () => {
    const { env, asked } = browser({ rtc: ['video/H264', 'video/H265'], mc: { webrtc: true, mse: true }, mseTypes: (t) => HEVC.test(t), managed: true });
    expect(env.MediaSource).toBeUndefined();
    const r = await probeH265(env, H265_ENTRY);
    expect([r.webrtc.ok, r.mse.ok]).toEqual([true, true]);
    expect(asked.some((a) => a.type === 'media-source')).toBe(true);
    expect(detectH265(env)).toEqual({ webrtc: true, mse: true }); // the quick answer reads ManagedMediaSource too
  });

  test('no MediaCapabilities (an older browser): getCapabilities and isTypeSupported with the camera\'s string first', async () => {
    const seen: string[] = [];
    const { env } = browser({ rtc: ['video/H264'], mc: null, mseTypes: (t) => (seen.push(t), t.includes('L120')) });
    const r = await probeH265(env, { codec: 'H.265', profile: 'Main', resolution: '1920x1080', fps: 25 });
    expect(r.webrtc).toEqual({ ok: false, via: 'getcapabilities' });
    expect(r.mse).toEqual({ ok: true, via: 'istypesupported' });
    expect(seen[0]).toBe('video/mp4; codecs="hvc1.1.6.L120.B0"');
    expect(detectH265(env).mse).toBe(false); // the quick answer only knows go2rtc's level 5.1 string
  });

  test('no WebRTC at all and no MSE at all: `none`, never a throw', async () => {
    const r = await probeH265({}, null);
    expect(r).toEqual({ webrtc: { ok: false, via: 'none' }, mse: { ok: false, via: 'none' }, codec: HEVC_GO2RTC });
    const broken: H265Env = { RTCRtpReceiver: { getCapabilities: () => { throw new Error('x'); } }, MediaSource: { isTypeSupported: () => { throw new Error('y'); } }, navigator: { mediaCapabilities: { decodingInfo: () => Promise.reject(new Error('z')) } } };
    const b = await probeH265(broken, H265_ENTRY);
    expect([b.webrtc.ok, b.mse.ok]).toEqual([false, false]);
  });
});

test.describe('the camera\'s HEVC codec string', () => {
  test('profile and level from the registry entry', () => {
    expect(hevcCodecString(H265_ENTRY)).toBe('hvc1.1.6.L150.B0');
    expect(hevcCodecString({ codec: 'H.265', profile: 'Main', resolution: '1920x1080', fps: 30 })).toBe('hvc1.1.6.L120.B0');
    expect(hevcCodecString({ codec: 'H.265', resolution: '640x360', fps: 20 })).toBe('hvc1.1.6.L63.B0');
    expect(hevcCodecString({ codec: 'H.265', resolution: '3840x2160', fps: 60 })).toBe('hvc1.1.6.L153.B0');
    expect(hevcCodecString({ codec: 'H.265', profile: 'Main10', resolution: '1920x1080', fps: 25 })).toBe('hvc1.2.4.L120.B0');
    expect(hevcCodecString({ codec: 'H.265', profile: 'Main' })).toBe('hvc1.1.6.L153.B0'); // no geometry: level 5.1
    expect(hevcCodecString({ codec: null, codec_raw: 'h265plus', resolution: '1920*1080', fps: 25 })).toBe('hvc1.1.6.L120.B0'); // Provision H.265+
    expect(hevcCodecString({ codec: 'H.264', resolution: '1920x1080' })).toBeNull();
    expect(hevcCodecString({ codec: 'H.265' })).toBeNull();
    expect(hevcCodecString(null)).toBeNull();
  });

  test('resolution and level helpers', () => {
    expect(parseResolution('2560x1440')).toEqual([2560, 1440]);
    expect(parseResolution('2560*1440')).toEqual([2560, 1440]);
    expect(parseResolution('2560×1440')).toEqual([2560, 1440]);
    expect(parseResolution('auto')).toBeNull();
    expect(hevcLevel(1920, 1080, 25)).toBe(120);
    expect(hevcLevel(1920, 1080, 0)).toBe(120); // unknown rate: 30
    expect(hevcLevel(8192, 4320, 120)).toBe(186);
    expect(probeGeometry(null)).toEqual({ width: 1920, height: 1080, framerate: 25, bitrate: 4147200 });
    expect(probeGeometry({ resolution: '320x240', fps: 1 }).bitrate).toBe(500000);
  });
});

/** A storage stand-in (localStorage's three methods). */
function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

test.describe('the 7-day memory of this device (re-review: per camera and stream shape; shape and device only on evidence)', () => {
  const T0 = Date.UTC(2026, 11, 12, 20, 0, 0);
  const UA = 'Chrome/143';
  const BIG = h265StreamKey({ codec: 'H.265', resolution: '3840x2160', fps: 25 }); // a 4K main: past a phone's decoder
  const STD = h265StreamKey({ codec: 'H.265', resolution: '2560x1440', fps: 25 });
  const SUB = h265StreamKey({ codec: 'H.265', resolution: '704x576', fps: 25 });
  const PLUS = h265StreamKey({ codec: 'H.265+', resolution: '704x576', fps: 25 });
  const both: H265Support = { webrtc: true, mse: true };
  const facts = (key: string, camera: string, more: Partial<H265FailFacts> = {}): H265FailFacts => ({ key, camera, framesArrived: true, probed: true, sure: true, ...more });
  const EMPTY = { failed: {}, worked: {}, tok: {} };

  test('format 3: kept per camera and shape, read back, expired after 7 days, reset on demand', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    expect(readH265Memory(o)).toEqual(EMPTY);
    expect(noteH265Failed('webrtc', facts(BIG, 'c1'), o)).toBe('stored');
    const o1 = { ...o, now: T0 + 1000 };
    expect(noteH265Failed('webrtc', facts(BIG, 'c1', { sure: false }), o1)).toBe('stored'); // the latest failure; sure stays sure
    expect(readH265Memory(o1).failed).toEqual({ webrtc: { [BIG]: { cams: { c1: { at: T0 + 1000, sure: true, busy: false } } } } });
    expect(JSON.parse(store.m.get(H265_FAIL_KEY)!)).toMatchObject({ v: 3, ua: UA });
    expect(failureExpiry({ at: T0 })).toBe(T0 + H265_FAIL_TTL_MS);
    expect(H265_FAIL_TTL_MS).toBe(7 * 24 * 3600 * 1000);
    expect(readH265Memory({ ...o, now: T0 + 1000 + H265_FAIL_TTL_MS - 1 }).failed.webrtc).toBeTruthy();
    expect(readH265Memory({ ...o, now: T0 + 1000 + H265_FAIL_TTL_MS })).toEqual(EMPTY);
    expect(noteH265Failed('mse', facts(STD, 'c2'), o1)).toBe('stored');
    expect(h265MemorySummary(readH265Memory(o1))).toEqual({ webrtc: { shapes: 1, deviceWide: false, stillPlays: [], until: T0 + 1000 + H265_FAIL_TTL_MS }, mse: { shapes: 1, deviceWide: false, stillPlays: [], until: T0 + 1000 + H265_FAIL_TTL_MS } });
    expect(resetH265Failures({ ...o1 })).toBe(2);
    expect(readH265Memory(o1)).toEqual(EMPTY);
    expect(h265MemorySummary(readH265Memory(o1))).toEqual({ webrtc: null, mse: null });
  });

  test('M1: cold memory - one sure failure rules out its camera only, never the shape (WebRTC and MSE)', () => {
    for (const t of ['webrtc', 'mse'] as const) {
      const store = memoryStore();
      const o = { store, now: T0, ua: UA };
      noteH265Failed(t, facts(STD, 'c1'), o); // MSE failures are always sure
      const m = readH265Memory(o);
      expect(h265Blocked(m, t, STD, 'c1')).toBe(true);
      expect(h265Blocked(m, t, STD, 'c7')).toBe(false); // the same shape on another camera keeps H.265
      expect(shapeWideH265Failure(m, t, STD)).toBe(false);
      expect(deviceWideH265Failure(m, t)).toBe(false);
      expect(withoutFailures(both, m, STD, 'c7')).toEqual(both);
    }
  });

  test('M1: sure failures from two cameras rule the shape out for every camera; a newer success on the shape lifts it (WebRTC and MSE)', () => {
    for (const t of ['webrtc', 'mse'] as const) {
      const store = memoryStore();
      const o = { store, now: T0, ua: UA };
      noteH265Worked(t, STD, 'c9', o); // the shape decoded once, then two cameras failed for sure after it
      noteH265Failed(t, facts(STD, 'c1'), { ...o, now: T0 + 1000 });
      noteH265Failed(t, facts(STD, 'c1'), { ...o, now: T0 + 1500 }); // the same camera twice is one camera
      expect(shapeWideH265Failure(readH265Memory({ ...o, now: T0 + 1500 }), t, STD)).toBe(false);
      noteH265Failed(t, facts(STD, 'c2'), { ...o, now: T0 + 2000 });
      let m = readH265Memory({ ...o, now: T0 + 2000 });
      expect(shapeWideH265Failure(m, t, STD)).toBe(true);
      expect(h265Blocked(m, t, STD, 'c7')).toBe(true);
      expect(h265Blocked(m, t, SUB, 'c7')).toBe(true); // two sure cameras since the last success: the device scope too
      noteH265Worked(t, STD, 'c3', { ...o, now: T0 + 3000 }); // H.265 decoded on the shape again
      m = readH265Memory({ ...o, now: T0 + 3000 });
      expect(shapeWideH265Failure(m, t, STD)).toBe(false);
      expect(deviceWideH265Failure(m, t)).toBe(false);
      expect(h265Blocked(m, t, STD, 'c7')).toBe(false);
      expect(h265Blocked(m, t, STD, 'c1')).toBe(true); // the cameras that failed keep their own entries
      expect(h265Blocked(m, t, STD, 'c2')).toBe(true);
    }
  });

  test('H1: a success never stops a failure from being kept for its camera, and clears only the camera that succeeded', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    noteH265Worked('webrtc', SUB, 'c1', o); // 15 tiles of a healthy wall decode
    expect(noteH265Failed('webrtc', facts(SUB, 'c16', { sure: false }), { ...o, now: T0 + 60_000 })).toBe('stored'); // tile 16 does not
    expect(noteH265Failed('webrtc', facts(SUB, 'c15', { sure: false }), { ...o, now: T0 + 60_000 })).toBe('stored');
    let m = readH265Memory({ ...o, now: T0 + 60_000 });
    expect(h265Blocked(m, 'webrtc', SUB, 'c16')).toBe(true); // remembered: the next open falls back at once
    expect(h265Blocked(m, 'webrtc', SUB, 'c2')).toBe(false); // the other 15 keep H.265
    noteH265Worked('webrtc', SUB, 'c15', { ...o, now: T0 + 120_000 }); // c15 decodes after all: only its entry goes
    m = readH265Memory({ ...o, now: T0 + 120_000 });
    expect(h265Blocked(m, 'webrtc', SUB, 'c15')).toBe(false);
    expect(h265Blocked(m, 'webrtc', SUB, 'c16')).toBe(true);
    expect(readH265Memory({ ...o, now: T0 + H265_FAIL_TTL_MS }).worked).toEqual({ webrtc: { [SUB]: T0 + 120_000 } });
    // one write a minute on a busy wall: a success inside the minute with nothing to forget changes nothing
    const before = store.m.get(H265_FAIL_KEY);
    noteH265Worked('webrtc', SUB, 'c4', { ...o, now: T0 + 130_000 });
    expect(store.m.get(H265_FAIL_KEY)).toBe(before);
  });

  test('reviewer scenario: a phone decodes the wall subs, its 4K mains fail - the subs keep H.265, the mains fall back', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    for (let i = 1; i <= 16; i++) noteH265Worked('webrtc', SUB, `c${i}`, o); // the wall
    // the single view on the LAN passes no key-frame interval: unsure failures, one per camera opened
    const kept = ['c1', 'c2', 'c3'].map((c, i) => noteH265Failed('webrtc', facts(BIG, c, { sure: false }), { ...o, now: T0 + 60_000 * (i + 1) }));
    expect(kept).toEqual(['stored', 'stored', 'stored']); // before the re-review: 'worked_recently' x3, nothing kept
    const m = readH265Memory({ ...o, now: T0 + 200_000 });
    expect(h265Blocked(m, 'webrtc', BIG, 'c1')).toBe(true);
    expect(deviceWideH265Failure(m, 'webrtc')).toBe(true); // three cameras failed since the last success
    expect(h265Blocked(m, 'webrtc', BIG, 'c9')).toBe(true); // a fourth camera's main falls back at once
    expect(h265Blocked(m, 'webrtc', SUB, 'c9')).toBe(false); // the subs decoded here: the device scope never takes them
    expect(h265Blocked(m, 'mse', BIG, 'c9')).toBe(false); // the other transport is untouched
  });

  test('reviewer scenario: a 16-tile H.265+ wall on a device that decodes nothing reaches the device scope in one load', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    for (let i = 1; i <= 16; i++) expect(noteH265Failed('webrtc', facts(PLUS, `c${i}`, { sure: false }), o)).toBe('stored'); // H.265+: never sure
    const m = readH265Memory(o);
    expect(Object.keys(m.failed.webrtc?.[PLUS].cams ?? {}).length).toBe(16); // none evicted
    expect(deviceWideH265Failure(m, 'webrtc')).toBe(true);
    expect(Array.from({ length: 17 }, (_, i) => h265Blocked(m, 'webrtc', PLUS, `c${i + 1}`)).every(Boolean)).toBe(true);
    expect(h265MemorySummary(m).webrtc).toEqual({ shapes: 1, deviceWide: true, stillPlays: [], until: T0 + H265_FAIL_TTL_MS });
    // two unsure cameras are not yet the device
    const two = memoryStore();
    noteH265Failed('webrtc', facts(PLUS, 'c1', { sure: false }), { ...o, store: two });
    noteH265Failed('webrtc', facts(PLUS, 'c2', { sure: false }), { ...o, store: two });
    expect(deviceWideH265Failure(readH265Memory({ ...o, store: two }), 'webrtc')).toBe(false);
  });

  test('H2: 64 cameras per shape; one more rules the shape out for every camera instead of dropping one', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    expect(H265_MAX_CAMS).toBe(64);
    for (let i = 1; i <= 65; i++) noteH265Failed('webrtc', facts(STD, `c${i}`, { sure: false }), o);
    noteH265Worked('webrtc', SUB, 'x1', { ...o, now: T0 + 10 }); // another shape decoded after them: no device scope
    const m = readH265Memory({ ...o, now: T0 + 10 });
    expect(Object.keys(m.failed.webrtc?.[STD].cams ?? {})).toEqual(Array.from({ length: 64 }, (_, i) => `c${i + 1}`));
    expect(m.failed.webrtc?.[STD].many).toBe(T0);
    expect(deviceWideH265Failure(m, 'webrtc')).toBe(false);
    expect(shapeWideH265Failure(m, 'webrtc', STD)).toBe(true);
    expect(h265Blocked(m, 'webrtc', STD, 'c99')).toBe(true);
    noteH265Worked('webrtc', STD, 'c2', { ...o, now: T0 + 20 }); // the shape decodes: the overflow mark is lifted
    expect(h265Blocked(readH265Memory({ ...o, now: T0 + 20 }), 'webrtc', STD, 'c99')).toBe(false);
  });

  test('a failure while another player decodes H.265 over the transport (decoders ran out) stays on its camera', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    for (const c of ['c13', 'c14', 'c15', 'c16']) noteH265Failed('webrtc', facts(SUB, c, { busy: true }), o);
    const m = readH265Memory(o);
    expect(h265Blocked(m, 'webrtc', SUB, 'c16')).toBe(true);
    expect(shapeWideH265Failure(m, 'webrtc', SUB)).toBe(false);
    expect(deviceWideH265Failure(m, 'webrtc')).toBe(false);
    expect(h265Blocked(m, 'webrtc', SUB, 'c1')).toBe(false);
    noteH265Failed('webrtc', facts(SUB, 'c16'), { ...o, now: T0 + 1000 }); // the same camera fails again alone: it counts now
    expect(readH265Memory({ ...o, now: T0 + 1000 }).failed.webrtc?.[SUB].cams.c16).toEqual({ at: T0 + 1000, sure: true, busy: false });
  });

  test('check 3 N1: a full list drops its oldest busy entry for a new failure, busy or not; no overflow mark from them', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    for (let i = 1; i <= 64; i++) noteH265Failed('webrtc', facts(SUB, `c${i}`, { sure: false, busy: true }), { ...o, now: T0 + i });
    expect(noteH265Failed('webrtc', facts(SUB, 'c65', { sure: false, busy: true }), { ...o, now: T0 + 100 })).toBe('stored'); // never dropped
    let m = readH265Memory({ ...o, now: T0 + 100 });
    expect(Object.keys(m.failed.webrtc?.[SUB].cams ?? {})).toHaveLength(64);
    expect(m.failed.webrtc?.[SUB].cams.c1).toBeUndefined(); // the oldest busy entry made room
    expect(h265Blocked(m, 'webrtc', SUB, 'c65')).toBe(true);
    // the review's case: then one camera fails alone (not busy, unsure) - it is kept for itself, the shape and device stay open
    noteH265Failed('webrtc', facts(SUB, 'c66', { sure: false }), { ...o, now: T0 + 200 });
    m = readH265Memory({ ...o, now: T0 + 200 });
    expect(m.failed.webrtc?.[SUB].many).toBeUndefined();
    expect(h265Blocked(m, 'webrtc', SUB, 'c66')).toBe(true);
    expect(shapeWideH265Failure(m, 'webrtc', SUB)).toBe(false);
    expect(deviceWideH265Failure(m, 'webrtc')).toBe(false);
    expect(h265Blocked(m, 'webrtc', SUB, 'c99')).toBe(false); // a healthy camera keeps H.265
    expect(h265Blocked(m, 'webrtc', STD, 'c99')).toBe(false);
  });

  test('check 3 N1: entries older than the shape\'s success make room; the mark only when 64 non-busy failures are newer than it', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    for (let i = 1; i <= 64; i++) noteH265Failed('webrtc', facts(STD, `c${i}`, { sure: false }), { ...o, now: T0 + i });
    noteH265Worked('webrtc', STD, 'x1', { ...o, now: T0 + 100 }); // the shape decoded after all 64
    noteH265Failed('webrtc', facts(STD, 'c65', { sure: false }), { ...o, now: T0 + 200 });
    let m = readH265Memory({ ...o, now: T0 + 200 });
    expect(m.failed.webrtc?.[STD].many).toBeUndefined();
    expect(m.failed.webrtc?.[STD].cams.c1).toBeUndefined(); // the oldest entry older than the success went
    expect(m.failed.webrtc?.[STD].cams.c65).toBeTruthy();
    // a list of 64 non-busy failures newer than the success: one more (even a busy one) marks the shape out for every camera
    const full = memoryStore();
    const f = { store: full, now: T0, ua: UA };
    noteH265Worked('webrtc', STD, 'x1', f);
    for (let i = 1; i <= 64; i++) noteH265Failed('webrtc', facts(STD, `c${i}`, { sure: false }), { ...f, now: T0 + 100 + i });
    expect(noteH265Failed('webrtc', facts(STD, 'c65', { sure: false, busy: true }), { ...f, now: T0 + 300 })).toBe('stored');
    m = readH265Memory({ ...f, now: T0 + 300 });
    expect(m.failed.webrtc?.[STD].many).toBe(T0 + 300);
    expect(Object.keys(m.failed.webrtc?.[STD].cams ?? {})).toHaveLength(64);
    expect(h265Blocked(m, 'webrtc', STD, 'c65')).toBe(true);
    expect(h265Blocked(m, 'webrtc', STD, 'c99')).toBe(true);
  });

  test('check 3 N2: the exemption of a shape that decoded here lapses once three of its cameras failed after its success', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    noteH265Worked('webrtc', PLUS, 'c0', o); // decoded here days ago, then the device stopped decoding (same browser version)
    const attempted: string[] = [];
    for (let i = 1; i <= 21; i++) {
      const now = T0 + 86_400_000 + i * 1000;
      if (h265Blocked(readH265Memory({ ...o, now }), 'webrtc', PLUS, `c${i}`)) continue; // a blocked camera never attempts
      attempted.push(`c${i}`);
      noteH265Failed('webrtc', facts(PLUS, `c${i}`, { sure: false }), { ...o, now }); // H.265+: never sure
    }
    expect(attempted).toEqual(['c1', 'c2', 'c3']); // before check 3: all 20 attempted and c21 still would
    const m = readH265Memory({ ...o, now: T0 + 86_400_000 + 30_000 });
    expect(deviceWideH265Failure(m, 'webrtc')).toBe(true);
    expect(h265Blocked(m, 'webrtc', PLUS, 'c21')).toBe(true);
    expect(h265MemorySummary(m).webrtc?.stillPlays).toEqual([]); // nothing still plays: the line says so
  });

  test('check 3 N3 + N4: a failure next to a decoding player never makes its camera sure, and lasts 24 hours', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    noteH265Failed('webrtc', facts(SUB, 'c1', { busy: true }), o); // sure while busy
    noteH265Failed('webrtc', facts(SUB, 'c2', { busy: true }), o);
    noteH265Failed('webrtc', facts(SUB, 'c1', { sure: false }), { ...o, now: T0 + 1000 }); // then unsure, alone
    expect(readH265Memory({ ...o, now: T0 + 1000 }).failed.webrtc?.[SUB].cams.c1).toEqual({ at: T0 + 1000, sure: false, busy: false });
    expect(H265_BUSY_TTL_MS).toBe(24 * 3600 * 1000);
    expect(h265MemorySummary(readH265Memory({ ...o, now: T0 + 1000 })).webrtc?.until).toBe(T0 + 1000 + H265_FAIL_TTL_MS);
    expect(readH265Memory({ ...o, now: T0 + H265_BUSY_TTL_MS - 1 }).failed.webrtc?.[SUB].cams.c2).toBeTruthy();
    expect(readH265Memory({ ...o, now: T0 + H265_BUSY_TTL_MS }).failed.webrtc?.[SUB].cams.c2).toBeUndefined();
    const busyOnly = memoryStore();
    noteH265Failed('mse', facts(SUB, 'c3', { busy: true }), { ...o, store: busyOnly });
    expect(h265MemorySummary(readH265Memory({ ...o, store: busyOnly })).mse?.until).toBe(T0 + H265_BUSY_TTL_MS);
  });

  test('check 3 N5: the summary names the sizes that still play under the device scope', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    noteH265Worked('webrtc', SUB, 'c1', o);
    for (const [i, c] of ['c1', 'c2', 'c3'].entries()) noteH265Failed('webrtc', facts(BIG, c, { sure: false }), { ...o, now: T0 + 1000 * (i + 1) });
    const s = h265MemorySummary(readH265Memory({ ...o, now: T0 + 5000 })).webrtc;
    expect(s?.deviceWide).toBe(true);
    expect(s?.stillPlays).toEqual(['704x576']);
  });

  test('check 3 N6: the encoding tokens of at most 512 cameras, the most recently written kept', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    for (let i = 1; i <= 520; i++) noteH265Failed('mse', facts(`k${i}`, `c${i}`, { token: `t${i}` }), { ...o, now: T0 + i });
    const tok = readH265Memory({ ...o, now: T0 + 600 }).tok;
    expect(Object.keys(tok)).toHaveLength(512);
    expect(tok.c520).toEqual({ v: 't520', at: T0 + 520 });
    expect(tok.c8).toBeUndefined();
    expect(tok.c9).toBeTruthy();
  });

  test('nothing is written without frames, or from an attempt that did not use the stream\'s own probe answer', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    expect(noteH265Failed('webrtc', facts(STD, 'c1', { framesArrived: false }), o)).toBe('no_frames'); // bytes but framesReceived 0
    expect(noteH265Failed('mse', facts(STD, 'c1', { framesArrived: false, sure: false }), o)).toBe('no_frames'); // the type was refused
    expect(noteH265Failed('webrtc', facts(STD, 'c1', { probed: false }), o)).toBe('not_probed'); // the generic / quick answer
    expect(store.m.has(H265_FAIL_KEY)).toBe(false);
  });

  test('M2: the generic key (no resolution, no profile) never counts as probed and is never stored', async () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    expect(h265StreamKey(null)).toBe('generic');
    expect(h265StreamKey({ codec: 'H.265' })).toBe('generic');
    expect(h265StreamKey({ codec: 'H.265+' })).toBe('generic+');
    await primeH265Support(); // the generic answer is in
    expect(h265Probed(null)).toBe(false);
    expect(h265Probed({ codec: 'H.265' })).toBe(false);
    expect(noteH265Failed('mse', facts('generic', 'c1'), o)).toBe('not_probed');
    expect(noteH265Failed('webrtc', facts('generic+', 'c1'), o)).toBe('not_probed');
    expect(store.m.has(H265_FAIL_KEY)).toBe(false);
    const own = { codec: 'H.265', resolution: '1920x1080', fps: 20 };
    await primeH265Support(own);
    expect(h265Probed(own)).toBe(true); // its own answer: a failure may be kept
  });

  test('M3: H.265+ is its own shape, and a camera whose encoding changed loses its entries', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    expect(PLUS).not.toBe(SUB);
    expect(PLUS).toBe(`${SUB}+`);
    expect(h265StreamKey({ codec: 'H.265', smart_codec: true, resolution: '704x576', fps: 25 })).toBe(PLUS);
    const was = { main: { codec: 'H.265+', resolution: '2560x1440', fps: 25 }, sub: { codec: 'H.265+', resolution: '704x576', fps: 25 } } as unknown as CameraEncoding;
    const now = { main: { codec: 'H.265', resolution: '2560x1440', fps: 25 }, sub: { codec: 'H.265', resolution: '704x576', fps: 25 } } as unknown as CameraEncoding;
    expect(h265EncodingToken(was)).not.toBe(h265EncodingToken(now));
    expect(h265EncodingToken(null)).toBe('');
    noteH265Failed('webrtc', facts(PLUS, 'c1', { token: h265EncodingToken(was) }), o);
    noteH265Failed('mse', facts(PLUS, 'c1', { token: h265EncodingToken(was) }), o);
    noteH265Failed('webrtc', facts(PLUS, 'c2', { sure: false, token: h265EncodingToken(was) }), o);
    expect(h265Blocked(readH265Memory(o), 'webrtc', SUB, 'c1')).toBe(false); // the plain H.265 shape is another stream
    expect(h265EncodingSeen('c1', h265EncodingToken(was), o)).toBe(false); // the same encoding: kept
    expect(h265Blocked(readH265Memory(o), 'webrtc', PLUS, 'c1')).toBe(true);
    expect(h265EncodingSeen('c1', h265EncodingToken(now), o)).toBe(true); // H.265+ switched off on the NVR
    const m = readH265Memory(o);
    expect(h265Blocked(m, 'webrtc', PLUS, 'c1')).toBe(false);
    expect(h265Blocked(m, 'mse', PLUS, 'c1')).toBe(false);
    expect(h265Blocked(m, 'webrtc', PLUS, 'c2')).toBe(true); // another camera keeps its own
    expect(h265EncodingSeen('c5', 'anything', o)).toBe(false); // nothing written for it: nothing to compare
  });

  test('L2: every write re-reads the stored value (two tabs merge); a full storage never leaves an older value to be read', () => {
    const store = memoryStore();
    const tabA = { store, now: T0, ua: UA };
    const tabB = { store, now: T0 + 5, ua: UA };
    noteH265Failed('webrtc', facts(STD, 'c1'), tabA);
    noteH265Failed('webrtc', facts(STD, 'c2', { sure: false }), tabB); // the other tab: merged, not overwritten
    expect(Object.keys(readH265Memory(tabB).failed.webrtc?.[STD].cams ?? {})).toEqual(['c1', 'c2']);
    // quota: setItem throws while an older value is stored - the older value goes, this page's copy is read
    const full = { ...memoryStore(), setItem: () => { throw new Error('QuotaExceededError'); } };
    full.m.set(H265_FAIL_KEY, store.m.get(H265_FAIL_KEY)!);
    const o = { store: full, now: T0 + 10, ua: UA };
    noteH265Failed('webrtc', facts(STD, 'c3'), o);
    expect(full.m.has(H265_FAIL_KEY)).toBe(false);
    expect(Object.keys(readH265Memory(o).failed.webrtc?.[STD].cams ?? {})).toEqual(['c1', 'c2', 'c3']);
    resetH265Failures({ store: full }); // this page's copy goes too
    expect(readH265Memory(o)).toEqual(EMPTY);
  });

  test('L3: an answer that never comes is waited for at most once per stream shape in this page; answers are kept for the tab', async () => {
    const g = globalThis as Record<string, unknown>;
    const saved = { navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), MediaSource: g.MediaSource, sessionStorage: g.sessionStorage };
    const session = memoryStore();
    try {
      Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'x', mediaCapabilities: { decodingInfo: () => new Promise(() => undefined) } }, configurable: true, writable: true });
      g.MediaSource = { isTypeSupported: () => true };
      const stuck = { codec: 'H.265', resolution: '1280x720', fps: 12 };
      expect(h265ProbePending(stuck)).toBe(true);
      const t0 = Date.now();
      await waitH265Probe(stuck, 40);
      expect(Date.now() - t0).toBeGreaterThanOrEqual(30);
      expect(h265ProbePending(stuck)).toBe(false); // the next player does not wait again
      expect(h265Probed(stuck)).toBe(false); // and it never writes a failure from the fallback answer
      // an answer that does come is kept in this tab's sessionStorage
      g.sessionStorage = session;
      Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'x' }, configurable: true, writable: true });
      const quick = { codec: 'H.265', resolution: '1280x720', fps: 15 };
      await primeH265Support(quick);
      expect(Object.keys(JSON.parse(session.m.get('sw.live.h265_probe') ?? '{}'))).toContain(h265StreamKey(quick));
    } finally {
      if (saved.navigator) Object.defineProperty(globalThis, 'navigator', saved.navigator);
      g.MediaSource = saved.MediaSource;
      g.sessionStorage = saved.sessionStorage;
    }
  });

  test('another browser version, a future date, a damaged value or the earlier formats start over', () => {
    const store = memoryStore();
    noteH265Failed('mse', facts(STD, 'c1'), { store, now: T0, ua: UA });
    expect(readH265Memory({ store, now: T0, ua: 'Chrome/144' })).toEqual(EMPTY);
    expect(readH265Memory({ store, now: T0 - 5000, ua: UA })).toEqual(EMPTY);
    store.setItem(H265_FAIL_KEY, '{not json');
    expect(readH265Memory({ store, now: T0, ua: UA })).toEqual(EMPTY);
    store.setItem(H265_FAIL_KEY, JSON.stringify({ webrtc: { at: T0, ua: UA } })); // format 1: one flag per transport
    expect(readH265Memory({ store, now: T0, ua: UA })).toEqual(EMPTY);
    store.setItem(H265_FAIL_KEY, JSON.stringify({ v: 2, failed: { webrtc: { [STD]: { at: T0, ua: UA, cams: ['c1'], sure: true } } }, worked: {} })); // format 2
    expect(readH265Memory({ store, now: T0, ua: UA })).toEqual(EMPTY);
    store.setItem(H265_FAIL_KEY, JSON.stringify({ v: 3, ua: UA, failed: { webrtc: { [STD]: { cams: { c1: { at: 'yesterday', sure: true } } } } } }));
    expect(readH265Memory({ store, now: T0, ua: UA })).toEqual(EMPTY);
  });

  test('"נסה H.265" on a camera forgets its own streams, and a device-wide state it is under', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    noteH265Failed('webrtc', facts(BIG, 'c1'), o);
    noteH265Failed('mse', facts(SUB, 'c4', { sure: false }), o);
    expect(resetH265Failures({ store, now: T0, ua: UA, camera: 'c1', keys: [BIG, SUB] })).toBe(2); // its shapes, whoever failed on them
    expect(readH265Memory(o).failed).toEqual({});
    noteH265Failed('webrtc', facts(BIG, 'c1'), o);
    noteH265Failed('webrtc', facts(STD, 'c2'), o);
    noteH265Failed('mse', facts(SUB, 'c4', { sure: false }), o);
    // c3 never failed, but the device-wide WebRTC state rules it out: its retry clears the failures behind that state
    expect(h265Blocked(readH265Memory(o), 'webrtc', SUB, 'c3')).toBe(true);
    expect(resetH265Failures({ store, now: T0, ua: UA, camera: 'c3', keys: [`${STD}x`] })).toBe(2);
    const m = readH265Memory(o);
    expect(h265Blocked(m, 'webrtc', SUB, 'c3')).toBe(false);
    expect(Object.keys(m.failed.mse?.[SUB].cams ?? {})).toEqual(['c4']); // another camera's unsure failure stays
  });

  test('F4: ManagedMediaSource (an iPhone) only for an H.265 attempt; H.264 keeps the path it had', () => {
    class MS {}
    class MMS {}
    expect(mseConstructor({ MediaSource: MS }, false)).toEqual({ ctor: MS, managed: false });
    expect(mseConstructor({ MediaSource: MS, ManagedMediaSource: MMS }, true)).toEqual({ ctor: MS, managed: false }); // a Mac: MediaSource
    expect(mseConstructor({ ManagedMediaSource: MMS }, true)).toEqual({ ctor: MMS, managed: true }); // an iPhone, H.265
    expect(mseConstructor({ ManagedMediaSource: MMS }, false)).toBeNull(); // an iPhone, H.264: no MSE, as before this task
    expect(mseConstructor({}, true)).toBeNull();
  });
});

test.describe('the step-down ladder (never a loop)', () => {
  // a size: the generic key (no resolution, no profile) is never remembered (re-review M2)
  const enc = { main: { codec: 'H.265', resolution: '2560x1440' }, sub: { codec: 'H.264' } } as unknown as CameraEncoding;
  const ALL_H265 = { main: { codec: 'H.265', resolution: '2560x1440' }, sub: { codec: 'H.265', resolution: '704x576' } } as unknown as CameraEncoding;

  /** One viewer's walk on a device the probe says decodes `device`, where each transport in `breaks` receives H.265 and
   * decodes nothing. The player's own reader: the device's answer, minus the memory for this stream, minus the transports
   * this walk stepped down from. Returns the attempts as `transport:h265flag` and how many times the walk restarted. */
  function walk(device: H265Support, breaks: StepTransport[], encoding: CameraEncoding) {
    const store = memoryStore();
    const o = { store, now: Date.UTC(2026, 11, 12), ua: 'ua' };
    const key = h265StreamKey(encoding.main as never);
    const downs = new Set<StepTransport>();
    const attempts: string[] = [];
    let restarts = 0;
    for (let guard = 0; guard < 10; guard++) {
      const m = withoutFailures(device, readH265Memory(o), key, 'c1');
      const support = { webrtc: m.webrtc && !downs.has('webrtc'), mse: m.mse && !downs.has('mse') };
      const chain = orderForH265(lanLadder('main', 'auto', false), encoding, () => support, 'auto', 'auto');
      const first = chain[0];
      const flag = h265Param(support, first.transport);
      attempts.push(`${first.transport}:${flag}`);
      if (flag === '1' && breaks.includes(first.transport)) {
        noteH265Failed(first.transport, { key, camera: 'c1', framesArrived: true, probed: true, sure: true }, o);
        if (h265StepDown(first.transport, downs) === 'restart') {
          downs.add(first.transport);
          restarts += 1;
          continue;
        }
        attempts.push('ordinary-failure');
      }
      const mem = readH265Memory(o).failed;
      return { attempts, restarts, remembered: (Object.keys(mem) as StepTransport[]).filter((t) => Object.keys(mem[t] ?? {}).length).sort() };
    }
    throw new Error('the walk looped');
  }

  test('decodes over WebRTC: the H.265 stream as it is', () => {
    expect(walk({ webrtc: true, mse: true }, [], enc)).toEqual({ attempts: ['webrtc:1'], restarts: 0, remembered: [] });
  });

  test('WebRTC said yes and decoded nothing: MSE as it is next', () => {
    expect(walk({ webrtc: true, mse: true }, ['webrtc'], enc)).toEqual({ attempts: ['webrtc:1', 'mse:1'], restarts: 1, remembered: ['webrtc'] });
  });

  test('both broke: the server\'s H.264 safety net (h265=0), at most two restarts', () => {
    expect(walk({ webrtc: true, mse: true }, ['webrtc', 'mse'], enc)).toEqual({ attempts: ['webrtc:1', 'mse:1', 'webrtc:0'], restarts: 2, remembered: ['mse', 'webrtc'] });
    // all H.265 (the sub too): the same walk - the flag, not an H.264 sub assumption, picks the safety net (the server transcodes)
    expect(walk({ webrtc: true, mse: true }, ['webrtc', 'mse'], ALL_H265).attempts.at(-1)).toBe('webrtc:0');
  });

  test('a device that decodes nothing never sends 1', () => {
    expect(walk({ webrtc: false, mse: false }, ['webrtc', 'mse'], enc)).toEqual({ attempts: ['webrtc:0'], restarts: 0, remembered: [] });
  });

  test('a second trip on the same transport continues the ordinary path (storage cleared under the memory)', () => {
    expect(h265StepDown('webrtc', new Set())).toBe('restart');
    expect(h265StepDown('webrtc', new Set<StepTransport>(['webrtc']))).toBe('continue');
    expect(h265StepDown('mse', new Set<StepTransport>(['webrtc']))).toBe('restart');
  });

  test('the device answer is read only for an H.265 stream', () => {
    let reads = 0;
    const reader = () => (reads++, { webrtc: false, mse: true });
    const h264 = { main: { codec: 'H.264' }, sub: { codec: 'H.264' } } as unknown as CameraEncoding;
    orderForH265(lanLadder('main', 'auto', false), h264, reader, 'auto', 'auto');
    expect(reads).toBe(0);
    expect(orderForH265(lanLadder('main', 'auto', false), enc, reader, 'auto', 'auto')[0].transport).toBe('mse');
    expect(reads).toBe(1);
  });
});

test.describe('the watchdogs never trip while waiting for a key frame', () => {
  test('WebRTC: failed only when frames arrive and none decodes for the whole grace', () => {
    const base = { bytes: 50_000, framesReceived: 40, decoded: 0, sinceFirstBytesMs: 0, graceMs: 19_000 };
    expect(rtcH265Verdict({ ...base, decoded: 1 })).toBe('ok');
    expect(rtcH265Verdict({ ...base, bytes: 0, sinceFirstBytesMs: 60_000 })).toBe('wait'); // nothing arrives: not a decode verdict
    expect(rtcH265Verdict({ ...base, framesReceived: 0, sinceFirstBytesMs: 60_000 })).toBe('wait'); // bytes but no frame assembled yet
    expect(rtcH265Verdict({ ...base, decoded: -1, sinceFirstBytesMs: 60_000 })).toBe('wait'); // the browser does not count
    expect(rtcH265Verdict({ ...base, sinceFirstBytesMs: 18_999 })).toBe('wait'); // inside the grace: the key frame may be one interval away
    expect(rtcH265Verdict({ ...base, sinceFirstBytesMs: 19_000 })).toBe('failed');
  });

  test('the grace: two key-frame intervals + 3 s (10-45 s); H.265+ the longest; unknown 20 s', () => {
    expect(h265GraceMs(2000, false)).toBe(10_000);
    expect(h265GraceMs(8000, false)).toBe(19_000);
    expect(h265GraceMs(30_000, false)).toBe(H265_GRACE_MAX_MS);
    expect(h265GraceMs(0, false)).toBe(H265_GRACE_UNKNOWN_MS);
    expect(h265GraceMs(2000, true)).toBe(45_000);
    expect(H265_GRACE_UNKNOWN_MS).toBe(20_000);
  });

  test('MSE: the first media fragment starts the watch (go2rtc sends it from a key frame); the no-media bound stretches for long GOPs', () => {
    const box = (type: string, size = 16) => {
      const b = new Uint8Array(size);
      new DataView(b.buffer).setUint32(0, size);
      for (let i = 0; i < 4; i++) b[4 + i] = type.charCodeAt(i);
      return b.buffer;
    };
    expect(isMediaFragment(box('moof'))).toBe(true);
    expect(isMediaFragment(box('styp'))).toBe(true);
    expect(isMediaFragment(box('ftyp'))).toBe(false); // the init segment: no frame yet
    expect(isMediaFragment(box('moov'))).toBe(false);
    expect(isMediaFragment(new ArrayBuffer(4))).toBe(false);
    expect(isMediaFragment(null)).toBe(false);
    expect(mseFirstMediaMs(20_000, 0, false)).toBe(20_000);
    expect(mseFirstMediaMs(20_000, 4000, false)).toBe(20_000);
    expect(mseFirstMediaMs(20_000, 20_000, false)).toBe(30_000);
    expect(mseFirstMediaMs(20_000, 90_000, false)).toBe(45_000);
    expect(mseFirstMediaMs(20_000, 0, true)).toBe(45_000);
  });

  test('MSE decode verdict: a frame = ok; a hidden tab waits; failed only after the grace', () => {
    const base = { readyState: 1, frames: 0, hidden: false, elapsedMs: 0, graceMs: 20_000 };
    expect(mseDecodeVerdict({ ...base, readyState: 2 })).toBe('ok');
    expect(mseDecodeVerdict({ ...base, frames: 3 })).toBe('ok');
    expect(mseDecodeVerdict({ ...base, hidden: true, elapsedMs: 99_000 })).toBe('wait');
    expect(mseDecodeVerdict({ ...base, elapsedMs: 19_999 })).toBe('wait');
    expect(mseDecodeVerdict({ ...base, frames: null, elapsedMs: 20_000 })).toBe('failed');
    expect([1, 2, 3, 4, null].map((c) => isDecodeError(c))).toEqual([false, false, true, true, false]);
  });
});

test.describe('H.265+ (smart codec) from the registry', () => {
  test('Hikvision SmartCodec, Provision h265plus / h265smart and the "+" spellings', () => {
    expect(isSmartCodec({ codec: 'H.265', smart_codec: true })).toBe(true); // Hikvision ISAPI SmartCodec enabled
    expect(isSmartCodec({ codec: 'H.265', smart_codec: false })).toBe(false);
    expect(isSmartCodec({ codec: 'H.265', codec_raw: 'h265plus' })).toBe(true); // Provision
    expect(isSmartCodec({ codec: null, codec_raw: 'h265smart' })).toBe(true);
    expect(isSmartCodec({ codec: 'H.265+' })).toBe(true);
    expect(isSmartCodec({ codec: 'H.264', codec_plus: true })).toBe(true);
    expect(isSmartCodec({ codec: 'H.265' })).toBe(false);
    expect(isSmartCodec(null)).toBe(false);
    expect(smartCodecName({ codec: 'H.265', smart_codec: true })).toBe('H.265+');
    expect(smartCodecName({ codec: null, codec_raw: 'h265plus' })).toBe('H.265+');
    expect(smartCodecName({ codec: 'H.264', codec_plus: true })).toBe('H.264+');
  });

  test('the line while it opens, in plain Hebrew; nothing for a plain stream', () => {
    expect(smartCodecWaitHe({ codec: 'H.265', smart_codec: true })).toBe('המצלמה משדרת H.265+ - פתיחה עשויה לקחת כמה שניות');
    expect(smartCodecWaitHe({ codec: 'H.265' })).toBe('');
  });
});

test.describe('what the player sends go2rtc', () => {
  const CODECS = ['avc1.640029', 'avc1.64002A', 'avc1.640033', 'hvc1.1.6.L153.B0', 'mp4a.40.2', 'mp4a.40.5', 'flac', 'opus'];
  const avcOnly = (t: string) => !HEVC.test(t);

  test('MSE codec list: 0 never offers H.265, 1 offers it even when the exact level is refused, empty = isTypeSupported', () => {
    expect(mseCodecList(CODECS, '0', () => true)).not.toContain('hvc1.1.6.L153.B0');
    expect(mseCodecList(CODECS, '1', avcOnly)).toContain('hvc1.1.6.L153.B0');
    expect(mseCodecList(CODECS, '', avcOnly)).not.toContain('hvc1.1.6.L153.B0');
    expect(mseCodecList(CODECS, '', () => true)).toEqual(CODECS);
    expect(mseCodecList(CODECS, '', () => { throw new Error('x'); })).toEqual([]);
  });

  test('source buffer type: go2rtc\'s level 5.1 swapped for the camera\'s own level only when that one is accepted', () => {
    const reply = 'video/mp4; codecs="hvc1.1.6.L153.B0,mp4a.40.2"';
    const upTo120 = (t: string) => !/L15\d/.test(t);
    expect(hevcMime(reply, 'hvc1.1.6.L120.B0', upTo120)).toBe('video/mp4; codecs="hvc1.1.6.L120.B0,mp4a.40.2"');
    expect(hevcMime(reply, 'hvc1.1.6.L120.B0', () => true)).toBe(reply); // accepted as is
    expect(hevcMime(reply, null, upTo120)).toBe(reply);
    expect(hevcMime(reply, 'hvc1.1.6.L150.B0', upTo120)).toBe(reply); // neither accepted: the reply, the browser decides
    expect(hevcMime('video/mp4; codecs="hev1.1.6.L153.B0"', 'hvc1.1.6.L93.B0', upTo120)).toBe('video/mp4; codecs="hev1.1.6.L93.B0"');
    expect(hevcMime('video/mp4; codecs="avc1.640029"', 'hvc1.1.6.L120.B0', () => false)).toBe('video/mp4; codecs="avc1.640029"');
    expect(isHevcMime(reply)).toBe(true);
    expect(isHevcMime('video/mp4; codecs="avc1.640029,mp4a.40.2"')).toBe(false);
    expect(isHevcMime('video/H265')).toBe(true);
  });

  test('a WebRTC answer that carries H.265; an offer without it', () => {
    const answer = (video: string[]) => ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'a=rtpmap:111 opus/48000/2', `m=video 9 UDP/TLS/RTP/SAVPF 96 97`, ...video].join('\r\n');
    expect(isHevcAnswer(answer(['a=rtpmap:96 H265/90000', 'a=rtpmap:97 rtx/90000']))).toBe(true);
    expect(isHevcAnswer(answer(['a=rtpmap:96 H264/90000']))).toBe(false);
    expect(isHevcAnswer(answer(['a=rtpmap:96 H264/90000', 'a=rtpmap:98 H265/90000']))).toBe(false);
    expect(isHevcAnswer('v=0\r\nm=video 0 UDP/TLS/RTP/SAVPF 96\r\na=rtpmap:96 H265/90000')).toBe(false); // rejected section
    expect(isHevcAnswer('')).toBe(false);
    expect(withoutH265([{ mimeType: 'video/H264' }, { mimeType: 'video/H265' }, { mimeType: 'video/hevc' }, { mimeType: 'video/rtx' }])).toEqual([{ mimeType: 'video/H264' }, { mimeType: 'video/rtx' }]);
  });
});
