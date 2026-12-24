import { test, expect } from '@playwright/test';
import { failureOf, type Me, type Result } from '../src/resident/api';
import { COMMITTEE_WORDS, renderCommittee } from '../src/resident/committee-mode';
import type { SectionCtx } from '../src/resident/registry';
import { pick } from '../src/resident/text';
import { installMiniDom, type MiniDocument, type MiniElement, type MiniNode } from './helpers/mini-dom';
import { leavesNoGlobals } from './helpers/page-globals';

// TENANTS-COMMITTEE-MODE-REDRAW-2750: committee mode of the residents' page draws a gate answer into the section it already drew - only
// what changed in the data changes, the page's frame is not drawn again, and a press, the focus and an open confirm step survive the
// answer. Node only, on a small document (helpers/mini-dom.ts) and a frame that draws like app.ts `render` (a new header, main and nav
// every time, the section put into the new main). A "press" is a browser's: it goes down on one node and up on the node that is there
// then; it clicks only when both are the same node.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-redraw-2750.spec.ts
// Invented sample data only.

const W = COMMITTEE_WORDS;
const SEAT = { state: 'on', capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false } } as const;
const ME = {
  device: { id: 'd1', kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' },
  cards: [{ id: 'c1', name: 'דנה', role: 'committee_chair', building: 'מגדל', unit: '23', lang: 'he' }], consent: { asked: true, answer: null }, new_devices: 0,
  features: ['inquiries', 'payments', 'committee'], committee: SEAT,
} as unknown as Me;

const HOME = { capacity: 'chair', can: SEAT.can, inquiries: { new: 1, open: 2 }, payments: { reported: 1 }, messages: { left: 2, per_day: 2 } };
const item = (over: Record<string, unknown> = {}) => ({ id: 'q1', subject: 'נזילה בחדר המדרגות', unit: '4', name: 'יעל', state: 'open', own: false,
  updated_at: '2027-02-27T08:00:00Z', revision: 1, ...over });
const MESSAGES = [
  { id: 'm1', author: 'resident', mine: false, text: 'יש נזילה מהתקרה.', at: '2027-02-27T07:30:00Z', photo: null },
  { id: 'm2', author: 'committee', mine: false, text: 'קיבלנו, נבדוק מחר.', at: '2027-02-27T09:00:00Z', photo: null },
  { id: 'm3', author: 'resident', mine: false, text: 'תודה, עדיין מטפטף.', at: '2027-02-27T18:10:00Z', photo: null },
];
const conversation = (over: Record<string, unknown> = {}) => ({ inquiry: item(over), messages: MESSAGES.map((m) => ({ ...m })) });
const INQUIRIES = { page: 0, pages: 1, open: 2, new: 1, items: [item(), item({ id: 'q2', subject: 'המעלית נתקעת', unit: '7', state: 'new' })] };
const ROWS = { charge: { id: 'ch1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', period: '2027-03', counts: {} }, page: 0, pages: 1,
  rows: [{ id: 'p1', unit: '4', state: 'reported', means: 'transfer', reported_at: '2027-03-02T10:00:00Z', own: false, revision: 2 }] };
const CHARGES = { charges: [{ id: 'ch1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', period: '2027-03',
  counts: { unpaid: 1, late: 0, reported: 1, paid: 0, exempt: 0, total: 2 } }] };

interface Call { what: string; body?: Record<string, unknown>; done(r: Result<unknown>): void }

/** The gate: every request waits until the spec answers it (the oldest one of that route first). */
class Gate {
  calls: Call[] = [];
  sent: Call[] = [];
  get = <T>(path: string): Promise<Result<T>> => new Promise((done) => { this.calls.push({ what: `GET ${path}`, done: done as unknown as Call['done'] }); });
  send = <T>(method: string, path: string, body?: Record<string, unknown>): Promise<Result<T>> => new Promise((done) => {
    const c = { what: `${method} ${path}`, body, done: done as unknown as Call['done'] };
    this.calls.push(c);
    this.sent.push(c);
  });
  waiting(what: string): boolean { return this.calls.some((c) => c.what === what); }
  private take(what: string): Call {
    const i = this.calls.findIndex((c) => c.what === what);
    if (i < 0) throw new Error(`no request ${what} (waiting: ${this.calls.map((c) => c.what).join(', ')})`);
    return this.calls.splice(i, 1)[0];
  }
  answer(what: string, value: unknown): void { this.take(what).done({ ok: true, value }); }
  refuse(what: string, status: number, body: Record<string, unknown>): void { this.take(what).done({ ok: false, failure: failureOf(status, body) }); }
}

const settle = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };

