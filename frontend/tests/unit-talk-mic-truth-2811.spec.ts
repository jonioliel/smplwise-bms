import { expect, test } from '@playwright/test';
import type { TalkStartReply } from '../src/api/station-media';
import { MicFailure, openMic } from '../src/wiskey/talk-mic';
import { TalkSession, type SocketLike, type TalkDeps } from '../src/wiskey/talk-session';
import { leavesNoGlobals } from './helpers/page-globals';

// TALK-MIC-TRUTH-2811 (docs/changes/TALK-MIC-TRUTH-2811.md): the microphone is let go when its setup fails after it was opened, and a
// talk ends on the user's side too when its time is over. Fakes only: no browser, microphone, speaker or socket.
//   npx playwright test -c playwright.unit.config.ts tests/unit-talk-mic-truth-2811.spec.ts

test.describe('the microphone is let go when its setup fails', () => {
  const step = (name: string) => () => { throw new DOMException(`synthetic: ${name}`, 'NotSupportedError'); };
  const cases: Record<string, (ctx: Record<string, unknown>, track: Record<string, unknown>) => void> = {
    'the source': (ctx) => { ctx.createMediaStreamSource = step('source'); },
    'the processor': (ctx) => { ctx.createScriptProcessor = step('processor'); },
    'the sample rate': (ctx) => { Object.defineProperty(ctx, 'sampleRate', { get: step('rate') }); },
    'the connection': (ctx) => { ctx.createMediaStreamSource = () => ({ connect: step('connect'), disconnect: () => undefined }); },
    'the settings of the track': (_ctx, track) => { track.getSettings = step('settings'); },
    'nothing (it opens)': () => undefined,
  };
  for (const [what, spoil] of Object.entries(cases)) {
    test(what, async () => {
      let stopped = 0;
      let closed = 0;
      const track: Record<string, unknown> = { enabled: true, stop: () => (stopped += 1), getSettings: () => ({ echoCancellation: true }) };
      const other = { stop: () => (stopped += 1) };
      const node = () => ({ connect: () => undefined, disconnect: () => undefined, onaudioprocess: null });
      const ctx: Record<string, unknown> = { state: 'running', destination: {}, createMediaStreamSource: node, createScriptProcessor: node, close: async () => { closed += 1; } };
      if (what !== 'the sample rate') ctx.sampleRate = 48_000;
      spoil(ctx, track);
      const g = globalThis as Record<string, unknown>;
      const before = { window: Object.getOwnPropertyDescriptor(g, 'window'), navigator: Object.getOwnPropertyDescriptor(g, 'navigator'), AudioContext: Object.getOwnPropertyDescriptor(g, 'AudioContext') };
      const put = (key: string, value: unknown) => Object.defineProperty(g, key, { value, configurable: true, writable: true });
      put('window', { isSecureContext: true });
      put('navigator', { mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track, other] }) } });
      put('AudioContext', function AudioContext() { return ctx; });
      try {
        const got = await openMic('pcmu', 160, () => undefined).then((mic) => mic, (err: unknown) => err);
        if (what.startsWith('nothing')) {
          expect([stopped, closed], 'an open microphone stays open').toEqual([0, 0]);
          (got as { stop(): void }).stop();
        } else {
          expect(got, 'a failure the screens have words for').toBeInstanceOf(MicFailure);
          expect((got as MicFailure).code).toBe('failed');
        }
        expect(stopped, 'every track is stopped, once').toBe(2);
        expect(closed, 'the audio context is closed, once').toBe(1);
      } finally {
        for (const [key, was] of Object.entries(before)) {
          if (was) Object.defineProperty(g, key, was);
          else delete g[key];
        }
      }
    });
  }
});

const REPLY: TalkStartReply = { session: 's'.repeat(32), ws_path: 'api/v1/access-control/talk/sss/ws', expires_at: '', max_seconds: 120, attach_within_s: 15, transport: 'pcmu_frames', codec: 'pcmu', duplex: 'half', sample_rate: 8000, frame_ms: 20, request_id: 'ptt-1' };

