import { test, expect } from '@playwright/test';
import { demoCheck, demoFound } from '../src/electricity/connect-mock';
import { approve, byTrouble, draftOf, failedRefs, inFilter, isPending, itemOf, matches, nameErrors, pageRows, pagesOf, partsOf, placeIds, placeKey, ratioOf, savedInParts } from '../src/electricity/connect-logic';
import { checkText, closedText, doubtText, linkText, measuresText, placeGroups, placeKeyText, problemText } from '../src/electricity/connect-words';
import { afterRatio } from '../src/electricity/format';
import { spotOf, spotText, unitName } from '../src/electricity/unit-name';
import { buildAreaTree, summarize, withoutMain, type Meter } from '../src/api/electricity-meters';

// METERS-EASY-CONNECT-2780: what the wizard decides and says, without a browser.

const found = demoFound(20);
const byName = (n: string) => found.items.find((m) => m.name === n)!;

test('a suggestion waits for a yes; another choice settles it', () => {
  const office = draftOf(byName('משרד 14'));
  expect([office.place, office.main, isPending(office)]).toEqual(['', false, true]);
  const yes = approve(office);
  expect([placeKeyText(yes.place, found), isPending(yes)]).toEqual(['משרד 14 · קומה 1', false]);
  const main = draftOf(byName('ראשי שנאי 1'));
  expect([main.suggestMain, main.suggestPlace]).toEqual([true, '']);
  expect(approve(main)).toMatchObject({ main: true, place: '', suggestMain: false });
  expect(isPending(draftOf(byName('הזנה קומות 1-5')))).toBe(false); // a feeder beside a main meter: nothing is proposed for it
});

test('a unit brings its floor, a floor alone is a shared meter, a place that is gone is none', () => {
  expect(placeIds('u:un14', found)).toEqual({ floor_id: 'fl1', unit_id: 'un14' });
  expect(placeIds('f:fl2', found)).toEqual({ floor_id: 'fl2', unit_id: null });
  expect([placeIds('u:gone', found), placeIds('f:gone', found), placeIds('', found)]).toEqual(Array(3).fill({ floor_id: null, unit_id: null }));
  expect([placeKey({ floor_id: 'a', unit_id: 'b' }), placeKey({ floor_id: 'a', unit_id: null }), placeKey(null)]).toEqual(['u:b', 'f:a', '']);
});

test('a transformer ratio is typed as a number or as printed on it', () => {
  expect(['1', '40', '200/5', ' 1,5 ', '400 / 5', '0', '-3', '5/0', 'abc', '', '20000'].map(ratioOf)).toEqual([1, 40, 40, 1.5, 80, null, null, null, null, null, null]);
});

test('names are compared with the meters of the same medium and with each other', () => {
  const rows = [{ ref: 'a', medium: 'electricity', name: 'לובי' }, { ref: 'b', medium: 'electricity', name: ' לובי ' }, { ref: 'c', medium: 'water', name: 'לובי' }, { ref: 'd', medium: 'electricity', name: 'קיים' }, { ref: 'e', medium: 'electricity', name: ' ' }];
  const e = nameErrors(rows, { electricity: ['קיים'], water: [] });
  expect([...e].map(([k, v]) => [k, !!v])).toEqual([['a', true], ['b', true], ['c', false], ['d', true], ['e', true]]);
});

test('what is sent: the ratio only where it is wanted, the reading only where there was one', () => {
  const plain = byName('מונה חדר מכונות');
  const [check] = demoCheck(found, [itemOf(plain, { ...draftOf(plain), ratio: '200/5' }, found, false, undefined)]);
  const item = itemOf(plain, { ...draftOf(plain), name: ' א ', ratio: '200/5', place: 'f:fl0' }, found, false, check);
  expect(item).toMatchObject({ name: 'א', ratio: 40, floor_id: 'fl0', unit_id: null, seen: String(plain.counter.value), accept_no_reading: false });
  const included = byName('משרד 16');
  expect(itemOf(included, { ...draftOf(included), ratio: '40' }, found, false, undefined)).toMatchObject({ ratio: 1, seen: null });
});

