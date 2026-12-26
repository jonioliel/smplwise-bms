/**
 * PAGE-ACCESS-2770: the page tree and the access rule behind the "page access" screen. Pure logic, no element:
 * tests/unit-page-access-2770.spec.ts pins it. The server keeps the same list in page_catalogue.json (a unit test compares the two).
 *
 * The tree is DERIVED from the navigation itself (shell/nav.ts and the settings index), never written by hand: a tab added to one of
 * those arrays appears here by itself. Only the pages that have an address and no tab (the home interface, casting, two settings pages)
 * are named in this file.
 *
 * The rule: the choice of pages only narrows. A page opens when the mode opens it AND the user holds its permission. "Ticked" always
 * means "open to the user", in every mode; the modes differ in what happens to a page nobody decided about (a new page: closed in
 * `only`, open in `except`).
 */
import type { IconName } from '../components/sw-icon';
import type { TabItem } from '../components/sw-tabs';
import {
  AREA_TABS, AUTOMATIONS_HREF, CALENDARS_HREF, DOOR_WINDOWS_HREF, INFRA_ELECTRICITY_PAGES, INFRA_GENERATOR_PAGES, INFRA_TABS,
  INFRA_WATER_PAGES, NAV_A, NOTICES_AREA, NOTICES_HREF, SCHEDULES_HREF, SECTION_TABS, SECURITY_SECTIONS, SECURITY_SETTINGS_TABS, SHIFT_HREF, SHIFT_SETTINGS_HREF, SHIFT_SETTINGS_PAGE, TAB_PERMISSIONS, TENANTS_AREA,
  TICKETS_MAINTENANCE_PAGES, TICKETS_REPORTS_PAGES, TICKETS_REQUESTS_PAGES, TICKETS_SCOPE_TABS, TICKETS_TABS, TICKETS_VENDORS_PAGES, WISKEY_PAGES, WISKEY_SCHEDULES_LABEL,
  infraPageNeeds, isWiskeyHref, tabPermitted, type Can,
} from '../shell/nav';
import { SETTINGS_GROUPS } from '../screens/system-index';
import { TENANTS_BOARD_HREF, TENANTS_TABS } from '../tenants/shell';
import { navDwt } from '../i18n/nav-labels';
import { pt } from '../i18n/page-access';

export interface PageNode {
  /** The page's address: its key everywhere below. */
  href: string;
  label: string;
  /** Other addresses of the same page (a tab that shows it at a second place). */
  also: readonly string[];
}
export interface PageGroup {
  id: string;
  label: string;
  pages: readonly PageNode[];
}
export interface PageArea {
  id: string;
  label: string;
  icon: IconName;
  groups: readonly PageGroup[];
}

/** Pages with an address of their own that no tab names. */
const HOME_INTERFACE_HREF = '#/home';
const VIEWING_REPORT_HREF = '#/system/audit/viewing';
const ONBOARDING_HREF = '#/system/onboarding';
const WISKEY_SCHEDULES_PAGE = '#/wiskey/schedules';
const CAST_HREF = '#/multimedia/cast';
/** The calendars page answers inside the home area too (shell/nav.ts CALENDARS_HOME_HREF). */
const CALENDARS_HOME = '#/devices/calendars/cal';
const TICKETS_LIST_HREF = '#/tickets/mine';

const node = (href: string, label: string, also: readonly string[] = []): PageNode => ({ href, label, also });
const nodes = (tabs: readonly TabItem[], skip: readonly string[] = []): PageNode[] => tabs.filter((t) => t.href && !skip.includes(t.href)).map((t) => node(t.href ?? '', t.label));
const group = (id: string, label: string, pages: readonly PageNode[]): PageGroup => ({ id, label, pages });

