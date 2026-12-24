import { test, expect } from '@playwright/test';
import type { RouteState } from '../src/router';
import { AREA_TABS, NOTICES_AREA, NOTICES_HREF, TAB_PERMISSIONS, TENANTS_AREA, activeAreaTab, applyNoticesHidden, areaOf, visibleTabs, withNoticesArea, type AreaEntry, type Can } from '../src/shell/nav';
import {
  TENANTS_BOARD_HREF, TENANTS_SCREENS, TENANTS_SECTIONS, TENANTS_SETTINGS_HREF, TENANTS_SETTINGS_NEED, TENANTS_TABS, TENANTS_TAB_PERMISSIONS, applyTenants, onTenants,
  tenantsAreaLabel, tenantsHref, tenantsKind, tenantsModuleOn, tenantsSectionOf,
} from '../src/tenants/shell';
import { TENANTS_TEXT_KEYS, tenantsKindOf, tenantsWord } from '../src/i18n/tenants';
import { en as TENANTS_EN } from '../src/i18n/lang/en/i18n/tenants';
import { en as SCREENS_EN } from '../src/i18n/lang/en/i18n/tenants-screens';
import { FLOORS_PER_PAGE, NAMES_PER_REASON, SETTING_GROUPS, floorsPage, groupOf, intValid, namesOf } from '../src/tenants/logic';
import type { TenantFloor } from '../src/api/tenants';

// TENANTS-CORE-2690: the category shell of Tenant Relations - the rail entry that replaces the notice board's while the module is on
// (and nothing at all while it is off), its tabs and their permissions, the site kind's vocabulary, the route helpers and the pure
// logic of the core's two screens. Node only; synthetic permissions and buildings.

const route = (path: string): RouteState => {
  const segments = path.split('/').filter(Boolean);
  return { path, segments, params: new URLSearchParams(), mode: (segments[0] ?? null) as RouteState['mode'] };
};
const holder = (...perms: string[]): Can => (p) => perms.includes(p);
const RAIL: AreaEntry[] = [
  { id: 'security', icon: 'camera', label: 'security', href: '#/live' },
  { id: 'multimedia', icon: 'screen', label: 'multimedia', href: '#/multimedia' },
  { id: 'system', icon: 'system', label: 'system', href: '#/system' },
];
const ids = (list: AreaEntry[]) => list.map((a) => a.id);

test.afterEach(() => {
  applyTenants(false);
  applyNoticesHidden(false);
});

test('module off: the rail is exactly as before - the notice board keeps its own entry after multimedia, no category', () => {
  applyTenants(false);
  applyNoticesHidden(false);
  expect(withNoticesArea(RAIL, undefined, true, holder('tenants.view'))).toEqual(RAIL);
  applyNoticesHidden(true);
  const list = withNoticesArea(RAIL, undefined, true, holder('tenants.view'));
  expect(ids(list)).toEqual(['security', 'multimedia', 'notices', 'system']);
  expect(list[2]).toBe(NOTICES_AREA);
  expect(areaOf(route('devices/notices'))).toBe('notices');
});

test('module on: the category replaces the notice board entry and opens on the first tab this user is offered', () => {
  applyNoticesHidden(true);
  applyTenants(true, 'residential');
  const list = withNoticesArea(RAIL, undefined, true, holder('tenants.view', 'tenants.messages.send'));
  expect(ids(list)).toEqual(['security', 'multimedia', 'tenants', 'system']);
  expect(list[2].label).toBe('קשרי דיירים');
  expect(list[2].icon).toBe(TENANTS_AREA.icon);
  // RELEASE-2690-TRAIN: row MSG gives messages its screen, so a sender opens on messages; a reader without sending on the residents
  expect(list[2].href).toBe('#/tenants/messages');
  expect(withNoticesArea(RAIL, undefined, true, holder('tenants.view'))[2].href).toBe('#/tenants/residents');
});

