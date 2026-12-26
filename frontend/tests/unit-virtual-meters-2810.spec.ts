/**
 * VIRTUAL-METER-UI-2810: what the screens make of the server's answers about virtual meters - the shapes, the words, the two sides of a sum - with no page. The
 * screens themselves are in unit-virtual-meters-pages-2810.spec.ts.
 */
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VirtualHistory, VirtualItem, VirtualOffer, VirtualOverlap, VirtualSum, VirtualTerm } from '../src/api/electricity-virtual';
import { isVirtual, noVirtual } from '../src/api/electricity-virtual';
import { ApiError } from '../src/api/client';
import type { Tok } from '../src/electricity/elec-formula';
import { asMeter, barsOf, choose, drawnOf, groupsOf, isOffer, isPart, lastDays, linesOf, partsOf, putOn, split, stillTwice, takeOff, twiceOf } from '../src/virtual-meters/model';
import { allOf, countedText, isTwiceText, lackSpans, lackText, madeOf, manyName, named, offerName, outOf, placeText, twiceText, whyText } from '../src/virtual-meters/words';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const flat = (s: string): string => s.replace(/\u00a0/g, ' ');
const sum = (value: number | null, counted: number, of: number, more: Partial<VirtualSum> = {}): VirtualSum => ({ value, counted, of, missing: [], actual: null, ...more });
const lost = (name: string | null, reason: VirtualSum['missing'][number]['reason'], since: string | null = null) => ({ meter_id: `m-${name}`, name, side: 'add' as const, reason, since, part: false });
const item = (more: Partial<VirtualItem> = {}): VirtualItem => ({
  id: 'vm-a', name: 'Shops', place: null, buildings: [], add: ['a', 'b'], subtract: [], plain: true, new_meters: [], revision: 1, created_at: '', updated_at: '', formula_changed_at: null,
  now: { ...sum(12.5, 2, 2), read_at: '2026-12-23T10:00:00Z' }, today: sum(100, 2, 2), yesterday: sum(90, 2, 2), month: sum(2000, 2, 2), ...more,
} as VirtualItem);
const offer = (more: Partial<VirtualOffer>): VirtualOffer => ({ kind: 'floor', ref: 'f1', label: null, name: 'First floor', place: null, add: ['a', 'b'], subtract: [], shared: [], made_as: null, ...more });
const history = (more: Partial<VirtualHistory>): VirtualHistory => ({
  virtual_meter_id: 'vm-a', key: 'power', unit: 'kW', start: 0, end: 900, step_seconds: 300, kept_from: null, of: 3, t: [0, 300, 600], v: [1, null, 3], min: { t: 0, v: 1 }, max: { t: 600, v: 3 }, mean: 2, total: null,
  meters: [], gaps: [], reason: null, ...more,
} as VirtualHistory);

