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
 *    remembered for 7 days for that camera and stream shape (`noteH265Failed`: only with frames and from the stream's own
 *    probe answer); the whole shape only after two cameras failed for sure, the whole transport only after two sure or three
 *    failed cameras with nothing decoded there (see "what the device really did" below); the flag then reads `0` for that
 *    stream there. Settings › Video and media shows it and offers the reset, and the player offers "נסה H.265" on the
 *    camera itself (`resetH265Failures`).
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

/** re-review F4 (lead decision): the MSE class an attempt opens - MediaSource; ManagedMediaSource (an iPhone, iOS 17.1+) only
 * for an H.265 attempt, so H.264 on an iPhone keeps the path it had before this task (no MSE: the player's ordinary failure)
 * until a real iPhone was tried; null: none. */
export function mseConstructor<T>(w: { MediaSource?: T; ManagedMediaSource?: T }, h265Attempt: boolean): { ctor: T; managed: boolean } | null {
  if (typeof w.MediaSource === 'function') return { ctor: w.MediaSource, managed: false };
  if (h265Attempt && typeof w.ManagedMediaSource === 'function') return { ctor: w.ManagedMediaSource, managed: true };
  return null;
}

/** The MSE implementation of this device for the H.265 answer: MediaSource, else ManagedMediaSource (an iPhone - it is used
 * for H.265 attempts, so it counts there). */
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
// H265-FIRST-2640 review F1 + re-review (lead decisions H1, H2, M1-M3, L2): what this browser saw, per transport and per
// stream SHAPE (`h265StreamKey`: codec string @ resolution @ frame rate, "+" for H.265+), per camera:
//   - camera scope: an attempt that received frames and decoded none, on the stream's own probe answer, is ALWAYS kept for
//     that camera and shape (H1) - the camera falls back at once next time, until it decodes, "נסה H.265", "איפוס" or 7 days;
//   - shape scope (M1): sure failures (the wait covered two known key-frame intervals) from TWO different cameras of the shape,
//     newer than the shape's latest success, or more cameras than the list keeps (64, H2), rule the shape out for every camera;
//   - device scope (H2): two different cameras failed for sure, or three different cameras failed at all, after the latest
//     success over that transport in this browser: every H.265 stream over it falls back - except a shape that itself
//     decoded here within the 7 days, until three different cameras of that shape failed after its success (check 3 N2);
//   - a failure while another player of this page was decoding H.265 over the same transport (`busy`: likely the hardware
//     decoders ran out on a big wall) stays on its camera for 24 hours (check 3 N4): it never counts towards the shape or
//     the device, and never makes its camera's entry "sure" (N3);
//   - a full list (64 cameras) makes room by dropping its oldest busy entry or its oldest entry not newer than the shape's
//     success; only a list of 64 non-busy failures newer than that success marks the shape out for every camera (N1);
//   - a success is stamped per shape (H1): it clears that shape's entry of the camera that succeeded only, and lifts the shape
//     and device evidence older than it; it never stops a failure from being kept for its camera;
//   - a camera's entries are written with its encoding token (both profiles' shapes); a different token at the next connect
//     (H.265+ switched off, a new resolution) drops them (M3).
// Storage: localStorage `sw.live.h265_failed`, format 3, one browser version (a new one starts over); every write re-reads
// the stored value immediately before it and merges into it (L2) - two tabs writing in the same instant: the last one wins
// (worst case one extra attempt). An in-page copy when storage is blocked or full.

export const H265_FAIL_KEY = 'sw.live.h265_failed';
export const H265_FAIL_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** at most this many cameras per remembered shape; one more marks the shape as ruled out for every camera (H2) */
export const H265_MAX_CAMS = 64;
const WIDE_SURE_CAMS = 2;
const WIDE_ANY_CAMS = 3;
/** check 3 N4: a failure next to another decoding player is kept 24 hours, not 7 days */
export const H265_BUSY_TTL_MS = 24 * 60 * 60 * 1000;
/** check 3 N6: at most this many cameras' encoding tokens (the least recently written go first) */
const MAX_TOKENS = 512;

interface CamFail {
  /** the latest failure (ms since the epoch) */
  at: number;
  /** the wait covered two known key-frame intervals (MSE: it started at a key frame) */
  sure: boolean;
  /** another player of this page was decoding H.265 over the same transport (decoders may have run out) */
  busy: boolean;
}

