import { expect, test } from '@playwright/test';
import type { BoardTeam, PartHours, ShiftTeam, Slot } from '../src/api/shift-area';
import { fitRows, type FitCap } from '../src/components/fit-rows';
import { heightOf, linesOf, packTeams, partsOf } from '../src/shift/board-fit';
import { inOrder, instantOf, offText, runningOf, shortNames, todayIn, warningsText } from '../src/shift/area-text';
import { draftOf, emptyDraft, moved, patternOf, peopleOf } from '../src/shift/team-draft';
import { AREA_TABS, SHIFT_HREF, applyShift, applyShiftAccess, areaDot, pageSwitchedOff, shiftModuleOn, visibleAreas, visibleTabs, type Can } from '../src/shell/nav';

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
  applyShiftAccess({ enabled: true, tabs: ['now', 'board', 'team'], waiting: '' });
  expect(shiftModuleOn()).toBe(true);
  expect(ids(visibleAreas(true, NONE))).toContain('shift');
  expect(ids(visibleTabs(AREA_TABS.shift, true, NONE))).toEqual(['now', 'board', 'team']);
  applyShiftAccess({ enabled: true, tabs: ['now'], waiting: '' });
  expect(ids(visibleTabs(AREA_TABS.shift, true, NONE))).toEqual(['now']);
  applyShiftAccess({ enabled: true, tabs: [], waiting: '' });
  expect(ids(visibleAreas(true, () => true))).not.toContain('shift');
});

test('a server without the area: the summary alone, by its switch and its permission', () => {
  applyShift(true);
  expect(ids(visibleTabs(AREA_TABS.shift, true, (p) => p === 'reports.shift'))).toEqual(['now']);
  expect(ids(visibleAreas(true, NONE))).not.toContain('shift');
  expect(visibleAreas(true, () => true).find((a) => a.id === 'shift')?.href).toBe(SHIFT_HREF);
});

test('SHIFT-AREA-SWITCH-2850: the switches of the installation say whether a page of the area is on; the menu follows the person', () => {
  const pages = ['#/shift/now', '#/shift/board', '#/shift/team'];
  const off = () => pages.map((h) => pageSwitchedOff(h));
  const menu = () => ids(visibleTabs(AREA_TABS.shift, true, NONE));
  expect(off(), 'a server without the area, and no summary').toEqual([true, true, true]);
  applyShift(true);
  expect(off(), 'a server without the area: the summary alone').toEqual([false, true, true]);
  applyShiftAccess({ enabled: false, tabs: [], waiting: '' });
  expect(off(), 'the area is off, the summary is on').toEqual([false, true, true]);
  applyShift(false);
  expect(off(), 'both are off').toEqual([true, true, true]);
  for (const tabs of [[], ['now'], ['now', 'board', 'team']]) {
    applyShiftAccess({ enabled: true, tabs, waiting: '' });
    expect(off(), `the area is on, tabs: ${tabs.join()}`).toEqual([false, false, false]);
    expect(menu()).toEqual(tabs);
    expect(ids(visibleAreas(true, NONE)).includes('shift')).toBe(tabs.length > 0);
  }
});

test('the area carries a dot while an alert or a swap waits', () => {
  applyShiftAccess({ enabled: true, tabs: ['now'], waiting: '' });
  expect(areaDot('shift')).toBe(false);
  applyShiftAccess({ enabled: true, tabs: ['now'], waiting: 'warn' });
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

test('events: the open ones first, each part from the newest to the oldest', () => {
  const e = (id: string, at: string, state: 'open' | 'done') => ({ id, at, state });
  expect(inOrder([e('a', '2026-12-29T08:15:00Z', 'done'), e('b', '2026-12-28T22:10:00Z', 'open'), e('c', '2026-12-29T11:40:00Z', 'open'), e('d', '2026-12-29T09:00:00Z', 'done')]).map((x) => x.id)).toEqual(['c', 'b', 'd', 'a']);
});

test('a paged list: the first row is the measure, a cut page takes a row off, and a higher box gives it back', () => {
  const row = { gap: 8, first: 60 };
  expect(fitRows({ ...row, height: 200, drawn: 3, whole: 3 }).per).toBe(3);
  // more is drawn than was promised: the list was not measured yet, and nothing is concluded from it
  expect(fitRows({ ...row, height: 130, drawn: 3, whole: 1 }).per).toBe(2);
  const cut = fitRows({ ...row, height: 200, drawn: 3, whole: 2 });
  expect(cut).toEqual({ per: 2, cap: { rows: 2, height: 200 } });
  // the shorter page is whole: the third row does not come back and go again
  expect(fitRows({ ...row, height: 200, drawn: 2, whole: 2 }, cut.cap)).toEqual(cut);
  expect(fitRows({ ...row, height: 160, drawn: 2, whole: 2 }, cut.cap).per).toBe(2);
  // an alert above it was closed
  expect(fitRows({ ...row, height: 540, drawn: 2, whole: 2 }, cut.cap).per).toBe(8);
  expect(fitRows({ ...row, height: 20, drawn: 1, whole: 0 }).per).toBe(1);
});

/** What the screen does with a list on page `page`: draws, measures, and draws again until the count stays. -1: it never stays. */
function settle(rows: number[], box: number, pager: number, page: number, from = 3, cap?: FitCap) {
  const gap = 8;
  let per = from;
  for (let i = 0; i < 100; i++) {
    const count = Math.max(1, Math.ceil(rows.length / per));
    const at = Math.min(page, count);
    const drawn = rows.slice((at - 1) * per, at * per);
    const height = box - (count > 1 ? pager : 0);
    let end = -gap;
    const whole = drawn.filter((h) => (end += gap + h) <= height + 1).length;
    const fit = fitRows({ height, gap, first: drawn[0] ?? 0, drawn: drawn.length, whole }, cap);
    cap = fit.cap;
    if (fit.per === per) return { per, cap, cut: whole < drawn.length && drawn.length > 1 };
    per = fit.per;
  }
  return { per: -1, cap, cut: false };
}
test('rows that differ in height: a short first row and a high one do not call each other back', () => {
  // two shifts of one worker and a night of many: the second page starts with the night, or with a short one
  expect(settle([90, 90, 130], 244, 44, 2)).toMatchObject({ per: 1, cut: false });
});
test('any list settles, on every page, forward and back, and never cuts a row that is not alone', () => {
  let seed = 2820; // mulberry32: the same lists in every run
  const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
  const wrong: string[] = [];
  for (let n = 0; n < 5000; n++) {
    const rows = Array.from({ length: int(1, 12) }, () => int(56, 140));
    const box = int(120, 700);
    let last = settle(rows, box, 44, 1);
    const turns = [...rows.keys()].map((i) => i + 1);
    for (const page of [...turns, ...turns.reverse()]) {
      if (last.per < 1 || last.cut) break;
      last = settle(rows, box, 44, page, last.per, last.cap);
    }
    if (last.per < 1 || last.cut) wrong.push(`${rows.join(',')} in ${box}: ${last.per < 1 ? 'never stays' : 'cut'}`);
  }
  expect(wrong).toEqual([]);
});