class QuietSocket implements SocketLike {
  binaryType = 'blob';
  readyState = 0;
  sent: string[] = [];
  closes = 0;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  send(data: string | ArrayBufferView | ArrayBuffer) { if (typeof data === 'string') this.sent.push((JSON.parse(data) as { type: string }).type); }
  close() { this.closes += 1; this.readyState = 3; }
  server(msg: unknown) { this.readyState = 1; this.onmessage?.({ data: JSON.stringify(msg) } as MessageEvent); }
}

/** A session on a clock of its own: `pass(ms)` runs what falls due, in order. */
function rig() {
  let clock = 1_000_000;
  let id = 0;
  const due = new Map<number, { at: number; fn: () => void }>();
  const log = { sockets: [] as QuietSocket[], micStopped: 0, stops: [] as string[] };
  const deps: TalkDeps = {
    start: async () => REPLY,
    stop: async (s) => { log.stops.push(s); },
    socket: () => { const s = new QuietSocket(); log.sockets.push(s); return s; },
    mic: async () => ({ setActive: () => undefined, stop: () => (log.micStopped += 1) }),
    requestId: () => 'ptt-1',
    now: () => clock,
    after: (fn, ms) => { id += 1; due.set(id, { at: clock + ms, fn }); return id; },
    cancel: (t) => due.delete(t),
    changed: () => undefined,
  };
  const pass = (ms: number) => {
    const end = clock + ms;
    for (;;) {
      const next = [...due].filter(([, d]) => d.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      due.delete(next[0]);
      clock = next[1].at;
      next[1].fn();
    }
    clock = end;
  };
  return { session: new TalkSession('gate', 'pcmu', 160, deps), log, pass, due };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const start = async (r: ReturnType<typeof rig>) => { void r.session.start(); await flush(); return r.log.sockets.at(-1)!; };

test.describe('a talk ends on the user\'s side when its time is over', () => {
  test('a socket that went quiet: the microphone is let go two seconds after the end, as "expired"', async () => {
    const r = rig();
    const ws = await start(r);
    ws.server({ type: 'talk/state', value: 'open' });
    r.pass(121_900);
    expect(r.session.phase, 'the server has two seconds to say it first').toBe('talking');
    expect(r.log.micStopped).toBe(0);
    r.pass(200);
    expect(r.session.phase).toBe('idle');
    expect(r.session.outcome).toBe('expired');
    expect(r.session.problem).toBe('expired');
    expect(r.log.micStopped).toBe(1);
    expect(ws.sent.at(-1), 'the server is told').toBe('talk/stop');
    expect(ws.closes).toBe(1);
    expect(r.due.size).toBe(0);
  });

  test('a muted talk that the station keeps alive ends too', async () => {
    const r = rig();
    const ws = await start(r);
    ws.server({ type: 'talk/state', value: 'open' });
    r.session.setMuted(true);
    for (let s = 0; s < 120; s += 20) {
      r.pass(20_000);
      ws.onmessage?.({ data: new ArrayBuffer(800) } as MessageEvent);
    }
    expect(r.session.phase).toBe('open');
    r.pass(2_100);
    expect(r.session.outcome).toBe('expired');
    expect(r.log.micStopped).toBe(1);
  });

  test('a talk that never opened ends too, and its place is given back', async () => {
    const r = rig();
    await start(r);
    r.pass(122_100);
    expect(r.session.phase).toBe('idle');
    expect(r.log.micStopped).toBe(1);
    expect(r.log.stops).toEqual([REPLY.session]);
  });

  test('ended before - by the server or by hand - nothing ends a second time, and the next talk has its own time', async () => {
    const r = rig();
    const first = await start(r);
    first.server({ type: 'talk/state', value: 'open' });
    first.server({ type: 'talk/closed', value: 'expired' });
    expect(r.due.size).toBe(0);
    r.pass(60_000);
    const second = await start(r);
    second.server({ type: 'talk/state', value: 'open' });
    r.session.end();
    expect(r.session.outcome).toBe('ended');
    expect(r.due.size).toBe(0);
    const third = await start(r);
    third.server({ type: 'talk/state', value: 'open' });
    r.pass(121_000);
    expect(r.session.phase).toBe('talking');
    expect([first.closes, second.closes, third.closes]).toEqual([1, 1, 0]);
    expect(r.log.micStopped).toBe(2);
    r.session.end();
  });
});

leavesNoGlobals();
