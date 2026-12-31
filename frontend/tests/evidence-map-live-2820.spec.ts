import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { FLOOR, VERSION, installPerfMock, type PerfBundle } from './perf-3d-mocks';
import { settle } from './helpers/settle';

// MAP-LIVE-STATE-2820: the open floor map (mocked backend and live socket: perf-3d-mocks.ts).
//   1. a camera that falls and comes back changes on the map, on what was read at load and on a floor nobody loaded again
//   2. a published plan is offered and does not replace the map under the viewer; on a wall display it replaces it by itself
//   3. a lost live connection: no camera stays green, the map says so, and it catches up by itself on the way back
// SW_SHOTS=<folder> also writes the pictures (each size, Hebrew light and English dark).

const SHOTS = process.env.SW_SHOTS ?? '';
const NEXT = 'v-next';
const UP = 'floor-up';
const UP_PLAN = 'v-up';

async function open(page: Page, { wall = false, lang = 'he', scheme = 'light', second = false } = {}) {
  const site = { version: VERSION, down: new Set<string>(), reads: 0, up: 0, fail: false, slow: null as Promise<void> | null };
  await page.addInitScript((l) => {
    localStorage.setItem('sw.map.sidelist', '1');
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
  const mock = await installPerfMock(page, {
    settings: { 'ui.scheme': scheme, 'ui.lang': lang },
    second: second ? UP : undefined,
    map: (b: PerfBundle, floor) => {
      if (floor === UP) {
        site.up += 1;
        b.plan.id = UP_PLAN;
        return null;
      }
      site.reads += 1;
      b.plan.id = site.version;
      b.geometry.doc_hash = site.version === VERSION ? 'h-perf' : 'h-next';
      for (const a of b.anchors) if (a.camera) a.camera.status = site.down.has(a.camera.id) ? 'offline' : 'online';
      return site.slow; // the answer, made now, on its way
    },
  });
  for (const plan of [NEXT, UP_PLAN]) {
    await page.route(`**/plan-versions/${plan}/image.png`, (r) => r.fallback({ url: r.request().url().replace(plan, VERSION) }));
    await page.route(`**/plan-versions/${plan}/geometry*`, (r) => r.fallback({ url: r.request().url().replace(plan, VERSION) }));
  }
  await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang, 'ui.scheme': scheme }, stored: ['ui.lang', 'ui.scheme'] } }));
  await page.route(`**/api/v1/floors/${FLOOR}/map`, (r) => (site.fail ? r.abort() : r.fallback()));
  await page.goto(`/?design=a#/explore/floors/${FLOOR}${wall ? '?display=wall' : ''}`);
  await expect.poll(() => mock.sockets, { timeout: 60_000 }).toBeGreaterThan(0);
  const map = page.locator('explore-floor-map');
  const cameras = map.locator('[data-side-camera]');
  await expect(cameras.first()).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => site.reads).toBeGreaterThan(1); // the read behind the map once the connection opened
  const shown = () => map.evaluate((el) => {
    const m = el as unknown as { bundle: { floorId: string; planVersionId: string } | null; markers: { kind: string; state: string }[] };
    return { floor: m.bundle?.floorId, plan: m.bundle?.planVersionId, cameras: [...new Set(m.markers.filter((x) => x.kind === 'camera').map((x) => x.state))].sort() };
  });
  return { site, mock, map, cameras, shown };
}

async function shot(page: Page, name: string, project: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `map-live-${name}-${project}.png`) });
}

test('a camera falls and comes back on an open map', async ({ page }) => {
  const { mock, cameras, shown } = await open(page);
  const id = (await cameras.first().getAttribute('data-side-camera'))!;
  expect((await shown()).cameras).toEqual(['live']);
  mock.say('camera_health_changed', { cameras: [{ id, status: 'offline' }] });
  await expect(cameras.first()).toContainText('מנותקת');
  expect((await shown()).cameras).toEqual(['live', 'offline']);
  mock.say('camera_health_changed', { cameras: [{ id, status: 'online' }] });
  await expect(cameras.first()).toContainText('חיה');
  expect((await shown()).cameras).toEqual(['live']);
});

test('a published plan waits for the viewer', async ({ page }) => {
  const { site, mock, map, shown } = await open(page);
  site.version = NEXT;
  mock.say('plan_published', { floor_ids: ['another-floor'] });
  await page.waitForTimeout(500);
  await expect(map.locator('[data-new-plan]')).toHaveCount(0);
  mock.say('plan_published', { floor_ids: [FLOOR] });
  const note = map.locator('[data-new-plan]');
  await expect(note).toContainText('יש תוכנית חדשה');
  expect((await shown()).plan).toBe(VERSION);
  // MAP-NOTE-TOP-2820: nothing of the map lies on the button: before the load, while it runs and after it failed (a trial press waits for a free button)
  const press = note.getByRole('button');
  await press.click({ trial: true, timeout: 10_000 });
  let answer: () => void = () => {};
  site.slow = new Promise<void>((done) => (answer = done));
  await press.click();
  await expect(note).toContainText('טוען…');
  await press.click({ trial: true, timeout: 10_000 });
  answer();
  await expect(note).toHaveCount(0);
  expect((await shown()).plan).toBe(NEXT);
});

