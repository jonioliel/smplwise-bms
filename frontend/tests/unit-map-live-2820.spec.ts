import { test, expect } from '@playwright/test';
import type { MapBundle } from '../src/api/maps';
import { GRACE_MS, LiveLine, samePlan, withCameraStatus, withHeard, withLiveState } from '../src/screens/floor-map-live';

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
