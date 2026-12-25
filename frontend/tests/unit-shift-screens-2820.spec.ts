import { expect, test } from '@playwright/test';
import type { BoardTeam, PartHours, ShiftTeam, Slot } from '../src/api/shift-area';
import { heightOf, linesOf, packTeams, partsOf } from '../src/shift/board-fit';
import { inOrder, instantOf, offText, rebase, runningOf, shortNames, todayIn, warningsText } from '../src/shift/area-text';
import { draftOf, emptyDraft, moved, patternOf, peopleOf } from '../src/shift/team-draft';
import { AREA_TABS, SHIFT_HREF, applyShift, applyShiftAccess, areaDot, shiftModuleOn, visibleAreas, visibleTabs, type Can } from '../src/shell/nav';

// SHIFT-SCREENS-2820: the pure parts of the shift area, and what the shell shows by GET /shift/access.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-screens-2820.spec.ts --workers=1
const part = (key: string, need: number, start = '07:00'): PartHours => ({ key, name: key, start, end: '15:00', need });
const slot = (over: Partial<Slot>): Slot => ({ team_id: 't', day: '2026-12-29', part: 'morning', part_name: 'morning', start: '07:00', end: '15:00', from: '', to: '', state: 'future', need: 1, need_changed: false, have: 1, missing: 0, version: 'v', people: [], ...over });
const team = (id: string, parts: PartHours[], slots: Slot[] = []): BoardTeam => ({ team: { id, name: id, kinds: [], manage: true }, revision: 1, parts, backup: null, slots });
const NONE: Can = () => false;
const ids = (l: readonly { id: string }[]) => l.map((x) => x.id);

test.afterEach(() => { applyShiftAccess(null); applyShift(false); });

test('the server says who has the area and which tabs: a member of a team needs no role', () => {
  expect(ids(visibleAreas(true, NONE))).not.toContain('shift');
  applyShiftAccess({ tabs: ['now', 'board', 'team'], waiting: '' });
  expect(shiftModuleOn()).toBe(true);
  expect(ids(visibleAreas(true, NONE))).toContain('shift');
  expect(ids(visibleTabs(AREA_TABS.shift, true, NONE))).toEqual(['now', 'board', 'team']);
  applyShiftAccess({ tabs: ['now'], waiting: '' });
  expect(ids(visibleTabs(AREA_TABS.shift, true, NONE))).toEqual(['now']);
  applyShiftAccess({ tabs: [], waiting: '' });
  expect(ids(visibleAreas(true, () => true))).not.toContain('shift');
});

test('a server without the area: the summary alone, by its switch and its permission', () => {
  applyShift(true);
  expect(ids(visibleTabs(AREA_TABS.shift, true, (p) => p === 'reports.shift'))).toEqual(['now']);
  expect(ids(visibleAreas(true, NONE))).not.toContain('shift');
  expect(visibleAreas(true, () => true).find((a) => a.id === 'shift')?.href).toBe(SHIFT_HREF);
});

test('the area carries a dot while an alert or a swap waits', () => {
  applyShiftAccess({ tabs: ['now'], waiting: '' });
  expect(areaDot('shift')).toBe(false);
  applyShiftAccess({ tabs: ['now'], waiting: 'warn' });
  expect(areaDot('shift')).toBe(true);
});

test('the board draws fewer lines when it is low, and turns a page for teams that do not fit', () => {
  const big = team('a', [part('morning', 3), part('evening', 2), part('night', 1)]);
  expect(linesOf([big], 1000)).toBe(3);
  expect(linesOf([big], heightOf(big, 2))).toBe(2);
  expect(linesOf([big], 10)).toBe(1);
  const small = ['b', 'c', 'd'].map((id) => team(id, [part('day', 1)]));
  expect(packTeams([big, ...small], 10_000)).toHaveLength(1);
  const pages = packTeams([big, ...small], heightOf(big, 2) + 5);
  expect(pages[0]?.map((t) => t.team.id)).toEqual(['a']);
  expect(pages.flat()).toHaveLength(4);
  expect(packTeams([], 500)).toEqual([[]]);
});

test('a part that only some days of the week have is drawn too, and a raised number gets its lines', () => {
  const t = team('a', [part('evening', 1, '15:00')], [slot({ part: 'morning', need: 2 }), slot({ part: 'evening', start: '15:00', need: 3 })]);
  expect(partsOf(t).map((p) => [p.key, p.need])).toEqual([['morning', 2], ['evening', 3]]);
});

