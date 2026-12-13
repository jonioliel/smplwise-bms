/**
 * LIVE-H265-2341 / H265-FIRST-2640 - can THIS device decode H.265 (HEVC) live video, per transport. The answer is the
 * device's, never a browser name: Chrome (136+) and Edge decode H.265 over MSE when the machine has a hardware HEVC decoder,
 * Chrome over WebRTC too (with the hardware decoder), Safari (18+) on both; Firefox does not. The player tells the server,
 * per attempt, whether the transport it is about to use decodes H.265 (`?h265=1|0` on the live socket); with `1` the
 * camera's H.265 stream is served as it is, with `0` the server picks the safety net (routers/media.py `live_ws`,
 * services/live_codec.py): the other profile when it is H.264, else an H.264 variant go2rtc transcodes, else a refusal with
 * a Hebrew reason - and the installation setting `media.h265_policy` (אוטומטי / תמיד זרם משני / תמיד המרה / כבוי) decides
 * which of those are allowed.
 *
 * How the device is asked (H265-FIRST-2640):
 *  - MediaCapabilities.decodingInfo first: type `webrtc` with `video/H265`, and type `media-source` with the camera's real
 *    fMP4 codec string (built from the registry's profile, resolution and frame rate - `hevcCodecString`), else go2rtc's;
 *  - the fallbacks when it does not answer: RTCRtpReceiver.getCapabilities('video') for WebRTC (it is also what the offer is
 *    built from, so WebRTC needs it to list H.265 whatever MediaCapabilities says), and isTypeSupported for MSE - on
 *    MediaSource, or ManagedMediaSource on an iPhone (iOS 17.1+, where MediaSource is absent);
 *  - what the device really did: a stream that arrived over a transport and decoded nothing (the player's watchdogs) is
 *    remembered for 7 days per stream SHAPE (`noteH265Failed`, review F1: only with frames, from the stream's own probe
 *    answer, and when nothing decoded there lately; the whole transport only after two cameras failed for sure), and the
 *    flag reads `0` for that stream there; Settings › Video and media shows it and offers the reset, and the player offers
 *    "נסה H.265" on the camera itself (`resetH265Failures`).
 *
 * Pure functions with the browser objects passed in (the unit spec mocks them); the cached readers at the end use the
 * real ones.
 */
import type { CameraEncoding } from './types';
import type { Profile, StepTransport, VideoStep } from './video-policy';
import { tr } from '../i18n/msg/api-video';

export interface H265Support {
  /** WebRTC: getCapabilities lists H.265 (the offer can carry it) and MediaCapabilities, when it answers, says it decodes */
  webrtc: boolean;
  /** MSE: MediaCapabilities (`media-source`), else isTypeSupported (MediaSource, or ManagedMediaSource on an iPhone) */
  mse: boolean;
}

/** go2rtc's H.265 codec string: it always answers MSE with `hvc1.1.6.L153.B0` (Main profile, level 5.1). */
export const HEVC_GO2RTC = 'hvc1.1.6.L153.B0';
/** The fMP4 types tried by isTypeSupported when the camera's own string is unknown (go2rtc's, its hev1 twin, a bare one). */
const HEVC_MSE_TYPES = [`video/mp4; codecs="${HEVC_GO2RTC}"`, 'video/mp4; codecs="hev1.1.6.L153.B0"', 'video/mp4; codecs="hvc1"'];

interface DecodingInfo {
  supported?: boolean;
  smooth?: boolean;
  powerEfficient?: boolean;
}
interface MseLike {
  isTypeSupported?: (type: string) => boolean;
}

export interface H265Env {
  RTCRtpReceiver?: { getCapabilities?: (kind: string) => { codecs?: { mimeType?: string }[] } | null } | undefined;
  MediaSource?: MseLike | undefined;
  /** Safari's ManagedMediaSource: the only MSE an iPhone has (iOS 17.1+) */
  ManagedMediaSource?: MseLike | undefined;
  navigator?: { mediaCapabilities?: { decodingInfo?: (config: unknown) => Promise<DecodingInfo> }; userAgent?: string } | undefined;
}

/** The fields of a registry stream entry that the probe reads (api/types StreamEncoding, nvr-settings StreamEncoding). */
export interface HevcStreamInfo {
  codec?: string | null;
  codec_raw?: string | null;
  profile?: string | null;
  resolution?: string | null;
  fps?: number | null;
  reason?: string;
  /** the vendor's smart codec (Hikvision H.265+ / H.264+ "SmartCodec", Provision `h265plus` / `h265smart`) */
  smart_codec?: boolean | null;
  /** nvr-settings' "+" variant flag */
  codec_plus?: boolean | null;
}

/** The MSE implementation of this device: MediaSource, else ManagedMediaSource (an iPhone). */
function mseImpl(env: H265Env | undefined): MseLike | null {
  try {
    if (typeof env?.MediaSource?.isTypeSupported === 'function') return env.MediaSource;
    if (typeof env?.ManagedMediaSource?.isTypeSupported === 'function') return env.ManagedMediaSource;
  } catch {
    /* a throwing getter: no MSE */
  }
  return null;
}

