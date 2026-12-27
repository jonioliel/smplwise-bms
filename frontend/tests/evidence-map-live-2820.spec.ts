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

async function open(page: Page, { wall = false, lang = 'he', scheme = 'light' } = {}) {
  const site = { version: VERSION, down: new Set<string>(), reads: 0, fail: false, slow: null as Promise<void> | null };
  await page.addInitScript((l) => {
    localStorage.setItem('sw.map.sidelist', '1');
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
  const mock = await installPerfMock(page, {
    settings: { 'ui.scheme': scheme, 'ui.lang': lang },
    map: (b: PerfBundle) => {
      site.reads += 1;
      b.plan.id = site.version;
      b.geometry.doc_hash = site.version === VERSION ? 'h-perf' : 'h-next';
      for (const a of b.anchors) if (a.camera) a.camera.status = site.down.has(a.camera.id) ? 'offline' : 'online';
      return site.slow; // the answer, made now, on its way
    },
  });
  await page.route('**/plan-versions/v-next/image.png', (r) => r.fallback({ url: r.request().url().replace(NEXT, VERSION) }));
  await page.route('**/plan-versions/v-next/geometry*', (r) => r.fallback({ url: r.request().url().replace(NEXT, VERSION) }));
  await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang, 'ui.scheme': scheme }, stored: ['ui.lang', 'ui.scheme'] } }));
  await page.route(`**/api/v1/floors/${FLOOR}/map`, (r) => (site.fail ? r.abort() : r.fallback()));
  await page.goto(`/?design=a#/explore/floors/${FLOOR}${wall ? '?display=wall' : ''}`);
  await expect.poll(() => mock.sockets, { timeout: 60_000 }).toBeGreaterThan(0);
  const map = page.locator('explore-floor-map');
  const cameras = map.locator('[data-side-camera]');
  await expect(cameras.first()).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => site.reads).toBeGreaterThan(1); // the read behind the map once the connection opened
  const shown = () => map.evaluate((el) => {
    const m = el as unknown as { bundle: { planVersionId: string } | null; markers: { kind: string; state: string }[] };
    return { plan: m.bundle?.planVersionId, cameras: [...new Set(m.markers.filter((x) => x.kind === 'camera').map((x) => x.state))].sort() };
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
