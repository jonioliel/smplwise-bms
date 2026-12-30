/**
 * VIDEO-TRANSPORT-2400 (owner decisions 2026-11-04): the transport is exactly what the viewer's choice says - "MSE בלבד" plays MSE
 * only, "WebRTC בלבד" WebRTC only - on every channel and surface; only `auto` tries more than one transport. The choice is decided
 * by the server (GET /media/video-policy, backend services/video_transport.py: the personal `video.transport` of /me/prefs, else
 * the installation's `media.transport_default`, else `auto`) and every player executes it. `planSteps` below mirrors the server's
 * `plan_steps` (the demo mode and an older server derive the policy here from the settings, `localPolicy`); both are checked
 * against one case table (contracts/fixtures/video_transport/policy_cases.json, tests/unit-video-transport-2400.spec.ts).
 * The text below (CR-008 D7) describes `auto` on the remote channel; an explicit choice there plays its one transport.
 *
 * CR-008 D7 - the remote video policy (SmplWise Arx). On the remote channel a live player does not follow the LAN
 * transport choice (הגדרות › וידאו ומדיה; automatic = WebRTC first since the owner decision of 2026-10-05); it walks a
 * short ladder instead:
 *
 *   1. the preferred profile over WebRTC - skipped when the NVR says that stream cannot play there (MJPEG, H.264 with
 *      B-frames: the camera registry's `encoding.<profile>.webrtc === 'no'`). H.265 and SVC are `unknown`, never skipped
 *      here: whether THIS device decodes H.265 is the device's answer per transport (api/h265-support.ts, H265-FIRST-2640);
 *   2. `remote.mse_fallback` true  → the same profile over MSE (the video itself through the tunnel: the last resort,
 *                                    announced on the player) - unless the transport choice is WebRTC only, which
 *                                    never falls back to MSE (owner bug 2026-10-01): then as with false;
 *      `remote.mse_fallback` false → the other profile over WebRTC (announced), then the message
 *                                    "הזרם הראשי אינו ניתן לפענוח ב-WebRTC - ראה הגדרות › וידאו".
 *
 * The channel comes from the server (`/me.channel`, CR-008 §3a) and the two settings from `/me.remote`. On the LAN /
 * Ingress channel nothing changes (there is no LAN profile setting; none is invented here).
 */
import { session } from './session';
import type { CameraEncoding, Me } from './types';
import { tr } from '../i18n/msg/api-video';

export type Profile = 'main' | 'sub';
export type StepTransport = 'webrtc' | 'mse';
export type TransportChoice = 'auto' | 'webrtc' | 'mse';
export type VideoChannel = 'local' | 'remote';

/** GET /media/video-policy (backend services/video_transport.py `policy`). */
export interface VideoPolicy {
  choice: TransportChoice;
  source: 'personal' | 'installation' | 'default';
  explicit: boolean;
  installation: TransportChoice;
  personal: TransportChoice | null;
  channel: VideoChannel;
  order: StepTransport[];
  label?: string;
  remote: { default_profile: Profile; mse_fallback: boolean } | null;
}

const CHOICES: readonly TransportChoice[] = ['auto', 'webrtc', 'mse'];

export function normalizeChoice(v: unknown): TransportChoice | null {
  const t = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return (CHOICES as readonly string[]).includes(t) ? (t as TransportChoice) : null;
}

/** The personal choice when set, else the installation's, else `auto` (services/video_transport.py `effective_choice`). */
export function effectiveChoice(installation: unknown, personal: unknown): { choice: TransportChoice; source: VideoPolicy['source'] } {
  const own = normalizeChoice(personal);
  if (own) return { choice: own, source: 'personal' };
  const base = normalizeChoice(installation);
  if (base) return { choice: base, source: 'installation' };
  return { choice: 'auto', source: 'default' };
}

const flag = (v: unknown, dflt = true): boolean => (typeof v === 'boolean' ? v : v == null ? dflt : String(v).trim().toLowerCase() !== 'false');

/** The transports a player may use, in order: one for an explicit choice; `auto` only may hold two. */
export function transportOrder(choice: string, channel: VideoChannel, mseFallback: unknown = true): StepTransport[] {
  const c = normalizeChoice(choice) ?? 'auto';
  if (c !== 'auto') return [c];
  if (channel === 'remote' && !flag(mseFallback)) return ['webrtc'];
  return ['webrtc', 'mse'];
}

export interface PlanOptions {
  mseFallback?: unknown;
  /** local: the profile is not the viewer's own choice (the wall's default quality) - the other profile may follow */
  autoProfile?: boolean;
  /** a station: the quality is the viewer's choice and the relay path is per profile - never another profile */
  singleProfile?: boolean;
  /** remote: false where the registry says the profile does not decode over WebRTC */
  webrtcOk?: Partial<Record<Profile, boolean>> | null;
  /** what the source offers per profile (a station's descriptor); a transport not offered is dropped, never replaced */
  offered?: Partial<Record<Profile, readonly string[]>> | null;
}