test('module on: a notice-board-only user sees the board alone; nothing offered (board off too) means no entry', () => {
  applyNoticesHidden(true);
  applyTenants(true);
  const board = withNoticesArea(RAIL, undefined, true, holder());
  expect(ids(board)).toEqual(['security', 'multimedia', 'tenants', 'system']);
  expect(board[2].href).toBe(TENANTS_BOARD_HREF); // TENANTS-BOARD-2690: the board tab's address inside the category
  applyNoticesHidden(false);
  expect(withNoticesArea(RAIL, undefined, true, holder())).toEqual(RAIL);
});

test('the tabs: change-request order, only sections with a screen, the board last; the permissions of each', () => {
  expect(TENANTS_SECTIONS.map((s) => s.id)).toEqual(['messages', 'documents', 'residents', 'structure', 'inquiries', 'payments', 'privacy', 'committee', 'board']); // + STRUCT, + PRIVACY, + COMMITTEE-SCREEN-2740
  // RELEASE-2690-TRAIN: the screens of every row on the train (STRUCT, RESIDENTS, MSG, INBOX, PAY); the tabs keep the change request's order
  expect(Object.keys(TENANTS_SCREENS)).toEqual(['residents', 'structure', 'messages', 'documents', 'inquiries', 'payments', 'privacy', 'committee']); // TENANTS-PRIVACY-2690: + privacy; TENANTS-COMMITTEE-SCREEN-2740: + committee
  expect(TENANTS_TABS.map((t) => t.id)).toEqual(['messages', 'documents', 'residents', 'structure', 'inquiries', 'payments', 'privacy', 'committee', 'board']);
  expect(TENANTS_TABS.map((t) => t.href)).toEqual(['#/tenants/messages', '#/tenants/documents', '#/tenants/residents', '#/tenants/structure', '#/tenants/inquiries',
    '#/tenants/payments', '#/tenants/privacy', '#/tenants/committee', TENANTS_BOARD_HREF]);
  expect(TENANTS_BOARD_HREF).toBe('#/tenants/board'); // TENANTS-BOARD-2690: NOTICES_HREF redirects to it while the module is on
  expect(NOTICES_HREF).toBe('#/devices/notices');
  expect(TENANTS_TAB_PERMISSIONS).toEqual({
    '#/tenants/messages': ['tenants.messages.send', 'tenants.receipts'],
    '#/tenants/documents': ['tenants.messages.send', 'tenants.receipts'], // DOCUMENTS-OFFICE-2820
    '#/tenants/residents': ['tenants.view'],
    '#/tenants/structure': ['tenants.structure', 'tenants.payments.manage'],
    '#/tenants/inquiries': ['tenants.inbox', 'tenants.inbox.committee'],
    '#/tenants/payments': ['tenants.payments.view', 'tenants.payments.manage', 'tenants.committee'],
    '#/tenants/privacy': ['tenants.manage'], // TENANTS-PRIVACY-2690: the management of the building
    '#/tenants/committee': ['tenants.committee.manage', 'tenants.committee.expose', 'tenants.committee.approve'], // TENANTS-COMMITTEE-SCREEN-2740
  });
  for (const [href, need] of Object.entries(TENANTS_TAB_PERMISSIONS)) expect(TAB_PERMISSIONS[href]).toEqual(need);
  expect(TAB_PERMISSIONS[TENANTS_BOARD_HREF]).toBeUndefined(); // the board as today: every signed-in user
  expect(tenantsHref('payments')).toBe('#/tenants/payments');
  applyNoticesHidden(true);
  applyTenants(true);
  expect(visibleTabs(TENANTS_TABS, true, holder('tenants.view')).map((t) => t.id)).toEqual(['residents', 'board']);
  // RELEASE-2690-TRAIN: row INBOX gives the inquiries their screen; each tab still needs its own permission
  expect(visibleTabs(TENANTS_TABS, true, holder('tenants.inbox')).map((t) => t.id)).toEqual(['inquiries', 'board']);
  expect(visibleTabs(TENANTS_TABS, true, holder('tenants.payments.view')).map((t) => t.id)).toEqual(['payments', 'board']);
  expect(visibleTabs(TENANTS_TABS, true, holder()).map((t) => t.id)).toEqual(['board']);
});

