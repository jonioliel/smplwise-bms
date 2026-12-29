import { expect, test } from '@playwright/test';
import { scopeTree, type SiteBuilding } from '../src/api/home-site';
import type { DeviceTree } from '../src/api/devices';
import { groupRooms } from '../src/api/sub-areas';
import { divided, json, open, PC, room, tree } from './floor-sub-areas-2850-mocks';
import { settle } from './helpers/settle';

// FLOOR-SUBAREAS-2850: the sub-areas beside what was there before them - several buildings, the order set for the tiles of a floor, the room's picker.
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-sub-areas-logic-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(120_000);

test('a floor shared by two buildings: each shows its own rooms, and a sub-area with none of them is left out', () => {
  const only = (ids: string[]) => {
    const f = scopeTree(tree(divided()) as unknown as DeviceTree, { id: 'b', floors: [], areaIds: new Set(ids) } as unknown as SiteBuilding).floors.find((x) => x.floor_id === 'f2')!;
    const g = groupRooms(f.areas, f.sub_areas);
    return g && { subs: g.subs.map((x) => [x.sub.sub_area_id, x.areas.map((a) => a.area_id)]), loose: g.loose.map((a) => a.area_id) };
  };
  expect(only(['r12', 'r17', 'office'])).toEqual({ subs: [['s1', ['r12']], ['s2', ['r17']]], loose: ['office'] });
  expect(only(['r17', 'r18', 'office'])).toEqual({ subs: [['s2', ['r17', 'r18']]], loose: ['office'] });
  expect(only(['office', 'balcony']), 'no sub-area is left: drawn as a floor that is not divided').toBeNull();
});

test.describe('the picker of the room', () => {
  test.use(PC);
  test('the sub-areas are in the order that was set, one without a place comes last, and their rooms are by number', async ({ page }) => {
    const at: Record<string, object> = { r12: { sub_area_id: 'a', name: 'אגף א', position: 1 }, r17: { sub_area_id: 'b', name: 'אגף ב', position: 0 }, r19: { sub_area_id: 'c', name: 'אגף 0' }, r18: { sub_area_id: 'b', name: 'אגף ב', position: 0 }, r13: { sub_area_id: 'a', name: 'אגף א', position: 1 } };
    const of = (id: string) => (at[id] ? { sub_area: at[id] } : {});
    await open(page, '/devices/areas/r17', {}, (p, route) => {
      if (p !== 'devices/areas/r17') return null;
      const r = room(null, 'r17');
      return json(route, { ...r, area: { ...r.area, ...of('r17') }, floor_areas: r.floor_areas.map((a) => ({ ...a, ...of(a.area_id) })) });
    });
    await page.locator('devices-area-nav [data-crumb="area"]').first().click();
    const menu = page.locator('[data-nav-menu="area"]');
    await expect(menu).toBeVisible();
    expect(await menu.locator('.head').allTextContents()).toEqual(['אגף ב', 'אגף א', 'אגף 0', 'בלי תת אזור']);
    expect(await menu.locator('[data-nav-option]').evaluateAll((els) => els.map((e) => e.getAttribute('data-nav-option')))).toEqual(['r17', 'r18', 'r12', 'r13', 'r19', 'office', 'balcony']);
  });
});