/** The steps one player walks (services/video_transport.py `plan_steps`); empty = nothing may play under this choice. */
export function planSteps(choice: string, channel: VideoChannel, profile: Profile, o: PlanOptions = {}): VideoStep[] {
  const c = normalizeChoice(choice) ?? 'auto';
  const p: Profile = profile === 'main' ? 'main' : 'sub';
  const other = otherProfile(p);
  const order = transportOrder(c, channel, o.mseFallback ?? true);
  let steps: VideoStep[];
  if (channel === 'remote') {
    if (order.length === 1 && order[0] === 'mse') steps = [{ profile: p, transport: 'mse' }];
    else if (order.length === 1) steps = [{ profile: p, transport: 'webrtc' }, { profile: other, transport: 'webrtc' }];
    else steps = [{ profile: p, transport: 'webrtc' }, { profile: p, transport: 'mse' }];
    // VIDEO-SUB-FALLBACK-2402: the other profile on each transport already planned (the player switches profile only on that transport)
    if (o.autoProfile) for (const s of [...steps]) if (s.profile === p && !steps.some((x) => x.profile === other && x.transport === s.transport)) steps.push({ profile: other, transport: s.transport });
  } else if (c !== 'auto') {
    steps = [{ profile: p, transport: c }, ...(o.autoProfile ? [{ profile: other, transport: c }] : [])];
  } else {
    steps = [{ profile: p, transport: 'webrtc' }, { profile: p, transport: 'mse' }];
    if (o.autoProfile) {
      const first: StepTransport = other === 'main' ? 'mse' : 'webrtc';
      steps.push({ profile: other, transport: first }, { profile: other, transport: first === 'mse' ? 'webrtc' : 'mse' });
    }
  }
  if (o.singleProfile) steps = steps.filter((s) => s.profile === p);
  if (channel === 'remote' && o.webrtcOk) steps = steps.filter((s) => s.transport !== 'webrtc' || o.webrtcOk?.[s.profile] !== false);
  if (o.offered) steps = steps.filter((s) => (o.offered?.[s.profile] ?? []).includes(s.transport));
  return steps;
}

/** The policy derived here from the settings (the demo mode, or a server without /media/video-policy): the installation's choice
 * only - a personal choice lives on the server. */
export function localPolicy(installation: unknown, me: Me | null | undefined = session.me, personal: unknown = null): VideoPolicy {
  const { choice, source } = effectiveChoice(installation, personal);
  const channel: VideoChannel = me?.channel === 'remote' ? 'remote' : 'local';
  const r = me?.remote ?? {};
  const mseFallback = flag(r['remote.mse_fallback'], true);
  return {
    choice,
    source,
    explicit: choice !== 'auto',
    installation: normalizeChoice(installation) ?? 'auto',
    personal: normalizeChoice(personal),
    channel,
    order: transportOrder(choice, channel, mseFallback),
    remote: channel === 'remote' ? { default_profile: r['remote.default_profile'] === 'sub' ? 'sub' : 'main', mse_fallback: mseFallback } : null,
  };
}

export interface VideoStep {
  profile: Profile;
  transport: StepTransport;
}

interface RemoteVideo {
  defaultProfile: Profile;
  mseFallback: boolean;
}

/** The owner's wording (CR-008 step 6). */
export const MAIN_UNDECODABLE = tr('הזרם הראשי אינו ניתן לפענוח ב-WebRTC - ראה הגדרות ‹ וידאו');
const SUB_UNDECODABLE = tr('הזרם המשני אינו ניתן לפענוח ב-WebRTC - ראה הגדרות ‹ וידאו');

export function undecodableMessage(profile: Profile): string {
  return profile === 'main' ? MAIN_UNDECODABLE : SUB_UNDECODABLE;
}

/** The remote policy when this page came through the remote channel, otherwise null (LAN / Ingress: today's behaviour). */
export function remoteVideo(me: Me | null | undefined = session.me): RemoteVideo | null {
  if (!me || me.channel !== 'remote') return null;
  const r = me.remote ?? {};
  return {
    defaultProfile: r['remote.default_profile'] === 'sub' ? 'sub' : 'main',
    mseFallback: String(r['remote.mse_fallback'] ?? 'true') !== 'false',
  };
}

/** Owner bug 2026-10-01: the remote policy for a player whose transport choice is `transport` (the installation's
 * `media.transport_default`, or the viewer's own override). An explicit WebRTC choice never falls back to MSE, on any
 * channel: remotely it walks the other profile over WebRTC instead (as with `remote.mse_fallback` false). `auto` / `mse`
 * keep `remote.mse_fallback` as it is (VIDEO-TRANSPORT-2400: it shapes `auto` only - an explicit MSE choice plans MSE only,
 * planSteps). */
export function remoteVideoFor(transport: string | null | undefined, me: Me | null | undefined = session.me): RemoteVideo | null {
  const policy = remoteVideo(me);
  return policy && transport === 'webrtc' ? { ...policy, mseFallback: false } : policy;
}

function otherProfile(p: Profile): Profile {
  return p === 'main' ? 'sub' : 'main';
}

/** False only when the NVR's encoding says this profile will not decode over WebRTC; unknown is tried. */
function webrtcPossible(encoding: CameraEncoding | null | undefined, profile: Profile): boolean {
  return encoding?.[profile]?.webrtc !== 'no';
}

/** `main:webrtc,main:mse` - a value (not an array) so a re-rendered parent does not reconnect the player. */
export function encodeLadder(steps: VideoStep[]): string {
  return steps.map((s) => `${s.profile}:${s.transport}`).join(',');
}

export function decodeLadder(value: string): VideoStep[] {
  return value
    .split(',')
    .map((part) => part.split(':'))
    .filter(([p, t]) => (p === 'main' || p === 'sub') && (t === 'webrtc' || t === 'mse'))
    .map(([p, t]) => ({ profile: p as Profile, transport: t as StepTransport }));
}

/** What a screen hands its `sw-live-player` (`plan` + `preferred`): '' outside the remote channel (today's behaviour),
 * `none` when nothing may play under the policy (the player shows the message). `transport` is the player's `mode` (the
 * viewer's effective choice): an explicit `webrtc` leaves MSE out of the plan, an explicit `mse` WebRTC (VIDEO-TRANSPORT-2400). */
export function playerPlan(preferred: Profile, encoding?: CameraEncoding | null, transport = '', me: Me | null | undefined = session.me, autoProfile = false): { plan: string; preferred: Profile | ''; gop: string } {
  const policy = remoteVideo(me);
  if (!policy) return { plan: '', preferred: '', gop: '' };
  // VIDEO-TRANSPORT-2400: the viewer's choice decides the transports (an explicit MSE choice plans MSE only); '' reads as `auto`.
  // VIDEO-SUB-FALLBACK-2402: `autoProfile` (the wall's automatic quality) adds the other profile on the same transports.
  const steps = planSteps(transport || 'auto', 'remote', preferred, { mseFallback: policy.mseFallback, webrtcOk: webrtcOkFrom(encoding), autoProfile });
  return { plan: steps.length ? encodeLadder(steps) : 'none', preferred, gop: encodeGop(encoding) };
}

