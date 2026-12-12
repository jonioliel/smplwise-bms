import { test, expect, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

// CAMWALL-FOLLOWUP-2631 (the follow-ups of CAMWALL-REDESIGN-2630 step 4, "not built / left as is"), on desktop / tablet / mobile:
//  1. the room control in the camera's settings drawer (WALL-ROOMS-2630 `GET / PUT / DELETE /cameras/{id}/room`, sources.configure):
//     the choice shows at once and is saved (a room, "ללא חדר", back to automatic), the camera list is read again so the wall's tree
//     follows; a refused save puts the old choice back and says why ("unknown area" re-reads the choices); a viewer without the
//     permission has no room row and makes no room request;
//  2. the kiosk's `area=` address with a room (`room:<floor>:<room>`, `room::<room>`) shows exactly the wall's cameras for that filter,
//     names the area in its title, and says so when the area is gone;
//  3. the demo (no backend): the area tree / area dropdown / phone picker list the demo floors' rooms and a room narrows the wall.
// Mocked API (page.route) for 1 and 2; nothing mocked for 3 (demo mode).
//   npx playwright test tests/evidence-camwall-followup-2631.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const BASE_PERMS = ['video.live', 'events.read', 'playback.view'];
const ADMIN = [...BASE_PERMS, 'sources.configure'];

const err = (code: string, message: string) => ({ code, user_message: message, retryable: false, correlation_id: 'x', details: code === 'area_unknown' ? { fields: ['area_id'] } : {} });

function deferred() {
  let open!: () => void;
  const promise = new Promise<void>((r) => (open = r));
  return { promise, open };
}

// ---------------------------------------------------------------- 1. the room control

/** 12 cameras: c1-c6 on the entrance floor (c1-c3 in the lobby), c7-c12 on floor 1 (c7-c9 in the office); c5 is on the entrance floor in
 * no room until the test gives it one. */
const CAM_FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }];
const CHOICES = [
  { id: 'lobby', name: 'לובי', floor_name: 'קומת כניסה' },
  { id: 'office', name: 'משרד', floor_name: 'קומה 1' },
  { id: 'kitchen', name: 'מטבחון', floor_name: 'קומה 1' },
  { id: 'yard', name: 'חצר', floor_name: null },
];

interface RoomSeen {
  writes: string[];
  roomReads: number;
  listReads: number;
  /** the next write waits for this gate (the test opens it) */
  gate: ReturnType<typeof deferred> | null;
  /** the next write is refused */
  fail: '' | 'server' | 'area_unknown';
}

