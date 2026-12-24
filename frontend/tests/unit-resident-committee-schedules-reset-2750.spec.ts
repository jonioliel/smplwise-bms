import { test, expect } from '@playwright/test';
import type { SectionCtx } from '../src/resident/registry';
import { fakeDocument, type FakeEl } from './helpers/fake-document';
import { leavesNoGlobals } from './helpers/page-globals';

// TENANTS-COMMITTEE-SCHEDULES-RESET-2750 (review R10 of TENANTS-COMMITTEE-SCHEDULES-UI-2750): committee mode's reset must reach the
// schedule-values part, so after a sign-out, an ended device or another building nothing of the previous one stays in the part's
// memory (its list, its draft, its polling timer). Node only, with a tiny stand-in for the page's DOM; invented sample data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-schedules-reset-2750.spec.ts

// ---- the page: a small fake document (tests/helpers/fake-document.ts). RELEASE-2750-TRAIN, with TENANTS-COMMITTEE-MODE-REDRAW-2750:
// committee mode keeps one section and patches it while it is on the page, so the frame below puts it on the page as app.ts does
const byAction = (root: FakeEl, a: string): FakeEl | null => root.having('data-action', a)[0] ?? null;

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

function ctxOf(generation: number, deviceId: string, counter: { n: number }): SectionCtx {
  const ctx = {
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
let drawn: FakeEl | null = null;
let page: ReturnType<typeof fakeDocument>;
/** the page's frame draws the committee tab: its section, on the page */
const frame = (): void => {
  drawn = mode.renderCommittee(current) as unknown as FakeEl;
  page.show(drawn);
};

test.beforeAll(async () => {
  page = fakeDocument();
  globalThis.setTimeout = ((fn: () => void, ms?: number) => {
    if ((ms ?? 0) >= 4000) { const id = nextId++; live.set(id, ms ?? 0); return id as unknown as ReturnType<typeof setTimeout>; }
    return realSetTimeout(fn, ms);
  }) as typeof setTimeout;
  globalThis.clearTimeout = ((id?: unknown) => { if (typeof id === 'number') live.delete(id); else realClearTimeout(id as ReturnType<typeof setTimeout>); }) as typeof clearTimeout;
  mode = await import('../src/resident/committee-mode');
  part = await import('../src/resident/committee-schedules');
});
test.afterAll(() => { globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout; page.restore(); });

/** One signed-in committee member who opens the schedules screen and has a request in motion (the part holds a list and polls). */
async function openSchedules(generation: number, deviceId: string): Promise<void> {
  live = new Map();
  counter.n = 0;
  current = ctxOf(generation, deviceId, counter);
  (current as { rerender: () => void }).rerender = frame;
  frame(); // home asks for its answer
  await flush();
  frame(); // home drawn
  byAction(drawn!, 'schedules')!.fire('click');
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

leavesNoGlobals();
