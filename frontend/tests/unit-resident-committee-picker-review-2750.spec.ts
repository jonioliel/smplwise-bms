import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as part from '../src/resident/committee-mode';
import type { SectionCtx } from '../src/resident/registry';
import { fakeDocument, type FakeEl } from './helpers/fake-document';
import { leavesNoGlobals } from './helpers/page-globals';

// TENANTS-COMMITTEE-BUILDING-PICKER-2750, security review (APPROVED WITH FIXES):
//  - P1: after the pick, every screen that acts says which building - the page's header names the picked building, and the send
//    confirmation, an answer and a payment decision name it in full (a member of two or more buildings); the picker itself shows the
//    full names (four or more: a list of full names to choose from, no `select` that cuts them);
//  - P3 / FM9: a picked building that leaves the gate's list (a membership that ended) takes its screens with it - the next drawing
//    starts again at the first building's home, never the old building's screen under the new building's requests.
// Node only: committee mode is drawn into a small fake document (tests/helpers/fake-document.ts), the gate answers from memory and
// every request records the building it names. Two buildings whose names differ only at their end.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-picker-review-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (name: string): string => readFileSync(path.join(RES, name), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const A_NAME = 'שדרות הנשיא 12, כניסה א';
const B_NAME = 'שדרות הנשיא 12, כניסה ב';
const CAN = { inquiries: true, messages: true, payments: true, schedules: false };
const B = (id: string, name: string, state: 'on' | 'ask' | 'pending' = 'on') => ({ id, name, state, capacity: 'chair', can: CAN });
type Building = ReturnType<typeof B>;
const ok = (value: unknown) => ({ ok: true as const, value });
const no = (status = 404, code = 'not_found') => ({ ok: false as const, failure: { status, code, retryAfter: 0, attemptsLeft: null, limit: null, offline: false } });
const ITEM = { id: 'q1', subject: 'נזילה בלובי', unit: '4', name: 'יעל כהן', state: 'open', own: false, updated_at: '2027-02-27T08:00:00Z', revision: 1 };
const COUNTS = { unpaid: 0, late: 0, reported: 1, paid: 0, exempt: 0, total: 1 };
const CHARGE = { id: 'ch1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', period: '2027-03', counts: COUNTS };

function answerOf(p: string) {
  if (p === 'c/home') return ok({ capacity: 'chair', can: CAN, inquiries: { new: 1, open: 1 }, payments: { reported: 1 }, messages: { left: 2, per_day: 2 } });
  if (p === 'c/inquiries') return ok({ page: 0, pages: 1, open: 1, new: 1, items: [ITEM] });
  if (p === 'c/inquiries/q1') return ok({ inquiry: ITEM, messages: [{ id: 'm1', author: 'resident', mine: false, text: 'יש מים', at: '2027-02-27T07:30:00Z', photo: null }] });
  if (p === 'c/messages') return ok({ messages: [], left: 2, per_day: 2 });
  if (p === 'c/charges') return ok({ charges: [CHARGE] });
  if (p === 'c/charges/ch1/page/0') {
    return ok({ charge: CHARGE, page: 0, pages: 1, rows: [{ id: 'r1', unit: '4', state: 'reported', means: 'transfer', reported_at: '2027-03-02T10:00:00Z', own: false, revision: 1 }] });
  }
  return no();
}

let generation = 500;