test('a time of the zone becomes its instant, in winter and in summer', () => {
  expect(instantOf('Asia/Jerusalem', '2026-12-29', '14:05').toISOString()).toBe('2026-12-29T12:05:00.000Z');
  expect(instantOf('Asia/Jerusalem', '2026-07-01', '14:05').toISOString()).toBe('2026-07-01T11:05:00.000Z');
  expect(todayIn('Asia/Jerusalem', Date.parse('2026-12-29T22:30:00Z'))).toBe('2026-12-30');
});

test('two people with the same first name get a letter of the family name', () => {
  const s = shortNames(['Dan Levi', 'Dan Katz', 'Noa Bar']);
  expect([s('Dan Levi'), s('Noa Bar')]).toEqual(['Dan L.', 'Noa']);
  expect(warningsText([])).toBe('');
});

test('new hours of a team begin tomorrow at the earliest, and its order keeps an open place', () => {
  const p = (id: string) => ({ user_id: id, name: id, me: false, active: true, unlinked: false });
  const t = { id: 't', name: 'T', place: { type: 'installation', id: '*', name: null }, kinds: [], manager: null, backup: null, take_minutes: null, take_minutes_effective: 5, revision: 1, manage: true, administer: true,
    pattern: { from_day: '2026-01-01', days: [3, 1], rotate_days: 2, parts: [part('morning', 1)], order: [p('a'), null, p('b')] }, next_pattern: null, members: [p('a'), p('b')], covers: true } satisfies ShiftTeam;
  const d = draftOf(t, '2026-12-29');
  expect(patternOf(d)).toMatchObject({ from_day: '2026-12-30', days: [1, 3], order: ['a', null, 'b'] });
  expect(peopleOf(d)).toEqual(['a', 'b']);
  expect(patternOf(draftOf({ ...t, pattern: null }, '2026-12-29')), 'a team whose hours are not known opens with the usual ones').toMatchObject({ from_day: '2026-12-30', order: [], parts: [{ key: 'morning' }, { key: 'evening' }, { key: 'night' }] });
  expect(emptyDraft('2026-12-31').start).toBe('2027-01-01');
  expect(moved(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
});

test('with overlapping hours everybody of the running parts is on the shift, once', () => {
  const p = (id: string, active = true) => ({ user_id: id, name: id, me: false, active, unlinked: !active, via: 'rotation' as const, rest_hours: null, rest_short: false });
  const now = { team: team('a', []).team, slot: slot({ part: 'evening', people: [p('b'), p('c', false)] }), also: [slot({ people: [p('a'), p('b')] })], next: null, backup: null };
  expect(runningOf(now).map((x) => [x.person.user_id, x.slot.part])).toEqual([['b', 'evening'], ['a', 'morning']]);
  expect(runningOf({ ...now, slot: null, also: [] })).toEqual([]);
});

test('a person of a restored backup is told apart from a disabled one', () => {
  expect(offText({ active: true, unlinked: false })).toBe('');
  expect(offText({ active: false, unlinked: false })).toBe('המשתמש לא פעיל');
  expect(offText({ active: false, unlinked: true })).toBe('אין חשבון במערכת הזו');
});

test('the hour that the clocks show twice is the first of the two, as the server has it', () => {
  // 25.10.2026, 02:00 -> 01:00
  expect(instantOf('Asia/Jerusalem', '2026-10-25', '01:30').toISOString()).toBe('2026-10-24T22:30:00.000Z');
  expect(instantOf('Asia/Jerusalem', '2026-10-25', '00:30').toISOString()).toBe('2026-10-24T21:30:00.000Z');
  expect(instantOf('Asia/Jerusalem', '2026-10-25', '02:30').toISOString()).toBe('2026-10-25T00:30:00.000Z');
});

test('after a save by somebody else: what was typed stands on what they saved, field by field', () => {
  const base = { name: 'a', kinds: ['doors'], take: null as number | null, state: 'open' };
  const theirs = { name: 'a', kinds: ['doors', 'smoke_gas'], take: 5, state: 'done' };
  expect(rebase({ ...base, name: 'b' }, base, theirs)).toEqual({ name: 'b', kinds: ['doors', 'smoke_gas'], take: 5, state: 'done' });
  expect(rebase({ ...base, kinds: [] }, base, theirs)).toEqual({ name: 'a', kinds: [], take: 5, state: 'done' });
  expect(rebase(base, base, theirs)).toEqual(theirs);
});

test('events: the open ones first, each part from the newest to the oldest', () => {
  const e = (id: string, at: string, state: 'open' | 'done') => ({ id, at, state });
  expect(inOrder([e('a', '2026-12-29T08:15:00Z', 'done'), e('b', '2026-12-28T22:10:00Z', 'open'), e('c', '2026-12-29T11:40:00Z', 'open'), e('d', '2026-12-29T09:00:00Z', 'done')]).map((x) => x.id)).toEqual(['c', 'b', 'd', 'a']);
});