test.describe('the shapes', () => {
  test('in a list it has a load and a use, and nothing that a counter has', () => {
    const m = asMeter(item({ place: { building_id: 'b1', building_name: 'B', floor_id: 'f0', floor_name: 'Ground' } }), 'Ground');
    expect(m.values['power:']).toMatchObject({ value: 12.5, state: 'ok' });
    expect([m.today, m.month, m.floor, m.spot]).toEqual([100, 2000, 'f0', 'Ground']);
    expect([m.reading, m.parent, m.customer, m.detailReadAt, m.gap]).toEqual([null, null, null, null, null]);
    expect(Object.keys(m.values)).toEqual(['power:']);
    // nobody was read: no number, and not a zero
    expect(asMeter(item({ now: { ...sum(null, 0, 2), read_at: null } }), '').values['power:']).toMatchObject({ value: null, state: 'missing' });
  });

  test('its lines are read by the code of the meters', () => {
    expect(linesOf(null)).toBeNull();
    const got = linesOf({ start: 5, step_seconds: 900, unit: 'kW', reason: null, items: [{ virtual_meter_id: 'vm-a', of: 2, missing: [0, 1], values: [1, null] }] });
    expect(got).toMatchObject({ start: 5, step_seconds: 900, items: [{ meter_id: 'vm-a', values: [1, null] }] });
  });

  test('a time that lacks a meter names it, and a meter of the whole time is said once', () => {
    const h = history({ meters: [{ meter_id: 'a', name: 'Cafe', side: 'add', whole: false }, { meter_id: 'b', name: null, side: 'add', whole: true }], gaps: [{ start: 300, end: 900, who: [0] }] });
    const d = drawnOf(h);
    expect(d.points).toEqual([{ t: 0, v: 1 }, { t: 300_000, v: null }, { t: 600_000, v: 3 }]);
    expect(d.lacks).toEqual([{ from: 300_000, to: 900_000, who: ['Cafe'] }]);
    expect(d.whole).toEqual([null]);
    expect(d.stats).toEqual({ min: { t: 0, v: 1 }, max: { t: 600_000, v: 3 }, avg: 2 });
    expect(drawnOf(history({ t: [], v: [], min: null, max: null, mean: null })).stats).toBeNull();
    expect(lackSpans(d.lacks)).toEqual([{ from: 300_000, to: 900_000, label: 'בלי Cafe' }]);
    expect(lackSpans([{ from: 1, to: 2, who: ['a', 'b', 'c'] }])[0]?.label).toBe('בלי 3 מונים');
    expect(lackSpans([{ from: 1, to: 2, who: [null] }])[0]?.label).toBe('בלי מונה שהוסר');
  });

  test('a day nobody read stands without a bar, and a day that lacks a meter says who', () => {
    const now = new Date(2026, 11, 23, 14).getTime();
    const days = lastDays(3, now);
    expect(days.map((d) => new Date(d).getDate())).toEqual([21, 22, 23]);
    const sec = (d: number) => d / 1000;
    const h = history({ key: 'energy', t: [sec(days[0] as number), sec(days[2] as number)], v: [40, -5], meters: [{ meter_id: 'a', name: 'Cafe', side: 'add', whole: false }], gaps: [{ start: sec(days[2] as number), end: sec(now), who: [0] }] });
    expect(barsOf(h, days)).toEqual([{ t: days[0], v: 40, who: [] }, { t: days[1], v: null, who: [] }, { t: days[2], v: -5, who: ['Cafe'] }]);
    // the clock went back at the end of October: every day still starts at midnight
    expect(lastDays(30, new Date(2026, 10, 5, 9).getTime()).every((d) => new Date(d).getHours() === 0)).toBe(true);
  });

  test('few meters stand one by one, many by what they are', () => {
    const term = (id: string, kw: number | null, more: Partial<VirtualTerm> = {}): VirtualTerm => ({ meter_id: id, name: id, side: 'add', factor: '1', state: 'reporting', now_kw: kw, now_reason: kw === null ? 'late' : null, today_kwh: 1, month_kwh: 1, ...more } as VirtualTerm);
    expect(partsOf([term('a', 1), term('b', 2, { factor: '0.3' })], () => 'shop', 12).map((p) => [p.key, p.kw, p.count])).toEqual([['a', 1, 1], ['b', 0.6, 1]]);
    const many = [term('main', 90), ...Array.from({ length: 14 }, (_, i) => term(`s${i}`, i ? 1 : null, { side: 'subtract' })), term('one', 4, { side: 'subtract' })];
    const got = partsOf(many, (id) => (id === 'main' ? 'main' : id === 'one' ? 'lift' : 'shop'), 12);
    expect(got.map((p) => [p.term?.meter_id ?? p.type, p.side, p.kw, p.count, p.out])).toEqual([['main', 'add', 90, 1, 0], ['shop', 'subtract', 13, 14, 1], ['one', 'subtract', 4, 1, 0]]);
  });

  test('its id tells it from a meter', () => {
    expect([isVirtual('vm-1'), isVirtual('m1'), isVirtual(null), isVirtual('')]).toEqual([true, false, false, false]);
    expect(split(['m1', 'vm-1', 'm2'])).toEqual({ real: ['m1', 'm2'], virtual: ['vm-1'] });
  });
});

