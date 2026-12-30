import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// WALL-ROOMS-2630 (frontend hook, on pilot/CAMWALL-REDESIGN-2630): GET /cameras gives each camera its room and the list its rooms.
// The wall's tree shows the rooms under their floors (a floor with rooms folds), the rooms of cameras on no floor as rows of their own;
// a room row narrows the wall and the choice survives a reload; the laptop's dropdown and the phone's picker list the rooms too.
// A server that sends no rooms keeps the floors-only tree.

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }];
const ROOMS = [
  { id: 'lobby', name: 'לובי', floor_id: 'f1' },
  { id: 'yard', name: 'חצר', floor_id: 'f1' },
  { id: 'office', name: 'משרד', floor_id: 'f2' },
  { id: 'shed', name: 'מחסן', floor_id: null },
];
const PERMS = ['video.live', 'events.read', 'playback.view'];

/** 24 cameras: 1-10 on f1 (1-4 lobby, 5-7 yard, 8-10 no room), 11-20 on f2 (11-16 office, 17-20 no room), 21-24 on no floor (21-23 shed) */
function cameras() {
  return Array.from({ length: 24 }, (_, i) => {
    const n = i + 1;
    const floor = n <= 10 ? 'f1' : n <= 20 ? 'f2' : null;
    const room = n <= 4 ? 'lobby' : n <= 7 ? 'yard' : n <= 10 ? null : n <= 16 ? 'office' : n <= 20 ? null : n <= 23 ? 'shed' : null;
    return {
      id: `c${n}`, recorder_id: 'r1', recorder_name: 'מקליט ראשי', channel: n, name: `מצלמה ${n}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
      main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: floor ? [floor] : [], room_id: room,
    };
  });
}

async function mock(page: Page, o: { rooms?: boolean; floors?: boolean } = {}) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('sw.test.keep')) return; // a reload keeps what the test chose
    for (const k of ['sw.wall.count', 'sw.wall.cols', 'sw.wall.recorder', 'sw.wall.area', 'sw.wall.mode', 'sw.wall.view', 'sw.wall.tree', 'sw.wall.tree_folded', 'sw.wall.focus_n', 'sw.wall.floors', 'sw.wall.events']) localStorage.removeItem(k);
    sessionStorage.setItem('sw.test.keep', '1');
  });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, bootstrap: false });
    if (p === 'cameras') {
      const rooms = o.rooms === false ? undefined : ROOMS;
      const list = cameras().map((c) => (o.rooms === false ? { ...c, room_id: undefined } : c)).map((c) => (o.floors === false ? { ...c, floor_ids: [] } : c));
      return json({ cameras: list, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }], floors: o.floors === false ? [] : FLOORS, ...(rooms ? { rooms } : {}), can_sync: false, media: {} });
    }
    if (p === 'events') return json({ events: [], types: [], ingest: {}, next_cursor: null });
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

const tiles = (page: Page) => page.locator('live-wall sw-camera-tile[data-cam]');
const tree = (page: Page) => page.locator('live-wall [data-wall-place-tree]');

async function openWall(page: Page) {
  await page.goto('/?design=a#/live/wall');
  await expect(tiles(page).first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

const ids = (page: Page) => tiles(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-cam')));

test.describe('WALL-ROOMS-2630: the rooms on the wall', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('the tree (1920): rooms under their floors, a room of cameras on no floor as its own row; a room narrows the wall, survives a reload; a floor folds', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the side tree is a large screen\'s');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mock(page);
    await openWall(page);
    const rows = await tree(page).locator('[data-place-row]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-place-row')}=${e.querySelector('.n')?.textContent?.trim()}`));
    expect(rows).toEqual(['all=24', 'f1=10', 'room:f1:lobby=4', 'room:f1:yard=3', 'f2=10', 'room:f2:office=6', 'room::shed=3']);
    // a floor with rooms is a folding row; its rooms are one step in
    await expect(tree(page).locator('[data-place-fold="f1"]')).toHaveAttribute('aria-expanded', 'true');
    await expect(tree(page).locator('[data-place-pick="room:f1:lobby"]')).toHaveClass(/depth-1/);
    await expect(tree(page).locator('[data-place-pick="room::shed"]')).not.toHaveClass(/depth-1/);
    // a room narrows the wall to its cameras
    await tree(page).locator('[data-place-pick="room:f1:yard"]').click();
    await expect(tiles(page)).toHaveCount(3);
    expect(await ids(page)).toEqual(['c5', 'c6', 'c7']);
    await expect(tree(page).locator('[data-place-pick="room:f1:yard"]')).toHaveAttribute('aria-current', 'true');
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.area'))).toBe('room:f1:yard');
    // the choice is kept across a reload (load() keeps a room whose room and floor are still listed)
    await page.reload();
    await expect(tiles(page)).toHaveCount(3, { timeout: 30_000 });
    expect(await ids(page)).toEqual(['c5', 'c6', 'c7']);
    // the room of the cameras that are on no floor
    await tree(page).locator('[data-place-pick="room::shed"]').click();
    await expect(tiles(page)).toHaveCount(3);
    expect(await ids(page)).toEqual(['c21', 'c22', 'c23']);
    // the floor row still shows the whole floor (its cameras without a room too)
    await tree(page).locator('[data-place-pick="f2"]').click();
    await expect(tiles(page)).toHaveCount(10);
    // folding a floor hides its rooms and is remembered on this device
    await tree(page).locator('[data-place-fold="f1"]').click();
    await expect(tree(page).locator('[data-place-fold="f1"]')).toHaveAttribute('aria-expanded', 'false');
    await expect(tree(page).locator('[data-place-row="room:f1:lobby"]')).toHaveCount(0);
    await expect(tree(page).locator('[data-place-row="room:f2:office"]')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('sw.wall.tree_folded.u'))).toBe('["f1"]'); // FLOOR-SUBAREAS-2850: each person's own
    await page.reload();
    await expect(tree(page).locator('[data-place-fold="f1"]')).toHaveAttribute('aria-expanded', 'false', { timeout: 30_000 });
    await settle(page);
    // nothing scrolls
    const over = await page.evaluate(() => ({ y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    expect(over.y).toBeLessThanOrEqual(1);
    expect(over.x).toBeLessThanOrEqual(0);
  });

  test('a site whose cameras are on no floor: two rooms or more give the tree, the rooms are its rows', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the side tree is a large screen\'s');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mock(page, { floors: false });
    await openWall(page);
    const rows = await tree(page).locator('[data-place-row]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-place-row')}=${e.querySelector('.n')?.textContent?.trim()}`));
    expect(rows).toEqual(['all=24', 'room::lobby=4', 'room::yard=3', 'room::office=6', 'room::shed=3']);
    await tree(page).locator('[data-place-pick="room::office"]').click();
    await expect(tiles(page)).toHaveCount(6);
  });

  test('a server that sends no rooms: the tree stays floors only', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the side tree is a large screen\'s');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await mock(page, { rooms: false });
    await openWall(page);
    const rows = await tree(page).locator('[data-place-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-place-row')));
    expect(rows).toEqual(['all', 'f1', 'f2']);
    await expect(tree(page).locator('[data-place-fold]')).toHaveCount(0);
  });

  test('the laptop / tablet dropdown and the phone picker list the rooms; a room narrows the wall and survives a reload', async ({ page }, info) => {
    await mock(page);
    await openWall(page);
    const phone = info.project.name === 'mobile';
    if (phone) {
      const select = page.locator('live-wall select[data-wall-area]');
      const groups = await select.locator('optgroup').evaluateAll((els) => els.map((e) => `${e.getAttribute('label')}: ${[...e.querySelectorAll('option')].map((o) => o.textContent?.trim()).join(', ')}`));
      expect(groups).toEqual(['קומות: קומת כניסה, קומה 1', 'קומת כניסה · חדרים: לובי, חצר', 'קומה 1 · חדרים: משרד', 'חדרים: מחסן']);
      await select.selectOption('f:room:f1:lobby');
    } else {
      const dd = page.locator('live-wall sw-dropdown[data-wall-area]');
      await expect(dd).toBeVisible();
      const items = await dd.evaluate((el) => (el as unknown as { items: { id: string; group?: string; count?: number }[] }).items.map((i) => `${i.id}|${i.group ?? ''}|${i.count}`));
      expect(items).toEqual(['all||24', 'f:f1|קומות|10', 'f:f2|קומות|10', 'f:room:f1:lobby|קומת כניסה · חדרים|4', 'f:room:f1:yard|קומת כניסה · חדרים|3', 'f:room:f2:office|קומה 1 · חדרים|6', 'f:room::shed|חדרים|3']);
      await dd.evaluate((el) => el.dispatchEvent(new CustomEvent('change', { detail: { id: 'f:room:f1:lobby' } })));
    }
    await expect(tiles(page)).toHaveCount(4);
    expect(await ids(page)).toEqual(['c1', 'c2', 'c3', 'c4']);
    await page.reload();
    await expect(tiles(page)).toHaveCount(4, { timeout: 30_000 });
    if (phone) await expect(page.locator('live-wall select[data-wall-area]')).toHaveValue('f:room:f1:lobby');
    else expect(await page.locator('live-wall sw-dropdown[data-wall-area]').evaluate((el) => (el as unknown as { value: string }).value)).toBe('f:room:f1:lobby');
    const over = await page.evaluate(() => ({ y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    expect(over.y).toBeLessThanOrEqual(1);
    expect(over.x).toBeLessThanOrEqual(0);
  });
});
