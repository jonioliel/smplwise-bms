import { test, expect } from '@playwright/test';
import type { MapBundle } from '../src/api/maps';
import { GET_DEADLINE_MS, get, setGetDeadline } from '../src/api/client';
import { GRACE_MS, LiveLine, OneReading, samePlan, withCameraStatus, withHeard, withLiveState } from '../src/screens/floor-map-live';

// MAP-LIVE-STATE-2820: the live values of an open floor map (screens/floor-map-live.ts), without a browser.

const cam = (id: string, status: string) => ({ id, status });
const bundle = (over: Record<string, unknown> = {}): MapBundle =>
  ({
    planVersionId: 'v1',
    geometryRef: { doc_hash: 'h1' },
    cameras: [cam('a', 'online'), cam('b', 'online')],
    anchors: [
      { id: '1', resource_id: 'a', position: { x: 0.1, y: 0.1 }, camera: cam('a', 'online'), entity: null },
      { id: '2', resource_id: 'b', position: { x: 0.2, y: 0.2 }, camera: cam('b', 'online'), entity: null },
      { id: '3', resource_id: 'light.x', position: { x: 0.3, y: 0.3 }, camera: null, entity: { state: 'off' } },
    ],
    circuitStates: { k: { entity_id: 'light.x', state: 'off' } },
    ...over,
  }) as unknown as MapBundle;
const statuses = (b: MapBundle) => b.anchors.map((x) => x.camera?.status ?? null);

/** Readings that end when the test says so. */
function readings() {
  const out: ((came: boolean) => void)[] = [];
  return { out, read: () => new Promise<boolean>((done) => out.push(done)) };
}

test('one reading of the floor at a time, and one more for all who asked meanwhile', async () => {
  const reads = new OneReading();
  const { out, read } = readings();
  const first = reads.ask(read);
  const more = [reads.ask(read), reads.ask(read), reads.ask(read)];
  expect(out).toHaveLength(1);
  out[0](false);
  expect(await first).toBe(false);
  await expect.poll(() => out.length).toBe(2);
  const later = reads.ask(read); // asked while the second is on its way: that one may be of before what this one was asked for
  out[1](true);
  expect(await Promise.all(more)).toEqual([true, true, true]);
  await expect.poll(() => out.length).toBe(3);
  out[2](true);
  expect(await later).toBe(true);
});

test('another floor waits for nothing, and what was asked before it asks for nothing more', async () => {
  const reads = new OneReading();
  const { out, read } = readings();
  const old = reads.ask(read);
  const oldNext = reads.ask(read);
  const other = reads.first(read);
  const waits = reads.ask(read);
  expect(out).toHaveLength(2);
  out[1](true);
  await other;
  await expect.poll(() => out.length).toBe(3); // the one that asked on the new floor, while the old floor has still not answered
  out[0](true);
  await Promise.all([old, oldNext]);
  out[2](true);
  expect(await waits).toBe(true);
  expect(out).toHaveLength(3);
});

