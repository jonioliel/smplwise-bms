import { expect, test } from '@playwright/test';
import { addressOpen, applyPageLimits, closedLinkCss, pageLimits, pagesAt, type PageLimits } from '../src/shell/page-gate';
import {
  AREA_TABS, INFRA_ELECTRICITY_PAGES, SECTION_TABS, TICKETS_TABS, applyAnnounceHidden, applyCalendarsNav, applyInfraElevators, applyInfraMeters, applyInfraTemperature, applyNoticesHidden,
  applyTicketsHidden, homeTarget, infraEntryHref, infraPageTabs, kavarnitSegments, landingTarget, legacyRedirect, liveOverviewTarget, onePageOnly, pageTargets, securityTarget, settingsEntry,
  tabAllowed, tabPermitted, ticketsScopesAllowed, visibleAreas, visibleSections, visibleTabs, applySnapshotHidden, applyInfraGenerator, applyInfraWater, type Can,
} from '../src/shell/nav';
import { allPages, pageAreas } from '../src/page-access/model';
import { parseRoute } from '../src/router';

// PAGE-ACCESS-2770: the page choice of the signed-in person in the navigation. `/me.page_access.open` names the open pages; an address
// belongs to a page (its own, or the parent of a detail page), and whatever leads to a closed page is not offered. No page is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-gate-2770.spec.ts --workers=1

const every: Can = () => true;
const pages = allPages(pageAreas());
const limit = (open: string[] | null, more: Partial<PageLimits> = {}) => applyPageLimits({ open, home: '', recordings: false, views: null, sources_limited: false, ...more });

test.beforeEach(() => {
  applyPageLimits(null);
  applySnapshotHidden({});
});
test.afterAll(() => {
  applyPageLimits(null);
  applyInfraWater(false); // one worker runs many files: the module flags go back to their defaults
  applyInfraGenerator(false);
  applyInfraMeters(true);
});

test('nobody limited: every address answers and no link is hidden', () => {
  expect(pageLimits()).toBeNull();
  for (const p of pages) expect(addressOpen(p.href), p.href).toBe(true);
  expect(closedLinkCss()).toBe('');
  limit(null, { home: '#/live/wall' });
  expect(addressOpen('#/system/storage'), 'open: null = every page by permission').toBe(true);
  expect(closedLinkCss()).toBe('');
});

test('every page of the tree is found by its own address and by its second one, and nothing else opens with it', () => {
  for (const p of pages) {
    limit([p.href]);
    for (const h of [p.href, ...p.also]) expect(addressOpen(h), `${p.href} by ${h}`).toBe(true);
    const others = pages.filter((x) => x !== p && addressOpen(x.href)).map((x) => x.href);
    expect(others, `open with ${p.href}`).toEqual([]);
    limit(pages.filter((x) => x !== p).map((x) => x.href));
    for (const h of [p.href]) expect(addressOpen(h), `${h} closed alone`).toBe(false);
  }
});

