import type { Page } from '@playwright/test';

// KIOSK-WALL-2641: a fake media stack for a wall's decode shortage, driven by the page's clock (page.clock): hours of rotation pass in
// seconds and the counters follow. The decoding CAPACITY is a number (`setCapacity`): while more peer connections play than that, every
// one of them reports the starved counters of the measured wall (3 of 25 pictures a second decoded, key frame requests, nothing lost).
// It also counts what a page that runs for weeks must not pile up. It does not prove a real decoder, relay or display.

export interface Probe {
  /** peer connections open now / made so far / the most open at once since the last reset */
  open: number;
  made: number;
  peak: number;
  /** timers armed, listeners on window + document, picture addresses held */
  timers: number;
  listeners: number;
  blobs: number;
}

/** WALL-FOLLOWUPS-2660: how a camera that is listed as online fails, after the server accepted its socket (`setSilent`) */
export type Silent = 'refused' | 'mute' | 'unavailable' | 'gone';

const FAKE_MEDIA = ([capacity, dead]: [number, string[]]) => {
  const w = window as unknown as Record<string, unknown>;
  w.__capacity = capacity;
  w.__dead = dead;
  w.__flaky = [] as string[];
  w.__silent = {} as Record<string, Silent>;
  w.__slow = {} as Record<string, number>;
  const asked: Record<string, number> = {};
  w.__asked = asked;
  const askedAt: Record<string, number[]> = {};
  w.__askedAt = askedAt;
  const RealWS = window.WebSocket;
  class FakeLive {
    readyState = 0;
    binaryType = 'blob';
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onclose: ((e: CloseEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    private silent: Silent | undefined;
    private cam: string;
    constructor(url: string) {
      const cam = /\/media\/live\/([^/]+)\//.exec(url)?.[1] ?? '';
      this.cam = cam;
      asked[cam] = (asked[cam] ?? 0) + 1;
      (askedAt[cam] ??= []).push(performance.now());
      setTimeout(() => {
        if (this.readyState === 3) return;
        if ((w.__dead as string[]).some((id) => url.includes(`/media/live/${id}/`))) {
          this.readyState = 3;
          this.onerror?.(new Event('error'));
          this.onclose?.(new CloseEvent('close', { code: 1011 }));
          return;
        }
        this.readyState = 1;
        this.onopen?.(new Event('open'));
        this.silent = (w.__silent as Record<string, Silent>)[cam];
        if (this.silent === 'refused' || this.silent === 'unavailable') {
          // `unavailable`: the video service's own failure, which the server did not (yet) report as down (routers/media.py)
          const frame = this.silent === 'refused' ? { type: 'error', value: 'upstream_error' } : { type: 'error', value: 'upstream_unavailable', media: 'reachable' };
          setTimeout(() => {
            if (this.readyState !== 1) return;
            this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(frame) }));
          }, 300);
        }
        if (this.silent === 'gone') {
          // the video service's socket went away: the server closes 4503 (its check, health/video, may still say reachable)
          setTimeout(() => {
            if (this.readyState !== 1) return;
            this.readyState = 3;
            this.onclose?.(new CloseEvent('close', { code: 4503 }));
          }, 300);
        }
        if ((w.__flaky as string[]).includes(cam)) {
          setTimeout(() => {
            if (this.readyState !== 1) return;
            this.readyState = 3;
            this.onclose?.(new CloseEvent('close', { code: 1006 }));
          }, 5000);
        }
      }, 20);
    }
    send(data: string) {
      const msg = JSON.parse(data) as { type: string };
      // `__slow`: the video service answers at once and the first picture comes that much later (the next key frame of a long interval)
      const slow = (w.__slow as Record<string, number>)[this.cam];
      const answer = `v=0 fake-answer${slow ? ` slow=${slow}` : ''}`;
      if (msg.type === 'webrtc/offer' && !this.silent) setTimeout(() => this.readyState === 1 && this.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ type: 'webrtc/answer', value: answer }) })), 20);
    }
    close() {
      this.readyState = 3;
    }
  }
  const Patched = function (this: unknown, url: string | URL, protocols?: string | string[]) {
    return String(url).includes('/media/live/') ? new FakeLive(String(url)) : new RealWS(String(url), protocols);
  } as unknown as typeof WebSocket;
  Object.assign(Patched, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3, prototype: RealWS.prototype });
  window.WebSocket = Patched;

  const timers = new Set<unknown>();
  for (const kind of ['Timeout', 'Interval'] as const) {
    const set = (w[`set${kind}`] as (fn: () => void, ms?: number) => number).bind(window);
    const clear = (w[`clear${kind}`] as (id?: number) => void).bind(window);
    w[`set${kind}`] = (fn: (...a: unknown[]) => void, ms?: number, ...a: unknown[]) => {
      const id: number = set(() => {
        if (kind === 'Timeout') timers.delete(id);
        fn(...a);
      }, ms);
      timers.add(id);
      return id;
    };
    w[`clear${kind}`] = (id?: number) => {
      timers.delete(id);
      clear(id);
    };
  }
  let listeners = 0;
  for (const t of [window, document] as EventTarget[]) {
    const kept = new Map<string, Set<unknown>>();
    const add = t.addEventListener.bind(t);
    const remove = t.removeEventListener.bind(t);
    const of = (type: string, o: unknown) => {
      const key = `${type}|${typeof o === 'object' && o ? !!(o as AddEventListenerOptions).capture : !!o}`;
      if (!kept.has(key)) kept.set(key, new Set());
      return kept.get(key)!;
    };
    t.addEventListener = ((type: string, fn: EventListener, o?: AddEventListenerOptions | boolean) => {
      const s = of(type, o);
      if (!(typeof o === 'object' && o?.once) && !s.has(fn)) {
        s.add(fn);
        listeners += 1;
      }
      add(type, fn, o);
    }) as typeof t.addEventListener;
    t.removeEventListener = ((type: string, fn: EventListener, o?: EventListenerOptions | boolean) => {
      if (of(type, o).delete(fn)) listeners -= 1;
      remove(type, fn, o);
    }) as typeof t.removeEventListener;
  }
  let blobs = 0;
  const make = URL.createObjectURL.bind(URL);
  const free = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b: Blob) => {
    blobs += 1;
    return make(b);
  };
  URL.revokeObjectURL = (u: string) => {
    blobs -= 1;
    free(u);
  };

  const playing = new Set<unknown>();
  const open = new Set<unknown>();
  let made = 0;
  let peak = 0;
  const picture = () => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 18;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 32, 18);
    return c.captureStream(5);
  };
  class FakePC {
    connectionState = 'new';
    ontrack: ((e: { streams: MediaStream[]; track: MediaStreamTrack }) => void) | null = null;
    onicecandidate: ((e: { candidate: null }) => void) | null = null;
    onconnectionstatechange: (() => void) | null = null;
    private timers: number[] = [];
    private at = 0;
    private received = 0;
    private frames = 0;
    private pli = 0;
    private track: MediaStreamTrack | null = null;
    constructor() {
      made += 1;
      open.add(this);
      peak = Math.max(peak, open.size);
    }
    addTransceiver() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0 fake-offer' };
    }
    async setLocalDescription() {}
    async addIceCandidate() {}
    /** the time since the last look, at the rate of this moment */
    private count() {
      const now = performance.now();
      const s = this.at ? (now - this.at) / 1000 : 0;
      this.at = now;
      const over = playing.size > (w.__capacity as number);
      this.received += 25 * s;
      this.frames += (over ? 3 : 25) * s;
      this.pli += over ? 3.5 * s : 0;
    }
    async getStats() {
      if (playing.has(this)) this.count();
      return new Map([['v', { type: 'inbound-rtp', kind: 'video', bytesReceived: Math.floor(this.received * 1600), framesReceived: Math.floor(this.received), framesDecoded: Math.floor(this.frames), pliCount: Math.floor(this.pli), packetsLost: 0 }]]);
    }
    private later(ms: number, fn: () => void) {
      this.timers.push(window.setTimeout(() => this.connectionState !== 'closed' && fn(), ms));
    }
    async setRemoteDescription(desc?: { sdp?: string }) {
      const slow = Number(/slow=(\d+)/.exec(desc?.sdp ?? '')?.[1] ?? 0);
      this.later(60, () => {
        this.connectionState = 'connected';
        this.onconnectionstatechange?.();
      });
      this.later(80 + slow, () => {
        playing.add(this);
        this.count();
        const stream = picture();
        this.track = stream.getVideoTracks()[0];
        this.ontrack?.({ streams: [stream], track: this.track });
      });
    }
    close() {
      playing.delete(this);
      open.delete(this);
      this.track?.stop();
      this.timers.forEach((t) => window.clearTimeout(t));
      this.connectionState = 'closed';
    }
  }
  w.RTCPeerConnection = FakePC;
  w.__probe = (reset: boolean) => {
    const out = { open: open.size, made, peak, timers: timers.size, listeners, blobs };
    if (reset) peak = open.size;
    return out;
  };
};

