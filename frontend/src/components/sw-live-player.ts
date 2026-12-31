import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state, query } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import './sw-icon';
import { liveWsUrl, relayWsUrl, type Transport } from '../api/media';
import { can, cap, isApi, onRemote } from '../api/session';
import { frameSaysDown, isDownState, videoService, VIDEO_SERVICE_DOWN_HE, VIDEO_SERVICE_HINT_ADMIN, VIDEO_SERVICE_HINT_OTHER } from '../api/video-service';
import './sw-video-service-picker';
import { productSettings } from '../api/prefs';
import { PollController } from './poll-controller';
import { LIVE_ICE_SERVERS } from '../api/ice-servers';
import { badgeLabel, aheadInRange, DECODE_HEALTH_POLL_MS, MSE_DRY_S, decodedShare, decodeHealth, decodeLadder, mseFreezeStarved, mseHealth, mseShare, NO_STREAK, NOT_SEEN, seenStep, streakStep, FREEZE_FALLBACK_AFTER, FREEZE_POLL_MS, freezeFallback, freezeStep, lanLadder, mainFirst, isMainRefusal, MAIN_REFUSED_TTL_MS, mainRefused, mainRefusedLeft, mseFirst, noteMainRefused, noteSubDown, nextMseIndex, noteWebrtcUnreachable, noteWebrtcWorked, orderLadder, planMseFirst, rememberStep, rememberedStep, retryIndex, sameStep, subDown, subFallbackStep, transportFallbackReason, undecodableMessage, WEBRTC_ANSWER_MS, webrtcAnswerMs, webrtcConnectBound, connectVerdict, webrtcUnreachable, type DecodeHealth, type DecodeSeen, type DecodeStreak, type FreezeMark, type MainRefusal, type MainRefusedReason, type MseMark, type Profile, type RtpMark, type StepTransport, type SubFallbackReason, type TransportFallback, type TurnSeen, type VideoStep } from '../api/video-policy';
import { RETRY_MAX_MS, liveWaits, retryDelayMs } from '../api/live-waits';
import { frameSaysReplaced, replacedCloseCode } from '../api/socket-replaced';
import { H265_ALTERNATE_HE, H265_REFUSAL_CLOSE, H265_UNSUPPORTED_HE, h265Decoding, h265DecodingElsewhere, h265EncodingSeen, h265EncodingToken, h265Param, h265Probed, h265ProbePending, h265Reaction, h265RememberedFor, h265StepDown, h265GraceMs, h265StreamKey, h265Support, hevcCodecString, hevcMime, isDecodeError, isHevcAnswer, isHevcMime, isMediaFragment, isSmartCodec, mseCodecList, mseDecodeVerdict, mseFirstMediaMs, normalizePolicy, noteH265Failed, noteH265Worked, orderForH265, parseServed, mseConstructor, primeH265Support, resetH265Failures, rtcH265Verdict, waitH265Probe, servedTag, smartCodecWaitHe, streamCodec, transcodeCapHe, withoutH265, type H265Policy, type H265Refusal, type HevcStreamInfo, type ServedStream } from '../api/h265-support';
import type { CameraEncoding } from '../api/types';
import { tr } from '../i18n/msg/components';
import { DENIAL_CODES, streamErrorHint, streamErrorText, type StreamKind } from '../api/stream-errors';
// the zoom (`<sw-zoom-surface>`) and the explanation (`<sw-player-pop>`, `<sw-arrival-panel>`) load on demand (player-lazy.ts)
import { arrivalPopFor, loadArrivalPop, loadZoomSurface, zoomReady } from './player-lazy';
import type { SwZoomSurface } from './sw-zoom-surface';
import { arrivalFacts, arrivalLabel, arrivalMode, arrivalTone, stillCountdown, type ArrivalAction, type ArrivalMode, type ArrivalWhy } from './player-arrival';
import { pipActive, pipAvailable, togglePip, type PipDocumentLike } from './player-pip';

/**
 * Live player over the add-on's WebSocket relay (go2rtc signalling behind it).
 *  - WebRTC: offer/answer + trickle candidates through the socket; media flows browser ↔ go2rtc.
 *  - MSE: fMP4 fragments over the socket, appended to a SourceBuffer, kept near the live edge.
 * `mode` = auto (WebRTC first, MSE on failure) | webrtc | mse. Shows the poster (snapshot) until the
 * first frame plays and never pretends to be live when it is not.
 *
 * CR-008 D7 (the remote channel): a non-empty `plan` (api/video-policy.ts, e.g. `main:webrtc,main:mse`, or `none`)
 * replaces `profile` and `mode`: the player walks the steps in order - a WebRTC step that does not connect or render a
 * frame in time moves on to the next one - announces a fallback on the picture, shows a `main·WebRTC` badge, and ends
 * with the "cannot be decoded over WebRTC" message when no step is left. `preferred` is the profile the plan was built
 * for (the one the viewer asked for). One exception: `mode` `webrtc` (WebRTC only) drops every MSE step of a plan.
 *
 * 0.1.148 (LAN / Ingress, no plan): a live camera player walks `lanLadder(profile, mode, autoProfile)` the same way -
 * a WebRTC step that connects but decodes nothing moves on (MSE on `auto`; the other profile only when `autoProfile`
 * and a step proved the stream undecodable) - and remembers per camera the step that played (api/video-policy).
 *
 * Owner decision 2026-10-05 (WebRTC first, MSE only when WebRTC cannot be used; `auto` is the installation default):
 * an `auto` WebRTC attempt that reaches no ICE connection within WEBRTC_CONNECT_MS moves on to MSE at once, quietly
 * (the poster stays, no error flashes), and the tab remembers that WebRTC is unreachable (api/video-policy
 * `webrtcUnreachable`, 10 min) so the next `auto` players start on MSE without their own wait and WebRTC is probed again
 * later. A stream that connected but did not decode keeps the GOP-sized decode grace (the first decodable frame is the next
 * key frame on MSE too) and the 24 h per-camera memory. `webrtc` / `mse` players never fall back and never consult the
 * memory. The remote plan (CR-008 D7) keeps its own first-frame cap: a mobile link may need longer than the LAN bound.
 *
 * WEBRTC-REACH-2590 (field case 08.12, a site behind a Cloudflare tunnel whose go2rtc offers no candidate reachable from outside): an
 * `auto` WebRTC step of a remote plan that has an MSE step after it gets an ICE bound too (api/video-policy `webrtcConnectBound`,
 * WEBRTC_CONNECT_REMOTE_MS) instead of waiting the 30 s first-frame cap, the miss is remembered for the tab like the LAN's, and the next
 * `auto` remote plans start on their MSE step (`planMseFirst`). Every MSE socket that replaces WebRTC this way names why
 * (`transport_fallback=ice_timeout | ice_remembered`) for the session's audit rows; no address ever leaves the browser.
 *
 * VIDEO-TRANSPORT-2400 (owner decisions 2026-11-04): the player only EXECUTES the server's decision (api/video-transport.ts,
 * api/video-policy.ts `planSteps`): `mode` is the viewer's effective choice and an explicit `mse` / `webrtc` keeps only its own
 * transport's steps of any plan a screen hands over - nothing here substitutes the other transport. An automatic retry starts
 * from the step that played last (`lastGood`), not from the top of the plan. A live MSE stream that stops moving (`freezeStep`:
 * neither the playhead nor, while paused, the buffer advance for FREEZE_AFTER_MS) is reconnected on the same step; only `auto`
 * moves on to WebRTC after FREEZE_FALLBACK_AFTER freezes in a row. A stream error frame's value goes into the `player-status`
 * event's `code` and the console (the server logs go2rtc's own text, sanitized: services/live_diag.py).
 *
 * VIDEO-SUB-FALLBACK-2402 (owner round 20, Q3 = a): with the automatic quality (`autoProfile`) a SUB step that gives no media, never
 * connects or is refused by go2rtc moves to the MAIN step on the same transport (api/video-policy `subFallbackStep`; never another
 * transport because of it) and the tile says "עבר לזרם הראשי"; the camera is remembered for the tab (`subDown`, 10 minutes) so a
 * reconnect opens main directly. The main socket names why (`fallback=`) for the session's audit rows. An explicit quality never
 * switches: the tile says the stream does not arrive. A cap refusal (4429), a denial or the video server being down is never a reason.
 *
 * MAIN-REFUSED-SUB-2840 (owner 28.12): the one exception to "an explicit quality never switches". A recorder that has no main stream left
 * to give (relay code `recorder_refused`, or `main_unavailable` when it never said the camera has one) leaves the viewer with nothing, so the same step plays the SUB stream (`mainHeld`: only the
 * profile is replaced, never the transport) and the tile says why. A wall tile remembers it for the tab (`mainRefused`, 5 minutes); a
 * camera opened on its own always asks for the main stream first. A tile that came to main from its dead sub stream does not go back.
 * LIMIT-TAG-ENDS-2870: a picture that plays is not interrupted to ask again, so after those 5 minutes nobody knows if the limit still holds: the sentence
 * about the limit goes, the picture stays as it is.
 */
export type PlayerStatus = 'idle' | 'connecting' | 'playing' | 'ended' | 'error';

const MSE_CODECS = ['avc1.640029', 'avc1.64002A', 'avc1.640033', 'hvc1.1.6.L153.B0', 'mp4a.40.2', 'mp4a.40.5', 'flac', 'opus'];

/** H265-FIRST-2640: the MSE class of this attempt (`mseConstructor`: ManagedMediaSource on an iPhone for an H.265 attempt only). */
const mseClass = (h265Attempt: boolean) =>
  mseConstructor(window as unknown as { MediaSource?: typeof MediaSource; ManagedMediaSource?: typeof MediaSource }, h265Attempt);
/** H265-FIRST-2640 review F1: how long the first attempt of an H.265 stream waits for this device's answer for that stream. */
const H265_PROBE_WAIT_MS = 800;
const H265_RETRY_HINT = tr('H.265 של המצלמה כבוי בדפדפן הזה אחרי ניסיון שלא פוענח. לחיצה מנסה שוב את הזרם כמו שהוא');
/** ICE + first key frame: cameras with a 2–4 s GOP need well over 7 s before the first frame renders. */
const WEBRTC_TIMEOUT_MS = 12000;
/** Owner decision 2026-10-05: how long an `auto` player waits for the ICE connection (any inbound byte, or the peer
 * connection reporting `connected`) before it calls WebRTC unreachable and moves on to MSE. On the LAN ICE completes well
 * under 2 s (host candidates; the STUN reflexive pair a little later); where UDP to go2rtc is blocked (Ingress, Cloudflare,
 * CGNAT) the browser only reports `failed` after its own ~15-30 s ICE timeout, which is what this bound cuts short. Once
 * connected, the wait for media keeps WEBRTC_TIMEOUT_MS and the GOP-sized decode grace. */
export const WEBRTC_CONNECT_MS = 5000;
/** CAMWALL-SCALE-2590 (owner 08.12): the same connect bound for a camera-wall / kiosk tile on the remote channel (`fastFallback`): a little
 * longer than the LAN bound (a mobile link), far shorter than the remote plan's FIRST_FRAME_CAP_MS - a wall of tiles waiting 30 s each on
 * "מתחבר…" where WebRTC cannot reach the video server was the owner's report. */
const WEBRTC_CONNECT_WALL_REMOTE_MS = 8000;
/** CR-008 review M2 (a WebRTC step under a remote plan): the first-frame watch polls the RTP statistics this often,
 * waits at most FIRST_FRAME_CAP_MS for media to arrive at all, and calls a stream undecodable when bytes arrive but no
 * frame decodes for DECODE_GRACE_MS (or the stream's GOP + 3 s, bounded, when the registry knows the GOP). */
const STATS_POLL_MS = 1000;
const FIRST_FRAME_CAP_MS = 30000;
const DECODE_GRACE_MS = 10000;
const DECODE_GRACE_MIN_MS = 6000;
const DECODE_GRACE_MAX_MS = 20000;
/** The relay's media server is down (error `upstream_unavailable`, close 4503): no step of a plan can help. WARMUP-POLISH-2421: the
 * same plain words on every tile (a LAN tile used to show the internal component's name). */
const VIDEO_SERVER_DOWN = VIDEO_SERVICE_DOWN_HE; // HEALTH-GO2RTC-2430: one message for "the video service is down" everywhere
/** WARMUP-POLISH-2421: the socket to the video relay has not opened in this bound - the server does not answer (no media server, a
 * proxy holding the upgrade): the tile says so, keeps its snapshot, offers a retry and retries by itself as after any failure. */
export const SOCKET_OPEN_MS = 10000;
/** WARMUP-POLISH-2421: the safety net of one attempt - no state may stay on "מתחבר…" longer than this (every step's own bound - the
 * WebRTC connect / first-frame watch, the MSE first fragment - is shorter; this only catches a path none of them covers). */
export const CONNECTING_CAP_MS = 60000;
export const CONNECT_TIMEOUT_HE = tr('שרת הווידאו אינו עונה');
/** go2rtc starts the fMP4 stream at the next key frame; the lab NVR's GOP is ~8 s. */
const MSE_TIMEOUT_MS = 20000;
/** Failures of an accepted try that say nothing about the camera: the stream quotas, the conversion quota, the video service's own socket
 * (its error `upstream_unavailable`, and its close 4503 when the check did not say "down" - the check failed, or the server had not noticed). */
const NOT_THE_CAMERA: ReadonlySet<number | string> = new Set([4429, 'remote_live_cap', 4430, 'transcode_cap', 'upstream_unavailable', 4503]);

/** The remote live cap (`remote_live_cap`, WebSocket close 4429): what the tile says, and who may raise it. Never a retry. */
export const liveCapTitle = (max: number) => tr('הגעת למכסת הזרמים החיים בחיבור הזה{v}', { v: max > 0 ? ` (${max})` : '' });
const LIVE_CAP_HINT_ADMIN = tr('אפשר להגדיל בהגדרות ‹ מערכת ‹ גישה מרחוק');
const LIVE_CAP_HINT_OTHER = tr('פנה למנהל המערכת');

/** LIVE-H265-2341: how often the snapshot behind the "transcode cap full" notice refreshes. */
/** How often the snapshot behind a capped / still-only stream is re-fetched (exported for the home tile's "מתעדכנת כל" line). */
export const STILL_REFRESH_MS = 10000;

/** VIDEO-SUB-FALLBACK-2402: the quiet tag of a tile that moved from its sub stream to the main one. */
export const SUB_FALLBACK_HE = tr('עבר לזרם הראשי');
/** SKIN-QA-FOLLOWUP-2404: below this player width (px) the fallback tag is a 20 px chip at the bottom-end corner (see .subtag). */
export const SUB_CHIP_MAX = 160;
/** MAIN-REFUSED-SUB-2840 / MAIN-UNAVAILABLE-2870: the tag of a tile whose recorder refused the main stream. The second one is true whatever the
 * reason was: the recorder never said that the camera has a main stream. */
const MAIN_REFUSED_TEXT: Record<MainRefusal, string> = {
  recorder_refused: streamErrorText('recorder_refused'),
  main_unavailable: tr('איכות גבוהה לא זמינה כרגע, מוצגת איכות רגילה'),
};
/** These sentences are longer, so they are a chip already below the width that holds them in one row. */
const mainChipMax = (words: string) => Math.max(280, Math.round(words.length * 5.6) + 32);
/** The chip's long press, with the wall phone bar's timings (wall-phone-bar.ts KEY_HINT_*): the hold, how long the words show, and the
 * movement that makes it a scroll. */
const SUB_HINT_PRESS_MS = 450;
const SUB_HINT_SHOW_MS = 2500;
const SUB_HINT_MOVE_PX = 10;
/** VIDEO-SUB-FALLBACK-2402: an explicit quality whose stream gives nothing (never switched). */
const NO_MEDIA_HE = (p: Profile) => (p === 'sub' ? tr('הזרם המשני לא מגיע מהמצלמה') : tr('הזרם הראשי לא מגיע מהמצלמה'));

/** VIDEO-TRANSPORT-2400: what a frozen live MSE stream says while it reconnects. */
const FROZEN_HE = tr('הווידאו נעצר · מתחבר מחדש');

/** Recorded playback: how much media may wait ahead of a paused or slowed playhead before fragments are dropped. */
const MAX_AHEAD_S = 25;

/** PLAYER-HA2612-2590: the page's hidden holder of a player whose video floats after its screen went away (see disconnectedCallback). */
function pipDock(): HTMLElement {
  let d = document.getElementById('sw-pip-dock');
  if (!d) {
    d = document.createElement('div');
    d.id = 'sw-pip-dock';
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:fixed;left:0;bottom:0;width:calc(var(--sw-s-1) * 0.5);height:calc(var(--sw-s-1) * 0.5);overflow:hidden;opacity:0;pointer-events:none;';
    document.body.append(d);
  }
  return d;
}