const DETAIL: [string, string][] = [
  ['#/investigate/events/ev-1', '#/investigate/events'], ['#/investigate/events?camera=c1', '#/investigate/events'], ['#/investigate/cases/7', '#/investigate/cases'],
  ['#/investigate/incidents/a%2Fb?view=stats', '#/investigate/incidents'], ['#/investigate/rules/r1', '#/investigate/rules'], ['#/investigate/playback?camera=c1&t=1', '#/investigate/playback'],
  ['#/investigate', '#/investigate/playback'], ['#/investigate/floors/fl-9/history?t=1', '#/investigate/floors/f0/history'], ['#/investigate/floors/fl-9', '#/investigate/floors/f0/history'],
  ['#/explore/floors/fl-9?camera=c1', '#/explore/floors/f0'], ['#/explore/floors/fl-9/edit', '#/explore/floors/f0'], ['#/explore/floors/fl-9/wizard', '#/explore/floors/f0'],
  ['#/explore/buildings/b1', '#/explore/floors/f0'], ['#/explore/buildings/b1', '#/explore/sites'], ['#/live/cameras/c1', '#/live/wall'], ['#/live/cameras/c1', '#/live/views'],
  ['#/devices', '#/devices/building'], ['#/devices/areas/a1', '#/devices/building'], ['#/devices/building?edit=1', '#/devices/building'], ['#/devices/schedules/ab12cd/edit', '#/devices/schedules'],
  ['#/devices/automations/scripts/x/edit', '#/devices/automations'], ['#/devices/calendars/rooms', '#/calendars/cal'], ['#/calendars/manage/new', '#/calendars/cal'], ['#/devices/notices?n=1', '#/devices/notices'],
  ['#/infra/electricity/meters/m1', '#/infra/electricity/meters'], ['#/infra/water/bills/3', '#/infra/water/bills'], ['#/infra/generator/history/a1', '#/infra/generator/history'], ['#/infra/temperature/log', '#/infra/temperature'],
  ['#/infra', '#/infra/generator/live'], ['#/infra/electricity', '#/infra/electricity/customers'], ['#/tickets/1b2c3d4e00004000', '#/tickets/mine'], ['#/tickets', '#/tickets/department'],
  ['#/tickets/requests', '#/tickets/board'], ['#/tickets/maintenance/scan/abc', '#/tickets/maintenance/ledger'], ['#/tickets/reports/doors', '#/tickets/reports/building'], ['#/tickets/rfqs/new', '#/tickets/rfqs'],
  ['#/multimedia', '#/multimedia/screens'], ['#/system', '#/system/diagnostics'], ['#/system/diagnostics?tab=health', '#/system/diagnostics'], ['#/system/access/pages/user/u1', '#/system/access'],
  ['#/system/security', '#/system/security/nvr'], ['#/system/readiness?tab=handover', '#/system/handover'], ['#/system/notices/b1', '#/system/notices'], ['#/system/devices', '#/investigate/health'],
  ['#/system/infra/generator/mapping', '#/system/infra'], ['#/tenants/residents/r1', '#/tenants/residents'], ['#/tenants', '#/tenants/payments'], ['#/security/alarm?panel=p', '#/security/alarm'], ['#/security', '#/live/wall'],
  ['#/wiskey/profiles', '#/wiskey/people'], ['#/wiskey/access-diag', '#/wiskey/people'], ['#/wiskey/tools/backup', '#/wiskey/tools'], ['#/kiosk/synoptic', '#/devices/synoptic'], ['#/home/cameras', '#/home'],
];
test('a detail address belongs to its parent page', () => {
  for (const [address, page] of DETAIL) {
    limit([page]);
    expect(addressOpen(address), `${address} with ${page}`).toBe(true);
    limit(['#/system/storage']);
    expect(addressOpen(address), `${address} without its page`).toBe(false);
  }
});

test('an address nobody knows opens the map, so it follows the map; the redirect of a scanned tag decides nothing itself', () => {
  limit(['#/live/wall']);
  expect(addressOpen('#/no/such/page')).toBe(false);
  expect(pagesAt('#/m/abcdefghijklmnopqrst')).toBeNull();
  expect(addressOpen('#/m/abcdefghijklmnopqrst')).toBe(true);
});

test('limited to saved views: the wall opens a view of his, not the whole wall and not another view', () => {
  limit(['#/live/views'], { views: ['v1'] });
  expect(addressOpen('#/live/wall?view=v1')).toBe(true);
  expect(addressOpen('#/kiosk/all?view=v1')).toBe(true);
  expect(addressOpen('#/live/wall?view=v2')).toBe(false);
  expect(addressOpen('#/live/wall')).toBe(false);
  expect(addressOpen('#/live/wall?cameras=c1')).toBe(false);
  limit(['#/live/views']);
  expect(addressOpen('#/live/wall?view=v2'), 'not limited to views: any view').toBe(true);
  limit(['#/live/wall'], { views: ['v1'] });
  expect(addressOpen('#/live/wall')).toBe(true);
});

