import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as nav from '../src/shell/nav';
import type { TabItem } from '../src/components/sw-tabs';
import {
  RECORDING_PAGES, VIEWS_PAGE, WALL_PAGE, allPages, applyTemplate, chosen, flow, needOf, pageAreas, permitted, recordingsClosed, search, setRight, templateOf, tick, withPages,
  type PageAccess, type PageGroup,
} from '../src/page-access/model';
import { NEW_PAGES, SUBJECTS, canOf, subjectOf } from '../src/page-access/fixtures';

// PAGE-ACCESS-2770 (mockup): the page tree follows the navigation, and the rule of the page choice. No page of the app is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-access-2770.spec.ts --workers=1

const areas = pageAreas();
const pages = allPages(areas);
const known = new Set(pages.flatMap((p) => [p.href, ...p.also]));

/** Entry addresses that open the first page of a section: they are a way to a page of the tree, not a page. */
const ENTRIES = new Set(['#/security', ...Object.values(nav.TICKETS_SECTION_HREFS)]);
/** Addresses that only redirect (shell/nav.ts legacyRedirect). */
const REDIRECTS = new Set(['#/system/devices']);

const isTab = (x: unknown): x is TabItem => !!x && typeof x === 'object' && typeof (x as TabItem).id === 'string' && typeof (x as TabItem).href === 'string';
/** Every list of tabs that shell/nav.ts exports, whatever its name: a new exported list is checked without touching this file. */
function navTabs(): Map<string, string> {
  const out = new Map<string, string>();
  const take = (from: string, v: unknown) => {
    if (Array.isArray(v)) for (const t of v) if (isTab(t)) out.set(t.href ?? '', `${from}: ${t.id}`);
  };
  for (const [name, v] of Object.entries(nav)) {
    take(name, v);
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Set)) for (const [k, inner] of Object.entries(v)) take(`${name}.${k}`, inner);
  }
  for (const s of nav.TAB_SECTIONS) take(`TAB_SECTIONS ${s.id}`, s.tabs());
  return out;
}

test('every tab of shell/nav.ts has a page in the tree', () => {
  const tabs = navTabs();
  expect(tabs.size).toBeGreaterThan(90);
  const lost = [...tabs].filter(([href]) => !known.has(href) && !ENTRIES.has(href)).map(([href, where]) => `${where} -> ${href}`);
  expect(lost, 'tabs the page access tree does not offer (src/page-access/model.ts groupsOf)').toEqual([]);
});

test('every address that asks a permission in shell/nav.ts has a page in the tree', () => {
  expect(Object.keys(nav.TAB_PERMISSIONS).filter((h) => !known.has(h) && !ENTRIES.has(h) && !REDIRECTS.has(h))).toEqual([]);
});

test('a page stands in the tree once, named, in a named area', () => {
  const all = pages.flatMap((p) => [p.href, ...p.also]);
  expect(all.filter((h, i) => all.indexOf(h) !== i)).toEqual([]);
  expect(pages.filter((p) => !p.label.trim())).toEqual([]);
  for (const a of areas) expect(new Set(a.groups.flatMap((g) => g.pages.map((p) => `${g.id}|${p.label}`))).size, a.id).toBe(a.groups.reduce((n, g) => n + g.pages.length, 0));
  expect(areas.map((a) => a.id)).toEqual(['devices', 'security', 'explore', 'multimedia', 'notices', 'wiskey', 'infra', 'tickets', 'tenants', 'calendars', 'system']);
});

const base: PageAccess = { mode: 'perm', open: new Set(), closed: new Set(), home: '', views: [] };

test('ticked means open in every mode, and a page nobody decided about is closed only in "only the chosen pages"', () => {
  expect(chosen(base, '#/any/new')).toBe(true);
  expect(withPages(base, [WALL_PAGE], false)).toBe(base);
  const only = withPages({ ...base, mode: 'only' }, [WALL_PAGE], true);
  expect([chosen(only, WALL_PAGE), chosen(only, '#/any/new')]).toEqual([true, false]);
  const except = withPages({ ...base, mode: 'except' }, [WALL_PAGE], false);
  expect([chosen(except, WALL_PAGE), chosen(except, '#/any/new')]).toEqual([false, true]);
  expect(chosen(withPages(except, [WALL_PAGE], true), WALL_PAGE)).toBe(true);
});

