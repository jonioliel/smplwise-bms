import { test } from '@playwright/test';

/**
 * UNIT-WINDOW-LEAK-2800: a Playwright worker runs many node-only specs in one process, so what one spec leaves on `globalThis` is there for
 * every later spec of that worker. In the full gate of 2.79 `unit-public-rfq` failed once ("offline" in place of 409): `unit-load-lab-2790`
 * had put back `window = undefined` (the name stayed), so `unit-perf-2490` took it for a window that was there before it and left its own
 * `new EventTarget()` behind, and `window.location.pathname` of the public page's client threw.
 *
 * - `keepGlobals('window', ...)` returns the function that puts the names back exactly as they were, an absent one to absent.
 * - `withGlobals({ window: {...} }, fn)` runs `fn` with these values and puts everything back, whatever `fn` does.
 * - `leavesNoGlobals()` as the last line of a spec fails that spec when it leaves something changed. `unit-page-globals-2800` asks for it in every unit
 *   spec that touches a global.
 */

/** Names a browser page has and Node does not, and the shared ones the specs replace. A spec may write only names that stand here. */
export const WATCHED = [
  'window', 'document', 'navigator', 'location', 'history', 'screen', 'localStorage', 'sessionStorage', 'customElements', 'HTMLElement', 'Element', 'Node', 'CSS',
  'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'MutationObserver', 'ResizeObserver', 'IntersectionObserver',
  'MediaSource', 'ManagedMediaSource', 'RTCPeerConnection', 'AudioContext', 'Notification', 'Image', 'Audio', 'FileReader', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'BroadcastChannel',
  'fetch', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'Date', 'crypto', 'performance',
] as const;

/** Functions of a shared object that specs replace for a while. */
const METHODS: [string, () => object, string][] = [
  ...(['now'] as const).map((m): [string, () => object, string] => [`Date.${m}`, () => Date, m]),
  ['Math.random', () => Math, 'random'],
  ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((m): [string, () => object, string] => [`console.${m}`, () => console, m]),
  ...(['createObjectURL', 'revokeObjectURL'] as const).map((m): [string, () => object, string] => [`URL.${m}`, () => URL, m]),
];

type Snapshot = Map<string, PropertyDescriptor | undefined>;

export function globalsNow(): Snapshot {
  const at: Snapshot = new Map();
  for (const name of WATCHED) at.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  for (const [label, owner, key] of METHODS) at.set(label, Object.getOwnPropertyDescriptor(owner(), key));
  return at;
}

function same(was: PropertyDescriptor | undefined, is: PropertyDescriptor | undefined): boolean {
  if (!was || !is) return was === is;
  if (is.get) return was.get === is.get;
  // Node loads some of its own globals (WebSocket) at the first read and then turns the getter into a plain value: that is not a change
  return Object.is(was.get ? was.get.call(globalThis) : was.value, is.value);
}

/** lit puts its own registry in place when a spec is the first of the worker to import a component. It belongs to the library and has to stay. */
const litRegistry = (name: string, is: PropertyDescriptor | undefined) =>
  name === 'customElements' && (is?.value as object | undefined)?.constructor?.name === 'CustomElementRegistry';

/** What differs from `was`, in words; empty when everything is as it was. */
export function globalsChanged(was: Snapshot, is: Snapshot = globalsNow()): string[] {
  const out: string[] = [];
  for (const [name, before] of was) {
    const after = is.get(name);
    if (same(before, after) || (!before && litRegistry(name, after))) continue;
    if (!after) out.push(`${name} is gone`);
    else if (before) out.push(`${name} is another one`);
    else out.push(after.value === undefined && !after.get ? `${name} stayed as an empty name (\`'${name}' in globalThis\` is true now)` : `${name} stayed`);
  }
  return out;
}

/** Remembers these globals; the returned function puts them back as they were. */
export function keepGlobals(...names: string[]): () => void {
  const was = names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)] as const);
  return () => {
    for (const [n, d] of was) {
      if (d) Object.defineProperty(globalThis, n, d);
      else delete (globalThis as Record<string, unknown>)[n];
    }
  };
}

/** Runs `fn` with these globals and puts the ones that were there back. */
export async function withGlobals<T>(values: Record<string, unknown>, fn: () => T | Promise<T>): Promise<T> {
  const back = keepGlobals(...Object.keys(values));
  try {
    for (const [n, value] of Object.entries(values)) Object.defineProperty(globalThis, n, { value, configurable: true, writable: true, enumerable: true });
    return await fn();
  } finally {
    back();
  }
}

/** The globals of the worker before its first spec that touches one: this file is imported before the first line of any of them runs. */
const atStart = globalsNow();

/** The last line of a spec: Playwright runs the `afterAll` hooks in the order they are written, so the spec's own have put everything back by then. */
export function leavesNoGlobals(): void {
  test.afterAll(() => {
    const left = globalsChanged(atStart);
    if (left.length) throw new Error(`This spec leaves changed globals behind for the next spec of its worker: ${left.join('; ')}. Use keepGlobals / withGlobals (helpers/page-globals.ts).`);
  });
}