interface ShapeFail {
  cams: Record<string, CamFail>;
  /** the camera list overflowed (ms): the shape is ruled out for every camera, unsure (H2) */
  many?: number;
}

/** This browser's memory (format 3). */
interface H265Memory {
  failed: Partial<Record<StepTransport, Record<string, ShapeFail>>>;
  /** per transport and shape: the latest success */
  worked: Partial<Record<StepTransport, Record<string, number>>>;
  /** per camera: the encoding token its entries were written under */
  tok: Record<string, { v: string; at: number }>;
}

interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** This page's copy when localStorage is unavailable (a private window) or full: the memory lasts until the page closes. */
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
const fresh = (at: unknown, now: number): at is number => typeof at === 'number' && now - at >= 0 && now - at < H265_FAIL_TTL_MS;
const emptyMemory = (): H265Memory => ({ failed: {}, worked: {}, tok: {} });

/** The memory as it holds now: expired entries dropped; another browser version and the earlier formats (1: one flag per
 * transport, 2: per shape with a per-transport success) read as empty. */
export function readH265Memory(o: FailOptions = {}): H265Memory {
  const now = o.now ?? Date.now();
  const ua = o.ua ?? userAgent();
  let raw: unknown = null;
  try {
    raw = JSON.parse((o.store ?? storage()).getItem(H265_FAIL_KEY) ?? pageMemory.getItem(H265_FAIL_KEY) ?? 'null'); // the stored value, else this page's copy
  } catch {
    raw = null;
  }
  const out = emptyMemory();
  const r = raw as { v?: unknown; ua?: unknown; failed?: Record<string, Record<string, { cams?: Record<string, Partial<CamFail>>; many?: unknown }>>; worked?: Record<string, Record<string, unknown>>; tok?: Record<string, { v?: unknown; at?: unknown }> } | null;
  if (!r || typeof r !== 'object' || r.v !== 3 || r.ua !== ua) return out;
  for (const t of TRANSPORTS) {
    for (const [key, at] of Object.entries(r.worked?.[t] ?? {})) if (fresh(at, now)) (out.worked[t] ??= {})[key] = at;
    for (const [key, s] of Object.entries(r.failed?.[t] ?? {})) {
      if (!s || typeof s !== 'object') continue;
      const shape: ShapeFail = { cams: {} };
      for (const [cam, c] of Object.entries(s.cams ?? {}).slice(0, H265_MAX_CAMS)) {
        if (!cam || !c || !fresh(c.at, now) || (c.busy === true && now - c.at >= H265_BUSY_TTL_MS)) continue;
        shape.cams[cam] = { at: c.at, sure: c.sure === true, busy: c.busy === true };
      }
      if (fresh(s.many, now)) shape.many = s.many;
      if (Object.keys(shape.cams).length || shape.many) (out.failed[t] ??= {})[key] = shape;
    }
  }
  for (const [cam, k] of Object.entries(r.tok ?? {})) if (cam && k && typeof k.v === 'string' && fresh(k.at, now)) out.tok[cam] = { v: k.v, at: k.at };
  capTokens(out.tok);
  return out;
}

function writeMemory(m: H265Memory, o: FailOptions, ua: string): void {
  const body = JSON.stringify({ v: 3, ua, ...m });
  const store = o.store ?? storage();
  try {
    store.setItem(H265_FAIL_KEY, body);
    if (store !== pageMemory) pageMemory.removeItem(H265_FAIL_KEY);
  } catch {
    // full or blocked: never leave an older stored value to be read instead of this page's copy (re-review L2)
    try {
      store.removeItem(H265_FAIL_KEY);
    } catch {
      /* nothing stored */
    }
    pageMemory.setItem(H265_FAIL_KEY, body);
  }
}

/** Re-read the stored memory, change it and write it back at once (re-review L2: never a stale copy of this page). */
function mutate(o: FailOptions, change: (m: H265Memory, now: number) => boolean): void {
  const now = o.now ?? Date.now();
  const ua = o.ua ?? userAgent();
  const m = readH265Memory({ ...o, now, ua });
  if (change(m, now)) writeMemory(m, o, ua);
}

