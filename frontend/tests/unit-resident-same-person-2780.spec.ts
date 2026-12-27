import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GateClient, failureOf, type Me, type Result } from '../src/resident/api';
import { ResidentApp } from '../src/resident/app';
import type { AppBridge } from '../src/resident/bridge';
import { registerSection, sections, type SectionCtx } from '../src/resident/registry';
import '../src/resident/sections';
import { SavedState } from '../src/resident/store';
import { WORDS } from '../src/resident/text';
import { installMiniDom, type MiniDocument, type MiniElement } from './helpers/mini-dom';
import { keepGlobals, leavesNoGlobals } from './helpers/page-globals';

// RESIDENT-SAME-PERSON-2780: two rules of the residents' page, for every request it makes.
//  1. A request is sent only with a session of the device it was made for. A session renewed on the way names its device; another device
//     than the page's: the request is not sent, and the page says that there was a new sign-in.
//  2. An answer reaches only the person it was asked for: after the person on the page changed it is dropped - not drawn, not kept.
// The last describe is the general guard: a new method of the gate client, a new door of a section, a new request of the frame or a section
// that reaches the network by itself fails here until it follows both rules.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-same-person-2780.spec.ts
// Node only (tests/helpers/mini-dom.ts). Invented sample data only.

const RES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'resident');
const LINK = 'l'.repeat(32);
const CHANGED = 'person_changed';
const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };

interface Person { id: string; building: string; unit: string; words: string }
const A: Person = { id: 'dev-a', building: 'מגדל האלה', unit: '23', words: 'של הראשון' };
const B: Person = { id: 'dev-b', building: 'מגדל הברוש', unit: '7', words: 'של השני' };
const C: Person = { id: 'dev-c', building: 'מגדל האורן', unit: '3', words: 'של השלישי' };
const meOf = (p: Person, over: Partial<Me> = {}): Me => ({
  device: { id: p.id, kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' },
  cards: [{ id: `card-${p.id}`, name: 'שם', role: 'tenant', building: p.building, unit: p.unit, lang: 'he' }],
  consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0, features: ['messages', 'inquiries', 'payments', 'privacy'], ...over,
} as unknown as Me);
const listOf = (p: Person) => ({
  inquiries: [{ id: `q-${p.id}`, card_id: `card-${p.id}`, to: 'committee', subject: `פנייה ${p.words}`, state: 'sent', ticket: null, created_at: '2026-12-20T08:00:00Z', updated_at: '2026-12-20T08:00:00Z', unread: false }],
  options: [{ card_id: `card-${p.id}`, building: p.building, unit: p.unit, to: ['committee'] }], photo: false, unread: 0,
});
const chargesOf = (p: Person) => ({
  can_report: true,
  charges: [{ id: `r-${p.id}`, title: `תשלום ${p.words}`, amount_minor: 25000, currency: 'ILS', due_date: '2027-03-10', period: '2027-03', state: 'unpaid', notice: null,
    unit: p.unit, building: p.building, payee: '', pay_link: '', can_report: true }],
});

class FakeStorage {
  map = new Map<string, string>();
  getItem(k: string): string | null { return this.map.get(k) ?? null; }
  setItem(k: string, v: string): void { this.map.set(k, v); }
  removeItem(k: string): void { this.map.delete(k); }
}

// ---------------------------------------------------------------- a gate behind `fetch`: whose device the browser holds, and who asked

interface Sent { route: string; as: string; body: Record<string, unknown> | null }
class Gate {
  /** the device this browser holds now (its cookie) */
  holds: Person | null = A;
  /** whether the session's answer names its device (the residents' app gives the page only the session) */
  names = true;
  exchanges = 0;
  sent: Sent[] = [];
  offline = false;
  /** this many writes are stored, and their answers are lost on the way */
  lostAnswers = 0;
  /** who a code signs in, and whether the connection is lost right after it */
  pairs: Person = C;
  lostAfterPairing = false;
  /** while a list: a section's read is answered, but the answer waits on the way (each entry lets one go) */
  held: Array<() => void> | null = null;
  private live = new Map<string, Person>();
  answers: Record<string, (p: Person) => unknown> = {
    'GET me': (p) => meOf(p), 'GET inquiries': listOf, 'GET charges': chargesOf,
    'GET messages': (p) => ({ messages: [{ id: `m-${p.id}`, title: `הודעה ${p.words}`, body: '', urgent: false, author: 'management', building: p.building, sent_at: '2026-12-19T09:00:00Z', read: true, read_at: null, reminded_at: null }], next: null }),
    'GET building': () => ({ building: 'הבניין שבקישור', organization: '', kind: 'residential', lang: 'he' }),
  };
  /** every session the gate gave so far is over (a restart, an ended device) */
  end(): void { this.live.clear(); }
  open(): { session: string; expires_in: number; device_id?: string } | null {
    this.exchanges += 1;
    if (!this.holds) return null;
    const session = `s${this.exchanges}`;
    this.live.set(session, this.holds);
    return { session, expires_in: 900, ...(this.names ? { device_id: this.holds.id } : {}) };
  }
  fetch = (async (url: string, init: RequestInit): Promise<Response> => {
    if (this.offline) throw new TypeError('Failed to fetch');
    const reply = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    const route = `${init.method} ${String(url).replace('/home/api/', '')}`;
    if (route === 'POST session') {
      const s = this.open();
      return s ? reply(200, s) : reply(401, { code: 'credential_invalid' });
    }
    if (route === 'GET building') return reply(200, this.answers[route](A));
    if (route === 'POST pair/start') return reply(200, { attempt: 'attempt', expires_in: 300, resend_in: 60 });
    if (route === 'POST pair/verify') {
      this.holds = this.pairs;
      this.offline = this.lostAfterPairing;
      return reply(200, { device_id: this.pairs.id, state: 'active', kind: 'browser' });
    }
    const who = this.live.get((init.headers as Record<string, string>)['x-gate-session'] ?? '');
    if (!who) return reply(401, { code: 'session_required' });
    this.sent.push({ route, as: who.id, body: init.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null });
    if (route === 'POST signout') {
      for (const [s, p] of [...this.live]) if (p === who) this.live.delete(s);
      if (this.holds === who) this.holds = null;
    }
    if (init.method === 'POST' && this.lostAnswers > 0) {
      this.lostAnswers -= 1;
      throw new TypeError('Failed to fetch');
    }
    const answer = reply(200, (this.answers[route] ?? (() => ({ ok: true })))(who));
    if (this.held && init.method === 'GET' && route !== 'GET me') await new Promise<void>((go) => this.held!.push(go));
    return answer;
  }) as unknown as typeof fetch;
  /** the requests a person's session carried, without the question who they are */
  as(p: Person): string[] { return this.sent.filter((s) => s.as === p.id && s.route !== 'GET me').map((s) => s.route); }
}

const clientOf = (gate: Gate, over: Partial<ConstructorParameters<typeof GateClient>[0]> = {}): GateClient =>
  new GateClient({ prefix: 'home', fetch: gate.fetch, link: () => LINK, ...over });
const codeOf = (r: Result<unknown>): string => (r.ok ? 'ok' : r.failure.code);

/** Every method of the client that speaks for the person on the page. `who`: a section's door names the device it draws for. */
type Bound = { who: boolean; run(c: GateClient, who?: string): Promise<Result<unknown>> };
type Named = GateClient & {
  get(p: string, b?: string, who?: string): Promise<Result<unknown>>;
  send(m: 'POST' | 'PUT' | 'DELETE', p: string, body?: Record<string, unknown>, b?: string, who?: string): Promise<Result<unknown>>;
  image(p: string, b?: string, who?: string): Promise<Result<Blob>>;
  signout(who?: string): Promise<Result<unknown>>;
};
const BOUND: Record<string, Bound> = {
  get: { who: true, run: (c, w) => (c as Named).get('inquiries', undefined, w) },
  send: { who: true, run: (c, w) => (c as Named).send('POST', 'inquiries', { subject: 'x' }, undefined, w) },
  image: { who: true, run: (c, w) => (c as Named).image('c/inquiries/q1/photos/p1', undefined, w) },
  signout: { who: true, run: (c, w) => (c as Named).signout(w) },
  devices: { who: false, run: (c) => c.devices() },
  consent: { who: false, run: (c) => c.consent('no') },
  devicesSeen: { who: false, run: (c) => c.devicesSeen() },
  endDevice: { who: false, run: (c) => c.endDevice('d2') },
};

test.describe('RESIDENT-SAME-PERSON-2780 rule 1: a request goes only with a session of the device it was made for', () => {
  for (const [name, m] of Object.entries(BOUND)) {
    test(`${name}: refused, and the renewed session is another device's - not sent again, and the answer says so`, async () => {
      const gate = new Gate();
      const c = clientOf(gate);
      expect((await c.me()).ok).toBe(true);
      gate.end();
      gate.holds = B;
      const r = await m.run(c, m.who ? A.id : undefined);
      expect(gate.as(B), 'nothing went as the other device').toEqual([]);
      expect(codeOf(r)).toBe(CHANGED);
      expect(!r.ok && r.failure).toMatchObject({ status: 401, offline: false });
    });

    test(`${name}: the session ran out before the request - renewed as another device, the request does not leave at all`, async () => {
      const gate = new Gate();
      let now = 1_000_000;
      const c = clientOf(gate, { now: () => now });
      expect((await c.me()).ok).toBe(true);
      now += 901_000;
      gate.holds = B;
      const r = await m.run(c, m.who ? A.id : undefined);
      expect(gate.as(B)).toEqual([]);
      expect(codeOf(r)).toBe(CHANGED);
    });

    test(`${name}: the same device renewed - sent again once, the same body and request id`, async () => {
      const gate = new Gate();
      const c = clientOf(gate);
      expect((await c.me()).ok).toBe(true);
      gate.end();
      expect((await m.run(c, m.who ? A.id : undefined)).ok).toBe(true);
      expect(gate.as(A)).toHaveLength(1);
      expect(gate.exchanges).toBe(2);
    });
  }

  test('a request that waits while another one renews the session is held to the same rule', async () => {
    const gate = new Gate();
    const c = clientOf(gate) as Named;
    await c.me();
    gate.end();
    gate.holds = B;
    const all = await Promise.all([c.get('inquiries', undefined, A.id), c.send('POST', 'consent', { answer: 'no' }, undefined, A.id), c.get('charges', undefined, A.id)]);
    expect(all.map(codeOf)).toEqual([CHANGED, CHANGED, CHANGED]);
    expect(codeOf(await c.send('POST', 'inquiries', { subject: 'x' }, undefined, A.id)), 'the session in memory is the other device\'s by now').toBe(CHANGED);
    expect(gate.as(B)).toEqual([]);
  });

  test('me asks who is here: it answers for the new device, and a request made for that device goes', async () => {
    const gate = new Gate();
    const c = clientOf(gate) as Named;
    await c.me();
    gate.end();
    gate.holds = B;
    const who = await c.me();
    expect(who.ok && who.value.device.id).toBe(B.id);
    expect((await c.get('inquiries', undefined, B.id)).ok).toBe(true);
    expect(gate.as(B)).toEqual(['GET inquiries']);
  });

  test('a sign-out names its device: it never ends another one, and the app keeps what it holds for that one', async () => {
    const gate = new Gate();
    gate.names = false;
    let forgot = 0;
    const bridge: AppBridge = {
      version: () => '1.0.0', verify: () => '', forget: () => { forgot += 1; },
      session: () => JSON.stringify({ status: 200, ...gate.open() }),
    };
    const c = clientOf(gate, { bridge }) as Named;
    await c.me();
    gate.end();
    gate.holds = B;
    expect(codeOf(await c.signout(A.id))).toBe(CHANGED);
    expect(gate.as(B)).toEqual([]);
    expect(forgot).toBe(0);
    expect((await c.signout(B.id)).ok).toBe(true);
    expect(forgot).toBe(1);
  });

  test('a session that does not name its device (the residents\' app): the gate is asked who it is before anything is sent with it', async () => {
    const gate = new Gate();
    gate.names = false;
    const bridge: AppBridge = { version: () => '1.0.0', verify: () => '', forget: () => {}, session: () => JSON.stringify({ status: 200, ...gate.open() }) };
    const c = clientOf(gate, { bridge }) as Named;
    await c.me();
    gate.end();
    expect((await c.send('POST', 'inquiries', { subject: 'x' }, undefined, A.id)).ok).toBe(true);
    expect(gate.sent.map((s) => `${s.route} ${s.as}`)).toEqual(['GET me dev-a', 'GET me dev-a', 'POST inquiries dev-a']);
    await c.get('inquiries', undefined, A.id);
    expect(gate.sent.filter((s) => s.route === 'GET me'), 'asked once for a session').toHaveLength(2);
    gate.end();
    gate.holds = B;
    expect(codeOf(await c.send('POST', 'inquiries', { subject: 'x' }, undefined, A.id))).toBe(CHANGED);
    expect(gate.as(B)).toEqual([]);
  });
});

// ---------------------------------------------------------------- the real frame with the real client

interface Page { doc: MiniDocument; gate: Gate; app: ResidentApp; store: SavedState; root: MiniElement; $(s: string): MiniElement | null; words(): string }
let restore: (() => void) | null = null;
let pages = 0;
test.afterEach(() => { restore?.(); restore = null; });

function page(gate = new Gate(), storage: FakeStorage | null = new FakeStorage()): Page {
  const m = installMiniDom();
  restore = m.restore;
  // a browser has one page for a module; here the sections' memory outlives a page: another person's drawing empties it for the next one
  // (and a confirm step that another spec of this process left open on its own page is closed)
  for (const id of ['home', 'inquiries', 'payments', 'settings']) draw(id, bare(C, -(pages += 1))).querySelector('[data-action="signout-cancel"]')?.click();
  const root = m.doc.createElement('div');
  m.doc.body.appendChild(root);
  const store = new SavedState(storage);
  const app = new ResidentApp({
    root: root as unknown as HTMLElement, place: { prefix: 'home', page: 'app', link: LINK }, api: clientOf(gate),
    store, bridge: null, nav: ['he'], replaceUrl: () => {},
  });
  const words = (): string => [root.textContent, ...root.querySelectorAll('input').map((i) => i.value), ...root.querySelectorAll('textarea').map((i) => i.value)].join('\n');
  return { doc: m.doc, gate, app, store, root, $: (s) => m.doc.querySelector(s), words };
}
async function opened(gate = new Gate(), storage: FakeStorage | null = new FakeStorage()): Promise<Page> {
  const p = page(gate, storage);
  void p.app.start();
  await settle();
  expect(p.$('header h1')!.textContent).toBe(A.building);
  return p;
}
const press = async (p: Page, selector: string): Promise<void> => {
  const el = p.$(selector);
  expect(!!el, selector).toBe(true);
  el!.click();
  await settle();
};
const nothingOf = (p: Page, who: Person, when: string): void => {
  for (const w of [who.words, who.building]) expect(p.words(), `${when}: "${w}"`).not.toContain(w);
};
/** another tab of this browser signed the second person in: the cookie and the saved record are theirs */
function otherTab(p: Page, storage?: FakeStorage): void {
  p.gate.end();
  p.gate.holds = B;
  if (storage) {
    const tab = new SavedState(storage);
    tab.forgetPersonal();
    tab.patch({ me: meOf(B), paired: true });
  }
}
async function writeInquiry(p: Page, subject: string): Promise<void> {
  await press(p, '[data-action="inquiry-new"]');
  const box = p.$('[data-field="subject"]')!;
  box.value = subject;
  box.dispatch('input');
  p.$('form')!.dispatch('submit');
  await settle();
}

test.describe('RESIDENT-SAME-PERSON-2780 the page says it, and goes on as the person who is here now', () => {
  test('a write after a new sign-in: not sent, a screen of its own that shows nobody\'s data, and one button on', async () => {
    const p = await opened();
    await press(p, 'nav [data-tab="settings"]');
    otherTab(p);
    await press(p, '[data-action="consent-switch"]');
    expect(p.gate.as(B)).toEqual([]);
    expect(!!p.$('[data-screen="changed"]'), 'the page says so').toBe(true);
    expect(p.root.textContent).toContain((WORDS as Record<string, { he: string }>).changedTitle.he);
    nothingOf(p, A, 'the screen that says it');
    nothingOf(p, B, 'the screen that says it');
    await press(p, '[data-screen="changed"] button');
    expect(p.$('header h1')!.textContent).toBe(B.building);
    expect(p.words()).toContain(`הודעה ${B.words}`);
    nothingOf(p, A, 'home of the second person');
  });

  test('a read after a new sign-in: the other person\'s answer is not drawn on this person\'s page', async () => {
    const p = await opened();
    otherTab(p);
    await press(p, 'nav [data-tab="payments"]');
    expect(p.gate.as(B)).toEqual([]);
    expect(!!p.$('[data-screen="changed"]')).toBe(true);
    nothingOf(p, B, 'after the read');
  });

  test('an inquiry waiting on the phone goes only as the person who wrote it', async () => {
    const storage = new FakeStorage();
    const p = await opened(new Gate(), storage);
    await press(p, 'nav [data-tab="inquiries"]');
    otherTab(p, storage);
    await writeInquiry(p, `נושא ${A.words}`);
    expect(!!p.$('[data-screen="changed"]')).toBe(true);
    expect(JSON.stringify([...storage.map.values()]), 'the saved record is the second person\'s: nothing of the first is written into it').not.toContain(A.words);
    await press(p, '[data-screen="changed"] button');
    await press(p, 'nav [data-tab="inquiries"]');
    expect(p.gate.sent.filter((s) => s.route === 'POST inquiries')).toEqual([]);
    nothingOf(p, A, 'the inquiries of the second person');
    // and their own inquiry goes at once: nothing of the first person's sending is still in the way
    await writeInquiry(p, `נושא ${B.words}`);
    expect(p.gate.sent.filter((s) => s.route === 'POST inquiries').map((s) => [s.as, s.body?.subject])).toEqual([[B.id, `נושא ${B.words}`]]);
  });

  test('a sign-out after a new sign-in leaves this page only: the other person stays signed in, with what was saved for them', async () => {
    const storage = new FakeStorage();
    const p = await opened(new Gate(), storage);
    await press(p, 'nav [data-tab="settings"]'); // its own reads are answered; the next request is the sign-out
    otherTab(p, storage);
    const theirs = new SavedState(storage);
    theirs.writePart('inquiries.list', listOf(B));
    await press(p, '[data-action="signout"]');
    await press(p, '[data-action="signout-confirm"]');
    expect(p.gate.as(B)).toEqual([]);
    expect(p.gate.holds).toBe(B);
    expect(!!p.$('[data-screen="first"]'), 'this page is signed out').toBe(true);
    nothingOf(p, A, 'the first screen');
    expect(theirs.read()).toMatchObject({ paired: true, signoutPending: false, me: { device: { id: B.id } } });
    expect(theirs.readPart('inquiries.list')).toEqual(listOf(B));
  });

  test('a sign-out made offline is told for its own device only, also by a page started later', async () => {
    const storage = new FakeStorage();
    const p = await opened(new Gate(), storage);
    await press(p, 'nav [data-tab="settings"]');
    p.gate.offline = true;
    await press(p, '[data-action="signout"]');
    await press(p, '[data-action="signout-confirm"]');
    expect(new SavedState(storage).read()).toMatchObject({ signoutPending: true, me: null });
    p.gate.offline = false;
    otherTab(p);
    restore?.();
    const later = page(p.gate, storage);
    void later.app.start();
    await settle();
    expect(p.gate.as(B).filter((r) => r === 'POST signout')).toEqual([]);
    expect(p.gate.holds).toBe(B);
    expect(new SavedState(storage).read().signoutPending).toBe(false);
    expect(later.$('header h1')!.textContent).toBe(B.building);
  });

  test('every tab at once: what the first person asked arrives after the change - on no tab of the second, who is asked everything anew', async () => {
    const gate = new Gate();
    gate.held = [];
    const p = await opened(gate);
    const tabs = p.root.querySelectorAll('nav [data-tab]').map((b) => b.getAttribute('data-tab')!);
    expect(tabs).toEqual(expect.arrayContaining(['home', 'inquiries', 'payments', 'settings'])); // the messages are a card of home
    for (const t of tabs) await press(p, `nav [data-tab="${t}"]`);
    const asked = [...new Set(gate.as(A))];
    expect(asked).toEqual(expect.arrayContaining(['GET messages', 'GET inquiries', 'GET charges']));
    expect(gate.held.length).toBeGreaterThanOrEqual(3);
    otherTab(p);
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="consent-switch"]');
    await press(p, '[data-screen="changed"] button');
    const late = gate.held;
    gate.held = null;
    for (const go of late) go();
    await settle();
    let seen = '';
    for (const t of tabs) {
      await press(p, `nav [data-tab="${t}"]`);
      nothingOf(p, A, `the ${t} tab of the second person`);
      seen += p.words();
    }
    for (const w of ['הודעה', 'פנייה', 'תשלום']) expect(seen).toContain(`${w} ${B.words}`);
    expect(asked.filter((r) => !gate.as(B).includes(r)), 'asked for the first person and not for the second').toEqual([]);
  });

  test('a page that is still signed in as the first person neither shows nor changes what is saved for the second', async () => {
    const storage = new FakeStorage();
    const p = await opened(new Gate(), storage);
    const theirs = new SavedState(storage);
    theirs.patch({ me: meOf(B), paired: true }); // another tab; this page's own session still stands
    theirs.writePart('charges', chargesOf(B));
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="consent-switch"]');
    expect(p.gate.as(A)).toContain('POST consent');
    expect(theirs.read().me?.device.id, 'the answer of `me` is kept only over this page\'s own person').toBe(B.id);
    expect(theirs.readPart('charges')).toEqual(chargesOf(B));
    p.gate.offline = true;
    await press(p, 'nav [data-tab="payments"]');
    nothingOf(p, B, 'the payments tab of the first person');
  });

  test('a new pairing starts with nothing that was saved here before', async () => {
    const storage = new FakeStorage();
    const p = await opened(new Gate(), storage);
    const theirs = new SavedState(storage);
    theirs.patch({ me: meOf(B), paired: true });
    await press(p, 'nav [data-tab="settings"]');
    await press(p, '[data-action="signout"]');
    await press(p, '[data-action="signout-confirm"]');
    p.gate.lostAfterPairing = true;
    const phone = p.$('[id="res-phone"]')!;
    phone.value = '050-000-0000';
    p.$('form')!.dispatch('submit');
    await settle();
    const box = p.$('[id="res-code"]')!;
    box.value = '123456';
    box.dispatch('input');
    await settle();
    expect(p.gate.holds).toBe(C);
    await press(p, '[data-screen="offline"] button');
    nothingOf(p, B, 'offline, right after the third person signed in');
    expect(theirs.read().me).toBeNull();
  });

  test('offline after a new sign-in was seen: what was saved for the previous person is not shown again', async () => {
    const p = await opened();
    otherTab(p);
    await press(p, 'nav [data-tab="payments"]');
    p.gate.offline = true;
    await press(p, '[data-screen="changed"] button');
    nothingOf(p, A, 'offline');
    expect(!!p.$('[data-screen="offline"]')).toBe(true);
  });
});

