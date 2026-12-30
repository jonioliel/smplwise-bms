import { expect, test } from '@playwright/test';
import { normalTarget, sameTarget, type PlaceOption, type ScheduleTarget, type TargetKind, type TargetNow } from '../src/api/schedule-targets';
import { draftFromSchedule, emptyDraft, type Schedule } from '../src/api/schedules';
import { planSplit, sameDraft, validateDraft, type EditSlot } from '../src/screens/schedule-edit-logic';
import {
  apartText, askedOf, asStored, closedKinds, effectLines, emptiedPlaces, findPlace, leftOnText, leftOutText, missingPlaces, nextTurn, offAtEnd, onNow, onlyOff, openAtFirst, pairedOffTurn, placeMark, placeTree, pressPlace, problemsShown, rightsText, runText, slotsForDevices, slotsForPlace,
  takeoverTexts, targetFloor, targetLine, targetProblems, turnOf, withTurns,
} from '../src/screens/schedule-target-logic';
import { choicesOf, runNotes, typedTemperature, wishNotes, wishWords, withMode } from '../src/screens/schedule-target-climate';
import { NO_FILTERS, devicesLine, filterSchedules, groupSchedules, placeOptions, slotChips, slotSegments } from '../src/screens/schedules-logic';

// SCHEDULE-AREA-SCREEN-2850 (docs/changes/SCHEDULE-AREA-SCREEN-2850.md): the rules of a schedule on a floor, a sub-area or a room. Every name is invented.
const KINDS: TargetKind[] = [{ value: 'lighting', label: 'תאורה', off_only: false }, { value: 'climate', label: 'מיזוג', off_only: false }, { value: 'screens', label: 'טלוויזיות ונגנים', off_only: true }];
const place = (kind: PlaceOption['kind'], id: string, parent_id: string | null, counts: Record<string, number> = {}): PlaceOption => ({ kind, id, name: `שם ${id}`, parent_id, counts });
// the floor and the sub-area "2" carry the same id on purpose
const PLACES = [place('floor', '1', null), place('floor', '2', null), place('sub_area', '2', '2'), place('area', 'a', '2', { lighting: 3, climate: 1 }), place('area', 'b', '2', { lighting: 2 }), place('area', 'c', '1', { climate: 4 }), place('area', 'd', null, { lighting: 1 })];
const slot = (start: string, turn?: 'on' | 'off', stop: string | null = null): EditSlot => ({ uid: start, start, stop, actions: [], turn });
const at = (s: { start: string }) => Number(s.start.slice(0, 2));

test('the tree has a floor, its sub-areas and their rooms, and counts only the chosen kinds', () => {
  const tree = placeTree(PLACES, ['lighting']);
  expect(tree.map((n) => [n.key, n.count])).toEqual([['floor:1', 0], ['floor:2', 5], ['area:d', 1]]);
  expect(tree[1].children.map((n) => [n.key, n.children.map((c) => c.key)])).toEqual([['sub_area:2', ['area:a', 'area:b']]]);
  expect(placeTree(PLACES, ['lighting', 'climate']).map((n) => n.count)).toEqual([4, 6, 1]);
  expect(placeTree(PLACES, []).map((n) => n.count)).toEqual([0, 0, 0]);
});

test('a divided floor has its sub-areas first, in the order of the server, and the rooms in the order of their numbers; another floor stays as it came', () => {
  const room = (id: string, name: string, up: string): PlaceOption => ({ ...place('area', id, up), name });
  const list = [place('floor', '1', null), place('floor', '2', null), room('x', 'חדר 12', '1'), room('y', 'חדר 9', '1'), room('r10', 'חדר 10', '2'), room('r2', 'חדר 2', '2'),
    { ...place('sub_area', 'w', '2'), name: 'אגף ת' }, { ...place('sub_area', 'e', '2'), name: 'אגף א' }, room('r30', 'חדר 30', 'w'), room('r4', 'חדר 4', 'w'), room('r5', 'חדר 5', 'e')];
  const [one, two] = placeTree(list, []);
  expect(one.children.map((c) => c.id)).toEqual(['x', 'y']);
  expect(two.children.map((c) => c.id)).toEqual(['w', 'e', 'r2', 'r10']);
  expect(two.children[0].children.map((c) => c.id)).toEqual(['r4', 'r30']);
});

