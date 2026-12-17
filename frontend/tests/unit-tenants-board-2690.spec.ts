import { test, expect } from '@playwright/test';
import type { RouteState } from '../src/router';
import {
  AREA_TABS, HIDDEN_HREFS, NOTICES_AREA, NOTICES_HREF, TAB_PERMISSIONS, activeAreaTab, applyNoticesHidden, areaOf, crumbsOf, legacyRedirect, visibleTabs,
  withNoticesArea, type AreaEntry, type Can,
} from '../src/shell/nav';
import {
  TENANTS_BOARD_HREF, TENANTS_TABS, applyTenants, tenantsBoardRedirect, tenantsHref, tenantsKindFor, tenantsSectionOf, tenantsWordFor,
} from '../src/tenants/shell';
import { TENANTS_TEXT_KEYS, tenantsWord } from '../src/i18n/tenants';
import { en as TENANTS_EN } from '../src/i18n/lang/en/i18n/tenants';
import { installLangPack } from '../src/i18n/lang-packs';

// TENANTS-BOARD-2690: the notice board as the last tab of Tenant Relations - its address inside the category (#/tenants/board) while the
// module is on, the board's own address (#/devices/notices) while it is off, each one redirecting to the other so every saved link and
// every push still opens the board; the tab follows the board's own switch and needs no permission (as today); a notices-only user
// gets the category with the board alone. The site kind's vocabulary: residential / commercial / mixed, resident(s) included, one reader
// of the kind for the shell and the screens. Node only; synthetic permissions.

const route = (path: string, query = ''): RouteState => {
  const segments = path.split('/').filter(Boolean);
  return { path, segments, params: new URLSearchParams(query), mode: (segments[0] ?? null) as RouteState['mode'] };
};
const holder = (...perms: string[]): Can => (p) => perms.includes(p);
const RAIL: AreaEntry[] = [
  { id: 'security', icon: 'camera', label: 'security', href: '#/live' },
  { id: 'multimedia', icon: 'screen', label: 'multimedia', href: '#/multimedia' },
  { id: 'system', icon: 'system', label: 'system', href: '#/system' },
];
const ready = { api: true, ready: true, can: holder(), settings: true };
const loading = { api: true, ready: false, can: holder(), settings: false };

test.beforeAll(() => installLangPack('en', { 'i18n/tenants': { en: TENANTS_EN } })); // the English words in Node (the browser fetches the pack)

test.afterEach(() => {
  applyTenants(false);
  applyNoticesHidden(false);
});

test('module off: the board keeps its own address and rail entry; a tab address left from an earlier visit opens the board', () => {
  applyTenants(false);
  applyNoticesHidden(true);
  expect(legacyRedirect(route('devices/notices'), ready)).toBeNull();
  expect(areaOf(route('devices/notices'))).toBe('notices');
  expect(withNoticesArea(RAIL, undefined, true, holder())[2]).toBe(NOTICES_AREA);
  // #/tenants/board saved while the module was on: the board's own page once the session is known (not while it loads)
  expect(legacyRedirect(route('tenants/board'), ready)).toBe('/devices/notices');
  expect(legacyRedirect(route('tenants/board', 'x=1'), ready)).toBe('/devices/notices?x=1');
  expect(legacyRedirect(route('tenants/board'), loading)).toBeNull();
  expect(tenantsBoardRedirect(route('tenants/residents'), true)).toBeNull();
});

test('module on: the board is the category tab #/tenants/board and the old address redirects to it, query kept', () => {
  applyNoticesHidden(true);
  applyTenants(true, 'residential');
  expect(TENANTS_BOARD_HREF).toBe('#/tenants/board');
  expect(tenantsHref('board')).toBe(TENANTS_BOARD_HREF);
  expect(TENANTS_TABS.at(-1)?.id).toBe('board');
  expect(TENANTS_TABS.at(-1)?.href).toBe(TENANTS_BOARD_HREF);
  expect(legacyRedirect(route('devices/notices'), ready)).toBe('/tenants/board');
  expect(legacyRedirect(route('devices/notices', 'n=7'), loading)).toBe('/tenants/board?n=7'); // on is known only from a session
  expect(legacyRedirect(route('tenants/board'), ready)).toBeNull();
  expect(tenantsSectionOf(['tenants', 'board'])).toBe('board');
  expect(tenantsSectionOf(['devices', 'notices'])).toBe('board');
  const r = route('tenants/board');
  expect(areaOf(r)).toBe('tenants');
  expect(activeAreaTab(r)).toBe('board');
  expect(crumbsOf(r)).toEqual(['קשרי דיירים', 'לוח הודעות']);
  // the other addresses are not touched
  expect(legacyRedirect(route('devices/building'), ready)).toBeNull();
  expect(legacyRedirect(route('system/notices'), ready)).toBeNull();
});

