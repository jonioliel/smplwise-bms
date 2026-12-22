import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installStationsMock, newMock, openStations, NOW_ISO, STATIONS, type StationsMock } from './wiskey-stations-mocks';
import { installStationMediaMock, newMediaMock, type StationMediaMock } from './wiskey-station-media-mocks';
import { tallDesktop } from './helpers/tall-desktop';

// STATION-LIVE-TOGGLE-2770 (owner 21.12: "בשני המסכים האלה צריך לאפשר להציג וידאו חי או תמונה עם כפתור שמשנה את זה לכל התחנות או לתחנה
// ספציפית"). The two entry screens - "תחנות ודלתות" (wiskey-stations) and "מרכז הכניסה" (wiskey-overview) - behind the real shell, against
// the MOCKED backend of the stations screen (tests/wiskey-stations-mocks.ts, its media layer tests/wiskey-station-media-mocks.ts: invented
// stations, drawn SVG stills, a drawn canvas for the live picture; no station, no intercom, no media server). Per screen:
//   - the common choice switches every card between the picture and live video; a card's own key switches that card only, and wins
//     until the next press of the common choice;
//   - the choice survives a reload (the user's own key) and is the same on the other screen;
//   - a stream that fails falls back to the picture with a small mark - never an empty box;
//   - the setting off: the common choice is disabled with its short reason; without the video permission there is no key at all.
// Plus the entry center's grey square (a still that has not arrived shimmers with a word, no "צילום" tag over an empty box; a failed
// still says so with "נסה שוב" and is asked again), its lock line ("מצלמה בלבד" only with a camera) and the name on two lines.
// Evidence images (Hebrew, desktop and phone): private/planning/station-live-toggle/ when SW_EVIDENCE_DIR names it.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-station-live-toggle-2770.spec.ts --project=desktop --workers=1

const ST = 'wiskey-stations';
const OV = 'wiskey-overview';
const OUT = process.env.SW_EVIDENCE_DIR ?? '';
const CAMERAS = STATIONS.filter((s) => s.camera_entity && s.online).map((s) => s.id); // gate, lobby, park, lab, mgmt

const ADMIN = ['access.read', 'access.release', 'access.stations.read', 'access.events.read', 'access.people.read', 'access.admin.read', 'access.call', 'devices.read', 'system.configure', 'map.read'];

/** The signed-in user (the stations mock's administrator), with or without `video.live`. */
async function meWith(page: Page, live: boolean) {
  const perms = live ? [...ADMIN, 'video.live'] : ADMIN;
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'יוני', source: 'ingress' }, active: true, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done', mode: 'full' }),
    }),
  );
}

