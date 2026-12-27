import { expect, test } from '@playwright/test';
import { parseRoute } from '../src/router';
import {
  AREA_TABS, NAV_A, applyTabsConfig, normalizeTabsConfig, withShiftArea, SECTION_TABS, SHIFT_HREF, SHIFT_TAB, activeAreaTab, applyShift, areaDot, areaOf, crumbsOf, defaultNavOrder, legacyRedirect, tabGroupOf, areaRowSection, visibleAreas, visibleTabs, type Can,
} from '../src/shell/nav';
import { navSh } from '../src/i18n/nav-labels';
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
  applyTabsConfig(null);
  applyPageLimits(null);
});

test('the area stands right after security, by its name, and only while the module is on and the person may read it', () => {
  expect(ids(NAV_A).slice(0, 3)).toEqual(['devices', 'security', 'shift']);
  expect(NAV_A.find((a) => a.id === 'shift')?.label).toBe('משמרת');
  expect(defaultNavOrder().slice(0, 3)).toEqual(['devices', 'security', 'shift']);
  expect(ids(visibleAreas(true, ALL))).not.toContain('shift');
  applyShift(true);
  expect(visibleAreas(true, ALL).find((a) => a.id === 'shift')?.href).toBe('#/shift/now');
  expect(ids(visibleAreas(true, only('video.live')))).not.toContain('shift');
  expect(ids(visibleAreas(true, only('reports.shift')))).toContain('shift');
  expect(ids(visibleAreas(false)), 'the static demo has no shift to read').not.toContain('shift');
});

test('the security area has no shift tab any more, and the new page marks itself', () => {
  applyShift(true);
  expect(ids(SECTION_TABS.live)).not.toContain('shift');
  expect(ids(visibleTabs(AREA_TABS.shift, true, ALL))[0]).toBe('now');
  const r = parseRoute('#/shift/now');
  expect([areaOf(r), activeAreaTab(r)]).toEqual(['shift', 'now']);
  expect(activeAreaTab(parseRoute('#/shift'))).toBe('now');
  expect(crumbsOf(r)).toEqual(['משמרת', 'עכשיו']);
  expect([areaRowSection('shift', null), tabGroupOf('shift')], 'the row follows the tab settings').toEqual(['shift', 'area']);
});

test('an old link leads to the new place with its query', () => {
  expect(SHIFT_HREF).toBe('#/shift/now');
  expect(legacyRedirect(parseRoute('#/live/shift'))).toBe('/shift/now');
  expect(legacyRedirect(parseRoute('#/live/shift?period=previous&handover=h2'))).toBe('/shift/now?period=previous&handover=h2');
  expect(legacyRedirect(parseRoute('#/shift/now'))).toBeNull();
  expect(legacyRedirect(parseRoute('#/live/wall'))).toBeNull();
});

test('the page choice of a person holds at both addresses', () => {
  applyShift(true);
  limit(['#/live/wall']);
  expect([addressOpen('#/shift/now'), addressOpen('#/live/shift'), addressOpen('#/shift')]).toEqual([false, false, false]);
  expect(ids(visibleAreas(true, ALL))).not.toContain('shift');
  expect(closedLinkCss()).toContain("a[href='#/shift/now']");
  limit(['#/shift/now']);
  expect([addressOpen('#/shift/now'), addressOpen('#/live/shift'), addressOpen('#/shift'), addressOpen('#/live/wall')]).toEqual([true, true, true, false]);
  expect(ids(visibleAreas(true, ALL))).toEqual(['shift']);
  const area = pageAreas().find((a) => a.id === 'shift');
  expect(area?.groups.flatMap((g) => g.pages.map((p) => [p.href, p.also]))).toEqual([['#/shift/now', ['#/live/shift']], ['#/shift/board', []], ['#/shift/team', []]]);
});

test('a handover that waits is a dot on the area and on its tab', () => {
  applyShift(true, true);
  expect([areaDot('shift'), areaDot('security'), SHIFT_TAB.dot]).toEqual([true, false, 'warn']);
  applyShift(true, false);
  expect(areaDot('shift')).toBe(false);
});

test('an order of the areas from before 2.82 gets the shift beside security, not last', () => {
  expect(withShiftArea(['wiskey', 'security', 'devices'])).toEqual(['wiskey', 'security', 'shift', 'devices']);
  expect(withShiftArea(['shift', 'security']), 'an order that names it is the person\'s own').toEqual(['shift', 'security']);
  expect(withShiftArea(['wiskey', 'devices']), 'without security there is no place to put it').toEqual(['wiskey', 'devices']);
  applyTabsConfig({ 'ui.tabs': { areas: { order: ['wiskey', 'security', 'devices'], hidden: [] } } });
  expect(defaultNavOrder().slice(0, 4)).toEqual(['wiskey', 'security', 'shift', 'devices']);
});