/** What one H.265 attempt that decoded nothing knew (the player captures `key` and `probed` when it opens the socket). */
export interface H265FailFacts {
  /** the stream shape (`h265StreamKey` of the registry entry the flag was computed for) */
  key: string;
  camera: string;
  /** frames arrived (WebRTC framesReceived > 0; MSE a media fragment was appended) */
  framesArrived: boolean;
  /** the attempt's flag came from this device's answer for this very stream (never the generic / quick one) */
  probed: boolean;
  /** the wait covered two known key-frame intervals */
  sure: boolean;
  /** another player of this page was decoding H.265 over the same transport */
  busy?: boolean;
  /** the camera's encoding token (`h265EncodingToken`) */
  token?: string;
}

type H265FailWrite = 'stored' | 'no_frames' | 'not_probed';

/**
 * Remember (7 days) that this browser received the stream over `t` and decoded nothing - only when that is a fact about the
 * stream: frames arrived and the attempt used the stream's own probe answer (never the generic bucket, re-review M2). It is
 * always kept for its camera (re-review H1); whether it counts for the whole shape or the device is decided on reading.
 */
export function noteH265Failed(t: StepTransport, f: H265FailFacts, o: FailOptions = {}): H265FailWrite {
  if (!f.framesArrived) return 'no_frames';
  if (!f.probed || !f.key || f.key === GENERIC || f.key === `${GENERIC}+` || !f.camera) return 'not_probed';
  mutate(o, (m, now) => {
    const shape = ((m.failed[t] ??= {})[f.key] ??= { cams: {} });
    const prev = shape.cams[f.camera];
    const stamp = m.worked[t]?.[f.key] ?? 0;
    if (!prev && Object.keys(shape.cams).length >= H265_MAX_CAMS) {
      // check 3 N1: make room - the oldest entry that is busy or not newer than the shape's success
      const spare = Object.entries(shape.cams).filter(([, c]) => c.busy || c.at <= stamp).sort(([, a], [, b]) => a.at - b.at)[0];
      if (spare) delete shape.cams[spare[0]];
      else shape.many = now; // 64 non-busy failures since the shape's success: the shape is out for every camera (unsure)
    }
    if (prev || Object.keys(shape.cams).length < H265_MAX_CAMS) {
      // check 3 N3: "sure" only from a failure that was not next to another decoding player; busy only while every failure
      // of the camera was
      shape.cams[f.camera] = { at: now, sure: f.busy ? !!prev?.sure : f.sure || !!prev?.sure, busy: !!f.busy && (prev ? prev.busy : true) };
    }
    if (f.token) {
      m.tok[f.camera] = { v: f.token, at: now };
      capTokens(m.tok);
    }
    return true;
  });
  return 'stored';
}

/** check 3 N6: keep the encoding tokens of the MAX_TOKENS most recently written cameras. */
function capTokens(tok: H265Memory['tok']): void {
  const all = Object.entries(tok);
  if (all.length <= MAX_TOKENS) return;
  for (const [cam] of all.sort(([, a], [, b]) => b.at - a.at).slice(MAX_TOKENS)) delete tok[cam];
}

/** H.265 decoded over `t` (the first frame of an H.265 attempt): stamped for the shape; that camera's entry of the shape is
 * forgotten (re-review H1: only that camera's). A wall of H.265 tiles writes at most once a minute per shape, unless a
 * failure over `t` is newer than the stamp (the stamp then decides what the shape and device scopes count). */
export function noteH265Worked(t: StepTransport, key: string, camera: string, o: FailOptions = {}): void {
  if (!key) return;
  mutate(o, (m, now) => {
    const shape = m.failed[t]?.[key];
    const had = !!(camera && shape?.cams[camera]);
    const last = m.worked[t]?.[key];
    const newer = (at: number) => last !== undefined && at > last;
    const failedSince = Object.values(m.failed[t] ?? {}).some((s) => (s.many !== undefined && newer(s.many)) || Object.values(s.cams).some((c) => newer(c.at)));
    if (!had && !failedSince && last !== undefined && now - last < 60_000) return false;
    if (had) {
      delete shape!.cams[camera];
      if (!Object.keys(shape!.cams).length && !shape!.many) delete m.failed[t]![key];
    }
    (m.worked[t] ??= {})[key] = now;
    return true;
  });
}

/** re-review M3: a camera's encoding is not what its entries were written under (H.265+ switched off, a new resolution):
 * they are dropped. Only an encoding the registry knows is compared. */