test('the ones that need a person come first, and only the failed ones are tried again', () => {
  const items = found.items.slice(0, 7).map((m) => itemOf(m, draftOf(m), found, false, undefined));
  const checks = byTrouble(demoCheck(found, items));
  expect(checks.map((c) => c.ok)).toEqual([false, false, true, true, true, true, true]);
  expect([...failedRefs({ created: 1, existing: 0, failed: 1, items: [{ ref: 'a', status: 'created', meter_id: 'x', problem: null }, { ref: 'b', status: 'failed', meter_id: null, problem: 'not_saved' }] })]).toEqual(['b']);
});

test('the words: every fault of the link has its own, and no answer is a bare code', () => {
  const links = ['waiting', 'communication_error', 'serial_mismatch', 'model_mismatch', 'identity_error', 'format_detection_pending', 'read_error', 'unknown'] as const;
  expect(new Set(links.map(linkText)).size).toBe(links.length);
  expect([linkText('ok'), linkText('none')]).toEqual(['', '']);
  expect(doubtText(byName('משרד 14'))).toBe('אין תקשורת עם המונה');
  expect(doubtText(byName('מונה חדר מכונות'))).toBe('במכשיר יש כמה מונים');
  expect(doubtText(byName('משרד 16'))).toBe('');
  expect(problemText('something_new')).toBe('המונה לא מתאים לחיבור');
  const [silent] = demoCheck(found, [itemOf(byName('משרד 14'), draftOf(byName('משרד 14')), found, false, undefined)]);
  expect(checkText(silent)).toBe('אין תקשורת עם המונה');
  expect(measuresText(byName('משרד 16')).short).toBe('צריכה ועוד 24 מדידות · 3 פאזות');
  expect(measuresText(byName('מונה חדר מכונות')).short).toBe('צריכה בלבד');
  expect([closedText({ ...found.items[0], already_meter_id: 'm' }), closedText({ ...found.items[0], blocked: 'water_off' })]).toEqual(['מחובר', 'מודול המים כבוי']);
  expect([unitName('office', '7'), unitName('shop', '12ב'), unitName('office', 'משרדי הנהלה'), unitName(null, '3')]).toEqual(['משרד 7', 'חנות 12ב', 'משרדי הנהלה', 'יחידה 3']);
});

test('filters, search, pages and the places of the list', () => {
  const items = [...found.items, { ...found.items[5], already_meter_id: 'm1', already_name: 'שם אחר' }];
  expect((['new', 'doubt', 'connected', 'blocked'] as const).map((f) => items.filter((m) => inFilter(m, f)).length)).toEqual([20, 3, 1, 0]);
  expect(items.filter((m) => matches(m, 'משרד 1')).length).toBeGreaterThan(2);
  expect(matches(items.at(-1)!, 'שם אחר')).toBe(true);
  expect([pagesOf(0, 8), pagesOf(107, 8), pageRows([1, 2, 3, 4, 5], 9, 2)]).toEqual([1, 14, [5]]);
  const g = placeGroups(found);
  expect([g.length, g[1].label, g[1].options[0].label, g[1].options[1].label]).toEqual([10, 'קומה 1', 'קומה 1, משותף', 'משרד 11']);
  expect(placeGroups({ ...found, floors: [...found.floors, { id: 'x', name: 'קומה 1', building_id: 'b2', building_name: 'מבנה ב' }] })[1].label).toBe('מגדל הדגמה · קומה 1');
});

