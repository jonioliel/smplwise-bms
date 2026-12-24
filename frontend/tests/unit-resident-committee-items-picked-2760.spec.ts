import { test, expect } from '@playwright/test';
import type { SectionCtx } from '../src/resident/registry';
import { fakeDocument, type FakeEl } from './helpers/fake-document';
import { leavesNoGlobals } from './helpers/page-globals';

// TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760: the committee's schedule values on the residents' page act in the building the member
// picked, like every other committee screen:
//  - every request of the part (the list, a value, an undo, a withdrawal, the polling's reads) names the picked building
//    (`X-Gate-Committee`); an older gate that lists no buildings: none is named;
//  - another building starts with nothing of the previous one: its values are gone from the screen at once, and an answer of the previous
//    building that lands late (a read or a write) is never drawn;
//  - a 404 is weighed by the picked building's own seat as `me` says it now, never by another building's powers.
// Node only: committee mode is drawn into a small fake document (tests/helpers/fake-document.ts), the gate answers from memory per named
// building, and - like app.ts - every drawing of the page's frame gets a context of its own with `me` as it is then.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-items-picked-2760.spec.ts
// Invented sample data only.

const can = (schedules: boolean) => ({ inquiries: true, messages: false, payments: false, schedules });
interface Place { id: string; name: string; state: 'on' | 'ask' | 'pending'; capacity: string; can: ReturnType<typeof can> }
const place = (id: string, name: string, schedules = true): Place => ({ id, name, state: 'on', capacity: 'chair', can: can(schedules) });
const ok = (value: unknown) => ({ ok: true as const, value });
const no = (status = 404, code = 'not_found') => ({ ok: false as const, failure: { status, code, retryAfter: 0, attemptsLeft: null, limit: null, offline: false } });

const value = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  id, name_he: name, name_en: name, field: 'start', kind: 'time', value: 450, min: 420, max: 540, step: 15, state: 'active',
  needs_approval: false, left_today: 3, change: null, undo: null, ...over,
});
const change = (id: string, item: string, state: string) => ({
  id, item_id: item, kind: 'change', state, from: 450, to: 465, requested_at: '2026-12-21T05:00:00Z', by_committee: true,
});
const LOBBY = 'תאורת הלובי';
const SHUTTER = 'תריס חדר הכושר';

// ---- timers: the part's own polling timers (POLL_MS: no read fails here) are kept and fired by the test; every other timer is real
const POLL_MS = 4000;
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let polls = new Map<number, () => void>();
let nextId = 1;
const settle = async (): Promise<void> => { for (let i = 0; i < 8; i++) await new Promise<void>((r) => { realSetTimeout(r, 0); }); };

let mode: typeof import('../src/resident/committee-mode');
let part: typeof import('../src/resident/committee-schedules');
let page: ReturnType<typeof fakeDocument>;
let generation = 700;

test.beforeAll(async () => {
  page = fakeDocument();
  globalThis.setTimeout = ((fn: () => void, ms?: number) => {
    if (ms === POLL_MS) { const id = nextId++; polls.set(id, fn); return id as unknown as ReturnType<typeof setTimeout>; }
    return realSetTimeout(fn, ms);
  }) as typeof setTimeout;
  globalThis.clearTimeout = ((id?: unknown) => { if (typeof id === 'number') polls.delete(id); else realClearTimeout(id as ReturnType<typeof setTimeout>); }) as typeof clearTimeout;
  mode = await import('../src/resident/committee-mode');
  part = await import('../src/resident/committee-schedules');
});
test.afterAll(() => { globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout; page.restore(); });
test.beforeEach(() => { polls = new Map(); });

interface Held { key: string; release: () => void }

/** One member's phone. `list`: the buildings `me` lists (null: an older gate that lists none); `items`: each building's values; `shut`:
 * the buildings whose item routes answer the uniform not-found; `hold`: the requests (`c/items@b1`) whose answer waits for the test. */