function groupsOf(area: string): PageGroup[] {
  switch (area) {
    case 'devices': { // the calendars have an area of their own; one tab holds two pages (schedules, automations) with a permission each
      const own = nodes(AREA_TABS.devices, [CALENDARS_HOME]).flatMap((p) => (p.href === SCHEDULES_HREF ? [node(p.href, pt('p_schedules')), node(AUTOMATIONS_HREF, pt('p_automations'))] : [p]));
      return [group('devices', '', [...own, node(HOME_INTERFACE_HREF, pt('p_home'))])];
    }
    case 'security':
      return SECURITY_SECTIONS.map((s) => group(s.id, s.label, nodes(SECTION_TABS[s.id])));
    case 'shift': // the shift page is one page with two addresses (its own, and the one of before 2.82)
      return [group('shift', '', nodes(AREA_TABS.shift).map((p) => (p.href === SHIFT_HREF ? { ...p, also: ['#/live/shift'] } : p)))];
    case 'multimedia':
      return [group('multimedia', '', [...nodes(AREA_TABS.multimedia), node(CAST_HREF, pt('p_cast'))])];
    case 'wiskey': {
      const own = nodes(WISKEY_PAGES);
      const more = [node(WISKEY_SCHEDULES_PAGE, WISKEY_SCHEDULES_LABEL), node(DOOR_WINDOWS_HREF, navDwt('tab'))].filter((p) => !own.some((o) => o.href === p.href));
      return [group('wiskey', '', [...own, ...more])];
    }
    case 'infra': { // a tab with a page row of its own is a group; the others stand together
      const rows: Record<string, readonly TabItem[]> = { electricity: INFRA_ELECTRICITY_PAGES, water: INFRA_WATER_PAGES, generator: INFRA_GENERATOR_PAGES };
      return [
        ...INFRA_TABS.filter((t) => rows[t.id]).map((t) => group(t.id, t.label, nodes(rows[t.id] ?? []))),
        group('infra', pt('g_more'), nodes(INFRA_TABS.filter((t) => !rows[t.id]))),
      ];
    }
    case 'tickets': { // the request list is three pages: its scopes have a permission each
      const rows: Record<string, readonly TabItem[]> = {
        requests: [...TICKETS_SCOPE_TABS, ...TICKETS_REQUESTS_PAGES.filter((p) => p.href !== TICKETS_LIST_HREF)], maintenance: TICKETS_MAINTENANCE_PAGES, vendors: TICKETS_VENDORS_PAGES, reports: TICKETS_REPORTS_PAGES,
      };
      return TICKETS_TABS.map((t) => group(t.id, t.label, nodes(rows[t.id] ?? [])));
    }
    case 'tenants': // the notice board is one page with two addresses
      return [group('tenants', '', nodes(TENANTS_TABS, [TENANTS_BOARD_HREF]))];
    case 'notices':
      return [group('notices', '', [node(NOTICES_HREF, NOTICES_AREA.label, [TENANTS_BOARD_HREF])])];
    case 'calendars':
      return [group('calendars', '', [node(CALENDARS_HREF, pt('p_calendars'), [CALENDARS_HOME])])];
    case 'system':
      return settingsGroups();
    default:
      return [group(area, '', nodes(AREA_TABS[area as keyof typeof AREA_TABS] ?? []))];
  }
}

/** The settings, in the groups of their own index (screens/system-index.ts); the pages of הגדרות › אבטחה stand as one more group. */
function settingsGroups(): PageGroup[] {
  // the settings of the shift are kept by their address of before 2.82 (shell/nav.ts SHIFT_SETTINGS_PAGE)
  const byPage = (list: PageNode[]) => list.map((p) => (p.href === SHIFT_SETTINGS_HREF ? { ...p, href: SHIFT_SETTINGS_PAGE, also: [SHIFT_SETTINGS_HREF] } : p));
  const tabs = AREA_TABS.system;
  const groupOf = new Map<string, string>();
  for (const g of SETTINGS_GROUPS) for (const e of g.entries) if (!groupOf.has(e.tab)) groupOf.set(e.tab, g.id);
  const security = tabs.find((t) => t.id === 'security');
  const listed = SETTINGS_GROUPS.map((g) => group(`set-${g.id}`, g.label, byPage(nodes(tabs.filter((t) => t !== security && groupOf.get(t.id) === g.id)))));
  const rest = nodes(tabs.filter((t) => t !== security && !groupOf.has(t.id)));
  const own = group('set-security', pt('g_security'), nodes(SECURITY_SETTINGS_TABS).map((p, i) => (i === 0 && security?.href ? { ...p, also: [security.href] } : p)));
  const more = [...rest, node(VIEWING_REPORT_HREF, pt('p_viewing')), node(ONBOARDING_HREF, pt('p_onboarding'))];
  return [...listed, own, group('set-more', pt('g_more'), more)].filter((g) => g.pages.length > 0);
}