test('the navigation offers the open pages only', () => {
  applyNoticesHidden(true);
  applyCalendarsNav(true, 'rail');
  limit(['#/live/wall', '#/live/views', '#/investigate/events', '#/explore/floors/f0']);
  expect(visibleAreas(true, every).map((a) => a.id)).toEqual(['security', 'explore']);
  expect(visibleSections(true, every).map((s) => [s.id, s.href])).toEqual([['live', '#/live/wall'], ['investigate', '#/investigate/events']]);
  expect(visibleTabs(SECTION_TABS.live, true, every).map((t) => t.id)).toEqual(['wall', 'views']);
  expect(visibleTabs(AREA_TABS.explore, true, every).map((t) => t.id)).toEqual(['floors']);
  expect(settingsEntry(true, every)).toBeNull();
  limit(['#/devices/notices', '#/calendars/cal', '#/system/storage']);
  expect(visibleAreas(true, every).map((a) => a.id).sort()).toEqual(['calendars', 'notices']);
  expect(settingsEntry(true, every)?.href).toBe('#/system/storage');
  applyNoticesHidden(false);
  applyCalendarsNav(false);
});

test('the choice only narrows: an open page without its permission stays out, and the permission alone is asked without the choice', () => {
  limit(['#/live/wall', '#/investigate/events']);
  const viewer: Can = (p) => p === 'video.live';
  expect(tabAllowed('#/live/wall', viewer)).toBe(true);
  expect(tabAllowed('#/investigate/events', viewer)).toBe(false);
  expect(tabAllowed('#/investigate/playback', every)).toBe(false);
  expect(tabPermitted('#/investigate/playback', every), 'the page-access card judges ANOTHER person').toBe(true);
});

test('a row of pages under one tab: the tab stands while one of its pages is open and opens on it', () => {
  applyInfraMeters(true);
  applyInfraElevators(false);
  applyInfraGenerator(true);
  applyInfraTemperature(false);
  applyInfraWater(true);
  limit(['#/infra/electricity/accounts', '#/infra/electricity/bills', '#/infra/generator/history', '#/infra/water/alerts']);
  const row = visibleTabs(AREA_TABS.infra, true, every);
  expect(row.map((t) => [t.id, t.href])).toEqual([['electricity', '#/infra/electricity/accounts'], ['water', '#/infra/water/alerts'], ['generator', '#/infra/generator/history']]);
  expect(infraEntryHref('electricity', every)).toBe('#/infra/electricity/accounts');
  expect(infraPageTabs('infra.electricity', [...INFRA_ELECTRICITY_PAGES], true).map((p) => p.id)).toEqual(['accounts', 'bills']);
  limit(['#/infra/generator/live']);
  expect(visibleTabs(AREA_TABS.infra, true, every).map((t) => t.id)).toEqual(['generator']);
  applyPageLimits(null);
  expect(infraEntryHref('electricity', every), 'nobody limited: the built-in entry').toBeNull();
});

test('schedules and automations, and the scopes of the request list, are pages of their own', () => {
  limit(['#/devices/automations', '#/tickets/department', '#/tickets/rfqs']);
  expect(kavarnitSegments(true, every)).toEqual({ schedules: false, automations: true });
  expect(visibleTabs(AREA_TABS.devices, true, every).map((t) => [t.id, t.href])).toEqual([['automations', '#/devices/automations']]);
  applyTicketsHidden({ 'tickets.enabled': 'true' });
  expect(ticketsScopesAllowed(true, every)).toEqual(['department']);
  expect(visibleTabs(TICKETS_TABS, true, every).map((t) => [t.id, t.href])).toEqual([['requests', '#/tickets/department'], ['vendors', '#/tickets/rfqs']]);
  applyTicketsHidden({ 'tickets.enabled': 'false' });
});

test('the home page of the person comes before the start screen of the installation', () => {
  const order = ['devices', 'security', 'explore'];
  limit(['#/live/wall', '#/explore/floors/f0'], { home: '#/explore/floors/f0' });
  expect(landingTarget('/devices/building', true, every, order)).toBe('/explore/floors/f0');
  limit(null, { home: '#/live/wall' });
  expect(landingTarget('/devices/building', true, every, order), 'a choice of a home page alone').toBe('/live/wall');
  limit(['#/live/wall', '#/explore/floors/f0']);
  expect(landingTarget('/devices/building', true, every, order), 'no home chosen: the first open page').toBe('/live/wall');
  expect(landingTarget('/explore/floors/f0', true, every, order), 'the start screen when it is open to him').toBe('/explore/floors/f0');
  limit(['#/multimedia/cast']);
  expect(landingTarget('/devices/building', true, every, order), 'an open page that no menu names').toBe('/multimedia/cast');
  limit([]);
  expect(homeTarget(true, every, order), 'nothing open').toBeNull();
  applyPageLimits(null);
  expect(landingTarget('/devices/building', true, every, order)).toBe('/devices/building');
});

