/**
 * The fake browser media stack of the live-player specs (no backend, no go2rtc): installed with `page.addInitScript`.
 *  - a live relay socket (`/media/live/<camera>/ws?profile=`) that records what the player asked for (`webrtc/offer` or
 *    `mse`) in `window.__liveSockets` (with the time each was opened and negotiated, performance.now());
 *  - an RTCPeerConnection whose outcome per profile is set by the test through `window.__rtc`:
 *      ok        connects and delivers a canvas stream (a real <video> "playing" event)
 *      fail      never connects (ICE `failed` after 60 ms - what Chrome reports once its own ICE timeout passes)
 *      hang      never changes state and never delivers a byte (UDP to go2rtc blocked: the Ingress / Cloudflare path
 *                before the browser's own ICE timeout) - the player's connect bound must decide
 *      nodecode  connects, bytes arrive, no frame ever decodes
 *      still     as ok, but the picture is one unchanging grey (SKIN-QA-FOLLOWUP-2404: pixel baselines of a playing tile)
 *      hevc      H265-FIRST-2640: a socket opened with `h265=1` gets an H.265 answer, and frames arrive (bytes, framesReceived)
 *                that never decode (a device that said it decodes H.265 and does not); with `h265=0` the server's H.264 safety
 *                net, which plays as `ok`; either way the socket carries the server's `arx/stream` frame (native / transcode)
 *      refused   MAIN-REFUSED-SUB-2840: the relay answers the player's request (either transport) with `recorder_refused`
 *      nomain    MAIN-UNAVAILABLE-2870: the same with `main_unavailable`
 *      broken    the same with `upstream_error` (any other go2rtc failure)
 *  - NMC-VIDEO-2632: `window.__answerDelay` (ms, default 20; negative = go2rtc never answers the offer) and `window.__iceDelay` (ms from
 *    the answer to `connected`, default 60) - go2rtc starting the camera's stream before it answers, then ICE; every socket entry
 *    records the `transport_fallback` it was opened with (`fallback`).
 * Shared by evidence-webrtc-only.spec.ts (owner bug 2026-10-01) and evidence-webrtc-first.spec.ts (owner decision 2026-10-05).
 * What it does not prove: real go2rtc media.
 */
export type RtcMode = 'ok' | 'fail' | 'hang' | 'nodecode' | 'still' | 'hevc' | 'refused' | 'nomain' | 'broken';

export interface LiveSocketEntry {
  profile: string;
  camera: string;
  kind: string;
  /** performance.now() when the socket was opened */
  at: number;
  /** performance.now() when the player sent its offer / MSE request (0 until then) */
  negotiatedAt: number;
  /** NMC-VIDEO-2632: the socket's `transport_fallback` query ('' when none) */
  fallback: string;
  /** H265-FIRST-2640: the socket's `h265` query ('' when none) */
  h265: string;
  /** MAIN-REFUSED-SUB-2840: the socket's `fallback` query ('' when none) */
  why: string;
}