test.describe('the two sides', () => {
  test('a meter stands on one side only', () => {
    const s = { add: ['a', 'b'], subtract: ['c'] };
    expect(putOn(s, 'subtract', ['b', 'd'])).toEqual({ add: ['a'], subtract: ['c', 'b', 'd'] });
    expect(putOn(s, 'add', ['a'])).toEqual({ add: ['b', 'a'], subtract: ['c'] });
    expect(takeOff(s, ['a', 'c'])).toEqual({ add: ['b'], subtract: [] });
    expect(choose(s, 'add', ['c'])).toEqual({ add: ['c'], subtract: [] });
    expect(choose(s, 'add', [])).toEqual({ add: [], subtract: ['c'] });
  });

  test('an offer that was changed is no longer the offer', () => {
    const o = offer({ shared: [{ meter_id: 'x', name: 'Stairs' }] });
    expect(isOffer(o, { add: ['b', 'a'], subtract: [] })).toBe(true);
    expect(isOffer(o, { add: ['a', 'b', 'x'], subtract: [] })).toBe(true);
    expect(isOffer(o, { add: ['a'], subtract: [] })).toBe(false);
    expect(isOffer(o, { add: ['a', 'b', 'z'], subtract: [] })).toBe(false);
    expect(isOffer(o, { add: ['a', 'b'], subtract: ['z'] })).toBe(false);
    expect(groupsOf([o, offer({ subtract: ['q'] }), offer({ add: ['a'] })])).toEqual([o]);
  });
});