function world(list: Place[] | null, over: { kind?: string; items?: Record<string, unknown[]> } = {}) {
  const gate = {
    list, shut: new Set<string>(), hold: new Set<string>(), held: [] as Held[], reads: [] as string[], refreshed: 0,
    items: { b1: [value('i1', LOBBY)], b2: [value('i2', SHUTTER)], '-': [value('i1', LOBBY)], ...over.items } as Record<string, unknown[]>,
    write: ok({ change: null }) as unknown,
  };
  let root: FakeEl | null = null;
  const gen = ++generation;
  /** an answer, now or when the test releases it (the answer is the gate's at the moment it was asked) */
  const answer = <T>(key: string, r: T): Promise<T> => (gate.hold.has(key)
    ? new Promise<T>((done) => { gate.held.push({ key, release: () => done(r) }); }) : Promise.resolve(r));
  const api = {
    get: async (p: string, b?: string) => {
      const key = `${p}@${b ?? '-'}`;
      gate.reads.push(key);
      const at = gate.list?.find((x) => x.id === b) ?? gate.list?.[0];
      if (p === 'c/home') return answer(key, ok({ capacity: 'chair', can: at?.can ?? can(true), inquiries: { new: 0, open: 0 }, payments: null, messages: null }));
      if (p === 'c/items') {
        return answer(key, gate.shut.has(b ?? '-') ? no() : ok({ items: structuredClone(gate.items[b ?? '-'] ?? []), per_day: 3, undo_hours: 24 }));
      }
      return no();
    },
    send: async (m: string, p: string, _body?: unknown, b?: string) => {
      const key = `${m} ${p}@${b ?? '-'}`;
      gate.reads.push(key);
      return answer(key, gate.write);
    },
    image: async () => no(),
  };
  const meNow = () => ({
    device: { id: 'd1', kind: over.kind ?? 'android' }, cards: [],
    committee: { state: 'on', capacity: 'chair', can: gate.list?.[0]?.can ?? can(true), ...(gate.list ? { buildings: gate.list } : {}) },
  });
  /** the page's frame: a new context with `me` as it is now, the tab's section on the page (app.ts render) */
  const frame = (): void => {
    const ctx = {
      lang: 'he', online: true, generation: gen, me: meNow(), api, saved: { read: () => null, write: () => {} }, t: (w: { he: string }) => w.he,
      go: () => {}, rerender: frame, refreshMe: async () => { gate.refreshed++; frame(); },
    };
    root = mode.renderCommittee(ctx as unknown as SectionCtx) as unknown as FakeEl;
    page.show(root);
  };
  const one = (name: string, v?: string): FakeEl => {
    const el = root!.having(name, v)[0];
    expect(el, `${name}=${v ?? ''}`).toBeTruthy();
    return el;
  };
  const press = async (action: string): Promise<void> => { one('data-action', action).fire('click'); await settle(); };
  return {
    gate, frame, one, press,
    start: async () => { frame(); await settle(); },
    pick: async (id: string) => { one('data-building', id).fire('click'); await settle(); },
    view: () => root!.getAttribute('data-view'),
    text: () => root!.textContent,
    /** the values on the screen now */
    shown: () => root!.having('data-item').map((el) => el.getAttribute('data-item')),
    has: (name: string, v?: string) => root!.having(name, v).length > 0,
    /** the item requests since `from`, as `path@building` */
    asked: (from = 0) => gate.reads.slice(from).filter((r) => r.includes('c/items')),
    release: async (key: string) => {
      const i = gate.held.findIndex((x) => x.key === key);
      expect(i, `held: ${key}`).toBeGreaterThanOrEqual(0);
      gate.held.splice(i, 1)[0].release();
      await settle();
    },
    poll: async () => { const fns = [...polls.values()]; polls.clear(); for (const fn of fns) fn(); await settle(); },
  };
}