/** The entry center's read, from the same invented stations (the shape of `GET intercom/overview`). */
async function overviewRoute(page: Page, m: StationsMock, stillOf?: (id: string, route: Route) => Promise<void> | void) {
  await page.route('**/api/v1/intercom/overview', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        state: 'ready', configured: true, fresh: true, fetched_at: NOW_ISO, last_error: null, server_time_ms: Date.parse(NOW_ISO),
        camera_access: Object.fromEntries(m.stations.map((s) => [s.id, 'ready'])),
        door_access: Object.fromEntries(m.stations.map((s) => [s.id, true])),
        overview: {
          version: '4.37.0', api_version: 1, default_zone: { kind: 'iana', name: 'Asia/Jerusalem' },
          stations: m.stations.map((s) => ({ id: s.id, name: s.name, online: s.online, call_state: s.call_state, sync_state: s.sync_state, lock_enabled: s.lock_enabled, lock_count: s.locks.length, locks: s.locks, has_camera: s.has_camera, camera_entity: s.camera_entity, last_error: null, last_seen: s.last_seen, zone: null })),
        },
      }),
    }),
  );
  if (stillOf) await page.route(/\/api\/v1\/intercom\/stations\/[^/]+\/camera-snapshot\.jpg/, (route) => stillOf(decodeURIComponent(/stations\/([^/]+)\//.exec(route.request().url())![1]), route));
}

/** A station whose live relay fails at once (the relay refuses it: the player gives up, the card falls back to its still). */
const FAILING = (id: string) => {
  const Base = window.WebSocket;
  const Patched = function (this: unknown, url: string | URL, protocols?: string | string[]) {
    const u = String(url);
    if (u.includes(`/access-control/stations/${id}/live/ws`)) {
      const ws = { url: u, readyState: 0, binaryType: 'blob', onopen: null as null | ((e: Event) => void), onmessage: null, onerror: null, onclose: null as null | ((e: CloseEvent) => void), send() {}, close() {} };
      setTimeout(() => {
        ws.readyState = 3;
        ws.onclose?.(new CloseEvent('close', { code: 4404 }));
      }, 30);
      return ws;
    }
    return new Base(u, protocols);
  } as unknown as typeof WebSocket;
  Object.assign(Patched, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3, prototype: Base.prototype });
  window.WebSocket = Patched;
};

async function boot(page: Page, o: { media?: Partial<StationMediaMock>; live?: boolean; fail?: string; hash?: string; still?: (id: string, route: Route) => Promise<void> | void } = {}) {
  const mock = newMock({ settings: { 'access.ui.overview': 'smplwise' } });
  await installStationsMock(page, mock);
  const mm = newMediaMock({ mode: 'video', ...o.media });
  await installStationMediaMock(page, mock, mm);
  if (o.fail) await page.addInitScript(FAILING, o.fail);
  await meWith(page, o.live ?? true);
  await overviewRoute(page, mock, o.still);
  await openStations(page, o.hash ? { hash: o.hash } : {});
  return { mock, mm };
}

const stationsReady = (page: Page) => expect(page.locator(`${ST} [data-wk-stations][data-wk-state="ready"]`)).toBeVisible({ timeout: 30_000 });
const overviewReady = (page: Page) => expect(page.locator(`${OV} [data-wiskey-door]`).first()).toBeVisible({ timeout: 30_000 });

/** The live layer of a card (wk-station-picture) on either screen. */
const layer = (page: Page, screen: string, id: string) =>
  page.locator(screen === ST ? `${ST} [data-wk-station="${id}"] wk-station-picture` : `${OV} [data-wiskey-door="${id}"] wk-station-picture`);
const playing = (page: Page, screen: string, id: string) => layer(page, screen, id).locator('sw-camera-tile[data-picture-live]');
/** A card brought on screen (a phone shows one or two at a time: only a card on screen plays). */
const onScreen = (page: Page, screen: string, id: string) => page.locator(screen === ST ? `${ST} [data-wk-station="${id}"]` : `${OV} [data-wiskey-door="${id}"]`).scrollIntoViewIfNeeded();
const common = (page: Page, screen: string, value: 'still' | 'live') => page.locator(`${screen} sw-segmented button[data-picture="${value}"]`);

async function shot(page: Page, info: TestInfo, name: string) {
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`), animations: 'disabled' });
}

test.describe('STATION-LIVE-TOGGLE-2770: picture or live video', () => {
  tallDesktop(); // every station of the mock on one page from 1024 px
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('stations screen: the common choice, one station of its own, kept after a reload and shared with the entry center', async ({ page }, info) => {
    test.slow();
    const { mm } = await boot(page);
    await stationsReady(page);
    // the default: a picture on every card, the common choice says so, each camera card has its own key
    await expect(common(page, ST, 'still')).toHaveAttribute('aria-pressed', 'true');
    for (const id of CAMERAS) await expect(layer(page, ST, id).locator('[data-picture-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator(`${ST} [data-wk-station="store"] wk-station-picture`)).toHaveCount(0); // no camera: the card as before
    expect(mm.mediaReads).toEqual([]); // a picture asks nothing of the media route
    await shot(page, info, 'stations-picture');

    // everything live: every camera card on screen plays its station's relay path
    await common(page, ST, 'live').click();
    await expect(common(page, ST, 'live')).toHaveAttribute('aria-pressed', 'true');
    for (const id of ['gate', 'lobby']) {
      await onScreen(page, ST, id);
      await expect(playing(page, ST, id)).toHaveCount(1, { timeout: 15_000 });
      await expect(layer(page, ST, id)).toHaveAttribute('data-picture', 'playing', { timeout: 15_000 });
    }
    expect(await playing(page, ST, 'gate').evaluate((el) => (el as unknown as { livePath: string }).livePath)).toBe('api/v1/access-control/stations/gate/live/ws?profile=sub');
    await shot(page, info, 'stations-live');

    // one station of its own: lobby back to a picture, the others stay live
    await layer(page, ST, 'lobby').locator('[data-picture-toggle]').click();
    await expect(playing(page, ST, 'lobby')).toHaveCount(0);
    await expect(layer(page, ST, 'lobby').locator('[data-picture-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await onScreen(page, ST, 'gate');
    await expect(playing(page, ST, 'gate')).toHaveCount(1, { timeout: 15_000 });

    // a reload keeps both: everything live, lobby a picture
    await page.reload();
    await page.waitForSelector('sw-app');
    await stationsReady(page);
    await expect(common(page, ST, 'live')).toHaveAttribute('aria-pressed', 'true');
    await onScreen(page, ST, 'gate');
    await expect(playing(page, ST, 'gate')).toHaveCount(1, { timeout: 15_000 });
    await expect(playing(page, ST, 'lobby')).toHaveCount(0);

    // the entry center reads the same choice
    await page.goto(`/?design=a&skin=classic&scheme=light&look=performance:full#/wiskey/overview`);
    await overviewReady(page);
    await expect(common(page, OV, 'live')).toHaveAttribute('aria-pressed', 'true');
    await onScreen(page, OV, 'gate');
    await expect(playing(page, OV, 'gate')).toHaveCount(1, { timeout: 15_000 });
    await expect(playing(page, OV, 'lobby')).toHaveCount(0);

    // back on the stations screen: the common "picture" forgets lobby's own choice and stops every stream
    await page.goto(`/?design=a&skin=classic&scheme=light&look=performance:full#/wiskey/devices`);
    await stationsReady(page);
    await common(page, ST, 'still').click();
    for (const id of CAMERAS) await expect(playing(page, ST, id)).toHaveCount(0);
    await common(page, ST, 'live').click();
    await onScreen(page, ST, 'lobby');
    await expect(playing(page, ST, 'lobby')).toHaveCount(1, { timeout: 15_000 });
  });

  test('stations screen: a stream that fails falls back to the picture with a small mark, never an empty box', async ({ page }, info) => {
    await boot(page, { fail: 'park' });
    await stationsReady(page);
    await common(page, ST, 'live').click();
    await expect(playing(page, ST, 'gate')).toHaveCount(1, { timeout: 15_000 });
    await onScreen(page, ST, 'park');
    await expect(layer(page, ST, 'park')).toHaveAttribute('data-picture', 'failed', { timeout: 15_000 });
    await expect(playing(page, ST, 'park')).toHaveCount(0);
    await expect(layer(page, ST, 'park').locator('[data-picture-tag="failed"]')).toBeVisible();
    await expect(page.locator(`${ST} [data-wk-station="park"] [data-wk-still] img`)).toBeVisible(); // the picture, not an empty box
    await shot(page, info, 'stations-failed');
  });

  test('stations screen: the setting off disables the common choice with its reason; no video permission, no key at all', async ({ page }) => {
    await boot(page, { media: { mode: 'off' } });
    await stationsReady(page);
    await expect(page.locator(`${ST} [data-wk-picture-choice="off"] sw-segmented`)).toHaveAttribute('disabled', '');
    await expect(page.locator(`${ST} [data-wk-picture-off]`)).toHaveText('כבוי בהגדרות');
    await expect(page.locator(`${ST} [data-picture-toggle]`)).toHaveCount(0);

    const other = await page.context().newPage();
    await boot(other, { live: false });
    await stationsReady(other);
    await expect(other.locator(`${ST} [data-wk-picture-choice]`)).toHaveCount(0);
    await expect(other.locator(`${ST} [data-picture-toggle]`)).toHaveCount(0);
    await other.close();
  });

  test('entry center: the common choice, one door of its own, kept after a reload, and the failed stream falls back', async ({ page }, info) => {
    test.slow();
    await boot(page, { hash: '#/wiskey/overview', fail: 'park' });
    await overviewReady(page);
    await expect(common(page, OV, 'still')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(`${OV} [data-wiskey-camera="gate"] .tag`)).toHaveText('צילום');
    await shot(page, info, 'overview-picture');

    await common(page, OV, 'live').click();
    await expect(playing(page, OV, 'gate')).toHaveCount(1, { timeout: 15_000 });
    await expect(layer(page, OV, 'gate')).toHaveAttribute('data-picture', 'playing', { timeout: 15_000 });
    await onScreen(page, OV, 'park');
    await expect(layer(page, OV, 'park')).toHaveAttribute('data-picture', 'failed', { timeout: 15_000 });
    await expect(page.locator(`${OV} [data-wiskey-camera="park"] img`)).toBeVisible();
    await shot(page, info, 'overview-live');

    await layer(page, OV, 'gate').locator('[data-picture-toggle]').click();
    await expect(playing(page, OV, 'gate')).toHaveCount(0);
    await onScreen(page, OV, 'lobby');
    await expect(playing(page, OV, 'lobby')).toHaveCount(1, { timeout: 15_000 });

    await page.reload();
    await page.waitForSelector('sw-app');
    await overviewReady(page);
    await expect(common(page, OV, 'live')).toHaveAttribute('aria-pressed', 'true');
    await onScreen(page, OV, 'lobby');
    await expect(playing(page, OV, 'lobby')).toHaveCount(1, { timeout: 15_000 });
    await expect(playing(page, OV, 'gate')).toHaveCount(0);

    await common(page, OV, 'still').click();
    await expect(playing(page, OV, 'lobby')).toHaveCount(0);
    await expect(layer(page, OV, 'gate').locator('[data-picture-toggle]')).toHaveAttribute('aria-pressed', 'false');
  });

  test("entry center: a still on its way shimmers with a word, a failed one says so and is asked again; the lock line and the name", async ({ page }, info) => {
    let held: (() => void) | null = null;
    let lobbyTries = 0;
    await boot(page, {
      hash: '#/wiskey/overview',
      still: async (id, route) => {
        if (id === 'gate') {
          await new Promise<void>((r) => (held = r)); // the picture that takes its time
          return route.fallback();
        }
        if (id === 'lobby' && lobbyTries++ < 1) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"snapshot_unavailable"}' });
        return route.fallback();
      },
    });
    await overviewReady(page);
    const gate = page.locator(`${OV} [data-wiskey-camera="gate"]`);
    await expect(gate).toHaveAttribute('data-still-phase', 'loading');
    await expect(gate.locator('.loadword')).toHaveText('טוען תמונה…');
    await expect(gate.locator('.tag')).toHaveCount(0); // never "צילום" over an empty box
    // the failed one: words and a retry key, then the picture by itself
    const lobby = page.locator(`${OV} [data-wiskey-camera="lobby"]`);
    await expect(lobby).toHaveAttribute('data-camera-state', 'unavailable', { timeout: 10_000 });
    await expect(lobby.locator('[data-wiskey-still-retry]')).toBeVisible();
    await shot(page, info, 'overview-still-states');
    await expect(lobby).toHaveAttribute('data-camera-state', 'image', { timeout: 15_000 });
    await expect(lobby).toHaveAttribute('data-still-phase', 'image', { timeout: 15_000 });
    (held as (() => void) | null)?.();
    await expect(gate).toHaveAttribute('data-still-phase', 'image', { timeout: 15_000 });
    await expect(gate.locator('.tag')).toHaveText('צילום');
    // the lock line: "camera only" for the parking (a camera, no lock); the gate has its managed door
    await expect(page.locator(`${OV} [data-wiskey-door="park"] [data-wiskey-lock-fact]`)).toHaveText('מצלמה בלבד');
    await expect(page.locator(`${OV} [data-wiskey-door="gate"] [data-wiskey-lock-fact]`)).toHaveAttribute('data-wiskey-lock-fact', 'lock_enabled');
    // the name wraps to a second line before it is cut
    const b = page.locator(`${OV} [data-wiskey-door="gate"] .title b`);
    expect(await b.evaluate((el) => getComputedStyle(el).whiteSpace)).not.toBe('nowrap');
  });

  test('entry center: no lock and no camera is not "camera only"', async ({ page }) => {
    const mock = newMock({ settings: { 'access.ui.overview': 'smplwise' } });
    mock.stations = mock.stations.map((s) => (s.id === 'store' ? { ...s, lock_enabled: false, locks: [] } : s));
    await installStationsMock(page, mock);
    await installStationMediaMock(page, mock, newMediaMock({ mode: 'video' }));
    await meWith(page, true);
    await overviewRoute(page, mock);
    await openStations(page, { hash: '#/wiskey/overview' });
    await overviewReady(page);
    const fact = page.locator(`${OV} [data-wiskey-door="store"] [data-wiskey-lock-fact]`);
    await expect(fact).toHaveAttribute('data-wiskey-lock-fact', 'no_lock');
    await expect(fact).not.toHaveText('מצלמה בלבד');
  });
});