test.describe('RESIDENT-SAME-PERSON-2780 what is saved belongs to one device', () => {
  test('another person starts with none of the saved parts; the same person keeps them; an older record is its person\'s', () => {
    const st = new FakeStorage();
    const s = new SavedState(st);
    s.patch({ me: meOf(A), paired: true });
    s.writePart('charges', chargesOf(A));
    s.patch({ me: meOf(A) });
    expect(s.readPart('charges')).toEqual(chargesOf(A));
    // a record of an earlier version does not name the device beside the person: it is the saved person's
    const raw = JSON.parse([...st.map.values()][0]) as Record<string, unknown>;
    delete raw.who;
    st.map.set([...st.map.keys()][0], JSON.stringify(raw));
    s.patch({ me: meOf(A) });
    expect(s.readPart('charges')).toEqual(chargesOf(A));
    s.patch({ me: meOf(B) });
    expect(s.readPart('charges')).toBeNull();
  });
});

// ---------------------------------------------------------------- rule 2, on the two sections by themselves (no frame that helps them)

interface Asked { what: string; body?: Record<string, unknown>; done(r: Result<unknown>): void }
interface Bare { ctx: SectionCtx; asked: Asked[]; kept: Map<string, unknown>; drawn: number }
/** A context of one person, with nothing but what the section itself checks: every answer reaches it, whoever is on the page. */
function bare(p: Person, generation: number, kept = new Map<string, unknown>()): Bare {
  const b: Bare = { asked: [], kept, drawn: 0, ctx: null as unknown as SectionCtx };
  const ask = (what: string, body?: Record<string, unknown>): Promise<Result<never>> => new Promise((done) => b.asked.push({ what, body, done: done as unknown as Asked['done'] }));
  b.ctx = {
    lang: 'he', me: meOf(p), online: true, generation,
    api: { get: (w: string) => ask(`GET ${w}`), send: (m: string, w: string, body?: Record<string, unknown>) => ask(`${m} ${w}`, body), image: (w: string) => ask(`GET ${w}`) },
    saved: { read: (k: string) => kept.get(k) ?? null, write: (k: string, v: unknown) => { kept.set(k, v); } },
    t: (w: { he: string }) => w.he, go: () => {}, rerender: () => { b.drawn += 1; }, refreshMe: async () => {}, setLang: async () => true, signout: async () => true,
    update: null, installUpdate: () => {}, appVersion: null,
  } as unknown as SectionCtx;
  return b;
}
const draw = (id: string, b: Bare): MiniElement => sections().find((s) => s.id === id)!.render(b.ctx) as unknown as MiniElement;
const answer = async (b: Bare, what: string, r: Result<unknown>): Promise<void> => {
  const i = b.asked.findIndex((c) => c.what === what);
  expect(i, `${what} (asked: ${b.asked.map((c) => c.what).join(', ')})`).toBeGreaterThanOrEqual(0);
  b.asked.splice(i, 1)[0].done(r);
  await settle();
};
const ok = (value: unknown): Result<unknown> => ({ ok: true, value });
const no = (status: number): Result<unknown> => ({ ok: false, failure: failureOf(status, {}) });