test('a sub-area without rooms is not offered, and is not a place that is gone', () => {
  const west = { kind: 'sub_area', id: 'w' } as const, known = { ...west, name: 'אגף מערב', state: 'empty' };
  expect(emptiedPlaces(PLACES, [west], [known])).toEqual([west]);
  expect(missingPlaces(PLACES, [west], [known])).toEqual([]);
  for (const k of [[], [{ ...known, state: undefined }], [{ ...known, state: 'gone' }]]) expect([emptiedPlaces(PLACES, [west], k), missingPlaces(PLACES, [west], k)]).toEqual([[], [west]]);
});

test('a place that is there and is not offered is not called missing, and says what is known of it', () => {
  const room = { kind: 'area', id: 'zz' } as const, sub = { kind: 'sub_area', id: 'w' } as const;
  for (const p of [room, sub]) for (const state of ['empty', 'ready', 'unread']) expect([emptiedPlaces(PLACES, [p], [{ ...p, name: '', state }]), missingPlaces(PLACES, [p], [{ ...p, name: '', state }])]).toEqual([[p], []]);
  expect(apartText(sub, [{ ...sub, name: '', state: 'empty' }])).toContain('אין בו כרגע חדרים');
  expect(apartText(room, [{ ...room, name: '', state: 'empty' }])).toBe('אין בו כרגע התקנים שאפשר לבחור.');
  expect(apartText(room, [{ ...room, name: '', state: 'ready' }]), 'perhaps out of the reach of this person, perhaps deleted a moment ago').toBe('המקום לא מופיע עכשיו ברשימה.');
});

test('a kind that was closed since is found, and whose rights count is said with the number before and after', () => {
  expect(closedKinds(['lighting', 'heating'], KINDS)).toEqual(['heating']);
  expect([rightsText('dana', false), rightsText('dana', true), rightsText(null, false)]).toEqual(['פועל לפי ההרשאות של dana.', 'פועל לפי ההרשאות שלך.', 'פועל לפי ההרשאות של מי ששמר אותו.']);
  expect(takeoverTexts({ by: 'dana', before: 1, after: 3 })[1]).toBe('התקנים שנכללים: 1 עכשיו, 3 אחרי השמירה.');
  for (const t of [{ by: null, before: null, after: 3 }, { by: null, before: 1, after: null }]) expect(takeoverTexts(t)[1], 'no number is made up').toBe('לא הצלחנו לבדוק כמה התקנים ייכללו אחרי השמירה.');
});

test('a chosen place covers those inside it and takes their place in the choice', () => {
  const tree = placeTree(PLACES, ['lighting']);
  const floor = findPlace(tree, { kind: 'floor', id: '2' })!, sub = floor.children[0], room = sub.children[0];
  const one = pressPlace([{ kind: 'area', id: 'c' }], room, true);
  expect([placeMark(room, [floor, sub], one), placeMark(sub, [floor], one), placeMark(floor, [], one)]).toEqual(['on', 'some', 'some']);
  expect(openAtFirst(tree, one).sort()).toEqual(['floor:1', 'floor:2', 'sub_area:2']);
  const all = pressPlace(one, floor, true);
  expect(all).toEqual([{ kind: 'area', id: 'c' }, { kind: 'floor', id: '2' }]);
  expect([placeMark(room, [floor, sub], all), placeMark(sub, [floor], all)]).toEqual(['covered', 'covered']);
  expect(pressPlace(all, floor, false)).toEqual([{ kind: 'area', id: 'c' }]);
  expect(missingPlaces(PLACES, [{ kind: 'area', id: 'zz' }, { kind: 'floor', id: '1' }])).toEqual([{ kind: 'area', id: 'zz' }]);
});