let generations = 0;

/** The page's frame as app.ts draws it: header, main with the section, nav - all new on every drawing. Each spec is a page load of its
 * own (a new generation: committee mode starts again, nothing of an earlier spec stays). */
function page(doc: MiniDocument, gate: Gate) {
  const generation = ++generations;
  const root = doc.createElement('div');
  doc.body.appendChild(root);
  let frames = 0;
  const ctx = (): SectionCtx => ({
    lang: 'he', me: ME, online: true, saved: { read: () => null, write: () => {} },
    // the photos route (TENANTS-COMMITTEE-PHOTOS-PHONE-2750): no message here carries a photo, so it is never asked
    api: { get: gate.get, send: gate.send, image: async () => ({ ok: false, failure: failureOf(404, { code: 'not_found' }) }) },
    t: (w) => pick('he', w), go: () => {}, rerender: () => draw(), refreshMe: async () => draw(), generation,
    setLang: async () => true, signout: async () => true, update: null, installUpdate: () => {}, appVersion: null,
  });
  function draw(): void {
    frames++;
    const main = doc.createElement('main');
    main.appendChild(renderCommittee(ctx()) as unknown as MiniNode);
    root.replaceChildren(doc.createElement('header'), main, doc.createElement('nav'));
  }
  const section = (): MiniElement => {
    const s = doc.querySelector('[data-screen="committee"]');
    if (!s) throw new Error('no committee section');
    return s;
  };
  const one = (selector: string): MiniElement => {
    const el = section().querySelector(selector);
    if (!el) throw new Error(`nothing matches ${selector} in ${section().textContent}`);
    return el;
  };
  const maybe = (selector: string): MiniElement | null => section().querySelector(selector);
  /** a browser's press: down on what is there now, up on what is there then; a click only when it is the same node */
  const press = (find: () => MiniElement | null | undefined) => {
    const down = find();
    if (!down) throw new Error('nothing to press');
    return { up: (): boolean => { const under = find(); if (under !== down) return false; under.click(); return true; } };
  };
  return { draw, section, one, maybe, press, frames: () => frames };
}

/** The same nodes, one by one (identity, not a look-alike). */
function sameNodes(now: MiniElement[], before: MiniElement[], what: string): void {
  expect(now.length, what).toBe(before.length);
  now.forEach((n, i) => expect(n === before[i], `${what} ${i + 1}`).toBe(true));
}

/** Every change the page saw inside the committee section since `from` (the log's length then). */
const inside = (doc: MiniDocument, section: MiniElement, from: number) =>
  doc.changes.slice(from).filter((c) => c.target === section || section.contains(c.target)).map((c) => `${c.kind} ${c.target.nodeName} ${c.detail}`);

/** home -> the inquiries -> the first conversation, every answer from the gate */
async function toConversation(p: ReturnType<typeof page>, gate: Gate): Promise<void> {
  p.draw();
  gate.answer('GET c/home', HOME);
  await settle();
  p.one('[data-action="inquiries"]').click();
  gate.answer('GET c/inquiries', INQUIRIES);
  await settle();
  p.section().querySelectorAll('[data-action="open"]')[0].click();
  gate.answer('GET c/inquiries/q1', conversation());
  await settle();
  expect(p.section().getAttribute('data-view')).toBe('conv');
}