/** Every page of the product, by area, in the order of the menu. */
export function pageAreas(): PageArea[] {
  const area = (id: string, label: string, icon: IconName): PageArea => ({ id, label, icon, groups: groupsOf(id).filter((g) => g.pages.length > 0) });
  const main = NAV_A.map((a) => area(a.id, a.label, a.icon));
  const at = main.findIndex((a) => a.id === 'multimedia') + 1;
  main.splice(at, 0, area('notices', NOTICES_AREA.label, NOTICES_AREA.icon));
  return [...main, area('tenants', TENANTS_AREA.label, TENANTS_AREA.icon), area('calendars', pt('p_calendars'), 'calendar'), area('system', pt('a_system'), 'system')];
}

export const pagesOf = (area: PageArea): PageNode[] => area.groups.flatMap((g) => [...g.pages]);
export const allPages = (areas: readonly PageArea[]): PageNode[] => areas.flatMap(pagesOf);

/** What the pages without a TAB_PERMISSIONS entry of their own really ask (their screens check it). */
function subNeed(href: string): readonly string[] {
  const id = href.split('/').pop() ?? '';
  if (href.startsWith('#/infra/electricity/')) return infraPageNeeds('electricity', id);
  if (href.startsWith('#/infra/generator/')) return ['generator.view'];
  if (href.startsWith('#/infra/water/')) return infraPageNeeds('water', id);
  if (href === CALENDARS_HREF) return ['calendar.view'];
  if (href === WISKEY_SCHEDULES_PAGE) return ['access.stations.read'];
  if (href === VIEWING_REPORT_HREF) return ['audit.read'];
  return isWiskeyHref(href) ? ['access.read'] : [];
}
/** The permissions a page asks for (any one of them); empty: every signed-in user. */
export const needOf = (href: string): readonly string[] => TAB_PERMISSIONS[href] ?? subNeed(href);
/** May the holder of `can` open the page today (before any page choice)? The permission alone: the signed-in administrator's own choice
 * never enters the card of somebody else. */
export function permitted(href: string, can: Can): boolean {
  if (TAB_PERMISSIONS[href] || isWiskeyHref(href)) return tabPermitted(href, can);
  const need = subNeed(href);
  return !need.length || need.some((p) => can(p, false));
}

/** What gives access to others. The server takes these from a person whose choice limits him, so a page that needs them never opens for him. */
const GRANTING = ['rbac.assign', 'rbac.roles.manage'];
export const grantsAccess = (href: string): boolean => needOf(href).some((p) => GRANTING.includes(p));

/** The pages of the recordings: what "everything but recordings" closes. */
export const RECORDING_PAGES: readonly string[] = ['#/investigate/playback', '#/investigate/playback/sync', '#/investigate/floors/f0/history', '#/investigate/exports'];
/** ALARM-PAGES-2830: with both of these closed the alarm leaves every screen of the person (services/page_access.ALARM_PAGES). */
export const ALARM_PAGES: readonly string[] = ['#/security/alarm', '#/system/security/alarm'];
export const WALL_PAGE = '#/live/wall';
export const VIEWS_PAGE = '#/live/views';

export type AccessMode = 'perm' | 'only' | 'except';
export interface PageAccess {
  mode: AccessMode;
  /** `only`: the open pages. */
  open: ReadonlySet<string>;
  /** `except`: the closed pages. */
  closed: ReadonlySet<string>;
  /** The page the user lands on ('' = the first open page). */
  home: string;
  /** The saved views the user is limited to (with the page "saved views"); empty = every view. */
  views: readonly string[];
}

/** Does the MODE open the page (the permission is asked apart)? */
export const chosen = (a: PageAccess, href: string): boolean => (a.mode === 'perm' ? true : a.mode === 'only' ? a.open.has(href) : !a.closed.has(href));

/** The same access with pages opened or closed; `perm` never changes. */
export function withPages(a: PageAccess, hrefs: readonly string[], open: boolean): PageAccess {
  if (a.mode === 'perm') return a;
  const set = new Set(a.mode === 'only' ? a.open : a.closed);
  const add = a.mode === 'only' ? open : !open;
  for (const h of hrefs) if (add) set.add(h);
  else set.delete(h);
  return a.mode === 'only' ? { ...a, open: set } : { ...a, closed: set };
}

