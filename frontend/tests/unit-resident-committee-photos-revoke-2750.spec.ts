import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as part from '../src/resident/committee-mode';
import type { SectionCtx } from '../src/resident/registry';

// TENANTS-COMMITTEE-PHOTOS-PHONE-2750, security review F1/F2: a committee photo's object URL lives only while its conversation is on the
// screen. Leaving the conversation (back to the list, another conversation), the seat's not-found, a withdrawn approval, leaving the tab
// and a sign-out each revoke it. Node only: committee mode is drawn into a small fake document (no browser), the gate answers from
// memory, and URL.createObjectURL / URL.revokeObjectURL are counted. The frame's side (app.ts tells the tab it was left) is pinned here by
// its source and measured in the committee evidence (evidence-resident-committee-2740.spec.ts, the live object URLs of the page).
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-photos-revoke-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (name: string): string => readFileSync(path.join(RES, name), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9]);

// ---------------------------------------------------------------- a small fake document: what dom.ts and committee-mode.ts use

class FakeNode {
  parentNode: FakeEl | null = null;
  get textContent(): string { return ''; }
  remove(): void {
    const p = this.parentNode;
    if (!p) return;
    p.childNodes.splice(p.childNodes.indexOf(this), 1);
    this.parentNode = null;
  }
}

class FakeText extends FakeNode {
  constructor(readonly data: string) { super(); }
  override get textContent(): string { return this.data; }
}