export const FAKE_MEDIA = () => {
  const w = window as unknown as Record<string, unknown>;
  w.__liveSockets = [] as { profile: string; camera: string; kind: string; at: number; negotiatedAt: number; fallback: string; h265: string; why: string }[];
  const delayOf = (key: string, fallback: number) => (typeof w[key] === 'number' ? (w[key] as number) : fallback);
  const modeOf = (profile: string) => ((w.__rtc as Record<string, string>) ?? {})[profile] ?? 'ok';
  const RealWS = window.WebSocket;
  class FakeLive {
    url: string;
    readyState = 0;
    binaryType = 'blob';
    entry: { profile: string; camera: string; kind: string; at: number; negotiatedAt: number; fallback: string; h265: string; why: string };
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onclose: ((e: CloseEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    constructor(url: string) {
      this.url = url;
      const u = new URL(url);
      const profile = u.searchParams.get('profile') || 'sub';
      this.entry = { profile, camera: (/\/media\/live\/([^/]+)\/ws/.exec(u.pathname) ?? [])[1] ?? '', kind: '', at: performance.now(), negotiatedAt: 0, fallback: u.searchParams.get('transport_fallback') ?? '', h265: u.searchParams.get('h265') ?? '', why: u.searchParams.get('fallback') ?? '' };
      (w.__liveSockets as unknown[]).push(this.entry);
      w.__lastProfile = profile;
      w.__lastH265 = this.entry.h265;
      setTimeout(() => {
        this.readyState = 1;
        this.onopen?.(new Event('open'));
        // H265-FIRST-2640 review F1: the server's `arx/stream` frame of an H.265 camera - the stream as it is (h265=1), or the
        // transcoded H.264 safety net (h265=0) the fallback tag and "נסה H.265" sit on
        if (modeOf(profile) === 'hevc' && (this.entry.h265 === '1' || this.entry.h265 === '0')) {
          const native = this.entry.h265 === '1';
          this.reply({ type: 'arx/stream', value: native ? { requested: profile, profile, kind: 'native', variant: '', codec: 'h265' } : { requested: profile, profile, kind: 'transcode', variant: 'h264', codec: 'h264', message: 'הדפדפן לא תומך בקידוד H.265 של המצלמה; מוצג זרם חלופי (המרה ל-H.264)' } }, 5);
        }
      }, 20);
    }
    private reply(body: unknown, ms = 20) {
      setTimeout(() => this.readyState === 1 && this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(body) })), ms);
    }
    private refuses(): boolean {
      const own = modeOf(`${this.entry.camera}:${this.entry.profile}`); // one camera's own outcome, e.g. { 'c10:main': 'refused' }
      const mode = own === 'ok' ? modeOf(this.entry.profile) : own;
      if (mode !== 'refused' && mode !== 'nomain' && mode !== 'broken') return false;
      this.reply({ type: 'error', value: { refused: 'recorder_refused', nomain: 'main_unavailable', broken: 'upstream_error' }[mode] });
      // the server ends a refused session right after saying so (its place is free for the sub stream); any other error leaves it open
      if (mode !== 'broken') setTimeout(() => this.readyState === 1 && ((this.readyState = 3), this.onclose?.(new CloseEvent('close', { code: 1000 }))), 25);
      return true;
    }
    send(data: string) {
      const msg = JSON.parse(data) as { type: string };
      if (msg.type === 'webrtc/offer') {
        this.entry.kind = 'webrtc';
        this.entry.negotiatedAt = performance.now();
        if (this.refuses()) return;
        const delay = delayOf('__answerDelay', 20);
        const hevc = modeOf(this.entry.profile) === 'hevc' && this.entry.h265 === '1';
        const answer = hevc ? 'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96 97\r\na=rtpmap:96 H265/90000\r\na=rtpmap:97 rtx/90000\r\n' : 'v=0 fake-answer';
        if (delay >= 0) this.reply({ type: 'webrtc/answer', value: answer }, delay);
      } else if (msg.type === 'mse') {
        this.entry.kind = 'mse';
        this.entry.negotiatedAt = performance.now();
        if (this.refuses()) return;
        this.reply({ type: 'mse', value: 'video/mp4; codecs="avc1.640029"' });
      }
    }
    close() {
      this.readyState = 3;
    }
  }
  const Patched = function (this: unknown, url: string | URL, protocols?: string | string[]) {
    const u = String(url);
    if (u.includes('/media/live/')) return new FakeLive(u);
    return new RealWS(u, protocols);
  } as unknown as typeof WebSocket;
  Object.assign(Patched, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3, prototype: RealWS.prototype });
  window.WebSocket = Patched;

  class FakePC {
    connectionState = 'new';
    ontrack: ((e: { streams: MediaStream[]; track: MediaStreamTrack }) => void) | null = null;
    onicecandidate: ((e: { candidate: null }) => void) | null = null;
    onconnectionstatechange: (() => void) | null = null;
    private timers: number[] = [];
    private bytes = 0;
    private frames = 0;
    private received = -1; // framesReceived: reported only by the `hevc` mode
    private mode = ((m: string) => (m === 'hevc' ? (w.__lastH265 === '1' ? 'hevc' : 'ok') : m))(modeOf(String(w.__lastProfile)));
    addTransceiver() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0 fake-offer' };
    }
    async setLocalDescription() {}
    async addIceCandidate() {}
    async getStats() {
      return new Map([['v', { type: 'inbound-rtp', kind: 'video', bytesReceived: this.bytes, framesDecoded: this.frames, ...(this.received >= 0 ? { framesReceived: this.received } : {}) }]]);
    }
    private later(ms: number, fn: () => void) {
      this.timers.push(window.setTimeout(() => this.connectionState !== 'closed' && fn(), ms));
    }
    private state(s: string) {
      this.connectionState = s;
      this.onconnectionstatechange?.();
    }
    private play() {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 180;
      const ctx = c.getContext('2d')!;
      let n = 0;
      this.timers.push(window.setInterval(() => {
        ctx.fillStyle = this.mode === 'still' ? '#7a8088' : n++ % 2 ? '#1d4ed8' : '#16a34a';
        ctx.fillRect(0, 0, 320, 180);
        this.bytes += 4000;
        this.frames += 1;
      }, 100));
      const stream = c.captureStream(10);
      this.ontrack?.({ streams: [stream], track: stream.getVideoTracks()[0] });
    }
    async setRemoteDescription() {
      if (this.mode === 'hang') return; // nothing ever happens: no state change, no byte
      if (this.mode === 'fail') return this.later(60, () => this.state('failed'));
      const ice = delayOf('__iceDelay', 60);
      this.later(ice, () => this.state('connected'));
      if (this.mode === 'ok' || this.mode === 'still') return this.later(ice + 20, () => this.play());
      if (this.mode === 'nodecode') return this.timers.push(window.setInterval(() => (this.bytes += 4000), 100));
      if (this.mode === 'hevc') {
        this.received = 0;
        return this.timers.push(window.setInterval(() => ((this.bytes += 4000), (this.received += 1)), 100));
      }
    }
    close() {
      this.timers.forEach((t) => {
        window.clearTimeout(t);
        window.clearInterval(t);
      });
      this.connectionState = 'closed';
    }
  }
  (window as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = FakePC;
};