test('a main meter is not added to the meters behind it, and alone it is the total', () => {
  const m = (id: string, today: number, over: Partial<Meter> = {}) => ({ id, name: id, today_kwh: today, month_kwh: today * 10, status: 'reporting', area_id: null, area_name: null, floor_id: null, floor_name: null, ...over }) as Meter;
  const list = [m('main', 100, { main: true }), m('a', 60), m('b', 30)];
  expect(summarize(list)).toMatchObject({ today_kwh: 90, month_kwh: 900, reporting: 3, total: 3 });
  expect(summarize([list[0]]).today_kwh).toBe(100);
  const at = (b: string) => ({ floor_id: 'f', floor_name: 'קומה 1', building_id: b, building_name: b, unit_id: null, unit_label: null, unit_kind: null });
  expect(withoutMain([m('m1', 1, { main: true, place: at('b1') }), m('s2', 1, { place: at('b2') })]).map((x) => x.id)).toEqual(['m1', 's2']);
});

test('a placed meter stands under its floor and unit in the tree', () => {
  const place = { floor_id: 'fl1', floor_name: 'קומה 1', building_id: 'b1', building_name: 'א', unit_id: 'un14', unit_label: '14', unit_kind: 'office' };
  const base = { today_kwh: 0, month_kwh: 0, status: 'reporting', area_id: 'lobby', area_name: 'לובי', floor_id: 'x', floor_name: 'קומה 1' };
  const list = [{ ...base, id: 'a', place }, { ...base, id: 'b', place: { ...place, unit_id: null, unit_label: null } }, { ...base, id: 'c', place: null }] as unknown as Meter[];
  expect(list.map((m) => spotOf(m).name)).toEqual(['משרד 14', 'משותף', 'לובי']);
  expect(buildAreaTree(list)).toEqual([{ floor_id: 'x', name: 'קומה 1', count: 3, areas: [{ area_id: 'unit:un14', name: 'משרד 14', count: 1 }, { area_id: 'shared:fl1', name: 'משותף', count: 1 }, { area_id: 'lobby', name: 'לובי', count: 1 }] }]);
});

test('a placed meter is still found by the area of its device', () => {
  const place = { floor_id: 'fl1', floor_name: 'קומה 1', building_id: 'b1', building_name: 'א', unit_id: 'un14', unit_label: '14', unit_kind: 'office' };
  const m = { area_id: 'lobby', area_name: 'Lobby', place };
  expect([spotText(m).includes('משרד 14'), spotText(m).includes('lobby')]).toEqual([true, true]);
  expect(spotText({ ...m, place: null })).toBe('lobby');
  expect(spotText({ area_id: null, area_name: null, place: null })).toBe('');
});

test('a site larger than one request goes in parts, and a break in the middle keeps what was saved', async () => {
  expect([partsOf([1, 2, 3, 4, 5], 2), partsOf([], 2)]).toEqual([[[1, 2], [3, 4], [5]], []]);
  const items = demoFound(9).items.map((m) => itemOf(m, draftOf(m), found, false, undefined));
  const save = (bad: number) => { let n = 0; return async (part: typeof items) => { n += 1; if (n === bad) throw new Error('down'); return { items: part.map((i) => ({ ref: i.ref, status: 'created' as const, meter_id: `m_${i.ref}`, problem: null })), created: part.length, existing: 0, failed: 0 }; }; };
  expect(await savedInParts(partsOf(items, 4), save(0))).toMatchObject({ created: 9, failed: 0 });
  const half = await savedInParts(partsOf(items, 4), save(2));
  expect([half.created, half.failed, half.items.length, failedRefs(half).size]).toEqual([4, 5, 9, 5]);
  await expect(savedInParts(partsOf(items, 4), save(1))).rejects.toThrow('down');
});

test('the number on the face of a meter times its ratio is the energy', () => {
  expect([afterRatio('125', 40), afterRatio('1000.2', 40), afterRatio('0', 40), afterRatio('1,5', 80), afterRatio('12.5', 1)]).toEqual([5000, 40008, 0, 120, 12.5]);
  expect([afterRatio('', 40), afterRatio('  ', 40), afterRatio('-1', 40), afterRatio('abc', 40)]).toEqual([null, null, null, null]);
});