test.describe('TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 the schedule values act in the picked building', () => {
  test('every request of the part names the picked building: the list, a value, a withdrawal, an undo and the polling', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    await w.press('schedules');
    expect(w.shown()).toEqual(['i1']);
    expect(w.asked()).toEqual(['c/items@b1']); // the first building is named from the first read
    await w.press('back');
    await w.pick('b2');
    const from = w.gate.reads.length;
    await w.press('schedules');
    expect(w.shown()).toEqual(['i2']);
    // a value: asked for, then being carried out - the polling reads again
    await w.press('more');
    await w.press('check');
    w.gate.items.b2 = [value('i2', SHUTTER, { change: change('c1', 'i2', 'queued') })];
    await w.press('send');
    expect(w.has('data-request', 'queued')).toBe(true);
    expect(polls.size, 'a request moves: the part polls').toBe(1);
    await w.poll();
    // the request is withdrawn; later one was made and is undone
    await w.press('withdraw');
    w.gate.items.b2 = [value('i2', SHUTTER, { value: 465, change: change('c2', 'i2', 'applied'), undo: { change_id: 'c2', to: 450, until: null } })];
    await w.press('withdraw-confirm');
    await w.press('undo');
    expect(w.asked(from)).toEqual(['c/items@b2', 'POST c/items/i2/value@b2', 'c/items@b2', 'c/items@b2', 'POST c/items/i2/withdraw@b2',
      'c/items@b2', 'POST c/items/i2/undo@b2', 'c/items@b2']);
  });

  test('another building starts with nothing of the previous one: its values are gone while the new list is on its way', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    await w.press('schedules');
    await w.press('more'); // a chosen value of building A, not sent
    expect(w.text()).toContain(LOBBY);
    await w.press('back');
    await w.pick('b2');
    w.gate.hold.add('c/items@b2');
    await w.press('schedules');
    expect(w.view()).toBe('items');
    expect(w.shown(), 'nothing of building A while building B is read').toEqual([]);
    expect(w.text()).not.toContain(LOBBY);
    await w.release('c/items@b2');
    expect(w.shown()).toEqual(['i2']);
    expect(w.one('data-value').getAttribute('data-value')).toBe('450'); // building B's own value, no draft of building A
  });

  test('a late answer of the previous building is never drawn: its list, and the end of a request sent there', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    w.gate.hold.add('c/items@b1');
    await w.press('schedules'); // building A's list is on its way
    expect(w.shown()).toEqual([]);
    await w.press('back');
    await w.pick('b2');
    await w.press('schedules');
    expect(w.shown()).toEqual(['i2']);
    await w.release('c/items@b1'); // building A's list lands now
    expect(w.shown(), 'building B stays on the screen').toEqual(['i2']);
    expect(w.text()).not.toContain(LOBBY);

    // a request sent in building A whose answer (a refusal) lands after building B was opened
    w.gate.hold.clear();
    await w.press('back');
    await w.pick('b1');
    await w.press('schedules');
    await w.press('more');
    await w.press('check');
    w.gate.hold.add('POST c/items/i1/value@b1');
    w.gate.write = no(409, 'value_moved');
    await w.press('send');
    await w.press('edit'); // back to the value, then home, while the answer is on its way
    await w.press('back');
    await w.pick('b2');
    await w.press('schedules');
    const from = w.gate.reads.length;
    await w.release('POST c/items/i1/value@b1');
    expect(w.shown()).toEqual(['i2']);
    expect(w.has('role', 'status'), 'no notice of the other building\'s request').toBe(false);
    expect(w.asked(from), 'and nothing is read again for it').toEqual([]);
  });

  test('the part itself belongs to one building: drawn for another building of the same person, it reads again and shows nothing old', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    await w.press('schedules');
    expect(w.shown()).toEqual(['i1']);
    const reads: string[] = [];
    const ctx = {
      lang: 'he', online: true, generation, me: { device: { id: 'd1', kind: 'android' }, cards: [], committee: null }, t: (x: { he: string }) => x.he,
      api: { get: async (p: string, b?: string) => { reads.push(`${p}@${b ?? '-'}`); return no(500, 'x'); } }, rerender: () => {}, refreshMe: async () => {},
    } as unknown as SectionCtx;
    const drawn = part.renderSchedules(ctx, () => {}, 'b2').map((n) => (n as unknown as FakeEl | null)?.textContent ?? '').join(' ');
    expect(drawn).not.toContain(LOBBY);
    expect(reads).toEqual(['c/items@b2']);
    await settle();
    part.resetSchedules();
  });

  test('a 404 where `me` says the picked building\'s seat may no longer change schedules: back to that building\'s home, never the other building\'s powers', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    await w.pick('b2');
    // the management took the schedules from building B's seat meanwhile; building A's seat keeps them
    w.gate.shut.add('b2');
    const from = w.gate.reads.length;
    w.gate.hold.add('c/items@b2');
    await w.press('schedules');
    w.gate.list = [place('b1', 'מגדל האלה'), place('b2', 'בית הדקל', false)];
    await w.release('c/items@b2');
    expect(w.gate.refreshed).toBe(1);
    expect([...new Set(w.asked(from))]).toEqual(['c/items@b2']);
    expect(w.view(), 'building A\'s powers do not count').toBe('home');
    expect(w.has('data-schedules-blocked')).toBe(false);
    expect(w.one('data-building', 'b2').getAttribute('aria-pressed')).toBe('true');
    expect(w.has('data-action', 'schedules'), 'building B\'s home offers no schedule changes now').toBe(false);
  });

  test('the approval of this phone was taken back in the picked building: the request for an approval is shown, and once approved its home', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    await w.pick('b2');
    w.gate.shut.add('b2');
    w.gate.hold.add('c/items@b2');
    const from = w.gate.reads.length;
    await w.press('schedules');
    w.gate.list = [place('b1', 'מגדל האלה'), { ...place('b2', 'בית הדקל'), state: 'ask' }];
    await w.release('c/items@b2');
    expect(w.view()).toBe('ask');
    expect([...new Set(w.asked(from))]).toEqual(['c/items@b2']);
    w.gate.shut.clear();
    w.gate.list = [place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')];
    await w.start();
    expect(w.view()).toBe('home');
    expect(w.has('data-schedules-blocked')).toBe(false);
  });

  test('a 404 while the picked building\'s seat still may: this phone may not - said there, though the first building\'s seat never could', async () => {
    const w = world([place('b1', 'מגדל האלה', false), place('b2', 'בית הדקל')], { kind: 'browser' });
    await w.start();
    expect(w.has('data-action', 'schedules'), 'building A\'s seat may not change schedules').toBe(false);
    await w.pick('b2');
    w.gate.shut.add('b2');
    const from = w.gate.reads.length;
    await w.press('schedules');
    expect(w.asked(from)).toEqual(['c/items@b2', 'c/items@b2']); // asked once more, after `me`
    expect(w.view()).toBe('items');
    expect(w.one('data-schedules-blocked').textContent).toContain('רק מאפליקציית הדיירים');
  });

  test('an older gate that lists no buildings: no building is named, as before', async () => {
    const w = world(null);
    await w.start();
    await w.press('schedules');
    expect(w.shown()).toEqual(['i1']);
    expect(w.asked()).toEqual(['c/items@-']);
  });

  // SCREEN-FIXES-2780: the last look before the request leaves names the building it acts in, like the reply, the payment and the message
  test('the review before sending names the picked building - the value screen, a member of one building and an older gate do not need it', async () => {
    const w = world([place('b1', 'מגדל האלה'), place('b2', 'בית הדקל')]);
    await w.start();
    for (const [id, name] of [['b1', 'מגדל האלה'], ['b2', 'בית הדקל']] as const) {
      await w.pick(id);
      await w.press('schedules');
      await w.press('more');
      await w.press('check');
      expect(w.one('data-review').having('data-where').map((el) => [el.getAttribute('data-where'), el.textContent])).toEqual([[id, `הבניין: ${name}`]]);
      expect(w.one('data-where').having('dir', 'auto').map((el) => el.textContent), 'the name keeps its own direction').toEqual([name]);
      await w.press('edit');
      await w.press('back');
    }
    for (const list of [[place('b1', 'מגדל האלה')], null]) {
      const one = world(list);
      await one.start();
      await one.press('schedules');
      await one.press('more');
      await one.press('check');
      expect(one.has('data-review'), 'the review is on the screen').toBe(true);
      expect(one.has('data-where')).toBe(false);
    }
  });
});