test.describe('the words', () => {
  test('how many are counted, who is not, since when, and which way', () => {
    expect(flat(countedText(sum(1, 8, 8)))).toBe('נספרו 8 מתוך 8');
    expect(flat(countedText(sum(1, 1, 8)))).toBe('נספר 1 מתוך 8');
    expect(isPart(sum(1, 7, 8))).toBe(true);
    const s = sum(1, 7, 8, { missing: [lost('Cafe', 'never_read')], actual: 'higher' });
    expect(flat(lackText(s))).toBe('נספרו 7 מתוך 8. לא נכלל: Cafe (לא דיווח מאז שחובר). בפועל המספר גבוה יותר');
    expect(lackText(sum(1, 6, 8, { missing: [lost('Cafe', 'paused'), lost(null, 'removed')], actual: 'unknown' }))).toContain('מונה שהוסר (הוסר)');
    expect(flat(lackText(sum(1, 3, 8, { missing: ['a', 'b', 'c', 'd', 'e'].map((n) => lost(n, 'late')) }), 3))).toContain('ועוד 2');
    expect(lackText(sum(1, 8, 8))).not.toContain('לא נכלל');
  });

  test('every reason of the contract has its words, with a time and without one', () => {
    const doc = readFileSync(path.resolve(SRC, '../../docs/changes/VIRTUAL-METER-2810.md'), 'utf8');
    for (const r of ['paused', 'not_reporting', 'late', 'never_read', 'not_measured', 'no_reading', 'removed', 'connected_later'] as const) {
      expect(doc, r).toContain(r);
      const plain = whyText({ reason: r, since: null });
      const dated = whyText({ reason: r, since: new Date().toISOString() });
      expect(plain, r).toMatch(/[\u05d0-\u05ea]/);
      expect(`${plain}${dated}`, r).not.toMatch(/why_|undefined|\{/);
    }
  });

  test('what it is made of, and where it stands', () => {
    expect(madeOf(item())).toBe('סכום של 2 מונים');
    expect(madeOf(item({ add: ['a'], subtract: ['b', 'c'] }))).toBe('מונה אחד פחות 2 מונים');
    expect(madeOf(item({ add: ['a'], plain: false }))).toBe('סכום של מונה אחד, לפי נוסחה');
    const at = { building_id: 'b1', building_name: 'Tower', floor_id: 'f2', floor_name: 'Second' };
    expect([placeText(null, false), placeText(null, true), placeText(at, false), placeText(at, true), placeText({ ...at, floor_id: null }, false), placeText({ ...at, floor_id: null }, true)]).toEqual(['כל הבניין', 'כל האתר', 'Second', 'Tower, Second', 'כל הבניין', 'Tower']);
  });

  test('the names of the offers: "all the", by the last word, and the building where two are alike', () => {
    expect(['חנויות', 'עמדות טעינה', 'שטחים משותפים', 'חדרי מלון', 'EV'].map(allOf)).toEqual(['כל החנויות', 'כל עמדות הטעינה', 'כל השטחים המשותפים', 'כל חדרי המלון', 'כל EV']);
    const words = { he: 'חנויות', en: 'Shops', ar: '', ru: '' };
    const shops = (b: string) => offer({ kind: 'unit_type', ref: `${b}:shop`, label: words, name: null, place: { building_id: b, building_name: `Tower ${b}`, floor_id: null, floor_name: null } });
    expect(offerName(shops('1'))).toBe('כל החנויות');
    expect(offerName(offer({ kind: 'main_minus_units', name: 'ראשי' }))).toBe('ראשי פחות היחידות');
    expect(named([shops('1'), shops('2'), offer({})]).map((n) => n.name)).toEqual(['כל החנויות, Tower 1', 'כל החנויות, Tower 2', 'First floor']);
    expect([manyName('shop', ''), manyName('own1', 'Studio'), manyName('', 'יחידה'), manyName('', '')]).toEqual(['חנויות', 'יחידות מסוג Studio', 'יחידות', 'מונים אחרים']);
  });

  test('counted twice: who, inside whom, and what a press takes out; a guess is said as a guess', () => {
    const over = (id: string, above: string, sure = true): VirtualOverlap => ({ meter_id: id, name: id, side: 'add', above_id: above, above_name: above, sure });
    expect(twiceText([])).toEqual([]);
    expect(twiceText([over('Cafe', 'Board')])).toEqual([{ text: 'Cafe כבר נמדד בתוך Board, ולכן ייספר פעמיים.', take: ['Cafe'], sure: true }]);
    expect(twiceText([over('a', 'Board'), over('b', 'Board')])[0]?.text).toBe('2 מונים כבר נמדדים בתוך Board, ולכן ייספרו פעמיים.');
    expect(twiceText([over('a', 'X'), over('b', 'Y')])[0]?.text).toContain('בתוך מונים אחרים');
    const both = twiceText([over('a', 'X'), over('b', 'Main', false)]);
    expect(both.map((t) => [t.sure, t.take])).toEqual([[true, ['a']], [false, ['b']]]);
    expect(both[1]?.text).toContain('כנראה');
    expect(twiceOf([over('a', 'X', false)]).sure).toEqual([]);
  });

  test('a sum that was saved like this goes on saying it, also when it is only probable', () => {
    const over = (id: string, above: string, sure: boolean): VirtualOverlap => ({ meter_id: id, name: id, side: 'add', above_id: above, above_name: above, sure });
    expect(isTwiceText([])).toBe('');
    expect(isTwiceText([over('Cafe', 'Board', true)])).toBe('Cafe נספר פעמיים, כי הוא נמדד גם בתוך Board.');
    expect(isTwiceText([over('Cafe', 'Main', false)])).toContain('Cafe נספר כנראה פעמיים');
    const both = isTwiceText([over('a', 'X', true), over('b', 'Main', false), over('c', 'Main', false)]);
    expect(both).toContain('a נספר פעמיים');
    expect(both).toContain('2 מונים נספרים כנראה פעמיים');
  });

  test('an account goes on warning for as long as its formula counts the two on the same side', () => {
    const over: VirtualOverlap = { meter_id: 'a', name: 'a', side: 'add', above_id: 'board', above_name: 'board', sure: true };
    const m = (id: string): Tok => ({ t: 'm', id });
    const op = (v: '+' | '-'): Tok => ({ t: 'op', v });
    expect(stillTwice([over], [m('board'), op('+'), m('a')])).toEqual([over]);
    expect(stillTwice([over], [m('board'), op('+'), m('a'), op('+')])).toEqual([over]);
    expect(stillTwice([over], [m('board'), op('-'), m('a')])).toEqual([]);
    expect(stillTwice([over], [m('board')])).toEqual([]);
  });

  test('three levels: without the one in the middle the lowest is still measured inside the highest', () => {
    const pair = (id: string, above: string, sure = true): VirtualOverlap => ({ meter_id: id, name: id, side: 'add', above_id: above, above_name: above, sure });
    const both = [pair('shop', 'board'), pair('cooler', 'shop')];
    const sumOf = (...ids: string[]): Tok[] => ids.flatMap((id, i): Tok[] => [...(i ? [{ t: 'op', v: '+' } as const] : []), { t: 'm', id }]);
    expect(stillTwice(both, sumOf('board', 'shop', 'cooler'))).toEqual(both);
    expect(stillTwice(both, sumOf('board', 'cooler'))).toEqual([pair('cooler', 'board')]);
    expect(stillTwice(both, [...sumOf('board', 'cooler'), { t: 'op', v: '+' }])).toEqual([pair('cooler', 'board')]);
    expect(stillTwice([pair('shop', 'board', false), pair('cooler', 'shop')], sumOf('board', 'cooler'))).toEqual([pair('cooler', 'board', false)]);
    expect(stillTwice(both, sumOf('shop', 'cooler'))).toEqual([pair('cooler', 'shop')]);
    expect(stillTwice(both, sumOf('cooler'))).toEqual([]);
    expect(stillTwice(both, [{ t: 'm', id: 'board' }, { t: 'op', v: '-' }, { t: 'm', id: 'cooler' }])).toEqual([]);
  });

  test('what a press takes out: the ones inside, or the one above them where nothing would be left to sum', () => {
    const over = (id: string): VirtualOverlap => ({ meter_id: id, name: id, side: 'add', above_id: 'board', above_name: 'Board', sure: true });
    const two = [over('a'), over('b')];
    expect(outOf({ add: ['board', 'a', 'b', 'c'], subtract: [] }, { take: ['a', 'b'] }, two)).toEqual({ ids: ['a', 'b'], text: 'להוציא אותם' });
    expect(outOf({ add: ['board', 'a', 'b'], subtract: [] }, { take: ['a', 'b'] }, two)).toEqual({ ids: ['board'], text: 'להוציא את Board' });
    // a meter and its board: whichever goes, one is left
    expect(outOf({ add: ['board', 'a'], subtract: [] }, { take: ['a'] }, [over('a')])).toEqual({ ids: ['a'], text: 'להוציא אותו' });
  });

  test('English says the same things, with no Hebrew left', async () => {
    const pack = (await import('../src/i18n/lang/en/i18n/virtual-meters')).en as Record<string, string>;
    const he = [...readFileSync(path.join(SRC, 'i18n/virtual-meters.ts'), 'utf8').split('} as const')[0]?.matchAll(/^ {2}(\w+): '((?:[^'\\]|\\.)*)'/gm) ?? []];
    expect(he.length).toBeGreaterThan(150);
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    for (const [, key = '', text = ''] of he) {
      expect.soft(pack[key], key).toBeTruthy();
      expect.soft(pack[key] ?? '', key).not.toMatch(/[\u0590-\u05ff]/);
      expect.soft(vars(pack[key] ?? ''), `the values of ${key}`).toBe(vars(text));
    }
    expect(Object.keys(pack).sort()).toEqual(he.map((m) => m[1]).sort());
  });
});