test('a published plan that cannot be read is tried again', async ({ page }) => {
  const { site, mock, map, shown } = await open(page);
  site.version = NEXT;
  mock.say('plan_published', { floor_ids: [FLOOR] });
  const note = map.locator('[data-new-plan]');
  await expect(note).toContainText('יש תוכנית חדשה');
  site.fail = true;
  await note.getByRole('button').click();
  await expect(note).toContainText('התוכנית החדשה לא נטענה');
  await note.getByRole('button').click({ trial: true, timeout: 10_000 });
  expect((await shown()).plan).toBe(VERSION); // the map that was there is still there
  site.fail = false;
  await note.getByRole('button').click();
  await expect(note).toHaveCount(0);
  expect((await shown()).plan).toBe(NEXT);
});

test('a camera that falls while the new plan is read is not green on it', async ({ page }) => {
  const { site, mock, map, cameras, shown } = await open(page);
  const id = (await cameras.first().getAttribute('data-side-camera'))!;
  site.version = NEXT;
  mock.say('plan_published', { floor_ids: [FLOOR] });
  const note = map.locator('[data-new-plan]');
  await expect(note).toContainText('יש תוכנית חדשה');
  let answer: () => void = () => {};
  site.slow = new Promise<void>((done) => (answer = done));
  const before = site.reads;
  await note.getByRole('button').click();
  await expect.poll(() => site.reads).toBe(before + 1); // the answer is made, with the camera up, and is on its way
  mock.say('camera_health_changed', { cameras: [{ id, status: 'offline' }] });
  await expect(cameras.first()).toContainText('מנותקת');
  answer();
  await expect.poll(async () => (await shown()).plan).toBe(NEXT);
  expect((await shown()).cameras).toEqual(['live', 'offline']);
});

test('a wall display takes the new plan by itself', async ({ page }) => {
  const { site, mock, map, shown } = await open(page, { wall: true });
  site.version = NEXT;
  mock.say('plan_published', { floor_ids: [FLOOR] });
  await expect.poll(async () => (await shown()).plan).toBe(NEXT);
  await expect(map.locator('[data-new-plan]')).toHaveCount(0);
});

// MAP-NEW-PLAN-2871: a plan is published while an earlier reading of the floor, made before it, is still on its way
for (const wall of [true, false]) {
  test(`a plan that is published while the floor is read is not missed, ${wall ? 'a wall display' : 'a viewer'}`, async ({ page }) => {
    const { site, mock, map, shown } = await open(page, { wall });
    await settle(page);
    let answer: () => void = () => {};
    site.slow = new Promise<void>((done) => (answer = done));
    const before = site.reads;
    mock.say('structure_changed', { reason: 'resync' });
    await expect.poll(() => site.reads).toBe(before + 1); // made with the plan of before, and on its way
    site.slow = null;
    site.version = NEXT;
    for (let i = 0; i < 5; i++) mock.say('plan_published', { floor_ids: [FLOOR] });
    await settle(page);
    expect(site.reads).toBe(before + 1); // the others wait for it
    answer();
    const note = map.locator('[data-new-plan]');
    if (wall) await expect.poll(async () => (await shown()).plan).toBe(NEXT);
    else await expect(note).toContainText('יש תוכנית חדשה');
    await settle(page);
    expect((await shown()).plan).toBe(wall ? NEXT : VERSION);
    await expect(note).toHaveCount(wall ? 0 : 1);
    expect(site.reads).toBe(before + 2); // one more for the five messages
  });

  test(`a reading that fails leaves the map, and the next heartbeat brings the new plan, ${wall ? 'a wall display' : 'a viewer'}`, async ({ page }) => {
    const { site, mock, map, cameras, shown } = await open(page, { wall });
    await settle(page);
    const drawn = await cameras.count();
    site.version = NEXT;
    site.fail = true;
    const failed = page.waitForEvent('requestfailed', (r) => r.url().includes(`/floors/${FLOOR}/map`));
    mock.say('plan_published', { floor_ids: [FLOOR] });
    await failed;
    await settle(page);
    expect((await shown()).plan).toBe(VERSION);
    await expect(cameras).toHaveCount(drawn);
    await expect(map.locator('sw-state-panel[state="error"]')).toHaveCount(0);
    site.fail = false;
    mock.say('heartbeat', { sync: { connected: true } });
    if (wall) await expect.poll(async () => (await shown()).plan).toBe(NEXT);
    else await expect(map.locator('[data-new-plan]')).toContainText('יש תוכנית חדשה');
  });
}

