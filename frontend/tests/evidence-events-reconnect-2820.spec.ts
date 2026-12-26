import { test, expect, type Page, type Route, type WebSocketRoute } from '@playwright/test';

// STREAM-HEARTBEAT-2820: the two event lists (security events, sensor events) after the push socket was away, against a faked backend.
//   1. an event stored while the socket was away is on the list a moment after it is back, once, without a reload of the page;
//   2. the first opening of the socket reads nothing more; 3. an event told while the list is on its way is not lost with the older answer.

test.use({ serviceWorkers: 'block' });
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'one size: what is read, not how it looks'));

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const PERMS = ['events.read', 'devices.read', 'map.read', 'video.playback'];
const CAM = { id: 'c1', name: 'כניסה ראשית', channel: 1, recorder_id: 'nvr-1' };

const LISTS = {
  security: {
    hash: '#/investigate/events', tag: 'investigate-events', nvr: true,
    row: (id: string, min: number) => ({
      id, source: 'alertstream', raw_type: 'VMD', type: 'motion', camera_id: CAM.id, camera_name: CAM.name, recorder_id: 'nvr-1', channel: 1, occurred_at: ago(min), ended_at: null, received_at: ago(min),
      state: 'inactive', count: 1, severity: 'info', confidence: 'measured', details: { description: 'Motion alarm', device_time: ago(min), time_precision: 'device_offset', target: null, active_post_count: 1 },
      acked_at: null, acked_by_username: null, thumbnail: 'unavailable',
    }),
  },
  sensors: {
    hash: '#/investigate/events', tag: 'investigate-ha-events', nvr: false,
    row: (id: string, min: number) => ({
      id, source: 'ha', raw_type: 'binary_sensor', type: 'door', camera_id: null, camera_name: null, recorder_id: null, channel: null, occurred_at: ago(min), ended_at: null, received_at: ago(min),
      state: 'on', count: 1, severity: 'info', confidence: 'measured', details: { entity_id: `binary_sensor.${id}`, name: 'דלת', domain: 'binary_sensor', device_class: 'door', from: 'off', to: 'on' },
      acked_at: null, acked_by_username: null, thumbnail: null, place: null,
    }),
  },
};

type List = (typeof LISTS)[keyof typeof LISTS];
const tell = (ws: WebSocketRoute, row: unknown) => ws.send(JSON.stringify({ version: 1, type: 'event_added', sequence: 1, payload: row }));

async function openList(page: Page, L: List) {
  const s = { rows: [L.row('old', 9)], reads: 0, hold: null as Promise<void> | null, sockets: [] as WebSocketRoute[] };
  await page.routeWebSocket('**/events/ws', (ws) => void s.sockets.push(ws));
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') {
      return json(route, {
        user: { id: 'u1', username: 'dana', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: PERMS, permissions_any: PERMS,
        has_access: true, permission_revision: 1, bootstrap_state: 'done', mode: L.nvr ? 'full' : 'ha_only',
        capabilities: { nvr: L.nvr, go2rtc: L.nvr, ha: true, live_video: L.nvr, playback: L.nvr, events_recorder: L.nvr, events_ha: true, ha_cameras_still: true, ha_cameras_live: false, supported: true, unsupported_reason: null },
      });
    }
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [] });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'time.zone': 'Asia/Jerusalem' }, can_edit: false });
    if (p === 'events/facets') return json(route, { days: 90, since: ago(90 * 1440), types: [], sources: [], severities: [], unavailable_types: [], notes: [], places: [] });
    if (p === 'cameras') return json(route, { cameras: [CAM], recorders: [{ id: 'nvr-1', name: 'NVR' }] });
    if (p === 'events') {
      const events = [...s.rows]; // the answer is made now, and may be held on its way
      s.reads += 1;
      if (s.hold) await s.hold;
      return json(route, { events, from: ago(1440), to: ago(-5), timezone: 'Asia/Jerusalem', types: ['motion', 'door'], filters: { applied: {}, unsupported: [] },
        ingest: { connected: true, last_heartbeat_at: ago(0), last_event_at: ago(6), last_error: null, reconnects: 0, events_stored: 1, started_at: ago(600) }, derive: { last_run: null, last_error: null } });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
  await page.goto(`/?design=a${L.hash}`);
  const row = (id: string) => page.locator(`${L.tag} sw-table tr[data-row-id="${id}"]`);
  return { s, row };
}

for (const [name, L] of Object.entries(LISTS)) {
  const open = (page: Page) => openList(page, L);

  test(`${name}: what was stored while the socket was away is on the list when it is back`, async ({ page }) => {
    const { s, row } = await open(page);
    await expect(row('old')).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => s.sockets.length).toBe(1);
    await page.waitForTimeout(2500);
    const before = s.reads;
    await page.waitForTimeout(1500);
    expect(s.reads, 'the first opening reads nothing more').toBe(before);
    await s.sockets[0].close();
    s.rows = [L.row('gap', 1), ...s.rows]; // stored, and told to nobody
    await expect(row('gap')).toHaveCount(1, { timeout: 15_000 });
    expect(s.sockets).toHaveLength(2);
    await expect(row('old')).toHaveCount(1);
    expect(s.reads).toBe(before + 1);
  });

  test(`${name}: an event told while the list is on its way is not lost`, async ({ page }) => {
    const { s, row } = await open(page);
    await expect(row('old')).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => s.sockets.length).toBe(1);
    await page.waitForTimeout(1500);
    let go = () => {};
    s.hold = new Promise<void>((r) => (go = r));
    const before = s.reads;
    await s.sockets[0].close(); // the reading after the reconnect is the one that is held
    await expect.poll(() => s.reads, { timeout: 15_000 }).toBe(before + 1);
    const told = L.row('told', 0);
    s.rows = [told, ...s.rows];
    tell(s.sockets[1], told);
    await page.waitForTimeout(200);
    s.hold = null;
    go();
    await page.waitForTimeout(300);
    await expect(row('told')).toHaveCount(1, { timeout: 5_000 });
    await page.waitForTimeout(1500);
    await expect(row('told')).toHaveCount(1);
  });
}

test('security: an event that was handled during a read stays handled, though it was told before that', async ({ page }) => {
  const { s, row } = await openList(page, LISTS.security);
  await expect(row('old')).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => s.sockets.length).toBe(1);
  await page.waitForTimeout(1500);
  let go = () => {};
  const told = LISTS.security.row('told', 0);
  s.rows = [{ ...told, acked_at: ago(0), acked_by_username: 'yael' } as unknown as typeof told, ...s.rows]; // handled before the answer was made
  s.hold = new Promise<void>((r) => (go = r));
  const before = s.reads;
  await s.sockets[0].close();
  await expect.poll(() => s.reads, { timeout: 15_000 }).toBe(before + 1);
  tell(s.sockets[1], told); // the message from before it was handled
  await page.waitForTimeout(200);
  s.hold = null;
  go();
  await expect(row('told')).toContainText('yael');
  await page.waitForTimeout(500);
  await expect(row('told')).toContainText('yael');
});