test('the three templates, recognised until something is changed by hand', () => {
  const livePages = pages.filter((p) => chosen(applyTemplate(base, 'live'), p.href)).map((p) => p.href);
  expect(livePages).toEqual([WALL_PAGE]);
  const view = applyTemplate(base, 'view', ['lobby']);
  expect(pages.filter((p) => chosen(view, p.href)).map((p) => p.href)).toEqual([VIEWS_PAGE]);
  expect([view.home, view.views]).toEqual([VIEWS_PAGE, ['lobby']]);
  const norec = applyTemplate(base, 'norec');
  expect(pages.filter((p) => !chosen(norec, p.href)).map((p) => p.href).sort()).toEqual([...RECORDING_PAGES].sort());
  expect([templateOf(applyTemplate(base, 'live')), templateOf(view), templateOf(norec), templateOf(base)]).toEqual(['live', 'view', 'norec', '']);
  expect(templateOf(withPages(norec, ['#/explore/sites'], false))).toBe('');
  expect([recordingsClosed(norec), recordingsClosed(base)]).toEqual([true, false]);
});

test('the choice only narrows: a viewer chosen for the events and the recordings still lacks their permissions', () => {
  const dana = subjectOf('dana');
  const can = canOf(dana);
  const missing = pages.filter((p) => dana.access.open.has(p.href) && !permitted(p.href, can)).map((p) => p.href);
  expect(missing.sort()).toEqual(['#/investigate/events', '#/investigate/playback']);
  expect(needOf('#/investigate/events')).toEqual(['events.read']);
  expect(needOf('#/investigate/playback')).toEqual(['video.playback']);
  expect(recordingsClosed(dana.access), 'her recording page is chosen: the recorder lines keep their recordings').toBe(false);
  const uri = subjectOf('uri');
  expect(pages.filter((p) => !permitted(p.href, canOf(uri)))).toEqual([]);
});

test('the sample data names real pages only', () => {
  for (const h of NEW_PAGES) expect(known.has(h), h).toBe(true);
  for (const s of SUBJECTS) for (const h of [...s.access.open, ...s.access.closed]) expect(known.has(h), `${s.id} ${h}`).toBe(true);
});

test('the list flows down columns without a scroll: nothing lost, no column too long, no heading alone at its end', () => {
  const settings = areas.find((a) => a.id === 'system');
  const security = areas.find((a) => a.id === 'security');
  for (const area of [settings, security]) {
    for (const [rows, cols] of [[6, 1], [9, 2], [12, 3], [30, 3]] as const) {
      const sheets = flow(area?.groups ?? [], rows, cols);
      const cells = sheets.flat(2);
      expect(cells.filter((c) => c.kind === 'page').length).toBe(area?.groups.reduce((n, g) => n + g.pages.length, 0));
      for (const sheet of sheets) {
        expect(sheet.length).toBeLessThanOrEqual(cols);
        for (const col of sheet) {
          expect(col.length).toBeLessThanOrEqual(rows);
          expect(col.at(-1)?.kind).toBe('page');
        }
      }
    }
  }
  const three: PageGroup[] = ['a', 'b', 'c'].map((id) => ({ id, label: id, pages: [{ href: `#/${id}`, label: id, also: [] }] }));
  expect(flow(three, 10, 3)[0]?.length, 'with room for it, a column for every group').toBe(3);
});

test('search finds a page by its name, its group or its area', () => {
  const hit = search(areas, 'ניגון');
  expect(hit.flatMap((g) => g.pages.map((p) => p.href))).toContain('#/investigate/playback/sync');
  expect(search(areas, 'חקירה').flatMap((g) => g.pages).length).toBeGreaterThan(9);
  expect(search(areas, 'אין־דף־כזה')).toEqual([]);
});

test('an export brings the recordings and leaves with them', () => {
  const none = { live: false, rec: false, exp: false };
  expect(setRight(none, 'exp', true)).toEqual({ live: false, rec: true, exp: true });
  expect(setRight({ live: true, rec: true, exp: true }, 'rec', false)).toEqual({ live: true, rec: false, exp: false });
  expect(tick(['a', 'b'], (h) => h === 'a')).toBe('some');
});

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
test('the mockup is fetched only when its address is opened, and the menu does not name it', () => {
  const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
  expect(read('shell/lazy-screens.ts')).toContain("'page-access-mockup': () => import('../page-access/page-access-mockup')");
  expect(read('shell/sw-app.ts')).not.toMatch(/import[^\n]*page-access/);
  expect(read('shell/nav.ts')).not.toContain('page-access');
  expect(read('screens/system-index.ts')).not.toContain('page-access');
});
