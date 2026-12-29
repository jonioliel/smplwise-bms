import { expect, test, type Page, type Route } from '@playwright/test';
import { NOW, NO_SUB, PC, PHONE, S1, S2, divided, inside, install, json, nameOf, open, subOf, tree, type Division, type Extra } from './floor-sub-areas-2850-mocks';
import { installElectricityMock } from './electricity-mocks';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { installWaterMock } from './wkwater-mocks';
import { STATIONS, installStationsMock, newMock } from './wiskey-stations-mocks';

// FLOOR-SUBAREAS-2850, first stage, part B (the settings screen, the trees that filter a list by its place). RED until the screens are written; the
// cases of a floor that is not divided are green before and after. The contract is in floor-sub-areas-2850-mocks.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-sub-areas-filters-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(120_000);
const sorted = (l: readonly string[]) => [...l].sort();

// ---------------------------------------------------------------- the settings screen
const SETTINGS = '/system/diagnostics?tab=buildings';
const editor = (page: Page) => page.locator('sub-areas-editor');
const ticked = async (page: Page, range: string) => {
  await editor(page).locator('[data-q]').fill(range);
  await editor(page).locator('[data-all]').click();
};
const roomsShown = (page: Page) => editor(page).locator('[data-room]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('data-room')!));

test.describe('settings, desktop', () => {
  test.use(PC);

  for (const buildings of [1, 2])
    test(`the screen is offered on a site of ${buildings === 1 ? 'one building' : 'two buildings'}`, async ({ page }) => {
      await open(page, SETTINGS, { buildings });
      await expect(editor(page)).toBeVisible();
    });

  test('a floor that is not divided: every room is listed, and looking saves nothing', async ({ page }) => {
    const w = await open(page, SETTINGS, { division: null });
    await expect(editor(page).locator('[data-room="r12"]')).toBeVisible();
    expect(await roomsShown(page)).toHaveLength(7);
    expect(w.moves).toEqual([]);
  });

  test('a group moves together in one request, and the undo puts every room back where it was', async ({ page }) => {
    const before = divided();
    const w = await open(page, SETTINGS);
    await ticked(page, '13-18'); // rooms 13, 17 and 18: from two different sub-areas
    expect(sorted(await roomsShown(page))).toEqual(['r13', 'r17', 'r18']);
    await editor(page).locator('[data-to="s1"]').click();
    await expect.poll(() => inside(w.division!, 's1')).toEqual(['r12', 'r13', 'r17', 'r18']);
    expect(w.moves, 'one request for the whole group').toHaveLength(1);
    await editor(page).locator('[data-undo]').click();
    await expect.poll(() => w.division).toEqual(before);
    await editor(page).locator('[data-show="s2"]').click();
    expect(sorted(await roomsShown(page))).toEqual(['r17', 'r18', 'r19']);
  });

  test('a room without a sub-area does not disappear: it is in the full list and in its own', async ({ page }) => {
    const w = await open(page, SETTINGS);
    await editor(page).locator('[data-show="none"]').click();
    expect(sorted(await roomsShown(page))).toEqual(['balcony', 'office']);
    await editor(page).locator('[data-show="all"]').click();
    expect(await roomsShown(page)).toHaveLength(7);
    await ticked(page, '12');
    await editor(page).locator('[data-to="none"]').click();
    await expect.poll(() => w.moves.at(-1)).toEqual({ sub_area_id: null, area_ids: ['r12'] });
    await editor(page).locator('[data-show="none"]').click();
    expect(sorted(await roomsShown(page))).toEqual(['balcony', 'office', 'r12']);
  });

  test('a refused move says so, moves nothing on the screen and offers no undo', async ({ page }) => {
    const w = await open(page, SETTINGS, { refuseNext: true });
    await ticked(page, '17-19');
    await editor(page).locator('[data-to="s1"]').click();
    await expect.poll(() => w.moves.length).toBe(1);
    await expect(editor(page)).toContainText('שום חדר לא הועבר');
    await expect(editor(page).locator('[data-undo]')).toHaveCount(0);
    await editor(page).locator('[data-show="s1"]').click();
    expect(sorted(await roomsShown(page))).toEqual(['r12', 'r13']);
  });
});

test.describe('settings, phone', () => {
  test.use(PHONE);
  test('a group moves through the sheet, and the undo brings it back', async ({ page }) => {
    const before = divided();
    const w = await open(page, SETTINGS);
    await editor(page).locator('.phone sw-segmented button').nth(1).click();
    await ticked(page, '17-19');
    await editor(page).locator('[data-move]').click();
    await page.locator('[data-to-sheet="s1"]').click();
    await expect.poll(() => inside(w.division!, 's1')).toEqual(['r12', 'r13', 'r17', 'r18', 'r19']);
    await editor(page).locator('[data-undo]').click();
    await expect.poll(() => w.division).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

// ---------------------------------------------------------------- the lists that a place filters: one row in each of four rooms
const WHERE = ['r12', 'r13', 'r17', 'balcony'] as const;
const rowOf = (d: Division | null, id: string) => ({ area_id: id, area_name: nameOf(id), floor_id: 'f2', floor_name: 'קומה 2', ...subOf(d, id) });
interface List {
  name: string;
  hash: string;
  start: (page: Page, d: Division | null) => Promise<unknown>;
  tree: string;
  /** The rooms of the rows that are listed now. */
  listed: (page: Page) => Promise<string[]>;
}
const attr = (sel: string, name: string) => (page: Page) => page.locator(`${sel}:visible`).evaluateAll((els, n) => els.map((e) => e.getAttribute(n)!.replace(/^x-/, '')), name);
const byText = (sel: string) => async (page: Page) => { const said = await page.locator(`${sel}:visible`).allInnerTexts(); return said.map((t) => WHERE.find((id) => t.includes(`פריט ${id}`)) ?? t); };
const answer = (extra: (d: Division | null) => Extra) => (page: Page, d: Division | null) => install(page, { division: d }, extra(d));

const METER = { status: 'active', status_reason: null, revision: 1, last_report_at: NOW, device_id: null, device_name: null, place: null, state: 'reporting' };
const CAM = { recorder_id: 'r1', recorder_name: 'מקליט', name_source: 'nvr', alias: null, enabled: true, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: ['f2'] };
const RANGE = { from: '2026-12-21T08:00:00Z', to: '2026-12-28T08:00:00Z' };
const insights = (d: Division | null): Extra => (p, route) => {
  if (p === 'insights/status') return json(route, { doors: true, waste: true, report: true });
  if (p === 'insights/doors') return json(route, { ...RANGE, window: { before_s: 30, after_s: 10 }, configured: true, ranking: [], total: { openings: 4, explained: 0, unexplained: 4, unverifiable: 0 },
    doors: WHERE.map((id) => ({ key: id, name: `פריט ${id}`, area: nameOf(id), floor: 'קומה 2', ...subOf(d, id), openings: 1, explained: 0, unexplained: 1, unverifiable: 0, judgeable: true, items_more: 0, by_reason: { lock: 0, unlocked: 0, command: 0, rex: 0, window: 0 },
      items: [{ at: '2026-12-27T08:00:00Z', duration_s: 20, open_at_end: false, verdict: 'unexplained', why: null }] })) });
  if (p === 'insights/waste') return json(route, { ...RANGE, zone: 'Asia/Jerusalem', night: { from: '22:00', to: '06:00' }, energy: { available: false, meters: 0, items: [] },
    devices: { items_more: 0, judged: 4, truncated: false, minutes: { empty_room: 400, after_hours: 0 }, items: WHERE.map((id) => ({ key: id, kind: 'empty_room', name: `פריט ${id}`, area: nameOf(id), floor: 'קומה 2', ...subOf(d, id), domain: 'light', minutes: 100, segments: 1, longest_min: 100,
      first_at: '2026-12-27T08:00:00Z', last_at: '2026-12-27T10:00:00Z' })) } });
  return null;
};
const stations = async (page: Page, d: Division | null) => {
  await installStationsMock(page, newMock({ stations: WHERE.map((id, i) => ({ ...STATIONS[1]!, id: `x-${id}`, name: `פריט ${id}`, camera_entity: `camera.${id}`, area: id, locks: [], call_state: 'idle', last_seen: NOW, firmware: `1.${i}` })) }));
  await page.route('**/api/v1/devices/tree', (r: Route) => json(r, tree(d)));
};

const LISTS: List[] = [
  { name: 'the stations', hash: '/wiskey/devices', start: stations, tree: '[data-wk-tree]', listed: attr('wiskey-stations [data-wk-station]', 'data-wk-station') },
  { name: 'the live wall', hash: '/live/wall', tree: '[data-wall-place-tree]', listed: attr('live-wall sw-camera-tile[data-cam]', 'data-cam'),
    start: answer((d) => (p, route) => (p === 'cameras' ? json(route, { cameras: WHERE.map((id, i) => ({ ...CAM, id: `x-${id}`, channel: i + 1, name: `פריט ${id}`, sort_order: i, room_id: id })), recorder: null, recorders: [{ id: 'r1', name: 'מקליט' }], can_sync: false, media: {},
      floors: [{ id: 'f2', name: 'קומה 2' }], rooms: WHERE.map((id) => ({ id, name: nameOf(id), floor_id: 'f2', ...subOf(d, id) })) }) : p === 'events' ? json(route, { events: [], types: [], ingest: {}, next_cursor: null }) : null)) },
  { name: 'the doors', hash: '/tickets/reports/doors', start: answer(insights), tree: '[data-insight-tree]', listed: byText('[data-door-row]') },
  { name: 'the waste', hash: '/tickets/reports/waste', start: answer(insights), tree: '[data-insight-tree]', listed: (page) => page.locator('[data-waste-row]:visible').allInnerTexts().then((l) => l.map((t) => WHERE.find((id) => t.includes(nameOf(id))) ?? t)) },
  { name: 'the electricity meters', hash: '/infra/electricity/meters', tree: '[data-area-tree]', listed: attr('[data-meters-table] tbody [data-meter]', 'data-meter'),
    start: async (page, d) => { await installElectricityMock(page); await page.route('**/api/v1/energy/meters', (r) => json(r, { stale_after_minutes: 30, items: WHERE.map((id) => ({ ...METER, ...rowOf(d, id), id: `x-${id}`, display_name: `פריט ${id}`, entity_name: null, source_ref: `sensor.${id}`, unit: 'kWh',
      value_kwh: 100, today_kwh: 1, month_kwh: 10, ratio: 1, main: false, accounts_count: 0 })) })); } },
  { name: 'the water meters', hash: '/infra/water/meters', tree: '[data-area-tree]', listed: attr('[data-meters-table] tbody [data-meter]', 'data-meter'),
    start: async (page, d) => { await installWaterMock(page); await page.route('**/api/v1/infra/water/meters', (r) => json(r, { items: WHERE.map((id) => ({ ...METER, ...rowOf(d, id), id: `x-${id}`, display_name: `פריט ${id}`, medium: 'water', kind: 'sub', unit: 'L', max_flow_lph: null, created_at: NOW,
      retired_at: null, muted_until: null, value_l: 1000, today_l: 10, month_l: 100, source_ref: `sensor.${id}` })) })); } },
];
const go = async (page: Page, l: List, d: Division | null, query = '') => {
  await page.addInitScript(() => { localStorage.setItem('sw.elec.meters.view', 'table'); localStorage.setItem('sw.water.meters.view', 'table'); });
  await serveApp(page, NOW);
  await l.start(page, d);
  await page.goto(`${ORIGIN}/?design=a&skin=classic&scheme=light#${l.hash}${query}`);
  await expect.poll(() => l.listed(page).then(sorted), { timeout: 45_000 }).toEqual(sorted(WHERE));
};

test.describe('the filter trees', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });
  for (const l of LISTS) {
    const part = (page: Page) => page.locator(l.tree);
    const sub = (page: Page, name: string) => part(page).locator('[data-place-row^="sub:"]').filter({ hasText: name });

    test(`${l.name}: a floor that is not divided lists its rooms as today`, async ({ page }) => {
      await go(page, l, null);
      const rows = await part(page).locator('[data-place-row]').evaluateAll((els) => els.map((e) => e.querySelector('.name')?.textContent?.trim()));
      expect(rows.length, rows.join(' | ')).toBe(2 + WHERE.length); // everything, the floor, its four rooms
      for (const id of WHERE) expect(rows).toContain(nameOf(id));
      await expect(part(page).locator('[data-place-row^="sub:"]')).toHaveCount(0);
      await expect(part(page)).not.toContainText(NO_SUB);
    });

    test(`${l.name}: the number beside a sub-area is what the list holds once it is chosen, and a room without one stays in the tree`, async ({ page }) => {
      await go(page, l, divided());
      await expect(sub(page, S1.name).locator('.n')).toHaveText('2');
      await expect(sub(page, S2.name).locator('.n')).toHaveText('1');
      await expect(part(page).locator('[data-place-row]').filter({ hasText: nameOf('balcony') })).toBeVisible();
      await sub(page, S1.name).locator('[data-place-pick]').click();
      await expect.poll(() => l.listed(page).then(sorted)).toEqual(['r12', 'r13']);
      await part(page).locator('[data-place-row]').filter({ hasText: nameOf('balcony') }).locator('[data-place-pick]').click();
      await expect.poll(() => l.listed(page).then(sorted)).toEqual(['balcony']);
    });
  }

  // each of these remembers what is folded; the insights do not
  const OLD: Record<string, [key: string, folded: string]> = {
    'the stations': ['sw.wiskey.stations.treeCollapsed', '["floor:f2"]'], 'the live wall': ['sw.wall.tree_folded', 'f2'],
    'the electricity meters': ['sw.elec.meters.collapsed', '["f2"]'], 'the water meters': ['sw.water.meters.collapsed', '["f2"]'],
  };
  for (const l of LISTS.filter((x) => OLD[x.name]))
    test(`${l.name}: what one person opened and folded is not what another one sees in the same browser`, async ({ page }) => {
      const [old, folded] = OLD[l.name]!;
      const part = page.locator(l.tree);
      const floor = part.locator('[data-place-fold]').first();
      const sub = part.locator('[data-place-fold^="sub:"]').filter({ visible: true }).first();
      const looks = (f: string, r: string | null) => expect.poll(async () => [await floor.getAttribute('aria-expanded'), (await sub.count()) ? await sub.getAttribute('aria-expanded') : null]).toEqual([f, r]);
      // the answers of each mock stay as they are, only the person changes
      await page.addInitScript(() => {
        const real = window.fetch;
        window.fetch = async (...a) => {
          const res = await real(...a);
          if (!/\/api\/v1\/me$/.test(new URL(res.url).pathname)) return res;
          const body = await res.json();
          const [id, late] = (localStorage.getItem('who') ?? 'dana 0').split(' ');
          await new Promise((ok) => setTimeout(ok, Number(late)));
          return Response.json({ ...body, user: { ...body.user, id } });
        };
      });
      const back = async (id: string, wait = 0) => { await page.evaluate((v) => localStorage.setItem('who', v), `${id} ${wait}`); await page.reload(); await expect(floor).toBeVisible({ timeout: 45_000 }); };
      await page.addInitScript(([k, v]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem(k!, v!); } }, [old, folded]);
      await go(page, l, divided());
      await looks('false', null); // what was folded before the person was in the key
      await floor.click();
      await looks('true', 'false');
      await sub.click();
      await looks('true', 'true');
      await back('ron');
      await looks('false', null);
      await back('dana', 1500); // the screen may be up before it is known who looks
      await looks('true', 'true');
      expect(await page.evaluate((k) => localStorage.getItem(k), old), 'nothing is written without the person').toBe(folded);
      expect(await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)), old)).toEqual(expect.arrayContaining([old, `${old}.dana`]));
    });

  for (const l of LISTS.slice(2, 4))
    test(`${l.name}: a room of a sub-area that is folded in the tree is named above the list once it is chosen`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await go(page, l, divided());
      const pick = page.locator('[data-place-select] select');
      await pick.selectOption((await pick.locator('option').filter({ hasText: nameOf('r12') }).getAttribute('value'))!);
      await expect.poll(() => l.listed(page).then(sorted)).toEqual(['r12']);
      await expect(page.locator('.head p.sub')).toContainText(nameOf('r12'));
    });

  for (const l of LISTS.slice(4))
    test(`${l.name}: a saved address of a sub-area that was deleted shows the whole list, not an empty one`, async ({ page }) => {
      await go(page, l, divided(), '?area=sub:gone');
      await expect(page.locator(l.tree)).toBeVisible();
    });
});