/** Committee mode for one person whose phone has a place in `list` (null: an older gate that lists no buildings). */
function world(list: Building[] | null) {
  const doc = fakeDocument();
  const reads: string[] = [];
  const seat = { list };
  let root: FakeEl | null = null;
  /** the page's header as the frame drew it last: app.ts asks the drawn section which building it acts in (`heading`) after it drew it */
  let header: string | null = null;
  const ctx = {
    lang: 'he',
    online: true,
    generation: ++generation,
    get me() {
      const l = seat.list;
      return { device: { id: 'd1' }, cards: [], committee: { state: l?.[0]?.state ?? 'on', capacity: 'chair', can: CAN, ...(l ? { buildings: l } : {}) } };
    },
    api: {
      get: async (p: string, b?: string) => { reads.push(`${p}@${b ?? '-'}`); return answerOf(p); },
      send: async (m: string, p: string, _body?: unknown, b?: string) => {
        reads.push(`${m} ${p}@${b ?? '-'}`);
        return p === 'c/message/preview'
          ? ok({ people: 41, units: 24, in_app: 18, by_whatsapp: 21, not_reached: [], token: 't', left: 2, per_day: 2 }) : no(409, 'inquiry_moved');
      },
      image: async () => no(),
    },
    saved: { read: () => null, write: () => {} },
    t: (w: { he: string }) => w.he,
    go: () => {},
    rerender: () => { root = part.renderCommittee(ctx as unknown as SectionCtx) as unknown as FakeEl; doc.show(root); header = heading(); },
    refreshMe: async () => { ctx.rerender(); },
  };
  const settle = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };
  const one = (name: string, value?: string): FakeEl => {
    const el = root!.having(name, value)[0];
    expect(el, `${name}=${value ?? ''}`).toBeTruthy();
    return el;
  };
  return {
    ctx, reads, seat, settle,
    view: () => root!.getAttribute('data-view'),
    header: () => header,
    root: () => root!,
    one,
    press: async (action: string) => { one('data-action', action).fire('click'); await settle(); },
    pick: async (id: string) => { one('data-building', id).fire('click'); await settle(); },
    type: async (field: string, value: string) => { const el = one('data-field', field); el.value = value; el.fire('input'); await settle(); },
    where: () => root!.having('data-where').map((el) => el.textContent),
    lastHome: () => reads.filter((r) => r.startsWith('c/home@')).pop(),
    start: async () => { ctx.rerender(); await settle(); },
    done: () => doc.restore(),
  };
}

const heading = (): string | null => (part as { committeeHeading?: () => string | null }).committeeHeading?.() ?? null;