/** RTCRtpReceiver.getCapabilities('video') lists H.265: true / false, null when the API is missing (no WebRTC). */
function rtcListsH265(env: H265Env | undefined): boolean | null {
  try {
    const get = env?.RTCRtpReceiver?.getCapabilities;
    if (typeof get !== 'function') return null;
    const caps = get.call(env!.RTCRtpReceiver, 'video');
    return !!caps?.codecs?.some((c) => /^video\/(h265|hevc)$/i.test(c?.mimeType ?? ''));
  } catch {
    return false;
  }
}

function typesSupported(impl: MseLike | null, types: string[]): boolean {
  if (!impl?.isTypeSupported) return false;
  return types.some((t) => {
    try {
      return !!impl.isTypeSupported!.call(impl, t);
    } catch {
      return false;
    }
  });
}

const mp4 = (codec: string) => `video/mp4; codecs="${codec}"`;

/** The quick answer without MediaCapabilities (synchronous): getCapabilities and isTypeSupported only. */
export function detectH265(env: H265Env | undefined = globalThis as unknown as H265Env): H265Support {
  return { webrtc: rtcListsH265(env) === true, mse: typesSupported(mseImpl(env), HEVC_MSE_TYPES) };
}

// ---------- the camera's codec string ----------

/** HEVC levels: [level_idc (= level x 30), MaxLumaPs, MaxLumaSr] (ITU-T H.265 Annex A, Main tier). */
const HEVC_LEVELS: [number, number, number][] = [
  [60, 122880, 3686400],
  [63, 245760, 7372800],
  [90, 552960, 16588800],
  [93, 983040, 33177600],
  [120, 2228224, 66846720],
  [123, 2228224, 133693440],
  [150, 8912896, 267386880],
  [153, 8912896, 534773760],
  [156, 8912896, 1069547520],
  [180, 35651584, 1069547520],
  [183, 35651584, 2139095040],
  [186, 35651584, 4278190080],
];

/** "2560x1440" / "2560*1440" / "2560×1440" → [w, h]; null when unreadable. */
export function parseResolution(v: string | null | undefined): [number, number] | null {
  const m = /(\d{2,5})\s*[x×*X]\s*(\d{2,5})/.exec(v ?? '');
  if (!m) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  return w > 0 && h > 0 ? [w, h] : null;
}

/** The smallest HEVC level (level_idc) whose picture size and luma rate hold `w`x`h` at `fps`. */
export function hevcLevel(w: number, h: number, fps: number): number {
  const ps = w * h;
  const sr = ps * (fps > 0 ? fps : 30);
  for (const [idc, maxPs, maxSr] of HEVC_LEVELS) if (ps <= maxPs && sr <= maxSr) return idc;
  return HEVC_LEVELS[HEVC_LEVELS.length - 1][0];
}

/** Is this registry entry an H.265 stream (the same folding as `streamCodec`)? */
function isHevcEntry(e: HevcStreamInfo | null | undefined): boolean {
  const raw = e?.codec || e?.codec_raw || '';
  if (!raw) return e?.reason === 'h265';
  const n = foldCodec(raw);
  return n === 'h265' || n === 'hevc' || n === 'hvc1' || n === 'hev1';
}

/** The vendor spellings folded to a family token: "H.265+", "SmartH265", Provision's "h265plus" / "h265smart" → "h265". */
function foldCodec(raw: string): string {
  return raw.toLowerCase().replace(/[.+\- ]/g, '').replace('smart', '').replace(/plus$/, '');
}

/**
 * The fMP4 codec string of the camera's H.265 stream (`hvc1.<profile>.<compat>.L<level>.B0`): Main → `1.6`, Main 10 →
 * `2.4`; the level from the resolution and frame rate (Main tier). Null when the entry is not H.265 or says nothing the
 * string could be built from (the probe then asks with go2rtc's own `hvc1.1.6.L153.B0`).
 */
export function hevcCodecString(e: HevcStreamInfo | null | undefined): string | null {
  if (!e || !isHevcEntry(e)) return null;
  const res = parseResolution(e.resolution);
  const profile = String(e.profile ?? '');
  if (!res && !profile) return null;
  const main10 = /main\s*-?\s*10/i.test(profile);
  const level = res ? hevcLevel(res[0], res[1], Number(e.fps) || 0) : 153;
  return `hvc1.${main10 ? '2.4' : '1.6'}.L${level}.B0`;
}

interface ProbeGeometry {
  width: number;
  height: number;
  framerate: number;
  bitrate: number;
}

/** The video configuration MediaCapabilities needs (all five fields: a missing one may throw a TypeError). */
export function probeGeometry(e: HevcStreamInfo | null | undefined): ProbeGeometry {
  const res = parseResolution(e?.resolution) ?? [1920, 1080];
  const framerate = Number(e?.fps) > 0 ? Number(e?.fps) : 25;
  const bitrate = Math.round(Math.min(20_000_000, Math.max(500_000, res[0] * res[1] * framerate * 0.08)));
  return { width: res[0], height: res[1], framerate, bitrate };
}

// ---------- the probe (MediaCapabilities first) ----------

type H265Via = 'mediacapabilities' | 'getcapabilities' | 'istypesupported' | 'none';

interface H265TransportProbe {
  ok: boolean;
  /** which API decided */
  via: H265Via;
  /** MediaCapabilities' extra answers, when it answered */
  smooth?: boolean;
  powerEfficient?: boolean;
}

export interface H265Report {
  webrtc: H265TransportProbe;
  mse: H265TransportProbe;
  /** the fMP4 codec string the MSE probe asked about */
  codec: string;
}