test.describe('RESIDENT-SAME-PERSON-2780 rule 2: a late answer reaches nobody else', () => {
  test.beforeEach(() => { restore = installMiniDom().restore; });

  test('inquiries: the list of the previous person is not drawn, not kept, and does not hold up the next person\'s', async () => {
    const a = bare(A, 1001);
    const b = bare(B, 1002);
    draw('inquiries', a);
    draw('inquiries', b);
    expect(b.asked.map((c) => c.what), 'the next person\'s own list is asked for').toContain('GET inquiries');
    await answer(a, 'GET inquiries', ok(listOf(A)));
    expect(draw('inquiries', b).textContent).not.toContain(A.words);
    expect([a.kept.size, a.drawn]).toEqual([0, 0]);
    await answer(b, 'GET inquiries', ok(listOf(B)));
    expect(draw('inquiries', b).textContent).toContain(B.words);
    expect(b.kept.get('inquiries.list')).toEqual(listOf(B));
  });

  test('inquiries: a conversation of the previous person - its text or its failure - changes nothing', async () => {
    for (const late of [ok({ inquiry: listOf(A).inquiries[0], messages: [{ id: 'x', author: 'resident', text: `טקסט ${A.words}`, at: '2026-12-20T08:00:00Z', photo: null }] }), no(500)]) {
      const a = bare(A, 1010);
      const b = bare(B, 1011);
      draw('inquiries', a);
      await answer(a, 'GET inquiries', ok(listOf(A)));
      draw('inquiries', a).querySelector('[data-action="inquiry-open"]')!.click();
      const before = a.drawn;
      draw('inquiries', b);
      await answer(b, 'GET inquiries', ok(listOf(B)));
      await answer(a, `GET inquiries/q-${A.id}`, late);
      const now = draw('inquiries', b);
      expect(now.textContent).not.toContain(A.words);
      expect(!!now.querySelector('[data-role="inquiries-note"]'), 'no notice of the previous person').toBe(false);
      expect(a.drawn).toBe(before);
    }
  });

  test('inquiries: the same conversation open again after a new sign-in - the earlier reading\'s failure does not close it', async () => {
    const a = bare(A, 1015);
    const again = bare(A, 1016);
    for (const x of [a, again]) {
      draw('inquiries', x);
      await answer(x, 'GET inquiries', ok(listOf(A)));
      draw('inquiries', x).querySelector('[data-action="inquiry-open"]')!.click();
    }
    await answer(a, `GET inquiries/q-${A.id}`, no(500));
    const now = draw('inquiries', again);
    expect(now.getAttribute('data-view')).toBe('open');
    expect(!!now.querySelector('[data-role="inquiries-note"]')).toBe(false);
  });

  test('inquiries: sending what waits stops with the person - the next item does not go, and the next person\'s own goes', async () => {
    const box = (p: Person) => [1, 2].map((n) => ({ id: `item-${p.id}-${n}`, kind: 'create', path: 'inquiries', body: { to: 'committee', subject: `${n} ${p.words}` }, at: '2026-12-20T08:00:00Z', subject: `${n} ${p.words}` }));
    const a = bare(A, 1020, new Map<string, unknown>([['inquiries.outbox', box(A)]]));
    const b = bare(B, 1021, new Map<string, unknown>([['inquiries.outbox', box(B)]]));
    draw('inquiries', a);
    expect(a.asked.map((c) => c.what)).toEqual(['POST inquiries']);
    draw('inquiries', b);
    expect(b.asked.map((c) => c.what), 'the next person\'s outbox is sent').toEqual(['POST inquiries']);
    await answer(a, 'POST inquiries', ok({ ok: true }));
    expect(a.asked, 'nothing more leaves for the previous person').toEqual([]);
    expect(a.kept.get('inquiries.outbox'), 'their record is not touched').toEqual(box(A));
    await answer(b, 'POST inquiries', ok({ ok: true }));
    expect(b.asked.map((c) => c.body?.client_request_id)).toEqual([`item-${B.id}-2`]);
  });

  test('payments: the rows of the previous person are not drawn, not kept, and do not hold up the next person\'s', async () => {
    const a = bare(A, 1030);
    const b = bare(B, 1031);
    draw('payments', a);
    draw('payments', b);
    await answer(a, 'GET charges', ok(chargesOf(A)));
    expect(draw('payments', b).textContent).not.toContain(A.words);
    expect([a.kept.size, a.drawn]).toEqual([0, 0]);
    expect(b.asked.map((c) => c.what), 'asked once').toEqual(['GET charges']);
    await answer(b, 'GET charges', ok(chargesOf(B)));
    expect(draw('payments', b).textContent).toContain(B.words);
  });

  test('payments: the answers "tracking is off" and "did not load" of the previous person are not the next person\'s', async () => {
    for (const late of [no(404), no(500)]) {
      const a = bare(A, 1040);
      const b = bare(B, 1041);
      draw('payments', a);
      draw('payments', b);
      await answer(b, 'GET charges', ok(chargesOf(B)));
      await answer(a, 'GET charges', late);
      expect(draw('payments', b).textContent).toContain(B.words);
      draw('payments', bare(A, 1042)); // the next round starts from another person
    }
  });

  test('payments: a payment link the previous person copied is not marked on the next one\'s page', async () => {
    const back = keepGlobals('navigator');
    let copied = (): void => {};
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: () => new Promise<void>((r) => { copied = r; }) } } });
    try {
      const rows = { can_report: true, charges: [{ ...chargesOf(A).charges[0], id: 'r-shared', pay_link: 'https://pay.example.test/x' }] };
      const a = bare(A, 1045);
      const b = bare(B, 1046);
      draw('payments', a);
      await answer(a, 'GET charges', ok(rows));
      draw('payments', a).querySelector('[data-action="copy-link"]')!.click();
      const before = a.drawn;
      draw('payments', b);
      await answer(b, 'GET charges', ok(rows));
      const label = draw('payments', b).querySelector('[data-action="copy-link"]')!.textContent;
      copied();
      await settle();
      expect(draw('payments', b).querySelector('[data-action="copy-link"]')!.textContent).toBe(label);
      expect(a.drawn).toBe(before);
    } finally {
      back();
    }
  });

  test('payments: "I paid" of the previous person says nothing to the next one, closes nothing of theirs and reads nothing', async () => {
    const a = bare(A, 1050);
    const b = bare(B, 1051);
    draw('payments', a);
    await answer(a, 'GET charges', ok(chargesOf(A)));
    draw('payments', a).querySelector('[data-action="i-paid"]')!.click();
    const note = draw('payments', a).querySelector('[data-field="note"]')!;
    note.value = `הערה ${A.words}`;
    note.dispatch('input');
    draw('payments', a).querySelector('[data-action="i-paid-confirm"]')!.click();
    draw('payments', b);
    await answer(b, 'GET charges', ok(chargesOf(B)));
    draw('payments', b).querySelector('[data-action="i-paid"]')!.click();
    const drawn = a.drawn;
    await answer(a, `POST charges/r-${A.id}/report`, ok({ charge: { ...chargesOf(A).charges[0], state: 'reported' } }));
    const now = draw('payments', b);
    expect(!!now.querySelector('[data-pay-message]'), 'no message of the previous person').toBe(false);
    expect(!!now.querySelector('[data-report]'), 'the next person\'s open step stays').toBe(true);
    expect(now.querySelector('[data-field="note"]')!.value).toBe('');
    expect(!!now.querySelector('[data-action="i-paid-confirm"][disabled]')).toBe(false);
    expect([a.asked, a.drawn]).toEqual([[], drawn]);
  });
});