test.describe('TENANTS-COMMITTEE-BUILDING-PICKER-2750 security review: say which building; a building that leaves takes its screens', () => {
  test('a picked building that leaves the list (P3/FM9): the next drawing is the first building\'s home, not the old screen', async () => {
    const w = world([B('b1', A_NAME), B('b2', B_NAME)]);
    try {
      await w.start();
      await w.pick('b2');
      await w.press('inquiries');
      await w.press('open');
      expect(w.view()).toBe('conv');
      expect(w.reads.at(-1)).toBe('c/inquiries/q1@b2');
      // the membership in building B ended: `me` lists building A only, and the frame draws the tab again
      w.seat.list = [B('b1', A_NAME)];
      await w.start();
      expect(w.view()).toBe('home'); // building B's conversation is not drawn under building A's requests
      expect(w.lastHome()).toBe('c/home@b1');
      expect(w.root().having('data-msg')).toHaveLength(0);
      expect(heading()).toBe(A_NAME);
    } finally { w.done(); }
  });

  test('the page\'s header names the picked building; the send confirmation, an answer and a payment decision name it in full (P1)', async () => {
    const w = world([B('b1', A_NAME), B('b2', B_NAME)]);
    try {
      await w.start();
      expect(heading()).toBe(A_NAME);
      expect(w.header()).toBe(A_NAME);
      await w.pick('b2');
      expect(heading()).toBe(B_NAME);
      // RELEASE-2750-TRAIN (REDRAW keeps the section and patches it): a pick draws the page's frame again, so its header names the building
      expect(w.header(), 'the page\'s header, drawn again after the pick').toBe(B_NAME);
      // a message to the whole building: the confirmation names the building, the name in its own direction
      await w.press('message');
      await w.type('title', 'אסיפת דיירים');
      await w.press('preview');
      expect(w.view()).toBe('preview');
      expect(w.reads).toContain('POST c/message/preview@b2');
      expect(w.where()).toEqual([`הבניין: ${B_NAME}`]);
      expect(w.one('data-where').having('dir', 'auto').map((el) => el.textContent)).toEqual([B_NAME]);
      await w.press('back');
      await w.press('back');
      // a payment decision
      await w.press('charges');
      await w.press('charge');
      await w.press('row');
      expect(w.view()).toBe('row');
      expect(w.where()).toEqual([`הבניין: ${B_NAME}`]);
      await w.press('back');
      await w.press('back');
      await w.press('back');
      // an answer to an inquiry
      await w.press('inquiries');
      await w.press('open');
      await w.press('reply');
      expect(w.view()).toBe('reply');
      expect(w.where()).toEqual([`הבניין: ${B_NAME}`]);
      expect(w.reads.filter((r) => r.includes('@')).every((r) => r.endsWith('@b2') || r === 'c/home@b1')).toBe(true);
    } finally { w.done(); }
  });

  test('one building: the header names it, no picker, no extra line; an older gate names none', async () => {
    const w = world([B('b1', A_NAME)]);
    try {
      await w.start();
      expect(heading()).toBe(A_NAME);
      expect(w.root().having('data-building-picker')).toHaveLength(0);
      await w.press('message');
      await w.type('title', 'אסיפה');
      await w.press('preview');
      expect(w.view()).toBe('preview');
      expect(w.where()).toEqual([]);
    } finally { w.done(); }
    const old = world(null);
    try {
      await old.start();
      expect(heading()).toBeNull();
      expect(old.lastHome()).toBe('c/home@-');
    } finally { old.done(); }
  });

  test('four buildings: the picker is a list of full names to open, never a select that cuts them (P1)', async () => {
    const names = [A_NAME, B_NAME, 'שדרות הנשיא 12, כניסה ג', 'שדרות הנשיא 14'];
    const w = world(names.map((n, i) => B(`b${i + 1}`, n)));
    try {
      await w.start();
      expect(w.root().all().filter((el) => el.tagName.toLowerCase() === 'select')).toHaveLength(0); // (an element's tagName is upper case, as a browser's)
      const toggle = w.one('data-action', 'buildings');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.textContent).toContain(A_NAME);
      expect(w.root().having('data-building')).toHaveLength(0);
      await w.press('buildings');
      expect(w.one('data-action', 'buildings').getAttribute('aria-expanded')).toBe('true');
      expect(w.root().having('data-building').map((el) => [el.getAttribute('data-building'), el.textContent, el.getAttribute('aria-pressed')]))
        .toEqual(names.map((n, i) => [`b${i + 1}`, n, i === 0 ? 'true' : 'false']));
      expect(w.root().having('data-action', 'inquiries')).toHaveLength(0); // the list stands in for the home while it is open
      await w.pick('b3');
      expect(w.lastHome()).toBe('c/home@b3');
      expect(w.one('data-action', 'buildings').getAttribute('aria-expanded')).toBe('false');
      expect(w.one('data-action', 'buildings').textContent).toContain(names[2]);
      expect(heading()).toBe(names[2]);
      expect(w.header(), 'the page\'s header, drawn again after the pick').toBe(names[2]);
    } finally { w.done(); }
  });

  test('the frame asks the drawn section which building its screen acts in, and names it in the header', () => {
    expect(code('registry.ts')).toMatch(/heading\?\(\): string \| null;/);
    expect(code('section-committee.ts')).toMatch(/heading: \(\) => part\?\.committeeHeading\(\) \?\? null/);
    const app = code('app.ts');
    expect(app).toMatch(/named = current\?\.heading\?\.\(\) \?\? null;/);
    expect(app).toMatch(/const building = named \?\? me\.cards\[0\]\?\.building/);
    expect(app).toMatch(/this\.unitLines\(me, named\)/);
    expect(code('committee-mode.ts')).not.toMatch(/h\('select'[^;]*data-building-picker/); // a payment's means stays a list box
  });
});

leavesNoGlobals();
