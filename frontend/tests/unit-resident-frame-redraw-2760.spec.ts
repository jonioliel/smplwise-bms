import { test, expect } from '@playwright/test';
import { failureOf, type GateClient, type Me, type Result } from '../src/resident/api';
import { ResidentApp } from '../src/resident/app';
import { h } from '../src/resident/dom';
import { patch } from '../src/resident/patch';
import '../src/resident/sections';
import { SavedState } from '../src/resident/store';
import { installMiniDom, type MiniDocument, type MiniElement } from './helpers/mini-dom';
import { leavesNoGlobals } from './helpers/page-globals';

// RESIDENT-FRAME-REDRAW-2760: the residents' page draws the frame (header, banner, bottom bar) and every tab other than committee mode
// again INTO what it drew before - an answer of `me`, a language, a tab change and a tab's own answer change only what their data
// changed. The real frame (app.ts) and the real tabs (sections.ts) on a small document (helpers/mini-dom.ts), with a gate whose every
// request waits until the spec answers it. A "press" is a browser's: it goes down on one node and up on the node that is there then; it
// clicks only when both are the same node.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-frame-redraw-2760.spec.ts
// Invented sample data only.

interface Call { what: string; body?: Record<string, unknown>; done(r: Result<unknown>): void }

/** The gate: a request waits until the spec answers it (the oldest one of that route first); `auto` routes answer at once. */
class Gate {
  calls: Call[] = [];
  asked: string[] = [];
  auto: Record<string, unknown> = { 'POST session': { session: 's', expires_in: 900 } };
  private ask = (what: string, body?: Record<string, unknown>): Promise<Result<never>> => new Promise((done) => {
    this.asked.push(what);
    if (what in this.auto) done({ ok: true, value: this.auto[what] as never });
    else this.calls.push({ what, body, done: done as unknown as Call['done'] });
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
    send: (m: string, p: string, b?: Record<string, unknown>) => this.ask(`${m} ${p}`, b),
  };
  count(what: string): number { return this.asked.filter((w) => w === what).length; }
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

let people = 0;
/** One person's `me`: every spec has its own device, so nothing a tab keeps for an earlier spec's person is shown. */
function person(over: Partial<Me> = {}): Me {
  people++;
  return {
    device: { id: `dev-${people}`, kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' },
    cards: [{ id: 'c1', name: 'דנה לוי', role: 'tenant', building: 'מגדל האלה', unit: '23', lang: 'he' }],
    consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0,
    features: ['messages', 'inquiries', 'payments'], ...over,
  } as unknown as Me;
}

const FEED = { messages: [
  { id: 'm2', title: 'אסיפת דיירים', body: 'ביום ראשון בלובי.', urgent: false, author: 'committee', building: 'מגדל האלה', sent_at: '2026-12-19T09:00:00Z', read: false, read_at: null, reminded_at: null },
  { id: 'm1', title: 'הפסקת מים', body: 'מחר בבוקר.', urgent: true, author: 'management', building: 'מגדל האלה', sent_at: '2026-12-18T09:00:00Z', read: true, read_at: '2026-12-18T10:00:00Z', reminded_at: null },
], next: null };
const ROW = { id: 'q1', card_id: 'c1', to: 'committee', subject: 'נזילה בחדר המדרגות', state: 'answered', ticket: null, created_at: '2026-12-18T08:00:00Z', updated_at: '2026-12-19T08:00:00Z', unread: false };
const LIST = { inquiries: [ROW], options: [{ card_id: 'c1', building: 'מגדל האלה', unit: '23', to: ['committee'] }], photo: false, unread: 0 };
const said = (id: string, author: string, text: string) => ({ id, author, text, at: '2026-12-19T08:00:00Z', photo: null });
const CONVERSATION = { inquiry: ROW, messages: [said('a1', 'resident', 'יש נזילה.'), said('a2', 'committee', 'נבדוק מחר.')] };

interface Page { doc: MiniDocument; gate: Gate; app: ResidentApp; root: MiniElement; $(s: string): MiniElement | null; $$(s: string): MiniElement[] }

let restore: (() => void) | null = null;
test.afterEach(() => { restore?.(); restore = null; });

/** The page opened on a paired phone: the session, then `me` (answered with `me`), then home and the messages feed's read. */
async function open(me: Me, opts: { store?: SavedState; session?: 'ok' | 'down' } = {}): Promise<Page> {
  const m = installMiniDom();
  restore = m.restore;
  const doc = m.doc;
  const gate = new Gate();
  if (opts.session === 'down') delete gate.auto['POST session'];
  const root = doc.createElement('div');
  doc.body.appendChild(root);
  const app = new ResidentApp({
    root: root as unknown as HTMLElement, place: { prefix: 'home', page: 'app', link: null }, api: gate.api as unknown as GateClient,
    store: opts.store ?? new SavedState(new FakeStorage()), bridge: null, nav: ['he'], replaceUrl: () => {},
  });
  void app.start();
  await settle();
  if (opts.session !== 'down') {
    gate.answer('GET me', me);
    await settle();
  }
  return { doc, gate, app, root, $: (s) => doc.querySelector(s), $$: (s) => doc.documentElement.querySelectorAll(s) };
}

/** A press: down on what `selector` finds now, `between` runs (an answer lands, the frame draws), up on what it finds then. */
async function press(p: Page, selector: string, between: () => Promise<void> | void = () => {}): Promise<boolean> {
  const down = p.$(selector);
  await between();
  await settle();
  const up = p.$(selector);
  if (!down || down !== up) return false;
  up.click();
  await settle();
  return true;
}

const tab = async (p: Page, id: string): Promise<void> => { expect(await press(p, `nav [data-tab="${id}"]`)).toBe(true); };
/** the changes made to nodes in the document since `from`, inside the nodes the selectors find */
const changedIn = (p: Page, from: number, selectors: string[]) => {
  const zones = selectors.flatMap((s) => p.$$(s));
  return p.doc.changes.slice(from).filter((c) => zones.some((z) => z === c.target || z.contains(c.target))).map((c) => c.detail);
};
/** the same nodes, in the same order (identity; a deep compare of nodes would walk the whole document) */
const same = (a: Array<MiniElement | null>, b: Array<MiniElement | null>): boolean => a.length === b.length && a.every((n, i) => n === b[i]);
const frameNodes = (p: Page) => [p.$('header h1'), p.$('header .units'), ...p.$$('nav button')];

test.describe('RESIDENT-FRAME-REDRAW-2760 the frame and the tabs draw only what changed', () => {
  test('an answer of me patches the frame: the header, the bottom bar and the tab stay the same nodes and keep the focus', async () => {
    const me = person();
    const p = await open(me);
    await tab(p, 'settings');
    const before = frameNodes(p);
    const tabNode = p.$('[data-screen="settings"]');
    const phones = p.$('[data-action="phones"]')!;
    expect(await press(p, '[data-action="consent-switch"]')).toBe(true);
    p.gate.answer('POST consent', { ok: true });
    await settle();
    phones.focus();
    const from = p.doc.changes.length;
    p.gate.answer('GET me', { ...me, consent: { asked: false, answer: 'no' } });
    await settle();
    expect(same(frameNodes(p), before), 'the header and the bottom bar are the nodes drawn before').toBe(true);
    expect(p.$('[data-screen="settings"]') === tabNode, 'the tab is the node drawn before').toBe(true);
    expect(p.doc.activeElement === phones, 'the focus stays on the control that had it').toBe(true);
    expect(changedIn(p, from, ['header', 'nav']), 'an answer that changed no word of the frame touches nothing in it').toEqual([]);
    expect(p.$('[data-action="consent-switch"]')!.getAttribute('aria-checked')).toBe('false');
    // the switch kept its node and runs the handler of the drawing it is now: pressed again, it asks for the consent back
    expect(await press(p, '[data-action="consent-switch"]')).toBe(true);
    expect(p.gate.calls.find((c) => c.what === 'POST consent')?.body).toMatchObject({ answer: 'yes' });
    p.gate.answer('POST consent', { ok: true }); // the write ends: settings keeps no write of this spec running for the next one
    await settle();
  });

  test('a press on the bottom bar that spans a drawing lands once', async () => {
    const me = person({ new_devices: 1 });
    const p = await open(me);
    expect(await press(p, '[data-card="new-device"] [data-action="seen"]')).toBe(true);
    p.gate.answer('POST devices/seen', { ok: true });
    await settle();
    expect(p.gate.waiting('GET me')).toBe(true);
    const landed = await press(p, 'nav [data-tab="settings"]', () => p.gate.answer('GET me', { ...me, new_devices: 0 }));
    expect(landed, 'the press goes down and up on the same button').toBe(true);
    expect(!!p.$('[data-screen="settings"]'), 'settings opened').toBe(true);
    expect(p.$('nav [data-tab="settings"]')!.getAttribute('aria-current')).toBe('page');
    expect(p.$('nav [data-tab="settings"]')!.listenerCount('click'), 'one listener: the press runs once').toBe(1);
  });

  test('a press on the banner that spans a drawing lands once', async () => {
    const store = new SavedState(new FakeStorage());
    const me = person();
    store.patch({ me, paired: true });
    const p = await open(me, { store, session: 'down' });
    p.gate.refuse('POST session', 503);
    await settle();
    expect(!!p.$('[data-banner="updating"]')).toBe(true);
    const asked = p.gate.count('POST session');
    const retry = p.$('[data-banner] [data-action="retry"]')!;
    retry.focus(); // a finger's press focuses the button
    const landed = await press(p, '[data-banner] [data-action="retry"]', async () => {
      void p.app.back(); // the connection came back: the page asks the gate again and draws the frame
      await settle();
      p.gate.refuse('POST session', 503);
    });
    expect(landed, 'the press goes down and up on the same button').toBe(true);
    expect(p.gate.count('POST session') - asked, 'the drawing asked once, the press once').toBe(2);
    expect(p.doc.activeElement === retry, 'the frame drawn again in place leaves the focus on the pressed button').toBe(true);
  });

  test('a tab change draws only the tab: the header and the bottom bar stay, the pressed tab keeps the focus', async () => {
    const p = await open(person());
    p.gate.answer('GET messages', FEED);
    await settle();
    const before = frameNodes(p);
    const home = p.$('[data-screen="home"]');
    const settings = p.$('nav [data-tab="settings"]')!;
    settings.focus();
    settings.click();
    await settle();
    expect(same(frameNodes(p), before)).toBe(true);
    expect(!!p.$('[data-screen="settings"]')).toBe(true);
    expect(!p.$('[data-screen="home"]')).toBe(true);
    expect(p.$('[data-screen="settings"]') !== home, 'another tab is drawn anew, never made out of the one before').toBe(true);
    expect(p.doc.activeElement === settings).toBe(true);
    expect(settings.getAttribute('aria-current')).toBe('page');
    expect(p.$('nav [data-tab="home"]')!.hasAttribute('aria-current')).toBe(false);
  });

  test('a language change draws only what changed: the same nodes in the new words, the pressed button keeps the focus', async () => {
    const p = await open(person());
    await tab(p, 'settings');
    const before = frameNodes(p);
    const en = p.$('[data-action="lang-en"]')!;
    en.focus();
    en.click();
    await settle();
    expect(same(frameNodes(p), before)).toBe(true);
    expect(p.$('[data-action="lang-en"]') === en).toBe(true);
    expect(en.getAttribute('aria-pressed')).toBe('true');
    expect(p.doc.activeElement === en).toBe(true);
    expect(p.$('nav [data-tab="settings"]')!.textContent).toContain('Settings');
  });

  test('an open confirm step stays open with its focus while the frame draws, and its press runs once', async () => {
    const me = person();
    const p = await open(me);
    await tab(p, 'settings');
    expect(await press(p, '[data-action="signout"]')).toBe(true);
    const confirm = p.$('[data-action="signout-confirm"]')!;
    expect(p.doc.activeElement === confirm).toBe(true);
    expect(await press(p, '[data-action="consent-switch"]')).toBe(true);
    p.gate.answer('POST consent', { ok: true });
    await settle();
    p.gate.answer('GET me', { ...me, consent: { asked: false, answer: 'no' } });
    await settle();
    expect(p.$('[data-action="signout-confirm"]') === confirm, 'the step is open, the same node').toBe(true);
    expect(p.doc.activeElement === confirm, 'its focus stays').toBe(true);
    expect(await press(p, '[data-action="signout-confirm"]')).toBe(true);
    expect(p.gate.count('POST signout')).toBe(1);
  });

  test('a text box keeps the focus and what is typed while answers land; a sent reply empties it', async () => {
    const p = await open(person());
    p.gate.answer('GET messages', FEED);
    await tab(p, 'inquiries');
    p.gate.answer('GET inquiries', LIST);
    await settle();
    expect(await press(p, '[data-action="inquiry-open"]')).toBe(true);
    p.gate.answer('GET inquiries/q1', CONVERSATION);
    await settle();
    const box = p.$('[data-field="reply"]')!;
    const type = (text: string): void => { box.value = text; box.dispatch('input'); };
    box.focus();
    type('עדיין מטפטף');
    p.$('form')!.dispatch('submit');
    await settle();
    expect(p.gate.waiting('POST inquiries/q1/reply')).toBe(true);
    expect(p.$('[data-field="reply"]') === box, 'the same box').toBe(true);
    expect(box.value, 'the sent reply left the box').toBe('');
    type('ותודה');
    p.gate.answer('POST inquiries/q1/reply', { ok: true });
    await settle();
    p.gate.answer('GET inquiries', LIST);
    await settle();
    expect(p.$('[data-field="reply"]') === box, 'the conversation stays on the screen while it is read again').toBe(true);
    p.gate.answer('GET inquiries/q1', { ...CONVERSATION, messages: [...CONVERSATION.messages, said('a3', 'resident', 'עדיין מטפטף')] });
    await settle();
    expect(p.$('[data-field="reply"]') === box).toBe(true);
    expect(p.doc.activeElement === box, 'the focus stays in the box').toBe(true);
    expect(box.value, 'what is typed stays').toBe('ותודה');
    expect(p.$$('[data-role="conversation"] li').length).toBe(3);
  });

  test('a form kept by a drawing in place sends with the drawing it is now: a reply after the connection went keeps to the outbox', async () => {
    const p = await open(person());
    p.gate.answer('GET messages', FEED);
    await tab(p, 'inquiries');
    p.gate.answer('GET inquiries', LIST);
    await settle();
    expect(await press(p, '[data-action="inquiry-open"]')).toBe(true);
    p.gate.answer('GET inquiries/q1', CONVERSATION);
    await settle();
    const form = p.$('form')!;
    const box = p.$('[data-field="reply"]')!;
    delete p.gate.auto['POST session'];
    void p.app.retry(); // the gate stops answering: the frame is drawn again in place, with the banner
    await settle();
    p.gate.refuse('POST session', 503);
    await settle();
    expect(!!p.$('[data-banner="updating"]')).toBe(true);
    expect(p.$('form') === form && p.$('[data-field="reply"]') === box, 'the form and its box are the nodes drawn before').toBe(true);
    box.value = 'עדיין מטפטף';
    box.dispatch('input');
    form.dispatch('submit');
    await settle();
    expect(p.gate.waiting('POST inquiries/q1/reply'), 'no connection: the reply waits in the outbox').toBe(false);
    expect(!!p.$('[data-role="inquiries-note"]'), 'and the page says it will be sent').toBe(true);
  });

  test('the messages feed: its answer changes only its card, a message opens in place, a drawing in place reads nothing again', async () => {
    const me = person({ new_devices: 1 });
    const p = await open(me);
    expect(p.gate.count('GET messages')).toBe(1);
    const before = frameNodes(p);
    const from = p.doc.changes.length;
    p.gate.answer('GET messages', FEED);
    await settle();
    expect(changedIn(p, from, ['header', 'nav'])).toEqual([]);
    expect(same(frameNodes(p), before)).toBe(true);
    const head = p.$('button[data-message="m2"]')!;
    head.focus();
    expect(await press(p, 'button[data-message="m2"]')).toBe(true);
    expect(p.$('button[data-message="m2"]') === head, 'the pressed message is the same node').toBe(true);
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(p.doc.activeElement === head).toBe(true);
    p.gate.answer('POST messages/m2/read', { ok: true, read_at: '2026-12-20T09:00:00Z' });
    await settle();
    expect(!!p.$('[data-item="m2"] [data-read]')).toBe(true);
    // the frame draws again in place (an answer of `me`): the card keeps its nodes and reads nothing again
    expect(await press(p, '[data-action="seen"]')).toBe(true);
    p.gate.answer('POST devices/seen', { ok: true });
    await settle();
    p.gate.answer('GET me', { ...me, new_devices: 0 });
    await settle();
    expect(p.$('button[data-message="m2"]') === head).toBe(true);
    expect(p.doc.activeElement === head).toBe(true);
    expect(p.gate.count('GET messages'), 'a drawing in place reads the feed no more').toBe(1);
    // a new visit of home reads it again, and the messages stay on the screen meanwhile
    await tab(p, 'settings');
    await tab(p, 'home');
    expect(p.gate.count('GET messages')).toBe(2);
    expect(p.$$('[data-item]').length, 'the messages stay while they are read again').toBe(2);
  });

  test('committee mode keeps its own section in the frame: the part draws into the node on the page', async () => {
    const p = await open(person({ features: ['committee'], committee: { state: 'on', capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false } } } as Partial<Me>));
    await tab(p, 'committee');
    for (let i = 0; i < 50 && !p.gate.waiting('GET c/home'); i++) await new Promise((r) => setTimeout(r, 20)); // the part is loaded
    p.gate.answer('GET c/home', { capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false },
      inquiries: { new: 0, open: 1 }, payments: { reported: 0 }, messages: { left: 2, per_day: 2 } });
    await settle();
    expect(!!p.$('[data-screen="committee"] [data-action="inquiries"]'), 'the answer reached the section on the page').toBe(true);
    expect(p.$$('[data-screen="committee"]').length).toBe(1);
  });

  test('the patch matches a node without a key in order: a sibling of its kind that goes before it never takes its place', () => {
    restore = installMiniDom().restore;
    const old = h('div', null, h('p', null, 'a'), h('span', null, 'x'), h('p', null, 'b'));
    const kept = old.childNodes[2];
    patch(old, h('div', null, h('span', null, 'x'), h('p', null, 'b')));
    expect(old.childNodes.length).toBe(2);
    expect(old.childNodes[1] === kept, 'the p after the span stays (a focus in it would stay)').toBe(true);
  });
});

leavesNoGlobals();
