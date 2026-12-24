import { test, expect } from '@playwright/test';
import { failureOf, type GateClient, type Me, type Result } from '../src/resident/api';
import { ResidentApp } from '../src/resident/app';
import '../src/resident/sections';
import { SavedState } from '../src/resident/store';
import { installMiniDom, type MiniDocument, type MiniElement } from './helpers/mini-dom';
import { leavesNoGlobals } from './helpers/page-globals';

// RELEASE-2760-TRAIN (RESIDENT-FRAME-REDRAW-2760 on the 2.75 train): the frame is drawn in place now, so what is on the page outlives a
// drawing. This spec pins what must NOT outlive one: when the person on the page changes - a sign-out, a device the gate ended, a new
// sign-in, another tab of this browser that signed another person in - nothing of the previous one is on the screen, not even while the
// gate is still asked, and the header always names the building of the person (and in committee mode the building picked).
// The real frame and the real tabs on a small document (helpers/mini-dom.ts); a gate whose requests wait until the spec answers them.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-person-change-2760.spec.ts
// Invented sample data only.

interface Call { what: string; done(r: Result<unknown>): void }

class Gate {
  calls: Call[] = [];
  auto: Record<string, unknown> = { 'POST session': {} };
  private ask = (what: string): Promise<Result<never>> => new Promise((done) => {
    if (what in this.auto) done({ ok: true, value: this.auto[what] as never });
    else this.calls.push({ what, done: done as unknown as Call['done'] });
  });
  api = {
    useTimeouts: () => {},
    openSession: () => this.ask('POST session'),
    me: () => this.ask('GET me'),
    building: () => this.ask('GET building'),
    signout: () => this.ask('POST signout'),
    pairStart: () => this.ask('POST pair/start'),
    pairVerify: () => this.ask('POST pair/verify'),
    get: (p: string) => this.ask(`GET ${p}`),
    send: (m: string, p: string) => this.ask(`${m} ${p}`),
    image: (p: string) => this.ask(`GET ${p}`),
  };
  waiting(what: string): boolean { return this.calls.some((c) => c.what === what); }
  private take(what: string): Call {
    const i = this.calls.findIndex((c) => c.what === what);
    if (i < 0) throw new Error(`no request ${what} (waiting: ${this.calls.map((c) => c.what).join(', ')})`);
    return this.calls.splice(i, 1)[0];
  }
  answer(what: string, value: unknown): void { this.take(what).done({ ok: true, value }); }
  refuse(what: string, status: number): void { this.take(what).done({ ok: false, failure: failureOf(status, {}) }); }
}

class FakeStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void { this.m.set(k, v); }
  removeItem(k: string): void { this.m.delete(k); }
}

const settle = async (): Promise<void> => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };

const A = { building: 'מגדל האלה', unit: '23', phone: '050-1112233', message: 'הודעה לדירה 23', label: 'הטלפון של דנה' };
const B = { building: 'מגדל הברוש', unit: '7', message: 'הודעה לדירה 7', label: 'הטלפון של נועם' };
let people = 0;
function person(who: { building: string; unit: string }, over: Partial<Me> = {}): Me {
  people++;
  return {
    device: { id: `pc-${people}`, kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' },
    cards: [{ id: `card-${people}`, name: 'שם', role: 'tenant', building: who.building, unit: who.unit, lang: 'he' }],
    consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0,
    features: ['messages', 'inquiries', 'payments'], ...over,
  } as unknown as Me;
}
const feed = (title: string) => ({ messages: [{ id: `m-${title}`, title, body: 'טקסט', urgent: false, author: 'management', building: 'בניין', sent_at: '2026-12-19T09:00:00Z', read: true, read_at: null, reminded_at: null }], next: null });
const phones = (label: string) => ({ devices: [{ id: `ph-${label}`, kind: 'browser', label, paired_at: '2026-12-15T09:00:00Z', last_seen_at: null, this: false }] });
const FACE = { building: 'הבניין שבקישור', organization: '', kind: 'residential', lang: 'he' };

interface Page { doc: MiniDocument; gate: Gate; app: ResidentApp; root: MiniElement; $(s: string): MiniElement | null; words(): string }
let restore: (() => void) | null = null;
test.afterEach(() => { restore?.(); restore = null; });

function page(store = new SavedState(new FakeStorage())): Page {
  const m = installMiniDom();
  restore = m.restore;
  const doc = m.doc;
  const gate = new Gate();
  const root = doc.createElement('div');
  doc.body.appendChild(root);
  const app = new ResidentApp({
    root: root as unknown as HTMLElement, place: { prefix: 'home', page: 'app', link: 'l'.repeat(32) }, api: gate.api as unknown as GateClient,
    store, bridge: null, nav: ['he'], replaceUrl: () => {},
  });
  /** every word on the screen, what stands in its text boxes too */
  const words = (): string => [root.textContent, ...root.querySelectorAll('input').map((i) => i.value), ...root.querySelectorAll('textarea').map((i) => i.value)].join('\n');
  return { doc, gate, app, root, $: (s) => doc.querySelector(s), words };
}
async function open(me: Me): Promise<Page> {
  const p = page();
  void p.app.start();
  await settle();
  p.gate.answer('GET me', me);
  await settle();
  p.gate.answer('GET messages', feed(A.message));
  await settle();
  expect(p.words()).toContain(A.message);
  return p;
}
const press = async (p: Page, selector: string): Promise<void> => {
  const el = p.$(selector);
  expect(!!el, selector).toBe(true);
  el!.click();
  await settle();
};
/** The first screen and the code: a person signs in on this page (the pairing the gate accepts), then `me`. */
async function signIn(p: Page, me: Me, typed: string): Promise<void> {
  const box = p.$('[id="res-phone"]')!;
  box.value = typed;
  p.$('form')!.dispatch('submit');
  await settle();
  p.gate.answer('POST pair/start', { attempt: 'a1', expires_in: 300, resend_in: 60 });
  await settle();
  const code = p.$('[id="res-code"]')!;
  code.value = '123456';
  code.dispatch('input');
  await settle();
  p.gate.answer('POST pair/verify', { device_id: me.device.id, state: 'active', kind: 'browser' });
  await settle();
  p.gate.answer('GET me', me);
  await settle();
}
/** nothing the page showed of the first person */
const nothingOfA = (p: Page, when: string): void => {
  const words = p.words();
  for (const what of ['building', 'phone', 'message', 'label'] as const) expect(words, `${when}: ${what} of the previous person`).not.toContain(A[what]);
  expect(words, `${when}: the unit of the previous person`).not.toMatch(/דירה 23/);
};

test.describe('RELEASE-2760-TRAIN the person on the page changes', () => {
  test('a sign-out: nothing of the person stays, not the number typed at the sign-in either; the next person sees only their own', async () => {
    const p = page();
    p.gate.auto = {};
    void p.app.start();
    await settle();
    p.gate.refuse('POST session', 401);
    await settle();
    p.gate.answer('GET building', FACE);
    await settle();
    p.gate.auto = { 'POST session': {} };
    await signIn(p, person(A), A.phone);
    p.gate.answer('GET messages', feed(A.message));
    await settle();
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="phones"]');
    p.gate.answer('GET devices', phones(A.label));
    await settle();
    expect(p.words()).toContain(A.label);
    await press(p, '[data-action="back"]');
    await press(p, '[data-action="signout"]');
    await press(p, '[data-action="signout-confirm"]');
    nothingOfA(p, 'the gate has not answered the sign-out yet');
    p.gate.answer('POST signout', { ok: true });
    await settle();
    p.gate.answer('GET building', FACE);
    await settle();
    expect(!!p.$('[data-screen="first"]')).toBe(true);
    nothingOfA(p, 'the first screen after the sign-out');
    await signIn(p, person(B), '050-9998877');
    expect(p.$('header h1')!.textContent).toBe(B.building);
    expect(p.$('header .units')!.textContent).toContain(B.unit);
    nothingOfA(p, 'home of the next person, the feed not answered yet');
    p.gate.answer('GET messages', feed(B.message));
    await settle();
    expect(p.words()).toContain(B.message);
    await press(p, 'nav [data-tab="settings"]');
    nothingOfA(p, 'settings of the next person');
  });

  test('a device the gate ended: the person leaves the screen at once, before the gate says which building this is', async () => {
    const p = await open(person(A));
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="consent-switch"]');
    p.gate.refuse('POST consent', 401);
    await settle();
    p.gate.refuse('GET me', 401);
    await settle();
    expect(p.gate.waiting('GET building'), 'the building is asked').toBe(true);
    nothingOfA(p, 'the building is not answered yet');
    p.gate.answer('GET building', FACE);
    await settle();
    expect(!!p.$('[data-screen="first"]')).toBe(true);
    nothingOfA(p, 'the first screen');
  });

  test('a device ended while the page was offline: the retry takes the person off the screen at once, and the next one starts with none of it', async () => {
    const p = await open(person(A));
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="phones"]');
    p.gate.answer('GET devices', phones(A.label));
    await settle();
    p.gate.auto = {};
    void p.app.retry();
    await settle();
    p.gate.refuse('POST session', 503); // the gate is away: the saved content with the banner
    await settle();
    expect(!!p.$('[data-banner="updating"]')).toBe(true);
    await press(p, '[data-banner] [data-action="retry"]');
    p.gate.refuse('POST session', 401); // it is back, and it ended this device meanwhile
    await settle();
    expect(p.gate.waiting('GET building')).toBe(true);
    nothingOfA(p, 'the building is not answered yet');
    p.gate.answer('GET building', FACE);
    await settle();
    p.gate.auto = { 'POST session': {} };
    await signIn(p, person(B), '050-9998877');
    p.gate.answer('GET messages', feed(B.message));
    await settle();
    await press(p, 'nav [data-tab="settings"]');
    expect(!!p.$('[data-action="phones"]'), 'settings opens at its first screen, not at the previous person\'s phones').toBe(true);
    nothingOfA(p, 'settings of the next person');
    await press(p, '[data-action="phones"]');
    nothingOfA(p, 'the phones of the next person, not answered yet');
  });

  test('another tab signed another person in: the next answer of me draws the page anew for them', async () => {
    const p = await open(person(A));
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="phones"]');
    p.gate.answer('GET devices', phones(A.label));
    await settle();
    await press(p, '[data-action="back"]');
    await press(p, '[data-action="phones"]'); // asked again, and this answer comes late: when the page is another person's
    await press(p, '[data-action="back"]');
    await press(p, '[data-action="signout"]'); // an open confirm step: the previous person's too
    const before = p.$('header h1');
    await press(p, '[data-action="consent-switch"]');
    p.gate.answer('POST consent', { ok: true });
    await settle();
    p.gate.answer('GET me', person(B));
    await settle();
    expect(p.$('header h1')!.textContent).toBe(B.building);
    expect(p.$('header .units')!.textContent).toContain(B.unit);
    expect(p.$('header h1') !== before, 'the frame is drawn anew for another person').toBe(true);
    expect(!p.$('[data-action="signout-confirm"]'), 'no confirm step of the previous person is open').toBe(true);
    nothingOfA(p, 'settings of the other person');
    await press(p, '[data-action="phones"]');
    nothingOfA(p, 'the phones of the other person, not answered yet');
    p.gate.answer('GET devices', phones(A.label)); // the late answer of the previous person
    await settle();
    nothingOfA(p, 'the previous person\'s late answer');
    expect(p.gate.waiting('GET devices'), 'their own phones are read').toBe(true);
    p.gate.answer('GET devices', phones(B.label));
    await settle();
    expect(p.words()).toContain(B.label);
    await press(p, 'nav [data-tab="home"]');
    p.gate.answer('GET messages', feed(B.message));
    await settle();
    expect(p.words()).toContain(B.message);
    nothingOfA(p, 'home of the other person');
  });

  test('another person on home: the messages card on the page is theirs and takes their answer', async () => {
    const me = person(A, { new_devices: 1 });
    const p = await open(me);
    await press(p, '[data-card="new-device"] [data-action="seen"]');
    p.gate.answer('POST devices/seen', { ok: true });
    await settle();
    p.gate.answer('GET me', person(B));
    await settle();
    nothingOfA(p, 'home of the other person, the feed not answered yet');
    p.gate.answer('GET messages', feed(B.message));
    await settle();
    expect(p.words(), 'the answer reaches the card on the page').toContain(B.message);
  });

  test('the header names the building picked in committee mode, and the person\'s own again in another tab', async () => {
    const can = { inquiries: true, messages: true, payments: true, schedules: false };
    const seat = (id: string, name: string) => ({ id, name, state: 'on', capacity: 'chair', can });
    const first = 'שדרות הנשיא 12, כניסה א';
    const second = 'שדרות הנשיא 12, כניסה ב';
    const card = (id: string, building: string, unit: string) => ({ id, name: 'שם', role: 'committee', building, unit, lang: 'he' });
    const p = await open(person(A, {
      features: ['messages', 'committee'], cards: [card('c1', first, '4'), card('c2', second, '19')],
      committee: { state: 'on', capacity: 'chair', can, buildings: [seat('b1', first), seat('b2', second)] },
    } as unknown as Partial<Me>));
    await press(p, 'nav [data-tab="committee"]');
    for (let i = 0; i < 100 && !p.gate.waiting('GET c/home'); i++) await new Promise((r) => setTimeout(r, 20)); // the part is loaded
    const home = { capacity: 'chair', can, inquiries: { new: 0, open: 1 }, payments: { reported: 0 }, messages: { left: 2, per_day: 2 } };
    p.gate.answer('GET c/home', home);
    await settle();
    const head = p.$('header h1')!;
    expect(head.textContent).toBe(first);
    await press(p, '[data-building="b2"]');
    expect(p.$('header h1') === head, 'the header stays the same node').toBe(true);
    expect(head.textContent, 'the picked building').toBe(second);
    expect(p.$('header .units')!.textContent).toContain('19');
    expect(p.$('header .units')!.textContent).not.toMatch(/\b4\b/);
    p.gate.answer('GET c/home', home);
    await settle();
    expect(head.textContent, 'an answer of the committee section leaves it').toBe(second);
    await press(p, 'nav [data-tab="settings"]');
    expect(head.textContent, 'another tab: the person\'s own building').toBe(first);
    await press(p, 'nav [data-tab="committee"]');
    expect(head.textContent).toBe(second);
  });

  test('the membership in the picked building ended: the page goes back to the first building, and its committee home takes the answer', async () => {
    const can = { inquiries: true, messages: true, payments: true, schedules: false };
    const seat = (id: string, name: string) => ({ id, name, state: 'on', capacity: 'chair', can });
    const first = 'שדרות הנשיא 12, כניסה א';
    const second = 'שדרות הנשיא 12, כניסה ב';
    const me = person({ building: first, unit: '4' }, {
      features: ['messages', 'committee'], committee: { state: 'on', capacity: 'chair', can, buildings: [seat('b1', first), seat('b2', second)] },
    } as unknown as Partial<Me>);
    const p = await open(me);
    await press(p, 'nav [data-tab="committee"]');
    for (let i = 0; i < 100 && !p.gate.waiting('GET c/home'); i++) await new Promise((r) => setTimeout(r, 20)); // the part is loaded
    const home = (n: number) => ({ capacity: 'chair', can, inquiries: { new: n, open: n }, payments: { reported: 0 }, messages: { left: 2, per_day: 2 } });
    p.gate.answer('GET c/home', home(1));
    await settle();
    await press(p, '[data-building="b2"]');
    p.gate.answer('GET c/home', home(2));
    await settle();
    await press(p, '[data-action="inquiries"]');
    const asked = p.gate.calls.find((c) => c.what.startsWith('GET c/inquiries'))!;
    p.gate.refuse(asked.what, 404); // the seat there closed: `me` tells which
    await settle();
    p.gate.answer('GET me', { ...me, committee: { state: 'on', capacity: 'chair', can, buildings: [seat('b1', first)] } });
    await settle();
    expect(p.$('header h1')!.textContent).toBe(first);
    expect(p.root.textContent, 'nothing of the building that is gone').not.toContain(second);
    p.gate.answer('GET c/home', home(3));
    await settle();
    expect(p.root.textContent, 'the answer reaches the section on the page').toContain('3 חדשות');
    expect(!!p.$('[data-building-picker]')).toBe(false);
    await press(p, '[data-action="inquiries"]');
    expect(!!p.$('[data-screen="committee"][data-view="inq"]'), 'the section on the page still takes a press').toBe(true);
  });
});

leavesNoGlobals();