test('a slot keeps turning on or off when the schedule moves to a place and back', () => {
  const off: EditSlot = { uid: 'x', start: '22:00:00', stop: null, actions: [{ service: 'light.turn_off', entity_id: 'light.a', data: {} }, { service: 'climate.turn_off', entity_id: 'climate.a', data: {} }] };
  const on: EditSlot = { uid: 'y', start: '08:00:00', stop: null, actions: [{ service: 'light.turn_on', entity_id: 'light.a', data: { brightness: 100 } }] };
  const mixed: EditSlot = { uid: 'z', start: '09:00:00', stop: null, actions: [...off.actions, ...on.actions] };
  const template: EditSlot = { uid: 't', start: '10:00:00', stop: null, actions: [], intent: { kind: 'off' } };
  const moved = slotsForPlace([off, on, mixed, template, slot('11:00:00')]);
  expect(moved.map((s) => s.turn)).toEqual(['off', 'on', 'on', 'off', 'on']);
  expect(moved.every((s) => !s.actions.length && !s.intent)).toBe(true);
  expect(slotsForDevices(moved).map((s) => [s.turn, s.intent?.kind])).toEqual([[undefined, 'off'], [undefined, 'on'], [undefined, 'on'], [undefined, 'off'], [undefined, 'on']]);
});

test('a new slot is the opposite of the last one, and a slot at the end of a window turns off', () => {
  expect(nextTurn([], at, false)).toBe('on');
  expect(nextTurn([], at, true)).toBe('off');
  expect(nextTurn([slot('20:00:00', 'off'), slot('08:00:00', 'on')], at, false)).toBe('on');
  expect(nextTurn([slot('20:00:00', 'on')], at, false)).toBe('off');
  const day = [slot('08:00:00', 'on', '18:00:00'), slot('18:00:00', 'off')];
  expect([pairedOffTurn(day, 0), pairedOffTurn(day, 1)]).toEqual([1, null]);
  expect(offAtEnd(day[0])).toEqual({ start: '18:00:00', stop: null, actions: [], turn: 'off' });
  expect([offAtEnd(slot('08:00:00', 'on', '00:00:00')), offAtEnd(slot('08:00:00', 'on')), offAtEnd(slot('08:00:00', 'off', '09:00:00'))]).toEqual([null, null, null]);
});

const T = { places: [{ kind: 'floor' as const, id: '2' }, { kind: 'area' as const, id: 'c' }], kinds: ['climate', 'lighting'], excluded: ['r2', 'r1'], slots: ['on' as const, 'off' as const] };

test('the same choice in another order is not a change, and what a slot does is', () => {
  const again = { ...T, places: [...T.places].reverse(), kinds: ['lighting', 'climate'], excluded: ['r1', 'r2'] };
  expect(sameTarget(T, again)).toBe(true);
  expect(normalTarget(null)).toBeNull();
  expect(sameTarget(T, { ...T, slots: ['off', 'off'] })).toBe(false);
  expect(sameTarget(T, null)).toBe(false);
  const d = { ...emptyDraft(), slots: [{ start: '08:00:00', stop: null, actions: [] }] };
  expect(sameDraft({ ...d, target: T }, { ...d, target: again })).toBe(true);
  expect(sameDraft({ ...d, target: null }, d), 'a schedule on devices has no such field').toBe(true);
  expect(sameDraft({ ...d, target: T }, d)).toBe(false);
});

test('the checks before the save: a place, a kind, and no turning on for what may only be turned off', () => {
  const codes = (t: typeof T) => targetProblems(t, KINDS).map((p) => `${p.path} ${p.code}`);
  expect(codes(T)).toEqual([]);
  expect(codes({ ...T, places: [], kinds: [] })).toEqual(['target.places required', 'target.kinds required']);
  expect(codes({ ...T, kinds: ['screens'] })).toEqual(['slots[0].actions off_only']);
  expect([onlyOff(['screens'], KINDS), onlyOff(['screens', 'climate'], KINDS), onlyOff([], KINDS), onlyOff(['new-kind'], KINDS)]).toEqual([true, false, false, false]);
  expect(askedOf({ ...T, kinds: ['screens'] }, KINDS).slots).toEqual(['off']);
  expect(askedOf({ ...T, slots: [] }, KINDS).slots).toEqual(['off']);
  expect(askedOf(T, KINDS)).toEqual({ ...T, climate: [null, null] });
  const ctx = { creating: false, meta: new Map(), sun: null, original: null, lockedConditions: [] };
  const d = { ...emptyDraft(), name: 'שם', weekdays: ['daily' as const], slots: [{ start: '08:00:00', stop: null, actions: [] }] };
  expect(validateDraft({ ...d, target: { ...T, slots: ['on'] } }, ctx).errors).toEqual([]);
  expect(validateDraft(d, ctx).errors.map((e) => e.code)).toEqual(['required']);
});