test('the new plan is asked for while the floor is read: the press is kept', async ({ page }) => {
  const { site, mock, map, shown } = await open(page);
  await settle(page);
  site.version = NEXT;
  mock.say('plan_published', { floor_ids: [FLOOR] });
  const note = map.locator('[data-new-plan]');
  await expect(note).toContainText('יש תוכנית חדשה');
  let answer: () => void = () => {};
  site.slow = new Promise<void>((done) => (answer = done));
  const before = site.reads;
  mock.say('structure_changed', { reason: 'resync' });
  await expect.poll(() => site.reads).toBe(before + 1);
  await note.getByRole('button').click();
  await expect(note).toContainText('טוען…');
  site.slow = null;
  answer();
  await expect(note).toHaveCount(0);
  expect((await shown()).plan).toBe(NEXT);
});

test('another floor is opened while this one is read: it waits for nothing and gets its own plan', async ({ page }) => {
  const { site, mock, shown } = await open(page, { wall: true, second: true });
  await settle(page);
  let answer: () => void = () => {};
  site.slow = new Promise<void>((done) => (answer = done));
  const before = site.reads;
  mock.say('structure_changed', { reason: 'resync' });
  await expect.poll(() => site.reads).toBe(before + 1);
  site.version = NEXT;
  mock.say('plan_published', { floor_ids: [FLOOR] }); // waits for the reading that is on its way
  await page.evaluate((id) => (window.location.hash = `#/explore/floors/${id}?display=wall`), UP);
  await expect.poll(async () => (await shown()).floor).toBe(UP); // the first floor has still not answered
  expect((await shown()).plan).toBe(UP_PLAN);
  expect(site.reads).toBe(before + 1);
  const read = site.up;
  mock.say('plan_published', { floor_ids: [UP] }); // nor do its own messages wait for the first floor
  await expect.poll(() => site.up).toBe(read + 1);
  answer();
  await page.waitForLoadState('networkidle');
  await settle(page);
  expect(await shown()).toMatchObject({ floor: UP, plan: UP_PLAN });
  expect([site.reads, site.up]).toEqual([before + 1, read + 1]); // and nothing more is asked for the floor that was left
});

test('a map that is opened reads its floor twice: to draw it, and once the live connection is there', async ({ page }) => {
  const { site } = await open(page);
  await page.waitForLoadState('networkidle');
  expect(site.reads).toBe(2);
});

test('without the live connection nothing stays green', async ({ page }) => {
  test.setTimeout(120_000);
  const { site, mock, map, cameras, shown } = await open(page);
  mock.line(false);
  const note = map.locator('[data-live-lost]');
  await expect(note).toBeVisible({ timeout: 30_000 });
  await expect(note).toContainText('המידע על המפה לא עדכני');
  expect((await shown()).cameras).toEqual(['stale']);
  await expect(cameras.first()).toContainText('לא מעודכן');
  site.down.add((await cameras.first().getAttribute('data-side-camera'))!); // it fell while nobody could tell
  mock.line(true);
  await expect(note).toHaveCount(0, { timeout: 60_000 });
  await expect(cameras.first()).toContainText('מנותקת');
  expect((await shown()).cameras).toEqual(['live', 'offline']);
});

for (const [lang, scheme] of [['he', 'light'], ['en', 'dark']] as const) {
  test(`the notes on the map, ${lang} ${scheme}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const { site, mock, map } = await open(page, { lang, scheme });
    await map.locator('[data-sidelist-toggle]').click(); // the map itself, without the list over it on a phone
    await settle(page);
    const fits = async (which: string) => {
      const box = (await map.locator(which).boundingBox())!;
      const stage = (await map.locator('[data-stage]').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(stage.x);
      expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    };
    site.version = NEXT;
    mock.say('plan_published', { floor_ids: [FLOOR] });
    await expect(map.locator('[data-new-plan]')).toContainText(lang === 'he' ? 'טעינת התוכנית' : 'Load the plan');
    await fits('[data-new-plan]');
    await shot(page, `new-plan-${lang}-${scheme}`, info.project.name);
    mock.line(false);
    await expect(map.locator('[data-live-lost]')).toBeVisible({ timeout: 30_000 });
    await fits('[data-live-lost]');
    await shot(page, `lost-${lang}-${scheme}`, info.project.name);
  });
}