/** Install the page's clock and, above it, the fake media (so the fake's own timers are the clock's). */
export async function fakeDecodeMedia(page: Page, capacity: number, time: Date, dead: string[] = []): Promise<void> {
  await page.clock.install({ time });
  await page.addInitScript(FAKE_MEDIA, [capacity, dead] as [number, string[]]);
}

export const probe = (page: Page, reset = false): Promise<Probe> => page.evaluate((r) => (window as unknown as { __probe: (r: boolean) => Probe }).__probe(r), reset);
export const setCapacity = (page: Page, n: number): Promise<void> => page.evaluate((v) => void ((window as unknown as { __capacity: number }).__capacity = v), n);

/** The cameras whose live socket is refused from now on (one that plays already goes on). */
export const setDead = (page: Page, ids: string[]): Promise<void> => page.evaluate((v) => void ((window as unknown as { __dead: string[] }).__dead = v), ids);

/** The cameras whose stream plays for about five seconds from now on and then drops, every time. */
export const setFlaky = (page: Page, ids: string[]): Promise<void> => page.evaluate((v) => void ((window as unknown as { __flaky: string[] }).__flaky = v), ids);

/** WALL-FOLLOWUPS-2660: the cameras that are listed online and send nothing from now on: the live socket is accepted (a live session on the
 * server) and then says that the camera's stream failed (`refused`), or says nothing at all (`mute`). Review 15.12, finding 4: or the
 * video service itself fails - its error `upstream_unavailable` while the server still finds it reachable (`unavailable`), or its socket
 * closes 4503 (`gone`). */