test('what is only turned off is said in a sentence', () => {
  const all = [{ value: 'heating', label: 'חימום', off_only: true }, ...KINDS, { value: 'new', label: 'משהו חדש', off_only: true }];
  expect(leftOnText(['heating', 'climate', 'lighting'], all)).toBe('באזור שלם אפשר רק לכבות את החימום שבו.');
  expect(leftOnText(['climate', 'screens', 'heating'], all)).toBe('באזור שלם אפשר רק לכבות את החימום ואת הטלוויזיות והנגנים שבו.');
  expect(leftOnText(['heating', 'screens', 'new'], all)).toBe('באזור שלם אפשר רק לכבות את החימום, את הטלוויזיות והנגנים ואת משהו חדש שבו.');
  expect(leftOnText(['new'], all)).toBe('באזור שלם אפשר רק לכבות את משהו חדש שבו.');
  expect(leftOnText(['lighting', 'climate'], all)).toBe('');
});

test('a split gives each half what its own slots do', () => {
  const base = { ...emptyDraft(), name: 'שם', weekdays: ['daily' as const], slots: [{ start: '08:00:00', stop: null, actions: [] }, { start: '20:00:00', stop: null, actions: [] }], target: T };
  const plan = planSplit(base, base, { days: ['fri'], slots: [{ start: '09:00:00', stop: null, actions: [] }], turns: ['off'] });
  expect(plan.ok && plan.created.target).toEqual({ ...T, slots: ['off'] });
  expect(plan.ok && plan.afterSplit.target).toEqual(T);
  expect(plan.ok && plan.originalUpdate).toBeNull();
});

const saved = (over: Partial<ScheduleTarget> = {}): ScheduleTarget => ({
  places: [{ kind: 'floor', id: '2', name: 'קומה 2', state: 'ready', floor_id: '2', floor_name: 'קומה 2', area_ids: ['a', 'b'] }], kinds: [KINDS[0]], excluded: ['r1'], slots: ['on', 'off'], member_count: 5, ...over,
});
const sched = (id: string, target: ScheduleTarget | null): Schedule => ({
  id, display_name: id, name: id, enabled: true, state: 'on', days: { tokens: ['daily'], kind: 'daily', days: null }, start_date: null, end_date: null, repeat: 'repeat', entities: [], tags: [], target,
  conditions: { items: [], type: null, track: false, uniform: true, summary: null, preset: null },
  slots: [{ index: 0, start: { kind: 'fixed', time: '08:00', raw: '08:00:00' }, stop: null, actions: [], supported: true, unsupported: [] }, { index: 1, start: { kind: 'fixed', time: '20:00', raw: '20:00:00' }, stop: null, actions: [], supported: true, unsupported: [] }],
} as unknown as Schedule);

test('the list names the place, colours its slots and finds a floor also by a room of it', () => {
  const s = sched('one', saved()), room = sched('two', saved({ places: [{ kind: 'area', id: 'c', name: 'חדר ג', state: 'ready', floor_id: '1', floor_name: 'קומה 1', area_ids: ['c'] }], slots: ['off', 'off'] })), plain = sched('three', null);
  expect(devicesLine(s)).toBe('קומה 2 · תאורה');
  expect([targetFloor(s.target!), targetFloor(room.target!)]).toEqual(['', 'קומה 1']);
  expect(slotChips(s.slots[0], s)).toEqual([{ label: 'הדלקה', tone: 'light', devices: ['קומה 2'], lowering: false }]);
  expect(slotSegments(s.slots, null, s.target).map((x) => x.tone)).toEqual(['light', 'off']);
  const ids = (f: object) => filterSchedules([s, room, plain], { ...NO_FILTERS, ...f }).map((x) => x.id);
  expect(ids({ floor: '2' })).toEqual(['one']);
  expect(ids({ area: 'b' })).toEqual(['one']);
  expect(ids({ area: 'c' })).toEqual(['two']);
  expect(ids({ q: 'קומה 2' })).toEqual(['one']);
  expect(placeOptions([s, room], 'floor').map((o) => o.label)).toEqual(['קומה 1', 'קומה 2']);
  expect(placeOptions([s, room], 'area').map((o) => o.label)).toEqual(['חדר ג']);
  expect(groupSchedules([s, room], 'floor').map((g) => g.label)).toEqual(['קומה 1', 'קומה 2']);
  expect(targetLine([{ name: 'א' }, { name: 'ב' }, { name: 'ג' }], KINDS.slice(0, 2))).toBe('א ועוד 2 · תאורה, מיזוג');
});