@customElement('sw-live-player')
export class SwLivePlayer extends LitElement {
  @property() cameraId = '';
  @property() profile: 'sub' | 'main' = 'sub';
  @property() mode: Transport = 'auto';
  @property() poster = '';
  @property({ type: Boolean }) active = true;
  @property({ type: Boolean, reflect: true }) compact = false;
  /** How the live picture sits in a box whose shape differs from the stream's own:
   * - `contain` (default): the whole frame at its true proportions, with bands where the shapes differ;
   * - `cover`: fills the box edge to edge at true proportions and trims what overflows (the snapshot poster's
   *   framing);
   * - `fill`: the whole frame stretched to the box in both directions - nothing trimmed, no bands, proportions
   *   distorted when the shapes differ.
   * The all-cameras wall uses `fill` only for a tile that spans several columns (owner decisions 2026-09-27: the
   * picture must run across the whole wide tile, and the owner prefers seeing the whole field of view stretched
   * over a cropped one); every other player keeps `contain`. The poster (`img.poster`) matches `fill` too, so a
   * connecting wide tile does not crop the snapshot and then jump to a stretched frame once live video starts;
   * the poster's own `cover` default is otherwise unaffected for every other fit value. */
  @property({ reflect: true }) fit: 'contain' | 'cover' | 'fill' = 'contain';
  /** Playback: relay socket of a session generation instead of the live endpoint (MSE only). */
  @property() wsUrl = '';
  /** A live relay path the server named for a source that is not a catalogue camera (a standalone Home Assistant camera shown
   * live, `live_path` of the camera card's resolve): opened instead of `media/live/<cameraId>/ws`, with the transport, the
   * retry and the budget of any live stream (unlike `wsUrl`, which is a playback session and plays MSE only). */
  @property() livePath = '';
  /** Playback streams end when the NVR reaches the requested end time: no automatic reconnect then. */
  @property({ type: Boolean }) retry = true;
  /** Recorded playback (T066): no live-edge catch-up — a paused or slowed playhead may lag the buffer; the look-ahead
   * is bounded instead (fragments beyond MAX_AHEAD_S are dropped and `stale` tells the screen to re-seek on resume). */
  @property({ type: Boolean }) recorded = false;
  /** CR-008 D7: the remote video ladder (see the class comment); '' = today's behaviour (`profile` + `mode`). */
  @property() plan = '';
  @property() preferred: Profile | '' = '';
  /** CR-008 review M2: the GOP per profile in ms when the registry knows it (`main:2000,sub:2500`, api/video-policy). */
  @property() gop = '';
  /** LAN / Ingress: the profile is not the viewer's own choice (the wall's default quality) - a stream proven
   * undecodable may fall back to the other profile. Never set where the viewer picked the profile. */
  @property({ type: Boolean }) autoProfile = false;
  /** CAMWALL-SCALE-2590: a tile of the camera wall or the kiosk. Under a remote plan whose transport is automatic it gets the WebRTC
   * connect bound too (WEBRTC_CONNECT_WALL_REMOTE_MS: no ICE connection and no byte -> the plan's MSE step at once), the miss is
   * remembered for the tab (`webrtcUnreachable`) and the next tiles start on MSE. Off for every other player (the remote plan keeps its
   * own first-frame cap there). */
  @property({ type: Boolean }) fastFallback = false;
  /** WALL-FOLLOWUPS-2660: a tile of a wall that runs for days - the wait before an automatic retry grows to minutes while the camera stays
   * silent, and is shared by every tile of the camera in this tab (api/live-waits.ts) */
  @property({ type: Boolean }) patient = false;
  /** WALL-MORE-2670 (review 15.12, finding 7): the camera's name, for what a screen reader says of the tile's own retry key (sixteen alike on
   * a wall otherwise); a tile passes its name (sw-camera-tile) */
  @property({ attribute: false }) cameraName = '';
  /** CAMWALL-SCALE-2590: decided once per walk of the plan (reconnect), so a miss noted half-way does not reorder the steps under `step` */
  private wallMseFirst = false;
  /** LIVE-H265-2341: the camera's stream encodings (the registry). An H.265 stream plays as it is over every transport this
   * device decodes it on (H265-FIRST-2640, api/h265-support): MSE first when only MSE does (`orderForH265`); the server picks
   * the H.264 safety net per attempt otherwise. */
  @property({ attribute: false }) encoding: CameraEncoding | null = null;
  /** PLAYER-HA2612-2590 (owner decisions 08.12): digital zoom of the picture (pinch, double click / tap, Ctrl + wheel, drag, mini-map,
   * keyboard; components/sw-zoom-surface.ts) - the camera's own screen. The audio button then sits beside the "live" label (decision 9),
   * leaving the bottom-end corner to the mini-map. Off: the player is drawn exactly as before. */
  @property({ type: Boolean, reflect: true }) zoomable = false;
  /** PLAYER-HA2612-2590 (owner decision 2): the "how the video arrives" badge in plain words, a button that opens its explanation panel.
   * `full` on a camera's own screen ("קו ישיר · איכות גבוהה"), `short` on a wall tile ("ישיר"; a dot only on a narrow tile); '' = none
   * (the remote plan's technical badge as before). CAMWALL-REDESIGN-2630 (owner decision 11): `issue` = the short badge only when there is
   * a problem (through the server, a fallback, a still) - nothing on a direct stream or while it connects. */
  @property({ reflect: true }) arrival: '' | 'full' | 'short' | 'issue' = '';
  /** the screen can switch this camera to its economy stream (the explanation panel then offers it after a fallback) */
  @property({ type: Boolean }) canEconomy = false;
  /** CAMWALL-REDESIGN-2630 step 4 (lead decision, open question 4): the host screen draws the audio key itself (the single-camera screen's
   * keys on the picture), so the player does not draw its own - one control for one state. `toggleMute()` / `muted` stay the API. */
  @property({ type: Boolean, attribute: 'no-mute' }) noMute = false;
  /** LIVE-H265-2341: the installation's `media.h265_policy` (read with the product settings) */
  private h265Policy: H265Policy = 'auto';
  /** what the server chose for the current socket (its `arx/stream` frame); a fallback shows a tag on the picture */
  @state() served: ServedStream | null = null;
  /** H265-FIRST-2640: the `h265` flag the current attempt was opened with ('' = none: policy off, a relay path, a recording) */
  private h265Sent: '' | '0' | '1' = '';
  /** H265-FIRST-2640: the current attempt carries H.265 - go2rtc's MSE type, or the WebRTC answer's only video codec */
  private hevcMse = false;
  private hevcRtc = false;
  /** H265-FIRST-2640: the transports this walk already stepped down from after an H.265 decode failure (never twice: no loop).
   * The viewer's own reconnect, or another camera / profile / choice, starts a new walk. */
  private h265Downs = new Set<StepTransport>();
  private walkRestart = false;
  /** H265-FIRST-2640: the MSE first-frame watch of an H.265 attempt (WebRTC has `stopFirstFrameWatch`) */
  private stopMseWatch?: () => void;
  /** H265-FIRST-2640 review F1: this attempt's flag came from the device's answer for this very stream (a failure may be
   * remembered only then), and an H.265 media fragment reached the MSE source buffer (frames arrived) */
  private h265ProbedNow = false;
  /** re-review M2: the stream shape this attempt's flag was computed for (captured with `h265ProbedNow` when the socket opens) */
  private h265KeyNow = '';
  /** re-review: the transport this player is decoding H.265 over right now (the page's busy-decoder signal) */
  private h265DecodingOn: StepTransport | '' = '';
  /** re-review F4: this MSE attempt opened a ManagedMediaSource (an iPhone, H.265 only) */
  private mseManaged = false;
  private mseMediaSeen = false;
  /** review F1: the first attempt of an H.265 stream waits (briefly, once) for the device's answer for that stream */
  private probeWaitFor = '';
  private probeToken = 0;
  /** review F1: only this browser's memory keeps H.265 off this camera - the retry beside the fallback tag (every viewer) */
  @state() private h265Retry = false;
  /** the transcode cap is full: the refreshing snapshot's notice (the live socket is retried meanwhile) */
  @state() stillNotice = '';
  @state() private posterTick = 0;
  /** CR-SHELL-TIMERS-2439 (07:F14): the snapshot re-fetch every STILL_REFRESH_MS while the transcode cap holds the tile on it - paused
   * while the page is hidden (no image request), refreshed once on return. */
  private stillPoll = new PollController(this);
  /** LAN / Ingress fallback chain of a live camera (no plan) and the step being tried */
  private chain: VideoStep[] = [];
  private chainIndex = 0;
  /** chain[0] is a remembered step (not the chain's own first): forgotten when it fails */
  private chainRemembered = false;
  /** the chain starts on MSE because this tab remembers WebRTC as unreachable (never remembered per camera) */
  private chainWebrtcDown = false;
  /** a WebRTC step of this chain never connected (a network fact, remembered per tab - not per camera) */
  private chainConnectFailed = false;
  /** VIDEO-TRANSPORT-2400: the step that played last in this player (an automatic retry starts there); reset by `reconnect()` */
  private lastGood: VideoStep | null = null;
  /** VIDEO-TRANSPORT-2400: the frozen-MSE watch (its timer, the last progress sample, the freezes in a row) */
  private freezeTimer: number | undefined;
  private freezeMark: FreezeMark | null = null;
  private freezes = 0;
  /** WALL-PERF-2640: the decode-health watch of a playing live stream (its timer, which connection it belongs to, the last WebRTC
   * counters / MSE picture sample, the starved samples in a row), the live-edge jumps of an MSE playhead (how many, the seconds they
   * skipped), the polls in a row on which a frozen MSE playhead's own buffered range grew, and when this player last wrote its log line */
  private decodeTimer: number | undefined;
  private decodeWatch = 0;
  private decodeWatchGen = -1;
  private decodeMark: RtpMark | null = null;
  private mseMark: MseMark | null = null;
  private decodeStreak: DecodeStreak = NO_STREAK;
  /** KIOSK-WALL-2641: what this connection has seen so far (`decodeSeen`), since when it plays and when it was last judged */
  private seen: DecodeSeen = NOT_SEEN;
  private seenFrom = 0;
  private seenAt: number | null = null;
  private edgeJumps = 0;
  private edgeJumped = 0;
  private mseDry = 0;
  /** WALL-PERF-2640 (MSE group): the reconnect being started skips the remembered working step (`moveToWebrtc`) */
  private webrtcFirst = false;
  private freezeGrows = 0;
  private freezeAhead = 0;
  private starvedWarnAt = -Infinity;
  /** WALL-PERF-2640 review (H2): the screen found this stream alone is not decoded well here (the page as a whole is fine): the quality
   * chip turns to its warning tone and says so */
  @property({ type: Boolean }) decodeIssue = false;
  /** VIDEO-SUB-FALLBACK-2402: why the current attempt failed (set where the failure is seen; '' = not a media / connect failure yet) */
  private failKind: SubFallbackReason | '' = '';
  /** why a main socket of an automatic-quality tile replaces its sub stream (its `fallback=` parameter) */
  private fallbackWhy: SubFallbackReason | MainRefusedReason | '' = '';
  /** MAIN-REFUSED-SUB-2840: the recorder refused the main stream: every main step plays the sub stream on its own transport */
  private mainHeld: MainRefusal | '' = '';
  /** LIMIT-TAG-ENDS-2870: the refusal is old: the tile no longer says that the recorder is at its limit */
  @state() private limitOver = false;
  private limitTimer = 0;
  /** this tab remembers the camera's sub stream as giving nothing: the ladder starts on main */
  private subRemembered = false;
  /** True once fragments were dropped because the look-ahead buffer was full: the media after the buffer is gone. */
  stale = false;
  @state() status: PlayerStatus = 'idle';
  @state() transport: 'webrtc' | 'mse' | '' = '';
  @state() error = '';
  /** The remote live cap refused this stream: a final state (no ladder, no automatic retry) with its own text. */
  @state() capped = false;
  @state() capMax = 0;
  @state() muted = true;
  /** the current step of `plan` */
  @state() step = 0;
  /** a WebRTC step connected but rendered nothing (the browser cannot decode the stream) - vs. never connected */
  private decodeFailed = false;
  /** ends the current WebRTC first-frame watch (its visibilitychange listener) - re-review F1 */
  private stopFirstFrameWatch?: () => void;
  /** frames decode but the browser refused autoplay: the picture asks for a tap (re-review F2) */
  @state() needsTap = false;
  private webrtcConnected = false;
  /** PLAYER-HA2612-2590: the explanation panel of the arrival badge is open */
  @state() private arrivalOpen = false;
  /** PLAYER-HA2612-2590: this player's video floats in the browser's picture-in-picture window */
  @state() pip = false;
  /** PLAYER-HA2612-2590: seconds to the next refresh of the still (the transcode cap's refreshing snapshot) */
  @state() private stillLeft = 0;
  private stillSince = 0;
  private stillClock = 0;
  /** PLAYER-HA2612-2590: the player was moved to the page's picture-in-picture dock when its screen went away while it floated */
  private docked = false;
  @query('sw-zoom-surface') private surface?: SwZoomSurface;
  @query('.vbadge.arr') private badgeEl?: HTMLElement;
  /** WEBRTC-REACH-2590: this walk of an `auto` remote plan starts on MSE (the tab remembers WebRTC as unreachable); decided once per
   * reconnect so a miss noted half-way does not reorder the steps under `step` */
  private planWebrtcDown = false;
  /** WEBRTC-REACH-2590: a WebRTC attempt of this player reached no ICE connection within its bound (the next MSE socket says so once) */
  private iceMissed = false;
  /** WEBRTC-REACH-2590: why the socket being opened replaces WebRTC (its `transport_fallback`), '' when it does not */
  private transportWhy: TransportFallback = '';
  /** NMC-VIDEO-2632: the video server did not answer this player's WebRTC offer within `answerMs` (the next MSE socket says so once;
   * never the tab's "WebRTC unreachable" memory - the network was not tested) */
  private answerMissed = false;
  /** NMC-VIDEO-2632: the answer bound (ms) - the installation setting `media.webrtc_answer_s` */
  private answerMs = WEBRTC_ANSWER_MS;
  /** NMC-VIDEO-2632: performance.now() when the current WebRTC attempt sent its offer / received the answer (0 = not yet) - the ICE
   * bound and the first-frame cap run from the answer, the answer bound from the offer */
  private offerAt = 0;
  private answerAt = 0;
  /** NMC-VIDEO-2632: a WebRTC attempt without the first-frame watch arms its media timeout when the answer arrives */
  private answerArrived?: () => void;

  @query('video') private video!: HTMLVideoElement;
  private ws: WebSocket | null = null;
  private pc: RTCPeerConnection | null = null;
  private ms: MediaSource | null = null;
  private sb: SourceBuffer | null = null;
  private queue: ArrayBuffer[] = [];
  private timer: number | undefined;
  private retryTimer: number | undefined;
  /** WARMUP-POLISH-2421: the socket-open bound and the connecting cap of the current attempt */
  private openTimer: number | undefined;
  private capTimer: number | undefined;
  /** WARMUP-POLISH-2421: the error is one a viewer can retry by hand (the server did not answer): the tile shows "נסה שוב" */
  @state() private offerRetry = false;
  /** WALL-FOLLOWUPS-2660: this tile waits longer than any player used to: it shows its own retry key */
  @state() private longWait = false;
  /** the camera of the try in progress, when the server accepted the try's first socket (0: none yet) and the try's bound for a first
   * picture then, and whether the server accepted its last socket (a live session there) */
  private tryCam = '';
  private acceptedAt = 0;
  private tryWhole = 0;
  private accepted = false;
  /** the steps this walk opened: the way back to the main twin (trySubFallback) is taken once a walk - a camera that sends nothing at all
   * otherwise went round from main to sub and back to main for ever, without any wait between two walks */
  private walked = new Set<string>();
  private unsubWait?: () => void;
  /** HEALTH-GO2RTC-2430: the video service itself is down - one message, no own retry timer; the shared watch (api/video-service)
   * re-checks on a backoff to 60 s and this tile reconnects when it reports the recovery */
  @state() private serviceDown = false;
  /** PLAYER-ERROR-TEXT-2530: the retry hint under a relay error's sentence (api/stream-errors), '' for any other error */
  @state() private errorHint = '';
  /** PLAYER-ERROR-TEXT-2530: the last relay error frame's sentence and code: a failure that ends on that sentence shows its hint */
  private streamErr: { text: string; code: string } | null = null;
  private unsubService: (() => void) | undefined;
  /** HEALTH-GO2RTC-2430: the current socket delivered a frame (text or media) - a close without one is checked against the server */
  private gotFrame = false;
  /** GO2RTC-STREAM-SYNC-2436: this socket's server said `{"type":"replaced"}` - its close (1000 through HA ingress) is the 4410. */
  private replacedSaid = false;
  private generation = 0;
  private triedWebrtc = false;
  private pendingMime = '';
  private attempts = 0;
  private lastPreferMse = false;