test('the settings tab: the management or the system administrator, with a backend only, labelled by the site kind', () => {
  const tab = AREA_TABS.system.find((t) => t.href === TENANTS_SETTINGS_HREF);
  expect(tab?.id).toBe('tenants');
  expect(TAB_PERMISSIONS[TENANTS_SETTINGS_HREF]).toEqual([...TENANTS_SETTINGS_NEED]);
  expect(TENANTS_SETTINGS_NEED).toEqual(['tenants.configure', 'system.configure']);
  const offered = (api: boolean, can: Can) => visibleTabs(AREA_TABS.system, api, can).some((t) => t.href === TENANTS_SETTINGS_HREF);
  expect(offered(true, holder('tenants.configure'))).toBe(true);
  expect(offered(true, holder('system.configure'))).toBe(true);
  expect(offered(true, holder('tenants.view', 'tenants.committee'))).toBe(false);
  expect(offered(false, holder('system.configure'))).toBe(false); // the static demo has no backend
  applyTenants(false, 'commercial');
  expect(tab?.label).toBe('פרסום'); // shown while the module is off too: this is where it is turned on
});

test('the switch: listeners hear a change only; the kind reads residential unless commercial or mixed', () => {
  let heard = 0;
  const stop = onTenants(() => heard++);
  expect(applyTenants(true, 'commercial')).toBe(true);
  expect(applyTenants(true, 'commercial')).toBe(false);
  expect(tenantsModuleOn()).toBe(true);
  expect(tenantsKind()).toBe('commercial');
  expect(applyTenants(true, 'bogus')).toBe(true);
  expect(tenantsKind()).toBe('residential');
  stop();
  applyTenants(false);
  expect(heard).toBe(2);
  expect(tenantsKindOf('mixed')).toBe('mixed');
  expect(tenantsKindOf(undefined)).toBe('residential');
});

test('the vocabulary hook: residential and mixed read the residential words, commercial its own', () => {
  expect(tenantsWord('area', 'residential', 'he')).toBe('קשרי דיירים');
  expect(tenantsWord('area', 'mixed', 'he')).toBe('קשרי דיירים');
  expect(tenantsWord('area', 'commercial', 'he')).toBe('פרסום');
  expect(tenantsWord('residents', 'commercial', 'he')).toBe('עסקים');
  expect(tenantsWord('unit', 'residential', 'he')).toBe('דירה');
  expect(tenantsWord('board', 'residential', 'he')).toBe('לוח הודעות');
  expect(tenantsAreaLabel('commercial')).toBe('פרסום');
  // every word has its English, and each word has both columns
  expect(TENANTS_TEXT_KEYS.filter((k) => !(k in TENANTS_EN))).toEqual([]);
  const words = new Set(TENANTS_TEXT_KEYS.map((k) => k.slice(0, -2)));
  for (const w of words) expect(TENANTS_TEXT_KEYS).toEqual(expect.arrayContaining([`${w}.r`, `${w}.c`]));
  expect(Object.keys(SCREENS_EN).length).toBeGreaterThan(150);
});

test('the routes: the category, its sections and the board tab', () => {
  applyTenants(true);
  expect(areaOf(route('tenants/residents'))).toBe('tenants');
  expect(activeAreaTab(route('tenants/residents'))).toBe('residents');
  expect(areaOf(route('devices/notices'))).toBe('tenants');
  expect(activeAreaTab(route('devices/notices'))).toBe('board');
  expect(tenantsSectionOf(['tenants', 'payments'])).toBe('payments');
  expect(tenantsSectionOf(['tenants', 'board'])).toBe('board'); // TENANTS-BOARD-2690: the board tab's address inside the category
  expect(tenantsSectionOf(['tenants', 'nope'])).toBeNull();
  expect(tenantsSectionOf(['tenants'])).toBeNull();
  expect(tenantsSectionOf(['devices', 'notices'])).toBe('board');
  expect(tenantsSectionOf(['devices', 'building'])).toBeNull();
});