/** The registry's WebRTC verdicts per profile (false only for `webrtc: 'no'`; unknown is tried). */
function webrtcOkFrom(encoding: CameraEncoding | null | undefined): Record<Profile, boolean> {
  return { main: webrtcPossible(encoding, 'main'), sub: webrtcPossible(encoding, 'sub') };
}

/** VIDEO-TRANSPORT-2400: what a station's live view hands its player for one profile - the server's plan for it when the station read
 * carried one (`video.transport.plans`), else the same decision made here. `blocked`: the station offers no transport the choice allows
 * (the view says so; nothing else is tried). On the local channel a plan that the player's own chain-less walk of `mode` follows anyway
 * is handed over as '' (the local timings stay: the WebRTC connect bound, the MSE fallback of `auto`). */
export function stationPlayer(choice: TransportChoice, profile: Profile, offered: Partial<Record<Profile, readonly string[]>> | null, serverPlan?: string | null, me: Me | null | undefined = session.me): { mode: TransportChoice; plan: string; blocked: boolean } {
  const channel: VideoChannel = me?.channel === 'remote' ? 'remote' : 'local';
  const mseFallback = me?.remote?.['remote.mse_fallback'];
  const steps = serverPlan === 'none' ? [] : serverPlan ? decodeLadder(serverPlan) : planSteps(choice, channel, profile, { mseFallback, singleProfile: true, offered });
  if (!steps.length) return { mode: choice, plan: 'none', blocked: true };
  // one transport left: the player plays exactly that one (its `mode` keeps every step honest too)
  const kinds = [...new Set(steps.map((s) => s.transport))];
  const mode: TransportChoice = kinds.length === 1 ? kinds[0] : choice;
  const natural = encodeLadder(planSteps(mode, 'local', profile, { singleProfile: true }));
  if (channel === 'local' && encodeLadder(steps) === natural) return { mode, plan: '', blocked: false };
  return { mode, plan: encodeLadder(steps), blocked: false };
}

/** Smart codec (H.264+ / H.265+) stretches the GOP dynamically: the longest first-frame wait. */
const SMART_CODEC_GOP_MS = 20000;

/** The key-frame interval of a stream in ms when the NVR reported it (GovLength frames at the stream's frame rate, 25
 * when it runs at the camera's full rate), for the player's first-frame watch; 0 = unknown. */
function gopMs(encoding: CameraEncoding | null | undefined, profile: Profile): number {
  const e = encoding?.[profile];
  if (!e) return 0;
  if (e.smart_codec) return SMART_CODEC_GOP_MS;
  if (!e.gov_length || e.gov_length <= 0) return 0;
  return Math.round((e.gov_length / (e.fps && e.fps > 0 ? e.fps : 25)) * 1000);
}

/** `main:2000,sub:2500` - a value, like the plan, so a re-rendered parent does not reconnect the player. */
export function encodeGop(encoding: CameraEncoding | null | undefined): string {
  return (['main', 'sub'] as Profile[])
    .map((p) => [p, gopMs(encoding, p)] as const)
    .filter(([, ms]) => ms > 0)
    .map(([p, ms]) => `${p}:${ms}`)
    .join(',');
}

/**
 * 0.1.148 fix (owner, the 'oliel' wall: two panoramic cameras stuck on "WebRTC התחבר אך הדפדפן לא מפענח את הזרם הזה"
 * while the camera page played their main stream over WebRTC) - the LAN / Ingress fallback chain of a live camera
 * player (no remote plan). The steps are walked in order; a later step with the OTHER profile is taken only after a
 * step proved the stream undecodable (connected, nothing decoded) - never after a mere connection failure:
 *  - `webrtc` (a transport choice, never overridden): the profile over WebRTC; with `autoProfile` then the other profile
 *    over WebRTC;
 *  - `mse` (never overridden): the profile over MSE; with `autoProfile` then the other profile over MSE;
 *  - `auto`: the profile over WebRTC, then over MSE; with `autoProfile` then the other profile on the transport the lab
 *    found works for it first (main: MSE, sub: WebRTC), then the remaining one.
 * `autoProfile` is set only where the profile is not the viewer's own choice (the wall's "ברירת מחדל" quality).
 */
export function lanLadder(profile: Profile, mode: 'auto' | 'webrtc' | 'mse', autoProfile: boolean): VideoStep[] {
  return planSteps(mode, 'local', profile, { autoProfile }); // VIDEO-TRANSPORT-2400: the one expansion of the policy
}

export function sameStep(a: VideoStep | null | undefined, b: VideoStep | null | undefined): boolean {
  return !!a && !!b && a.profile === b.profile && a.transport === b.transport;
}

/** The remembered step first (when the chain allows it at all), the rest in their own order. */
export function orderLadder(steps: VideoStep[], remembered: VideoStep | null): VideoStep[] {
  if (!remembered || !steps.some((s) => sameStep(s, remembered))) return steps;
  return [remembered, ...steps.filter((s) => !sameStep(s, remembered))];
}

/** Per camera (and the profile + transport it was asked for): the step that last played when it was not the first of
 * the chain. A per-browser convenience (localStorage); it expires after a day so a camera whose first step was fixed
 * returns to it, and a remembered step that fails is forgotten on the spot. */
