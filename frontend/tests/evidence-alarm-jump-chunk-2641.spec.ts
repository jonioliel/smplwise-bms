import { test, expect, type Page } from '@playwright/test';
import { url } from './generator-mocks';
import { install } from './alarm-procedure-mocks';

// ALARM-FOLLOWUPS-2641: the station's automatic jump is an on-demand chunk (src/incidents/jump.ts) and must behave as it did inside the
// entry chunk: fetched at once with the module, every summary answer that came before it is counted, a failed fetch is asked again.
// The REAL build against fake data; needs `vite preview` (the chunk's file name is read from the requests).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-alarm-jump-chunk-2641.spec.ts
const CHUNK = /\/assets\/jump-[\w-]+\.js/;
// the app's service worker answers the chunks itself, past page.route: these tests hold, fail and count the request
test.use({ serviceWorkers: 'block' });

interface Station { open: (ids: string[]) => void; reads: () => number }

/** The module on, the station switch on, the summary answered from `open` (none at first). The clock is the test's. */
async function station(page: Page, on = true): Promise<Station> {
  await page.clock.install();
  await install(page);
  let ids: string[] = [];
  let reads = 0;
  await page.route('**/api/v1/incidents/summary', (route) => {
    reads += 1;
    return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ enabled: true, open: ids.length, latest_id: ids[0] ?? null, latest_title: 'פריצה', open_ids: ids, red_dot: 'active' }) });
  });
  if (on) await page.addInitScript(() => { try { localStorage.setItem('sw.incidents.station.autoOpen', '1'); } catch { /* about:blank */ } });
  return { open: (v) => { ids = v; }, reads: () => reads };
}

async function start(page: Page): Promise<void> {
  await page.goto('about:blank');
  await page.goto(url('/investigate/incidents'));
  await expect(page.locator('sw-app investigate-incidents')).toBeAttached();
}

test('the chunk is fetched as soon as the module is on, with the first summary read; the jump then goes with the answer that brings the incident', async ({ page }) => {
  const s = await station(page);
  const asked: string[] = [];
  page.on('request', (r) => { if (CHUNK.test(r.url())) asked.push('chunk'); else if (/incidents\/summary/.test(r.url())) asked.push('summary'); });
  const landed = page.waitForResponse((r) => CHUNK.test(r.url()));
  await start(page);
  expect((await landed).ok()).toBe(true);
  expect(asked.filter((x) => x === 'chunk')).toHaveLength(1);
  expect(asked.indexOf('chunk'), 'not later than the second summary read').toBeLessThan(2);
  s.open(['i1']);
  await page.clock.runFor(15_000);
  await expect(page).toHaveURL(/#\/investigate\/incidents\/i1/);
});

test('an answer that came before the chunk is not lost: the station jumps when the chunk lands', async ({ page }) => {
  const s = await station(page);
  let release: () => void = () => undefined;
  const gate = new Promise<void>((r) => { release = r; });
  await page.route(CHUNK, async (route) => { await gate; await route.continue(); });
  await start(page);
  await expect.poll(s.reads).toBeGreaterThan(0);
  s.open(['i1']);
  await page.clock.runFor(16_000);
  await expect(page.locator('sw-app [data-incident-pill]')).toBeVisible(); // the pill never waits for the chunk
  await expect(page).not.toHaveURL(/incidents\/i1/);
  release();
  await expect(page).toHaveURL(/#\/investigate\/incidents\/i1/);
});

test('an incident that closed before the chunk landed is not jumped to, and one that was open all along neither', async ({ page }) => {
  const s = await station(page);
  let release: () => void = () => undefined;
  const gate = new Promise<void>((r) => { release = r; });
  await page.route(CHUNK, async (route) => { await gate; await route.continue(); });
  s.open(['i0']);
  await start(page);
  await expect.poll(s.reads).toBeGreaterThan(0);
  s.open(['i1', 'i0']);
  await page.clock.runFor(16_000);
  s.open(['i0']);
  await page.clock.runFor(16_000);
  const landed = page.waitForResponse((r) => CHUNK.test(r.url()));
  release();
  await landed;
  await page.clock.runFor(2_000);
  await expect(page).toHaveURL(/#\/investigate\/incidents$/);
});

test('a chunk that failed is asked for again with the next poll, and the jump still goes', async ({ page }) => {
  const s = await station(page);
  let tries = 0;
  await page.route(CHUNK, (route) => {
    tries += 1;
    return tries === 1 ? route.abort('failed') : route.continue();
  });
  await start(page);
  await expect.poll(() => tries).toBe(1);
  await expect.poll(s.reads).toBeGreaterThan(0);
  s.open(['i1']);
  await page.clock.runFor(16_000);
  await expect.poll(() => tries).toBeGreaterThan(1);
  await expect(page).toHaveURL(/#\/investigate\/incidents\/i1/);
});

test('the module off: neither the chunk nor the summary is asked for', async ({ page }) => {
  const s = await station(page);
  const asked: string[] = [];
  page.on('request', (r) => { if (CHUNK.test(r.url())) asked.push(r.url()); });
  await page.route('**/api/v1/me', async (route) => {
    const perms = ['events.read', 'video.live'];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: { id: 'u1', username: 'gen', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [],
      permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done', modules: { tickets: false, incidents: false } }) });
  });
  await page.goto('about:blank');
  await page.goto(url('/investigate/events'));
  await expect(page.locator('sw-app main')).toBeAttached();
  await page.clock.runFor(20_000);
  expect(asked).toEqual([]);
  expect(s.reads()).toBe(0);
});