async function decodingInfo(env: H265Env | undefined, config: unknown): Promise<DecodingInfo | null> {
  const mc = env?.navigator?.mediaCapabilities;
  if (typeof mc?.decodingInfo !== 'function') return null;
  try {
    const r = await mc.decodingInfo.call(mc, config);
    return r && typeof r.supported === 'boolean' ? r : null;
  } catch {
    return null; // an unknown type (`webrtc` in an older browser) or a refused configuration: the fallback decides
  }
}

const extras = (i: DecodingInfo) => ({ ...(typeof i.smooth === 'boolean' ? { smooth: i.smooth } : {}), ...(typeof i.powerEfficient === 'boolean' ? { powerEfficient: i.powerEfficient } : {}) });

/**
 * The device's answer per transport for one stream (`entry`: the registry's H.265 entry; absent = a generic 1080p25 H.265
 * stream). WebRTC: MediaCapabilities (`webrtc`, `video/H265`) and getCapabilities must both agree when MediaCapabilities
 * answers (the offer is built from getCapabilities); getCapabilities alone otherwise. MSE: MediaCapabilities
 * (`media-source`, the real codec string) when it answers and an MSE implementation exists; isTypeSupported over the real
 * string and go2rtc's otherwise.
 */
export async function probeH265(env: H265Env | undefined = globalThis as unknown as H265Env, entry?: HevcStreamInfo | null): Promise<H265Report> {
  const codec = hevcCodecString(entry) ?? HEVC_GO2RTC;
  const geo = probeGeometry(entry);
  const lists = rtcListsH265(env);
  const impl = mseImpl(env);
  const [rtcInfo, mseInfo] = await Promise.all([
    lists === null ? Promise.resolve(null) : decodingInfo(env, { type: 'webrtc', video: { contentType: 'video/H265', ...geo } }),
    impl ? decodingInfo(env, { type: 'media-source', video: { contentType: mp4(codec), ...geo } }) : Promise.resolve(null),
  ]);
  const webrtc: H265TransportProbe = lists === null ? { ok: false, via: 'none' }
    : rtcInfo ? { ok: !!rtcInfo.supported && lists, via: 'mediacapabilities', ...extras(rtcInfo) }
      : { ok: lists, via: 'getcapabilities' };
  const mse: H265TransportProbe = !impl ? { ok: false, via: 'none' }
    : mseInfo ? { ok: !!mseInfo.supported, via: 'mediacapabilities', ...extras(mseInfo) }
      : { ok: typesSupported(impl, [mp4(codec), ...HEVC_MSE_TYPES]), via: 'istypesupported' };
  return { webrtc, mse, codec };
}

// ---------- what the device really did (7 days) ----------
//
// H265-FIRST-2640 review F1: a failure is a fact about ONE stream shape (its codec string, resolution and frame rate - a
// phone's decoder may stop below one camera's 4256x1888 and still decode another's 2560x1440), never about the device as
// such. It is written only when the attempt asked this device about that very stream (the per-stream probe answered),
// frames really arrived and none decoded, and H.265 has not decoded over that transport in this browser lately. The whole
// device counts as "does not decode H.265 over it" only after two different cameras failed for sure (the wait covered two
// known key-frame intervals) and nothing decoded there since.

export const H265_FAIL_KEY = 'sw.live.h265_failed';
export const H265_FAIL_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** at most this many cameras per remembered stream shape (the escalation needs two) */
const MAX_CAMS = 8;

interface H265FailEntry {
  /** the latest failure (ms since the epoch) */
  at: number;
  /** the browser it failed in: a new browser version (an update may bring the decoder) starts over */
  ua: string;
  /** the cameras it failed on */
  cams: string[];
  /** the wait covered two known key-frame intervals (MSE: it started at a key frame): the decoder, not a late key frame.
   * A sure failure holds for every camera of the shape; an unsure one only for the cameras it failed on. */
  sure: boolean;
}

interface H265Worked {
  at: number;
  ua: string;
}

/** This browser's memory: per transport, the stream shapes that failed (`h265StreamKey`), and when H.265 last decoded. */
interface H265Memory {
  failed: Partial<Record<StepTransport, Record<string, H265FailEntry>>>;
  worked: Partial<Record<StepTransport, H265Worked>>;
}

interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** This page's copy when localStorage is unavailable (a private window): the memory lasts until the page closes. */
const pageMemory: KeyValue = (() => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
})();

function storage(): KeyValue {
  try {
    const ls = (globalThis as { localStorage?: KeyValue }).localStorage;
    if (ls) {
      ls.getItem(H265_FAIL_KEY);
      return ls;
    }
  } catch {
    /* blocked storage: this page only */
  }
  return pageMemory;
}