// ---------------------------------------------------------------- TRUE-RESULTS-2780: a browser that keeps nothing, and a tab that loads

/** A browser whose storage refuses every write (blocked, or full). */
class RefusingStorage extends FakeStorage {
  override setItem(): void { throw new DOMException('refused', 'QuotaExceededError'); }
}

test.describe('TRUE-RESULTS-2780 an inquiry in a browser that keeps nothing', () => {
  const conversationOf = (p: Person) => ({ inquiry: listOf(p).inquiries[0], messages: [] });
  const posts = (p: Page) => p.gate.sent.filter((s) => s.route.startsWith('POST inquiries'));
  const reply = async (p: Page, text: string): Promise<void> => {
    const box = p.$('[data-field="reply"]')!;
    box.value = text;
    box.dispatch('input');
    p.$('form')!.dispatch('submit');
    await settle();
  };
  const openFirst = async (gate = new Gate(), storage: FakeStorage | null = null): Promise<Page> => {
    gate.answers[`GET inquiries/q-${A.id}`] = conversationOf;
    const p = await opened(gate, storage);
    await press(p, 'nav [data-tab="inquiries"]');
    return p;
  };

  for (const [name, storage] of [['no storage at all', () => null], ['a storage that refuses', () => new RefusingStorage()]] as const) {
    test(`${name}: the inquiry is sent, once, and the list is read again`, async () => {
      const p = await openFirst(undefined, storage());
      const lists = p.gate.as(A).filter((r) => r === 'GET inquiries').length;
      await writeInquiry(p, 'נורה בלובי');
      expect(posts(p).map((s) => [s.as, s.body?.subject])).toEqual([[A.id, 'נורה בלובי']]);
      expect(String(posts(p)[0].body?.client_request_id)).toMatch(/^[A-Za-z0-9-]{8,64}$/);
      expect(!!p.$('[data-view="new"]'), 'the form is closed: it was sent').toBe(false);
      expect(p.gate.as(A).filter((r) => r === 'GET inquiries').length).toBe(lists + 1);
      expect(p.root.querySelectorAll('[role="alert"]')).toHaveLength(0);
    });

    test(`${name}: a reply is sent, once, and the conversation is read again`, async () => {
      const p = await openFirst(undefined, storage());
      await press(p, '[data-action="inquiry-open"]');
      await reply(p, 'תודה רבה');
      expect(posts(p).map((s) => [s.route, s.body?.text])).toEqual([[`POST inquiries/q-${A.id}/reply`, 'תודה רבה']]);
      expect(p.$('[data-field="reply"]')!.value).toBe('');
      expect(p.gate.as(A).filter((r) => r === `GET inquiries/q-${A.id}`)).toHaveLength(2);
    });

    test(`${name}: no connection - the page says it was not sent and is not kept, and the text stays; the next press sends it`, async () => {
      const p = await openFirst(undefined, storage());
      p.gate.offline = true;
      await writeInquiry(p, 'נורה בלובי');
      expect(p.$('[role="alert"]')?.textContent).toBe('השליחה לא הצליחה. השאירו את הדף פתוח ונסו שוב.');
      expect(p.$('[data-field="subject"]')!.value).toBe('נורה בלובי');
      p.gate.offline = false;
      p.$('form')!.dispatch('submit');
      await settle();
      expect(posts(p).map((s) => s.body?.subject)).toEqual(['נורה בלובי']);
      expect(!!p.$('[data-view="new"]')).toBe(false);
    });
  }

  test('the answer was lost on the way: the next press sends the same request id, so the gate stores one inquiry; another text is another id', async () => {
    const p = await openFirst();
    p.gate.lostAnswers = 1;
    await writeInquiry(p, 'נורה בלובי');
    expect(!!p.$('[role="alert"]')).toBe(true);
    p.gate.lostAnswers = 1;
    p.$('form')!.dispatch('submit');
    await settle();
    const box = p.$('[data-field="subject"]')!;
    box.value = 'נורה במדרגות';
    box.dispatch('input');
    p.$('form')!.dispatch('submit');
    await settle();
    const ids = posts(p).map((s) => s.body?.client_request_id);
    expect(ids).toHaveLength(3);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  test('a reply that did not go says so beside its field, and stays in it', async () => {
    const p = await openFirst();
    await press(p, '[data-action="inquiry-open"]');
    p.gate.offline = true;
    await reply(p, 'תודה רבה');
    expect(p.$('form [role="alert"]')?.textContent).toContain('השאירו את הדף פתוח');
    expect(p.$('[data-field="reply"]')!.value).toBe('תודה רבה');
  });

  test('two presses while it is on its way send it once', async () => {
    restore = installMiniDom().restore;
    const a = bare(A, 1101);
    a.ctx.saved.write = () => undefined;
    draw('inquiries', a);
    await answer(a, 'GET inquiries', ok(listOf(A)));
    draw('inquiries', a).querySelector('[data-action="inquiry-new"]')!.click();
    const form = draw('inquiries', a);
    const box = form.querySelector('[data-field="subject"]')!;
    box.value = 'נורה בלובי';
    box.dispatch('input');
    form.querySelector('form')!.dispatch('submit');
    draw('inquiries', a).querySelector('form')!.dispatch('submit');
    expect(a.asked.filter((c) => c.what === 'POST inquiries')).toHaveLength(1);
    expect(draw('inquiries', a).querySelector('[data-field="subject"]')!.value, 'until the answer the text is on the screen').toBe('נורה בלובי');
    await answer(a, 'POST inquiries', ok({ id: 'q9' }));
    expect(!!draw('inquiries', a).querySelector('[data-view="new"]')).toBe(false);
  });

  test('somebody else signed in: nothing goes as them, and the page says there was a new sign-in', async () => {
    const p = await openFirst();
    otherTab(p);
    await writeInquiry(p, `נושא ${A.words}`);
    expect(posts(p)).toEqual([]);
    expect(!!p.$('[data-screen="changed"]')).toBe(true);
    await press(p, '[data-screen="changed"] button');
    await press(p, 'nav [data-tab="inquiries"]');
    nothingOf(p, A, 'the inquiries of the second person');
    await writeInquiry(p, `נושא ${B.words}`);
    expect(posts(p).map((s) => [s.as, s.body?.subject])).toEqual([[B.id, `נושא ${B.words}`]]);
  });

  test('a late answer of the previous person\'s inquiry changes nothing for the next one, and does not hold up theirs', async () => {
    restore = installMiniDom().restore;
    for (const late of [ok({ id: 'q9' }), no(503)]) {
      const generation = 1110 + (late.ok ? 0 : 5);
      const [a, b] = [bare(A, generation), bare(B, generation + 1)];
      for (const x of [a, b]) x.ctx.saved.write = () => undefined;
      const write = async (x: Bare, who: Person): Promise<void> => {
        draw('inquiries', x);
        await answer(x, 'GET inquiries', ok(listOf(who)));
        draw('inquiries', x).querySelector('[data-action="inquiry-new"]')!.click();
        const form = draw('inquiries', x);
        const box = form.querySelector('[data-field="subject"]')!;
        box.value = `נושא ${who.words}`;
        box.dispatch('input');
        form.querySelector('form')!.dispatch('submit');
      };
      await write(a, A);
      await write(b, B);
      expect(b.asked.filter((c) => c.what === 'POST inquiries')).toHaveLength(1);
      const drawn = a.drawn;
      await answer(a, 'POST inquiries', late);
      const now = draw('inquiries', b);
      expect(now.textContent).not.toContain(A.words);
      expect(!!now.querySelector('[role="alert"]')).toBe(false);
      expect(now.querySelector('[data-field="subject"]')!.value).toBe(`נושא ${B.words}`);
      expect(a.drawn).toBe(drawn);
    }
  });
});

test.describe('TRUE-RESULTS-2780 the committee tab while its part is on its way', () => {
  /** The tab's own file, fresh for each test (its part loads once for a page), with a small part in place of the real one. */
  async function tab(fails: boolean): Promise<(b: Bare) => MiniElement> {
    const { build } = await import('esbuild');
    const out = await build({
      stdin: { contents: "import './section-committee'; export { sections } from './registry';", resolveDir: RES, loader: 'ts' },
      bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent',
      plugins: [{ name: 'part', setup: (b) => {
        b.onResolve({ filter: /committee-mode$/ }, () => ({ path: 'part', namespace: 'part' }));
        b.onLoad({ filter: /.*/, namespace: 'part' }, () => ({ contents: fails ? "throw new Error('not loaded');"
          : "export const renderCommittee = (ctx) => { const p = document.createElement('p'); p.append('הוועד של ' + ctx.me.device.id); return p; }; export const leaveCommittee = () => {}; export const committeeHeading = () => null;" }));
      } }],
    });
    const m = { exports: {} as { sections(): { id: string; render(ctx: SectionCtx): unknown }[] } };
    new Function('module', 'exports', out.outputFiles[0].text)(m, m.exports);
    const own = m.exports.sections().find((s) => s.id === 'committee')!;
    return (b) => own.render(b.ctx) as MiniElement;
  }
  test.beforeEach(() => { restore = installMiniDom().restore; });

  test('the person changed meanwhile: the tab of the one who is here now is drawn when the part arrives', async () => {
    const drawTab = await tab(false);
    const [a, b] = [bare(A, 1), bare(B, 2)];
    expect(drawTab(a).getAttribute('data-view')).toBe('loading');
    expect(drawTab(b).getAttribute('data-view')).toBe('loading');
    await settle();
    expect([a.drawn, b.drawn], 'only the page that is on screen is asked to draw').toEqual([0, 1]);
    expect(drawTab(b).textContent).toBe(`הוועד של ${B.id}`);
  });

  test('the person changed and the part did not come: the one who is here now gets the key to try again', async () => {
    const drawTab = await tab(true);
    const [a, b] = [bare(A, 1), bare(B, 2)];
    drawTab(a);
    drawTab(b);
    await settle();
    expect([a.drawn, b.drawn]).toEqual([0, 1]);
    expect(!!drawTab(b).querySelector('[data-action="retry"]')).toBe(true);
  });

  test('one person: drawn once when the part arrives, as before', async () => {
    const drawTab = await tab(false);
    const a = bare(A, 1);
    drawTab(a);
    drawTab(a);
    await settle();
    expect(a.drawn).toBe(1);
    expect(drawTab(a).textContent).toBe(`הוועד של ${A.id}`);
  });
});

// ---------------------------------------------------------------- the general guard: a new request without the two rules fails here

/** A source without its comments. */
const code = (file: string): string =>
  readFileSync(path.join(RES, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
const FILES = readdirSync(RES).filter((f) => f.endsWith('.ts'));

test.describe('RESIDENT-SAME-PERSON-2780 the guard over every request of the page', () => {
  /** the client's methods that speak for nobody on the page: before a sign-in, the question who is here, and its own workings */
  const FREE = ['constructor', 'inApp', 'useTimeouts', 'answerWaitMs', 'pictureWaitMs', 'now', 'sleep', 'call', 'building', 'pairStart', 'pairVerify', 'openSession', 'exchange',
    'hasSession', 'forget', 'authed', 'write', 'me'];

  test('every method of the gate client is known here: it speaks for nobody, or it is proven above to keep to its device', () => {
    const names = Object.getOwnPropertyNames(GateClient.prototype);
    expect(names.filter((n) => !FREE.includes(n) && !(n in BOUND)), 'a new method: add it to BOUND (it is then tested for rule 1), or to FREE with a reason').toEqual([]);
    expect(Object.keys(BOUND).filter((n) => !names.includes(n)), 'a method that is gone').toEqual([]);
  });

  test('a session goes out through one place of the client only', () => {
    const src = code('api.ts');
    expect(src.match(/this\.call\b[^;]*?\bsession: /g) ?? [], 'only `authed` hands a session to `call`').toHaveLength(1);
    expect(src.match(/'x-gate-session'/g)).toHaveLength(1);
    expect(src.match(/\.fetch\(/g)).toHaveLength(1);
  });

  test('every door of a section keeps both rules: it names the device, a late answer never comes, and an old page asks for nothing', async () => {
    let seen: SectionCtx | null = null;
    registerSection({ id: 'probe-2780', order: 1, feature: null, label: { he: 'x', en: 'x' }, icon: 'M0 0', render: (ctx) => { seen = ctx; return document.createElement('div'); } });
    try {
      const m = installMiniDom();
      restore = m.restore;
      const root = m.doc.createElement('div');
      m.doc.body.appendChild(root);
      const calls: Array<{ name: string; args: unknown[]; done(r: Result<unknown>): void }> = [];
      let me = meOf(A);
      const door = (name: string) => (...args: unknown[]) => new Promise((done) => calls.push({ name, args, done: done as unknown as (r: Result<unknown>) => void }));
      const api = { useTimeouts: () => {}, openSession: async () => ok({ session: 's', expires_in: 900 }), me: async () => ok(me), get: door('get'), send: door('send'), image: door('image') };
      const app = new ResidentApp({
        root: root as unknown as HTMLElement, place: { prefix: 'home', page: 'app', link: null }, api: api as unknown as GateClient,
        store: new SavedState(new FakeStorage()), bridge: null, nav: ['he'], replaceUrl: () => {},
      });
      void app.start();
      await settle();
      m.doc.querySelector('nav [data-tab="probe-2780"]')!.click();
      const ctx = seen as unknown as SectionCtx;
      const args: Record<string, unknown[]> = { get: ['inquiries'], send: ['POST', 'inquiries', { a: 1 }], image: ['c/inquiries/q1/photos/p1'] };
      const doors = ctx.api as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
      expect(Object.keys(doors).filter((k) => !(k in args)), 'a new door of a section: add its arguments here').toEqual([]);
      calls.length = 0;
      const arrived: string[] = [];
      for (const k of Object.keys(doors)) void doors[k](...args[k]).then(() => arrived.push(k), () => arrived.push(`${k} failed`));
      await settle();
      expect(calls.map((c) => c.name)).toEqual(Object.keys(doors));
      for (const c of calls) expect(c.args.at(-1), `${c.name} says for which device it asks`).toBe(A.id);
      // while the person is here an answer arrives as it came
      calls[0].done(ok({ fine: 1 }));
      await settle();
      expect(arrived).toEqual([calls[0].name]);
      // the person changes: the answers still on their way reach nobody, and the old context neither asks, reads nor keeps
      me = meOf(B);
      await ctx.refreshMe();
      for (const c of calls.slice(1)) c.done(ok({ late: 1 }));
      await settle();
      expect(arrived, 'a late answer never comes').toEqual([calls[0].name]);
      calls.length = 0;
      for (const k of Object.keys(doors)) void doors[k](...args[k]).then(() => arrived.push(k), () => arrived.push(k));
      ctx.saved.write('probe', { of: 'A' });
      await settle();
      expect(calls.map((c) => c.name), 'nothing is asked for a person who is gone').toEqual([]);
      expect(arrived).toHaveLength(1);
      expect((seen as unknown as SectionCtx).saved.read('probe')).toBeNull();
      void ctx.signout();
      await settle();
      expect(m.doc.querySelector('header h1')!.textContent, 'an old page signs nobody out').toBe(B.building);
    } finally {
      registerSection({ id: 'probe-2780', order: 1, feature: 'no-such-feature', label: { he: 'x', en: 'x' }, icon: 'M0 0', render: () => document.createElement('div') });
    }
  });

  test('the frame: every answer it waits for is checked against the page\'s generation before it is used', () => {
    const src = code('app.ts');
    const known = ['useTimeouts', 'openSession', 'me', 'building', 'pairStart', 'pairVerify', 'signout'];
    const used = [...src.matchAll(/env\.api\.(\w+)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(8);
    expect(used.filter((n) => !known.includes(n)), 'a new request of the frame').toEqual([]);
    // (the sign-out's answer is about the marks of its own device, whoever is on the page: they are kept by the device, tested above)
    const awaited = [...src.matchAll(/= await this\.env\.api\.(\w+)\([^;]*;([\s\S]{0,140})/g)].filter((m) => m[1] !== 'signout');
    expect(awaited.map((m) => m[1]).sort()).toEqual(['building', 'me', 'me', 'openSession', 'openSession', 'pairStart', 'pairVerify']);
    expect(used.filter((n) => !['useTimeouts', 'signout'].includes(n)), 'each request of the frame is waited for in this one form').toHaveLength(awaited.length);
    for (const m of awaited) expect(m[2], `${m[1]}: no use of the answer before the check`).toMatch(/^(?:\s*this\.(?:busy|typed) = [^;]+;)*\s*if \(gen !== this\.generation\) return;/);
  });

  test('the sections reach the network through their context only', () => {
    const own = ['api.ts', 'app.ts', 'main.ts'];
    for (const f of FILES.filter((x) => !own.includes(x))) {
      const src = code(f);
      expect(src, `${f} holds no gate client`).not.toMatch(/\bGateClient\b|x-gate-(?:session|committee)|env\.api\b/);
      if (f !== 'download-page.ts') expect(src, `${f} asks nothing by itself`).not.toMatch(/\bfetch\b|\bpublicFetch\b/);
      for (const m of src.matchAll(/\bapi\.(\w+)/g)) expect(['get', 'send', 'image'], `${f}: api.${m[1]}`).toContain(m[1]);
    }
  });

  test('a section that keeps something of a person keeps it by the page\'s generation, not only by the device', () => {
    // module state of a section outlives a drawing: each of these files must know when its person is gone
    // (section-home.ts keeps one flag of the drawing - "open the phones next" - and nothing a request answered)
    for (const f of FILES.filter((x) => /^(section|committee)-/.test(x) && x !== 'section-home.ts')) {
      const src = code(f);
      if (!/\bctx\.api\.(?:get|send|image)\b/.test(src) || !/^let /m.test(src)) continue;
      expect(src, `${f}: state beside requests, without the generation`).toMatch(/ctx\.generation/);
    }
  });
});

leavesNoGlobals();