test('an unchanged schedule sends back exactly what it was given', () => {
  const s = sched('one', saved());
  const d = draftFromSchedule(s);
  expect(d.target).toEqual({ places: [{ kind: 'floor', id: '2' }], kinds: ['lighting'], excluded: ['r1'], slots: ['on', 'off'] });
  expect(withTurns(d.slots, d.target).map((x) => x.turn)).toEqual(['on', 'off']);
  expect('target' in draftFromSchedule(sched('three', null))).toBe(false);
  expect(turnOf(slot('08:00:00', 'off'))).toBe('off');
});

const now = (slots: TargetNow['slots']): TargetNow => ({ state: 'ready', members: [], left_out: [], places: [], slots });

test('the lines: what it would do now, who is not in, and what happened in a run', () => {
  expect(effectLines(now([{ action: 'off', count: 34, send: 12 }, { action: 'off', count: 34, send: 12 }]))).toEqual(['חל על 34 התקנים. אילו פעל עכשיו: 12 ייכבו, 22 כבר כבויים.']);
  expect(effectLines(now([{ action: 'off', count: 3, send: 1 }]))).toEqual(['חל על 3 התקנים. אילו פעל עכשיו: 1 ייכבה, 2 כבר כבויים.']);
  expect(effectLines(now([{ action: 'on', count: 3, send: 1 }]))).toEqual(['חל על 3 התקנים. אילו פעל עכשיו: 1 יידלק, 2 כבר דולקים.']);
  expect(effectLines(now([{ action: 'on', count: 1, send: 1 }, { action: 'off', count: 0, send: 0 }]))).toEqual(['חל על התקן אחד. אילו פעל עכשיו, הוא יידלק.', 'כיבוי: אין כרגע במקום הזה מה לכבות.']);
  const out = (reason: string) => ({ entity_id: reason, name: 'א', area_name: null, reason, reason_label: 'סיבה' });
  expect(leftOutText([out('protected'), out('protected')])).toBe('2 לא נכללים, כי מנהל סימן אותם כמוגנים.');
  expect(leftOutText([out('protected'), out('other')])).toBe('2 לא נכללים.');
  const run = (result: string, detail: object | null = null) => runText({ started_at: '', slot: 0, result, detail });
  expect(run('sent', { sent: 12 })).toBe('נשלח ל־12 התקנים');
  expect(run('sent', { sent: 12, lost: 0 }), 'the viewer may see none of those that were skipped').toBe('נשלח ל־12 התקנים');
  for (const d of [{}, { sent: 0 }]) expect(run('sent', d), 'the viewer may see none of them').toBe('נשלח');
  expect(run('later'), 'as it should be, so not "not done"').toBe('לא נדרש: תזמון מאוחר יותר כבר פועל על ההתקנים');
  expect(run('before_save')).toBe('לא נדרש: השעה הייתה לפני השמירה');
  expect(run('unsure')).toBe('לא בוצע: התזמון החד־פעמי נמחק או כובה כשהמערכת הייתה מנותקת');
  expect(run('sent', { sent: 4, by_later: 1 })).toBe('נשלח ל־4 התקנים. התקן אחד הושאר לתזמון מאוחר יותר.');
  expect(run('sent', { sent: 4, by_later: 3, not_sent: 2 })).toBe('נשלח ל־4 התקנים. 3 התקנים הושארו לתזמון מאוחר יותר. 2 התקנים לא קיבלו פקודה.');
  expect(run('sent', { sent: 1, lost: 2, gone: ['אגף מערב'] })).toBe('נשלח להתקן אחד. 2 התקנים דולגו, כי למי ששמר אין יותר הרשאה אליהם. נמחק: אגף מערב.');
  expect(run('late')).toBe('לא בוצע: עברו יותר מ־10 דקות מהשעה');
  expect(run('refused', { code: 'bridge_not_paired' })).toBe('לא בוצע: רכיב החיבור אינו מחובר');
  expect(run('late', { away_from: '2026-12-28T22:00:00', away_to: '2026-12-28T22:25:00' })).toBe('לא בוצע: עברו יותר מ־10 דקות מהשעה. לא היה חיבור בין 22:00 ל־22:25.');
  expect(run('late', { away_from: null, away_to: null })).toBe('לא בוצע: עברו יותר מ־10 דקות מהשעה');
  expect(run('gone', { gone: ['אגף מערב'] })).toBe('לא בוצע: המקום נמחק');
  expect(run('sent', { sent: 9, not_sent: 2, by_person: 1 })).toBe('נשלח ל־9 התקנים. לא נשלח להתקן אחד: מישהו הפעיל אותו באותו זמן. 2 התקנים לא קיבלו פקודה.');
  expect(run('sent', { sent: 9, not_sent: 40, by_person: 0, open: true }), 'the rest is still on its way').toBe('נשלח ל־9 התקנים. השליחה נמשכת.');
  expect(run('something-new'), 'a word that is not known is never "done"').toBe('לא בוצע');
});

