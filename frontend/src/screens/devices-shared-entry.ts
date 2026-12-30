/**
 * ENTRY-SLIM-2860: the part of screens/devices-shared.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./devices-shared.
 */
import { css } from 'lit';
import type { StateKind } from '../components/sw-badge';
import type { DeviceArea, DeviceTree } from '../api/devices';
import type { HaPush, HaSyncState } from '../api/ha';
import type { FitLevel, TimerEnv, DevicePushHandlers } from './devices-shared';

// ------------------------------------------------------------------------------------------------ constants and DOM helpers (moved)

/** The packed layout is for a desktop-width screen; a phone scrolls. */
export const FIT_MIN_WIDTH = 900;

/** Refetches are throttled, not debounced: the first push starts a window, every push inside it rides the same
 * refetch, and a push during the fetch itself queues exactly one more (loadAgain). A screen full of sensors updating
 * several times a second therefore refreshes about every REFRESH_WINDOW_MS instead of never (a resetting debounce
 * would starve - review finding). */
export const REFRESH_WINDOW_MS = 400;

/** How long "מבנה עודכן" stays up after a structure change refetched the screen (CR-007 HA refresh). */
export const STRUCTURE_FLASH_MS = 4000;

/** The nearest ancestor that scrolls vertically (crossing shadow roots) - the shell's page area. */
export function scrollParentOf(el: Element): HTMLElement | null {
  let node: Node | null = el;
  while (node) {
    const parent: Node | null = (node as Element).assignedSlot ?? node.parentNode ?? (node as ShadowRoot).host ?? null;
    if (parent instanceof HTMLElement && ['auto', 'scroll'].includes(getComputedStyle(parent).overflowY)) return parent;
    node = parent;
  }
  return null;
}

export function alarmTone(state: string | null): StateKind {
  if (!state) return 'neutral';
  if (state === 'triggered') return 'error';
  if (state === 'disarmed') return 'neutral';
  if (state === 'unavailable' || state === 'unknown') return 'offline';
  return 'live';
}

/**
 * One measuring step of the fit packing, shared by the home and the area screens (each measured it with its own copy). `key` describes
 * what the packing depends on (viewport, view, shape); when it differs from `lastKey` the packing restarts from the loosest level - a
 * level above 0 drops to 0 and is measured again after that render. Otherwise, while `overflowing()` the level goes one step tighter
 * (at most 2). `settled` = nothing changed: the level holds (the area screen then measures its pages).
 */
export function fitStep(fit: FitLevel, key: string, lastKey: string, overflowing: () => boolean): { fit: FitLevel; lastKey: string; settled: boolean } {
  if (key !== lastKey && fit !== 0) return { fit: 0, lastKey: key, settled: false };
  if (fit < 2 && overflowing()) return { fit: (fit + 1) as FitLevel, lastKey: key, settled: false };
  return { fit, lastKey: key, settled: true };
}

const windowTimers: TimerEnv = {
  set: (run, ms) => window.setTimeout(run, ms),
  clear: (handle) => window.clearTimeout(handle),
};

/**
 * The push-driven refetch of the home screen, the area screen and the area quick sheet: a throttle, not a resetting debounce (that
 * starves while pushes keep coming). The first `schedule()` opens a window of `ms`; every call inside it rides the same run; the run
 * happens once when the window ends. `cancel()` (disconnect, close) drops a pending run and `schedule()` works again afterwards.
 */
export class ReloadThrottle {
  private handle = 0;

  constructor(
    private readonly ms: number,
    private readonly run: () => void,
    private readonly env: TimerEnv = windowTimers,
  ) {}

  /** A run is booked (the window is open). */
  get pending(): boolean {
    return this.handle !== 0;
  }

  readonly schedule = (): void => {
    if (this.handle) return; // a refetch is already on its way: this push rides it
    this.handle = this.env.set(() => {
      this.handle = 0;
      this.run();
    }, this.ms);
  };

  cancel(): void {
    if (!this.handle) return;
    this.env.clear(this.handle);
    this.handle = 0;
  }
}

/** One push to the screen's handlers - the switch the home screen, the area screen and the quick sheet each wrote out. */
export function routeDevicePush(m: HaPush, h: DevicePushHandlers): void {
  if (m.type === 'entity_state_changed') h.entity?.(m.entity.entity_id);
  else if (m.type === 'structure_changed') h.structure?.(m.reason); // LOWS-BACKEND-2550: `resync` = a refetch after the socket's queue overflowed, no change
  else if (m.type === 'ha_sync_state') h.connected?.(m.connected);
  else if (m.type === 'heartbeat') h.heartbeat?.(m.sync);
}

/** The sync line after an ha_sync_state push: the same answer with the new link state (null stays null - nothing is invented). */
export function withConnected(sync: HaSyncState | null, connected: boolean): HaSyncState | null {
  return sync ? { ...sync, connected } : sync;
}

// ------------------------------------------------------------------------------------------------ memoised lookups (06:PERF-6, 06:DUP-10)

/** The identity of a set of layout grids: their ids and keys in order (the layout controller's prepare() rebuilds its view only when this
 * or another of its inputs changes). */
export function gridsKey(grids: readonly { id: string; keys: readonly string[] }[]): string {
  return grids.map((g) => `${g.id}=${g.keys.join(',')}`).join('|');
}

/** A deep copy of a JSON value (the six `JSON.parse(JSON.stringify(x))` of the home and layout code: same semantics - undefined drops). */
export function jsonClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

const areaIndexes = new WeakMap<DeviceTree, Map<string, DeviceArea>>();

/** Every area of a tree by id, built once per tree object (the home screen looked an area up by walking the floors in five places). */
export function areaIndex(tree: DeviceTree): Map<string, DeviceArea> {
  let out = areaIndexes.get(tree);
  if (!out) {
    out = new Map();
    for (const f of tree.floors) for (const a of f.areas) if (!out.has(a.area_id)) out.set(a.area_id, a); // the first wins, as find() did
    areaIndexes.set(tree, out);
  }
  return out;
}

/** An area of the tree by id (undefined = not in this tree). */
export function findArea(tree: DeviceTree | null | undefined, id: string): DeviceArea | undefined {
  return tree ? areaIndex(tree).get(id) : undefined;
}

// ------------------------------------------------------------------------------------------------ shared CSS (06:DUP-10)

/** The loading skeleton's blocks and shimmer (HOME polish 2026-10-10), the same rules in the home and the area screens. The shimmer
 * stops under reduced motion. Each screen adds the shape of its own skeleton (bands, strips, cards). */
export const SKELETON_CSS = css`
  .skeleton {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    min-inline-size: 0;
  }
  .skl {
    position: relative;
    overflow: hidden;
    border-radius: var(--sw-r-md);
    background: var(--sw-skeleton);
  }
  .skl::after {
    content: '';
    position: absolute;
    inset: 0;
    transform: translateX(-100%);
    background: linear-gradient(90deg, transparent, var(--sw-skeleton-shine), transparent);
  }
  @media (prefers-reduced-motion: no-preference) {
    .skl::after {
      animation: skl-shine 1.4s var(--sw-ease) infinite;
    }
  }
  @keyframes skl-shine {
    to {
      transform: translateX(100%);
    }
  }
`;
