import { test, expect } from '@playwright/test';
import type { SectionCtx } from '../src/resident/registry';

// TENANTS-COMMITTEE-SCHEDULES-RESET-2750 (review R10 of TENANTS-COMMITTEE-SCHEDULES-UI-2750): committee mode's reset must reach the
// schedule-values part, so after a sign-out, an ended device or another building nothing of the previous one stays in the part's
// memory (its list, its draft, its polling timer). Node only, with a tiny stand-in for the page's DOM; invented sample data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-schedules-reset-2750.spec.ts

// ---- a tiny DOM: elements remember attributes, listeners and children; anything else is a no-op
class El {
  attrs = new Map<string, string>();
  listeners = new Map<string, ((e: unknown) => void)[]>();
  kids: unknown[] = [];
  className = '';
  constructor(public tag: string) {
    return new Proxy(this, { get: (t, k, r) => (k in t || typeof k === 'symbol' || k === 'then' ? Reflect.get(t, k, r) : () => undefined) });
  }
  setAttribute(k: string, v: string): void { this.attrs.set(k, v); }
  addEventListener(ev: string, fn: (e: unknown) => void): void { this.listeners.set(ev, [...(this.listeners.get(ev) ?? []), fn]); }
  appendChild(c: unknown): unknown { this.kids.push(c); return c; }
  append(...c: unknown[]): void { this.kids.push(...c); }
  replaceChildren(...c: unknown[]): void { this.kids = c; }
  find(pred: (e: El) => boolean): El | null {
    if (pred(this)) return this;
    for (const k of this.kids) if (k instanceof El) { const f = k.find(pred); if (f) return f; }
    return null;
  }
}
const byAction = (root: El, a: string): El | null => root.find((e) => e.attrs.get('data-action') === a);

// ---- timers: the part's own (4 s and slower) polling timers are the ones counted
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let live = new Map<number, number>();
let nextId = 1;
const flush = (): Promise<void> => new Promise((r) => realSetTimeout(r, 5));

const ITEM = {
  id: 'a1', name_he: 'פתיחה', name_en: 'Opening', field: 'start', kind: 'time', value: 450, min: 420, max: 540, step: 15, state: 'active',
  needs_approval: false, left_today: 2, undo: null,
  change: { id: 'c1', kind: 'change', state: 'applying', from: 450, to: 465, requested_at: '2026-12-20T05:00:00Z', by_committee: true },
};

interface Rig { ctx: SectionCtx; reads: () => number; draw: () => El }
function ctxOf(generation: number, deviceId: string, counter: { n: number }): SectionCtx {
  let ctx: SectionCtx;
  ctx = {
    lang: 'en', online: true, generation,
    me: { device: { id: deviceId, kind: 'app' }, committee: { state: 'on', can: { schedules: true } } },
    api: {
      get: async (path: string) => {
        if (path === 'c/items') { counter.n++; return { ok: true, value: { items: [ITEM], per_day: 3, undo_hours: 24 } }; }
        return { ok: true, value: { can: { schedules: true }, inquiries: { new: 0, open: 0 }, payments: null, messages: null } };
      },
      send: async () => ({ ok: false, failure: { status: 500 } }),
    },
    saved: { read: () => null, write: () => undefined },
    t: (w: { he: string; en: string }) => w.en,
    go: () => undefined, rerender: () => undefined, refreshMe: async () => undefined,
    setLang: () => undefined, signout: async () => true, update: null, installUpdate: () => undefined, appVersion: null,
  } as unknown as SectionCtx;
  return ctx;
}

let mode: typeof import('../src/resident/committee-mode');
let part: typeof import('../src/resident/committee-schedules');
const counter = { n: 0 };
let current: SectionCtx;
let drawn: El | null = null;

test.beforeAll(async () => {
  const doc = {
    hidden: false, adoptedStyleSheets: [] as unknown[],
    createElement: (t: string) => new El(t), createElementNS: (_n: string, t: string) => new El(t), createTextNode: (s: string) => ({ text: s }),
    addEventListener: () => undefined,
    querySelector: (sel: string) => (sel.includes('data-view="items"') ? {} : null),
  };
  Object.assign(globalThis, { document: doc });
  globalThis.setTimeout = ((fn: () => void, ms?: number) => {
    if ((ms ?? 0) >= 4000) { const id = nextId++; live.set(id, ms ?? 0); return id as unknown as ReturnType<typeof setTimeout>; }
    return realSetTimeout(fn, ms);
  }) as typeof setTimeout;
  globalThis.clearTimeout = ((id?: unknown) => { if (typeof id === 'number') live.delete(id); else realClearTimeout(id as ReturnType<typeof setTimeout>); }) as typeof clearTimeout;
  mode = await import('../src/resident/committee-mode');
  part = await import('../src/resident/committee-schedules');
});
test.afterAll(() => { globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout; });

/** One signed-in committee member who opens the schedules screen and has a request in motion (the part holds a list and polls). */
async function openSchedules(generation: number, deviceId: string): Promise<void> {
  live = new Map();
  counter.n = 0;
  current = ctxOf(generation, deviceId, counter);
  (current as { rerender: () => void }).rerender = () => { drawn = mode.renderCommittee(current) as unknown as El; };
  drawn = mode.renderCommittee(current) as unknown as El; // home asks for its answer
  await flush();
  drawn = mode.renderCommittee(current) as unknown as El; // home drawn
  byAction(drawn, 'schedules')!.listeners.get('click')![0]({});
  await flush(); await flush(); await flush(); // the part is loaded, the list is read
  expect(counter.n, 'the part read its list').toBeGreaterThanOrEqual(1);
  expect(live.size, 'a request is moving: the part polls').toBe(1);
}

for (const [name, nextGeneration, nextDevice] of [
  ['a sign-out (a new generation of the page)', 2, 'dev-1'],
  ['a device the gate ended (another device record)', 1, 'dev-2'],
  ['another building (another device record, a new generation)', 2, 'dev-9'],
] as const) {
  test(`after ${name} committee mode's reset leaves nothing in the schedule-values part: no list, no timer`, async () => {
    await openSchedules(1, 'dev-1');
    const readsBefore = counter.n;
    // the next person on the page: committee mode draws for a new owner (it does not draw the part again; the seat is gone)
    const next = ctxOf(nextGeneration, nextDevice, counter);
    (next as { me: unknown }).me = { device: { id: nextDevice, kind: 'app' }, committee: null };
    mode.renderCommittee(next);
    expect(live.size, 'no polling timer is left running').toBe(0);
    // the part holds no list of the previous one: drawn again for the old owner it must read again, not show the old answer
    part.renderSchedules(current, () => undefined);
    await flush();
    expect(counter.n, 'the old list was dropped (the part reads again)').toBeGreaterThan(readsBefore);
  });
}

test('resetSchedules (the one function committee mode calls) drops the list and stops the timer', async () => {
  await openSchedules(1, 'dev-1');
  expect(typeof part.resetSchedules).toBe('function');
  part.resetSchedules();
  expect(live.size).toBe(0);
  const before = counter.n;
  part.renderSchedules(current, () => undefined);
  await flush();
  expect(counter.n).toBeGreaterThan(before);
});