test.describe('a floor whose tiles were arranged', () => {
  test.use(PC);
  const place = (n: number, hidden = false) => ({ x: (n % 4) * 3, y: Math.floor(n / 4) * 12, w: 3, h: 10, text: 'md', bg: null, border: null, title: null, icon: null, hidden, hidden_entities: [] });
  test('inside a sub-area the rooms keep that order, and a tile that was hidden stays hidden', async ({ page }) => {
    const items = Object.fromEntries(['r19', 'r18', 'r17', 'r13', 'r12', 'office', 'balcony'].map((id, n) => [`area:${id}`, place(n, id === 'r18')]));
    await page.addInitScript(() => localStorage.setItem('sw.devices.layout', 'tiles'));
    await open(page, '/devices/building', {}, (p, route) => (p.startsWith('devices/layouts/building/')
      ? json(route, { scope: 'building', id: 'main', desktop: { layout: { v: 2, cols: 12, items }, revision: 1, updated_by: null, updated_at: '2026-12-28T10:00:00+02:00' }, phone: null, can_edit: false }) : null));
    const ids = (sub: string) => page.locator(`[data-tile-sub="${sub}"] a[data-area]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-area')));
    await expect(page.locator('[data-tile-sub="s2"] [aria-expanded]'), 'the number of the rooms is of the tiles that are shown').toContainText('2 חדרים');
    for (const id of ['s1', 's2']) await page.locator(`[data-tile-sub="${id}"] [aria-expanded]`).click();
    await expect(page.locator('[data-tile-sub="s2"] a[data-area]')).toHaveCount(2);
    expect(await ids('s2')).toEqual(['r19', 'r17']);
    expect(await ids('s1')).toEqual(['r13', 'r12']);
    expect(await ids('none')).toEqual(['office', 'balcony']);
  });
});

test.describe('a floor whose tiles were hidden', () => {
  test.use(PC);
  test('a sub-area and the rooms in none have no heading when every tile of theirs is hidden', async ({ page }) => {
    const hidden = { x: 0, y: 0, w: 3, h: 10, text: 'md', bg: null, border: null, title: null, icon: null, hidden: true, hidden_entities: [] };
    const items = Object.fromEntries(['r12', 'r13', 'office', 'balcony'].map((id) => [`area:${id}`, hidden]));
    await page.addInitScript(() => localStorage.setItem('sw.devices.layout', 'tiles'));
    await open(page, '/devices/building', {}, (p, route) => (p.startsWith('devices/layouts/building/')
      ? json(route, { scope: 'building', id: 'main', desktop: { layout: { v: 2, cols: 12, items }, revision: 1, updated_by: null, updated_at: '2026-12-28T10:00:00+02:00' }, phone: null, can_edit: false }) : null));
    await expect(page.locator('[data-tile-sub="s2"] [aria-expanded]')).toContainText('3 חדרים');
    await expect(page.locator('[data-tile-sub]')).toHaveCount(1);
  });
});

test.describe('a sub-area that is gone while it is chosen', () => {
  test.use(PC);
  test('the whole floor is shown again, never an empty screen', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sw.devices.layout', 'cards'));
    const w = await open(page, '/devices/building');
    await page.locator('[data-devices-tree] [data-tree-select="s1"]').click();
    const rows = page.locator('[data-floor-card="f2"] [data-area-row]');
    await expect(rows).toHaveCount(2);
    w.division = null;
    await page.locator('devices-building').evaluate((el) => (el as unknown as { load(): Promise<void> }).load());
    await expect(rows).toHaveCount(7);
    await expect(page.locator('[data-tree-select="f2"]')).toHaveAttribute('aria-current', 'true');
  });
});

test.describe('a floor of forty rooms, the sub-areas closed', () => {
  const rooms = Array.from({ length: 40 }, (_, i) => ({ id: `r${201 + i}`, name: i < 38 ? `חדר ${201 + i}` : ['מזכירות', 'מרפסת'][i - 38]! }));
  const big = () => {
    const t = tree(divided());
    const f = t.floors.find((x) => x.floor_id === 'f2')!;
    const one = f.areas[0]!;
    return { ...t, floors: [t.floors[0]!, { ...f, areas: rooms.map((r) => ({ ...one, area_id: r.id, name: r.name })), sub_areas: [0, 10, 20, 30].map((at) => ({ sub_area_id: `s${at}`, name: `חדרים ${201 + at}-${Math.min(210 + at, 238)}`, area_ids: rooms.slice(at, Math.min(at + 10, 38)).map((r) => r.id) })) }] };
  };
  for (const [width, height] of [[1440, 900], [1366, 768], [1024, 768]] as const)
    for (const kind of ['cards', 'tiles'])
      test(`${kind} ${width}x${height}: the floor fits the screen without a scroll`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.addInitScript((k) => localStorage.setItem('sw.devices.layout', k), kind);
        await open(page, '/devices/building', {}, (p, route) => (p === 'devices/tree' ? json(route, big()) : null));
        await page.locator('[data-tree-select="f2"]').click();
        await expect(page.locator(kind === 'cards' ? '[data-floor-card="f2"] [data-card-sub]' : '[data-tile-sub] [data-card-sub]')).toHaveCount(4);
        await settle(page);
        const over = () => page.evaluate(() => { const n = document.querySelector('sw-app')!.shadowRoot!.querySelector('main'); return n ? n.scrollHeight - n.clientHeight : -1; });
        await expect.poll(over, { timeout: 8_000 }).toBeLessThanOrEqual(1);
        expect(await over(), 'the page area was found').toBeGreaterThanOrEqual(0);
      });
});