  // WALL-PERF-2640: nothing drawn over the live picture uses backdrop-filter. A blurred pill over a <video> makes the browser draw that
  // video into an off-screen picture and blur it again for every frame, in the GPU process - the same process that decodes. Measured
  // 12-13.12 on a 31-tile wall (704x576, 25 fps; docs/changes/WALL-PERF-2640.md). The pills keep their scrim (--sw-video-scrim), which is
  // readable on its own: the lite look never had the blur.
  static styles = css`
    :host {
      display: block;
      position: relative;
      inline-size: 100%;
      block-size: 100%;
      background: var(--sw-video-bg);
      overflow: hidden;
      /* SKIN-QA-2403: the tile's own width decides whether the top-start tag shares the top row with a top-end badge (.subtag below) */
      container: swlp / inline-size;
    }
    video,
    img.poster {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: contain;
      background: var(--sw-video-bg);
    }
    img.poster {
      object-fit: cover;
    }
    /* the live picture's own framing (the fit property) - separate rules from the poster's own default above */
    :host([fit='cover']) video {
      object-fit: cover;
    }
    :host([fit='fill']) video {
      object-fit: fill;
    }
    /* T018 re-review: match the poster to the live framing choice too, so a wide/spanned tile does not crop
       while connecting and then jump to a stretched frame the moment live video starts. */
    :host([fit='fill']) img.poster {
      object-fit: fill;
    }
    video.hidden {
      visibility: hidden;
    }
    .status {
      position: absolute;
      inset-inline-start: 8px;
      inset-block-end: 8px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-2xs);
      font-weight: 600;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim);
      border-radius: 999px;
      padding: 2px 8px;
      /* WALL-PERF-2640: no backdrop-filter over the live picture (the note above the styles) */
    }
    .status i {
      inline-size: 6px;
      block-size: 6px;
      border-radius: 50%;
      background: var(--sw-warning);
    }
    .status.playing i {
      background: var(--sw-success);
    }
    .status.error i {
      background: var(--sw-danger);
    }
    .center {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--sw-on-video-2);
      font-size: var(--sw-fs-xs);
      text-align: center;
      padding: 12px;
      background: color-mix(in srgb, var(--sw-video-bg) 35%, transparent);
    }
    .center div {
      display: grid;
      justify-items: center;
      gap: 6px;
    }
    .center .hint {
      font-size: var(--sw-fs-2xs);
      opacity: 0.75;
    }
    /* HEALTH-GO2RTC-FOLLOWUP-2431: the administrator's choice of video service inside the "video service unavailable" notice */
    .center sw-video-service-picker {
      inline-size: min(340px, 100%);
      text-align: start;
      color: var(--sw-on-video);
    }
    /* WARMUP-POLISH-2421: the viewer's retry when the video server does not answer */
    .center .again {
      margin-block-start: 2px;
      padding: 6px 14px;
      min-block-size: 32px;
      border: 1px solid var(--sw-video-line);
      border-radius: 999px;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: 600;
      cursor: pointer;
    }
    .spin {
      inline-size: 22px;
      block-size: 22px;
      border: 2px solid var(--sw-video-line);
      border-top-color: var(--sw-on-video);
      border-radius: 50%;
      animation: spin 0.9s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spin {
        animation: none;
      }
    }
    .mute {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-end: 8px;
      inline-size: 26px;
      block-size: 26px;
      border-radius: 50%;
      border: 0;
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .mute:hover {
      background: var(--sw-video-scrim-strong);
    }
    .mute:focus-visible,
    .tap:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-on-video);
      outline-offset: var(--sw-focus-offset);
    }
    :host([compact]) .mute,
    :host([compact]) .status span.t {
      display: none;
    }
    /* CR-008 D7: what is playing on the remote channel (profile · transport), and an announced fallback */
    .vbadge {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      direction: ltr;
      font-size: var(--sw-fs-2xs);
      font-weight: 600;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim);
      border-radius: 999px;
      padding: 2px 8px;
      /* WALL-PERF-2640: no backdrop-filter over the live picture (the note above the styles) */
    }
    .vbadge.mse {
      background: color-mix(in srgb, var(--sw-warning-text) 85%, transparent);
    }
    .vbadge.trying {
      background: var(--sw-video-scrim);
      font-weight: 500;
      opacity: 0.85;
    }
    /* re-review F2: autoplay refused (iOS Low Power Mode) - one tap starts the decoded stream */
    .tap {
      position: absolute;
      inset: 0;
      margin: auto;
      inline-size: max-content;
      block-size: max-content;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      border: 0;
      border-radius: 999px;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      font: inherit;
      font-size: var(--sw-fs-base);
      font-weight: 600;
      cursor: pointer;
    }
    .vnotice {
      position: absolute;
      inset-inline: 8px;
      inset-block-start: 34px;
      font-size: var(--sw-fs-xs);
      line-height: 1.4;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim-strong);
      border-radius: var(--sw-r-sm);
      padding: 4px 8px;
      text-align: start;
    }
    :host([compact]) .vnotice {
      display: none;
    }
    /* VIDEO-SUB-FALLBACK-2402: the automatic quality moved this tile to the main stream - quiet, top-start (the badges sit top-end) */
    .subtag {
      position: absolute;
      inset-inline-start: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      font-weight: 500;
      /* SKIN-QA-2403: the full on-video ink, as the status pill beside it - the 72 % ink read at 3.3:1 when the picture under the scrim is
         bright (a sunlit yard, a white wall; the tile's picture is never known). Still quiet: weight 500, the smallest size, no icon. */
      color: var(--sw-on-video);
      background: var(--sw-video-scrim);
      /* WALL-PERF-2640: no backdrop-filter over the live picture (the note above the styles) */
      border-radius: 999px;
      padding: 2px 8px;
      pointer-events: none;
    }
    /* SKIN-QA-2403: the remote channel's profile badge (.vbadge) is "direction: ltr", so its inline END is the right edge - the same
       corner as this tag's inline start in the RTL shell: the two lay on top of each other on every remote tile. The tag steps down
       to a second row under the badge. The H.265 tag sits at the real end (left): it meets the tag only on a narrow tile. */
    .vbadge ~ .subtag {
      inset-block-start: 30px;
    }
    @container swlp (max-width: 240px) {
      .h265tag ~ .subtag {
        inset-block-start: 30px;
      }
    }
    /* SKIN-QA-FOLLOWUP-2404 (owner round 22: the fallback stays visible on every tile): a tile narrower than SUB_CHIP_MAX (a phone wall
       of three columns, ~116 x 65 px) has no free row for the words - not beside the remote profile badge (top-start), not under it (the
       camera's name). The tag becomes a CHIP: a 20 px circle with the "up" glyph (stepped up from the sub stream to the main one) in the
       bottom-end corner, on the name's row, opposite the name (sw-camera-tile keeps the name clear of it). The words stay in the DOM,
       visually hidden (the accessible name); they are the tooltip under a mouse and show in a bubble on a long press. */
    .subtag .subico {
      display: none;
    }
    :host([data-subchip]) .subtag,
    :host([data-subchip]) .vbadge ~ .subtag,
    :host([data-subchip]) .h265tag ~ .subtag {
      inset-block-start: auto;
      inset-inline-start: auto;
      inset-inline-end: 6px;
      inset-block-end: 6px;
      display: grid;
      place-items: center;
      box-sizing: border-box;
      inline-size: 20px;
      block-size: 20px;
      padding: 0;
      border-radius: 50%;
      pointer-events: auto;
      cursor: default;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
      user-select: none;
      -webkit-user-select: none;
    }
    /* a finger-sized area for the long press, drawn nowhere (a short tap passes on to the tile) */
    :host([data-subchip]) .subtag::after {
      content: '';
      position: absolute;
      inset: -8px;
    }
    :host([data-subchip]) .subtag .subico {
      display: inline-flex;
    }
    :host([data-subchip]) .subtag .subtxt {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    /* the long-press words: over the tile, above the chip; they wrap rather than run off a narrow tile */
    .subhint {
      position: absolute;
      inset-inline-end: 6px;
      inset-block-end: 32px;
      z-index: 2;
      box-sizing: border-box;
      max-inline-size: calc(100% - 12px);
      padding: 4px 8px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-xs);
      font-weight: 500;
      line-height: 1.3;
      white-space: normal;
      overflow-wrap: anywhere;
      pointer-events: none;
    }
    /* LIVE-H265-2341: the server played a fallback of an H.265 stream (another profile, or the transcoded H.264 variant) */
    .h265tag {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      font-weight: 600;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim);
      border-radius: 999px;
      padding: 2px 8px;
      /* WALL-PERF-2640: no backdrop-filter over the live picture (the note above the styles) */
    }
    /* under a remote plan its own badge sits there: the tag goes below it */
    .h265tag.below {
      inset-block-start: 34px;
    }
    /* H265-FIRST-2640 review F1: "נסה H.265" under the tag - only this browser's memory keeps the camera's H.265 off */
    .h265retry {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 34px;
      font: inherit;
      font-size: var(--sw-fs-2xs);
      font-weight: 600;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim-strong);
      border: 0;
      border-radius: 999px;
      padding: 2px 8px;
      cursor: pointer;
    }
    .h265retry.below {
      inset-block-start: 60px;
    }
    /* re-review L1: on a compact tile a 24 px round key (a finger-sized area around it), not the words */
    .h265retry.key,
    .center .again.key {
      display: grid;
      place-items: center;
      box-sizing: border-box;
      inline-size: 24px;
      block-size: 24px;
      padding: 0;
      border-radius: 50%;
    }
    .h265retry.key {
      inset-block-start: 32px;
    }
    /* WALL-FOLLOWUPS-2660: in the place of the message's icon, so a small tile needs no more room */
    .center .again.key {
      position: relative;
      margin: 0;
      min-block-size: 0;
    }
    .h265retry.key::after,
    .center .again.key::after {
      content: '';
      position: absolute;
      inset: -8px;
    }
    .h265retry.key.below {
      inset-block-start: 58px;
    }
    /* the transcode cap is full: the snapshot refreshes behind this notice (no black tile, no spinner loop) */
    .stillnote {
      position: absolute;
      inset-inline: 8px;
      inset-block-end: 34px;
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-2xs);
      line-height: 1.4;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim-strong);
      border-radius: var(--sw-r-sm);
      padding: 4px 8px;
      text-align: start;
    }
    /* ---------- PLAYER-HA2612-2590 (the approved player mockup of 08.12) ---------- */
    /* decision 9: on a zoomable player the audio button sits beside the "live" label (the bottom-end corner is the mini-map's) */
    .hudrow {
      position: absolute;
      inset-inline-start: var(--sw-s-2);
      inset-block-end: var(--sw-s-2);
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      z-index: 2;
    }
    .hudrow .status,
    .hudrow .mute {
      position: relative;
      inset: auto;
    }
    .hudrow .mute {
      inline-size: calc(var(--sw-s-1) * 7);
      block-size: calc(var(--sw-s-1) * 7);
    }
    /* a finger-sized area around the small round button and the badge (44 px), drawn nowhere */
    .hudrow .mute::after,
    .vbadge.arr::after {
      content: '';
      position: absolute;
      inset: calc(var(--sw-s-1) * -2.25);
    }
    /* decision 2: the "how the video arrives" badge - plain words, a button that opens the explanation panel */
    .vbadge.arr {
      direction: inherit;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: calc(var(--sw-s-1) * 6.5);
      box-sizing: border-box;
      padding: calc(var(--sw-s-1) * 0.75) var(--sw-s-2);
      padding-inline-start: calc(var(--sw-s-1) * 2.5);
      border: 0;
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
      cursor: pointer;
      z-index: 2;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background-color 160ms ease, transform 120ms var(--sw-ease-out, ease);
    }
    .vbadge.arr.mse,
    .vbadge.arr.trying {
      background: var(--sw-video-scrim);
      opacity: 1;
    }
    .vbadge.arr[aria-expanded='true'] {
      background: var(--sw-video-scrim-strong);
    }
    @media (hover: hover) and (pointer: fine) {
      .vbadge.arr:hover {
        background: var(--sw-video-scrim-strong);
      }
    }
    .vbadge.arr:active {
      transform: scale(0.97);
    }
    .vbadge.arr:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-on-video);
      outline-offset: var(--sw-focus-offset);
    }
    .vbadge.arr .dot {
      inline-size: calc(var(--sw-s-1) * 1.75);
      block-size: calc(var(--sw-s-1) * 1.75);
      border-radius: 50%;
      background: var(--sw-success);
      flex: none;
    }
    .vbadge.arr[data-tone='warn'] .dot {
      background: var(--sw-warning);
    }
    .vbadge.arr[data-tone='still'] .dot,
    .vbadge.arr[data-tone='idle'] .dot {
      background: var(--sw-on-video-2);
    }
    .vbadge.arr sw-icon {
      opacity: 0.85;
    }
    .vbadge.arr .num {
      font-variant-numeric: tabular-nums;
    }
    :host([arrival='short']) .vbadge.arr,
    :host([arrival='issue']) .vbadge.arr {
      min-block-size: calc(var(--sw-s-1) * 5.5);
      padding: calc(var(--sw-s-1) * 0.5) var(--sw-s-1h);
      padding-inline-start: var(--sw-s-2);
      font-size: var(--sw-fs-2xs);
    }
    /* the badge reads in the page's direction (it is words now, not "main·WebRTC"), so it sits in the corner opposite the fallback tag:
       the tag stays on the top row; on a narrow tile the badge is the dot and the info glyph only (the words open with a tap) */
    .vbadge.arr ~ .subtag {
      inset-block-start: var(--sw-s-2);
    }
    @container swlp (max-width: 15rem) {
      .vbadge.arr .w {
        display: none;
      }
      .vbadge.arr {
        gap: var(--sw-s-1);
        padding-inline: calc(var(--sw-s-1) * 1.75);
      }
    }
    /* a refreshing still: a thin bar fills up to the next picture */
    .stillbar {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 0;
      block-size: calc(var(--sw-s-1) * 0.75);
      background: color-mix(in srgb, var(--sw-on-video) 16%, transparent);
      direction: ltr;
      pointer-events: none;
      z-index: 1;
    }
    .stillbar i {
      display: block;
      block-size: 100%;
      background: var(--sw-on-video);
      opacity: 0.8;
      transform-origin: 0 50%;
      transition: transform 1s linear;
    }
    /* picture-in-picture: the place of the floating video */
    .piphold {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: color-mix(in srgb, var(--sw-video-bg) 88%, transparent);
      text-align: center;
      padding: var(--sw-s-3);
      z-index: 3;
    }
    .piphold > div {
      display: grid;
      justify-items: center;
      gap: calc(var(--sw-s-1) * 2.5);
      color: var(--sw-on-video-2);
      font-size: var(--sw-fs-sm);
    }
    .piphold button {
      min-block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      padding: 0 var(--sw-s-4h);
      border-radius: var(--sw-r-pill);
      border: calc(var(--sw-s-1) * 0.25) solid var(--sw-video-line);
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .piphold button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-on-video);
      outline-offset: var(--sw-focus-offset);
    }
    sw-zoom-surface {
      position: absolute;
      inset: 0;
    }
    @media (prefers-reduced-motion: reduce) {
      .vbadge.arr,
      .stillbar i {
        transition: none;
      }
      .vbadge.arr:active {
        transform: none;
      }
    }
  `;

  /** Owner 2026-10-01: the notes about how the stream plays (media.video_notices, default off); the badge keeps the same text as its tooltip. */
  @state() private showNotices = false;
  /** SKIN-QA-FOLLOWUP-2404: the player is narrower than SUB_CHIP_MAX (the fallback tag is drawn as a chip there). */
  @state() private narrow = false;
  /** MAIN-REFUSED-SUB-2840: the same for the longer sentences (mainChipMax) */
  @state() private narrowLong: Record<MainRefusal, boolean> = { recorder_refused: false, main_unavailable: false };
  /** SKIN-QA-FOLLOWUP-2404: the chip's words are shown (a long press). */
  @state() private subHint = false;
  private sizeRo: ResizeObserver | null = null;
  private hintPress: { x: number; y: number; timer: number } | null = null;
  private hintHide = 0;
  private swallowClick = false;

  connectedCallback() {
    super.connectedCallback();
    this.sizeRo?.disconnect(); // a player moved to the picture-in-picture dock connects again
    if (typeof ResizeObserver === 'function') {
      this.sizeRo = new ResizeObserver(() => {
        const width = this.getBoundingClientRect().width;
        const narrow = width < SUB_CHIP_MAX;
        if (narrow !== this.narrow) this.narrow = narrow;
        const long = { recorder_refused: width < mainChipMax(MAIN_REFUSED_TEXT.recorder_refused), main_unavailable: width < mainChipMax(MAIN_REFUSED_TEXT.main_unavailable) };
        if (long.recorder_refused !== this.narrowLong.recorder_refused || long.main_unavailable !== this.narrowLong.main_unavailable) this.narrowLong = long;
      });
      this.sizeRo.observe(this);
    }
    void primeH265Support(); // H265-FIRST-2640: ask this device once per page (MediaCapabilities); the quick answer stands until then
    void productSettings()
      .then((s) => {
        this.showNotices = s['media.video_notices'] === 'true';
        this.answerMs = webrtcAnswerMs(s['media.webrtc_answer_s']); // NMC-VIDEO-2632
        const policy = normalizePolicy(s['media.h265_policy']);
        if (policy === this.h265Policy) return;
        this.h265Policy = policy;
        // the chain of an H.265 camera depends on the policy: open it again under the installation's choice
        if (this.active && this.cameraId && !this.wsUrl && (streamCodec(this.encoding, 'main') === 'h265' || streamCodec(this.encoding, 'sub') === 'h265')) this.reconnect();
      })
      .catch(() => undefined);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    // PLAYER-HA2612-2590: the video floats (picture-in-picture) and its screen went away - the player moves at once (the same task, so
    // the media element is not paused) to a hidden dock on the page and keeps its stream; it ends when the floating window closes.
    // A browser that closes the window on the move fires `leavepictureinpicture`, which ends the docked player the same way.
    if (!this.docked && this.pip && pipActive(document as PipDocumentLike, this.video) && document.body) {
      this.docked = true;
      pipDock().append(this);
      return;
    }
    this.sizeRo?.disconnect();
    this.sizeRo = null;
    this.endHintPress();
    window.clearTimeout(this.hintHide);
    window.clearTimeout(this.limitTimer);
    this.disconnect();
  }

  /** SKIN-QA-FOLLOWUP-2404: the fallback is drawn as the chip (reflected as `data-subchip`; sw-camera-tile keeps the name clear of it). */
  private get subChip(): boolean {
    return (this.mainHeld ? this.narrowLong[this.mainHeld] && !this.limitOver : this.narrow && this.subFellBack) && this.status !== 'error';
  }

  private endHintPress() {
    if (this.hintPress) window.clearTimeout(this.hintPress.timer);
    this.hintPress = null;
  }

  /** A long press on the chip shows its words. */
  private onChipDown = (e: PointerEvent) => {
    this.endHintPress();
    this.swallowClick = false;
    const timer = window.setTimeout(() => {
      this.hintPress = null;
      this.swallowClick = true; // the release that ends a long press does not also open the camera
      this.subHint = true;
      window.clearTimeout(this.hintHide);
      this.hintHide = window.setTimeout(() => (this.subHint = false), SUB_HINT_SHOW_MS);
    }, SUB_HINT_PRESS_MS);
    this.hintPress = { x: e.clientX, y: e.clientY, timer };
  };

  private onChipMove = (e: PointerEvent) => {
    if (this.hintPress && Math.hypot(e.clientX - this.hintPress.x, e.clientY - this.hintPress.y) > SUB_HINT_MOVE_PX) this.endHintPress();
  };

  private onChipUp = () => this.endHintPress();

  private onChipClick = (e: Event) => {
    if (!this.swallowClick) return;
    this.swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  };

  private onChipMenu = (e: Event) => {
    if (this.subChip) e.preventDefault(); // no text-selection / context menu under a long press
  };

  /** The first render (properties set) and every later change of camera/profile/mode/active (re)connects. */
  protected updated(changed: Map<string, unknown>) {
    this.toggleAttribute('data-subchip', this.subChip);
    if (!this.subChip && this.subHint) this.subHint = false;
    // PLAYER-HA2612-2590: the panel closes with its badge (an error, the end of the stream)
    if (this.arrivalOpen && !this.badgeEl) this.arrivalOpen = false;
    // the on-demand parts (player-lazy.ts): the zoom of a zoomable player, the explanation once its badge is drawn
    if (this.zoomable) void loadZoomSurface();
    arrivalPopFor(this.renderRoot);
    // H265-FIRST-2640: the camera's own H.265 streams are asked about with their real codec string (the answer serves the next attempt)
    if (changed.has('encoding')) for (const p of ['main', 'sub'] as const) if (hevcCodecString(this.entryFor(p))) void primeH265Support(this.entryFor(p));
    if (changed.has('active') || changed.has('cameraId') || changed.has('livePath') || changed.has('profile') || changed.has('mode') || changed.has('wsUrl') || changed.has('plan') || changed.has('preferred') || changed.has('autoProfile')) {
      this.endStill();
      if (!this.active || (!this.cameraId && !this.wsUrl && !this.livePath)) this.disconnect();
      else this.reconnect();
    }
  }

  /** Playback helpers: the media element's own clock (seconds since this generation started). */
  get mediaTime(): number {
    return this.video?.currentTime ?? 0;
  }

  /** Seconds of media already buffered ahead of the playhead (0 when nothing is buffered around it). */
  get bufferAhead(): number {
    const v = this.video;
    if (!v || !v.buffered.length) return 0;
    for (let i = 0; i < v.buffered.length; i++) {
      if (v.currentTime >= v.buffered.start(i) - 0.05 && v.currentTime <= v.buffered.end(i)) return v.buffered.end(i) - v.currentTime;
    }
    return 0;
  }

  /** T066 frame step inside the buffered media: pauses and moves the playhead by `frames` at `fps`. Returns false
   * (and moves nothing) when the target frame is not buffered — a real seek is needed then. */
  stepFrame(frames: number, fps = 25): boolean {
    const v = this.video;
    if (!v || !v.buffered.length || !fps) return false;
    v.pause();
    const target = v.currentTime + frames / fps;
    for (let i = 0; i < v.buffered.length; i++) {
      if (target >= v.buffered.start(i) && target <= v.buffered.end(i)) {
        v.currentTime = target;
        return true;
      }
    }
    // forward, just past what has arrived: the relay keeps sending while paused, so the frame is on its way — the
    // element waits for it; backward beyond the buffer is gone (evicted) and needs a real seek
    const end = v.buffered.end(v.buffered.length - 1);
    if (frames > 0 && target > end && target - end <= 1.0) {
      v.currentTime = target;
      return true;
    }
    return false;
  }

  /** Playback rate of the rendered stream (T042): a synchronized group nudges a tile a few percent faster or slower to close a small drift without a re-seek. */
  get rate(): number {
    return this.video?.playbackRate ?? 1;
  }

  set rate(value: number) {
    if (this.video && Math.abs(this.video.playbackRate - value) > 0.001) this.video.playbackRate = value;
  }

  get paused(): boolean {
    return this.video?.paused ?? true;
  }

  pause() {
    this.video?.pause();
  }

  resume() {
    void this.video?.play().catch(() => undefined);
  }

  /** Public: drop the current connection (if any) and open a fresh one. */
  reconnect() {
    if (!this.walkRestart) this.h265Downs.clear(); // H265-FIRST-2640: a new walk (an H.265 step-down keeps what it stepped down from)
    this.syncH265Encoding(); // re-review M3: before the chain is ordered by what this browser remembers
    this.disconnect();
    this.tryCam = this.cameraId;
    if (!this.walkRestart) this.acceptedAt = 0;
    this.walked.clear();
    this.step = 0;
    this.wallMseFirst = this.fastFallback && this.mode === 'auto' && webrtcUnreachable();
    this.decodeFailed = false;
    this.lastGood = null; // a new camera / profile / choice (or the viewer's own "reconnect"): the plan starts from its top
    this.freezes = 0;
    this.iceMissed = false;
    this.answerMissed = false;
    this.planWebrtcDown = false;
    this.planWebrtcDown = this.laddered && planMseFirst(this.mode, this.steps(), webrtcUnreachable()); // WEBRTC-REACH-2590
    this.noteSubRemembered();
    this.buildChain();
    this.connect();
  }

  /** KIOSK-WALL-2641: what the decode watch of this connection has seen so far - asked by a display that turns its page; null
   * whenever nothing plays (the first judged sample comes after about 10 s of playing). */
  get decodeSeen(): TurnSeen | null {
    return this.status === 'playing' && this.decodeWatchGen === this.generation ? { run: this.seen.run, share: this.seen.share, from: this.seenFrom, at: this.seenAt } : null;
  }

  /** KIOSK-WALL-2641: the stream failed and has not played since, also while it is being tried again */
  get failing(): boolean {
    return this.status === 'error' || ((this.attempts > 0 || (this.patient && !!liveWaits.get(this.cameraId))) && this.status !== 'playing');
  }

  /** WALL-PERF-2640 (MSE group): this player plays over MSE and a fresh connection of its would start on WebRTC - the choice allows
   * it and this tab does not remember WebRTC as unreachable. Re-review N5: judged on the chain `reconnect()` would really walk (a sub
   * stream remembered dead puts main first), and in a browser that plays H.265 over MSE only the move needs proof that the stream
   * it would ask for is H.264: never an H.265 tile, never a stream the server already replaced, never one whose codec is unknown
   * (the server would answer `h265=0` with another profile, a refusal or a transcode). */
  get canMoveToWebrtc(): boolean {
    if (this.transport !== 'mse' || this.status !== 'playing' || this.mode === 'mse' || this.recorded || !!this.wsUrl || webrtcUnreachable()) return false;
    const support = h265Support();
    let chain = this.laddered
      ? orderForH265(decodeLadder(this.plan).filter((st) => this.mode !== 'webrtc' || st.transport === 'webrtc'), this.encoding, support, this.mode, this.h265Policy)
      : this.cameraId ? orderForH265(lanLadder(this.profile, this.mode, this.autoProfile), this.encoding, support, this.mode, this.h265Policy) : [];
    if (this.subFallbackApplies() && subDown(this.cameraId)) chain = mainFirst(chain);
    const first = chain[0];
    if (first?.transport !== 'webrtc') return false;
    if (support.webrtc) return true;
    const served = this.served;
    if (served && served.kind !== 'native') return false;
    const playing = (served?.codec ?? '').toLowerCase().replace(/[.+\- ]/g, '');
    if (/h265|hevc|hvc1|hev1/.test(playing)) return false;
    const known = streamCodec(this.encoding, first.profile);
    return known === 'h264' || (known === 'unknown' && !!served && served.profile === first.profile && /h264|avc/.test(playing));
  }