const userAgent = () => String((globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent ?? '');

interface FailOptions {
  store?: KeyValue;
  now?: number;
  ua?: string;
}

const TRANSPORTS = ['webrtc', 'mse'] as const;
const fresh = (at: unknown, ua: unknown, now: number, want: string): at is number => typeof at === 'number' && ua === want && now - at >= 0 && now - at < H265_FAIL_TTL_MS;

/** The memory as it holds now (expired entries, another browser version and the pre-review format - one device-wide
 * flag per transport, the bug F1 removed - are dropped). */
export function readH265Memory(o: FailOptions = {}): H265Memory {
  const now = o.now ?? Date.now();
  const ua = o.ua ?? userAgent();
  let raw: unknown = null;
  try {
    raw = JSON.parse((o.store ?? storage()).getItem(H265_FAIL_KEY) ?? (o.store ? null : pageMemory.getItem(H265_FAIL_KEY)) ?? 'null');
  } catch {
    raw = null;
  }
  const out: H265Memory = { failed: {}, worked: {} };
  const r = raw as { v?: unknown; failed?: Record<string, Record<string, Partial<H265FailEntry>>>; worked?: Record<string, Partial<H265Worked>> } | null;
  if (!r || typeof r !== 'object' || r.v !== 2) return out;
  for (const t of TRANSPORTS) {
    const w = r.worked?.[t];
    if (w && fresh(w.at, w.ua, now, ua)) out.worked[t] = { at: w.at, ua };
    const per = r.failed?.[t];
    if (!per || typeof per !== 'object') continue;
    for (const [key, e] of Object.entries(per)) {
      if (!e || !fresh(e.at, e.ua, now, ua)) continue;
      const cams = Array.isArray(e.cams) ? e.cams.filter((c): c is string => typeof c === 'string' && !!c).slice(0, MAX_CAMS) : [];
      (out.failed[t] ??= {})[key] = { at: e.at, ua, cams, sure: e.sure === true };
    }
  }
  return out;
}

function writeMemory(m: H265Memory, o: FailOptions): void {
  const body = JSON.stringify({ v: 2, ...m });
  try {
    (o.store ?? storage()).setItem(H265_FAIL_KEY, body);
  } catch {
    pageMemory.setItem(H265_FAIL_KEY, body);
  }
}

/** What one H.265 attempt that decoded nothing knew (the player fills it in). */
export interface H265FailFacts {
  /** the stream shape (`h265StreamKey` of the registry entry the flag was computed for) */
  key: string;
  camera: string;
  /** frames arrived (WebRTC framesReceived > 0; MSE a media fragment was appended) */
  framesArrived: boolean;
  /** the attempt's flag came from this device's answer for this very stream (not the generic / quick answer) */
  probed: boolean;
  /** the wait covered two known key-frame intervals */
  sure: boolean;
}

type H265FailWrite = 'stored' | 'no_frames' | 'not_probed' | 'worked_recently';

/**
 * Remember (7 days) that this browser received the stream over `t` and decoded nothing - only when that is a fact about the
 * stream: frames arrived, the attempt used the stream's own probe answer, and H.265 has not decoded over `t` lately (then a
 * busy decoder, a late key frame or a camera hiccup is likelier than "cannot"). Otherwise nothing is written: the walk
 * still steps down for this attempt (the player's own per-walk set).
 */
export function noteH265Failed(t: StepTransport, f: H265FailFacts, o: FailOptions = {}): H265FailWrite {
  if (!f.framesArrived) return 'no_frames';
  if (!f.probed) return 'not_probed';
  const now = o.now ?? Date.now();
  const ua = o.ua ?? userAgent();
  const mem = readH265Memory({ ...o, now, ua });
  if (mem.worked[t]) return 'worked_recently';
  const per = (mem.failed[t] ??= {});
  const prev = per[f.key];
  const cams = prev?.cams.includes(f.camera) || !f.camera ? prev?.cams ?? [] : [...(prev?.cams ?? []), f.camera].slice(-MAX_CAMS);
  per[f.key] = { at: now, ua, cams, sure: !!prev?.sure || f.sure };
  writeMemory(mem, { ...o });
  return 'stored';
}

/** H.265 decoded over `t` (the first frame of an H.265 attempt): this browser does decode it there - the stream's own
 * failure is forgotten, and for 7 days no new failure is written on `t` and the device-wide state cannot arise. */
export function noteH265Worked(t: StepTransport, key: string, o: FailOptions = {}): void {
  const now = o.now ?? Date.now();
  const ua = o.ua ?? userAgent();
  const mem = readH265Memory({ ...o, now, ua });
  const had = mem.failed[t]?.[key];
  const recent = mem.worked[t] && now - mem.worked[t]!.at < 60_000;
  if (recent && !had) return; // a wall of H.265 tiles: one write a minute is enough
  if (had) delete mem.failed[t]![key];
  mem.worked[t] = { at: now, ua };
  writeMemory(mem, o);
}

/** The device as a whole does not decode H.265 over `t`: two different cameras failed for sure, and nothing decoded since. */
export function deviceWideH265Failure(m: H265Memory, t: StepTransport): boolean {
  if (m.worked[t]) return false;
  const cams = new Set<string>();
  for (const e of Object.values(m.failed[t] ?? {})) if (e.sure) for (const c of e.cams) cams.add(c);
  return cams.size >= 2;
}

/** `t` is ruled out for this stream: its shape failed (for sure, or on this camera), or the whole device does not decode it. */
export function h265Blocked(m: H265Memory, t: StepTransport, key: string, camera: string): boolean {
  const e = m.failed[t]?.[key];
  if (e && (e.sure || e.cams.includes(camera))) return true;
  return deviceWideH265Failure(m, t);
}

/** The answer with the remembered failures of this stream (and the device-wide ones) taken out. */
export function withoutFailures(base: H265Support, m: H265Memory, key: string, camera: string): H265Support {
  return { webrtc: base.webrtc && !h265Blocked(m, 'webrtc', key, camera), mse: base.mse && !h265Blocked(m, 'mse', key, camera) };
}

/**
 * Forget it. Without `camera`: everything (Settings › Video and media › "איפוס"). With `camera` (the retry beside the
 * camera's fallback tag, open to every viewer): the shapes it failed on and the given `keys` (its own streams); when the
 * device-wide state would still rule a transport out for it, that transport's sure failures too - the retry is real.
 * Returns how many remembered shapes were dropped.
 */
export function resetH265Failures(o: FailOptions & { camera?: string; keys?: readonly string[] } = {}): number {
  if (!o.camera) {
    const had = readH265Memory(o);
    const n = TRANSPORTS.reduce((acc, t) => acc + Object.keys(had.failed[t] ?? {}).length, 0);
    try {
      (o.store ?? storage()).removeItem(H265_FAIL_KEY);
    } catch {
      /* nothing stored */
    }
    pageMemory.removeItem(H265_FAIL_KEY);
    return n;
  }
  const mem = readH265Memory(o);
  let n = 0;
  for (const t of TRANSPORTS) {
    const per = mem.failed[t];
    if (!per) continue;
    for (const [key, e] of Object.entries(per)) {
      if (o.keys?.includes(key) || e.cams.includes(o.camera)) {
        delete per[key];
        n += 1;
      }
    }
    if (deviceWideH265Failure(mem, t)) {
      for (const [key, e] of Object.entries(per)) {
        if (e.sure) {
          delete per[key];
          n += 1;
        }
      }
    }
  }
  writeMemory(mem, o);
  return n;
}

/** Settings › Video and media: per transport, how many stream shapes are remembered, whether the device as a whole is,
 * and until when (the latest expiry); null when nothing is remembered on that transport. */
export function h265MemorySummary(m: H265Memory): Record<StepTransport, { shapes: number; deviceWide: boolean; until: number } | null> {
  const one = (t: StepTransport) => {
    const list = Object.values(m.failed[t] ?? {});
    if (!list.length) return null;
    return { shapes: list.length, deviceWide: deviceWideH265Failure(m, t), until: Math.max(...list.map(failureExpiry)) };
  };
  return { webrtc: one('webrtc'), mse: one('mse') };
}

/** When a remembered failure expires (ms since the epoch). */
export const failureExpiry = (e: { at: number }): number => e.at + H265_FAIL_TTL_MS;

// ---------- the cached answers of this page ----------

let quick: H265Support | null = null;
const reports = new Map<string, H265Report>();
const pending = new Map<string, Promise<H265Report>>();
const GENERIC = 'generic';

function probeKey(entry: HevcStreamInfo | null | undefined): string {
  const codec = hevcCodecString(entry);
  if (!codec) return GENERIC;
  const g = probeGeometry(entry);
  return `${codec}@${g.width}x${g.height}@${g.framerate}`;
}

/** The stream shape a failure is remembered under (the probe's key: codec string @ resolution @ frame rate). */
export const h265StreamKey = (entry: HevcStreamInfo | null | undefined): string => probeKey(entry);

/** H265-FIRST-2640 review F1: this device already answered for this very stream (an attempt's failure may be remembered). */
export function h265Probed(entry: HevcStreamInfo | null | undefined): boolean {
  return reports.has(probeKey(entry));
}

/** review F1: an H.265 stream whose own answer has not arrived yet (the player's first attempt waits for it, briefly). */
export function h265ProbePending(entry: HevcStreamInfo | null | undefined): boolean {
  return isHevcEntry(entry) && !reports.has(probeKey(entry));
}

/** Ask the device (once per page per stream shape; the generic answer without `entry`). The player primes it when it
 * connects, Settings › Video and media when it opens; until it answers, the quick answer stands. */
export function primeH265Support(entry?: HevcStreamInfo | null): Promise<H265Report> {
  const key = probeKey(entry);
  const done = reports.get(key);
  if (done) return Promise.resolve(done);
  let p = pending.get(key);
  if (!p) {
    p = probeH265(globalThis as unknown as H265Env, key === GENERIC ? null : entry).then(
      (r) => {
        reports.set(key, r);
        pending.delete(key);
        return r;
      },
      () => {
        pending.delete(key);
        const q = detectH265();
        return { webrtc: { ok: q.webrtc, via: 'getcapabilities' }, mse: { ok: q.mse, via: 'istypesupported' }, codec: HEVC_GO2RTC } as H265Report;
      },
    );
    pending.set(key, p);
  }
  return p;
}

/** The device's answer before the remembered failures (the stream's own probe, else the generic one, else the quick one). */
function deviceH265(entry?: HevcStreamInfo | null): H265Support {
  const r = reports.get(probeKey(entry)) ?? reports.get(GENERIC);
  if (r) return { webrtc: r.webrtc.ok, mse: r.mse.ok };
  quick ??= detectH265();
  return quick;
}

/** What the player acts on: this device's answer for the stream, minus what it was seen failing (this stream's shape, on
 * this camera or for sure, and the device-wide state). */
export function h265Support(entry?: HevcStreamInfo | null, camera = ''): H265Support {
  return withoutFailures(deviceH265(entry), readH265Memory(), probeKey(entry), camera);
}

/** H265-FIRST-2640 review F1: the device would decode this stream over a transport, and only the memory rules it out (the
 * camera view then offers the retry). */
export function h265RememberedFor(entry: HevcStreamInfo | null | undefined, camera: string): boolean {
  const base = deviceH265(entry);
  const m = readH265Memory();
  const key = probeKey(entry);
  return (base.webrtc && h265Blocked(m, 'webrtc', key, camera)) || (base.mse && h265Blocked(m, 'mse', key, camera));
}

export function canDecodeH265(support: H265Support, transport: StepTransport): boolean {
  return transport === 'webrtc' ? support.webrtc : support.mse;
}

/** The value of the live socket's `h265` parameter for one attempt. */
export function h265Param(support: H265Support, transport: StepTransport): '1' | '0' {
  return canDecodeH265(support, transport) ? '1' : '0';
}

// ---------- H.265+ and the other smart codecs (H265-FIRST-2640) ----------

/**
 * A smart codec stream (Hikvision H.265+ / H.264+, Provision `h265plus` / `h265smart`, the vendors' "+" spellings): a
 * standard HEVC / AVC bitstream with a long, dynamic key-frame interval, long-term reference "background" frames and VBR.
 * It plays like any other stream once a key frame arrives; the wait for that key frame is longer.
 */
export function isSmartCodec(e: HevcStreamInfo | null | undefined): boolean {
  if (!e) return false;
  if (e.smart_codec === true || e.codec_plus === true) return true;
  const raw = String(e.codec_raw ?? e.codec ?? '').toLowerCase();
  return /\+$/.test(raw) || /(plus|smart)/.test(raw);
}

/** The codec as the viewer knows it: "H.265+" / "H.264+" for a smart codec stream, else the family ("H.265"). */
export function smartCodecName(e: HevcStreamInfo | null | undefined): string {
  const fam = isHevcEntry(e) ? 'H.265' : 'H.264';
  return isSmartCodec(e) ? `${fam}+` : fam;
}

/** The line under "מתחבר…" while a smart codec stream waits for its first key frame ('' for any other stream). */
export function smartCodecWaitHe(e: HevcStreamInfo | null | undefined): string {
  return isSmartCodec(e) ? tr('המצלמה משדרת {codec} - פתיחה עשויה לקחת כמה שניות', { codec: smartCodecName(e) }) : '';
}

/** The longest wait for the first key frame of an H.265 attempt before "this device does not decode H.265" (ms). */
export const H265_GRACE_MAX_MS = 45000;
/** ... when the key-frame interval is unknown: twice the usual decode grace (a false verdict is remembered for 7 days). */
export const H265_GRACE_UNKNOWN_MS = 20000;
const H265_GRACE_MIN_MS = 10000;

/**
 * How long H.265 bytes may arrive over WebRTC with no frame decoded before the H.265 watchdog may trip: two key-frame
 * intervals (go2rtc sends from any frame; the first key frame may be one interval away, or lost) plus 3 s, at least 10 s,
 * at most 45 s; a smart codec (`gopMs` is then the long assumed interval) gets the most. Unknown interval: 20 s.
 */
export function h265GraceMs(gopMs: number, smart: boolean): number {
  if (smart) return H265_GRACE_MAX_MS;
  if (!(gopMs > 0)) return H265_GRACE_UNKNOWN_MS;
  return Math.min(H265_GRACE_MAX_MS, Math.max(H265_GRACE_MIN_MS, 2 * gopMs + 3000));
}

/** The MSE "no media" bound (ms): go2rtc starts the fMP4 stream at the next key frame, so a long or smart-codec interval
 * waits longer than the usual `base` (the interval + 10 s, at most 45 s; a smart codec: 45 s). */
export function mseFirstMediaMs(base: number, gopMs: number, smart: boolean): number {
  if (smart) return Math.max(base, H265_GRACE_MAX_MS);
  return gopMs > 0 ? Math.max(base, Math.min(H265_GRACE_MAX_MS, gopMs + 10000)) : base;
}

/**
 * The WebRTC side of the H.265 watchdog (one statistics reading): `failed` only when H.265 frames ARRIVE (bytes, and
 * assembled frames when the browser counts them) and none decodes for the whole grace - never while nothing arrives, and
 * never inside the grace (waiting for a key frame of a long or smart-codec interval is not "cannot decode").
 */
export function rtcH265Verdict(s: { bytes: number; framesReceived: number; decoded: number; sinceFirstBytesMs: number; graceMs: number }): 'ok' | 'wait' | 'failed' {
  if (s.decoded > 0) return 'ok';
  if (s.bytes <= 0 || s.framesReceived === 0 || s.decoded < 0) return 'wait';
  return s.sinceFirstBytesMs >= s.graceMs ? 'failed' : 'wait';
}

/** An fMP4 message carrying media (`moof` / `styp`), not the initialization segment (`ftyp` / `moov`): go2rtc's first media
 * fragment starts at a key frame, so the MSE H.265 watch starts there - never while it waits for one. */
export function isMediaFragment(buf: ArrayBuffer | null | undefined): boolean {
  if (!buf || buf.byteLength < 8) return false;
  const b = new Uint8Array(buf, 4, 4);
  const type = String.fromCharCode(b[0], b[1], b[2], b[3]);
  return type === 'moof' || type === 'styp' || type === 'sidx';
}

// ---------- what the player sends and watches ----------

const HEVC_TOKEN = /^(hvc1|hev1)(\.|$)/i;

/**
 * The codec list an MSE socket offers go2rtc. `1` (this device decodes H.265 over MSE): go2rtc's H.265 string is offered
 * even when isTypeSupported refuses that exact level (the probe said yes for the camera's own level; `hevcMime` fixes the
 * source buffer's type). `0`: H.265 is never offered (the device is known not to decode it - go2rtc answers "codecs not
 * matched" rather than send what cannot play). `` (policy off, a relay path, a recording): isTypeSupported as before.
 */
export function mseCodecList(all: readonly string[], flag: '' | '0' | '1', isSupported: (type: string) => boolean): string[] {
  return all.filter((c) => {
    if (HEVC_TOKEN.test(c) && flag === '0') return false;
    if (HEVC_TOKEN.test(c) && flag === '1') return true;
    try {
      return !!isSupported(mp4(c));
    } catch {
      return false;
    }
  });
}

/** An fMP4 MIME type of an H.265 stream (`hvc1...` / `hev1...`). */
export const isHevcMime = (mime: string | null | undefined): boolean => /(^|[",\s=])(hvc1|hev1)(\.|[",\s]|$)/i.test(mime ?? '') || /^video\/(h265|hevc)$/i.test(mime ?? '');

/**
 * The source buffer's type for go2rtc's reply. go2rtc always names H.265 `hvc1.1.6.L153.B0`; a device whose decoder stops
 * below level 5.1 refuses that string although it decodes the camera's real (lower) level. When the reply is refused and
 * the camera's own string is accepted (same sample entry, hvc1 / hev1), the own string is used; otherwise the reply as is.
 */
export function hevcMime(mime: string, own: string | null, isSupported: (type: string) => boolean): string {
  const m = /(hvc1|hev1)\.[0-9A-Za-z.]+/i.exec(mime);
  if (!m || !own) return mime;
  const ok = (t: string) => {
    try {
      return !!isSupported(t);
    } catch {
      return false;
    }
  };
  if (ok(mime)) return mime;
  const swapped = mime.replace(m[0], `${m[1]}${own.slice(4)}`);
  return swapped !== mime && ok(swapped) ? swapped : mime;
}

/** The video codecs of an SDP answer's video section are all H.265 (retransmission / redundancy / FEC aside). */
export function isHevcAnswer(sdp: string | null | undefined): boolean {
  if (!sdp) return false;
  const names: string[] = [];
  let video = false;
  for (const line of sdp.split(/\r?\n/)) {
    if (line.startsWith('m=')) video = line.startsWith('m=video') && !/^m=video 0 /.test(line);
    else if (video) {
      const m = /^a=rtpmap:\d+\s+([^/\s]+)/.exec(line);
      if (m && !/^(rtx|red|ulpfec|flexfec-03|flexfec)$/i.test(m[1])) names.push(m[1]);
    }
  }
  return names.length > 0 && names.every((n) => /^(h265|hevc)$/i.test(n));
}

/** The receiver codecs without H.265 (the offer of a transport this device is known not to decode it over). */
export function withoutH265<T extends { mimeType?: string }>(codecs: readonly T[]): T[] {
  return codecs.filter((c) => !/^video\/(h265|hevc)$/i.test(c?.mimeType ?? ''));
}

/** A media element error that means "this device cannot decode it" (MEDIA_ERR_DECODE, MEDIA_ERR_SRC_NOT_SUPPORTED). */
export const isDecodeError = (code: number | null | undefined): boolean => code === 3 || code === 4;

/**
 * H265-FIRST-2640 - the MSE first-frame watch of an H.265 attempt (WebRTC has its statistics watch). Media was appended;
 * `ok` once a frame is there (readyState ≥ HAVE_CURRENT_DATA, or decoded frames counted), `wait` while the tab is hidden
 * (the caller restarts the clock) or the grace has not run out, `failed` after it.
 */
export function mseDecodeVerdict(s: { readyState: number; frames: number | null; hidden: boolean; elapsedMs: number; graceMs: number }): 'ok' | 'wait' | 'failed' {
  if (s.readyState >= 2 || (s.frames ?? 0) > 0) return 'ok';
  if (s.hidden) return 'wait';
  return s.elapsedMs >= s.graceMs ? 'failed' : 'wait';
}

/**
 * What an H.265 attempt that decoded nothing does: the first time per transport in a walk, `restart` - the walk starts
 * again with the failure remembered (the flag reads `0` on that transport: the next transport that decodes H.265 first,
 * else the server's H.264 safety net); a second time on the same transport (cannot happen while the memory holds -
 * storage cleared under it), `continue` - the ordinary failure path. Never a loop.
 */
export function h265StepDown(transport: StepTransport, downs: ReadonlySet<StepTransport>): 'restart' | 'continue' {
  return downs.has(transport) ? 'continue' : 'restart';
}

type CodecFamily = 'h264' | 'h265' | 'mjpeg' | 'other' | 'unknown';

/** The codec family of one profile from the camera registry (the same folding as services/live_codec.codec_family). */
export function streamCodec(encoding: CameraEncoding | null | undefined, profile: Profile): CodecFamily {
  const e = encoding?.[profile] as ({ codec?: string | null; codec_raw?: string | null; reason?: string } | null | undefined);
  const raw = e?.codec || e?.codec_raw || '';
  if (!raw) return e?.reason === 'h265' ? 'h265' : 'unknown';
  const n = foldCodec(raw);
  if (n === 'h264' || n === 'avc' || n === 'avc1') return 'h264';
  if (n === 'h265' || n === 'hevc' || n === 'hvc1' || n === 'hev1') return 'h265';
  if (n === 'mjpeg' || n === 'jpeg' || n === 'mjpg') return 'mjpeg';
  return 'other';
}

export type H265Policy = 'auto' | 'sub' | 'transcode' | 'off';

export function normalizePolicy(v: unknown): H265Policy {
  return v === 'sub' || v === 'transcode' || v === 'off' ? v : 'auto';
}

/**
 * The order of an `auto` chain for an H.265 stream: when this device decodes H.265 over MSE but not over WebRTC (never
 * could, or was seen failing there), the MSE step of the same profile goes first - the real picture, no transcoding, and
 * no WebRTC wait that cannot succeed. Any other case keeps the chain: WebRTC carries the H.265 stream as it is when the
 * device decodes it there, and otherwise the server picks the H.264 safety net per attempt (the other profile, then the
 * transcoded variant). `off` never reorders (the stream as it is).
 */
export function orderForH265(steps: VideoStep[], encoding: CameraEncoding | null | undefined, support: H265Support | (() => H265Support), mode: string, policy: H265Policy): VideoStep[] {
  if (policy === 'off' || mode !== 'auto' || !steps.length) return steps;
  const first = steps[0];
  if (first.transport !== 'webrtc' || streamCodec(encoding, first.profile) !== 'h265') return steps;
  const sup = typeof support === 'function' ? support() : support; // read only for an H.265 stream (the player passes a reader)
  if (sup.webrtc || !sup.mse) return steps;
  const mse = steps.find((s) => s.profile === first.profile && s.transport === 'mse');
  return mse ? [mse, ...steps.filter((s) => s !== mse)] : steps;
}

/** What the server chose for a socket (its `arx/stream` frame). */
export interface ServedStream {
  requested: Profile;
  profile: Profile;
  variant: '' | 'h264';
  kind: 'native' | 'other_profile' | 'transcode';
  codec?: string | null;
  message?: string;
}

export function parseServed(value: unknown): ServedStream | null {
  const v = value as Partial<ServedStream> | null;
  if (!v || typeof v !== 'object') return null;
  const prof = (p: unknown): Profile | null => (p === 'main' || p === 'sub' ? p : null);
  const requested = prof(v.requested);
  const profile = prof(v.profile);
  if (!requested || !profile) return null;
  const kind = v.kind === 'other_profile' || v.kind === 'transcode' ? v.kind : 'native';
  return { requested, profile, variant: v.variant === 'h264' ? 'h264' : '', kind, codec: v.codec ?? null, ...(typeof v.message === 'string' && v.message ? { message: v.message } : {}) };
}

/** The server refused a socket for the codec (`h265_unsupported`) or the transcode cap (`transcode_cap`). */
export type H265Refusal = 'h265_unsupported' | 'transcode_cap';

export const H265_REFUSAL_CLOSE: Record<number, H265Refusal> = { 4415: 'h265_unsupported', 4430: 'transcode_cap' };

/**
 * What the player does with a refusal: another step of its chain may still play (`next` - e.g. MSE when the device
 * decodes H.265 there); otherwise `message` (no alternative: the reason stays on the tile, no retry) or `still` (the
 * transcode cap is full: a refreshing snapshot with the notice, and the live socket is retried later - a slot may free).
 */
export function h265Reaction(refusal: H265Refusal, hasNextStep: boolean): 'next' | 'message' | 'still' {
  if (hasNextStep) return 'next';
  return refusal === 'transcode_cap' ? 'still' : 'message';
}

export const H265_UNSUPPORTED_HE = tr('הדפדפן לא תומך בקידוד H.265 של המצלמה; אין זרם חלופי');
export const H265_ALTERNATE_HE = tr('הדפדפן לא תומך בקידוד H.265 של המצלמה; מוצג זרם חלופי');
export const transcodeCapHe = (max: number) => tr('הדפדפן לא תומך בקידוד H.265 של המצלמה, ומכסת ההמרות במקביל{v} מלאה; מוצגת תמונה מתעדכנת', { v: max > 0 ? ` (${max})` : '' });
/** The short tag on a tile that plays a fallback (its tooltip carries the full sentence). */
export const servedTag = (s: ServedStream): string => (s.kind === 'transcode' ? tr('H.264 · המרה') : s.profile === 'sub' ? tr('זרם משני') : tr('זרם ראשי'));
/** H265-FIRST-2640: the camera admin table's line for a smart codec stream (H.265+ / H.264+). */
export const smartCodecAdminHint = (codec: string): string => tr('{codec} (קודק חכם): מרווח ארוך בין תמונות מפתח, לכן פתיחת השידור עשויה לקחת כמה שניות', { codec });
/** The settings hint next to an H.265 stream in the camera admin table. */
export const H265_ADMIN_HINT = tr('H.265 מוצג כמו שהוא בכל מכשיר שמפענח אותו (WebRTC או MSE). במכשיר שלא מפענח, Arx מציג זרם חלופי לפי ההגדרה "קידוד H.265 בדפדפן" (הגדרות ‹ וידאו ומדיה); קידוד ה-NVR לא משתנה');