async function mockCamera(page: Page, perms: string[]): Promise<RoomSeen> {
  const seen: RoomSeen = { writes: [], roomReads: 0, listReads: 0, gate: null, fail: '' };
  let manual: string | null | undefined; // undefined = nothing stored (automatic: no room)
  const roomOf = (id: string) => (id === 'c5' ? manual ?? undefined : Number(id.slice(1)) <= 3 ? 'lobby' : [7, 8, 9].includes(Number(id.slice(1))) ? 'office' : undefined);
  const detail = () => {
    const room = manual ? CHOICES.find((c) => c.id === manual) : undefined;
    return { camera_id: 'c5', room: room ? { id: room.id, name: room.name } : null, source: manual === undefined ? null : 'manual', automatic: null, manual: manual !== undefined, choices: CHOICES };
  };
  await page.addInitScript(() => {
    if (sessionStorage.getItem('sw.test.keep')) return;
    for (const k of ['sw.wall.count', 'sw.wall.area', 'sw.wall.recorder', 'sw.wall.mode', 'sw.wall.view', 'sw.wall.tree', 'sw.wall.tree_folded']) localStorage.removeItem(k);
    sessionStorage.removeItem('sw.wall.origin');
    sessionStorage.setItem('sw.test.keep', '1');
  });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const method = route.request().method();
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') {
      seen.listReads += 1;
      const cameras = Array.from({ length: 12 }, (_, i) => {
        const id = `c${i + 1}`;
        const room = roomOf(id);
        return {
          id, recorder_id: 'r1', recorder_name: null, channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
          main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: [i < 6 ? 'f1' : 'f2'], ...(room ? { room_id: room } : {}),
        };
      });
      const used = new Set(cameras.map((c) => c.room_id).filter(Boolean));
      const rooms = [{ id: 'lobby', name: 'לובי', floor_id: 'f1' }, { id: 'office', name: 'משרד', floor_id: 'f2' }, { id: 'kitchen', name: 'מטבחון', floor_id: 'f2' }, { id: 'yard', name: 'חצר', floor_id: null }].filter((r) => used.has(r.id));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }], floors: CAM_FLOORS, rooms, can_sync: perms.includes('sources.configure'), media: {} });
    }
    if (p === 'cameras/c5/room') {
      if (!perms.includes('sources.configure')) return json(err('forbidden', 'אין הרשאה'), 403);
      if (method === 'GET') {
        seen.roomReads += 1;
        return json(detail());
      }
      const body = method === 'PUT' ? (JSON.parse(route.request().postData() ?? '{}') as { area_id: string | null }) : null;
      seen.writes.push(method === 'PUT' ? `PUT ${body?.area_id ?? 'null'}` : 'DELETE');
      const gate = seen.gate;
      seen.gate = null;
      if (gate) await gate.promise;
      const fail = seen.fail;
      seen.fail = '';
      if (fail === 'server') return json(err('internal_error', 'השמירה נכשלה בשרת.'), 500);
      if (fail === 'area_unknown') return json(err('area_unknown', 'האזור לא נמצא ברשימת האזורים.'), 422);
      manual = method === 'DELETE' ? undefined : body?.area_id ?? null;
      return json(detail());
    }
    if (/^cameras\/[^/]+\/(events|recordings)$/.test(p)) return json({ camera_id: p.split('/')[1], date: '2026-12-11', timezone: 'Asia/Jerusalem', events: [], segments: [], coverage: 'complete', matches: 0, pages: 1 });
    if (/^cameras\/[^/]+\/capabilities$/.test(p)) {
      return json({ camera_id: p.split('/')[1], ptz: { state: 'unsupported', preset_count: null, reason: null }, audio: { state: 'unsupported', codec: null, reason: null }, video: null, channel: 1, source: 'nvr', read_only: true, writes: { ptz_move: 'not_offered', preset_recall: 'not_offered', talk: 'not_offered', reason: '' }, digital_zoom: 'browser_only', fetched_at: '2026-12-11T00:00:00Z', cached: false });
    }
    if (p === 'events') return json({ events: [], types: [], ingest: {}, next_cursor: null });
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-11T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json(err('not_found', 'x'), 404);
  });
  return seen;
}

const cam = (page: Page) => page.locator('sw-app live-camera');
const picker = (page: Page) => cam(page).locator('sw-dropdown[data-camera-room-pick]');
const pickerValue = (page: Page) => picker(page).evaluate((el) => (el as unknown as { value: string }).value);

async function openDrawer(page: Page) {
  await page.goto('/?design=a#/live/cameras/c5');
  await expect(cam(page).locator('[data-camera-picture]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await cam(page).locator('[data-camera-settings]').click();
  await expect(cam(page).locator('sw-drawer[data-camera-drawer] [data-camera-settings-body]')).toBeVisible();
}

/** opens the room dropdown and presses the option with this text (the real list: a popover, a sheet on a phone) */
async function choose(page: Page, text: string) {
  await picker(page).locator('[data-dropdown-chip]').click();
  const option = picker(page).locator('[role="option"]').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) });
  await expect(option).toBeVisible();
  await option.click();
}

/** nothing scrolls: the page, the shell's main area, the camera screen */
async function expectNoScroll(page: Page) {
  await settle(page); // RELEASE-2631-ALL gate 2631r1: the spec lint asks for an animation wait between a click and the measures
  const g = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    const over = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
    return { y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth, main: over(main) };
  });
  expect(g.y, 'no page scroll').toBeLessThanOrEqual(1);
  expect(g.x, 'no sideways scroll').toBeLessThanOrEqual(0);
  expect(g.main, 'the shell does not scroll').toBeLessThanOrEqual(1);
}