test('how many are on, also for one device and for none', () => {
  expect([[1, 0], [1, 1], [5, 0], [5, 1], [5, 2]].map(([all, on]) => onNow(on, all))).toEqual(['הוא לא דולק', 'הוא דולק', 'אף אחד מהם לא דולק', 'אחד מהם דולק', '2 מהם דולקים']);
});

test('a device that does not answer is said by itself, and is never called off or on already', () => {
  const line = (s: object) => effectLines(now([{ action: 'off', count: 0, send: 0, ...s } as Parameters<typeof now>[0][number]]))[0];
  expect(line({ count: 5, send: 2, no_answer: 1 })).toBe('חל על 5 התקנים. אילו פעל עכשיו: 2 ייכבו, 2 כבר כבויים. התקן אחד לא עונה עכשיו.');
  expect(line({ action: 'on', count: 9, send: 2, no_answer: 3 })).toBe('חל על 9 התקנים. אילו פעל עכשיו: 2 יידלקו, 4 כבר דולקים. 3 התקנים לא עונים עכשיו.');
  expect(line({ action: 'on', climate: { hvac_mode: 'cool', temperature: 24, fan_mode: null }, count: 6, send: 2, no_answer: 2 })).toBe('הדלקה · קירור 24°: חל על 6 התקנים. אילו פעל עכשיו: 2 ישתנו, 2 כבר במצב הזה. 2 התקנים לא עונים עכשיו.');
  expect(line({ count: 1, no_answer: 1 })).toBe('חל על התקן אחד, והוא לא עונה עכשיו.');
  expect(line({ action: 'on', climate: { hvac_mode: 'cool', temperature: null, fan_mode: null }, count: 1, no_answer: 1 })).toBe('הדלקה · קירור: חל על התקן אחד, והוא לא עונה עכשיו.');
  expect(line({ count: 4, no_answer: 4 })).toBe('חל על 4 התקנים, ואף אחד מהם לא עונה עכשיו.');
  expect(line({ count: 5, send: 2 }), 'a server that does not count them').toBe('חל על 5 התקנים. אילו פעל עכשיו: 2 ייכבו, 3 כבר כבויים.');
  expect([[1, 0, 1], [5, 0, 5], [5, 0, 1], [5, 0, 3], [5, 1, 1], [5, 2, 3], [5, 2, 0]].map(([all, on, silent]) => onNow(on, all, silent))).toEqual([
    'הוא לא עונה', 'אף אחד מהם לא עונה', 'אחד מהם לא עונה, ואף אחד אחר לא דולק', '3 מהם לא עונים, ואף אחד אחר לא דולק', 'אחד מהם דולק · אחד לא עונה', '2 מהם דולקים · 3 לא עונים', '2 מהם דולקים']);
});