test('the entry addresses land on an open page', () => {
  limit(['#/live/views', '#/investigate/cases']);
  expect(securityTarget(true, every)).toBe('#/live/views');
  applySnapshotHidden({ 'ui.security_snapshot': 'false' });
  expect(liveOverviewTarget(true, every)).toBe('#/live/views');
  const entities = () => legacyRedirect(parseRoute('#/explore/entities'), { api: true, ready: true, can: every });
  expect(entities(), 'the catalogue in the settings is closed: the map, as for whoever may not open it').toBe('/explore/floors/f0');
  limit(['#/system/entities']);
  expect(entities()).toBe('/system/entities');
});

test('one open page: no menu at all; two: a menu', () => {
  expect(onePageOnly(true, every, [])).toBe(false);
  limit(['#/live/wall']);
  expect(onePageOnly(true, every, [])).toBe(true);
  limit(['#/live/wall', '#/live/views']);
  expect(onePageOnly(true, every, [])).toBe(false);
  limit(['#/live/wall', '#/system/storage']);
  expect(onePageOnly(true, every, []), 'the settings are a second place').toBe(false);
  limit(['#/infra/electricity/meters', '#/infra/electricity/accounts']);
  expect(onePageOnly(true, every, []), 'the pages of one screen are on its own row').toBe(true);
});

test('the search names no closed section', () => {
  limit(['#/investigate/cases']);
  expect(pageTargets('לייב', true, every)).toEqual([]);
  expect(pageTargets('חקירה', true, every).map((t) => t.href)).toEqual(['#/investigate/cases']);
});

test('the shared rule hides a link to a closed page, and keeps a link to an open page under a closed one', () => {
  limit(['#/live/wall', '#/investigate/playback/sync', '#/system/storage']);
  const css = closedLinkCss();
  expect(css).toContain('display: none');
  const hidden = (href: string) => matches(css, href);
  for (const h of ['#/investigate/playback', '#/investigate/playback?camera=c', '#/investigate/events/1', '#/live', '#/live/views', '#/system/access', '#/system', '#/explore/floors/f0?camera=1', '#/tickets/mine?t=1', '#/infra/water/bills', '#/devices/building'])
    expect(hidden(h), h).toBe(true);
  for (const h of ['#/live/wall', '#/live/wall?cameras=a', '#/investigate/playback/sync?x=1', '#/system/storage', 'https://example.test/', '#']) expect(hidden(h), h).toBe(false);
  expect(hidden('#/livestock'), 'another word that only starts the same').toBe(false);
});

test('with the saved views open and the wall closed, the links of a view stay and the wall itself is hidden', () => {
  limit(['#/live/views']);
  const css = closedLinkCss();
  for (const h of ['#/live/wall', '#/live/wall?cameras=a', '#/kiosk', '#/kiosk/all', '#/kiosk/all?cols=2', '#/live']) expect(matches(css, h), h).toBe(true);
  for (const h of ['#/live/views', '#/live/wall?view=v1', '#/kiosk/all?view=v1']) expect(matches(css, h), h).toBe(false);
});

/** The selector list of the shared rule, read without a browser: `a[href='x']`, `a[href^='x']` and their `:not([href^='y'])`. */
function matches(css: string, href: string): boolean {
  const list = css.slice(0, css.indexOf('{')).split(',\n').map((s) => s.trim());
  return list.some((sel) => {
    const [head = '', ...nots] = sel.split(':not(');
    const test = (part: string) => {
      const m = /\[href(\^?)=['"](.*?)['"]\]/.exec(part);
      return !!m && (m[1] ? href.startsWith(m[2] ?? '') : href === m[2]);
    };
    return test(head) && !nots.some(test);
  });
}

test('the navigation is told apart for a person limited by recorders only', () => {
  applyAnnounceHidden(false);
  limit(null, { recordings: true, sources_limited: true });
  expect(visibleAreas(true, every).length).toBeGreaterThan(3);
  expect(onePageOnly(true, every, [])).toBe(false);
});