  /** WALL-PERF-2640 (MSE group): the wall asks this MSE tile to play over WebRTC - a fresh connection that starts at the top of the
   * plan, whatever step this tab remembers as the one that worked. A WebRTC miss falls back to MSE the usual way. False = not moved. */
  moveToWebrtc(): boolean {
    if (!this.canMoveToWebrtc) return false;
    this.webrtcFirst = true;
    this.reconnect();
    return true;
  }

  /** LAN / Ingress: the fallback chain of a live catalogue camera, a remembered working step first. */
  private buildChain() {
    this.chainIndex = 0;
    this.chainRemembered = false;
    const webrtcFirst = this.webrtcFirst;
    this.webrtcFirst = false; // re-review N13: on every path, the remote plan's too
    if (this.laddered || this.wsUrl || !this.cameraId) {
      this.chain = [];
      return;
    }
    const natural = lanLadder(this.profile, this.mode, this.autoProfile);
    const remembered = webrtcFirst ? null : rememberedStep(this.cameraId, this.profile, this.mode);
    this.chain = orderLadder(natural, remembered);
    this.chainRemembered = !!remembered && sameStep(this.chain[0], remembered) && !sameStep(natural[0], remembered);
    this.chainConnectFailed = false;
    // WebRTC known unreachable from this tab (owner 2026-10-05): an `auto` chain starts on MSE without its own wait
    this.chainWebrtcDown = this.mode === 'auto' && !remembered && webrtcUnreachable();
    if (this.chainWebrtcDown) this.chain = mseFirst(natural);
    // LIVE-H265-2341: an H.265 stream this device decodes over MSE only starts there (no WebRTC wait that cannot succeed)
    else if (!remembered) this.chain = orderForH265(natural, this.encoding, () => this.h265For(natural[0]?.profile ?? this.profile), this.mode, this.h265Policy);
    if (this.subRemembered) this.chain = mainFirst(this.chain); // VIDEO-SUB-FALLBACK-2402: no sub attempt while it is remembered dead
  }

  /** What this tab remembers of the camera: a sub stream that gives nothing (VIDEO-SUB-FALLBACK-2402, automatic quality only), or - a wall
   * tile - a main stream its recorder refused (MAIN-REFUSED-SUB-2840). */
  private noteSubRemembered() {
    this.subRemembered = this.subFallbackApplies() && subDown(this.cameraId);
    if (this.walkRestart && this.mainHeld) return; // the same walk again (an H.265 step-down): the refusal still stands
    this.mainHeld = this.patient && this.mainRefusalApplies() ? mainRefused(this.cameraId) : '';
    this.fallbackWhy = this.subRemembered ? 'sub_remembered' : this.mainHeld ? 'main_remembered' : '';
    this.sayLimit(mainRefusedLeft(this.cameraId));
  }

  /** LIMIT-TAG-ENDS-2870: the sentence about the recorder's limit stands for `left` ms. Another tile of this camera that was refused meanwhile makes it longer. */
  private sayLimit(left: number) {
    window.clearTimeout(this.limitTimer);
    this.limitOver = false;
    if (this.mainHeld !== 'recorder_refused') return;
    this.limitTimer = window.setTimeout(() => {
      const more = mainRefusedLeft(this.cameraId);
      if (more > 0) this.sayLimit(more);
      else this.limitOver = true;
    }, left + 50);
  }

  /** MAIN-REFUSED-SUB-2840: a live catalogue camera asked for its main stream (not a sub tile that fell back to it). */
  private mainRefusalApplies(): boolean {
    return !!this.cameraId && !this.wsUrl && ((this.laddered ? this.decodeLadderFirst() : null) ?? this.profile) === 'main';
  }

  /** MAIN-REFUSED-SUB-2840: the recorder refused this main stream - the sub stream on the same step. True when it was taken. */
  private takeSubForRefusedMain(code: MainRefusal): boolean {
    if (this.mainHeld || !this.mainRefusalApplies() || this.effectiveProfile !== 'main') return false;
    noteMainRefused(this.cameraId, code);
    this.mainHeld = code;
    this.fallbackWhy = 'main_refused';
    this.sayLimit(MAIN_REFUSED_TTL_MS);
    console.info('sw-live-player: the recorder refused the main stream, sub stream on the same transport', this.cameraId);
    this.connect(); // a fresh socket, the same step
    return true;
  }

  /** The step as it is really played (MAIN-REFUSED-SUB-2840: a refused main stream is replaced by the sub one, the transport stays). */
  private played(step: VideoStep | null | undefined): VideoStep | null {
    return step && this.mainHeld ? { ...step, profile: 'sub' } : (step ?? null);
  }

  /** The automatic quality of a live catalogue camera whose own profile is sub (the wall's default quality). */
  private subFallbackApplies(): boolean {
    return this.autoProfile && this.profile === 'sub' && !!this.cameraId && !this.wsUrl;
  }

  /** VIDEO-SUB-FALLBACK-2402: the failing SUB step's main twin on the same transport, when the quality is automatic. True when it was
   * taken (a fresh socket is opening). */
  private trySubFallback(): boolean {
    if (!this.subFallbackApplies() || this.status === 'playing') return false;
    const ladder = this.laddered ? this.steps() : this.chain;
    const current = this.currentStep ?? this.lanStep;
    const alt = subFallbackStep(ladder, current);
    if (!alt || this.walked.has(badgeLabel(alt))) return false;
    const why: SubFallbackReason = this.failKind || 'sub_connect';
    noteSubDown(this.cameraId);
    this.fallbackWhy = why;
    console.info('sw-live-player: sub stream gave nothing, main stream on the same transport', this.cameraId, why, alt.transport);
    const i = ladder.findIndex((x) => sameStep(x, alt));
    if (this.laddered) this.step = i;
    else this.chainIndex = i;
    this.connect(); // a fresh socket: go2rtc must not keep the dead consumer of the old one
    return true;
  }

  /** A LAN / Ingress chain is in force (live catalogue camera, no remote plan). */
  get lanChained(): boolean {
    return !this.laddered && !this.wsUrl && !!this.cameraId && this.chain.length > 0;
  }

  /** The LAN chain step being played or tried. */
  get lanStep(): VideoStep | null {
    return this.lanChained ? this.played(this.chain[this.chainIndex]) : null;
  }

  /** Another step of the LAN chain is left after the current one. */
  private hasChainStep(): boolean {
    return this.lanChained && this.chainIndex + 1 < this.chain.length;
  }

  /** The current LAN step failed before its first frame: the next allowed step, or the end of the chain. */
  private chainNext(reason: string, decode = false) {
    if (decode) this.decodeFailed = true;
    // a WebRTC step that never connected on an `auto` chain: WebRTC is unreachable from here for a while (every
    // `auto` player of this tab starts on MSE until the memory expires), and this camera is not pinned to MSE for a day
    if (!decode && this.mode === 'auto' && this.chain[this.chainIndex]?.transport === 'webrtc') {
      this.chainConnectFailed = true;
      if (!this.answerMissed) noteWebrtcUnreachable(); // NMC-VIDEO-2632: a late answer is the video server's, not the network's
    }
    if (this.chainRemembered && this.chainIndex === 0) rememberStep(this.cameraId, this.profile, this.mode, null);
    this.chainRemembered = false;
    // VIDEO-SUB-FALLBACK-2402: the sub stream itself gives nothing (no media / go2rtc refused it): its main twin on this transport now
    if (!decode && (this.failKind === 'sub_no_media' || this.failKind === 'sub_error') && this.trySubFallback()) return;
    for (let j = this.chainIndex + 1; j < this.chain.length; j++) {
      // the other profile only once a step proved the stream undecodable - not after a mere connection failure
      if (this.chain[j].profile === this.profile || this.decodeFailed) {
        this.chainIndex = j;
        this.connect(); // a fresh socket: go2rtc must not keep the dead consumer of the old one
        return;
      }
    }
    // VIDEO-SUB-FALLBACK-2402: no sub step left (a connect failure walked the policy's own order first): the main twin
    if (!this.decodeFailed && this.trySubFallback()) return;
    const message = this.decodeFailed && this.mode === 'webrtc' ? tr('WebRTC התחבר אך הדפדפן לא מפענח את הזרם הזה — בחר MSE או אוטומטי') : reason;
    // undecodable everywhere: retrying the same chain cannot help. WALL-FOLLOWUPS-2660: a chain that ended on the server's own error (the
    // camera's stream failed) is not that, and nobody is there to reload a wall: its tile goes on asking, ever more rarely
    this.fail(message, !this.decodeFailed || (this.patient && !!this.streamErr));
  }

  /** An MSE step failed before its first frame: the next LAN step, else the error (plans and playback: unchanged). */
  private mseFailed(reason: string, decode = false) {
    if (this.lanChained && this.status !== 'playing') this.chainNext(reason, decode);
    else if (this.laddered && this.trySubFallback()) return; // VIDEO-SUB-FALLBACK-2402: a remote plan's sub MSE step
    else this.fail(reason);
  }

  /** CR-008 D7: a remote plan is in force (live video only; recorded playback keeps its own MSE socket). */
  get laddered(): boolean {
    return !!this.plan && !this.wsUrl;
  }

  /** `memory` false: the plan as the server built it, without the WEBRTC-REACH-2590 MSE-first order of a remembered miss */
  private steps(memory = true): VideoStep[] {
    if (!this.laddered) return [];
    const steps = decodeLadder(this.plan);
    // an explicit choice never plays the other transport, whatever plan a screen handed over (owner bug 2026-10-01: WebRTC only;
    // VIDEO-TRANSPORT-2400: MSE only too)
    let own = this.mode === 'webrtc' || this.mode === 'mse' ? steps.filter((s) => s.transport === this.mode) : orderForH265(steps, this.encoding, () => this.h265For(steps[0]?.profile ?? this.profile), this.mode, this.h265Policy);
    // CAMWALL-SCALE-2590: a wall / kiosk tile of an automatic plan starts on MSE while this tab knows WebRTC is unreachable;
    // WEBRTC-REACH-2590: any `auto` remote plan does too. `memory` false: the plan as the server built it (neither reorder)
    if (memory && (this.wallMseFirst || this.planWebrtcDown)) own = mseFirst(own);
    return this.subRemembered ? mainFirst(own) : own; // VIDEO-SUB-FALLBACK-2402: no sub attempt while it is remembered dead
  }

  /** The step being played or tried (null outside a plan, or when the plan has none left). */
  get currentStep(): VideoStep | null {
    return this.played(this.steps()[this.step]);
  }

  /** VIDEO-SUB-FALLBACK-2402: an automatic-quality tile of a sub profile plays (or tries) its main stream. */
  get subFellBack(): boolean {
    return this.subFallbackApplies() && this.effectiveProfile === 'main';
  }

  /** The profile the socket opens: the current step's under a plan, else the `profile` property. */
  get effectiveProfile(): Profile {
    return this.currentStep?.profile ?? this.lanStep?.profile ?? this.profile;
  }