test('module on: a notices-only user gets the category with the board alone; the board needs no permission, as today', () => {
  applyNoticesHidden(true);
  applyTenants(true);
  const list = withNoticesArea(RAIL, undefined, true, holder('notices.view'));
  expect(list.map((a) => a.id)).toEqual(['security', 'multimedia', 'tenants', 'system']);
  expect(list[2].href).toBe(TENANTS_BOARD_HREF);
  expect(visibleTabs(TENANTS_TABS, true, holder('notices.view')).map((t) => t.id)).toEqual(['board']);
  expect(visibleTabs(TENANTS_TABS, true, holder()).map((t) => t.id)).toEqual(['board']);
  expect(TAB_PERMISSIONS[TENANTS_BOARD_HREF]).toBeUndefined();
  expect(TAB_PERMISSIONS[NOTICES_HREF]).toBeUndefined();
});

test('the board tab follows the notice board switch, the same way the rail entry does', () => {
  applyTenants(true);
  applyNoticesHidden(false);
  expect(HIDDEN_HREFS.has(TENANTS_BOARD_HREF)).toBe(true);
  expect(visibleTabs(TENANTS_TABS, true, holder('tenants.view')).map((t) => t.id)).toEqual(['residents']);
  expect(withNoticesArea(RAIL, undefined, true, holder())).toEqual(RAIL); // nothing offered: no entry
  applyNoticesHidden(true);
  expect(HIDDEN_HREFS.has(TENANTS_BOARD_HREF)).toBe(false);
  expect(visibleTabs(TENANTS_TABS, true, holder('tenants.view')).map((t) => t.id)).toEqual(['residents', 'board']);
});

test('the vocabulary: commercial and mixed words for the module, the tabs and resident / residents, in Hebrew and English', () => {
  expect(tenantsWord('area', 'commercial', 'he')).toBe('פרסום');
  expect(tenantsWord('area', 'mixed', 'he')).toBe('קשרי דיירים');
  expect(tenantsWord('residents', 'mixed', 'he')).toBe('דיירים ועסקים');
  expect(tenantsWord('residents', 'mixed', 'en')).toBe('Residents and businesses');
  expect(tenantsWord('messages', 'mixed', 'he')).toBe('הודעות לדיירים ולעסקים');
  expect(tenantsWord('unit', 'mixed', 'he')).toBe('יחידה');
  expect(tenantsWord('resident', 'mixed', 'he')).toBe('דייר'); // no mixed word: the residential one
  expect(tenantsWord('residentsCount', 'commercial', 'he', { n: 3 })).toBe('3 עסקים');
  expect(tenantsWord('residentsCount', 'residential', 'en', { n: 2 })).toBe('2 residents');
  expect(tenantsWord('noResidents', 'commercial', 'en')).toBe('No businesses');
  expect(tenantsWord('formerResident', 'commercial', 'he')).toBe('עסק לשעבר');
  expect(tenantsWord('committeeMember', 'commercial', 'he')).toBe('חבר נציגות');
  for (const w of ['resident', 'residents', 'residentsCount', 'noResidents', 'currentResidents', 'formerResident', 'formerResidents', 'residentCard',
    'newResidentCard', 'residentsApp', 'committeeMember'] as const) {
    expect(tenantsWord(w, 'residential', 'he')).not.toBe(tenantsWord(w, 'commercial', 'he'));
    expect(tenantsWord(w, 'residential', 'en')).not.toBe(tenantsWord(w, 'commercial', 'en'));
  }
  // every key has its English; a mixed word only next to its residential and commercial words
  expect(TENANTS_TEXT_KEYS.filter((k) => !(k in TENANTS_EN))).toEqual([]);
  for (const k of TENANTS_TEXT_KEYS.filter((x) => x.endsWith('.m'))) expect(TENANTS_TEXT_KEYS).toEqual(expect.arrayContaining([`${k.slice(0, -2)}.r`, `${k.slice(0, -2)}.c`]));
});

test('one reader of the site kind: a building screen passes the building kind the server sent, everything else reads the session', () => {
  applyTenants(true, 'commercial');
  expect(tenantsKindFor()).toBe('commercial');
  expect(tenantsKindFor(undefined)).toBe('commercial');
  expect(tenantsKindFor('mixed')).toBe('mixed');
  expect(tenantsKindFor('residential')).toBe('residential');
  expect(tenantsKindFor('castle')).toBe('commercial');
  expect(tenantsWordFor('unit')).toBe('יחידה');
  expect(tenantsWordFor('unit', 'residential')).toBe('דירה');
  expect(tenantsWordFor('residentsCount', 'mixed', { n: 5 })).toBe('דיירים ועסקים: 5'); // RELEASE-2690-TRAIN: one count of both reads as a total (count forms)
  // the rail and the tabs follow the session's kind
  expect(TENANTS_TABS.find((t) => t.id === 'residents')?.label).toBe('עסקים');
  applyTenants(true, 'mixed');
  expect(TENANTS_TABS.find((t) => t.id === 'residents')?.label).toBe('דיירים ועסקים');
  expect(AREA_TABS.tenants.find((t) => t.id === 'board')?.href).toBe(TENANTS_BOARD_HREF);
});