test('the building picture pages its floors from the roof down', () => {
  const floors: TenantFloor[] = Array.from({ length: 23 }, (_, i) => ({ id: `f${i}`, name: String(i), level: i, units: [] }));
  const top = floorsPage(floors, 0);
  expect(top.pages).toBe(3);
  expect(top.rows.length).toBe(FLOORS_PER_PAGE);
  expect(top.rows[0].id).toBe('f22');
  const last = floorsPage(floors, 9);
  expect(last.page).toBe(2);
  expect(last.rows.map((f) => f.id)).toEqual(['f2', 'f1', 'f0']);
  expect(floorsPage([], 0)).toEqual({ rows: [], page: 0, pages: 1 });
});

test('the settings page: every key in a group, numbers checked against the range (0 where it means off)', () => {
  expect(SETTING_GROUPS).toEqual(['general', 'types', 'pairing', 'messages', 'payments', 'committee', 'privacy', 'app', 'page', 'gate']);
  expect(groupOf('gate.request_ms')).toBe('gate'); // TENANTS-ANSWERS-A-2690
  expect(groupOf('page.name')).toBe('page');
  expect(groupOf('invite.resend')).toBe('page');
  expect(groupOf('site.kind')).toBe('general');
  expect(groupOf('structure.merge_duplicates')).toBe('general');
  expect(groupOf('messages.preview_names')).toBe('messages'); // TENANTS-ANSWERS-B-2690 Q47
  expect(groupOf('inquiries.photo')).toBe('messages');
  expect(groupOf('retention.floor_days')).toBe('privacy');
  expect(groupOf('phase1b.door')).toBe('app');
  expect(intValid({ min: 1, max: 20, zero_ok: false }, '4')).toBe(true);
  expect(intValid({ min: 1, max: 20, zero_ok: false }, '0')).toBe(false);
  expect(intValid({ min: 1, max: 20, zero_ok: false }, '21')).toBe(false);
  expect(intValid({ min: 30, max: 730, zero_ok: true }, '0')).toBe(true);
  expect(intValid({ min: 30, max: 730, zero_ok: true }, '29')).toBe(false);
  expect(intValid({ min: 1, max: 20, zero_ok: false }, '2.5')).toBe(false);
  expect(intValid({ min: 1, max: 20, zero_ok: false }, '')).toBe(false);
});

// TENANTS-ANSWERS-B-2690 Q47: the names of who will not get the message, in the pre-send screen (only while the setting is on)
test('the pre-send names: the first few of each reason and "and N more"; a group without people is counts only', () => {
  const people = ['א', 'ב', 'ג', 'ד', 'ה'].map((n, i) => ({ name: `דייר ${n}`, unit: String(i + 1) }));
  const out = namesOf([{ reason: 'no_phone', n: 5, people }, { reason: 'no_consent', n: 2 }, { reason: 'whatsapp_off', n: 0, people: [] },
    { reason: 'marketing_consent', n: 2, people: [{ name: '', unit: '9' }, { name: 'דייר ו', unit: '8' }] }]);
  expect(NAMES_PER_REASON).toBe(3);
  expect(out).toEqual([
    { reason: 'no_phone', n: 5, names: people.slice(0, 3), more: 2 },
    { reason: 'no_consent', n: 2, names: [], more: 2 },
    { reason: 'marketing_consent', n: 2, names: [{ name: 'דייר ו', unit: '8' }], more: 1 }, // a purged card's empty name is counted, not shown
  ]);
  // UNIT-TYPES-2780: the unit's name stays with the person - the line names the unit, not its bare number
  const unit_name = { he: 'חדר 7', en: 'Room 7', ar: 'חדר 7', ru: 'חדר 7' };
  expect(namesOf([{ reason: 'no_phone', n: 1, people: [{ name: 'דייר ז', unit: '7', unit_name }] }])[0].names).toEqual([{ name: 'דייר ז', unit: '7', unit_name }]);
});
