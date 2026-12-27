import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Bills, HowToPay, Usage } from '../src/resident/api';
import * as L from '../src/resident/bills-logic';
import type { HomePart, Section, SectionCtx } from '../src/resident/registry';
import { loadPack } from '../src/resident/text';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';
import { billOf, bills, corrected, correctedToPay, HOW, placeOf, row, STORY, toPay, TODAY, USAGE, wholeMonth } from './helpers/resident-bills-data';
import { leavesNoGlobals } from './helpers/page-globals';

// RESIDENT-BILLS-UI-2800: the electricity and water bills in the residents' page (docs/changes/RESIDENT-BILLS-UI-2800.md). Node only: the
// sections are drawn into a small document (tests/helpers/mini-dom.ts) and the gate answers from memory.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-bills-2800.spec.ts
// Invented sample data only.

const RES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/resident');
const code = (name: string): string => readFileSync(path.join(RES, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

type Answer = { ok: true; value: unknown } | { ok: false; failure: { status: number; code: string; retryAfter: number; attemptsLeft: null; limit: null; offline: boolean } };
const ok = (value: unknown): Answer => ({ ok: true, value });
const no = (status: number, codeOf = 'not_found', offline = false): Answer => ({ ok: false, failure: { status, code: codeOf, retryAfter: 0, attemptsLeft: null, limit: null, offline } });
const PDF = () => new Blob(['%PDF-1.7 invented'], { type: 'application/pdf' });

const BLANK_HOW: HowToPay = { text: '', payee: '', bank: '', branch: '', account: '', link: '', phone: '' };

let generation = 5000;

// the day of the story (helpers/resident-bills-data.ts): a clock that stands still
const RealDate = Date;
class StoryDate extends RealDate {
  constructor(...a: unknown[]) { super(...((a.length ? a : [`${TODAY}T10:00:00`]) as [string])); }
  static override now(): number { return new RealDate(`${TODAY}T10:00:00`).getTime(); }
}
test.beforeEach(() => { globalThis.Date = StoryDate as DateConstructor; });
test.afterEach(() => { globalThis.Date = RealDate; });

/** The page around the bills: a home screen with the bills' part, and the payments tab; `gate` answers by path. */
async function world(gate: Record<string, Answer>, over: { online?: boolean; features?: string[]; appVersion?: string | null; saved?: Record<string, unknown>; device?: string; lang?: 'he' | 'en' | 'ar' | 'ru' } = {}) {
  const dom = installMiniDom();
  await import('../src/resident/sections');
  const reg = await import('../src/resident/registry');
  const part = reg.homeParts().find((p) => p.id === 'bills') as HomePart;
  const tab = reg.sections().find((s) => s.id === 'payments') as Section;
  const asked: string[] = [];
  const saved = new Map<string, unknown>(Object.entries(over.saved ?? {}));
  const urls = { made: [] as Blob[], open: new Set<string>() };
  const before = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = ((b: Blob) => { urls.made.push(b); const u = `blob:test/${urls.made.length}`; urls.open.add(u); return u; }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = ((u: string) => { urls.open.delete(u); }) as typeof URL.revokeObjectURL;
  const held: (() => void)[] = [];
  let hold = false;
  const answer = (name: string, p: string): Promise<Answer> => {
    asked.push(name);
    const a = gate[name] ?? gate[p] ?? no(404);
    return hold ? new Promise((r) => held.push(() => r(a))) : Promise.resolve(a);
  };
  const me = { device: { id: over.device ?? 'd1', kind: 'browser', label: 'Chrome', paired_at: '2026-06-12T10:00:00Z' }, cards: [], consent: { asked: false, answer: 'yes' }, new_devices: 0, features: over.features ?? ['payments', 'bills'] };
  let at = 'home';
  const ctx = {
    lang: over.lang ?? 'he', online: over.online ?? true, generation: ++generation, appVersion: over.appVersion ?? null, me,
    api: { get: (p: string) => answer(p, p), send: (m: string, p: string, body: unknown) => answer(`${m} ${p} ${JSON.stringify(body)}`, `${m} ${p}`), image: (p: string) => answer(p, p) },
    saved: { read: (k: string) => saved.get(k) ?? null, write: (k: string, v: unknown) => { saved.set(k, v); } },
    t: (w: { he: string }) => w.he,
    go: (to: string) => { if (at === 'payments' && to !== at) tab.leave!(false); at = to; draw(); },
    rerender: () => draw(),
  } as unknown as SectionCtx & { online: boolean; generation: number };
  const draw = (): void => {
    const shown = at === 'payments' ? tab.render(ctx) : part.render(ctx);
    dom.doc.body.replaceChildren(...(shown ? [shown as unknown as MiniElement] : []));
  };
  const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };
  const all = (sel: string): MiniElement[] => dom.doc.body.querySelectorAll(sel);
  return {
    ctx, asked, saved, urls, settle, all, doc: dom.doc, gate, tab,
    at: () => at,
    words: () => dom.doc.body.textContent,
    start: async (where = 'home') => { at = where; draw(); await settle(); },
    press: async (sel: string, nth = 0) => { const el = all(sel)[nth]; expect(el, sel).toBeTruthy(); el.click(); await settle(); },
    holdAnswers: () => { hold = true; },
    letGo: async () => { hold = false; for (const f of held.splice(0)) f(); await settle(); },
    end: () => { tab.leave!(true); URL.createObjectURL = before.create; URL.revokeObjectURL = before.revoke; dom.restore(); },
  };
}
type World = Awaited<ReturnType<typeof world>>;
const DEC = `bills/electricity/${STORY.items[0].id}`;
const story = (over: Record<string, Answer> = {}): Record<string, Answer> => ({
  bills: ok(STORY), 'bills/usage': ok(USAGE), ...Object.fromEntries(STORY.items.map((b) => [`bills/${b.kind}/${b.id}`, ok(billOf(b))])), ...over,
});

test.describe('RESIDENT-BILLS-UI-2800 what the screens decide', () => {
  test('to pay now: the nearest day first; a reported, a paid and a corrected bill ask for nothing', () => {
    const waiting = toPay('water', '2026-10', '2026-11-20', { report: { state: 'waiting', on: '2026-11-18' }, can_report: false });
    const declined = toPay('water', '2026-09', '2026-10-20', { report: { state: 'declined', on: '2026-10-22' } });
    const noDay = toPay('electricity', '2026-08', null);
    const list = [toPay('electricity', '2026-12', '2027-01-20'), corrected('electricity', '2026-11'), waiting, declined, noDay, row('water', '2026-07')];
    expect(L.dueOf(list).map((b) => b.id)).toEqual(['w202609', 'e202612', 'e202608']);
    // the card: these, then the corrected one, three rows at most
    expect(L.cardRows(bills(list)).map((b) => b.id)).toEqual(['w202609', 'e202612', 'e202608']);
    expect(L.cardRows(bills([list[0], list[1]])).map((b) => b.id)).toEqual(['e202612', 'e202611']);
    // nothing to pay: the newest of each kind
    expect(L.cardRows(bills([row('electricity', '2026-12'), row('electricity', '2026-11'), row('water', '2026-11')])).map((b) => b.id)).toEqual(['e202612', 'w202611']);
    expect(L.cardRows(bills([]))).toEqual([]);
  });

  test('a period reads as its month, or as its days', () => {
    expect(L.periodText('he', wholeMonth('2026-12'))).toBe('דצמבר 2026');
    expect(L.periodText('en', wholeMonth('2028-02'))).toBe('February 2028');
    // any other days by their dates, the year once when it is the same one
    const years = (p: { start: string; end: string }) => [...L.periodText('he', p).matchAll(/20\d\d/g)].map((m) => m[0]);
    expect(years({ start: '2026-12-03', end: '2026-12-29' })).toEqual(['2026']);
    expect(years({ start: '2026-12-15', end: '2027-01-14' })).toEqual(['2026', '2027']);
    expect(L.periodText('he', { start: '2026-12-03', end: '2026-12-03' })).not.toContain(' - ');
    expect(L.periodText('en', { start: '2026-12-01', end: '2026-12-30' })).not.toBe('December 2026');
    expect(L.periodText('he', { start: '2026-11-01', end: '2026-12-31' })).not.toMatch(/נובמבר 2026$/);
  });

  test('two months are compared only when both are whole months, measured on every day, one after the other', () => {
    const m = (month: string, quantity: string | null, over = {}) => ({ month, quantity, complete: quantity !== null, period: wholeMonth(month), ...over });
    expect(L.changeOf([m('2026-10', '350.8'), m('2026-11', '302.4')], 1)).toBeCloseTo(-48.4);
    expect(L.changeOf([m('2026-12', '10'), m('2027-01', '12')], 1)).toBeCloseTo(2);
    expect(L.changeOf([m('2026-10', '350.8')], 0)).toBeNull();
    expect(L.changeOf([m('2026-10', null), m('2026-11', '302.4')], 1)).toBeNull();
    expect(L.changeOf([m('2026-10', '350.8', { complete: false }), m('2026-11', '302.4')], 1)).toBeNull();
    expect(L.changeOf([m('2026-09', '350.8'), m('2026-11', '302.4')], 1)).toBeNull();
    expect(L.changeOf([m('2026-10', '9', { period: { start: '2026-10-12', end: '2026-10-31' } }), m('2026-11', '302.4')], 1)).toBeNull();
  });

  test('a month is on no bill yet: the gate says so, it still runs, or it is after the last bill of its kind', () => {
    const [electricity, water] = USAGE.items;
    const waits = (d: Bills, k = electricity) => k.months.filter((m) => L.waitsForBill(d, k.kind, k.places, m, TODAY)).map((m) => m.month);
    expect(waits(STORY)).toEqual(['2026-06', '2027-01']);
    expect(waits(STORY, water)).toEqual(['2027-01']);
    expect(waits(bills([row('electricity', '2026-10')]))).toEqual(['2026-11', '2026-12', '2027-01']);
    // no bill of the kind at all: only what the gate says, and the month that runs
    expect(waits(bills([]))).toEqual(['2027-01']);
    // a stay that is over: only the gate's word
    expect(waits(bills([row('electricity', '2026-10')], { until: '2026-12-20' }))).toEqual([]);
  });

  test('the chart steps, the file name, the numbers of a language', () => {
    expect([L.stepOf('0', 10), L.stepOf('0.001', 10), L.stepOf('5', 10), L.stepOf('10', 10), L.stepOf(null, 10), L.stepOf('0', 0)]).toEqual([0, 1, 25, 50, 0, 0]);
    expect(L.fileName('2026-12-1007/2')).toBe('bill-2026-12-1007-2.pdf');
    expect(L.fileName('../..\\חשבון 7')).toBe('bill-7.pdf');
    expect(L.fileName('2026-12-1007/2', 'en')).toBe('bill-2026-12-1007-2-en.pdf');
    expect(L.numText('en', '12480.620', 3)).toBe('12,480.62');
    expect(L.minorOf('221.18')).toBe(22118);
    expect(L.minorOf('1234567.89')).toBe(123456789);
  });

  test('a sum of a bill has its agorot also when it is whole, in every language', async () => {
    for (const lang of ['ar', 'ru'] as const) expect(await loadPack(lang), lang).toBe(true); // until its words are here a page speaks, and counts, as English
    for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
      const point = lang === 'ru' ? ',' : '.';
      for (const [sum, whole] of [['10.00', '10'], ['60', '60'], ['0.00', '0']]) expect(L.sumText(lang, sum), lang).toContain(`${whole}${point}00`);
      expect(L.sumText(lang, '424.80'), lang).toContain(`424${point}80`);
      expect(L.sumText(lang, '424.80'), lang).toContain('₪');
    }
  });
});

test.describe('RESIDENT-BILLS-UI-2800 the card', () => {
  let w: World;
  test.afterEach(() => w?.end());

  test('home shows what is to pay and by when, and a press opens the bill in the payments tab; back returns home', async () => {
    w = await world(story());
    await w.start();
    expect(w.asked).toEqual(['bills']);
    expect(w.all('[data-card="bills"] [data-bill]').map((r) => r.getAttribute('data-bill'))).toEqual(['e202612', 'w202612', 'e202611']);
    expect(w.words()).toContain('לתשלום: 2');
    expect(w.words()).toContain('חשמל · דצמבר 2026');
    expect(w.words()).toContain('221.18');
    w.all('[data-bill="e202612"]')[0].click();
    expect(w.doc.activeElement!.hasAttribute('data-bills-head'), 'the focus is on what opened').toBe(true);
    await w.settle();
    expect(w.at()).toBe('payments');
    expect(w.all('[data-view="bill"]')).toHaveLength(1);
    expect(w.all('[data-card="bills"]'), 'the bill is the whole tab').toHaveLength(0);
    await w.press('[data-action="bills-back"]');
    expect(w.at()).toBe('home');
    expect(w.all('[data-card="bills"]')).toHaveLength(1);
  });

  test('no bills for this person, or the module is off: nothing is drawn, nothing more is loaded, the tab is as it was', async () => {
    w = await world({ bills: no(404), charges: ok({ charges: [], can_report: true }) });
    await w.start();
    expect(w.all('[data-card="bills"]')).toHaveLength(0);
    expect(w.words()).toBe('');
    await w.start('payments');
    expect(w.all('[data-card="bills"]')).toHaveLength(0);
    expect(w.all('[data-no-charges]')).toHaveLength(1);
    expect(w.asked.filter((p) => p.startsWith('bills'))).toEqual(['bills']);
    expect(w.saved.get('bills')).toBe(false);
  });

  test('an installation without the bills router asks nothing', async () => {
    w = await world(story(), { features: ['payments'] });
    await w.start();
    await w.start('payments');
    expect(w.asked.filter((p) => p.startsWith('bills'))).toEqual([]);
    expect(w.all('[data-card="bills"]')).toHaveLength(0);
  });

  test('the gate does not answer: home stays quiet until this phone knows there are bills, the tab always tells; trying again works', async () => {
    w = await world({ bills: no(503, 'updating') });
    await w.start();
    expect(w.all('[data-card="bills"]')).toHaveLength(0);
    await w.start('payments');
    expect(w.words()).toContain('חשבונות החשמל והמים לא נטענו.');
    w.gate.bills = ok(STORY);
    await w.press('[data-card="bills"] [data-action="retry"]');
    expect(w.all('[data-card="bills"] [data-bill]')).toHaveLength(3);
    expect(w.saved.get('bills')).toBe(true);
  });

  test('without a connection: a word that they need one, only where there are bills; nothing of a bill is ever saved on the phone', async () => {
    w = await world(story(), { online: false, saved: { bills: true } });
    await w.start();
    expect(w.words()).toContain('חשבונות החשמל והמים מוצגים רק כשיש חיבור.');
    expect(w.asked).toEqual([]);
    w.end();
    w = await world(story(), { online: false });
    await w.start();
    expect(w.words()).toBe('');
    w.end();
    w = await world(story());
    await w.start();
    await w.press('[data-bill="e202612"]');
    expect([...w.saved].filter(([k]) => k !== 'charges')).toEqual([['bills', true]]);
    for (const f of ['bills.ts', 'section-bills.ts', 'bills-logic.ts']) {
      expect(code(f), f).not.toMatch(/localStorage|sessionStorage|indexedDB|caches\./);
      const writes = [...code(f).matchAll(/saved\.write\(([^)]*)\)/g)].map((m) => m[1]);
      expect(writes, f).toEqual(f === 'section-bills.ts' ? ['FEATURE, r.ok'] : []);
    }
  });

  test('the connection came back: the bills are asked for again by themselves', async () => {
    w = await world({ bills: no(0, 'offline', true) }, { saved: { bills: true } });
    await w.start();
    expect(w.words()).toContain('לא נטענו');
    w.ctx.online = false; // the page has noticed
    w.ctx.rerender();
    expect(w.words()).toContain('רק כשיש חיבור');
    w.gate.bills = ok(STORY);
    w.ctx.online = true;
    w.ctx.rerender();
    await w.settle();
    expect(w.all('[data-card="bills"] [data-bill]')).toHaveLength(3);
  });

  test('no bill was issued yet; all are paid; one kind only', async () => {
    w = await world({ bills: ok(bills([])) });
    await w.start();
    expect(w.words()).toContain('החשבון הראשון יופיע כאן');
    expect(w.all('.tag')).toHaveLength(0);
    w.end();
    w = await world({ bills: ok(bills([row('electricity', '2026-12'), row('electricity', '2026-11')])) });
    await w.start();
    expect(w.words()).toContain('הכול שולם');
    expect(w.all('.card-head h2')[0].textContent).toBe('חשמל');
    expect(w.all('[data-bill]')).toHaveLength(1);
  });

  test('the payments tab: the bills stand above the committee\'s rows; when the committee keeps no payments they are the whole tab', async () => {
    w = await world(story({ charges: ok({ charges: [], can_report: true }) }));
    await w.start('payments');
    expect(w.all('[data-card="bills"]')).toHaveLength(1);
    expect(w.all('[data-no-charges]')).toHaveLength(1);
    w.end();
    w = await world(story({ charges: no(404) }));
    await w.start('payments');
    expect(w.all('[data-card="bills"]')).toHaveLength(1);
    expect(w.all('[data-payments-off]')).toHaveLength(0);
  });
});

