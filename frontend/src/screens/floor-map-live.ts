/**
 * MAP-LIVE-STATE-2820: what an open floor map does with the live messages, apart from the element so a node unit can test it.
 *
 * - `withCameraStatus` / `withLiveState`: the live values put into the shown bundle, never the places or the plan;
 * - `withHeard`: a bundle that was just read, with what was told while it was on its way;
 * - `samePlan`: whether a bundle read again shows the plan and the structure that are on the screen;
 * - `LiveLine`: when the live connection counts as lost - after GRACE_MS without it, so a reconnect of a moment says nothing.
 */
import type { CameraStatus } from '../api/ha';
import type { MapBundle } from '../api/maps';

/** This long without the live connection, and the map says that what it shows is not up to date. */
export const GRACE_MS = 15_000;

/** The bundle with these cameras' states; the same object when nothing on this map changed. */
export function withCameraStatus(b: MapBundle, told: readonly CameraStatus[]): MapBundle {
  const by = new Map(told.map((c) => [c.id, c.status]));
  const moved = (c: { id: string; status: CameraStatus['status'] } | null | undefined) => !!c && by.has(c.id) && by.get(c.id) !== c.status;
  if (!b.anchors.some((a) => moved(a.camera)) && !b.cameras.some(moved)) return b;
  return {
    ...b,
    anchors: b.anchors.map((a) => (a.camera && moved(a.camera) ? { ...a, camera: { ...a.camera, status: by.get(a.camera.id)! } } : a)),
    cameras: b.cameras.map((c) => (moved(c) ? { ...c, status: by.get(c.id)! } : c)),
  };
}

/** The shown bundle with the live values of one that was just read (what was missed while the connection was down). `newer`: the
 * entities a message told of while it was read - the shown value stays. */
export function withLiveState(b: MapBundle, read: MapBundle, newer: ReadonlySet<string>): MapBundle {
  const entities = new Map(read.anchors.filter((a) => a.entity && !newer.has(a.resource_id)).map((a) => [a.resource_id, a.entity]));
  const circuits = Object.entries(read.circuitStates).map(([id, s]) => [id, s.entity_id && newer.has(s.entity_id) && b.circuitStates[id] ? b.circuitStates[id] : s] as const);
  const next = withCameraStatus(b, read.cameras.concat(read.anchors.flatMap((a) => (a.camera ? [a.camera] : []))));
  return { ...next, anchors: next.anchors.map((a) => (a.entity && entities.has(a.resource_id) ? { ...a, entity: entities.get(a.resource_id)! } : a)), circuitStates: { ...b.circuitStates, ...Object.fromEntries(circuits) } };
}

/** MAP-NEW-PLAN-2871: the readings of the open floor, one at a time. Whoever asks while one is on its way (a plan was published, the connection is back)
 * gets one more reading when it is over, the same one for all who asked: its answer is of after the change, and the last answer is the newest. */
export class OneReading {
  private now: Promise<boolean> | null = null;
  private next: Promise<boolean> | null = null;

  ask(read: () => Promise<boolean>): Promise<boolean> {
    if (!this.now) return this.first(read);
    if (this.next) return this.next;
    const go = () => (this.next === next ? this.first(read) : true); // else `first` came in between, and it was asked later than all of these
    const next: Promise<boolean> = this.now.then(go, go);
    return (this.next = next);
  }

  /** At once, whatever is on its way (another floor was opened). Who asks from now on waits for this one alone. */
  first(read: () => Promise<boolean>): Promise<boolean> {
    this.next = null;
    const now: Promise<boolean> = read().finally(() => {
      if (this.now === now) this.now = null;
    });
    return (this.now = now);
  }
}

/** What the live messages told while a floor was being read. */
export interface Heard {
  cameras: Map<string, CameraStatus>;
  entities: Set<string>;
}

/** A bundle that was just read, with what is newer than it: the told cameras, and the told entities as the map on the screen has them. */
export function withHeard(read: MapBundle, shown: MapBundle | null, heard: Heard): MapBundle {
  const next = withCameraStatus(read, [...heard.cameras.values()]);
  if (!shown || !heard.entities.size) return next;
  const told = new Map(shown.anchors.filter((a) => a.entity && heard.entities.has(a.resource_id)).map((a) => [a.resource_id, a.entity]));
  const circuits = Object.entries(next.circuitStates).map(([id, s]) => [id, s.entity_id && heard.entities.has(s.entity_id) && shown.circuitStates[id] ? shown.circuitStates[id] : s] as const);
  return { ...next, anchors: next.anchors.map((a) => (a.entity && told.has(a.resource_id) ? { ...a, entity: told.get(a.resource_id)! } : a)), circuitStates: Object.fromEntries(circuits) };
}

export function samePlan(a: MapBundle, b: MapBundle): boolean {
  const key = (x: MapBundle) => JSON.stringify([x.planVersionId, x.geometryRef?.view_hash ?? x.geometryRef?.doc_hash ?? null]);
  return key(a) === key(b);
}

interface Timers {
  set(fn: () => void, ms: number): unknown;
  clear(h: unknown): void;
}

export class LiveLine {
  private timer: unknown = null;
  private down = false;

  constructor(private readonly onChange: (down: boolean) => void, private readonly timers: Timers = { set: (fn, ms) => window.setTimeout(fn, ms), clear: (h) => window.clearTimeout(h as number) }) {}

  /** The connection opened or fell; a repeated fall does not start the grace again. */
  socket(connected: boolean): void {
    if (connected) {
      this.stop();
      this.tell(false);
    } else if (!this.down && this.timer === null) {
      this.timer = this.timers.set(() => {
        this.timer = null;
        this.tell(true);
      }, GRACE_MS);
    }
  }

  stop(): void {
    if (this.timer !== null) this.timers.clear(this.timer);
    this.timer = null;
  }

  private tell(down: boolean): void {
    if (down === this.down) return;
    this.down = down;
    this.onChange(down);
  }
}
