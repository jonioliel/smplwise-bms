import { test, expect } from '@playwright/test';
import {
  detectH265,
  failureExpiry,
  h265GraceMs,
  h265Param,
  h265StepDown,
  H265_FAIL_KEY,
  H265_FAIL_TTL_MS,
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
  mseDecodeVerdict,
  mseFirstMediaMs,
  noteH265Failed,
  orderForH265,
  parseResolution,
  probeGeometry,
  probeH265,
  readH265Failures,
  resetH265Failures,
  rtcH265Verdict,
  smartCodecName,
  smartCodecWaitHe,
  withoutFailures,
  withoutH265,
  type H265Env,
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

test.describe('the 7-day memory of this device', () => {
  const T0 = Date.UTC(2026, 11, 12, 20, 0, 0);
  const UA = 'Chrome/143';

  test('remembered once per transport, read back, expired after 7 days, reset on demand', () => {
    const store = memoryStore();
    const o = { store, now: T0, ua: UA };
    expect(readH265Failures(o)).toEqual({});
    expect(noteH265Failed('webrtc', o)).toBe(true);
    expect(noteH265Failed('webrtc', { ...o, now: T0 + 1000 })).toBe(false); // already remembered: the date stays
    expect(readH265Failures(o)).toEqual({ webrtc: { at: T0, ua: UA } });
    expect(JSON.parse(store.m.get(H265_FAIL_KEY)!)).toEqual({ webrtc: { at: T0, ua: UA } });
    expect(failureExpiry({ at: T0, ua: UA })).toBe(T0 + H265_FAIL_TTL_MS);
    expect(H265_FAIL_TTL_MS).toBe(7 * 24 * 3600 * 1000);
    expect(readH265Failures({ ...o, now: T0 + H265_FAIL_TTL_MS - 1 }).webrtc).toBeTruthy();
    expect(readH265Failures({ ...o, now: T0 + H265_FAIL_TTL_MS })).toEqual({});
    expect(noteH265Failed('mse', o)).toBe(true);
    expect(Object.keys(readH265Failures(o)).sort()).toEqual(['mse', 'webrtc']);
    resetH265Failures({ store });
    expect(readH265Failures(o)).toEqual({});
  });

  test('another browser version, a future date or a damaged value starts over', () => {
    const store = memoryStore();
    noteH265Failed('mse', { store, now: T0, ua: UA });
    expect(readH265Failures({ store, now: T0, ua: 'Chrome/144' })).toEqual({});
    expect(readH265Failures({ store, now: T0 - 5000, ua: UA })).toEqual({});
    store.setItem(H265_FAIL_KEY, '{not json');
    expect(readH265Failures({ store, now: T0, ua: UA })).toEqual({});
    store.setItem(H265_FAIL_KEY, JSON.stringify({ webrtc: { at: 'yesterday', ua: UA } }));
    expect(readH265Failures({ store, now: T0, ua: UA })).toEqual({});
  });

  test('a remembered failure takes that transport out of the answer', () => {
    const both: H265Support = { webrtc: true, mse: true };
    expect(withoutFailures(both, {})).toEqual(both);
    expect(withoutFailures(both, { webrtc: { at: T0, ua: UA } })).toEqual({ webrtc: false, mse: true });
    expect(withoutFailures({ webrtc: false, mse: true }, { mse: { at: T0, ua: UA } })).toEqual({ webrtc: false, mse: false });
  });
});

test.describe('the step-down ladder (never a loop)', () => {
  const enc = { main: { codec: 'H.265' }, sub: { codec: 'H.264' } } as unknown as CameraEncoding;
  const ALL_H265 = { main: { codec: 'H.265' }, sub: { codec: 'H.265' } } as unknown as CameraEncoding;

  /** One viewer's walk on a device the probe says decodes `device`, where each transport in `breaks` receives H.265 and
   * decodes nothing. Returns the attempts as `transport:h265flag` and how many times the walk restarted. */
  function walk(device: H265Support, breaks: StepTransport[], encoding: CameraEncoding) {
    const store = memoryStore();
    const o = { store, now: Date.UTC(2026, 11, 12), ua: 'ua' };
    const downs = new Set<StepTransport>();
    const attempts: string[] = [];
    let restarts = 0;
    for (let guard = 0; guard < 10; guard++) {
      const support = withoutFailures(device, readH265Failures(o));
      const chain = orderForH265(lanLadder('main', 'auto', false), encoding, () => support, 'auto', 'auto');
      const first = chain[0];
      const flag = h265Param(support, first.transport);
      attempts.push(`${first.transport}:${flag}`);
      if (flag === '1' && breaks.includes(first.transport)) {
        noteH265Failed(first.transport, o);
        if (h265StepDown(first.transport, downs) === 'restart') {
          downs.add(first.transport);
          restarts += 1;
          continue;
        }
        attempts.push('ordinary-failure');
      }
      return { attempts, restarts, remembered: Object.keys(readH265Failures(o)).sort() };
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