// REVIEW-FIX-2760, finding 7 (docs/changes/REVIEW-FIX-2760.md): the value on the screen is known by its id. The list is read again under the
// member's hand - by the polling, while another value's request is carried out - and a value opened or removed meanwhile moves the places.
test.describe('the value on the screen stays the same value when the list changes', () => {
  const POOL = 'משאבת הבריכה';
  const three = (first: Record<string, unknown> = {}) => [value('i1', LOBBY, first), value('i2', SHUTTER), value('i3', POOL)];
  const second = async (w: ReturnType<typeof world>): Promise<void> => {
    await w.start();
    await w.press('schedules');
    await w.press('next');
    expect(w.shown()).toEqual(['i2']);
  };

  test('a value before it is removed while a new value is being checked: the same value is asked for, never its neighbour', async () => {
    const w = world(null, { items: { '-': three({ change: change('c1', 'i1', 'applying') }) } });
    await second(w);
    await w.press('more');
    await w.press('check');
    expect(w.has('data-review', 'i2')).toBe(true);
    w.gate.items['-'] = three().slice(1); // the first value was withdrawn: the second one is in the first place now
    await w.poll();
    expect(w.has('data-review', 'i2'), 'the check still shows the value the member set').toBe(true);
    const from = w.gate.reads.length;
    await w.press('send');
    expect(w.gate.reads.slice(from)[0]).toBe('POST c/items/i2/value@-');
  });

  test('a value opened before it: the screen and the place in the list follow the value', async () => {
    const w = world(null, { items: { '-': three({ change: change('c1', 'i1', 'applying') }) } });
    await second(w);
    await w.press('more');
    w.gate.items['-'] = [value('i0', 'דלת החניון'), ...three()];
    await w.poll();
    expect(w.shown()).toEqual(['i2']);
    expect(w.one('data-value').getAttribute('data-value'), 'the new value the member set is still there').toBe('465');
    expect(w.text()).toContain('3 מתוך 4');
  });

  test('the value itself is removed: nothing of it - a new value, a check, a withdrawal to confirm - passes to the value shown instead', async () => {
    const w = world(null, { items: { '-': three({ change: change('c1', 'i1', 'applying') }) } });
    await second(w);
    await w.press('more');
    await w.press('check');
    w.gate.items['-'] = [value('i1', LOBBY), value('i3', POOL)];
    await w.poll();
    expect(w.has('data-review')).toBe(false);
    expect(w.shown()).toEqual(['i3']);
    expect(w.one('data-value').getAttribute('data-value')).toBe('450');

    const v = world(null, { items: { '-': [value('i1', LOBBY, { change: change('c1', 'i1', 'queued') }), value('i2', SHUTTER, { change: change('c2', 'i2', 'queued') })] } });
    await v.start();
    await v.press('schedules');
    await v.press('withdraw');
    expect(v.has('data-action', 'withdraw-confirm')).toBe(true);
    v.gate.items['-'] = [value('i2', SHUTTER, { change: change('c2', 'i2', 'queued') })];
    await v.poll();
    expect(v.shown()).toEqual(['i2']);
    expect(v.has('data-action', 'withdraw-confirm'), 'the other value\'s request is not one press from being withdrawn').toBe(false);
  });

  // finding 1: a request that waited for a manager ends `expired` with any reason of a request that was not carried out
  test('a waiting request that was closed says why, in the words of a request that was not carried out', async () => {
    const why = async (reason: string): Promise<string> => {
      const w = world(null, { items: { '-': [value('i1', LOBBY, { change: { ...change('c1', 'i1', 'expired'), reason } })] } });
      await w.start();
      await w.press('schedules');
      return w.one('data-request', 'expired').textContent;
    };
    expect(await why('item_paused')).toContain('ההנהלה השהתה את השינויים');
    expect(await why('out_of_bound')).toContain('מחוץ לגבולות');
    expect(await why('seat_lost')).toContain('כבר לא מאושרים');
    expect(await why('needs_exposure')).toContain('הערך נעצר לפני הביצוע');
    expect(await why('not_approved')).toContain('לא אושרה בתוך 24 שעות');
  });
});

leavesNoGlobals();