test.describe('RESIDENT-BILLS-UI-2800 one bill', () => {
  let w: World;
  test.afterEach(() => w?.end());
  const open = async (item = STORY.items[0], over: Record<string, Answer> = {}, opts = {}) => {
    w = await world({ ...story({ bills: ok(bills([item])), [`bills/${item.kind}/${item.id}`]: ok(billOf(item)) }), ...over }, opts);
    await w.start('payments');
    await w.press(`[data-bill="${item.id}"]`);
  };

  test('its lines, the meter before and now, and what it adds up from', async () => {
    await open();
    const facts = w.all('.bl-facts li').map((li) => li.textContent);
    expect(facts.some((f) => f.startsWith('קריאה קודמת') && f.includes('12,480.62'))).toBe(true);
    expect(facts.some((f) => f.startsWith('קריאה נוכחית') && f.includes('12,793.02'))).toBe(true);
    expect(facts.some((f) => f.startsWith('צריכת חשמל') && f.includes('312.4') && f.includes('187.44'))).toBe(true);
    expect(facts.some((f) => f.startsWith('מע״מ') && f.includes('33.74'))).toBe(true);
    expect(facts.some((f) => f.startsWith('מספר חשבון') && f.includes('2026-12-1007'))).toBe(true);
    expect(w.words()).not.toContain('null');
  });

  test('a reading that was not captured says so; two meters are told apart', async () => {
    await open(STORY.items[0], { [DEC]: ok(billOf(STORY.items[0], { readings: [{ start: null, end: '900.5' }, { start: '1', end: '2' }] })) });
    expect(w.words()).toContain('לא נקלטה');
    expect(w.words()).toContain('מונה 1 · קריאה קודמת');
    expect(w.words()).toContain('מונה 2 · קריאה נוכחית');
  });

  test('"I paid" asks how, tells the management, and shows the gate\'s answer; the page never offers to pay', async () => {
    const said = { ...STORY.items[0], report: { state: 'waiting', on: '2027-01-11' }, can_report: false };
    await open(STORY.items[0], { [`POST ${DEC}/report`]: ok({ bill: said }) });
    await w.press('[data-action="bill-paid"]');
    await w.press('[data-means="transfer"]');
    await w.press('[data-action="bill-paid-confirm"]');
    expect(w.asked).toContain(`POST ${DEC}/report {"means":"transfer"}`);
    expect(w.words()).toContain('הדיווח נשלח.');
    expect(w.all('[data-action="bill-paid"]')).toHaveLength(0);
    expect(w.words(), 'the lines stay').toContain('קריאה קודמת');
    await w.press('[data-action="bills-back"]');
    expect(w.words()).toContain('דווח - ממתין לאישור ההנהלה');
    expect(code('bills.ts')).not.toMatch(/https?:|href|location|window\.open/);
  });

  test('a paid bill carries the confirmation: when, how much, how and in whose name; a bill to pay has none', async () => {
    await open(row('electricity', '2026-11'));
    const facts = w.all('[data-card="receipt"] li').map((li) => li.textContent);
    expect(facts).toHaveLength(4);
    expect(facts.join(' ')).toContain('214.10');
    expect(facts.join(' ')).toContain('העברה בנקאית');
    expect(facts.join(' ')).toContain('דנה לוי');
    expect(w.words()).toContain('לא חשבונית מס');
    expect(w.all('.tag.ok')).toHaveLength(1);
    w.end();
    await open();
    expect(w.all('[data-card="receipt"]')).toHaveLength(0);
  });

  test('a refused report is told, and the question stays open', async () => {
    await open(STORY.items[0], { [`POST ${DEC}/report`]: no(429, 'rate_limited') });
    await w.press('[data-action="bill-paid"]');
    await w.press('[data-action="bill-paid-confirm"]');
    expect(w.all('.refusal[role="alert"]')).toHaveLength(1);
    expect(w.all('[data-action="bill-paid-confirm"]')).toHaveLength(1);
  });

  // BILL-CORRECTION-PAID-2810: the mark holds no sum, so nothing says that somebody paid
  for (const [total, way, says, end] of [
    ['214.10', 'refund', 'להחזר ‏16.92', 'את ההפרש מסדרים מול ההנהלה.'], ['300.02', 'add', 'להשלמה ‏69 ₪', 'את ההפרש מסדרים מול ההנהלה.'], ['231.02', 'none', 'אין הפרש', 'אין מה לשלם.'],
  ] as const) {
    test(`corrected after it was marked as paid: the marked bill, the difference (${way}), and nothing to report`, async () => {
      await open(corrected('electricity', '2026-11', { total }));
      const words = w.words(), plain = (s: string) => s.replace(/[\u200e\u200f\u2066-\u2069\u00a0]/g, ' ').replace(/\s+/g, ' ');
      expect(words).toContain('החשבון הקודם סומן כשולם');
      for (const v of ['231.02', total, '2026-11-1007', end]) expect(words).toContain(v);
      for (const v of plain(says).split(' ')) expect(plain(w.all('[data-difference]')[0].textContent ?? '')).toContain(v);
      expect(w.all('[data-difference]')[0].getAttribute('data-difference')).toBe(way);
      expect(words).not.toMatch(/שילמת|ששולם/);
      expect(w.all('[data-action="bill-paid"]')).toHaveLength(0);
      expect(w.all('.tag')).toHaveLength(0);
    });
  }

  // the setting of the office: the same bill as an ordinary bill to pay, and the difference stays beside it
  for (const [total, way] of [['214.10', 'refund'], ['300.02', 'add']] as const) {
    test(`corrected and to pay: the day, "I paid" and the difference (${way})`, async () => {
      const b = correctedToPay('electricity', '2026-11', { total });
      await open(b, { [`bills/electricity/${b.id}`]: ok(billOf(b, { how_to_pay: HOW })) });
      expect(w.all('.bl-due')).toHaveLength(1);
      expect(w.all('[data-difference]')[0].getAttribute('data-difference')).toBe(way);
      expect(w.words()).toContain('החשבון הקודם סומן כשולם');
      expect(w.all('[data-difference]')[0].textContent, 'the sentence of the server, as it came').toBe(b.corrected!.settles!.he);
      expect(w.words()).not.toMatch(/אין מה לשלם|מסדרים מול ההנהלה/);
      expect(w.all('[data-action="bill-paid"]')).toHaveLength(1);
      expect(w.all('[data-card="how"]')).toHaveLength(1);
      w.end();
      // once it is marked as paid the sentence stays: only the difference is left between them
      const paid = { ...b, state: 'paid', can_report: false, receipt: row('electricity', '2026-11').receipt } as const;
      await open(paid);
      expect(w.all('[data-difference]')[0].textContent).toBe(b.corrected!.settles!.he);
      expect(w.all('.tag.ok')).toHaveLength(1);
    });
  }

  test('corrected after it was marked as paid: an answer without the difference says that alone', async () => {
    for (const was of [null, { paid_total: '231.02', paid_on: '2026-12-14' } as never]) {
      await open({ ...corrected('electricity', '2026-11'), corrected: was });
      expect(w.words()).toContain('החשבון הזה תוקן אחרי שסומן כשולם.');
      expect(w.all('[data-difference]')).toHaveLength(0);
      w.end();
    }
  });

  test('a cancelled bill (the gate has it no more) says so, and the list is read again', async () => {
    await open(STORY.items[0], { [DEC]: no(404) });
    expect(w.all('[data-gone]')).toHaveLength(1);
    expect(w.words()).toContain('החשבון הזה כבר לא זמין');
    expect(w.asked.filter((p) => p === 'bills')).toHaveLength(2);
  });

  test('the lines did not load: the bill stays, with a way to try again', async () => {
    await open(STORY.items[0], { [DEC]: no(0, 'offline', true) });
    expect(w.words()).toContain('221.18');
    expect(w.all('.refusal')).toHaveLength(1);
    w.gate[DEC] = ok(billOf(STORY.items[0]));
    await w.press('[data-action="retry"]');
    expect(w.words()).toContain('קריאה קודמת');
  });

  test('the file: kept under the bill\'s number, its address let go on leaving; a failure is told; the app says where', async () => {
    await open(STORY.items[0], { [`${DEC}/file`]: ok(PDF()) });
    await w.press('[data-action="bill-file"]');
    expect(w.urls.made).toHaveLength(1);
    expect(w.urls.open.size).toBe(1);
    w.ctx.go('home');
    expect(w.urls.open.size).toBe(0);
    w.end();
    await open(STORY.items[0], { [`${DEC}/file`]: no(409, 'file_failed') });
    await w.press('[data-action="bill-file"]');
    expect(w.words()).toContain('הקובץ לא נפתח.');
    expect(w.urls.made).toHaveLength(0);
    w.end();
    await open(STORY.items[0], { [`${DEC}/file`]: ok(new Blob(['<html>'], { type: 'text/html' })) });
    await w.press('[data-action="bill-file"]');
    expect(w.urls.made, 'only a PDF is handed to the browser').toHaveLength(0);
    w.end();
    await open(STORY.items[0], {}, { appVersion: '2.80.0' });
    expect(w.all('[data-action="bill-file"]')).toHaveLength(0);
    expect(w.words()).toContain('כשפותחים את הדף הזה בדפדפן');
    w.end();
    await open({ ...STORY.items[0], file: false });
    expect(w.all('[data-action="bill-file"]')).toHaveLength(0);
  });

  test('BILL-PDF-ENGLISH-2810: both files, the one of the page\'s language first, each asked for at its own address and kept under its own name', async () => {
    const files = { [`${DEC}/file`]: ok(PDF()), [`${DEC}/file/en`]: ok(PDF()) };
    for (const [lang, first, second] of [['he', '', '/en'], ['ar', '', '/en'], ['en', '/en', ''], ['ru', '/en', '']] as const) {
      await open(STORY.items[0], files, { lang });
      const at = (action: string) => w.all(`[data-action="${action}"]`);
      expect([at('bill-file').length, at('bill-file-other').length]).toEqual([1, 1]);
      await w.press('[data-action="bill-file"]');
      await w.press('[data-action="bill-file-other"]');
      expect(w.asked.filter((p) => p.includes('/file')), lang).toEqual([`${DEC}/file${first}`, `${DEC}/file${second}`]);
      w.end();
    }
    await open(STORY.items[0], { [`${DEC}/file`]: ok(PDF()), [`${DEC}/file/en`]: no(409, 'file_failed') });
    expect(w.words()).toContain('הקובץ באנגלית');
    await w.press('[data-action="bill-file-other"]');
    expect(w.words()).toContain('הקובץ לא נפתח.');
    expect(w.urls.made).toHaveLength(0);
    await w.press('[data-action="bill-file"]');
    expect(w.urls.made, 'the bill itself is still there').toHaveLength(1);
    w.end();
    await open({ ...STORY.items[0], file: false });
    expect(w.all('[data-action="bill-file-other"]')).toHaveLength(0);
    w.end();
    await open(STORY.items[0], {}, { appVersion: '2.81.0' });
    expect(w.all('[data-action="bill-file-other"]')).toHaveLength(0);
  });

  /** the story's bill, with what the management wrote about paying */
  const told = (how: Partial<HowToPay> | null, item = STORY.items[0]) => open(item, { [`bills/${item.kind}/${item.id}`]: ok(billOf(item, { how_to_pay: how && { ...BLANK_HOW, ...how } })) });

  test('how to pay is shown only when the management wrote it, and only for a bill to pay', async () => {
    await open();
    expect(w.all('[data-card="how"]'), 'an older gate').toHaveLength(0);
    for (const none of [null, {}, { text: '  ' }]) {
      w.end();
      await told(none);
      expect(w.all('[data-card="how"]')).toHaveLength(0);
    }
    for (const b of [row('electricity', '2026-12'), corrected('electricity', '2026-11'), toPay('electricity', '2026-12', '2027-01-20', { total: '0.00' })]) {
      w.end();
      await told(HOW, b);
      expect(w.all('[data-card="how"]'), b.state).toHaveLength(0);
    }
    w.end();
    await told(HOW, { ...STORY.items[0], report: { state: 'waiting', on: '2027-01-11' }, can_report: false });
    expect(w.all('[data-card="how"]'), 'told, and not paid yet').toHaveLength(1);
  });

  test('how to pay: the details in order, each only when it was written, then the free words with their lines', async () => {
    await told(HOW);
    expect(w.all('[data-card="how"] li').map((li) => li.textContent)).toEqual([
      'למי משלמיםנכסי הדוגמה בע״מ', 'בנקבנק הדוגמה', 'סניף000', 'חשבון בנק12-0000000', 'קישור לתשלוםpay.example.org', 'טלפון לבירורים03-0000000']);
    expect(w.all('[data-card="how"] .bl-how').map((p) => p.textContent)).toEqual([HOW.text]);
    w.end();
    await told({ account: '12-0000000' });
    expect(w.all('[data-card="how"] li')).toHaveLength(1);
    expect(w.all('[data-card="how"] .bl-how')).toHaveLength(0);
    w.end();
    await told({ text: 'במזומן במשרד' });
    expect(w.all('[data-card="how"] li')).toHaveLength(0);
    expect(w.words()).toContain('במזומן במשרד');
  });

  test('the payment site: named by its host, opened outside without a referrer; an address that is not https or hides its host is not shown', async () => {
    await told(HOW);
    const [a] = w.all('[data-card="how"] a');
    expect([a.textContent, a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')]).toEqual(['pay.example.org', HOW.link, '_blank', 'noopener noreferrer']);
    for (const link of ['http://pay.example.org', 'https://bank.example.org@other.example.org/', 'javascript:alert(1)', 'https://pay.example.org/ a', '//pay.example.org']) {
      w.end();
      await told({ ...HOW, link });
      expect(w.all('a'), link).toHaveLength(0);
      expect(w.words(), link).not.toContain('קישור לתשלום');
    }
  });
});

test.describe('RESIDENT-BILLS-UI-2800 all the bills, and the consumption', () => {
  let w: World;
  test.afterEach(() => w?.end());

  test('the list: to pay, not billed yet, the previous ones twelve at a time; back from a bill returns to it', async () => {
    const many = bills([STORY.items[0], ...Array.from({ length: 30 }, (_, i) => row('electricity', `${2026 - Math.floor(i / 12)}-${String(12 - (i % 12)).padStart(2, '0')}`, { id: `old${i}` }))], { more: true, unbilled: STORY.unbilled });
    w = await world(story({ bills: ok(many) }));
    await w.start('payments');
    await w.press('[data-action="bills-all"]');
    expect(w.all('[data-card="due"] [data-bill]')).toHaveLength(1);
    expect(w.all('[data-note="unbilled"]')).toHaveLength(1);
    expect(w.all('[data-card="before"] [data-bill]')).toHaveLength(12);
    expect(w.words()).not.toContain('חשבונות ישנים יותר');
    await w.press('[data-action="bills-more"]');
    await w.press('[data-action="bills-more"]');
    expect(w.all('[data-card="before"] [data-bill]')).toHaveLength(30);
    expect(w.words()).toContain('חשבונות ישנים יותר אפשר לקבל מההנהלה.');
    expect(w.words()).toMatch(/מוצגים חשבונות מ־[^.]+\./);
    await w.press('[data-bill="old3"]');
    expect(w.all('[data-gone]')).toHaveLength(1);
    await w.press('[data-action="bills-back"]');
    expect(w.all('[data-view="list"]')).toHaveLength(1);
    await w.press('[data-action="bills-back"]');
    expect(w.all('[data-card="bills"]')).toHaveLength(1);
  });

  test('who moved out sees his own days: until when, and nothing is said to be on its way', async () => {
    w = await world(story({ bills: ok(bills([row('electricity', '2026-11'), row('electricity', '2026-10')], { until: '2026-12-20' })), 'bills/usage': ok(USAGE) }));
    await w.start('payments');
    await w.press('[data-action="bills-all"]');
    expect(w.words()).toMatch(/מוצגים חשבונות מ־[^.]+ עד [^.]+\./);
    await w.press('[data-action="bills-use"]');
    expect(w.words()).not.toContain('עוד לא חויב');
  });

  test('the consumption: the last whole month, more or less than the month before, and a press on a bar tells its month', async () => {
    w = await world(story());
    await w.start('payments');
    await w.press('[data-action="bills-use"]');
    const card = '[data-card="use-electricity-u23"]';
    expect(w.all(`${card} .bl-bar`)).toHaveLength(8);
    expect(w.all(`${card} .bl-bar[aria-pressed="true"]`)[0].getAttribute('data-month')).toBe('2026-12');
    expect(w.all(card)[0].textContent).toContain('312.4 קוט״ש');
    expect(w.all(card)[0].textContent).toContain('10 קוט״ש יותר מבחודש הקודם');
    await w.press(`${card} [data-month="2026-11"]`);
    expect(w.all(card)[0].textContent).toContain('48.4 קוט״ש פחות מבחודש הקודם');
    await w.press(`${card} [data-month="2026-07"]`);
    expect(w.all(card)[0].textContent, 'June was not a whole month: nothing is compared').not.toContain('מבחודש הקודם');
    await w.press(`${card} [data-month="2027-01"]`);
    expect(w.all(card)[0].textContent).toContain('החודש עוד לא נגמר.');
    expect(w.all(card)[0].textContent).toContain('עוד לא חויב');
    expect(w.all(`${card} .bl-bar i`).map((i) => i.className)).toEqual(['wait', '', '', '', '', '', '', 'wait']);
    for (const bar of w.all('.bl-bar')) expect(bar.getAttribute('aria-label')).toMatch(/202\d: /);
    expect(w.all('[style]'), 'the gate lets no element carry a style').toHaveLength(0);
  });

  test('a month without data is a gap that says so; no consumption at all is told', async () => {
    const gap = structuredClone(USAGE) as Usage;
    gap.items.length = 1;
    Object.assign(gap.items[0].months[6], { quantity: null, complete: false });
    w = await world(story({ 'bills/usage': ok(gap) }));
    await w.start('payments');
    await w.press('[data-action="bills-use"]');
    expect(w.words()).toContain('אין נתונים');
    expect(w.all('.bl-bar i.none')).toHaveLength(1);
    w.end();
    w = await world(story({ 'bills/usage': ok({ items: [] }) }));
    await w.start('payments');
    await w.press('[data-action="bills-use"]');
    expect(w.words()).toContain('עוד אין נתוני צריכה');
    w.end();
    // the gate has no consumption for this person: said, and the page does not wait for it for ever
    w = await world(story({ 'bills/usage': no(404) }));
    await w.start('payments');
    await w.press('[data-action="bills-use"]');
    expect(w.words()).toContain('עוד אין נתוני צריכה');
    expect(w.words()).not.toContain('טוען');
  });

  test('a value that did not come is said, never drawn as zero, as NaN or as an empty date', async () => {
    const bad = null as unknown as string;
    const d = bills([
      toPay('electricity', '2026-12', '2027-01-20', { id: 'x1', total: bad, quantity: 'abc', issued_on: bad }),
      row('water', '2026-12', { id: 'x2', receipt: { paid_on: bad, total: '', name: '', means: null } }),
      toPay('water', '2026-11', '2027-01-20', { id: 'x3', period: { start: '2026-11-01', end: bad } }),
    ]);
    const use = structuredClone(USAGE) as Usage;
    use.items[0].months[2].quantity = 'abc';
    w = await world(story({ bills: ok(d), 'bills/usage': ok(use), ...Object.fromEntries(d.items.map((b) => [`bills/${b.kind}/${b.id}`, ok(billOf(b, { amount: bad }))])) }));
    await w.start('payments');
    expect(w.words()).toContain('אין נתונים');
    expect(w.words()).not.toMatch(/NaN|null|(^|[^\d.,])0([.,]00)?\s*‏?₪/);
    await w.press('[data-action="bills-all"]');
    for (const id of ['x1', 'x2', 'x3']) {
      await w.press(`[data-bill="${id}"]`);
      expect(w.words(), id).not.toMatch(/NaN|null|undefined|Invalid|ב־\.| - ‏?$|(^|[^\d.,])0([.,]00)?\s*‏?₪/);
      if (id === 'x2') expect(w.all('[data-card="receipt"] li'), 'the sum alone; no empty date, name or means').toHaveLength(1);
      await w.press('[data-action="bills-back"]');
    }
    await w.press('[data-action="bills-use"]');
    expect(w.all('.bl-bar').map((b) => b.getAttribute('aria-label')).join()).not.toContain('NaN');
    expect(w.all('.bl-bar i').filter((i) => Number(i.getAttribute('data-h')) > 40).length, 'one month that cannot be read does not flatten the others').toBeGreaterThan(0);
  });

  test('a bill of nothing, or one that gives money back, asks for nothing', async () => {
    const d = bills([toPay('electricity', '2026-12', '2027-01-20', { id: 'z1', total: '0.00', quantity: '0' }), toPay('water', '2026-12', '2027-01-20', { id: 'z2', total: '-84.55' })]);
    expect(L.dueOf(d.items)).toEqual([]);
    w = await world(story({ bills: ok(d), ...Object.fromEntries(d.items.map((b) => [`bills/${b.kind}/${b.id}`, ok(billOf(b))])) }));
    await w.start('payments');
    expect(w.words()).toContain('אין מה לשלם');
    expect(w.words()).not.toContain('לתשלום');
    await w.press('[data-bill="z1"]');
    expect(w.words()).toContain('אין מה לשלם');
    expect(w.all('[data-action="bill-paid"]')).toHaveLength(0);
    expect(w.all('[data-action="bill-file"]')).toHaveLength(1);
  });

  test('several units: each on its own, and one of them can be picked', async () => {
    const [flat, lot] = [placeOf('u12', 'דירה 12', 'Apartment 12'), placeOf('u31', 'חניה 31', 'Parking 31', 'parking')];
    const two = bills([toPay('electricity', '2026-12', '2027-01-20', { id: 'a1', places: [flat] }), toPay('electricity', '2026-12', '2027-01-20', { id: 'p1', places: [lot] })]);
    const use = { items: [{ ...USAGE.items[0], places: [flat] }, { ...USAGE.items[0], places: [lot] }] };
    w = await world(story({ bills: ok(two), 'bills/usage': ok(use) }));
    await w.start('payments');
    expect(w.words()).toContain('חניה 31');
    await w.press('[data-action="bills-all"]');
    await w.press('[data-place]', 2); // "all", the flat, the parking place
    expect(w.all('[data-bill]').map((b) => b.getAttribute('data-bill'))).toEqual(['p1']);
    await w.press('[data-action="bills-use"]');
    expect(w.all('.bl-bars')).toHaveLength(1);
    await w.press('[data-place=""]');
    expect(w.all('.bl-bars')).toHaveLength(2);
  });

  test('one bill for two units: both names, and it is found under each of them', async () => {
    const [flat, lot] = [placeOf('u12', 'דירה 12', 'Apartment 12'), placeOf('u31', 'חניה 31', 'Parking 31', 'parking')];
    const both = toPay('electricity', '2026-12', '2027-01-20', { id: 'j1', places: [flat, lot] });
    const d = bills([both, toPay('water', '2026-12', '2027-01-20', { id: 'w1', places: [flat] })], { unbilled: [{ kind: 'electricity', places: [flat, lot], period: { start: '2026-06-12', end: '2026-06-30' } }] });
    w = await world(story({ bills: ok(d), 'bills/electricity/j1': ok(billOf(both)), 'bills/usage': ok({ items: [{ ...USAGE.items[0], places: [flat, lot] }, { ...USAGE.items[1], places: [flat] }] }) }));
    await w.start('payments');
    expect(w.words()).toContain('דירה 12 וחניה 31');
    await w.press('[data-action="bills-all"]');
    for (const [unit, found] of [['u12', ['j1', 'w1']], ['u31', ['j1']]] as const) {
      await w.press(`[data-place="${unit}"]`);
      expect(w.all('[data-bill]').map((b) => b.getAttribute('data-bill')), unit).toEqual(found);
    }
    await w.press('[data-action="bills-use"]');
    expect(w.all('.bl-bars'), 'the parking place: what is measured with the flat').toHaveLength(1);
    expect(w.words()).toContain('דירה 12 וחניה 31');
    await w.press('[data-action="bills-back"]');
    await w.press('[data-bill="j1"]');
    expect(w.all('[data-card="bill"]')[0].textContent).toContain('דירה 12 וחניה 31');
  });

  test('the names of the units: up to three by name, from four on the first two and how many more', () => {
    const units = ['דירה 5', 'חניה 12', 'מחסן 3', 'חנות 1', 'חניה 13'].map((he, i) => placeOf(`u${i}`, he, `Unit ${i}`));
    const more = (names: string, n: number) => `${names} ועוד ${n}`;
    const names = (n: number, lang: 'he' | 'en' = 'he') => L.placeNames(lang, units.slice(0, n), more);
    expect([1, 2, 3, 4, 5].map((n) => names(n))).toEqual(['דירה 5', 'דירה 5 וחניה 12', 'דירה 5, חניה 12 ומחסן 3', 'דירה 5, חניה 12 ועוד 2', 'דירה 5, חניה 12 ועוד 3']);
    expect(names(2, 'en')).toBe('Unit 0 and Unit 1');
    expect(L.placeName('ru', { ...units[0], name: { ...units[0].name, ru: '' } })).toBe('דירה 5');
  });

  test('a person of one unit: an opened bill says the unit, and the lists do not repeat it (the page says it at the top)', async () => {
    w = await world(story());
    await w.start('payments');
    expect(w.all('[data-bill]')[0].textContent).not.toContain('דירה 23');
    await w.press('[data-bill]');
    expect(w.all('[data-card="bill"]')[0].textContent).toContain('דירה 23');
  });

  test('a unit is its id: two of the same name stay two', async () => {
    const [one, other] = [placeOf('u1', 'מחסן 4', 'Storage 4', 'storage'), placeOf('u2', 'מחסן 4', 'Storage 4', 'storage')];
    expect(L.placesOf([{ places: [one] }, { places: [other, { ...one }] }]).map((p) => p.id)).toEqual(['u1', 'u2']);
    const d = bills([toPay('electricity', '2026-12', '2027-01-20', { id: 'a1', places: [one] }), toPay('electricity', '2026-12', '2027-01-20', { id: 'b1', places: [other] })]);
    const use = { items: [{ ...USAGE.items[0], places: [one] }, { ...USAGE.items[0], places: [other] }] };
    w = await world(story({ bills: ok(d), 'bills/usage': ok(use) }));
    await w.start('payments');
    await w.press('[data-action="bills-all"]');
    expect(w.all('[data-place]')).toHaveLength(3);
    await w.press('[data-place="u2"]');
    expect(w.all('[data-bill]').map((b) => b.getAttribute('data-bill'))).toEqual(['b1']);
    await w.press('[data-action="bills-use"]');
    expect(w.all('.bl-bars')).toHaveLength(1);
  });
});

test.describe('RESIDENT-BILLS-UI-2800 one person\'s bills are never drawn for the next', () => {
  let w: World;
  test.afterEach(() => w?.end());

  test('a sign-out empties them; an answer that comes late is thrown away', async () => {
    w = await world(story());
    await w.start('payments');
    await w.press('[data-bill="e202612"]');
    // the next person on the same phone, whose gate has no bills for him; the first one's request is still on its way
    w.holdAnswers();
    w.all('[data-action="bill-file"]')[0].click();
    w.tab.leave!(true);
    w.ctx.generation = ++generation;
    w.gate.bills = no(404);
    w.ctx.rerender();
    expect(w.words()).not.toContain('221.18');
    await w.letGo();
    expect(w.words()).not.toContain('221.18');
    expect(w.all('[data-view]')).toHaveLength(0);
    expect(w.all('[data-card="bills"]')).toHaveLength(0);
    expect(w.urls.made, 'the file of the first person is not handed to the second').toHaveLength(0);
  });

  test('the first answer of a person who left before it came is not drawn for the next one', async () => {
    w = await world(story());
    w.holdAnswers();
    await w.start();
    w.tab.leave!(true);
    w.ctx.generation = ++generation;
    await w.letGo();
    // (the drawing after the late answer asks for the new person by itself)
    expect(w.asked.filter((p) => p === 'bills')).toHaveLength(2);
    expect(w.all('[data-card="bills"]')).toHaveLength(1);
  });

  test('another tab closes the open bill', async () => {
    w = await world(story());
    await w.start('payments');
    await w.press('[data-bill="e202612"]');
    w.ctx.go('home');
    w.ctx.go('payments');
    expect(w.all('[data-view]')).toHaveLength(0);
    expect(w.all('[data-card="bills"]')).toHaveLength(1);
  });

  test('a report or a file that comes back after the bill was closed says nothing on another screen', async () => {
    w = await world(story({ [`${DEC}/file`]: ok(PDF()) }));
    await w.start('payments');
    await w.press('[data-bill="e202612"]');
    w.holdAnswers();
    w.all('[data-action="bill-file"]')[0].click();
    w.ctx.go('home');
    await w.letGo();
    expect(w.urls.made).toHaveLength(0);
  });
});

test.describe('RESIDENT-BILLS-UI-2800 what the page loads', () => {
  test('the bills and the download page are parts of their own: only a dynamic import reaches them', () => {
    const files = readdirSync(RES).filter((f) => f.endsWith('.ts'));
    for (const f of files) {
      const src = code(f);
      if (f !== 'bills.ts') expect(src, f).not.toMatch(/^import (?!type)[^;]*from '\.\/(bills|bills-logic)';/m);
      expect(src, f).not.toMatch(/^import (?!type)[^;]*(from )?'\.\/download-page';/m);
    }
    expect(code('section-bills.ts')).toMatch(/await import\('\.\/bills'\)/);
    expect(code('section-download.ts')).toMatch(/import\('\.\/download-page'\)/);
    // the part's own rules carry no colour of their own: every colour is a token of the page, so light and dark both hold
    const css = /const CSS = `([\s\S]*?)`;\nlet sheet/.exec(readFileSync(path.join(RES, 'bills.ts'), 'utf8'))![1];
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    expect(css).not.toMatch(/(?:margin|padding|border|inset)-(?:left|right)|text-align:\s*(?:left|right)/);
  });

  test('the bills reach the gate by its own routes only, and never through the operator\'s', () => {
    const paths = [...(code('bills.ts') + code('section-bills.ts')).matchAll(/['`](bills[^'`]*)['`]/g)].map((m) => m[1]).filter((p) => /^bills(\/|$)/.test(p));
    expect([...new Set(paths)].sort()).toEqual(['bills', 'bills/${b.kind}/${b.id}/file', 'bills/${b.kind}/${b.id}/file/en', 'bills/${b.kind}/${b.id}/report', 'bills/${view.kind}/${view.id}', 'bills/usage']);
  });
});

leavesNoGlobals();