export function h265EncodingSeen(camera: string, token: string, o: FailOptions = {}): boolean {
  if (!camera || !token) return false;
  let dropped = false;
  mutate(o, (m) => {
    const was = m.tok[camera];
    if (!was || was.v === token) return false;
    for (const t of TRANSPORTS) {
      for (const [key, shape] of Object.entries(m.failed[t] ?? {})) {
        if (!shape.cams[camera]) continue;
        delete shape.cams[camera];
        dropped = true;
        if (!Object.keys(shape.cams).length && !shape.many) delete m.failed[t]![key];
      }
    }
    delete m.tok[camera];
    return true;
  });
  return dropped;
}

/** The newest success over `t` (0: none within the 7 days). */
const lastWorked = (m: H265Memory, t: StepTransport): number => Math.max(0, ...Object.values(m.worked[t] ?? {}));

/** re-review M1 / H2: the shape is out for every camera - sure failures of two different cameras (not while the decoders
 * were busy), or more cameras than the list keeps, newer than the shape's latest success. */
export function shapeWideH265Failure(m: H265Memory, t: StepTransport, key: string): boolean {
  const shape = m.failed[t]?.[key];
  if (!shape) return false;
  const since = m.worked[t]?.[key] ?? 0;
  if (shape.many && shape.many > since) return true;
  return Object.values(shape.cams).filter((c) => c.sure && !c.busy && c.at > since).length >= WIDE_SURE_CAMS;
}

/** re-review H2: this device does not decode H.265 over `t` at all - after the latest success over `t` in this browser, two
 * different cameras failed for sure or three failed at all (not while the decoders were busy), or a shape overflowed. */
export function deviceWideH265Failure(m: H265Memory, t: StepTransport): boolean {
  const since = lastWorked(m, t);
  const sure = new Set<string>();
  const any = new Set<string>();
  for (const shape of Object.values(m.failed[t] ?? {})) {
    if (shape.many && shape.many > since) return true;
    for (const [cam, c] of Object.entries(shape.cams)) {
      if (c.busy || c.at <= since) continue;
      any.add(cam);
      if (c.sure) sure.add(cam);
    }
  }
  return sure.size >= WIDE_SURE_CAMS || any.size >= WIDE_ANY_CAMS;
}

/** `t` is ruled out for this camera's stream: its own entry for the shape, the shape for every camera, or the device - the
 * device scope is an inference for shapes this browser has no word on: a shape that decoded here within the 7 days is not
 * ruled out by it (a phone whose wall subs decode keeps them while its 4K mains fall back). */
export function h265Blocked(m: H265Memory, t: StepTransport, key: string, camera: string): boolean {
  if (camera && m.failed[t]?.[key]?.cams[camera]) return true;
  if (shapeWideH265Failure(m, t, key)) return true;
  return !h265ShapeExempt(m, t, key) && deviceWideH265Failure(m, t);
}

/** The shape decoded here within the 7 days and fewer than three different cameras of it failed (not busy) since: the device
 * scope does not take it (check 3 N2: past that the device rule applies to it too). */
function h265ShapeExempt(m: H265Memory, t: StepTransport, key: string): boolean {
  const stamp = m.worked[t]?.[key];
  if (stamp === undefined) return false;
  return Object.values(m.failed[t]?.[key]?.cams ?? {}).filter((c) => !c.busy && c.at > stamp).length < WIDE_ANY_CAMS;
}

/** The answer with the remembered failures of this stream (and the shape- and device-wide ones) taken out. */
export function withoutFailures(base: H265Support, m: H265Memory, key: string, camera: string): H265Support {
  return { webrtc: base.webrtc && !h265Blocked(m, 'webrtc', key, camera), mse: base.mse && !h265Blocked(m, 'mse', key, camera) };
}

/**
 * Forget it. Without `camera`: everything (Settings › Video and media › "איפוס"). With `camera` ("נסה H.265" on the camera,
 * open to every viewer): its entries everywhere, the given `keys` (its own streams) for every camera, and - when the device
 * scope would still rule a transport out for it - everything on that transport, so the retry is real. Returns how many
 * remembered camera entries (and overflow marks) were dropped.
 */
