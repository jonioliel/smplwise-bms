import { expect, test } from '@playwright/test';
import { parseRoute, type RouteState } from '../src/router';
import {
  AREA_TABS, INFRA_ELECTRICITY_PAGES, SECTION_TABS, TAB_SECTIONS, TICKETS_TABS, activeAreaTab, areaOf, crumbsOf, ticketsAllPages, ticketsPageOf, ticketsSectionOfPage,
} from '../src/shell/nav';
import type { TabItem } from '../src/components/sw-tabs';
import { pagesAt } from '../src/shell/page-gate';
import { applyTenants } from '../src/tenants/shell';

// NAV-SHIFT-FONT-2800: a tab marks itself. Every tab of every area is opened at its own address and must be the marked one; the rule is the
// tabs' own addresses, so a tab that joins a row is marked without a line of its own (the shift tab of 2.77 marked "תמונת מצב", and
// the announcements tab "מבט על").

type Area = keyof typeof AREA_TABS;
const AREAS = Object.keys(AREA_TABS) as Area[];
const at = (href: string): RouteState => parseRoute(href);
/** A tab whose address is outside every area: the screen catalogue has no tab row, so nothing there can be marked. */
const OUTSIDE = new Set(['#/screens']);
/** The tickets row shows sections: a section is marked at each of its pages (below), not at a page's id. */
const rows = (): Array<[string, TabItem[]]> => AREAS.filter((a) => a !== 'tickets').map((a) => [a, AREA_TABS[a]]);

test.afterEach(() => {
  applyTenants(false);
});

test('every tab of every area marks itself at its own address, at a page below it and with a query', () => {
  applyTenants(true);
  const wrong: string[] = [];
  let seen = 0;
  for (const [area, tabs] of rows()) {
    for (const t of tabs) {
      if (!t.href || OUTSIDE.has(t.href)) continue;
      for (const href of [t.href, `${t.href}/x1`, `${t.href}?from=link`]) {
        const r = at(href);
        const got = `${areaOf(r)}:${activeAreaTab(r)}`;
        if (got !== `${area}:${t.id}`) wrong.push(`${href} marks ${got}, not ${area}:${t.id}`);
        seen += 1;
      }
    }
  }
  expect(seen, 'the walk covers the rows').toBeGreaterThan(150);
  expect(wrong).toEqual([]);
});

test('the tickets area: every page marks its own section and its own page', () => {
  for (const t of TICKETS_TABS) expect(activeAreaTab(at(t.href ?? '')), t.href).toBe(t.id);
  for (const p of ticketsAllPages()) {
    expect(activeAreaTab(at(p.href ?? '')), p.href).toBe(ticketsSectionOfPage(p.id));
    expect(ticketsPageOf(at(p.href ?? '')), p.href).toBe(p.id);
  }
});

test('an address outside every area marks nothing', () => {
  for (const href of OUTSIDE) {
    expect(areaOf(at(href)), href).toBeNull();
    expect(activeAreaTab(at(href)), href).toBe('');
  }
});

test('a tab that joins a row is marked with no line of its own', () => {
  const added: Array<[TabItem[], TabItem]> = [
    [SECTION_TABS.live, { id: 'probe-live', label: 'x', href: '#/live/probe' }],
    [SECTION_TABS.investigate, { id: 'probe-investigate', label: 'x', href: '#/investigate/probe' }],
    [AREA_TABS.devices, { id: 'probe-devices', label: 'x', href: '#/devices/probe' }],
    [AREA_TABS.explore, { id: 'probe-explore', label: 'x', href: '#/explore/probe/f0' }],
    [AREA_TABS.multimedia, { id: 'probe-multimedia', label: 'x', href: '#/multimedia/probe' }],
    [AREA_TABS.infra, { id: 'probe-infra', label: 'x', href: '#/infra/probe/live' }],
    [AREA_TABS.system, { id: 'probe-system', label: 'x', href: '#/system/probe' }],
  ];
  for (const [row, tab] of added) {
    row.push(tab);
    try {
      expect(activeAreaTab(at(tab.href ?? '')), tab.href).toBe(tab.id);
    } finally {
      row.splice(row.indexOf(tab), 1);
    }
  }
});

test('a page with no tab of its own marks the tab it belongs to', () => {
  const owners: Array<[string, string]> = [
    ['#/live', 'overview'],
    ['#/live/cameras/cam-1', 'wall'],
    ['#/investigate', 'playback'],
    ['#/investigate/playback/cam-1', 'playback'],
    ['#/investigate/floors/f3/history', 'history'],
    ['#/explore', 'floors'],
    ['#/explore/buildings/b1', 'floors'],
    ['#/explore/floors/f3/edit', 'floors'],
    ['#/devices', 'building'],
    ['#/devices/areas/a1', 'building'],
    ['#/devices/automations/scenes/new', 'automations'],
    ['#/devices/schedules/new/edit', 'automations'],
    ['#/devices/calendars/rooms', 'calendars'],
    ['#/multimedia', 'screens'],
    ['#/multimedia/cast', 'screens'],
    ['#/infra', 'electricity'],
    ['#/infra/generator/log', 'generator'],
    ['#/system', 'general'],
    ['#/system/security/shift', 'security'],
    ['#/system/access/pages/user/u1', 'access'],
    ['#/system/readiness?tab=handover', 'handover'],
    ['#/wiskey', 'overview'],
    ['#/wiskey/profiles', 'people'],
    ['#/wiskey/access-diag', 'people'],
    ...INFRA_ELECTRICITY_PAGES.map((p): [string, string] => [p.href ?? '', 'electricity']),
  ];
  for (const [href, id] of owners) expect(activeAreaTab(at(href)), href).toBe(id);
});

test('the bare address of an area marks the page that opens there (the page gate names it)', () => {
  // `#/explore` is what the "map" button and the presence card open: the floor map, not the list of sites
  for (const href of ['#/live', '#/explore', '#/investigate', '#/devices', '#/multimedia', '#/system']) {
    const r = at(href);
    const row = r.mode === 'live' || r.mode === 'investigate' ? SECTION_TABS[r.mode] : AREA_TABS[r.mode as Area];
    expect(pagesAt(href), href).toContain(row.find((t) => t.id === activeAreaTab(r))?.href);
  }
});

test('every row of the settings registry that has addresses: one address, one tab', () => {
  for (const s of TAB_SECTIONS) {
    const hrefs = s.tabs().map((t) => t.href).filter((h): h is string => !!h);
    expect(new Set(hrefs).size, s.id).toBe(hrefs.length);
  }
});

test('the path line names the same page as the marked tab', () => {
  expect(crumbsOf(at('#/shift/now'))).toEqual(['משמרת', 'עכשיו']); // SHIFT-NAV-2820
  expect(crumbsOf(at('#/devices/announce'))[1]).toBe(AREA_TABS.devices.find((t) => t.id === 'announce')?.label);
});
