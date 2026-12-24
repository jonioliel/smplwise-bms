import { expect, test } from '@playwright/test';
import { parseRoute } from '../src/router';
import {
  AREA_TABS, NAV_A, SECTION_TABS, SHIFT_HREF, SHIFT_TAB, activeAreaTab, applyShift, areaDot, areaOf, crumbsOf, defaultNavOrder, legacyRedirect, tabGroupOf, areaRowSection, visibleAreas, visibleTabs, type Can,
} from '../src/shell/nav';
import { addressOpen, applyPageLimits, closedLinkCss, type PageLimits } from '../src/shell/page-gate';
import { BAR_AREAS, splitBar } from '../src/shell/phone-bar';
import { DEFAULT_MOBILE_OPTIONS, normalizeMobileOptions } from '../src/shell/phone';
import { pageAreas } from '../src/page-access/model';

// SHIFT-NAV-2820: the shift is an area of its own beside Security; its old address leads there; a phone shows the first areas and "more".
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-nav-2820.spec.ts --workers=1

const ALL: Can = () => true;
const only = (...p: string[]): Can => (perm) => p.includes(perm);
const limit = (open: string[] | null) => applyPageLimits({ open, home: '', recordings: false, views: null, sources_limited: false } satisfies PageLimits);
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

test.afterEach(() => {
  applyShift(false);
  applyPageLimits(null);
});

test('the area stands right after security, by its name, and only while the module is on and the person may read it', () => {
  expect(ids(NAV_A).slice(0, 3)).toEqual(['devices', 'security', 'shifts']);
  expect(NAV_A.find((a) => a.id === 'shifts')?.label).toBe('משמרת');
  expect(defaultNavOrder().slice(0, 3)).toEqual(['devices', 'security', 'shifts']);
  expect(ids(visibleAreas(true, ALL))).not.toContain('shifts');
  applyShift(true);
  expect(visibleAreas(true, ALL).find((a) => a.id === 'shifts')?.href).toBe('#/shifts/now');
  expect(ids(visibleAreas(true, only('video.live')))).not.toContain('shifts');
  expect(ids(visibleAreas(true, only('reports.shift')))).toContain('shifts');
  expect(ids(visibleAreas(false)), 'the static demo has no shift to read').not.toContain('shifts');
});

test('the security area has no shift tab any more, and the new page marks itself', () => {
  applyShift(true);
  expect(ids(SECTION_TABS.live)).not.toContain('shift');
  expect(ids(visibleTabs(AREA_TABS.shifts, true, ALL))[0]).toBe('now');
  const r = parseRoute('#/shifts/now');
  expect([areaOf(r), activeAreaTab(r)]).toEqual(['shifts', 'now']);
  expect(activeAreaTab(parseRoute('#/shifts'))).toBe('now');
  expect(crumbsOf(r)).toEqual(['משמרת', 'עכשיו']);
  expect([areaRowSection('shifts', null), tabGroupOf('shifts')], 'the row follows the tab settings').toEqual(['shifts', 'area']);
});

test('an old link leads to the new place with its query', () => {
  expect(SHIFT_HREF).toBe('#/shifts/now');
  expect(legacyRedirect(parseRoute('#/live/shift'))).toBe('/shifts/now');
  expect(legacyRedirect(parseRoute('#/live/shift?period=previous&handover=h2'))).toBe('/shifts/now?period=previous&handover=h2');
  expect(legacyRedirect(parseRoute('#/shifts/now'))).toBeNull();
  expect(legacyRedirect(parseRoute('#/live/wall'))).toBeNull();
});

test('the page choice of a person holds at both addresses', () => {
  applyShift(true);
  limit(['#/live/wall']);
  expect([addressOpen('#/shifts/now'), addressOpen('#/live/shift'), addressOpen('#/shifts')]).toEqual([false, false, false]);
  expect(ids(visibleAreas(true, ALL))).not.toContain('shifts');
  expect(closedLinkCss()).toContain("a[href='#/shifts/now']");
  limit(['#/shifts/now']);
  expect([addressOpen('#/shifts/now'), addressOpen('#/live/shift'), addressOpen('#/shifts'), addressOpen('#/live/wall')]).toEqual([true, true, true, false]);
  expect(ids(visibleAreas(true, ALL))).toEqual(['shifts']);
  const area = pageAreas().find((a) => a.id === 'shifts');
  expect(area?.groups.flatMap((g) => g.pages.map((p) => [p.href, p.also]))).toEqual([['#/shifts/now', ['#/live/shift']]]);
});

test('a handover that waits is a dot on the area and on its tab', () => {
  applyShift(true, true);
  expect([areaDot('shifts'), areaDot('security'), SHIFT_TAB.dot]).toEqual([true, false, 'warn']);
  applyShift(true, false);
  expect(areaDot('shifts')).toBe(false);
});

test('the phone bar: the first areas and the rest behind "more"; one row when the setting says so', () => {
  const n = (k: number) => Array.from({ length: k }, (_, i) => ({ id: `a${i}` }));
  expect(BAR_AREAS).toBe(5);
  expect(splitBar(n(5), false).more).toEqual([]);
  expect(splitBar(n(6), false), 'a "more" for one area would take the place of that area').toEqual({ bar: n(6), more: [] });
  const s = splitBar(n(8), false);
  expect([ids(s.bar), ids(s.more)]).toEqual([['a0', 'a1', 'a2', 'a3', 'a4'], ['a5', 'a6', 'a7']]);
  expect(splitBar(n(9), true)).toEqual({ bar: n(9), more: [] });
});

test('the setting is off by default and a stored value from before it reads as off', () => {
  expect(DEFAULT_MOBILE_OPTIONS.menu_one_row).toBe(false);
  expect(normalizeMobileOptions({ hide_structure: false })).toMatchObject({ hide_structure: false, menu_one_row: false });
  expect(normalizeMobileOptions({ menu_one_row: true }).menu_one_row).toBe(true);
});