test('a schedule whose place is not in the system says so, and never the name of the action behind it', () => {
  const action = { service: 'smplwise_bridge.run_target', entity_id: null, data: { target_id: 't1' }, lowering: false };
  const s = { entities: [], target: null, warnings: [{ path: 'target', code: 'place_unknown', message: '' }], slots: [] } as never;
  const slot = { index: 0, start: { kind: 'fixed', time: '22:00', raw: '22:00:00' }, stop: null, actions: [action] } as never;
  expect(devicesLine(s)).toBe('המקום לא נמצא במערכת');
  expect(slotChips(slot, s)).toMatchObject([{ label: 'אזור שלם', devices: ['המקום לא נמצא במערכת'] }]);
  expect(slotSegments([slot])[0].title).toBe('22:00 · אזור שלם · המקום לא נמצא במערכת');
});

test('the hours are sent in the order that the server holds while they are the same ones, and an answer is read back in the order on the screen', () => {
  const plan = (turns: ('on' | 'off')[], ...starts: string[]) => ({ ...emptyDraft(), slots: starts.map((start) => ({ start, stop: null, actions: [] })), target: { places: [{ kind: 'floor' as const, id: '1' }], kinds: ['lighting'], excluded: [], slots: turns } });
  const held = plan(['on', 'off', 'on'], 'sunset+00:00:00', '18:00:00', '06:00:00');
  const seen = { ...plan(['on', 'off', 'on'], '06:00:00', '18:00:00', 'sunset+00:00:00'), name: 'אחר' };
  const { draft, shown } = asStored(seen, held);
  expect(draft).toEqual({ ...held, name: 'אחר' });
  expect(shown).toEqual([2, 1, 0]);
  expect(problemsShown([{ path: 'slots[0].start', code: 'x', message: '' }, { path: 'target.slots[2]', code: 'x', message: '' }, { path: 'name', code: 'x', message: '' }, { code: 'x', message: '' }], shown).map((p) => p.path)).toEqual(['slots[2].start', 'target.slots[0]', 'name', undefined]);
  // another hour, another action, one more or one less: as on the screen
  for (const d of [plan(['on', 'off', 'on'], '06:00:00', '18:05:00', 'sunset+00:00:00'), plan(['off', 'off', 'on'], '06:00:00', '18:00:00', 'sunset+00:00:00'), plan(['on', 'off'], '06:00:00', '18:00:00')]) expect(asStored(d, held).draft).toBe(d);
  // a new schedule, and one on devices
  expect(asStored(seen, null).draft).toBe(seen);
  const { target: _, ...devices } = seen;
  expect(asStored(devices, held).draft).toBe(devices);
});

// ------------------------------------------------------------------------------------------------ SCHEDULE-AREA-CLIMATE

const COOL = { hvac_mode: 'cool', temperature: 24, fan_mode: null };
const OPTIONS = { count: 3, modes: [{ value: 'cool', count: 3 }, { value: 'dry', count: 1 }], fan_modes: [{ value: 'High', count: 2 }], temperature_count: 3, min_temp: 16, max_temp: 30, step: 1 };

test('air conditioners need a mode only when nothing else there can be turned on', () => {
  const codes = (t: Parameters<typeof targetProblems>[0]) => targetProblems(t, KINDS).map((p) => `${p.path} ${p.code}`);
  expect(codes({ ...T, kinds: ['climate', 'screens'] })).toEqual(['slots[0].actions climate_mode']);
  expect(codes({ ...T, kinds: ['climate'], climate: [COOL, null] })).toEqual([]);
  expect(codes(T)).toEqual([]);
  expect(askedOf({ ...T, kinds: ['climate'] }, KINDS).slots, 'the list is asked for also before the mode is chosen').toEqual(['off', 'off']);
  expect(askedOf({ ...T, kinds: ['climate'], climate: [COOL, null] }, KINDS)).toMatchObject({ slots: ['on', 'off'], climate: [COOL, null] });
});

test('what is asked of them is a part of the choice, and goes with its hour', () => {
  expect(sameTarget({ ...T, climate: [COOL, null] }, { ...T, climate: [{ ...COOL, temperature: 23 }, null] })).toBe(false);
  expect(sameTarget(T, { ...T, climate: [null, null] })).toBe(true);
  const hours = [{ start: '08:00:00', stop: null, actions: [] }, { start: '10:00:00', stop: null, actions: [] }];
  const held = { ...emptyDraft(), slots: hours, target: { ...T, slots: ['on' as const, 'on' as const], climate: [COOL, { ...COOL, hvac_mode: 'dry', temperature: null }] } };
  const shown = { ...held, slots: [...hours].reverse(), target: { ...held.target, climate: [...held.target.climate].reverse() } };
  expect(asStored(shown, held).draft).toEqual(held);
  const other = { ...shown, target: { ...shown.target, climate: [COOL, COOL] } };
  expect(asStored(other, held).draft, 'another setting is another hour').toEqual(other);
});