test.describe('CAMWALL-FOLLOWUP-2631: the room in the camera\'s settings drawer', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('save: the choice shows at once and is saved; "no room" and back to automatic; the list is read again and the wall\'s tree follows', async ({ page }, info) => {
    const seen = await mockCamera(page, ADMIN);
    await openDrawer(page);
    const row = cam(page).locator('[data-camera-room]');
    await expect(picker(page)).toBeVisible();
    expect(await pickerValue(page)).toBe('auto');
    expect(seen.roomReads).toBe(1);
    // the items: automatic (no automatic room here), no room, the camera's floor first, then the other floors, "no floor" last
    const items = await picker(page).evaluate((el) => (el as unknown as { items: { id: string; label: string; group?: string }[] }).items.map((i) => `${i.id}|${i.group ?? ''}|${i.label}`));
    expect(items).toEqual(['auto||אוטומטי (ללא חדר)', 'none||ללא חדר', 'a:lobby|קומת כניסה|לובי', 'a:office|קומה 1|משרד', 'a:kitchen|קומה 1|מטבחון', 'a:yard|ללא קומה|חצר']);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/room-drawer-${info.project.name}.png` });
    // a room: shown at once, busy while the server has not answered, kept after it answers
    const listBefore = seen.listReads;
    seen.gate = deferred();
    const gate = seen.gate;
    await choose(page, 'משרד');
    await expect.poll(() => pickerValue(page)).toBe('a:office');
    await expect(row).toHaveAttribute('aria-busy', 'true');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/room-saving-${info.project.name}.png` });
    gate.open();
    await expect(row).toHaveAttribute('aria-busy', 'false');
    expect(await pickerValue(page)).toBe('a:office');
    expect(seen.writes).toEqual(['PUT office']);
    await expect.poll(() => seen.listReads, { message: 'the camera list is read again after the save' }).toBeGreaterThan(listBefore);
    await expect(cam(page).locator('[data-camera-room-msg]')).toHaveCount(0);
    // "no room" (a manual none) and back to automatic (the manual choice forgotten)
    await choose(page, 'ללא חדר');
    await expect(row).toHaveAttribute('aria-busy', 'false');
    expect(await pickerValue(page)).toBe('none');
    await choose(page, 'אוטומטי \\(ללא חדר\\)');
    await expect(row).toHaveAttribute('aria-busy', 'false');
    expect(await pickerValue(page)).toBe('auto');
    expect(seen.writes).toEqual(['PUT office', 'PUT null', 'DELETE']);
    // the same choice again is no request
    await choose(page, 'אוטומטי \\(ללא חדר\\)');
    await settle(page);
    expect(seen.writes).toHaveLength(3);
    await expectNoScroll(page);
    // the wall reads the list when it opens: the camera sits in its new room in the tree (a large screen) / the area list
    await choose(page, 'משרד');
    await expect(row).toHaveAttribute('aria-busy', 'false');
    if (info.project.name === 'desktop') await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/?design=a#/live/wall');
    await expect(page.locator('live-wall sw-camera-tile[data-cam]').first()).toBeVisible({ timeout: 30_000 });
    if (info.project.name === 'desktop') {
      const rows = await page.locator('live-wall [data-wall-place-tree] [data-place-row]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-place-row')}=${e.querySelector('.n')?.textContent?.trim()}`));
      expect(rows).toContain('room:f1:office=1');
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/room-wall-tree-1920.png` });
    } else if (info.project.name === 'tablet') {
      const ids = await page.locator('live-wall sw-dropdown[data-wall-area]').evaluate((el) => (el as unknown as { items: { id: string; count?: number }[] }).items.map((i) => `${i.id}=${i.count}`));
      expect(ids).toContain('f:room:f1:office=1');
    } else {
      const opts = await page.locator('live-wall select[data-wall-area] option').evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
      expect(opts).toContain('f:room:f1:office');
    }
  });

  test('rollback: a refused save puts the old choice back and says why; "unknown area" reads the choices again', async ({ page }, info) => {
    const seen = await mockCamera(page, ADMIN);
    await openDrawer(page);
    const row = cam(page).locator('[data-camera-room]');
    await expect(picker(page)).toBeVisible();
    const listBefore = seen.listReads;
    // the server refuses: the room shows while it is being saved, then the old choice is back with the reason under the control
    seen.fail = 'server';
    seen.gate = deferred();
    const gate = seen.gate;
    await choose(page, 'לובי');
    await expect.poll(() => pickerValue(page)).toBe('a:lobby');
    gate.open();
    await expect(cam(page).locator('[data-camera-room-msg]')).toContainText('השמירה נכשלה בשרת');
    await expect.poll(() => pickerValue(page)).toBe('auto');
    await expect(row).toHaveAttribute('aria-busy', 'false');
    expect(seen.writes).toEqual(['PUT lobby']);
    expect(seen.listReads, 'no list re-read after a refused save').toBe(listBefore);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/room-rollback-${info.project.name}.png` });
    // the area list changed on the server: the choice is rolled back and the choices are read again
    seen.fail = 'area_unknown';
    await choose(page, 'חצר');
    await expect(cam(page).locator('[data-camera-room-msg]')).toContainText('האזור לא נמצא');
    await expect.poll(() => pickerValue(page)).toBe('auto');
    await expect.poll(() => seen.roomReads).toBe(2);
    // the next save works and clears the message
    await choose(page, 'מטבחון');
    await expect(row).toHaveAttribute('aria-busy', 'false');
    expect(await pickerValue(page)).toBe('a:kitchen');
    await expect(cam(page).locator('[data-camera-room-msg]')).toHaveCount(0);
    expect(seen.writes).toEqual(['PUT lobby', 'PUT yard', 'PUT kitchen']);
    await expectNoScroll(page);
  });

  test('no permission (no sources.configure): the drawer has no room row and no room request is made', async ({ page }) => {
    const seen = await mockCamera(page, BASE_PERMS);
    await openDrawer(page);
    await expect(cam(page).locator('[data-camera-facts]')).toBeVisible();
    await settle(page);
    await expect(cam(page).locator('[data-camera-room]')).toHaveCount(0);
    await expect(cam(page).locator('sw-dropdown[data-camera-room-pick]')).toHaveCount(0);
    expect(seen.roomReads).toBe(0);
    expect(seen.writes).toEqual([]);
  });
});

// ---------------------------------------------------------------- 2. the kiosk

const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }];
const ROOMS = [{ id: 'lobby', name: 'לובי', floor_id: 'f1' }, { id: 'office', name: 'משרד', floor_id: 'f2' }, { id: 'shed', name: 'מחסן', floor_id: null }];

/** 24 cameras: 1-10 on f1 (1-4 lobby), 11-20 on f2 (11-16 office), 21-24 on no floor (21-23 shed, and 24 - on no floor - also in the
 * lobby, so `room::lobby` is that one camera only, never the lobby's cameras of f1) */
async function mockKiosk(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: BASE_PERMS, permissions_any: BASE_PERMS, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') {
      const cameras = Array.from({ length: 24 }, (_, i) => {
        const n = i + 1;
        const floor = n <= 10 ? 'f1' : n <= 20 ? 'f2' : null;
        const room = n <= 4 ? 'lobby' : n >= 11 && n <= 16 ? 'office' : n >= 21 && n <= 23 ? 'shed' : n === 24 ? 'lobby' : null;
        return {
          id: `c${n}`, recorder_id: 'r1', channel: n, name: `מצלמה ${n}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
          main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: floor ? [floor] : [], ...(room ? { room_id: room } : {}),
        };
      });
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }], floors: FLOORS, rooms: ROOMS, can_sync: false, media: {} });
    }
    if (p === 'settings') return json({ settings: { 'media.max_live_sessions': 16, 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-11T00:00:00Z', version: 'test' });
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json(err('not_found', 'x'), 404);
  });
}