test('it is in no total, in no "reporting" and in no diagram: whatever counts meters does not know it', () => {
  const uses = (f: string) => /virtual-meters\/|electricity-virtual/.test(readFileSync(path.join(SRC, f), 'utf8'));
  const never = ['api/electricity-meters.ts', 'api/electricity-totals.ts', 'electricity/totals.ts', 'electricity/totals-read.ts', 'electricity/meter-tree-model.ts', 'meter-control/diagram.ts', 'meter-control/data.ts', 'meter-control/rules.ts', 'meter-control/tree.ts', 'meter-control/lines.ts', 'meter-control/alerts.ts'];
  expect(never.filter(uses)).toEqual([]);
  // and the module of the virtual meters itself never adds one meter to another: the server did
  for (const f of readdirSync(path.join(SRC, 'virtual-meters'))) expect.soft(readFileSync(path.join(SRC, 'virtual-meters', f), 'utf8'), f).not.toMatch(/today_kwh \+|\.value \+ /);
});

test('a server from before them, and a person who may not see them, are no failure', () => {
  const e = (status: number) => new ApiError(status, { code: 'x', user_message: '', retryable: false, correlation_id: '', details: {} });
  expect([404, 501, 500, 409].map((s) => noVirtual(e(s)))).toEqual([true, true, false, false]);
});