test('an hour that named its air conditioners keeps their setting on a place, and back', () => {
  const set = (id: string, temperature: number) => ({ service: 'climate.set_temperature', entity_id: id, data: { hvac_mode: 'cool', temperature } });
  const [one, two] = slotsForPlace([{ uid: 'a', start: '08:00:00', stop: null, actions: [set('climate.a', 24), set('climate.b', 24)] }, { uid: 'b', start: '09:00:00', stop: null, actions: [set('climate.a', 24), set('climate.b', 21)] }]);
  expect([one.climate, two.climate]).toEqual([COOL, null]);
  expect(slotsForDevices([one])[0].intent).toEqual({ kind: 'climate', mode: 'cool', temp: 24 });
});

test('the words, the choices and the edges', () => {
  expect(wishWords({ ...COOL, fan_mode: 'high' })).toBe('קירור 24° · מאוורר גבוה');
  expect(wishWords({ hvac_mode: 'dry', temperature: null, fan_mode: null })).toBe('ייבוש');
  expect(withMode(COOL, 'dry')).toEqual({ hvac_mode: 'dry', temperature: null, fan_mode: null });
  expect([withMode(COOL, ''), withMode(null, 'heat')]).toEqual([null, { hvac_mode: 'heat', temperature: null, fan_mode: null }]);
  expect(['', ' ', 'x', '7', '45', '22.5', '22,5'].map((x) => typedTemperature(x, OPTIONS))).toEqual([null, null, null, 16, 30, 22.5, 22.5]);
  expect(choicesOf(OPTIONS.modes, 3, null, (v) => v).map((x) => x.label)).toEqual(['cool', 'dry (1 מתוך 3)']);
  expect(choicesOf(OPTIONS.fan_modes, 3, 'high', (v) => v), 'the same speed in other letters is one choice').toEqual([{ value: 'high', label: 'High (2 מתוך 3)' }]);
  expect(choicesOf(OPTIONS.modes, 3, 'heat', (v) => v).map((x) => x.label), 'one that is not there any more stays while it is chosen').toEqual(['cool', 'dry (1 מתוך 3)', 'heat (0 מתוך 3)']);
});

test('what the units that do not take all of it do, before and after a run', () => {
  const now = { state: 'ready', members: [], left_out: [], places: [], climate: OPTIONS, slots: [{ action: 'on', climate: COOL, count: 2, send: 1, no_mode: 1, other_temperature: 2, no_temperature: 0, no_fan: 1 }] } as TargetNow;
  expect(wishNotes(now, COOL)).toEqual(['מזגן אחד לא תומך במצב הזה, ולכן לא יידלק.', '2 מזגנים יקבלו את הטמפרטורה הקרובה ביותר שהם מאפשרים.', 'מזגן אחד יידלק בלי לשנות את מהירות המאוורר, כי אין לו המהירות הזאת.']);
  expect(wishNotes(now, { ...COOL, temperature: 20 }), 'an answer for another setting says nothing of this one').toEqual([]);
  expect(effectLines(now)).toEqual(['הדלקה · קירור 24°: חל על 2 התקנים. אילו פעל עכשיו: 1 ישתנה, 1 כבר במצב הזה.']);
  const x = (name: string, more: object) => ({ entity_id: name, name, area_name: null, no_mode: false, other_temperature: null, no_temperature: false, no_fan: false, ...more });
  expect(runNotes({ climate: ['א', 'ב', 'ג', 'ד', 'ה'].map((n) => x(n, { no_mode: true })) })).toEqual(['לא נדלקו, כי אין להם את המצב שנבחר: א, ב, ג ועוד 2.']);
  expect(runNotes({ climate: [x('א', { other_temperature: 20 }), x('ב', { no_temperature: true })] })).toEqual(['קיבלו את הטמפרטורה הקרובה ביותר: א (20°).', 'נדלקו בלי הטמפרטורה: ב.']);
  expect(runNotes({})).toEqual([]);
});