test('a reading that is never answered ends at its deadline, and the next one goes out', async () => {
  const [fetchWas, documentWas] = [globalThis.fetch, (globalThis as { document?: unknown }).document];
  const sent: AbortSignal[] = [];
  (globalThis as { document?: unknown }).document = { baseURI: 'http://arx.test/' };
  globalThis.fetch = ((_url: string, init?: RequestInit) => {
    sent.push(init!.signal!);
    if (sent.length > 1) return Promise.resolve(new Response('{}', { status: 200 }));
    return new Promise<Response>((_, no) => init!.signal!.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
  }) as typeof fetch;
  setGetDeadline(60);
  try {
    const reads = new OneReading();
    const read = () => get('floors/f/map', { own: true }).then(() => true, () => false);
    const first = reads.ask(read);
    const next = [reads.ask(read), reads.ask(read)];
    expect(sent).toHaveLength(1);
    expect(await first).toBe(false);
    expect(await Promise.all(next)).toEqual([true, true]);
    expect([sent.length, sent[0].aborted]).toEqual([2, true]);
  } finally {
    setGetDeadline(GET_DEADLINE_MS);
    globalThis.fetch = fetchWas;
    (globalThis as { document?: unknown }).document = documentWas;
  }
});

test('a reading of its own does not join one that is on its way', async () => {
  const [fetchWas, documentWas] = [globalThis.fetch, (globalThis as { document?: unknown }).document];
  let sent = 0;
  (globalThis as { document?: unknown }).document = { baseURI: 'http://arx.test/' };
  globalThis.fetch = (() => Promise.resolve(new Response(JSON.stringify({ n: ++sent }), { status: 200 }))) as typeof fetch;
  try {
    expect(await Promise.all([get('floors/f/map'), get('floors/f/map'), get('floors/f/map', { own: true })])).toEqual([{ n: 1 }, { n: 1 }, { n: 2 }]);
  } finally {
    globalThis.fetch = fetchWas;
    (globalThis as { document?: unknown }).document = documentWas;
  }
});

test('a camera that fell and came back', () => {
  const b = bundle();
  const down = withCameraStatus(b, [{ id: 'a', status: 'offline' }]);
  expect(statuses(down)).toEqual(['offline', 'online', null]);
  expect(down.cameras.map((c) => c.status)).toEqual(['offline', 'online']);
  expect(statuses(withCameraStatus(down, [{ id: 'a', status: 'online' }]))).toEqual(['online', 'online', null]);
  expect(statuses(b)).toEqual(['online', 'online', null]);
});

test('nothing new for this map is no new map', () => {
  const b = bundle();
  expect(withCameraStatus(b, [{ id: 'a', status: 'online' }, { id: 'elsewhere', status: 'offline' }])).toBe(b);
});

test('what was missed comes in, the places stay, and what was told meanwhile is newer', () => {
  const read = bundle({
    cameras: [cam('a', 'unknown'), cam('b', 'online')],
    anchors: [
      { id: '1', resource_id: 'a', position: { x: 0.9, y: 0.9 }, camera: cam('a', 'unknown'), entity: null },
      { id: '3', resource_id: 'light.x', position: { x: 0.3, y: 0.3 }, camera: null, entity: { state: 'on' } },
    ],
    circuitStates: { k: { entity_id: 'light.x', state: 'on' } },
  });
  const next = withLiveState(bundle(), read, new Set());
  expect(statuses(next)).toEqual(['unknown', 'online', null]);
  expect(next.anchors[0].position.x).toBe(0.1);
  expect([next.anchors[2].entity?.state, next.circuitStates.k.state]).toEqual(['on', 'on']);
  const kept = withLiveState(bundle(), read, new Set(['light.x']));
  expect([kept.anchors[2].entity?.state, kept.circuitStates.k.state]).toEqual(['off', 'off']);
});

test('a new plan comes in with what was told while it was read', () => {
  const shown = bundle({ anchors: [{ id: '3', resource_id: 'light.x', position: { x: 0.3, y: 0.3 }, camera: null, entity: { state: 'on' } }], circuitStates: { k: { entity_id: 'light.x', state: 'on' } } });
  const read = bundle({ planVersionId: 'v2' });
  const next = withHeard(read, shown, { cameras: new Map([['a', { id: 'a', status: 'offline' as const }]]), entities: new Set(['light.x']) });
  expect(next.planVersionId).toBe('v2');
  expect(statuses(next)).toEqual(['offline', 'online', null]);
  expect([next.anchors[2].entity?.state, next.circuitStates.k.state]).toEqual(['on', 'on']);
  expect(withHeard(read, shown, { cameras: new Map(), entities: new Set() })).toBe(read);
});

test('another plan, another structure, another shared room', () => {
  expect(samePlan(bundle(), bundle({ cameras: [] }))).toBe(true);
  expect(samePlan(bundle(), bundle({ planVersionId: 'v2' }))).toBe(false);
  expect(samePlan(bundle(), bundle({ geometryRef: { doc_hash: 'h2' } }))).toBe(false);
  expect(samePlan(bundle({ geometryRef: { doc_hash: 'h1', view_hash: 'h1-s1' } }), bundle({ geometryRef: { doc_hash: 'h1', view_hash: 'h1-s2' } }))).toBe(false);
});

test('the connection counts as lost after the grace, once, and returns at once', () => {
  const waits: { fn: () => void; ms: number; off: boolean }[] = [];
  const said: boolean[] = [];
  const line = new LiveLine((down) => said.push(down), {
    set: (fn, ms) => waits.push({ fn, ms, off: false }) - 1,
    clear: (h) => void (waits[h as number].off = true),
  });
  line.socket(false);
  line.socket(true); // a moment
  expect([waits[0].off, said]).toEqual([true, []]);
  line.socket(false);
  line.socket(false); // every failed try says it again
  expect(waits).toHaveLength(2);
  expect(waits[1].ms).toBe(GRACE_MS);
  waits[1].fn();
  line.socket(false);
  expect([said, waits.length]).toEqual([[true], 2]);
  line.socket(true);
  expect(said).toEqual([true, false]);
  line.socket(false);
  line.stop();
  expect(waits[2].off).toBe(true);
});