test('a shift tab that was hidden in the live pages hides the area, and the old entry is gone', () => {
  applyShift(true);
  const old = { 'security.live': { order: ['wall', 'shift', 'cameras'], hidden: ['shift', 'cameras'] } };
  expect(normalizeTabsConfig(old)).toEqual({ 'security.live': { order: ['wall', 'cameras'], hidden: ['cameras'] }, areas: { order: [], hidden: ['shift'] } });
  expect(normalizeTabsConfig({ 'security.live': { order: [], hidden: ['shift'] }, areas: { order: [], hidden: ['explore'] } })).toEqual({ areas: { order: [], hidden: ['explore', 'shift'] } });
  expect(normalizeTabsConfig(normalizeTabsConfig(old)), 'twice is once').toEqual(normalizeTabsConfig(old));
  applyTabsConfig({ 'ui.tabs': old });
  expect(ids(visibleAreas(true, ALL))).not.toContain('shift');
  applyTabsConfig({ 'ui.tabs': { 'security.live': { order: [], hidden: ['cameras'] } } });
  expect(ids(visibleAreas(true, ALL)), 'the administrator showed it again').toContain('shift');
});

test('the settings of the shift that were hidden in the security settings stay hidden in their new place', () => {
  const old = { 'system.security': { order: ['shift', 'nvr'], hidden: ['shift', 'public'] }, system: { order: ['general', 'access'], hidden: ['audit'] } };
  const now = { 'system.security': { order: ['nvr'], hidden: ['public'] }, system: { order: ['general', 'access'], hidden: ['audit', 'shift'] } };
  expect(normalizeTabsConfig(old)).toEqual(now);
  expect(normalizeTabsConfig(normalizeTabsConfig(old)), 'twice is once').toEqual(now);
  expect(normalizeTabsConfig({ 'system.security': { order: [], hidden: ['shift'] } })).toEqual({ system: { order: [], hidden: ['shift'] } });
  // only its place in the order was kept there: nothing is hidden
  expect(normalizeTabsConfig({ 'system.security': { order: ['shift', 'nvr'], hidden: [] } })).toEqual({ 'system.security': { order: ['nvr'], hidden: [] } });
  applyTabsConfig({ 'ui.tabs': old });
  expect(ids(visibleTabs(AREA_TABS.system, true, ALL))).not.toContain('shift');
  applyTabsConfig({ 'ui.tabs': { system: { order: [], hidden: ['audit'] } } });
  expect(ids(visibleTabs(AREA_TABS.system, true, ALL)), 'the administrator showed it again').toContain('shift');
});

test('the name of the area and of its pages has the four languages of the navigation (Arabic and Russian: an initial translation)', () => {
  expect((['he', 'en', 'ar', 'ru'] as const).map((l) => navSh('area', undefined, l))).toEqual(['משמרת', 'Shift', 'الوردية', 'Смена']);
  for (const l of ['ar', 'ru'] as const) for (const k of ['area', 'now', 'board', 'team'] as const) expect(navSh(k, undefined, l), `${l} ${k}`).not.toMatch(/[\u0590-\u05ff]/);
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

test('SHIFT-SCREENS-2820: the settings of the shift left security; the old address leads there and an old closure still closes it', () => {
  expect(legacyRedirect(parseRoute('#/system/security/shift'))).toBe('/system/shift');
  expect(legacyRedirect(parseRoute('#/system/security/shift?pane=area'))).toBe('/system/shift?pane=area');
  expect(legacyRedirect(parseRoute('#/system/security/nvr'))).toBeNull();
  // a stored choice names the page by the address of before 2.82: that name stays, and stands for the new address
  const page = pageAreas().flatMap((a) => a.groups).flatMap((g) => g.pages.map((p) => ({ ...p, group: g.id }))).find((p) => p.href === '#/system/security/shift');
  expect(page).toMatchObject({ label: 'משמרת', also: ['#/system/shift'], group: 'set-people' });
  try {
    applyPageLimits({ open: ['#/system/diagnostics', '#/system/security/nvr'], home: '', recordings: true, views: null, sources_limited: false } as unknown as Parameters<typeof applyPageLimits>[0]);
    expect([addressOpen('#/system/shift'), addressOpen('#/system/security/shift')]).toEqual([false, false]);
    applyPageLimits({ open: ['#/system/security/shift'], home: '', recordings: true, views: null, sources_limited: false } as unknown as Parameters<typeof applyPageLimits>[0]);
    expect([addressOpen('#/system/shift'), addressOpen('#/system/security/shift'), addressOpen('#/system/security/nvr')]).toEqual([true, true, false]);
  } finally {
    applyPageLimits(null);
  }
});