test.describe('TENANTS-COMMITTEE-MODE-REDRAW-2750 a gate answer draws only what changed', () => {
  let dom: ReturnType<typeof installMiniDom>;
  test.beforeEach(() => { dom = installMiniDom(); });
  test.afterEach(() => dom.restore());

  test('an identical answer touches nothing: the read again after a refused close keeps the screen, the open step and the focus', async () => {
    const gate = new Gate();
    const p = page(dom.doc, gate);
    await toConversation(p, gate);
    const frames = p.frames();
    const section = p.section();
    p.one('[data-action="close"]').click();
    p.one('[data-action="close-confirm"]').click();
    expect(gate.sent.at(-1)?.body).toMatchObject({ revision: 1 });
    gate.refuse('POST c/inquiries/q1/close', 409, { code: 'inquiry_moved' }); // another member answered meanwhile
    await settle();
    expect(p.section().textContent).toContain(pick('he', W.moved));
    // the screen is read again, and keeps what it shows until the gate answers
    expect(gate.waiting('GET c/inquiries/q1')).toBe(true);
    expect(p.section().querySelectorAll('[data-msg]')).toHaveLength(2);
    expect(p.section().textContent).not.toContain(pick('he', W.loading));
    p.one('[data-action="close"]').click(); // the member asks to close again while it is read
    const confirm = p.one('[data-action="close-confirm"]');
    confirm.focus();
    const msgs = p.section().querySelectorAll('[data-msg]');
    const title = p.one('.cm-bar h2');
    const from = dom.doc.changes.length;
    gate.answer('GET c/inquiries/q1', conversation({ revision: 2 })); // the same conversation: only its revision is new
    await settle();
    expect(inside(dom.doc, section, from), 'an identical answer changes nothing on the page').toEqual([]);
    expect(p.section() === section, 'the same section').toBe(true);
    sameNodes(p.section().querySelectorAll('[data-msg]'), msgs, 'the messages');
    expect(p.one('.cm-bar h2') === title, 'the same title').toBe(true);
    expect(p.maybe('[data-action="close-confirm"]') === confirm, 'the open confirm step stays open').toBe(true);
    expect(dom.doc.activeElement === confirm, 'the focus stays').toBe(true);
    expect(p.frames(), 'the page\'s frame is not drawn again').toBe(frames);
    confirm.click(); // the press runs the handler of the current answer
    expect(gate.sent.at(-1)?.what).toBe('POST c/inquiries/q1/close');
    expect(gate.sent.at(-1)?.body).toMatchObject({ revision: 2 });
  });

  test('an answer that changes one item updates only that item: closing changes the state line and the actions, never the messages', async () => {
    const gate = new Gate();
    const p = page(dom.doc, gate);
    await toConversation(p, gate);
    const frames = p.frames();
    const msgs = p.section().querySelectorAll('[data-msg]');
    const bar = p.one('.cm-bar');
    const meta = p.one('small.cm-one');
    p.one('[data-action="close"]').click();
    p.one('[data-action="close-confirm"]').click();
    const from = dom.doc.changes.length;
    gate.answer('POST c/inquiries/q1/close', conversation({ state: 'closed', revision: 2 }));
    await settle();
    expect(p.one('p.note').textContent).toBe(pick('he', W.isClosed));
    expect(p.one('small.cm-one') === meta, 'the state line is the same node').toBe(true);
    expect(meta.textContent).toContain(pick('he', W['st.closed']));
    sameNodes(p.section().querySelectorAll('[data-msg]'), msgs, 'the messages');
    expect(p.one('.cm-bar') === bar, 'the same bar').toBe(true);
    const touched = dom.doc.changes.slice(from).map((c) => c.target);
    for (const m of [...msgs, bar]) {
      expect(touched.filter((t) => t === m || m.contains(t)).map((t) => t.nodeName), `${m.textContent} untouched`).toEqual([]);
    }
    expect(p.frames()).toBe(frames);
  });

  test('a press that lands between two answers is applied once: it starts before an answer and ends after it', async () => {
    const gate = new Gate();
    const p = page(dom.doc, gate);
    p.draw();
    gate.answer('GET c/home', HOME);
    await settle();
    p.one('[data-action="message"]').click();
    expect(gate.waiting('GET c/messages')).toBe(true); // the day's line is read when the screen opens
    const title = p.one('[data-field="title"]');
    title.value = 'המים יופסקו ביום שלישי';
    title.dispatch('input');
    const pressing = p.press(() => p.maybe('[data-action="preview"]'));
    gate.answer('GET c/messages', { messages: [], left: 2, per_day: 2 }); // the first answer lands under the finger
    await settle();
    expect(p.section().textContent).toContain('נשארו היום 2 מתוך 2');
    expect(pressing.up(), 'the button under the finger is the one that was pressed').toBe(true);
    const previews = () => gate.sent.filter((c) => c.what === 'POST c/message/preview');
    expect(previews()).toHaveLength(1);
    expect(previews()[0].body).toMatchObject({ title: 'המים יופסקו ביום שלישי' });
    gate.answer('POST c/message/preview', { people: 4, units: 2, in_app: 2, by_whatsapp: 2, not_reached: [], token: 't', left: 2, per_day: 2 });
    await settle();
    expect(p.section().getAttribute('data-view')).toBe('preview');
    expect(previews(), 'one press, one request').toHaveLength(1);
    // a message pressed while the page's frame draws again (an answer of `me`) opens once - it does not open and close again
    p.one('[data-action="back"]').click();
    p.one('[data-action="back"]').click();
    gate.answer('GET c/home', HOME);
    await settle();
    p.one('[data-action="inquiries"]').click();
    gate.answer('GET c/inquiries', INQUIRIES);
    await settle();
    p.section().querySelectorAll('[data-action="open"]')[0].click();
    gate.answer('GET c/inquiries/q1', conversation());
    await settle();
    const newest = (): MiniElement | undefined => p.section().querySelectorAll('[data-msg]')[1];
    const m3 = newest()!;
    expect(m3.textContent).toContain('עדיין מטפטף');
    const msg = p.press(newest);
    p.draw(); // an answer of `me` draws the page's frame again
    p.draw();
    await settle();
    expect(msg.up(), 'the message under the finger is the one that was pressed').toBe(true);
    expect(m3.getAttribute('aria-expanded'), 'opened once, not opened and closed again').toBe('true');
    expect(p.section().querySelectorAll('[data-msg]')[0] === m3, 'the pressed message stays, alone').toBe(true);
    for (const b of p.section().querySelectorAll('button')) expect(b.listenerCount('click'), b.textContent).toBe(1);
  });

  test('the focus stays in a text box while an answer lands and while the page\'s frame draws again; the typed text stays', async () => {
    const gate = new Gate();
    const p = page(dom.doc, gate);
    p.draw();
    gate.answer('GET c/home', HOME);
    await settle();
    p.one('[data-action="message"]').click();
    await settle();
    const title = p.one('[data-field="title"]');
    title.focus();
    title.value = 'ועד';
    title.dispatch('input');
    gate.answer('GET c/messages', { messages: [{ id: 'x1', title: 'ניקיון הלובי', people: 4, at: '2027-02-26T10:00:00Z', mine: true }], left: 1, per_day: 2 });
    await settle();
    expect(p.section().textContent).toContain('ניקיון הלובי');
    expect(p.maybe('[data-field="title"]') === title, 'the same text box').toBe(true);
    expect(dom.doc.activeElement === title, 'the focus stays in the title').toBe(true);
    expect(title.value).toBe('ועד');
    p.draw(); // the page's frame draws again and moves the section into its new main
    await settle();
    expect(p.maybe('[data-field="title"]') === title, 'the same text box').toBe(true);
    expect(dom.doc.activeElement === title, 'the focus comes back to the title').toBe(true);
  });

  test('an open confirm step to send a report back stays open, with its focus, when the page\'s frame draws again', async () => {
    const gate = new Gate();
    const p = page(dom.doc, gate);
    p.draw();
    gate.answer('GET c/home', HOME);
    await settle();
    p.one('[data-action="charges"]').click();
    gate.answer('GET c/charges', CHARGES);
    await settle();
    p.one('[data-action="charge"]').click();
    gate.answer('GET c/charges/ch1/page/0', ROWS);
    await settle();
    p.one('[data-action="row"]').click();
    gate.answer('GET c/charges/ch1/page/0', ROWS);
    await settle();
    p.one('[data-action="reset"]').click();
    const confirm = p.one('[data-action="reset-confirm"]');
    expect(dom.doc.activeElement === confirm).toBe(true);
    p.draw();
    await settle();
    expect(p.maybe('[data-action="reset-confirm"]') === confirm, 'still asking').toBe(true);
    expect(dom.doc.activeElement === confirm, 'the focus stays on the confirm').toBe(true);
    confirm.click();
    expect(gate.sent.at(-1)?.body).toMatchObject({ action: 'reset', revision: 2 });
  });
});

leavesNoGlobals();