const kioskIds = (page: Page) => page.locator('kiosk-wall [data-kiosk-tile]').evaluateAll((els) => els.map((e) => e.getAttribute('data-cam')));

async function openKiosk(page: Page, query: string) {
  await page.goto(`/?design=a#/kiosk/all?${query}`);
  await expect(page.locator('kiosk-wall [data-kiosk-title]')).toBeVisible({ timeout: 30_000 });
  await settle(page);
}

test.describe('CAMWALL-FOLLOWUP-2631: a kiosk address with a room', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('room::<room> shows the room\'s cameras on no floor, room:<floor>:<room> the room\'s cameras of that floor; the title names it', async ({ page }, info) => {
    await mockKiosk(page);
    await openKiosk(page, 'area=room::shed&cols=2&rows=2');
    await expect(page.locator('kiosk-wall [data-kiosk-tile]')).toHaveCount(3);
    expect(await kioskIds(page)).toEqual(['c21', 'c22', 'c23']);
    await expect(page.locator('kiosk-wall [data-kiosk-title]')).toHaveText('ניטור חי · מחסן');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/kiosk-room-${info.project.name}.png` });
    // the lobby on no floor is camera 24 alone - never the lobby's cameras placed on the entrance floor
    await openKiosk(page, 'area=room::lobby&cols=2&rows=2');
    await expect(page.locator('kiosk-wall [data-kiosk-tile]')).toHaveCount(1);
    expect(await kioskIds(page)).toEqual(['c24']);
    await openKiosk(page, 'area=room:f1:lobby&cols=2&rows=2');
    await expect(page.locator('kiosk-wall [data-kiosk-tile]')).toHaveCount(4);
    expect(await kioskIds(page)).toEqual(['c1', 'c2', 'c3', 'c4']);
    await expect(page.locator('kiosk-wall [data-kiosk-title]')).toHaveText('ניטור חי · קומת כניסה · לובי');
    await expect(page.locator('kiosk-wall [data-kiosk-area-missing]')).toHaveCount(0);
  });

  test('an address whose room is gone says so in the grid\'s place; the exit stays usable', async ({ page }, info) => {
    await mockKiosk(page);
    await openKiosk(page, 'area=room::attic&cols=2&rows=2');
    await expect(page.locator('kiosk-wall [data-kiosk-area-missing]')).toBeVisible();
    await expect(page.locator('kiosk-wall [data-kiosk-area-missing]')).toContainText('האזור לא נמצא');
    await expect(page.locator('kiosk-wall [data-kiosk-tile]')).toHaveCount(0);
    await expect(page.locator('kiosk-wall [data-kiosk-title]')).toHaveText('ניטור חי');
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/kiosk-room-missing-${info.project.name}.png` });
    // nothing covers the header: the exit is the element at its own centre
    const exit = page.locator('kiosk-wall [data-kiosk-exit]');
    const box = (await exit.boundingBox())!;
    const top = await page.evaluate(([x, y]) => {
      let el: Element | null = document.elementFromPoint(x, y);
      while (el?.shadowRoot?.elementFromPoint(x, y) && el.shadowRoot.elementFromPoint(x, y) !== el) el = el.shadowRoot.elementFromPoint(x, y);
      return el?.hasAttribute('data-kiosk-exit') ?? false;
    }, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(top).toBe(true);
  });
});