export const LIVE_WORKS_KEY = 'sw.live.works';
export const LIVE_WORKS_TTL_MS = 24 * 3600 * 1000;
type WorksStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function localStore(): WorksStore | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readWorks(store: WorksStore | null): Record<string, { step: string; at: number }> {
  try {
    const v = JSON.parse(store?.getItem(LIVE_WORKS_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

const worksKey = (cameraId: string, profile: Profile, mode: string) => `${cameraId}|${profile}|${mode}`;

export function rememberedStep(cameraId: string, profile: Profile, mode: string, now = Date.now(), store: WorksStore | null = localStore()): VideoStep | null {
  const hit = readWorks(store)[worksKey(cameraId, profile, mode)];
  if (!hit || typeof hit.at !== 'number' || now - hit.at > LIVE_WORKS_TTL_MS) return null;
  return decodeLadder(String(hit.step))[0] ?? null;
}

/** Remembers `step` (null forgets the camera's entry). */
export function rememberStep(cameraId: string, profile: Profile, mode: string, step: VideoStep | null, now = Date.now(), store: WorksStore | null = localStore()): void {
  if (!store) return;
  const all = readWorks(store);
  const key = worksKey(cameraId, profile, mode);
  if (step) all[key] = { step: encodeLadder([step]), at: now };
  else if (key in all) delete all[key];
  else return;
  try {
    if (Object.keys(all).length) store.setItem(LIVE_WORKS_KEY, JSON.stringify(all));
    else store.removeItem(LIVE_WORKS_KEY);
  } catch {
    /* private mode / quota: the chain simply starts from its first step next time */
  }
}

/**
 * Owner decision 2026-10-05 (WebRTC first, MSE only when WebRTC cannot be used): a WebRTC step of an `auto` player that
 * never connected (no ICE connection, no bytes within the connect bound - UDP to go2rtc blocked, the Ingress / Cloudflare
 * path) says something about the NETWORK, not about one camera. It is remembered for this browser tab (sessionStorage)
 * for WEBRTC_DOWN_TTL_MS: every `auto` player opened meanwhile starts on MSE at once (no 5 s wait per tile, no flicker
 * loop), and WebRTC is probed again once the memory expires or the tab is reopened. A stream that CONNECTED but did not
 * decode is a per-camera fact and keeps the 24 h per-camera memory above. Never consulted by `webrtc` / `mse` players.
 */
export const WEBRTC_DOWN_KEY = 'sw.live.webrtc_down';
export const WEBRTC_DOWN_TTL_MS = 10 * 60 * 1000;

function sessionStore(): WorksStore | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** True while this tab remembers that WebRTC could not connect (within the TTL). */
export function webrtcUnreachable(now = Date.now(), store: WorksStore | null = sessionStore()): boolean {
  try {
    const at = Number(store?.getItem(WEBRTC_DOWN_KEY) ?? 0);
    return at > 0 && now - at <= WEBRTC_DOWN_TTL_MS;
  } catch {
    return false;
  }
}

/** CAMWALL-SCALE-2590 review 08.12: a WebRTC stream that played in this tab within WEBRTC_WORKED_MS - one tile that misses its ICE bound
 * (a busy recorder, a slow candidate) while another tile of the page plays WebRTC is not "WebRTC unreachable from here", and must not
 * send every other `auto` tile of the tab to MSE. */
export const WEBRTC_WORKED_MS = 2 * 60 * 1000;
let webrtcWorkedAt = 0;

/** A WebRTC stream plays in this tab (any channel, any tile). */
export function noteWebrtcWorked(now = Date.now()): void {
  webrtcWorkedAt = now;
}

/** Remembers (or with `down` false forgets) that WebRTC could not connect from this tab - not while a WebRTC stream played here lately. */
export function noteWebrtcUnreachable(down = true, now = Date.now(), store: WorksStore | null = sessionStore()): void {
  if (down && webrtcWorkedAt > 0 && now - webrtcWorkedAt <= WEBRTC_WORKED_MS) return;
  try {
    if (down) store?.setItem(WEBRTC_DOWN_KEY, String(now));
    else store?.removeItem(WEBRTC_DOWN_KEY);
  } catch {
    /* private mode / quota: the next player probes WebRTC again, which is only slower */
  }
}

/**
 * WEBRTC-REACH-2590 (field case 08.12: a site reached through a Cloudflare tunnel, go2rtc offering no candidate a viewer outside can
 * reach - ICE stays "checking"): the remote plan (CR-008 D7) gave a WebRTC step its full first-frame cap (30 s) before its MSE step,
 * and every new player waited again. An `auto` player now gives ICE a short bound on BOTH channels whenever an MSE step can follow:
 * WEBRTC_CONNECT_REMOTE_MS on the remote plan (a mobile link needs a little longer than the LAN), the player's own LAN bound outside a
 * plan. A miss is remembered for the tab (`noteWebrtcUnreachable`, the same memory as the LAN) and an `auto` remote plan then starts on
 * its MSE step (`planMseFirst`). An explicit `webrtc` / `mse` choice never falls back (owner 2026-11-04) and gets no bound (0).
 */
export const WEBRTC_CONNECT_REMOTE_MS = 8000;

/** The ICE connect bound (ms) of a WebRTC attempt: 0 = none (the attempt keeps its first-frame cap). `later` = the plan's steps after
 * the current one (a remote plan bounds ICE only when one of them is MSE); `localMs` = the LAN / Ingress bound of the player. */
export function webrtcConnectBound(mode: string, laddered: boolean, later: VideoStep[], localMs: number): number {
  if (mode !== 'auto') return 0;
  if (!laddered) return localMs;
  return later.some((s) => s.transport === 'mse') ? WEBRTC_CONNECT_REMOTE_MS : 0;
}

/** The index of the first MSE step after `from` (-1: none) - where a plan goes once a WebRTC step's ICE never connected (every
 * WebRTC step of the plan would wait for the same network). */
export function nextMseIndex(steps: VideoStep[], from: number): number {
  return steps.findIndex((s, i) => i > from && s.transport === 'mse');
}

/** Does an `auto` remote plan start on its MSE step because this tab remembers WebRTC as unreachable? Only when the plan starts on
 * WebRTC and holds an MSE step (with `remote.mse_fallback` off there is none: the plan stays as the server built it). */
export function planMseFirst(mode: string, steps: VideoStep[], webrtcDown: boolean): boolean {
  return mode === 'auto' && webrtcDown && steps[0]?.transport === 'webrtc' && steps.some((s) => s.transport === 'mse');
}

/**
 * NMC-VIDEO-2632 (field case 12.12): go2rtc answers a WebRTC offer only after it started the camera's stream (an ffmpeg source connects
 * to the recorder first: 2.4 s median, p90 3.4 s, max 7.2 s at NMC). The ICE bound used to run from before the offer, so the slow answer
 * ate it and ICE often had 1-2 s left - a site where WebRTC works ended on MSE ("עבר לחלופה") 90 times a day. The wait for the answer
 * has its own bound now (the installation setting `media.webrtc_answer_s`, 10 s by default, 3..30 like the server), reported as
 * `answer_timeout`, and the ICE bound and the first-frame cap run from the moment the answer arrived. A WebRTC attempt therefore decides
 * within answer bound + ICE bound (+ the first-frame cap once connected) - bounded, never open-ended.
 */
export const WEBRTC_ANSWER_MS = 10000;
const WEBRTC_ANSWER_MIN_S = 3;
const WEBRTC_ANSWER_MAX_S = 30;

/** The answer bound (ms) from the installation setting `media.webrtc_answer_s` (seconds); anything unreadable is the default. */
export function webrtcAnswerMs(raw: unknown): number {
  const s = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  if (!Number.isFinite(s)) return WEBRTC_ANSWER_MS;
  return Math.round(Math.min(WEBRTC_ANSWER_MAX_S, Math.max(WEBRTC_ANSWER_MIN_S, s)) * 1000);
}

type ConnectVerdict = '' | 'answer_timeout' | 'ice_timeout';

/** One look at a WebRTC attempt's connect clock (performance.now() values; `answerAt` 0 = no answer yet; `connectMs` 0 = no ICE bound;
 * `reached` = a byte arrived or the peer connection reported `connected`): `answer_timeout` when the video server did not answer within
 * `answerMs` of the offer, `ice_timeout` when it answered but ICE reached nothing within `connectMs` of the answer, '' otherwise. */
export function connectVerdict(c: { offerAt: number; answerAt: number; now: number; answerMs: number; connectMs: number; reached: boolean }): ConnectVerdict {
  if (c.reached) return '';
  if (!(c.answerAt > 0)) return c.now - c.offerAt >= c.answerMs ? 'answer_timeout' : '';
  return c.connectMs > 0 && c.now - c.answerAt >= c.connectMs ? 'ice_timeout' : '';
}

/** Why an MSE socket replaces WebRTC, for the live session's audit rows (the socket's `transport_fallback`; routers/media.py):
 * `ice_timeout` - this player's WebRTC attempt reached no ICE connection within its bound; `ice_remembered` - it started on MSE because
 * the tab remembers such a miss; `answer_timeout` (NMC-VIDEO-2632) - the video server did not answer this player's offer within the
 * answer bound (slow to start the stream: not a network fact, so never the tab memory); '' - anything else (an explicit MSE choice, a
 * decode failure, a WebRTC socket). */
export type TransportFallback = '' | 'ice_timeout' | 'ice_remembered' | 'answer_timeout';

export function transportFallbackReason(transport: StepTransport, iceMissed: boolean, onMemory: boolean, answerMissed = false): TransportFallback {
  if (transport !== 'mse') return '';
  if (answerMissed) return 'answer_timeout';
  if (iceMissed) return 'ice_timeout';
  return onMemory ? 'ice_remembered' : '';
}

/** The chain with its first MSE step moved to the front (what an `auto` player walks while WebRTC is known unreachable);
 * a chain without an MSE step (WebRTC only) is returned as it is. */
export function mseFirst(steps: VideoStep[]): VideoStep[] {
  return orderLadder(steps, steps.find((s) => s.transport === 'mse') ?? null);
}

/**
 * VIDEO-TRANSPORT-2400 (lab audit finding 5): the frozen-MSE watch of a live player. Sampled every FREEZE_POLL_MS while an MSE stream
 * plays: progress is the playhead moving (or, while the element is paused - autoplay refused -, the buffer growing). No progress for
 * FREEZE_AFTER_MS = frozen: the player reconnects the same step (any choice); only `auto` moves on to WebRTC after
 * FREEZE_FALLBACK_AFTER freezes in a row. A hidden tab is never judged (its sample restarts).
 */
export const FREEZE_POLL_MS = 2000;
export const FREEZE_AFTER_MS = 8000;
export const FREEZE_FALLBACK_AFTER = 2;
const FREEZE_EPS_S = 0.05;

export interface FreezeMark {
  t: number;
  end: number;
  at: number;
}

export function freezeStep(prev: FreezeMark | null, cur: { t: number; end: number; now: number; paused: boolean; hidden?: boolean }, afterMs = FREEZE_AFTER_MS): { frozen: boolean; mark: FreezeMark | null } {
  if (cur.hidden) return { frozen: false, mark: null };
  const fresh: FreezeMark = { t: cur.t, end: cur.end, at: cur.now };
  if (!prev) return { frozen: false, mark: fresh };
  const moved = cur.paused ? cur.end > prev.end + FREEZE_EPS_S : cur.t > prev.t + FREEZE_EPS_S;
  if (moved) return { frozen: false, mark: fresh };
  return { frozen: cur.now - prev.at >= afterMs, mark: prev };
}

/** Where an automatic retry starts (VIDEO-TRANSPORT-2400): the step that played last when it is still allowed, else the first. */
export function retryIndex(steps: VideoStep[], lastGood: VideoStep | null): number {
  const i = lastGood ? steps.findIndex((s) => sameStep(s, lastGood)) : -1;
  return i >= 0 ? i : 0;
}

/** The step an `auto` player moves to after repeated MSE freezes: WebRTC of the same profile when the ladder holds it. */
export function freezeFallback(steps: VideoStep[], current: VideoStep | null, mode: string): VideoStep | null {
  if (mode !== 'auto' || !current || current.transport !== 'mse') return null;
  return steps.find((s) => s.profile === current.profile && s.transport === 'webrtc') ?? null;
}

/**
 * VIDEO-SUB-FALLBACK-2402 (owner round 20, Q3 = a): a tile whose quality is AUTOMATIC (`autoProfile`: the wall's default quality) whose
 * SUB stream gives no media (no fragment / no byte in the first-frame bound), never connects, or is refused by go2rtc moves to the MAIN
 * stream on the SAME transport - never MSE <-> WebRTC because of it (the 2.40.0 transport policy stays absolute; under `auto` a WebRTC
 * connect failure still tries the sub stream over MSE first, as the policy's own order says). An explicit quality never switches: the
 * tile says the stream does not arrive. The fallback is remembered per camera for this browser tab (sessionStorage) for SUB_DOWN_TTL_MS:
 * meanwhile the tile opens main directly (no sub attempt on every reconnect); after it the sub stream is tried again. 10 minutes - the
 * same rhythm as the tab's "WebRTC unreachable" memory: a sub stream the NVR fixes is back within one wall session, and a dead one
 * costs one failed attempt per camera per 10 minutes.
 */
export const SUB_DOWN_KEY = 'sw.live.sub_down';
export const SUB_DOWN_TTL_MS = 10 * 60 * 1000;
export type SubFallbackReason = 'sub_no_media' | 'sub_connect' | 'sub_error' | 'sub_remembered';

function readSubDown(store: WorksStore | null): Record<string, number> {
  try {
    const v = JSON.parse(store?.getItem(SUB_DOWN_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** True while this tab remembers the camera's sub stream as giving nothing (within the TTL). */
export function subDown(cameraId: string, now = Date.now(), store: WorksStore | null = sessionStore()): boolean {
  const at = Number(readSubDown(store)[cameraId] ?? 0);
  return at > 0 && now - at <= SUB_DOWN_TTL_MS;
}

/** Remembers (or with `down` false forgets) that the camera's sub stream gave nothing. */
export function noteSubDown(cameraId: string, down = true, now = Date.now(), store: WorksStore | null = sessionStore()): void {
  if (!store || !cameraId) return;
  const all = readSubDown(store);
  if (down) all[cameraId] = now;
  else if (cameraId in all) delete all[cameraId];
  else return;
  for (const [k, at] of Object.entries(all)) if (now - Number(at) > SUB_DOWN_TTL_MS) delete all[k];
  try {
    if (Object.keys(all).length) store.setItem(SUB_DOWN_KEY, JSON.stringify(all));
    else store.removeItem(SUB_DOWN_KEY);
  } catch {
    /* private mode / quota: the next player tries the sub stream again, which is only slower */
  }
}

/**
 * MAIN-REFUSED-SUB-2840: a recorder gives only so many main streams at once and refuses the rest while those are open. Such a camera is
 * remembered for this browser tab, so a wall drawn again opens its sub stream directly instead of being refused first. 5 minutes: the limit
 * is about what is open now, so the main stream is asked for again soon. A picture that plays is never interrupted to try.
 * MAIN-UNAVAILABLE-2870: what the server said is remembered with it, since the tile says one of two sentences.
 */
export const MAIN_REFUSED_KEY = 'sw.live.main_refused';
export const MAIN_REFUSED_TTL_MS = 5 * 60 * 1000;
export type MainRefusedReason = 'main_refused' | 'main_remembered';

/** The relay's codes for a refused main stream: the recorder's limit, or a camera that may have no main stream at all. */
export type MainRefusal = 'recorder_refused' | 'main_unavailable';
export const isMainRefusal = (code: unknown): code is MainRefusal => code === 'recorder_refused' || code === 'main_unavailable';

function readMainRefused(store: WorksStore | null): Record<string, { at: number; code: MainRefusal }> {
  try {
    const v = JSON.parse(store?.getItem(MAIN_REFUSED_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** What the recorder's refusal of the camera's main stream was, while this tab remembers it; '' when there is none. */
export function mainRefused(cameraId: string, now = Date.now(), store: WorksStore | null = sessionStore()): MainRefusal | '' {
  const r = readMainRefused(store)[cameraId];
  return r && r.at > 0 && now - r.at <= MAIN_REFUSED_TTL_MS && isMainRefusal(r.code) ? r.code : '';
}

/** How long that refusal is still remembered, in ms; 0 when it is not (LIMIT-TAG-ENDS-2870: the sentence about the limit is shown only as long). */
export function mainRefusedLeft(cameraId: string, now = Date.now(), store: WorksStore | null = sessionStore()): number {
  return mainRefused(cameraId, now, store) ? readMainRefused(store)[cameraId].at + MAIN_REFUSED_TTL_MS - now : 0;
}

/** Remembers that the recorder refused the camera's main stream (expired cameras leave the memory). */
export function noteMainRefused(cameraId: string, code: MainRefusal, now = Date.now(), store: WorksStore | null = sessionStore()): void {
  if (!store || !cameraId) return;
  const all = readMainRefused(store);
  all[cameraId] = { at: now, code };
  for (const [k, r] of Object.entries(all)) if (!(now - Number(r?.at) <= MAIN_REFUSED_TTL_MS)) delete all[k];
  try {
    store.setItem(MAIN_REFUSED_KEY, JSON.stringify(all));
  } catch {
    /* private mode / quota: the next player asks for the main stream again, which is only slower */
  }
}

/** The main step on the failing sub step's own transport (null: none in the ladder, or the step is not a sub step). */
export function subFallbackStep(steps: VideoStep[], current: VideoStep | null | undefined): VideoStep | null {
  if (!current || current.profile !== 'sub') return null;
  return steps.find((s) => s.profile === 'main' && s.transport === current.transport) ?? null;
}

/** The ladder with its main steps first (the remembered fallback), each profile keeping the policy's transport order. */
export function mainFirst(steps: VideoStep[]): VideoStep[] {
  return [...steps.filter((s) => s.profile === 'main'), ...steps.filter((s) => s.profile !== 'main')];
}

/** The player badge: `main·WebRTC`, `sub·WebRTC`, `main·MSE`. */
export function badgeLabel(step: VideoStep): string {
  return `${step.profile}·${step.transport === 'webrtc' ? 'WebRTC' : 'MSE'}`;
}

/**
 * WALL-PERF-2640 (measured 12-13.12 on a 31-tile sub wall, 704x576 H.264 25 fps, key frame every 2 s): a browser that cannot keep up
 * with the pictures it receives does not slow down gracefully over WebRTC. Chrome's hardware-decoder adapter drops its whole queue once
 * 8 frames wait and then refuses every frame until the next key frame; a camera behind go2rtc does not answer a key frame request, so
 * the tile shows a burst of a few frames every 2-4 s: every frame RECEIVED (25 a second, no packet lost), 2-5 a second decoded, 3-4 key
 * frame requests (PLI) a second. One tile alone on the same PC decoded all 25 with no request. That signature - frames arrive, fewer
 * than DECODE_STARVED_RATIO of them are decoded, the browser keeps asking for key frames, nothing was lost on the way - is the viewing
 * device out of decoding capacity, not the camera, the network or the video server; `decodeHealth` reads it from two samples of the
 * inbound video RTP counters. A sample with packet loss is never judged here (a lossy network also asks for key frames).
 */
export const DECODE_HEALTH_POLL_MS = 5000;
/** Starved samples in a row before the player says so (15 s: past any start-up burst, several key frame periods). */
export const DECODE_STARVED_AFTER = 3;
// under 70 % decoded with a key frame request every 3 s or more often: the mild case measured too (31 tiles behind a rounded clip:
// 13-15 of 25 decoded, 0.6-0.9 requests a second); a healthy stream asks for none
const DECODE_STARVED_RATIO = 0.7;
const DECODE_MIN_RX_FPS = 5;
const DECODE_MIN_PLI_PER_S = 0.3;
const DECODE_MIN_SPAN_MS = 2000;

export interface RtpMark {
  /** inbound-rtp `framesReceived`, `framesDecoded`, `pliCount`, `packetsLost`, `nackCount` (cumulative) and the sample's time (performance.now()) */
  received: number;
  decoded: number;
  pli: number;
  lost: number;
  nack?: number;
  at: number;
}

/** `loss` = packets were lost (or asked for again) in the window: a network matter, and the window after it is not judged either. */
export type DecodeHealth = 'ok' | 'starved' | 'unknown' | 'loss';

export function decodeHealth(prev: RtpMark | null, cur: RtpMark): DecodeHealth {
  if (!prev) return 'unknown';
  const span = cur.at - prev.at;
  const received = cur.received - prev.received;
  const decoded = cur.decoded - prev.decoded;
  const pli = cur.pli - prev.pli;
  // a restarted counter (another peer connection), a short span: not judged
  if (span < DECODE_MIN_SPAN_MS || received < 0 || decoded < 0 || pli < 0) return 'unknown';
  // loss on the way also asks for key frames. `packetsLost` may go DOWN when late packets arrive after all: any change is loss, and so
  // is a retransmission request (NACK)
  if (cur.lost !== prev.lost || (cur.nack ?? 0) !== (prev.nack ?? 0)) return 'loss';
  const s = span / 1000;
  if (received / s < DECODE_MIN_RX_FPS) return 'unknown'; // a stream that barely arrives
  return decoded < received * DECODE_STARVED_RATIO && pli / s >= DECODE_MIN_PLI_PER_S ? 'starved' : 'ok';
}

/** The share of the received frames that were decoded between two samples (0-1), for the screen that weighs a shortage; null = unknown. */
export function decodedShare(prev: RtpMark | null, cur: RtpMark): number | null {
  if (!prev) return null;
  const received = cur.received - prev.received;
  const decoded = cur.decoded - prev.decoded;
  return received > 0 && decoded >= 0 ? Math.min(1, decoded / received) : null;
}

/**
 * WALL-PERF-2640 review (M4): the player speaks after DECODE_STARVED_AFTER starved samples IN A ROW. Any other sample - healthy, not
 * judged, lossy - starts the count again, and the sample right after a lossy one is not counted whatever it says (the decoder is still
 * waiting for the key frame the loss cost it). `say` = this sample completed the row; the count starts again.
 */
export interface DecodeStreak {
  n: number;
  /** the previous sample had loss */
  hold: boolean;
}
export const NO_STREAK: DecodeStreak = { n: 0, hold: false };
export function streakStep(prev: DecodeStreak, health: DecodeHealth, after = DECODE_STARVED_AFTER): { streak: DecodeStreak; say: boolean } {
  if (health === 'loss') return { streak: { n: 0, hold: true }, say: false };
  if (prev.hold || health !== 'starved') return { streak: NO_STREAK, say: false };
  const n = prev.n + 1;
  return n >= after ? { streak: NO_STREAK, say: true } : { streak: { n, hold: false }, say: false };
}

/**
 * KIOSK-WALL-2641: what one connection has seen so far, for a display that turns its page before the player has said anything (the row
 * above takes 20 s of playing). `run` = the starved samples in a row up to now, counted on past the third, by the same rules (a
 * lossy sample starts again and spoils the one after it); `judged` = at least one sample had an earlier one to be compared with.
 */
export interface DecodeSeen {
  judged: boolean;
  run: number;
  share: number | null;
  hold: boolean;
}
/** KIOSK-WALL-2641: what a player that plays has seen so far of its connection: the starved samples in a row up to now, and the last share;
 * `from` = when it began to play, `at` = its last judged sample (null: none yet). */
export interface TurnSeen {
  run: number;
  share: number | null;
  from: number;
  at: number | null;
}
export const NOT_SEEN: DecodeSeen = { judged: false, run: 0, share: null, hold: false };
export function seenStep(prev: DecodeSeen, health: DecodeHealth, share: number | null): DecodeSeen {
  const judged = prev.judged || health !== 'unknown' || share != null;
  return { judged, run: health === 'starved' && !prev.hold ? prev.run + 1 : 0, share: share ?? prev.share, hold: health === 'loss' };
}

/**
 * WALL-PERF-2640 review (H3, M5): the MSE face of the same shortage, read from the picture itself every DECODE_HEALTH_POLL_MS -
 * `video.getVideoPlaybackQuality()` and the playhead against its buffer. The measure is the part of real time's pictures that
 * reached the screen: (frames not dropped / frames) x (media seconds PLAYED / seconds passed; our own jumps to the live edge are not
 * playing). Under DECODE_STARVED_RATIO - the same line as WebRTC - is `starved`. Measured on the real 31-tile wall, forced MSE, the
 * built app (13.12): 48 % dropped and the playhead at 0.44 of real time = 2 pictures a second; in the plain step 30 % dropped at
 * 0.73 = 11 a second.
 * A slow playhead counts only with data in hand: at least MSE_MIN_AHEAD_S ahead of it IN THE SAME BUFFERED RANGE when the window
 * began, and it never ran dry in the window (`dry`: the player saw less than MSE_DRY_S ahead, at a `waiting` event or on a poll).
 * So a network stall is not judged, a stall then a burst is not (dry, then a jump: that window is not judged at all - a seek
 * discards frames on its own - and afterwards the playhead runs at real time), and a hole in the buffered ranges (a camera
 * timestamp jump) is not (nothing ahead in the same range, M5). Dropped frames need no such proof: a frame can only be dropped
 * when it was there. Edge jumps are only this: seconds that were not played. A hidden tab and a paused picture are never judged.
 */
export interface MseMark {
  /** getVideoPlaybackQuality(): totalVideoFrames, droppedVideoFrames (cumulative; absent in a browser without it) */
  total?: number;
  dropped?: number;
  /** the playhead (s) and the data ahead of it inside the buffered range that holds it (s; 0 when it is in no range) */
  t: number;
  ahead: number;
  /** our own jumps to the live edge so far: how many, and the seconds they skipped (cumulative) */
  jumps: number;
  jumped: number;
  /** the times the playhead was seen out of data so far (cumulative) */
  dry?: number;
  at: number;
  hidden?: boolean;
  paused?: boolean;
}
const MSE_MIN_FRAMES = 10;
const MSE_MIN_AHEAD_S = 0.3;
export const MSE_DRY_S = 0.25;
const MSE_SLOW_RATE = 0.75;
const MSE_FREEZE_AHEAD_S = 1;

/** the two factors of a window: the part of the frames that was shown (1 when the browser does not say) and the playing rate (0-1) */
function mseParts(prev: MseMark, cur: MseMark): { shown: number; rate: number } | null {
  const span = (cur.at - prev.at) / 1000;
  if (span * 1000 < DECODE_MIN_SPAN_MS || cur.jumps < prev.jumps || cur.t < prev.t) return null; // a short span, another stream, a seek backwards
  const played = cur.t - prev.t - (cur.jumped - prev.jumped);
  const total = cur.total != null && prev.total != null ? cur.total - prev.total : -1;
  const dropped = cur.dropped != null && prev.dropped != null ? cur.dropped - prev.dropped : -1;
  const shown = total >= MSE_MIN_FRAMES && dropped >= 0 ? Math.max(0, 1 - dropped / total) : 1;
  return { shown, rate: Math.max(0, Math.min(1, played / span)) };
}

export function mseHealth(prev: MseMark | null, cur: MseMark): DecodeHealth {
  if (!prev || cur.hidden || prev.hidden || cur.paused) return 'unknown';
  const parts = mseParts(prev, cur);
  if (!parts) return 'unknown';
  const dry = (cur.dry ?? 0) !== (prev.dry ?? 0);
  const healthy = parts.rate >= MSE_SLOW_RATE && parts.shown >= DECODE_STARVED_RATIO;
  // out of data and then thrown forward: the network's burst, and the seek's own discarded frames - not judged
  if (dry && cur.jumps > prev.jumps) return healthy ? 'ok' : 'unknown';
  const inHand = !dry && prev.ahead >= MSE_MIN_AHEAD_S;
  if (parts.shown * (inHand ? parts.rate : 1) < DECODE_STARVED_RATIO) return 'starved';
  return !inHand && parts.rate < MSE_SLOW_RATE ? 'unknown' : 'ok'; // slow while waiting for data: the stream's matter
}

/** The part of real time's pictures that reached the screen between two samples (0-1), for the screen that weighs a shortage. */
export function mseShare(prev: MseMark | null, cur: MseMark): number | null {
  const parts = prev ? mseParts(prev, cur) : null;
  return parts ? parts.shown * parts.rate : null;
}

/** The data ahead of the playhead inside the buffered range that holds it (s); 0 when the playhead is in no range (M5: a gap). */
export function aheadInRange(ranges: readonly (readonly [number, number])[], t: number): number {
  for (const [start, end] of ranges) if (start <= t + 0.05 && t <= end) return Math.max(0, end - t);
  return 0;
}

/**
 * The frozen-MSE watch's part (VIDEO-TRANSPORT-2400 reconnects a frozen stream after FREEZE_AFTER_MS, before a row of quality samples
 * can fill): a freeze is the device's only when the data ahead of the still playhead, in its own buffered range, grew on at least
 * MSE_FREEZE_GROWS polls in a row of the freeze and is at least MSE_FREEZE_AHEAD_S. A freeze with no new data, or with the new data
 * behind a gap, is the stream's (it reconnects, as before).
 */
const MSE_FREEZE_GROWS = 3;
export function mseFreezeStarved(grows: number, ahead: number): boolean {
  return grows >= MSE_FREEZE_GROWS && ahead >= MSE_FREEZE_AHEAD_S;
}