class FakeEl extends FakeNode {
  childNodes: FakeNode[] = [];
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, Array<(e: unknown) => void>>();
  className = '';
  src = '';
  alt = '';
  decoding = '';
  value = '';
  constructor(readonly tagName: string) { super(); }
  setAttribute(k: string, v: string): void { this.attrs.set(k, String(v)); }
  getAttribute(k: string): string | null { return this.attrs.get(k) ?? null; }
  removeAttribute(k: string): void { this.attrs.delete(k); }
  addEventListener(type: string, fn: (e: unknown) => void): void { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  appendChild<T extends FakeNode>(c: T): T {
    c.remove();
    c.parentNode = this;
    this.childNodes.push(c);
    return c;
  }
  append(...cs: Array<FakeNode | string>): void { for (const c of cs) this.appendChild(typeof c === 'string' ? new FakeText(c) : c); }
  replaceChildren(...cs: Array<FakeNode | string>): void {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    this.append(...cs);
  }
  get firstElementChild(): FakeEl | null { return (this.childNodes.find((c) => c instanceof FakeEl) as FakeEl | undefined) ?? null; }
  override get textContent(): string { return this.childNodes.map((c) => c.textContent).join(''); }
  focus(): void {}
  /** every element below this one, in document order */
  all(): FakeEl[] {
    return this.childNodes.flatMap((c) => (c instanceof FakeEl ? [c, ...c.all()] : []));
  }
}

/** The page's root while a test draws: document.querySelector finds an element of the last `[name="value"]` of a selector in it. */
let shown: FakeEl | null = null;

function select(selector: string): FakeEl | null {
  const parts = [...selector.matchAll(/\[([a-z-]+)(?:="([^"]*)")?\]/g)];
  const last = parts[parts.length - 1];
  if (!last || !shown) return null;
  return [shown, ...shown.all()].find((el) => (last[2] === undefined ? el.attrs.has(last[1]) : el.getAttribute(last[1]) === last[2])) ?? null;
}

const fakeDocument = {
  createElement: (tag: string) => new FakeEl(tag),
  createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
  createTextNode: (text: string) => new FakeText(text),
  querySelector: (selector: string) => select(selector),
  adoptedStyleSheets: [] as unknown[],
};

// ---------------------------------------------------------------- the gate, from memory

type Answer = { ok: true; value: unknown } | { ok: false; failure: { status: number; code: string; retryAfter: number; attemptsLeft: null; limit: null; offline: boolean } };
const ok = (value: unknown): Answer => ({ ok: true, value });
const no = (status = 404, code = 'not_found'): Answer => ({ ok: false, failure: { status, code, retryAfter: 0, attemptsLeft: null, limit: null, offline: false } });
const CAN = { inquiries: true, messages: false, payments: false, schedules: false };
const ITEM = (id: string, subject: string) => ({ id, subject, unit: '4', name: 'יעל כהן', state: 'open', own: false, updated_at: '2027-02-27T08:00:00Z', revision: 1 });
const MSG = (id: string, photo: string | null) => ({ id, author: 'resident', mine: false, text: 'נזילה בחדר המדרגות', at: '2027-02-27T07:30:00Z', photo: photo ? { id: photo } : null });
/** q1 and q2 carry one photo each; q3 carries two on the same page */
const CONVERSATIONS: Record<string, unknown[]> = { q1: [MSG('m1', 'ph1')], q2: [MSG('m2', 'ph2')], q3: [MSG('m3a', 'ph3'), MSG('m3b', 'ph4')] };

function answerOf(p: string): Answer {
  if (p === 'c/home') return ok({ capacity: 'chair', can: CAN, inquiries: { new: 0, open: 3 }, payments: null, messages: null });
  if (p === 'c/inquiries') return ok({ page: 0, pages: 1, open: 3, new: 0, items: [ITEM('q1', 'המעלית'), ITEM('q2', 'הלובי'), ITEM('q3', 'הגג')] });
  const one = /^c\/inquiries\/(q\d)$/.exec(p);
  if (one) return ok({ inquiry: ITEM(one[1], 'פנייה'), messages: CONVERSATIONS[one[1]] });
  return no();
}

let generation = 100;

/** Committee mode drawn into the fake document for one person, the gate answering from memory, the object URLs counted. */
function world() {
  const live = new Set<string>();
  const made: string[] = [];
  const reads: string[] = [];
  const down = new Set<string>();
  const seat = { committee: { state: 'on', capacity: 'chair', can: CAN } as Record<string, unknown> | null, closed: false };
  let meAnswered: (() => void) | null = null;
  /** what the gate's `me` says next: the seat as it is, a withdrawn approval, or no committee at all */
  let nextMe: () => void = () => {};
  URL.createObjectURL = ((b: Blob) => {
    expect(b.type).toBe('image/jpeg');
    const u = `blob:test/${made.length + 1}`;
    made.push(u);
    live.add(u);
    return u;
  }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = ((u: string) => { live.delete(u); }) as typeof URL.revokeObjectURL;
  const ctx = {
    lang: 'he',
    online: true,
    generation: ++generation,
    get me() { return { device: { id: 'd1' }, cards: [], ...(seat.committee ? { committee: seat.committee } : {}) }; },
    api: {
      get: async (p: string) => { reads.push(p); return seat.closed ? no() : answerOf(p); },
      send: async (m: string, p: string) => { reads.push(`${m} ${p}`); return seat.closed ? no() : no(409, 'inquiry_moved'); },
      image: async (p: string) => {
        reads.push(p);
        return seat.closed || down.has(p.split('/').pop()!) ? no() : ok(new Blob([JPEG], { type: 'image/jpeg' }));
      },
    },
    saved: { read: () => null, write: () => {} },
    t: (w: { he: string }) => w.he,
    go: () => {},
    // the frame draws the committee tab while `me` carries committee; when it no longer does, the tab is gone and the frame tells it so
    rerender: () => {
      if (seat.committee) shown = part.renderCommittee(ctx as unknown as SectionCtx) as unknown as FakeEl;
      else (part as { leaveCommittee?: (ended: boolean) => void }).leaveCommittee?.(false);
    },
    refreshMe: () => new Promise<void>((resolve) => { meAnswered = () => { nextMe(); resolve(); ctx.rerender(); }; }),
  };
  const settle = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };
  const find = (name: string, value: string, nth = 0): FakeEl => {
    const el = [shown!, ...shown!.all()].filter((x) => x.getAttribute(name) === value)[nth];
    expect(el, `${name}=${value}`).toBeTruthy();
    return el;
  };
  const click = async (el: FakeEl): Promise<void> => {
    for (const fn of el.listeners.get('click') ?? []) fn({ target: el, preventDefault() {} });
    await settle();
  };
  return {
    ctx, live, made, reads, down, seat,
    settle,
    view: () => shown!.getAttribute('data-view'),
    press: (action: string, nth = 0) => click(find('data-action', action, nth)),
    photo: (id: string) => find('data-photo', id),
    pressPhoto: (id: string) => click(find('data-photo', id)),
    /** the gate answers the pending `me` (after the step that asked for it) */
    answerMe: async (then: () => void = () => {}) => {
      nextMe = then;
      expect(meAnswered, '`me` was asked').toBeTruthy();
      meAnswered!();
      meAnswered = null;
      await settle();
    },
    meAsked: () => meAnswered !== null,
    start: async () => { ctx.rerender(); await settle(); },
  };
}

const ORIGINAL = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, document: (globalThis as { document?: unknown }).document };

test.describe('TENANTS-COMMITTEE-PHOTOS-PHONE-2750 a committee photo lives only while its conversation is on the screen (review F1/F2)', () => {
  test.beforeEach(() => { (globalThis as { document?: unknown }).document = fakeDocument; });
  test.afterEach(() => {
    URL.createObjectURL = ORIGINAL.create;
    URL.revokeObjectURL = ORIGINAL.revoke;
    (globalThis as { document?: unknown }).document = ORIGINAL.document;
    shown = null;
  });

  test('back to the list, or another conversation, revokes the photo; its own large view and paging keep it', async () => {
    const w = world();
    await w.start();
    expect(w.view()).toBe('home');
    await w.press('inquiries');
    await w.press('open', 0); // q1
    expect(w.photo('ph1').getAttribute('data-state')).toBe('ready');
    expect(w.live.size).toBe(1);
    // the photo large and closed again is the same conversation: kept, not read again
    await w.pressPhoto('ph1');
    expect(w.view()).toBe('photo');
    await w.press('photo-close');
    expect(w.view()).toBe('conv');
    expect(w.live.size).toBe(1);
    expect(w.reads.filter((r) => r.endsWith('/photos/ph1'))).toHaveLength(1);
    // back to the list: the conversation is no longer on the screen, nor is its photo in memory
    await w.press('back');
    expect(w.view()).toBe('inq');
    expect(w.live.size).toBe(0);
    // another conversation: only its own photo lives
    await w.press('open', 1); // q2
    expect(w.photo('ph2').getAttribute('data-state')).toBe('ready');
    expect([...w.live]).toEqual([w.made[1]]);
    expect(w.made).toHaveLength(2);
  });

  test('a committee read\'s not-found (the seat closed) revokes the photo at once, before `me` answers', async () => {
    const w = world();
    await w.start();
    await w.press('inquiries');
    await w.press('open', 0);
    expect(w.live.size).toBe(1);
    w.seat.closed = true; // the management ended the membership meanwhile
    await w.press('close');
    await w.press('close-confirm');
    expect(w.reads).toContain('POST c/inquiries/q1/close');
    expect(w.meAsked()).toBe(true);
    expect(w.view()).toBe('gone');
    expect(w.live.size).toBe(0);
    await w.answerMe(() => { w.seat.committee = null; });
    expect(w.live.size).toBe(0);
  });

  test('a photo\'s own not-found: an open seat keeps the conversation and its other photo; a withdrawn approval or a closed seat revokes it', async () => {
    // the seat is still open: the conversation stays, the other photo with it, the missing one offers to try again
    const open = world();
    open.down.add('ph4');
    await open.start();
    await open.press('inquiries');
    await open.press('open', 2); // q3: ph3 and ph4 on one page
    expect(open.photo('ph3').getAttribute('data-state')).toBe('ready');
    expect(open.photo('ph4').getAttribute('data-state')).toBe('failed');
    await open.answerMe();
    expect(open.view()).toBe('conv');
    expect(open.live.size).toBe(1);
    // the approval of this phone was withdrawn: the tab shows the approval screen, and the photo goes
    const ask = world();
    ask.down.add('ph4');
    await ask.start();
    await ask.press('inquiries');
    await ask.press('open', 2);
    expect(ask.live.size).toBe(1);
    await ask.answerMe(() => { ask.seat.committee = { state: 'ask', capacity: 'chair', can: CAN }; });
    expect(ask.view()).toBe('ask');
    expect(ask.live.size).toBe(0);
    // the membership ended: `me` carries no committee, the frame takes the tab away and tells it so - the photo goes
    const ended = world();
    ended.down.add('ph4');
    await ended.start();
    await ended.press('inquiries');
    await ended.press('open', 2);
    expect(ended.live.size).toBe(1);
    await ended.answerMe(() => { ended.seat.committee = null; });
    expect(ended.live.size).toBe(0);
  });

  test('leaving the tab revokes the photo and coming back reads it again; a sign-out forgets everything of committee mode', async () => {
    const leave = (part as { leaveCommittee?: (ended: boolean) => void }).leaveCommittee;
    expect(typeof leave, 'committee-mode exports leaveCommittee').toBe('function');
    const w = world();
    await w.start();
    await w.press('inquiries');
    await w.press('open', 0);
    expect(w.live.size).toBe(1);
    leave!(false); // another tab
    expect(w.live.size).toBe(0);
    await w.start(); // the committee tab again: the same conversation, its photo read again
    expect(w.view()).toBe('conv');
    expect(w.photo('ph1').getAttribute('data-state')).toBe('ready');
    expect(w.live.size).toBe(1);
    expect(w.reads.filter((r) => r.endsWith('/photos/ph1'))).toHaveLength(2);
    leave!(true); // a sign-out (or a device the gate ended): nothing of this person stays, the photo first
    expect(w.live.size).toBe(0);
    const homes = w.reads.filter((r) => r === 'c/home').length;
    await w.start();
    expect(w.view()).toBe('home'); // committee mode starts again from its home, its answers read again
    expect(w.reads.filter((r) => r === 'c/home')).toHaveLength(homes + 1);
  });

  test('the frame tells the tab it was left: another tab, a screen that is not the app, a sign-out or an ended device', () => {
    expect(code('registry.ts')).toMatch(/leave\?\(ended: boolean\): void;/);
    expect(code('section-committee.ts')).toMatch(/leave: \(ended\) => part\?\.leaveCommittee\(ended\)/);
    const app = code('app.ts');
    // every new generation (a sign-out, a device the gate ended) tells every section that the person is gone
    expect([...app.matchAll(/this\.generation \+= 1;/g)]).toHaveLength(1);
    expect(app).toMatch(/private newGeneration\(\): void \{\s*this\.generation \+= 1;\s*this\.leave\(true\);/);
    expect([...app.matchAll(/this\.newGeneration\(\);/g)].length).toBeGreaterThanOrEqual(3);
    // the tab drawn last hears it when another is drawn, and when the page draws a screen that is not the app
    expect(app).toMatch(/if \(this\.drawn && this\.drawn !== current\?\.id\) this\.leave\(false\);/);
    expect(app).toMatch(/if \(v !== 'app'\) this\.leave\(false\);/);
  });
});