// ---------------------------------------------------------------- 3. the demo

const demoTiles = (page: Page) => page.locator('live-wall sw-camera-tile[data-demo-cam]');
const demoIds = (page: Page) => demoTiles(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-demo-cam')));

async function openDemoWall(page: Page) {
  await page.addInitScript(() => {
    for (const k of ['sw.wall.count', 'sw.wall.area', 'sw.wall.recorder', 'sw.wall.tree', 'sw.wall.tree_folded']) localStorage.removeItem(k);
  });
  await page.goto('/?design=a#/live/wall');
  await expect(demoTiles(page).first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

async function expectWallNoScroll(page: Page) {
  const over = await page.evaluate(() => ({ y: document.scrollingElement!.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  expect(over.y).toBeLessThanOrEqual(1);
  expect(over.x).toBeLessThanOrEqual(0);
}

test.describe('CAMWALL-FOLLOWUP-2631: the demo wall shows rooms', () => {
  test.skip(process.env.SW_LIVE === '1', 'demo-mode spec');

  test('a large screen: the area tree with the demo floors, their rooms and a room off the map; a room narrows the wall', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the side tree is a large screen\'s');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openDemoWall(page);
    const tree = page.locator('live-wall [data-wall-place-tree]');
    await expect(tree).toBeVisible();
    const rows = await tree.locator('[data-place-row]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-place-row')}=${e.querySelector('.n')?.textContent?.trim()}`));
    expect(rows).toEqual(['all=10', 'f0=6', 'room:f0:demo-entry=2', 'room:f0:demo-hall=1', 'f-1=3', 'room:f-1:demo-service=2', 'room::demo-yard=1']);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/demo-tree-1920.png` });
    await tree.locator('[data-place-pick="room:f0:demo-entry"]').click();
    await expect(demoTiles(page)).toHaveCount(2);
    expect(await demoIds(page)).toEqual(['cam-1', 'cam-2']);
    await tree.locator('[data-place-pick="room::demo-yard"]').click();
    await expect(demoTiles(page)).toHaveCount(1);
    expect(await demoIds(page)).toEqual(['cam-10']);
    await tree.locator('[data-place-pick="all"]').click();
    await expect(demoTiles(page)).toHaveCount(9); // the demo's 9 a page
    await expectWallNoScroll(page);
  });

  test('a laptop / tablet: the area dropdown lists the demo rooms; the phone: the area picker; a room narrows the wall', async ({ page }, info) => {
    await openDemoWall(page);
    if (info.project.name === 'mobile') {
      const select = page.locator('live-wall select[data-wall-area]');
      const groups = await select.locator('optgroup').evaluateAll((els) => els.map((e) => `${e.getAttribute('label')}: ${[...e.querySelectorAll('option')].map((o) => o.textContent?.trim()).join(', ')}`));
      expect(groups).toEqual(['קומות: קומה 0, קומה 1-', 'קומה 0 · חדרים: כניסה ולובי, אולם', 'קומה 1- · חדרים: חדרי שירות', 'חדרים: חצר']);
      await select.selectOption('f:room:f-1:demo-service');
    } else {
      const dd = page.locator('live-wall sw-dropdown[data-wall-area]');
      await expect(dd).toBeVisible();
      const items = await dd.evaluate((el) => (el as unknown as { items: { id: string; group?: string; count?: number }[] }).items.map((i) => `${i.id}|${i.group ?? ''}|${i.count}`));
      expect(items).toEqual(['all||10', 'f:f0|קומות|6', 'f:f-1|קומות|3', 'f:room:f0:demo-entry|קומה 0 · חדרים|2', 'f:room:f0:demo-hall|קומה 0 · חדרים|1', 'f:room:f-1:demo-service|קומה 1- · חדרים|2', 'f:room::demo-yard|חדרים|1']);
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/demo-area-${info.project.name}.png` });
      await dd.evaluate((el) => el.dispatchEvent(new CustomEvent('change', { detail: { id: 'f:room:f-1:demo-service' } })));
    }
    await expect(demoTiles(page)).toHaveCount(2);
    expect(await demoIds(page)).toEqual(['cam-7', 'cam-8']);
    if (process.env.SW_SHOTS && info.project.name === 'mobile') await page.screenshot({ path: `${process.env.SW_SHOTS}/demo-area-mobile.png` });
    await expectWallNoScroll(page);
  });
});