export type Template = 'live' | 'view' | 'norec';
export function applyTemplate(a: PageAccess, t: Template, views: readonly string[] = []): PageAccess {
  if (t === 'live') return { ...a, mode: 'only', open: new Set([WALL_PAGE]), home: WALL_PAGE, views: [] };
  if (t === 'view') return { ...a, mode: 'only', open: new Set([VIEWS_PAGE]), home: VIEWS_PAGE, views };
  return { ...a, mode: 'except', closed: new Set(RECORDING_PAGES), views: [] };
}
const same = (a: ReadonlySet<string>, b: readonly string[]): boolean => a.size === b.length && b.every((x) => a.has(x));
/** The template the access equals right now ('' = the administrator's own choice). */
export function templateOf(a: PageAccess): Template | '' {
  if (a.mode === 'only' && same(a.open, [WALL_PAGE])) return 'live';
  if (a.mode === 'only' && same(a.open, [VIEWS_PAGE]) && a.views.length) return 'view';
  if (a.mode === 'except' && same(a.closed, RECORDING_PAGES)) return 'norec';
  return '';
}

/** Tick state of a set of pages. */
export function tick(hrefs: readonly string[], on: (href: string) => boolean): 'all' | 'some' | 'none' {
  const n = hrefs.filter(on).length;
  return !n ? 'none' : n === hrefs.length ? 'all' : 'some';
}

// ---- the page list without a scroll: headings and pages flow down columns, columns fill sheets -------------------------------------------
export type Cell = { kind: 'head'; group: PageGroup } | { kind: 'page'; page: PageNode };
export type Column = Cell[];

/** Lay groups out in sheets of `cols` columns of `rows` cells. A named group carries its heading (repeated when it goes on in the next
 * column) and a heading never closes a column. With room for it, every group starts a column of its own. */
export function flow(groups: readonly PageGroup[], rows: number, cols: number): Column[][] {
  const R = Math.max(2, Math.floor(rows));
  const C = Math.max(1, Math.floor(cols));
  const columns: Column[] = [];
  let cur: Column = [];
  const close = () => {
    if (cur.length) columns.push(cur);
    cur = [];
  };
  const own = groups.length <= C && groups.every((g) => g.pages.length + (g.label ? 1 : 0) <= R);
  for (const g of groups) {
    const head = g.label ? 1 : 0;
    if (own || R - cur.length < Math.min(head + g.pages.length, head + 1)) close();
    else if (cur.length && head + g.pages.length <= R && R - cur.length < head + g.pages.length) close();
    if (head) cur.push({ kind: 'head', group: g });
    for (const page of g.pages) {
      if (cur.length >= R) {
        close();
        if (head) cur.push({ kind: 'head', group: g });
      }
      cur.push({ kind: 'page', page });
    }
  }
  close();
  const sheets: Column[][] = [];
  for (let i = 0; i < columns.length; i += C) sheets.push(columns.slice(i, i + C));
  return sheets.length ? sheets : [[]];
}

/** The pages whose name (or the name of their group or area) holds the query, grouped by area. */
export function search(areas: readonly PageArea[], q: string): PageGroup[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return areas
    .map((a) => ({ id: a.id, label: a.label, pages: a.groups.flatMap((g) => g.pages.filter((p) => words.every((w) => `${p.label} ${g.label} ${a.label}`.toLowerCase().includes(w)))) }))
    .filter((g) => g.pages.length > 0);
}

// ---- recorders -----------------------------------------------------------------------------------------------------------------------------
export type RecorderRight = 'live' | 'rec' | 'exp';
export const RECORDER_RIGHTS: readonly RecorderRight[] = ['live', 'rec', 'exp'];
export type RecorderRights = Readonly<Record<RecorderRight, boolean>>;
export interface RecorderAccess {
  /** `all`: one line of rights for every source, a new one included; `list`: a line for each. */
  mode: 'all' | 'list';
  all: RecorderRights;
  each: Readonly<Record<string, RecorderRights>>;
}
export const NO_RIGHTS: RecorderRights = { live: false, rec: false, exp: false };
export const rightsOf = (a: RecorderAccess, id: string): RecorderRights => (a.mode === 'all' ? a.all : (a.each[id] ?? NO_RIGHTS));
/** An export is a copy of a recording: it brings the recordings with it and leaves with them. */
export function setRight(r: RecorderRights, k: RecorderRight, on: boolean): RecorderRights {
  if (k === 'exp' && on) return { ...r, exp: true, rec: true };
  if (k === 'rec' && !on) return { ...r, rec: false, exp: false };
  return { ...r, [k]: on };
}
/** Are the recordings closed by the page choice (then no recorder can open them)? */
export const recordingsClosed = (a: PageAccess): boolean => RECORDING_PAGES.every((h) => !chosen(a, h));