export function resetH265Failures(o: FailOptions & { camera?: string; keys?: readonly string[] } = {}): number {
  if (!o.camera) {
    const had = readH265Memory(o);
    const n = TRANSPORTS.reduce((acc, t) => acc + Object.values(had.failed[t] ?? {}).reduce((k, s) => k + Object.keys(s.cams).length + (s.many ? 1 : 0), 0), 0);
    try {
      (o.store ?? storage()).removeItem(H265_FAIL_KEY);
    } catch {
      /* nothing stored */
    }
    pageMemory.removeItem(H265_FAIL_KEY);
    return n;
  }
  const camera = o.camera;
  let n = 0;
  mutate(o, (m) => {
    for (const t of TRANSPORTS) {
      const per = m.failed[t];
      if (!per) continue;
      const wide = deviceWideH265Failure(m, t);
      for (const [key, shape] of Object.entries(per)) {
        if (wide || o.keys?.includes(key)) {
          n += Object.keys(shape.cams).length + (shape.many ? 1 : 0);
          delete per[key];
        } else if (shape.cams[camera]) {
          delete shape.cams[camera];
          n += 1;
          if (!Object.keys(shape.cams).length && !shape.many) delete per[key];
        }
      }
    }
    delete m.tok[camera];
    return true;
  });
  return n;
}

/** Settings › Video and media: per transport, how many stream shapes are remembered, whether the device as a whole is, the
 * sizes that still play under the device scope (check 3 N5: they decoded here), and until when (the latest expiry); null
 * when nothing is remembered on that transport. */
export function h265MemorySummary(m: H265Memory): Record<StepTransport, { shapes: number; deviceWide: boolean; stillPlays: string[]; until: number } | null> {
  const one = (t: StepTransport) => {
    const list = Object.values(m.failed[t] ?? {});
    if (!list.length) return null;
    const ends = list.flatMap((s) => [...Object.values(s.cams).map(camExpiry), ...(s.many ? [failureExpiry({ at: s.many })] : [])]);
    const deviceWide = deviceWideH265Failure(m, t);
    const stillPlays = deviceWide
      ? Object.keys(m.worked[t] ?? {}).filter((key) => !shapeWideH265Failure(m, t, key) && h265ShapeExempt(m, t, key)).map(shapeLabel).sort()
      : [];
    return { shapes: list.length, deviceWide, stillPlays: [...new Set(stillPlays)], until: Math.max(...ends) };
  };
  return { webrtc: one('webrtc'), mse: one('mse') };
}

/** When a remembered camera entry expires (a busy one after 24 hours, check 3 N4). */
const camExpiry = (c: CamFail): number => c.at + (c.busy ? H265_BUSY_TTL_MS : H265_FAIL_TTL_MS);

/** "704x576" / "704x576 H.265+" from a shape key ("hvc1.1.6.L90.B0@704x576@25" / "...+"). */
function shapeLabel(key: string): string {
  const size = key.split('@')[1] ?? key;
  return key.endsWith('+') ? `${size} H.265+` : size;
}

/** When a remembered failure expires (ms since the epoch). */
export const failureExpiry = (e: { at: number }): number => e.at + H265_FAIL_TTL_MS;

// ---------- the cached answers of this page (and of this tab's session) ----------

let quick: H265Support | null = null;
const reports = new Map<string, H265Report>();
const pending = new Map<string, Promise<H265Report>>();
/** re-review L3: shapes whose answer did not come within the player's wait - never waited for again in this page */
const waited = new Set<string>();
const GENERIC = 'generic';
const SESSION_KEY = 'sw.live.h265_probe';
let sessionRead = false;

/** re-review L3: the answers this tab already had (sessionStorage), so a reload does not wait again. */
function sessionReports(): void {
  if (sessionRead) return;
  sessionRead = true;
  try {
    const s = (globalThis as { sessionStorage?: KeyValue }).sessionStorage;
    const all = JSON.parse(s?.getItem(SESSION_KEY) ?? '{}') as Record<string, H265Report>;
    for (const [k, r] of Object.entries(all)) if (r && typeof r.webrtc?.ok === 'boolean' && typeof r.mse?.ok === 'boolean' && !reports.has(k)) reports.set(k, r);
  } catch {
    /* no session storage: this page only */
  }
}

function keepSession(key: string, r: H265Report): void {
  try {
    const s = (globalThis as { sessionStorage?: KeyValue }).sessionStorage;
    if (!s) return;
    const all = JSON.parse(s.getItem(SESSION_KEY) ?? '{}') as Record<string, H265Report>;
    all[key] = r;
    s.setItem(SESSION_KEY, JSON.stringify(all));
  } catch {
    /* this page only */
  }
}

function probeKey(entry: HevcStreamInfo | null | undefined): string {
  const codec = hevcCodecString(entry);
  if (!codec) return GENERIC;
  const g = probeGeometry(entry);
  return `${codec}@${g.width}x${g.height}@${g.framerate}`;
}