  /** Public: open the stream. `preferMse` is set internally after a WebRTC failure in auto mode. */
  connect(preferMse = false) {
    this.probeToken += 1; // a pending probe wait (below) belongs to an earlier call
    if ((!this.cameraId && !this.wsUrl && !this.livePath) || !this.active) return;
    // NN1: no socket without a live source and a media server; the screens are hidden then, this is the last line for a stray tile
    if (isApi() && !cap('live_video')) {
      this.fail(tr('וידאו חי אינו זמין'), false);
      return;
    }
    // HEALTH-GO2RTC-2430: the tab already knows the video service is down - say so and wait for the recovery, no socket
    if (videoService.down) {
      this.videoServiceDown(false);
      return;
    }
    if (this.laddered && !this.currentStep) {
      this.planExhausted();
      return;
    }
    if (this.holdTry()) return;
    if (this.waitForH265Probe(preferMse)) return;
    this.teardown(); // never leave an earlier socket open: the relay counts every socket as a session
    const gen = (this.generation += 1);
    this.status = 'connecting';
    this.error = '';
    this.offerRetry = false;
    this.longWait = false;
    this.accepted = false;
    this.serviceDown = false;
    this.errorHint = '';
    this.streamErr = null;
    this.gotFrame = false;
    this.replacedSaid = false;
    this.capped = false;
    this.transport = '';
    this.served = null;
    this.failKind = '';
    this.hevcMse = false;
    this.hevcRtc = false;
    this.mseMediaSeen = false;
    const step = this.currentStep ?? this.lanStep;
    if (step) this.walked.add(badgeLabel(step));
    // a chain-less `auto` live source (a Home Assistant camera on its own relay path) starts on MSE while this tab
    // remembers WebRTC as unreachable (owner 2026-10-05), like a chained camera does
    const mseNow = preferMse || (!step && !this.wsUrl && this.mode === 'auto' && webrtcUnreachable());
    this.triedWebrtc = mseNow;
    this.lastPreferMse = mseNow;
    // WEBRTC-REACH-2590: an MSE socket that replaces WebRTC says why (an ICE miss of this player once, then the tab's memory)
    const opens: StepTransport = step?.transport ?? (mseNow || this.mode === 'mse' ? 'mse' : 'webrtc');
    this.transportWhy = this.wsUrl ? '' : transportFallbackReason(opens, this.iceMissed, this.mode === 'auto' && webrtcUnreachable(), this.answerMissed);
    if (this.transportWhy === 'ice_timeout') this.iceMissed = false; // counted once; a later MSE socket of this walk is remembered
    this.answerMissed = false; // NMC-VIDEO-2632: one attempt's fact - said by this socket at most, never carried further
    this.syncH265Encoding();
    this.h265Sent = this.h265Flag(opens);
    const h265Entry = this.entryFor(this.effectiveProfile);
    this.h265KeyNow = h265StreamKey(h265Entry);
    this.h265ProbedNow = this.h265Sent !== '' && h265Probed(h265Entry);
    this.h265Retry = this.h265Sent !== '' && h265RememberedFor(h265Entry, this.cameraId);
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.wsUrl || (this.livePath && !this.cameraId ? relayWsUrl(this.livePath, this.transportWhy) : liveWsUrl(this.cameraId, this.effectiveProfile, this.h265Sent, this.mainHeld || this.subFellBack ? this.fallbackWhy || 'sub_error' : '', this.transportWhy)));
    } catch (err) {
      this.fail(tr('לא ניתן לפתוח חיבור'));
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    // WARMUP-POLISH-2421: never an endless "מתחבר…" - a socket that does not open, or an attempt no step's own bound ended
    this.openTimer = window.setTimeout(() => {
      if (gen === this.generation && ws.readyState === WebSocket.CONNECTING) this.connectTimedOut();
    }, SOCKET_OPEN_MS);
    this.capTimer = window.setTimeout(() => {
      if (gen === this.generation && this.status === 'connecting') this.connectTimedOut();
    }, CONNECTING_CAP_MS);
    // CR-FE-PROMISES-2442: startWebrtc() handles the failures it expects by itself. Anything else it throws (a browser that
    // refuses a transceiver, a fault in the first-frame watch) used to vanish and leave "מתחבר…" up until the connecting cap;
    // it now ends the WebRTC attempt the usual way - the next step or MSE, else the player's error with its retry.
    const webrtc = () => {
      this.startWebrtc().catch(() => {
        if (gen === this.generation) this.webrtcFailed(tr('WebRTC לא נתמך בדפדפן'));
      });
    };
    ws.onopen = () => {
      if (gen !== this.generation) return;
      window.clearTimeout(this.openTimer);
      this.accepted = true;
      if (!this.acceptedAt) {
        // WALL-FOLLOWUPS-2660 review 1: what a page turn that cuts this try off counts (disconnect), read while the camera is the try's
        this.acceptedAt = performance.now();
        this.tryWhole = this.mseNoMediaMs();
      }
      if (step) {
        if (step.transport === 'mse') this.startMse();
        else webrtc();
      } else if (this.wsUrl || this.mode === 'mse' || (this.mode === 'auto' && mseNow)) this.startMse();
      else webrtc();
    };
    ws.onmessage = (ev) => {
      if (gen !== this.generation) return;
      this.gotFrame = true;
      if (typeof ev.data === 'string') this.onSignal(ev.data);
      else this.onFragment(ev.data as ArrayBuffer);
    };
    ws.onerror = () => {
      /* `close` always follows and carries the code; deciding there keeps the auto fallback in one place */
    };
    ws.onclose = (raw) => {
      if (gen !== this.generation) return;
      if (this.status === 'error') return;
      // GO2RTC-STREAM-SYNC-2436 (lab 12.11): HA ingress turns the relay's 4410 into a plain 1000; the frame before it keeps the meaning
      const ev: { code: number } = { code: replacedCloseCode(this.replacedSaid, raw.code) };
      // HEALTH-GO2RTC-2430 (lab 11.11): HA ingress delivers the relay's 4503 as a plain close 1000. A socket that closes before any
      // frame, or with a bare 4503, asks the server whether the video service is down before deciding (a failed check: as before)
      if (!this.gotFrame && (ev.code === 4503 || (ev.code < 4000 && this.status === 'connecting'))) {
        void videoService.check().then((s) => {
          if (gen !== this.generation || this.status === 'error') return;
          if (isDownState(s)) this.videoServiceDown(false);
          else this.closed(ev);
        });
        return;
      }
      this.closed(ev);
    };
  }

  /** The socket closed and the video service is not known to be down: the transport ladder, the end of a recording, or the error. */
  private closed(ev: { code: number }) {
    if (H265_REFUSAL_CLOSE[ev.code] && this.cameraId && !this.wsUrl) {
      this.h265Refused(H265_REFUSAL_CLOSE[ev.code]); // the close without its message (a proxy dropped it): the same reaction
      return;
    }
    if (ev.code === 4429 && this.laddered) {
      this.capRefused(); // the close without its message (a proxy dropped it): still a cap, still no ladder and no retry
      return;
    }
    // go2rtc drops the socket when its WebRTC consumer dies: in auto mode that is a transport failure, not the end.
    if ((this.mode === 'auto' || this.laddered || this.hasChainStep()) && this.transport === 'webrtc' && this.status !== 'playing' && ev.code < 4000) {
      this.webrtcFailed(tr('WebRTC נכשל'));
      return;
    }
    if (!this.retry && this.status === 'playing' && ev.code < 4000) {
      // Playback reached the end of the requested range (or the session was superseded): show it as such.
      this.teardown();
      this.status = 'ended';
      this.dispatchEvent(new CustomEvent('player-status', { detail: { status: 'ended', code: ev.code }, bubbles: true, composed: true }));
      return;
    }
    const reason = ev.code === 4403 ? tr('אין הרשאת צפייה') : ev.code === 4429 ? tr('הגיע למכסת הזרמים') : ev.code === 4503 ? VIDEO_SERVER_DOWN : ev.code === 4401 ? tr('נדרשת הזדהות') : ev.code === 4404 ? tr('סשן הניגון פג') : ev.code === 4410 ? tr('הסשן הוחלף') : this.status === 'playing' ? tr('החיבור נותק') : tr('החיבור נסגר');
    this.fail(reason, this.retry && ev.code !== 4401 && ev.code !== 4403 && ev.code !== 4404 && ev.code !== 4410, ev.code); // a quota hit retries later; a denial does not
  }

  disconnect() {
    this.probeToken += 1; // H265-FIRST-2640 review F1: a pending probe wait opens nothing after this
    // WALL-FOLLOWUPS-2660: the page turned (or the tile left) while the server had accepted the try and no picture came. Review 1: a cut
    // try is not a whole silent one - its accepted time adds up per camera (api/live-waits.ts `cut`). The time counts, not what arrived: a
    // dead camera's socket is not reliably mute - the server's `arx/stream` comes first on every socket, and the video service answers
    // (`webrtc/answer`, `mse`) also while the camera's source is gone (backend services/video_evidence.py) - so "nothing arrived" would
    // miss it, and the wall would ask it at every visit again.
    if (this.patient && this.status === 'connecting' && this.acceptedAt && !this.walkRestart && this.tryCam) liveWaits.cut(this.tryCam, performance.now() - this.acceptedAt, this.tryWhole, NO_MEDIA_HE(this.effectiveProfile));
    this.endStill();
    this.teardown();
    window.clearTimeout(this.retryTimer);
    this.attempts = 0;
    this.status = 'idle';
    this.transport = '';
    this.serviceDown = false;
    this.unsubService?.();
    this.unsubService = undefined;
  }

  /** HEALTH-GO2RTC-2430: the video service is down (the relay's error frame, a checked close, or the tab already knew): one plain
   * message (administrators also see where to look), the snapshot stays, no retry timer of this tile - it waits for the shared watch
   * to report the recovery and then reconnects by itself (a recording tile, `retry` off, offers "נסה שוב" instead). */
  private videoServiceDown(mark = true) {
    this.teardown();
    window.clearTimeout(this.retryTimer);
    this.status = 'error';
    this.error = VIDEO_SERVICE_DOWN_HE;
    this.serviceDown = true;
    this.offerRetry = true;
    this.capped = false;
    this.dispatchEvent(new CustomEvent('player-status', { detail: { status: 'error', error: this.error, code: 'video_service_down' }, bubbles: true, composed: true }));
    if (mark) videoService.markDown();
    if (this.unsubService) return;
    this.unsubService = videoService.subscribe((down) => {
      if (down || !this.serviceDown) return;
      this.unsubService?.();
      this.unsubService = undefined;
      if (this.active && this.isConnected && this.retry) {
        this.attempts = 0;
        this.reconnect();
      }
    });
  }

  /** Close socket, peer connection and media source without touching the visible status. */
  private teardown() {
    this.generation += 1;
    this.unsubWait?.();
    this.unsubWait = undefined;
    if (this.h265DecodingOn) {
      h265Decoding(this.h265DecodingOn, this, false); // re-review: this player no longer holds an H.265 decoder
      this.h265DecodingOn = '';
    }
    window.clearTimeout(this.timer);
    window.clearTimeout(this.retryTimer);
    window.clearTimeout(this.openTimer);
    window.clearTimeout(this.capTimer);
    this.stopFreezeWatch();
    this.stopDecodeWatch();
    this.stopFirstFrameWatch?.();
    this.stopMseWatch?.();
    this.needsTap = false;
    this.pendingMime = '';
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.onopen = null;
      this.ws.close();
      this.ws = null;
    }
    this.sb = null;
    this.queue = [];
    this.stale = false;
    this.ms = null;
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      if (this.video.src.startsWith('blob:')) URL.revokeObjectURL(this.video.src);
      this.video.removeAttribute('src');
      this.video.load();
    }
  }

  private send(msg: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  /** `remote_live_cap` (the relay's error message, then close 4429): shown as what it is. Not a transport failure - the
   * WebRTC → MSE ladder is not walked, no retry timer is armed (a retry storm would only burn the rate-limited audit),
   * and no "מנסה …" badge is left on the picture. */
  private capRefused(max?: number) {
    this.teardown();
    this.capped = true;
    this.capMax = Number(max) > 0 ? Number(max) : 0;
    this.status = 'error';
    this.error = liveCapTitle(this.capMax);
    this.dispatchEvent(new CustomEvent('player-status', { detail: { status: 'error', error: this.error, code: 'remote_live_cap', max: this.capMax }, bubbles: true, composed: true }));
  }

  /** LIVE-H265-2341: the live socket's `h265` parameter for an attempt over `transport` - only for a catalogue camera
   * (a playback session or a Home Assistant camera's relay path never carries it) and never under the policy `off`.
   * H265-FIRST-2640: this device's answer for the profile's own stream, minus the transports it was seen failing on. */
  private h265Flag(transport: StepTransport): '' | '0' | '1' {
    if (!this.cameraId || this.wsUrl || this.h265Policy === 'off') return '';
    return h265Param(this.h265For(this.effectiveProfile), transport);
  }

  /** H265-FIRST-2640: what this device decodes the profile's stream over - its answer, minus this browser's memory for the
   * stream (review F1: per stream shape, per camera), minus the transports this walk already stepped down from. */
  private h265For(profile: Profile) {
    const s = h265Support(this.entryFor(profile), this.cameraId);
    return { webrtc: s.webrtc && !this.h265Downs.has('webrtc'), mse: s.mse && !this.h265Downs.has('mse') };
  }

  /**
   * H265-FIRST-2640 review F1: the first attempt of an H.265 stream waits for this device's answer for that very stream
   * (MediaCapabilities with its real codec string and size - primed when the encoding arrived, usually done in a few ms), at
   * most H265_PROBE_WAIT_MS, once per camera and profile, and once per stream shape in this page (re-review L3: a shape whose
   * answer did not come in time is not waited for again; an answer this tab already had is kept in sessionStorage). The
   * generic answer stands after that, and an attempt opened on it never writes a failure (re-review M2). True: the attempt
   * continues from the wait.
   */
  private waitForH265Probe(preferMse: boolean): boolean {
    if (!this.cameraId || this.wsUrl || this.h265Policy === 'off') return false;
    const profile = this.effectiveProfile;
    const entry = this.entryFor(profile);
    if (!h265ProbePending(entry)) return false;
    const key = `${this.cameraId}|${profile}`;
    if (this.probeWaitFor === key) return false;
    this.probeWaitFor = key;
    this.teardown();
    this.status = 'connecting';
    const token = this.probeToken;
    void waitH265Probe(entry, H265_PROBE_WAIT_MS).then(() => {
      if (token === this.probeToken && this.active) this.connect(preferMse);
    });
    return true;
  }

  /** re-review M3: the registry's encoding of this camera is not what its remembered entries were written under - drop them. */
  private syncH265Encoding() {
    if (!this.cameraId || this.wsUrl || !this.encoding) return;
    if (h265EncodingSeen(this.cameraId, h265EncodingToken(this.encoding))) console.info('sw-live-player: the camera encoding changed - its remembered H.265 failures are forgotten', this.cameraId);
  }

  /** review F1: forget this camera's H.265 failures in this browser and try its stream as it is again (every viewer). */
  private retryH265() {
    const keys = (['main', 'sub'] as const).map((p) => h265StreamKey(this.entryFor(p)));
    resetH265Failures({ camera: this.cameraId, keys });
    this.h265Retry = false;
    this.reconnect();
  }

  /** The registry's entry of one profile (codec, profile, resolution, frame rate), null when unknown. */
  private entryFor(profile: Profile): HevcStreamInfo | null {
    return (this.encoding?.[profile] as HevcStreamInfo | null | undefined) ?? null;
  }

  /** re-review F4: this MSE attempt asks for the camera's H.265 stream as it is (the only case an iPhone's ManagedMediaSource is used). */
  private get mseH265Attempt(): boolean {
    return this.h265Sent === '1' && !!this.cameraId && !this.wsUrl && streamCodec(this.encoding, this.effectiveProfile) === 'h265';
  }

  /** The server served the camera's H.265 stream as it is on this socket (its `arx/stream` frame). */
  private get servedH265(): boolean {
    return this.served?.kind === 'native' && this.served.codec === 'h265';
  }

  /** H265-FIRST-2640: this WebRTC attempt was opened with `h265=1` and H.265 is what arrives (the answer, or the server's frame). */
  private get rtcCarriesH265(): boolean {
    return this.transport === 'webrtc' && this.h265Sent === '1' && (this.hevcRtc || this.servedH265);
  }

  /**
   * H265-FIRST-2640 - this attempt received the camera's H.265 over `t` (the device was believed to decode it there) and
   * nothing decoded before the first frame. Review F1: this stream's shape is remembered as not decoding over `t` (7 days)
   * only when that is a fact - see `noteH265Failed`; Settings › Video and media shows and resets it, and every viewer has
   * "נסה H.265" beside the fallback tag. The walk starts again either way: `t` is out for this walk (`h265Downs`), so the other transport
   * goes first when the device decodes H.265 there, else the server serves the H.264 safety net (the other profile, the
   * transcoded variant - `media.h265_policy`). Once per transport per walk (`h265StepDown`); false = the ordinary failure path.
   */
  private h265DecodeFailed(t: StepTransport, ev: { framesArrived: boolean; sure: boolean }): boolean {
    if (this.h265Sent !== '1' || this.status === 'playing' || !this.cameraId || this.wsUrl) return false;
    // review F1: remembered for this stream shape only, and only when it is a fact (frames arrived, the stream's own probe
    // answer was used, H.265 has not decoded over `t` lately); the step-down below happens either way
    const kept = noteH265Failed(t, { key: this.h265KeyNow, camera: this.cameraId, framesArrived: ev.framesArrived, probed: this.h265ProbedNow, sure: ev.sure, busy: h265DecodingElsewhere(t, this), token: this.encoding ? h265EncodingToken(this.encoding) : '' });
    if (h265StepDown(t, this.h265Downs) === 'continue') return false;
    this.h265Downs.add(t);
    console.info('sw-live-player: this device did not decode H.265 over', t, `- ${kept === 'stored' ? 'remembered' : `not remembered (${kept})`}, walking again`, this.cameraId);
    rememberStep(this.cameraId, this.profile, this.mode, null); // a remembered working step may be this very one
    this.walkRestart = true;
    try {
      this.reconnect();
    } finally {
      this.walkRestart = false;
    }
    return true;
  }

  /** LIVE-H265-2341: the server refused this socket for its codec (`h265_unsupported`) or the transcode cap (`transcode_cap`).
   * Another step of the chain / plan may still play (MSE when the browser decodes H.265 there); otherwise the reason stays on
   * the tile (no retry), or - the cap - a refreshing snapshot with the notice while the live socket is retried later. */
  private h265Refused(refusal: H265Refusal, max?: number, message?: string) {
    const next = this.laddered ? this.step + 1 < this.steps().length : this.hasChainStep();
    const reaction = h265Reaction(refusal, next && this.status !== 'playing');
    if (reaction === 'next') {
      if (this.laddered) this.nextStep(message || H265_UNSUPPORTED_HE, true);
      else this.chainNext(message || H265_UNSUPPORTED_HE, true); // "undecodable": the other profile's steps are allowed
      return;
    }
    if (reaction === 'message') {
      this.fail(message || H265_UNSUPPORTED_HE, false, refusal);
      return;
    }
    this.stillNotice = message || transcodeCapHe(Number(max) || 0);
    if (!this.stillPoll.has('still')) this.stillPoll.every('still', STILL_REFRESH_MS, () => this.stillTick());
    this.startStillClock();
    this.fail(this.stillNotice, true, refusal);
  }

  private endStill() {
    this.stillPoll.cancel('still');
    this.stopStillClock();
    this.stillNotice = '';
  }

  /** The poster, re-fetched every STILL_REFRESH_MS while the transcode cap keeps the tile on its snapshot. */
  private posterSrc(): string {
    if (!this.stillNotice || !this.posterTick || !this.poster) return this.poster;
    return `${this.poster}${this.poster.includes('?') ? '&' : '?'}r=${this.posterTick}`;
  }

  /** The tag of a fallback the server chose (another profile, the transcoded H.264 variant); the full sentence as its tooltip. */
  private renderServed() {
    const s = this.served;
    if (!s || s.kind === 'native' || this.status === 'error') return nothing;
    const text = s.message || H265_ALTERNATE_HE;
    // review F1: when only this browser's memory keeps the camera's H.265 off, any viewer can try it again from here - on a
    // compact tile (re-review L1) as a small key beside the tag. Never when the server refused or the cap notice shows.
    const retry = !this.h265Retry || this.stillNotice
      ? nothing
      : this.compact
        ? html`<button type="button" class="h265retry key ${this.laddered || this.arrival ? 'below' : ''}" data-h265-retry title=${H265_RETRY_HINT} aria-label=${H265_RETRY_HINT} @keydown=${this.keepKeys} @click=${(e: Event) => { e.stopPropagation(); this.retryH265(); }}><sw-icon name="refresh" size=${12} aria-hidden="true"></sw-icon></button>`
        : html`<button type="button" class="h265retry ${this.laddered || this.arrival ? 'below' : ''}" data-h265-retry title=${H265_RETRY_HINT} aria-label=${H265_RETRY_HINT} @click=${() => this.retryH265()}>${tr('נסה H.265')}</button>`;
    return html`<span class="h265tag ${this.laddered || this.arrival ? 'below' : ''}" data-h265-fallback=${s.kind} title=${text} aria-label=${text}>${servedTag(s)}</span>${retry}
      ${this.showNotices && !this.compact && !this.laddered ? html`<div class="vnotice" data-h265-notice role="status">${text}</div>` : nothing}`;
  }

  /** `code`: the socket's close code, or the relay's error value - carried in the event so a recording screen can tell a lost
   * connection (resume automatically, 2.0.0) from a denial or a superseded generation (never). */
  /** WARMUP-POLISH-2421: the server did not answer in time - the plain message with a retry button; retried by itself as well. */
  private connectTimedOut() {
    this.fail(CONNECT_TIMEOUT_HE, true, 'connect_timeout');
    this.offerRetry = true;
  }

  /** WARMUP-POLISH-2421: the viewer's own "נסה שוב" - a fresh attempt now (the automatic retry's backoff starts over). */
  private retryNow = () => {
    this.attempts = 0;
    if (this.cameraId) liveWaits.clear([this.cameraId]);
    if (this.serviceDown && videoService.down) {
      // HEALTH-GO2RTC-2430: ask the server first - a reconnect while it is down would only show the same message again
      void videoService.check().then((s) => {
        if (!isDownState(s) && this.serviceDown) this.reconnect();
      });
      return;
    }
    this.reconnect();
  };

  /** WALL-FOLLOWUPS-2660: the tile's own key while it waits long. WALL-MORE-2670 (review 15.12, finding 7): the press ends the wait and so
   * takes the key away; the keyboard focus that was on it moves to the tile the player is in (a control of its own, sw-camera-tile), not
   * to the page. */
  private pressLongWaitKey = (e: Event) => {
    e.stopPropagation();
    this.retryNow();
    const root = this.getRootNode();
    const tile = root instanceof ShadowRoot ? (root.host as HTMLElement) : null;
    if (tile && tile.tabIndex >= 0) tile.focus({ preventScroll: true });
  };

  private fail(message: string, retryable = true, code?: number | string) {
    this.teardown(); // release the relay session and the upstream stream right away
    this.status = 'error';
    this.error = message;
    this.offerRetry = message === VIDEO_SERVER_DOWN;
    const willRetry = retryable && this.retry && this.active && !!(this.cameraId || this.wsUrl || this.livePath);
    this.errorHint = this.streamErr && message === this.streamErr.text ? streamErrorHint(this.streamErr.code, this.streamKind, willRetry) : '';
    this.dispatchEvent(new CustomEvent('player-status', { detail: { status: 'error', error: message, ...(code !== undefined ? { code } : {}) }, bubbles: true, composed: true }));
    if (willRetry) {
      // WALL-FOLLOWUPS-2660: only a try the server accepted, and that failed for the camera's sake, makes a wall wait for minutes. Review 4:
      // a failure without a code of its own (a chain or a plan that ran out) is judged by the stream error that ended it, if there was one
      const why = code ?? this.streamErr?.code ?? '';
      const silent = this.patient && !!this.cameraId && this.accepted && !NOT_THE_CAMERA.has(why);
      // WALL-MORE-2670 (finding 5): a second tile of the camera waits for the rest of the wait the first one set; the key follows that wait
      if (silent) this.retryIn(liveWaits.silent(this.cameraId, message), liveWaits.get(this.cameraId)?.delay);
      else this.retryIn(retryDelayMs(this.attempts));
      this.attempts += 1;
    }
  }

  /** The automatic retry: after `delay`, or - a wall tile - as soon as the camera's wait ends early (api/live-waits.ts). `whole`: the whole
   * wait `delay` is the rest of (the tile's own key shows while it is longer than any player used to wait). */
  private retryIn(delay: number, whole = delay) {
    this.longWait = whole > RETRY_MAX_MS;
    const due = performance.now() + delay;
    const arm = (ms: number) => {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = window.setTimeout(() => this.retryWalk(), ms);
    };
    arm(delay);
    // a turn of the event loop later: a page turned by hand ends the waits and gives this very tile another camera. Review 2: the players
    // woken together are spread (`after`); a wait that ends sooner by itself is not lengthened
    if (this.patient && this.cameraId) this.unsubWait = liveWaits.onWake(this.cameraId, (after) => arm(Math.min(after, Math.max(0, due - performance.now()))));
  }

  /** WALL-FOLLOWUPS-2660: a wall tile that is given a camera whose wait is not over (the kiosk turned its page back to it) shows the same
   * message and waits for the rest of it - no socket. */
  private holdTry(): boolean {
    const wait = this.patient && this.cameraId && this.retry ? liveWaits.get(this.cameraId) : undefined;
    const left = wait ? liveWaits.left(this.cameraId) : 0;
    if (!wait || !left) return false;
    this.teardown();
    this.status = 'error';
    this.error = wait.message;
    this.errorHint = '';
    this.offerRetry = false;
    this.dispatchEvent(new CustomEvent('player-status', { detail: { status: 'error', error: this.error, code: 'waiting' }, bubbles: true, composed: true }));
    this.retryIn(left, wait.delay);
    return true;
  }

  private retryWalk() {
    this.acceptedAt = 0;
    this.walked.clear();
    this.noteSubRemembered(); // VIDEO-SUB-FALLBACK-2402: a sub stream found dead meanwhile is not tried again on the reconnect
    if (this.laddered) {
      // VIDEO-TRANSPORT-2400: a plan restarts from the step that played last (lab audit: it restarted on WebRTC every time)
      this.step = retryIndex(this.steps().map((s) => this.played(s) ?? s), this.lastGood);
      this.decodeFailed = false;
    }
    if (this.lanChained) {
      this.buildChain(); // a LAN chain starts over too (a remembered step first again) ...
      if (this.lastGood) {
        const ordered = orderLadder(this.chain, this.lastGood); // ... and the step that played last in this player before it
        if (ordered !== this.chain) {
          this.chain = ordered;
          this.chainRemembered = false;
        }
      }
      this.decodeFailed = false;
    }
    this.connect(this.lastPreferMse);
  }

  /** CR-008 D7: the current step failed before its first frame - the next step, or the end of the plan. */
  private nextStep(reason: string, decode = false) {
    // VIDEO-SUB-FALLBACK-2402: the sub stream gives nothing on this transport: its main twin first (never another transport for it)
    if (!decode && (this.failKind === 'sub_no_media' || this.failKind === 'sub_error') && this.trySubFallback()) return;
    if (decode) this.decodeFailed = true; // proven by the statistics (bytes, no frames), not merely "connected"
    // WEBRTC-REACH-2590: ICE never connected - a fact of the network, not of the profile: the plan's next MSE step, no second WebRTC wait.
    // NMC-VIDEO-2632: the same when the video server did not answer in time (another WebRTC step would wait for it again)
    const mse = !decode && (this.iceMissed || this.answerMissed) ? nextMseIndex(this.steps(), this.step) : -1;
    if (mse > 0) {
      this.step = mse;
      this.connect();
      return;
    }
    if (this.step + 1 < this.steps().length) {
      this.step += 1;
      this.connect(); // a fresh socket: go2rtc must not keep the dead WebRTC consumer of the old one
      return;
    }
    this.step = this.steps().length;
    this.planExhausted(reason);
  }

  /** No step of the plan played (or the plan had none: every allowed WebRTC stream is known undecodable). */
  private planExhausted(reason = '') {
    const pref = (this.preferred || this.decodeLadderFirst() || this.profile) as Profile;
    const first = this.steps(false)[0]; // WEBRTC-REACH-2590: the plan's own first step (an MSE-first walk is not a skipped preference)
    const preferredSkipped = !first || first.profile !== pref || first.transport !== 'webrtc';
    const decode = preferredSkipped || this.decodeFailed || !this.steps().length;
    // decoding: the owner's wording; never connected: UDP to go2rtc is likely blocked, and MSE (the tunnel) is off
    const why = this.mode === 'webrtc' ? tr('הוגדר WebRTC בלבד') : tr('MSE דרך המנהרה כבוי בהגדרות ‹ גישה מרחוק');
    const message = decode ? undecodableMessage(pref) : `${reason || tr('WebRTC לא התחבר (ייתכן ש-UDP חסום)')} · ${why}`;
    this.fail(message, !decode);
  }

  private decodeLadderFirst(): Profile | null {
    return decodeLadder(this.plan)[0]?.profile ?? null;
  }

  // ---------- WebRTC ----------

  private async startWebrtc() {
    this.triedWebrtc = true;
    this.transport = 'webrtc';
    this.webrtcConnected = false;
    this.offerAt = 0;
    this.answerAt = 0;
    this.answerArrived = undefined;
    const gen = this.generation;
    let pc: RTCPeerConnection;
    try {
      pc = new RTCPeerConnection({ iceServers: LIVE_ICE_SERVERS });
    } catch {
      // WARMUP-POLISH-2421: no WebRTC in this browser (or it refused the peer connection): the MSE path, never a stuck spinner
      this.webrtcFailed(tr('WebRTC לא נתמך בדפדפן'));
      return;
    }
    this.pc = pc;
    pc.ontrack = (ev) => {
      if (gen !== this.generation) return;
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      if (this.video.srcObject !== stream) {
        this.video.srcObject = stream;
        void this.video.play().catch(() => undefined);
      }
    };
    pc.onicecandidate = (ev) => {
      if (gen === this.generation && ev.candidate) this.send({ type: 'webrtc/candidate', value: ev.candidate.candidate });
    };
    pc.onconnectionstatechange = () => {
      if (gen !== this.generation) return; // a closed, superseded peer connection must not trigger a fallback
      if (pc.connectionState === 'connected') this.webrtcConnected = true;
      // CR-008 review M2: under a plan, a transient `disconnected` before the first frame is not a failure (ICE may
      // recover on a mobile link); only `failed` / `closed` end the step - the first-frame watch bounds the wait
      if (this.laddered && this.status !== 'playing' && pc.connectionState === 'disconnected') return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') this.webrtcFailed(tr('WebRTC נכשל'));
    };
    const video = pc.addTransceiver('video', { direction: 'recvonly' });
    if (this.h265Sent === '0') this.offerWithoutH265(video); // H265-FIRST-2640: never ask for what this device cannot decode here
    pc.addTransceiver('audio', { direction: 'recvonly' });
    try {
      const offer = await pc.createOffer();
      if (gen !== this.generation) return; // torn down (another camera, profile or step) while awaiting: never send a stale offer
      await pc.setLocalDescription(offer);
      if (gen !== this.generation) return;
      this.send({ type: 'webrtc/offer', value: offer.sdp });
      // NMC-VIDEO-2632: the clocks start here - the answer bound now, the ICE bound and the first-frame cap once the answer arrived
      // (they ran from before the offer, so go2rtc's start of the stream ate the ICE bound: 90 needless MSE fallbacks a day at NMC)
      this.offerAt = performance.now();
    } catch {
      if (gen !== this.generation) return;
      this.webrtcFailed(tr('WebRTC לא נתמך בדפדפן'));
      return;
    }
    window.clearTimeout(this.timer);
    // every `auto` attempt is watched (the connect bound applies to a chain-less HA camera too); `webrtc` without a chain
    // keeps the fixed timeout below
    if (this.laddered || this.lanChained || this.mode === 'auto') {
      this.watchFirstFrame(gen, pc);
      return;
    }
    // NMC-VIDEO-2632: first the answer bound; WEBRTC_TIMEOUT_MS runs from the answer
    this.timer = window.setTimeout(() => {
      if (gen !== this.generation || this.status === 'playing' || this.answerAt > 0) return;
      this.answerArrived = undefined;
      this.answerMissed = true;
      this.webrtcFailed(tr('שרת הווידאו לא ענה בזמן'));
    }, this.answerMs);
    this.answerArrived = () => {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => {
        if (gen !== this.generation || this.status === 'playing') return;
        // Connected but nothing rendered: the browser cannot decode this stream over RTP (e.g. H.264 Main/High
        // 2560×1440 from the NVR main profile) — MSE plays the same stream. Not connected: UDP is blocked.
        const connected = this.pc?.connectionState === 'connected';
        if (connected) this.webrtcConnected = true;
        this.webrtcFailed(connected ? tr('WebRTC התחבר אך הדפדפן לא מפענח את הזרם הזה — בחר MSE או אוטומטי') : tr('WebRTC לא התחבר (UDP חסום?)'));
      }, WEBRTC_TIMEOUT_MS);
    };
  }

  /**
   * CR-008 review M2 - the first-frame watch of a WebRTC step under a plan (instead of one fixed 12 s timeout). Every
   * second it reads the inbound video RTP statistics:
   *  - bytes arrive but no frame decodes for `decodeGraceMs` (sized from the stream's GOP when the registry knows it)
   *    → the browser cannot decode this stream: a decode failure;
   *  - no bytes yet → keep waiting (ICE over a mobile link, go2rtc waiting for the next key frame) up to
   *    FIRST_FRAME_CAP_MS, then a connection failure - not a decode failure;
   *  - no statistics at all → the old rule at the cap: connected but nothing rendered is a decode failure;
   *  - frames decoded → WebRTC works: never a failure, even before the `playing` event (a deferred autoplay);
   *  - the tab is hidden → no judgement; the clock restarts when it is visible again (the listener, or a tick that
   *    sees the tab visible after a gap longer than three poll intervals - JS frozen in the background);
   *  - NMC-VIDEO-2632: until the video server answered the offer only the answer bound runs (`answerMs` from the offer:
   *    `answer_timeout`); the ICE bound and the first-frame cap run from the answer's arrival;
   *  - a browser without the framesDecoded counter: a <video> with a current frame counts as decoding, otherwise the
   *    cap decides.
   */
  private watchFirstFrame(gen: number, pc: RTCPeerConnection) {
    this.stopFirstFrameWatch?.();
    // LAN / Ingress keeps its shorter first-frame bound (no mobile link to wait for); a stream whose bytes arrive
    // undecoded is judged by the decode grace on both channels
    const cap = this.laddered ? FIRST_FRAME_CAP_MS : WEBRTC_TIMEOUT_MS;
    // owner 2026-10-05: an `auto` player outside the remote plan gives ICE WEBRTC_CONNECT_MS; `webrtc` only has nothing to fall back
    // to and keeps the full wait. WEBRTC-REACH-2590: an `auto` remote plan with an MSE step after this one gives ICE
    // WEBRTC_CONNECT_REMOTE_MS (a mobile link), not its 30 s first-frame cap. CAMWALL-SCALE-2590: a wall / kiosk tile of such a plan
    // keeps its own bound (WEBRTC_CONNECT_WALL_REMOTE_MS)
    const wallRemote = this.laddered && this.fastFallback && this.mode === 'auto' && this.steps().slice(this.step + 1).some((s) => s.transport === 'mse');
    const connectCap = wallRemote ? WEBRTC_CONNECT_WALL_REMOTE_MS : webrtcConnectBound(this.mode, this.laddered, this.laddered ? this.steps().slice(this.step + 1) : [], WEBRTC_CONNECT_MS);
    let firstBytesAt = 0;
    let lastTickAt = performance.now();
    // NMC-VIDEO-2632: the answer bound runs from the offer; `started` (the ICE bound and the first-frame cap) from the answer - 0 until then
    let offerAt = this.offerAt || lastTickAt;
    let started = 0;
    // re-review: a background tab defers play() and throttles timers - no judgement while hidden, and a fresh clock
    // (the monotonic performance.now(), not the wall clock) once the tab is visible again
    const restart = () => {
      const now = performance.now();
      offerAt = now;
      if (started) started = now;
      firstBytesAt = 0;
    };
    const onVisibility = () => {
      if (gen !== this.generation) return stop();
      if (!document.hidden) restart();
    };
    const stop = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (this.stopFirstFrameWatch === stop) this.stopFirstFrameWatch = undefined;
    };
    document.addEventListener('visibilitychange', onVisibility);
    // re-review F1: teardown() and onPlaying() end the watch too - no listener outlives its peer connection
    this.stopFirstFrameWatch = stop;
    const rearm = () => {
      this.timer = window.setTimeout(() => void tick(), STATS_POLL_MS);
    };
    const tick = async () => {
      if (gen !== this.generation || this.status === 'playing') return stop();
      // re-review F3: iOS may freeze JS right after backgrounding, before a hidden tick runs; on resume this timer can
      // fire before `visibilitychange`. A gap far beyond the poll interval means the clocks are stale: start over.
      const tickAt = performance.now();
      const frozen = tickAt - lastTickAt > 3 * STATS_POLL_MS;
      lastTickAt = tickAt;
      if (document.hidden || frozen) {
        restart();
        return rearm();
      }
      let bytes = -1;
      let decoded = -1; // -1: the browser does not report framesDecoded (re-review F4: missing is not "0 decoded")
      let received = -1; // H265-FIRST-2640: assembled frames (-1: not reported)
      try {
        const stats = await pc.getStats();
        stats.forEach((r: { type?: string; kind?: string; mediaType?: string; bytesReceived?: number; framesDecoded?: number; framesReceived?: number }) => {
          if (r.type === 'inbound-rtp' && (r.kind ?? r.mediaType) === 'video') {
            bytes = Math.max(bytes, r.bytesReceived ?? 0);
            if (typeof r.framesDecoded === 'number') decoded = Math.max(decoded, r.framesDecoded);
            if (typeof r.framesReceived === 'number') received = Math.max(received, r.framesReceived);
          }
        });
      } catch {
        /* no statistics in this browser: the cap below decides */
      }
      if (gen !== this.generation || (this.status as PlayerStatus) === 'playing') return stop(); // the await may have seen the first frame
      if (document.hidden) {
        restart();
        return rearm();
      }
      // without the counter, a <video> that has a current frame is the decoded signal
      const decodes = decoded > 0 || (decoded < 0 && bytes > 0 && (this.video?.readyState ?? 0) >= 2);
      if (decodes) {
        // frames decode: WebRTC works. The `playing` event may lag (autoplay deferred); nudge play() and never judge
        // this step again - it is not a failure. A refused autoplay (iOS Low Power Mode refuses even muted video) asks
        // for a tap instead of waiting forever.
        stop();
        this.nudgePlay(gen);
        return;
      }
      const now = performance.now();
      if (bytes > 0 && !firstBytesAt) firstBytesAt = now;
      const reached = bytes > 0 || pc.connectionState === 'connected' || this.webrtcConnected;
      if (!started && this.answerAt > 0) started = Math.max(this.answerAt, offerAt); // a restart after the answer counts from the restart
      if (!started && !reached) {
        // NMC-VIDEO-2632: no answer yet - the video server is still starting the stream; only the answer bound decides
        if (connectVerdict({ offerAt, answerAt: 0, now, answerMs: this.answerMs, connectMs: connectCap, reached }) === 'answer_timeout') {
          stop();
          this.answerMissed = true; // the MSE socket that follows says so; never the tab memory (the network was not tested)
          this.webrtcFailed(tr('שרת הווידאו לא ענה בזמן'));
          return;
        }
        return rearm();
      }
      if (!started) started = now; // media without an answer seen (a browser quirk): judge from here
      // no ICE connection and no byte within the connect bound (from the answer): WebRTC is unreachable from here - MSE, now
      if (connectVerdict({ offerAt, answerAt: started, now, answerMs: this.answerMs, connectMs: connectCap, reached }) === 'ice_timeout') {
        stop();
        this.iceMissed = true; // WEBRTC-REACH-2590: the MSE socket that follows says so (audit)
        // the LAN chain and a chain-less player note it on their own paths; a remote plan (a wall tile's included) here. The
        // CAMWALL-SCALE-2590 WEBRTC_WORKED_MS guard inside noteWebrtcUnreachable skips the mark while WebRTC played in this tab lately
        if (this.laddered) noteWebrtcUnreachable();
        this.webrtcFailed(tr('WebRTC לא התחבר (ייתכן ש-UDP חסום)'));
        return;
      }
      // H265-FIRST-2640: H.265 (H.265+ above all) waits longer for its first key frame - two intervals, never "cannot decode" inside them
      const grace = this.hevcRtc || this.servedH265 ? this.h265GraceMs() : this.decodeGraceMs();
      if (bytes > 0 && decoded === 0 && now - firstBytesAt >= grace) {
        stop();
        // frames ARRIVE and none decodes for the whole grace: this device does not decode H.265 over WebRTC - the next transport / the safety net
        const h265 = rtcH265Verdict({ bytes, framesReceived: received, decoded, sinceFirstBytesMs: now - firstBytesAt, graceMs: grace });
        // review F1: "sure" only when the grace covered two KNOWN key-frame intervals (Chrome counts delta frames in
        // framesReceived, so an unknown or smart-codec interval may still be a key frame that has not come)
        const profile = this.served?.profile ?? this.effectiveProfile;
        const gop = this.gopFor(profile);
        const sure = gop > 0 && grace >= 2 * gop && !isSmartCodec(this.entryFor(profile));
        if (this.rtcCarriesH265 && h265 === 'failed' && this.h265DecodeFailed('webrtc', { framesArrived: received > 0, sure })) return;
        this.webrtcFailed(tr('WebRTC התחבר אך הדפדפן לא מפענח את הזרם'), true);
        return;
      }
      if (now - started >= cap && !(bytes > 0 && decoded === 0)) {
        stop();
        if (bytes === 0) this.failKind = 'sub_no_media'; // VIDEO-SUB-FALLBACK-2402: statistics read, not one byte arrived
        // no counter and nothing rendered although bytes arrive (or no statistics while connected): the cap calls it
        // a decode failure; no bytes at all: a connection failure. LAN keeps its earlier rule: connected at the cap
        // with nothing rendered is a decode failure.
        const connected = pc.connectionState === 'connected' || this.webrtcConnected;
        const decode = (bytes > 0 && decoded < 0) || (bytes < 0 && connected) || (!this.laddered && connected);
        this.webrtcFailed(decode ? tr('WebRTC התחבר אך הדפדפן לא מפענח את הזרם') : tr('WebRTC לא התחבר (ייתכן ש-UDP חסום)'), decode);
        return;
      }
      rearm();
    };
    rearm();
  }

  /** re-review F2: play() once frames decode; a NotAllowedError (autoplay refused) shows "הקש להפעלה". */
  private nudgePlay(gen: number) {
    const v = this.video;
    if (!v) return;
    v.play().catch((err: unknown) => {
      if (gen === this.generation && (err as DOMException)?.name === 'NotAllowedError' && this.status !== 'playing') this.needsTap = true;
    });
  }

  private tapToPlay() {
    this.needsTap = false;
    const gen = this.generation;
    this.video?.play().catch((err: unknown) => {
      if (gen === this.generation && (err as DOMException)?.name === 'NotAllowedError' && this.status !== 'playing') this.needsTap = true;
    });
  }

  /** H265-FIRST-2640: the decode grace of an H.265 attempt - two key-frame intervals, the longest for a smart codec (H.265+). */
  private h265GraceMs(): number {
    const profile = this.served?.profile ?? this.effectiveProfile;
    return h265GraceMs(this.gopFor(profile), isSmartCodec(this.entryFor(profile)));
  }

  /** H265-FIRST-2640: "המצלמה משדרת H.265+ - פתיחה עשויה לקחת כמה שניות" while a live smart-codec stream opens ('' otherwise). */
  private get smartWaitLine(): string {
    return this.cameraId && !this.wsUrl ? smartCodecWaitHe(this.entryFor(this.effectiveProfile)) : '';
  }

  /** How long bytes may arrive without a decoded frame: the stream's GOP (the first decodable frame is the next key
   * frame) plus a margin; unknown GOP → DECODE_GRACE_MS. */
  private decodeGraceMs(): number {
    const gop = this.gopFor(this.effectiveProfile);
    return gop > 0 ? Math.min(DECODE_GRACE_MAX_MS, Math.max(DECODE_GRACE_MIN_MS, gop + 3000)) : DECODE_GRACE_MS;
  }

  private gopFor(profile: Profile): number {
    for (const part of this.gop.split(',')) {
      const [p, ms] = part.split(':');
      if (p === profile && Number(ms) > 0) return Number(ms);
    }
    return 0;
  }

  private webrtcFailed(reason: string, decode = false) {
    if (this.status === 'playing' && this.transport === 'webrtc') {
      this.fail(tr('החיבור נותק'));
      return;
    }
    if (this.laddered) {
      this.nextStep(reason, decode);
      return;
    }
    if (this.lanChained) {
      this.chainNext(reason, decode);
      return;
    }
    if (this.mode === 'auto' && !this.triedWebrtc) {
      this.fail(reason);
      return;
    }
    if (this.mode === 'auto') {
      // never connected: a network fact this tab's next `auto` players act on - unless the video server did not answer (NMC-VIDEO-2632)
      if (!decode && !this.answerMissed) noteWebrtcUnreachable();
      // Fresh socket for MSE so go2rtc does not keep a dead WebRTC consumer on the old one. WALL-FOLLOWUPS-2660: the same try goes on,
      // so this disconnect is no cut-off try (its accepted time is counted once, when the try really ends)
      this.walkRestart = true;
      try {
        this.disconnect();
      } finally {
        this.walkRestart = false;
      }
      this.connect(true);
    } else {
      this.fail(reason);
    }
  }

  /** H265-FIRST-2640: the offer of a transport this device is known not to decode H.265 over leaves H.265 out (go2rtc then
   * answers with another codec or refuses, instead of sending what would never decode). A browser that refuses: as it is. */
  private offerWithoutH265(t: RTCRtpTransceiver) {
    try {
      const all = RTCRtpReceiver.getCapabilities?.('video')?.codecs ?? [];
      const kept = withoutH265(all);
      if (kept.length && kept.length < all.length) t.setCodecPreferences?.(kept);
    } catch {
      /* the offer as it is */
    }
  }

  // ---------- MSE ----------

  private startMse() {
    // H265-FIRST-2640: an iPhone has no MediaSource, only ManagedMediaSource (iOS 17.1+) - used for an H.265 attempt only
    const MS = mseClass(this.mseH265Attempt);
    this.mseManaged = !!MS?.managed;
    if (!MS) {
      this.fail(tr('MSE לא נתמך בדפדפן'));
      return;
    }
    window.clearTimeout(this.timer);
    this.transport = 'mse';
    this.queue = [];
    this.stale = false;
    this.sb = null;
    const ms = new MS.ctor();
    this.ms = ms;
    // ManagedMediaSource plays only with remote playback (AirPlay) off; it is attached by an object URL like MediaSource (WebKit's example)
    if (MS.managed) this.video.disableRemotePlayback = true;
    this.video.srcObject = null;
    this.video.src = URL.createObjectURL(ms);
    const gen = this.generation;
    ms.addEventListener('sourceopen', () => {
      if (gen !== this.generation) return;
      const codecs = mseCodecList(MSE_CODECS, this.h265Sent, (t) => MS.ctor.isTypeSupported(t)).join(',');
      this.send({ type: 'mse', value: codecs });
      if (this.pendingMime) this.openSourceBuffer(this.pendingMime);
    }, { once: true });
    this.timer = window.setTimeout(() => {
      if (this.status === 'playing') return;
      // VIDEO-SUB-FALLBACK-2402: no fragment in the bound = the stream gives no media (the automatic quality moves to main; an explicit
      // one says so in words - the technical trace goes to the console)
      this.failKind = 'sub_no_media';
      const live = !!this.cameraId && !this.wsUrl;
      if (live) console.warn('sw-live-player: no media', this.effectiveProfile, this.mseTrace());
      this.mseFailed(live ? NO_MEDIA_HE(this.effectiveProfile) : tr('לא התקבל וידאו ({mseTrace})', { mseTrace: this.mseTrace() }));
    }, this.mseNoMediaMs());
  }

  /** H265-FIRST-2640: the MSE "no media" bound - go2rtc starts at the next key frame, so a long or smart-codec (H.265+) interval of a
   * live camera waits longer; a recording keeps MSE_TIMEOUT_MS. */
  private mseNoMediaMs(): number {
    if (!this.cameraId || this.wsUrl) return MSE_TIMEOUT_MS;
    const p = this.effectiveProfile;
    return mseFirstMediaMs(MSE_TIMEOUT_MS, this.gopFor(p), isSmartCodec(this.entryFor(p)));
  }

  /** Short state summary for error messages / diagnostics. */
  private mseTrace(): string {
    const v = this.video;
    return `ms=${this.ms?.readyState ?? '-'} sb=${this.sb ? 'y' : 'n'} q=${this.queue.length} rs=${v?.readyState ?? '-'} buf=${v?.buffered.length ? v.buffered.end(v.buffered.length - 1).toFixed(1) : '-'}`;
  }

  private openSourceBuffer(mime: string) {
    if (!this.ms || this.ms.readyState !== 'open') {
      this.pendingMime = mime; // reply arrived before sourceopen: attach as soon as the MediaSource opens
      return;
    }
    this.pendingMime = '';
    // H265-FIRST-2640: go2rtc names every H.265 stream level 5.1; a decoder that stops below it takes the camera's own string
    const MS = mseClass(this.mseManaged || this.mseH265Attempt);
    const own = this.h265Sent === '1' ? hevcCodecString(this.entryFor(this.served?.profile ?? this.effectiveProfile)) : null;
    const type = MS ? hevcMime(mime, own, (t) => MS.ctor.isTypeSupported(t)) : mime;
    this.hevcMse = this.h265Sent === '1' && isHevcMime(type);
    try {
      const sb = this.ms.addSourceBuffer(type);
      sb.mode = 'segments';
      sb.addEventListener('updateend', () => this.flush());
      this.sb = sb;
      void this.video.play().catch(() => undefined);
      this.flush();
    } catch {
      if (this.hevcMse && this.h265DecodeFailed('mse', { framesArrived: false, sure: false })) return; // the type was refused: no frame arrived
      this.mseFailed(tr('הדפדפן לא תומך ב־codec של המצלמה'), true);
    }
  }

  /**
   * H265-FIRST-2640 - the MSE first-frame watch of an H.265 attempt, from its first fragment: no frame within the decode grace
   * (the GOP + 3 s when the registry knows it) is "this device does not decode H.265 over MSE" (`h265DecodeFailed`). No
   * judgement while the tab is hidden or JS was frozen (a fresh clock after it); the first frame, the socket's end or a new
   * attempt ends it. A media decode error ends it at once (`onVideoError`).
   */
  private watchMseDecode() {
    this.stopMseWatch?.();
    const gen = this.generation;
    const grace = this.decodeGraceMs();
    let since = performance.now();
    let last = since;
    let timer = 0;
    const stop = () => {
      window.clearTimeout(timer);
      if (this.stopMseWatch === stop) this.stopMseWatch = undefined;
    };
    const tick = () => {
      if (gen !== this.generation || this.status === 'playing' || this.transport !== 'mse') return stop();
      const now = performance.now();
      if (document.hidden || now - last > 3 * STATS_POLL_MS) since = now;
      last = now;
      const v = this.video;
      const q = typeof v?.getVideoPlaybackQuality === 'function' ? v.getVideoPlaybackQuality() : null;
      const verdict = mseDecodeVerdict({ readyState: v?.readyState ?? 0, frames: q ? q.totalVideoFrames : null, hidden: document.hidden, elapsedMs: now - since, graceMs: grace });
      if (verdict === 'ok') return stop();
      if (verdict === 'failed') {
        stop();
        // the watch started at a media fragment, and go2rtc's first one starts at a key frame: frames arrived, and decodable
        if (!this.h265DecodeFailed('mse', { framesArrived: true, sure: true })) this.mseFailed(tr('הדפדפן לא תומך ב־codec של המצלמה'), true);
        return;
      }
      timer = window.setTimeout(tick, STATS_POLL_MS);
    };
    timer = window.setTimeout(tick, STATS_POLL_MS);
    this.stopMseWatch = stop;
  }

  /** H265-FIRST-2640: the media element could not decode the H.265 stream of this MSE attempt (before its first frame). */
  private onVideoError() {
    if (this.transport !== 'mse' || !this.hevcMse || this.status === 'playing' || !isDecodeError(this.video?.error?.code)) return;
    this.stopMseWatch?.();
    if (!this.h265DecodeFailed('mse', { framesArrived: this.mseMediaSeen, sure: this.mseMediaSeen })) this.mseFailed(tr('הדפדפן לא תומך ב־codec של המצלמה'), true);
  }

  /** PLAYER-ERROR-TEXT-2530: a camera live, or a recording (a playback session's socket) */
  private get streamKind(): StreamKind {
    return this.wsUrl ? 'recording' : 'live';
  }

  /** PLAYER-ERROR-TEXT-2530: the sentence for a relay error code (api/stream-errors) - never the code itself */
  private streamErrorSentence(code: string | undefined): string {
    return streamErrorText(code, this.streamKind);
  }

  private onSignal(text: string) {
    let msg: { type?: string; value?: string; max?: number; message?: string; media?: string };
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    // VIDEO-TRANSPORT-2400 (lab audit finding 8): a stream error is never silent - its code reaches the console here and the
    // `player-status` event below; the server logs go2rtc's own text (sanitized) with the session
    if (msg.type === 'error') console.warn('sw-live-player: stream error', msg.value ?? '', this.transport || '-', this.status);
    // HEALTH-GO2RTC-2430: the relay says the video service itself is down (routers/media.refuse_media) - no transport step can help
    if (frameSaysDown(msg)) {
      this.videoServiceDown();
      return;
    }
    if (msg.type === 'error') this.streamErr = { text: this.streamErrorSentence(msg.value), code: msg.value ?? '' };
    // PLAYER-ERROR-TEXT-2530: the socket was refused for its caller (routers/media._refuse_socket, then close 4403) - a denial, never
    // retried (it used to show "Stream error: presence_required" and retry every 30 s)
    if (msg.type === 'error' && (msg.value === 'presence_required' || msg.value === 'service_account')) {
      this.fail(this.streamErrorSentence(msg.value), false, msg.value);
      return;
    }
    if (msg.type === 'error' && isMainRefusal(msg.value) && this.takeSubForRefusedMain(msg.value)) return; // MAIN-REFUSED-SUB-2840
    // VIDEO-SUB-FALLBACK-2402: go2rtc refused this stream (not the cap, not a denial, not the video server being down)
    if (msg.type === 'error' && !['remote_live_cap', 'access_lost', 'upstream_unavailable', 'h265_unsupported', 'transcode_cap'].includes(msg.value ?? '')) this.failKind = 'sub_error';
    if (msg.type === 'error' && msg.value === 'remote_live_cap') {
      this.capRefused(msg.max);
      return;
    }
    if (frameSaysReplaced(msg)) {
      this.replacedSaid = true; // the close that follows is a 4410, whatever code reaches the browser
      return;
    }
    if (msg.type === 'arx/stream') {
      this.served = parseServed(msg.value); // LIVE-H265-2341: the stream the server chose for this socket
      return;
    }
    if (msg.type === 'error' && (msg.value === 'h265_unsupported' || msg.value === 'transcode_cap')) {
      this.h265Refused(msg.value, msg.max, msg.message);
      return;
    }
    switch (msg.type) {
      case 'webrtc/answer':
        if (this.pc && this.transport === 'webrtc' && !this.answerAt) {
          this.answerAt = performance.now(); // NMC-VIDEO-2632: the ICE bound and the first-frame cap start now
          const armed = this.answerArrived;
          this.answerArrived = undefined;
          armed?.();
        }
        if (this.transport === 'webrtc') this.hevcRtc = isHevcAnswer(msg.value); // H265-FIRST-2640: what the first-frame watch judges
        void this.pc?.setRemoteDescription({ type: 'answer', sdp: msg.value ?? '' }).catch(() => this.webrtcFailed(tr('WebRTC: תשובה לא תקינה')));
        break;
      case 'webrtc/candidate':
        void this.pc?.addIceCandidate({ candidate: msg.value ?? '', sdpMid: '0' }).catch(() => undefined);
        break;
      case 'mse':
        this.openSourceBuffer(msg.value ?? 'video/mp4; codecs="avc1.640029"');
        break;
      case 'error':
        if (this.laddered && msg.value === 'upstream_unavailable') this.fail(VIDEO_SERVER_DOWN, true, 'upstream_unavailable'); // no step can help; retried later, never against the camera
        else if (this.laddered && this.transport === 'webrtc' && msg.value !== 'access_lost') this.webrtcFailed(tr('WebRTC נכשל')); // never a raw code on screen
        else if (!this.laddered && this.transport === 'webrtc' && this.mode === 'auto') this.webrtcFailed(this.streamErrorSentence(msg.value), msg.value !== 'upstream_unavailable' && msg.value !== 'access_lost');
        // a LAN chain with a step left: go2rtc refused this stream (e.g. no common codec) - the next step, never a loop
        else if (this.hasChainStep() && this.status !== 'playing' && msg.value !== 'upstream_unavailable' && msg.value !== 'access_lost') {
          if (this.transport === 'webrtc') this.webrtcFailed(this.streamErrorSentence(msg.value), true);
          else this.mseFailed(this.streamErrorSentence(msg.value), true);
        }
        else if (this.laddered && msg.value !== 'access_lost' && this.status !== 'playing' && this.trySubFallback()) break; // VIDEO-SUB-FALLBACK-2402
        else if (this.laddered && msg.value !== 'access_lost') this.fail(this.streamErrorSentence(msg.value), true, msg.value ?? undefined);
        else if (this.lanChained && msg.value !== 'access_lost' && msg.value !== 'upstream_unavailable' && this.status !== 'playing' && this.trySubFallback()) break;
        else this.fail(this.streamErrorSentence(msg.value), !DENIAL_CODES.has(msg.value ?? ''), msg.value ?? undefined);
        break;
      default:
        break;
    }
  }

  private onFragment(buf: ArrayBuffer) {
    if (this.recorded && this.bufferAhead > MAX_AHEAD_S) {
      this.stale = true; // paused or slowed for long: keep memory bounded, the screen re-seeks when it needs more
      return;
    }
    this.queue.push(buf);
    // H265-FIRST-2640: the H.265 watch starts with the first MEDIA fragment (go2rtc's starts at a key frame), never on the init segment
    if (this.hevcMse && this.status !== 'playing' && isMediaFragment(buf)) {
      this.mseMediaSeen = true;
      if (!this.stopMseWatch) this.watchMseDecode();
    }
    this.flush();
  }

  /** Drop buffered media older than `keepSeconds` behind the playhead. Returns true when a removal was started. */
  private evict(keepSeconds: number): boolean {
    const sb = this.sb;
    const v = this.video;
    if (!sb || sb.updating || !v.buffered.length) return false;
    const start = v.buffered.start(0);
    const end = Math.max(start, v.currentTime - keepSeconds);
    if (end - start < 1) return false;
    try {
      sb.remove(start, end);
      return true;
    } catch {
      return false;
    }
  }

  private flush() {
    const sb = this.sb;
    if (!sb || sb.updating || !this.ms || this.ms.readyState !== 'open') return;
    const v = this.video;
    // Data that starts after the playhead (first fragment with a non-zero base time, or a trimmed buffer)
    // would never play: move the playhead to the start of what is buffered.
    if (v.buffered.length && v.readyState < 3 && v.currentTime < v.buffered.start(0)) v.currentTime = v.buffered.start(0);
    // Small, bounded buffer: embedded/low-memory browsers give a SourceBuffer only ~12 MB.
    if (v.buffered.length && v.currentTime - v.buffered.start(0) > 12 && this.evict(6)) return;
    const next = this.queue.shift();
    if (!next) return;
    try {
      sb.appendBuffer(next);
    } catch (err) {
      const name = (err as DOMException)?.name ?? 'Error';
      if (name === 'QuotaExceededError') {
        // Free everything but the last couple of seconds and retry this fragment on updateend.
        this.queue.unshift(next);
        if (!this.evict(2)) this.queue.shift();
        return;
      }
      console.warn('sw-live-player: appendBuffer failed', name, (err as Error)?.message);
      if (this.hevcMse && this.status !== 'playing' && this.h265DecodeFailed('mse', { framesArrived: this.mseMediaSeen, sure: this.mseMediaSeen })) return; // H265-FIRST-2640: the decoder gave up on H.265
      this.fail(tr('שגיאת buffer ({name})', { name }));
    }
  }

  private onTimeUpdate() {
    const v = this.video;
    if (this.transport !== 'mse' || !v.buffered.length || this.recorded) return; // live only: recorded playback may lag on purpose
    const end = v.buffered.end(v.buffered.length - 1);
    if (end - v.currentTime > 2.5) {
      const from = v.currentTime;
      v.currentTime = end - 0.5;
      // WALL-PERF-2640: our own jumps are not playing progress (`mseHealth`); never counted in a hidden tab
      if (!document.hidden) {
        this.edgeJumps += 1;
        this.edgeJumped += end - 0.5 - from;
      }
    }
  }

  /** WALL-PERF-2640 review (H3): playback stopped to wait. With nothing ahead of the playhead it waits for DATA (the stream's or the
   * network's matter, never the device's); `mseHealth` does not judge a slow playhead in a window in which that was seen. */
  private onWaiting() {
    if (this.transport !== 'mse' || this.recorded || document.hidden) return;
    if (aheadInRange(this.bufferedRanges(), this.video.currentTime) < MSE_DRY_S) this.mseDry += 1;
  }

  /** the buffered ranges of the picture, for `aheadInRange` */
  private bufferedRanges(): [number, number][] {
    const b = this.video?.buffered;
    const out: [number, number][] = [];
    for (let i = 0; b && i < b.length; i++) out.push([b.start(i), b.end(i)]);
    return out;
  }

  private mseSample(): MseMark {
    const v = this.video;
    const q = typeof v.getVideoPlaybackQuality === 'function' ? v.getVideoPlaybackQuality() : null;
    const ahead = aheadInRange(this.bufferedRanges(), v.currentTime);
    if (ahead < MSE_DRY_S) this.mseDry += 1; // out of data right now
    return { total: q?.totalVideoFrames, dropped: q?.droppedVideoFrames, t: v.currentTime, ahead, jumps: this.edgeJumps, jumped: this.edgeJumped, dry: this.mseDry, at: performance.now(), hidden: document.hidden, paused: v.paused };
  }

  /**
   * WALL-PERF-2640: every DECODE_HEALTH_POLL_MS a playing live stream is asked whether this device keeps up with it - a WebRTC stream by
   * its inbound video counters (`decodeHealth`: frames arrive, most are not decoded, key frames are requested all the time, nothing
   * lost), an MSE stream by the picture itself (`mseHealth`: frames thrown away, or a playhead slower than real time with data in
   * hand). DECODE_STARVED_AFTER starved samples in a row (`streakStep`; a lossy, unjudged or healthy sample starts the row again) say
   * `player-decode` `starved` - and again every further row while it lasts. The player itself changes nothing: one player cannot make
   * room; the screen that holds many (the wall) decides. A hidden tab is not judged. One watch per connection: a `playing` that fires
   * again (after our own jump to the live edge, after a stall) does not start it over (review H3), and a sample that was in flight
   * when the watch was replaced is dropped (review L2).
   */
  private startDecodeWatch(pc: RTCPeerConnection | null) {
    this.stopDecodeWatch();
    const gen = this.generation;
    const watch = ++this.decodeWatch;
    this.decodeWatchGen = gen;
    this.seenFrom = performance.now();
    const mine = () => watch === this.decodeWatch && gen === this.generation && this.status === 'playing' && (pc ? this.pc === pc : this.transport === 'mse');
    const tick = async () => {
      if (!mine()) {
        if (watch === this.decodeWatch) this.decodeTimer = undefined;
        return;
      }
      let health: DecodeHealth = 'unknown';
      let share: number | null = null;
      if (pc) {
        let cur: RtpMark | null = null;
        try {
          const stats = await pc.getStats();
          stats.forEach((r: { type?: string; kind?: string; mediaType?: string; framesReceived?: number; framesDecoded?: number; pliCount?: number; packetsLost?: number; nackCount?: number }) => {
            if (r.type === 'inbound-rtp' && (r.kind ?? r.mediaType) === 'video' && typeof r.framesReceived === 'number' && typeof r.framesDecoded === 'number' && typeof r.pliCount === 'number') {
              cur = { received: r.framesReceived, decoded: r.framesDecoded, pli: r.pliCount, lost: r.packetsLost ?? 0, nack: r.nackCount ?? 0, at: performance.now() };
            }
          });
        } catch {
          /* no statistics in this browser: nothing to judge */
        }
        if (!mine()) {
          if (watch === this.decodeWatch) this.decodeTimer = undefined;
          return;
        }
        if (document.hidden || !cur) {
          this.decodeMark = null;
        } else {
          health = decodeHealth(this.decodeMark, cur);
          share = decodedShare(this.decodeMark, cur);
          this.decodeMark = cur;
        }
      } else {
        const cur = this.mseSample();
        if (cur.hidden) {
          this.mseMark = null;
        } else {
          health = mseHealth(this.mseMark, cur);
          share = mseShare(this.mseMark, cur);
          this.mseMark = cur;
        }
      }
      this.seen = seenStep(this.seen, health, share);
      if (health !== 'unknown' || share != null) this.seenAt = performance.now();
      const r = streakStep(this.decodeStreak, health);
      this.decodeStreak = r.streak;
      if (r.say) this.sayStarved(share);
      this.decodeTimer = window.setTimeout(() => void tick(), DECODE_HEALTH_POLL_MS);
    };
    this.decodeTimer = window.setTimeout(() => void tick(), DECODE_HEALTH_POLL_MS);
  }

  private stopDecodeWatch() {
    window.clearTimeout(this.decodeTimer);
    this.decodeTimer = undefined;
    this.decodeWatch += 1;
    this.decodeWatchGen = -1;
    this.decodeMark = null;
    this.mseMark = null;
    this.decodeStreak = NO_STREAK;
    this.seen = NOT_SEEN;
    this.seenAt = null;
    this.edgeJumps = 0;
    this.edgeJumped = 0;
    this.mseDry = 0;
  }

  /** `share` = the part of its frames the stream turned into pictures lately (0-1), when known. The log line at most once a minute
   * for a player (review L3): a starved stream says so every 15 s. */
  private sayStarved(share: number | null) {
    const now = performance.now();
    if (now - this.starvedWarnAt >= 60_000) {
      this.starvedWarnAt = now;
      console.warn('sw-live-player: this device does not keep up with decoding', this.transport);
    }
    this.dispatchEvent(new CustomEvent('player-decode', { detail: { state: 'starved', transport: this.transport, share }, bubbles: true, composed: true }));
  }

  private onPlaying() {
    this.endStill();
    window.clearTimeout(this.timer);
    this.stopFirstFrameWatch?.();
    this.needsTap = false;
    this.attempts = 0;
    this.walked.clear();
    if (this.cameraId) liveWaits.played(this.cameraId);
    this.status = 'playing';
    // H265-FIRST-2640 review F1: H.265 decoded here - this browser does decode it over this transport (its stream's failure is forgotten)
    const decodedOver: StepTransport | '' = this.transport === 'mse' && this.hevcMse ? 'mse' : this.transport === 'webrtc' && this.rtcCarriesH265 ? 'webrtc' : '';
    if (this.cameraId && !this.wsUrl && this.h265Sent === '1' && decodedOver) {
      noteH265Worked(decodedOver, this.h265KeyNow, this.cameraId);
      h265Decoding(decodedOver, this, true);
      this.h265DecodingOn = decodedOver;
      this.h265Retry = false;
    }
    // VIDEO-TRANSPORT-2400: the step an automatic retry starts from, and the frozen-MSE watch of a live stream
    this.lastGood = this.currentStep ?? this.lanStep ?? null;
    if (this.transport === 'mse' && !this.wsUrl && !this.recorded) this.startFreezeWatch();
    else this.stopFreezeWatch();
    // WALL-PERF-2640: a playing live WebRTC stream is watched for a device that cannot decode what it receives
    // (and a live MSE stream by its picture); the watch of this connection is not started over when `playing` fires again
    const live = !this.recorded && (this.transport === 'webrtc' ? !!this.pc : this.transport === 'mse' && !this.wsUrl);
    if (!live) this.stopDecodeWatch();
    else if (this.decodeTimer === undefined || this.decodeWatchGen !== this.generation) this.startDecodeWatch(this.transport === 'webrtc' ? this.pc : null);
    if (this.lanChained) {
      // remember the step that plays when it is not the chain's own first (and forget the camera when that one plays);
      // MSE reached because WebRTC could not CONNECT (or was remembered as unreachable) is a fact about the network, not
      // about this camera: the per-tab memory carries it, the per-camera one is cleared
      const step = this.chain[this.chainIndex];
      const first = lanLadder(this.profile, this.mode, this.autoProfile)[0];
      const network = this.chainWebrtcDown || this.chainConnectFailed;
      rememberStep(this.cameraId, this.profile, this.mode, step && !network && !sameStep(step, first) ? step : null);
      if (step?.transport === 'webrtc' && this.mode === 'auto') noteWebrtcUnreachable(false); // WebRTC works again: forget
    }
    // CAMWALL-SCALE-2590 review 08.12: WebRTC plays in this tab - on the remote plan too: the tab's "unreachable" memory is wrong (forget it),
    // and one tile's ICE miss on this page does not set it again for a while (noteWebrtcUnreachable)
    if (this.transport === 'webrtc') {
      noteWebrtcWorked();
      noteWebrtcUnreachable(false);
    }
    this.dispatchEvent(new CustomEvent('player-status', { detail: { status: 'playing', transport: this.transport, profile: this.served?.profile ?? this.effectiveProfile, ...(this.served && this.served.kind !== 'native' ? { fallback: this.served.kind } : {}) }, bubbles: true, composed: true }));
  }

  /** VIDEO-TRANSPORT-2400 (lab audit finding 5): watches a playing live MSE stream; `freezeStep` judges every FREEZE_POLL_MS. */
  private startFreezeWatch() {
    this.stopFreezeWatch();
    const gen = this.generation;
    const tick = () => {
      if (gen !== this.generation || this.status !== 'playing' || this.transport !== 'mse') return;
      const v = this.video;
      const end = v && v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0;
      const r = freezeStep(this.freezeMark, { t: v?.currentTime ?? 0, end, now: performance.now(), paused: !!v?.paused, hidden: document.hidden });
      // WALL-PERF-2640 review (H3, M5): the data ahead of the playhead IN ITS OWN buffered range; a poll of the same freeze on which it
      // grew counts, a poll on which the playhead moved (a new mark) or nothing arrived starts the count again
      const ahead = v ? aheadInRange(this.bufferedRanges(), v.currentTime) : 0;
      if (ahead < MSE_DRY_S) this.mseDry += 1; // seen out of data between two quality samples
      this.freezeGrows = r.mark && r.mark === this.freezeMark && ahead > this.freezeAhead + 0.05 ? this.freezeGrows + 1 : 0;
      this.freezeAhead = ahead;
      this.freezeMark = r.mark;
      if (r.frozen) {
        if (mseFreezeStarved(this.freezeGrows, ahead)) this.sayStarved(0); // data kept arriving in front of a still picture - the device, not the stream
        this.mseFrozen();
        return;
      }
      this.freezeTimer = window.setTimeout(tick, FREEZE_POLL_MS);
    };
    this.freezeTimer = window.setTimeout(tick, FREEZE_POLL_MS);
  }

  private stopFreezeWatch() {
    window.clearTimeout(this.freezeTimer);
    this.freezeTimer = undefined;
    this.freezeMark = null;
    this.freezeGrows = 0;
    this.freezeAhead = 0;
  }

  /** A live MSE stream froze: reconnect the same step (any choice); `auto` only moves on to WebRTC after repeated freezes. */
  private mseFrozen() {
    this.stopFreezeWatch();
    this.freezes += 1;
    if (this.freezes >= FREEZE_FALLBACK_AFTER && this.mode === 'auto') {
      const ladder = (this.laddered ? this.steps() : this.lanChained ? this.chain : []).map((s) => this.played(s) ?? s);
      const alt = freezeFallback(ladder, this.currentStep ?? this.lanStep, this.mode);
      if (alt) {
        this.lastGood = alt;
        this.freezes = 0;
      } else if (!ladder.length) {
        this.lastPreferMse = false; // a chain-less `auto` source (a station, a Home Assistant camera): WebRTC first on the retry
        this.freezes = 0;
      }
    }
    console.warn('sw-live-player: live MSE stream frozen', this.freezes);
    this.fail(FROZEN_HE, true, 'frozen');
  }

  /** CR-008 D7: the announcement when the plan fell back (another profile, or MSE through the tunnel). */
  private fallbackNotice(step: VideoStep): string {
    const pref = (this.preferred || this.decodeLadderFirst() || step.profile) as Profile;
    if (this.mainHeld) return ''; // MAIN-REFUSED-SUB-2840: the tag says it - the stream is not undecodable
    if (step.profile !== pref) return tr('{undecodableMessage} · מוצג הזרם {v}', { undecodableMessage: undecodableMessage(pref), v: step.profile === 'sub' ? tr('המשני') : tr('הראשי') });
    if (step.transport === 'mse') return tr('WebRTC לא זמין לזרם הזה · הווידאו עובר ב־MSE דרך המנהרה (מוצא אחרון)');
    return '';
  }

  private renderPlan() {
    const step = this.status === 'error' ? null : this.currentStep;
    if (!step) return nothing;
    const notice = this.fallbackNotice(step);
    const playing = this.status === 'playing';
    // review nit: the badge claims what PLAYS only while it plays; before that it says what is being tried
    return html`<span class="vbadge ${step.transport} ${playing ? '' : 'trying'}" data-video-badge data-step=${badgeLabel(step)} data-state=${playing ? 'playing' : 'trying'} title=${notice || badgeLabel(step)}>${playing ? badgeLabel(step) : tr('מנסה {badgeLabel}…', { badgeLabel: badgeLabel(step) })}</span>
      ${notice && this.showNotices ? html`<div class="vnotice" data-video-notice role="status">${notice}</div>` : nothing}`;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.video.muted = this.muted;
  }

  fullscreen() {
    void (this.video.requestFullscreen?.() ?? Promise.resolve());
  }

  // ------------------------------------------------------------------ PLAYER-HA2612-2590

  /** The zoom group of the camera screen: a factor around the middle (1.5 = one press of +). */
  zoomBy(factor: number) {
    zoomReady(this.surface)?.zoomBy(factor);
  }

  /** Back to the whole picture. */
  zoomReset() {
    zoomReady(this.surface)?.reset();
  }

  /** The digital zoom level now (1 when the player is not zoomable, or before the zoom's chunk landed). */
  get zoomLevel(): number {
    return zoomReady(this.surface)?.level ?? 1;
  }

  /** The browser can float this player's video now (its button is drawn only then). */
  get canPip(): boolean {
    return this.status === 'playing' && !!this.video && pipAvailable(document as PipDocumentLike, this.video);
  }

  /** Float the video in the browser's picture-in-picture window, or bring it back. */
  async togglePip(): Promise<'entered' | 'left' | 'failed'> {
    if (!this.video) return 'failed';
    return togglePip(document as PipDocumentLike, this.video);
  }

  private onPipEnter = () => {
    this.pip = true;
    this.dispatchEvent(new CustomEvent('player-pip', { detail: { active: true }, bubbles: true, composed: true }));
  };

  private onPipLeave = () => {
    this.pip = false;
    this.dispatchEvent(new CustomEvent('player-pip', { detail: { active: false }, bubbles: true, composed: true }));
    // a player kept alive in the dock only for its floating window: its window closed, so the stream ends now
    if (this.docked) {
      this.docked = false;
      this.remove();
    }
  };

  /** A WebRTC attempt of this player failed (or was skipped because the tab knows WebRTC is unreachable) before MSE played. */
  private get directFailed(): boolean {
    if (this.transport !== 'mse' || this.mode !== 'auto') return false;
    if (this.laddered) return this.steps().slice(0, this.step).some((x) => x.transport === 'webrtc');
    if (this.lanChained) {
      if (this.chainWebrtcDown) return true;
      if (this.chainRemembered && this.chainIndex === 0) return true; // the camera is remembered as not playing over WebRTC
      return this.chain.slice(0, this.chainIndex).some((x) => x.transport === 'webrtc');
    }
    return this.lastPreferMse;
  }

  private get arrivalWhy(): ArrivalWhy {
    if (this.chainWebrtcDown || this.chainConnectFailed) return 'network';
    if (this.decodeFailed || this.chainRemembered) return 'decode';
    return 'network';
  }

  private get stillShown(): boolean {
    return !!this.stillNotice && this.status !== 'playing';
  }

  get arrivalNow(): ArrivalMode {
    return arrivalMode({ status: this.status, transport: this.transport, mode: this.mode, directFailed: this.directFailed, still: this.stillShown });
  }

  private onArrivalClick = (e: Event) => {
    e.preventDefault();
    e.stopPropagation(); // a wall tile opens its camera on a click: the badge's own press must not
    void loadArrivalPop();
    this.arrivalOpen = !this.arrivalOpen;
  };

  /** Enter / Space on the badge, inside its panel or on a compact tile's key belong to them, not to a tile around the player. */
  private keepKeys = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
  };

  private onArrivalAction = (e: CustomEvent<{ action: ArrivalAction }>) => {
    e.stopPropagation();
    this.arrivalOpen = false;
    const a = e.detail.action;
    if (a === 'retry-direct') {
      noteWebrtcUnreachable(false);
      if (this.cameraId) rememberStep(this.cameraId, this.profile, this.mode, null);
      this.reconnect();
    } else if (a === 'refresh') {
      this.stillTick();
    } else if (a === 'economy') {
      this.dispatchEvent(new CustomEvent('player-economy', { bubbles: true, composed: true }));
    }
  };

  /** The refreshing still: a new snapshot now (the transcode cap's poll, or the panel's "refresh now"). */
  private stillTick() {
    this.posterTick += 1;
    this.stillSince = Date.now();
    this.stillLeft = Math.round(STILL_REFRESH_MS / 1000);
  }

  private startStillClock() {
    if (this.stillClock) return;
    this.stillSince = Date.now();
    this.stillLeft = Math.round(STILL_REFRESH_MS / 1000);
    this.stillClock = window.setInterval(() => {
      this.stillLeft = Math.max(0, Math.ceil((this.stillSince + STILL_REFRESH_MS - Date.now()) / 1000));
    }, 1000);
  }

  private stopStillClock() {
    window.clearInterval(this.stillClock);
    this.stillClock = 0;
  }

  private renderArrival() {
    if (!this.arrival || this.wsUrl) return nothing;
    const still = this.stillShown;
    if (!still && (this.status === 'error' || this.status === 'idle' || this.status === 'ended')) return nothing;
    const m = this.arrivalNow;
    // WALL-PERF-2640 review (H2): a stream the screen marked as not decoded well here wears the warning tone (and shows in the `issue` form)
    const issue = this.decodeIssue && this.status === 'playing' && !still;
    const tone = issue && arrivalTone(m) === 'ok' ? 'warn' : arrivalTone(m);
    if (this.arrival === 'issue' && !still && (tone === 'ok' || tone === 'idle')) return nothing;
    const short = this.arrival === 'short' || this.arrival === 'issue';
    const profile = this.served?.profile ?? this.effectiveProfile;
    const words = arrivalLabel(m, profile, short ? 'short' : 'full');
    const full = arrivalLabel(m, profile, 'full');
    const step = this.laddered ? this.currentStep : null;
    const playing = this.status === 'playing';
    const facts = arrivalFacts(m, { profile, why: this.arrivalWhy, stillSeconds: STILL_REFRESH_MS / 1000, mode: this.mode, canEconomy: this.canEconomy });
    // the remote plan's step stays readable for the evidence (data-step / data-state), the words are the plain ones
    return html`<button
        type="button"
        class="vbadge arr ${this.transport === 'mse' ? 'mse' : ''} ${playing || still ? '' : 'trying'}"
        data-arrival=${m}
        data-tone=${tone}
        ?data-decode-issue=${issue}
        title=${issue ? tr('המצלמה הזו לא מוצגת חלק במכשיר הזה') : nothing}
        ?data-video-badge=${!!step}
        data-step=${step ? badgeLabel(step) : nothing}
        data-state=${playing ? 'playing' : 'trying'}
        aria-haspopup="dialog"
        aria-expanded=${this.arrivalOpen ? 'true' : 'false'}
        aria-label=${`${tr('איך הווידאו מגיע')}: ${full}${issue ? ` · ${tr('המצלמה הזו לא מוצגת חלק במכשיר הזה')}` : ''}`}
        @click=${this.onArrivalClick}
        @keydown=${this.keepKeys}
        @pointerdown=${(e: Event) => e.stopPropagation()}
      ><span class="dot"></span><span class="w" data-arrival-words>${words}</span>${m === 'still' && !short ? html`<span class="w num" data-arrival-countdown>· ${stillCountdown(this.stillLeft)}</span>` : nothing}<sw-icon name="info" size=${13} aria-hidden="true"></sw-icon></button
      >${step && this.showNotices && this.fallbackNotice(step) ? html`<div class="vnotice" data-video-notice role="status">${this.fallbackNotice(step)}</div>` : nothing}
      <sw-player-pop
        .open=${this.arrivalOpen}
        .anchor=${this.badgeEl ?? null}
        heading=${tr('איך הווידאו מגיע')}
        data-arrival-pop
        @pop-close=${() => (this.arrivalOpen = false)}
        @click=${(e: Event) => e.stopPropagation()}
        @pointerdown=${(e: Event) => e.stopPropagation()}
        @keydown=${this.keepKeys}
        >${this.arrivalOpen ? html`<sw-arrival-panel .facts=${facts} note=${step ? this.fallbackNotice(step) : ''} @arrival-action=${this.onArrivalAction}></sw-arrival-panel>` : nothing}</sw-player-pop
      >`;
  }

  render() {
    const showPoster = this.status !== 'playing';
    // KIOSK-WALL-2641: an <img> goes on drawing the picture it has until the next one is here: another camera gets another <img>
    const poster = this.poster && showPoster ? html`${keyed(this.cameraId, html`<img class="poster" src=${this.posterSrc()} alt="" />`)}` : nothing;
    const video = html`<video class=${showPoster ? 'hidden' : ''} autoplay playsinline muted @playing=${this.onPlaying} @waiting=${this.onWaiting} @error=${this.onVideoError} @timeupdate=${this.onTimeUpdate} @enterpictureinpicture=${this.onPipEnter} @leavepictureinpicture=${this.onPipLeave}></video>`;
    const statusPill = html`<span class="status ${this.status}"><i></i><span class="t">${this.status === 'playing' ? (this.arrival ? (this.wsUrl ? tr('הקלטה') : tr('חי')) : `${this.wsUrl ? tr('הקלטה') : tr('חי')} · ${this.transport === 'webrtc' ? 'WebRTC' : 'MSE'}`) : this.status === 'connecting' ? tr('מתחבר') : this.status === 'error' ? (this.stillShown && this.arrival ? tr('תמונה') : this.capped ? tr('מכסה') : tr('לא זמין')) : this.status === 'ended' ? tr('הסתיים') : tr('תמונה')}</span></span>`;
    const mute = this.status === 'playing' && !this.noMute ? html`<button class="mute" title=${this.muted ? tr('הפעל שמע') : tr('השתק')} aria-label=${this.muted ? tr('הפעל שמע') : tr('השתק')} @click=${this.toggleMute}><sw-icon name=${this.muted ? 'volume' : 'mic'} size=${13}></sw-icon></button>` : nothing;
    const moved = this.mainHeld ? MAIN_REFUSED_TEXT[this.mainHeld] : SUB_FALLBACK_HE;
    return html`
      ${this.zoomable
        ? html`<sw-zoom-surface .thumb=${showPoster ? (this.renderRoot?.querySelector?.('img.poster') as HTMLImageElement | null) ?? null : this.video ?? null} label=${tr('תמונת המצלמה')} data-player-zoom>${poster}${video}</sw-zoom-surface>`
        : html`${poster}${video}`}
      ${this.stillNotice && this.status !== 'playing'
        ? html`<div class="stillnote" data-h265-still role="status"><sw-icon name="camera" size=${12}></sw-icon><span data-player-error>${this.stillNotice}</span></div>`
        : this.status === 'connecting' ? html`<div class="center"><div><span class="spin"></span><span>${tr('מתחבר{v}…', { v: this.transport ? ` · ${this.transport === 'webrtc' ? 'WebRTC' : 'MSE'}` : '' })}</span>${this.smartWaitLine && !this.compact ? html`<span class="hint" data-smart-codec-wait>${this.smartWaitLine}</span>` : nothing}</div></div>` : nothing}
      ${this.stillNotice ? nothing : this.status === 'error' && this.capped
        ? html`<div class="center" data-live-cap><div><sw-icon name="lock" size=${this.compact ? 16 : 22}></sw-icon><span data-player-error>${this.error}</span><span class="hint" data-live-cap-hint>${can('system.configure') ? LIVE_CAP_HINT_ADMIN : LIVE_CAP_HINT_OTHER}</span></div></div>`
        : this.status === 'error'
          ? html`<div class="center"><div>${this.compact && this.longWait ? html`<button type="button" class="again key" data-player-retry title=${tr('נסה שוב')} aria-label=${this.cameraName ? tr('נסה שוב: {name}', { name: this.cameraName }) : tr('נסה שוב')} @keydown=${this.keepKeys} @click=${this.pressLongWaitKey}><sw-icon name="refresh" size=${16} aria-hidden="true"></sw-icon></button>` : html`<sw-icon name="offline" size=${22}></sw-icon>`}<span data-player-error>${this.error}</span>${this.errorHint && !this.serviceDown && !this.compact ? html`<span class="hint" data-stream-error-hint>${this.errorHint}</span>` : nothing}${this.serviceDown && !this.compact ? html`<span class="hint" data-video-service-hint>${can('system.configure') ? VIDEO_SERVICE_HINT_ADMIN : VIDEO_SERVICE_HINT_OTHER}</span>` : nothing}${this.serviceDown && !this.compact && can('system.configure') && !onRemote() ? html`<sw-video-service-picker compact data-video-service-picker></sw-video-service-picker>` : nothing}${this.offerRetry && !this.compact ? html`<button class="again" data-player-retry @click=${this.retryNow}>${tr('נסה שוב')}</button>` : nothing}</div></div>`
          : nothing}
      ${this.status === 'ended' ? html`<div class="center"><div><sw-icon name="history" size=${22}></sw-icon><span>${tr('הקטע הסתיים')}</span></div></div>` : nothing}
      ${this.status === 'idle' && !this.poster ? html`<div class="center"><div><sw-icon name="camera" size=${22}></sw-icon><span>${tr('לא מחובר')}</span></div></div>` : nothing}
      ${this.zoomable ? html`<div class="hudrow">${statusPill}${mute}</div>` : statusPill}
      ${this.arrival ? this.renderArrival() : this.laddered ? this.renderPlan() : nothing}
      ${this.renderServed()}
      ${(this.mainHeld ? !this.limitOver : this.subFellBack) && this.status !== 'error'
        ? html`<span class="subtag" data-sub-fallback=${this.fallbackWhy || 'sub_error'} title=${moved} @pointerdown=${this.onChipDown} @pointermove=${this.onChipMove}
              @pointerup=${this.onChipUp} @pointercancel=${this.onChipUp} @pointerleave=${this.onChipUp} @click=${this.onChipClick} @contextmenu=${this.onChipMenu}
              ><sw-icon class="subico" name=${this.mainHeld ? 'arrowDown' : 'arrowUp'} size=${12} aria-hidden="true"></sw-icon><span class="subtxt">${moved}</span></span
            >${this.subHint && this.subChip ? html`<span class="subhint" role="status" data-sub-fallback-hint>${moved}</span>` : nothing}`
        : nothing}
      ${this.needsTap && this.status !== 'playing' ? html`<button class="tap" data-tap-to-play @click=${this.tapToPlay}><sw-icon name="live" size=${18}></sw-icon>${tr('הקש להפעלה')}</button>` : nothing}
      ${this.zoomable ? nothing : mute}
      ${this.arrival && this.stillShown ? html`<div class="stillbar" data-still-bar aria-hidden="true"><i style="transform:scaleX(${Math.min(1, Math.max(0, 1 - this.stillLeft / (STILL_REFRESH_MS / 1000)))})"></i></div>` : nothing}
      ${this.pip && !this.docked
        ? html`<div class="piphold" data-pip-hold><div><sw-icon name="pip" size=${30}></sw-icon><span>${tr('הווידאו מוצג בחלון צף')}</span><button type="button" data-pip-return @click=${() => void this.togglePip()}>${tr('החזר לכאן')}</button></div></div>`
        : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-live-player': SwLivePlayer;
  }
}