export const setSilent = (page: Page, ids: string[], how: Silent = 'refused'): Promise<void> =>
  page.evaluate(([v, h]) => void ((window as unknown as { __silent: Record<string, string> }).__silent = Object.fromEntries((v as string[]).map((id) => [id, h as string]))), [ids, how] as [string[], string]);

/** WALL-FOLLOWUPS-2660 (review 15.12, finding 1): from now on the first picture of these cameras comes `ms` after the video service's
 * answer (a key frame that is far away); `ms` 0: at once again. */
export const setSlow = (page: Page, ids: string[], ms: number): Promise<void> =>
  page.evaluate(([v, n]) => void ((window as unknown as { __slow: Record<string, number> }).__slow = Object.fromEntries((v as string[]).map((id) => [id, n as number]))), [ids, ms] as [string[], number]);

/** How many live sockets were opened for a camera so far (each one that reaches the server is a live session there). */
export const asked = (page: Page, id: string): Promise<number> => page.evaluate((v) => (window as unknown as { __asked: Record<string, number> }).__asked[v] ?? 0, id);

/** When (the page's performance.now()) each live socket of a camera was opened. */
export const askedAt = (page: Page, id: string): Promise<number[]> => page.evaluate((v) => (window as unknown as { __askedAt: Record<string, number[]> }).__askedAt[v] ?? [], id);

const answered = new WeakSet<Page>();

/** WALL-FOLLOWUPS-2660: from now on the page's time waits for the mocked answers (`pass`). On a busy machine minutes of the page's time pass
 * before an answer arrives: the client gives the read up, the kiosk takes the server for lost and starts everything again. Counted in the
 * page itself: the requests a test hears of may be late too. Before the first `goto`. */
export async function waitForAnswers(page: Page): Promise<void> {
  answered.add(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __reads: number };
    const real = window.fetch;
    w.__reads = 0;
    window.fetch = async (...a) => {
      w.__reads += 1;
      try {
        const res = await real(...a);
        await res.clone().arrayBuffer();
        return res;
      } finally {
        w.__reads -= 1;
      }
    };
  });
}

/** The page's time passes, `step` of it at a time; between two steps the browser gets a moment of its own (a video element starts in
 * real time, a mocked answer arrives). */
export async function pass(page: Page, ms: number, step = 1000): Promise<void> {
  for (let left = ms; left > 0; left -= step) {
    await page.clock.runFor(Math.min(step, left));
    if (!answered.has(page)) continue;
    for (let i = 0; i < 1000 && (await page.evaluate(() => (window as unknown as { __reads?: number }).__reads)); i++) await new Promise((go) => setTimeout(go, 10));
  }
}

/** Time passes until `done`, at most `max` of it; the answer is how long it took. `real`: how long each step takes on the real
 * clock too, ms: a picture starts on the real clock, and without this the waits of the page can end before it. */
export async function until(page: Page, max: number, done: () => Promise<boolean>, step = 1000, real = 0): Promise<number> {
  for (let t = 0; t <= max; t += step) {
    if (await done()) return t;
    await pass(page, step);
    if (real) await new Promise((go) => { setTimeout(go, real); });
  }
  throw new Error(`not reached in ${max / 1000} s of the page's time`);
}

/** Until exactly `n` tiles of `host` really play. */
export async function allPlaying(page: Page, host: string, n: number, max = 30_000): Promise<void> {
  await until(page, max, async () => (await page.locator(`${host} sw-camera-tile`).evaluateAll((els) => els.filter((e) => (e as unknown as { playingTransport: string }).playingTransport === 'webrtc').length)) === n, 400);
}