/** The stream shape a failure is remembered under: the probe's key (codec string @ resolution @ frame rate) and "+" for a
 * smart codec (re-review M3: H.265 and H.265+ of one size are different streams to a decoder's key-frame wait). */
export const h265StreamKey = (entry: HevcStreamInfo | null | undefined): string => probeKey(entry) + (isSmartCodec(entry) ? '+' : '');

/** re-review M3: what a camera's entries were written under - both profiles' shapes; '' when the registry knows neither. */
export function h265EncodingToken(encoding: CameraEncoding | null | undefined): string {
  const main = h265StreamKey(encoding?.main as HevcStreamInfo | null | undefined);
  const sub = h265StreamKey(encoding?.sub as HevcStreamInfo | null | undefined);
  return main.startsWith(GENERIC) && sub.startsWith(GENERIC) ? '' : `${main}|${sub}`;
}

/** This device already answered for this very stream - never for the generic bucket (re-review M2): only then may an
 * attempt's failure be remembered. */
export function h265Probed(entry: HevcStreamInfo | null | undefined): boolean {
  sessionReports();
  const key = probeKey(entry);
  return key !== GENERIC && reports.has(key);
}

/** An H.265 stream whose own answer has not arrived yet and was not waited for already in this page (the player's first
 * attempt waits for it, briefly - at most once per shape, re-review L3). */
export function h265ProbePending(entry: HevcStreamInfo | null | undefined): boolean {
  sessionReports();
  const key = probeKey(entry);
  return isHevcEntry(entry) && !reports.has(key) && !waited.has(key);
}

/** Wait at most `ms` for this device's answer for the stream; past it the shape is never waited for again in this page. */
export async function waitH265Probe(entry: HevcStreamInfo | null | undefined, ms: number): Promise<void> {
  const key = probeKey(entry);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<'late'>((r) => (timer = setTimeout(() => r('late'), ms)));
  const got = await Promise.race([primeH265Support(entry).then(() => 'ok' as const), late]);
  clearTimeout(timer);
  if (got === 'late') waited.add(key);
}

/** Ask the device (once per page per stream shape; the generic answer without `entry`). The player primes it when it
 * connects, Settings › Video and media when it opens; until it answers, the quick answer stands. */
export function primeH265Support(entry?: HevcStreamInfo | null): Promise<H265Report> {
  sessionReports();
  const key = probeKey(entry);
  const done = reports.get(key);
  if (done) return Promise.resolve(done);
  let p = pending.get(key);
  if (!p) {
    p = probeH265(globalThis as unknown as H265Env, key === GENERIC ? null : entry).then(
      (r) => {
        reports.set(key, r);
        pending.delete(key);
        keepSession(key, r);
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
  sessionReports();
  const r = reports.get(probeKey(entry)) ?? reports.get(GENERIC);
  if (r) return { webrtc: r.webrtc.ok, mse: r.mse.ok };
  quick ??= detectH265();
  return quick;
}

/** What the player acts on: this device's answer for the stream, minus what this browser saw failing (this camera's entry
 * for the shape, the shape for every camera, the device scope). */
export function h265Support(entry?: HevcStreamInfo | null, camera = ''): H265Support {
  return withoutFailures(deviceH265(entry), readH265Memory(), h265StreamKey(entry), camera);
}

/** The device would decode this stream over a transport, and only this browser's memory rules it out (the player then
 * offers "נסה H.265"). */
export function h265RememberedFor(entry: HevcStreamInfo | null | undefined, camera: string): boolean {
  const base = deviceH265(entry);
  const m = readH265Memory();
  const key = h265StreamKey(entry);
  return (base.webrtc && h265Blocked(m, 'webrtc', key, camera)) || (base.mse && h265Blocked(m, 'mse', key, camera));
}

// ---------- which players of this page are decoding H.265 right now ----------

const decoding: Record<StepTransport, Set<object>> = { webrtc: new Set(), mse: new Set() };

/** A player started (true) or stopped (false) decoding H.265 over `t`. */
export function h265Decoding(t: StepTransport, who: object, on: boolean): void {
  if (on) decoding[t].add(who);
  else decoding[t].delete(who);
}

/** Another player of this page is decoding H.265 over `t` right now (a failure now may be a decoder that ran out). */
export const h265DecodingElsewhere = (t: StepTransport, who: object): boolean => [...decoding[t]].some((x) => x !== who);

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
