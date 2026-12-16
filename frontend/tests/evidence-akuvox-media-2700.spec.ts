import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installAccessMock, NOW, url, WIRE } from './access-control-mocks';
import { settlePage } from './pixel-settle';
import { installStationsMock, newMock, openStations } from './wiskey-stations-mocks';
import { installStationMediaMock, newMediaMock } from './wiskey-station-media-mocks';
import { tallDesktop } from './helpers/tall-desktop';

// AKUVOX-MEDIA-2700: the entry center's door cards when a station's camera comes from its Home Assistant camera (WisKey gave no host -
// today's Akuvox stations), against the MOCKED access-control backend (synthetic data only: no WisKey, no Home Assistant, no station, no
// go2rtc). The overview answers `camera_access` as the backend does (services/station_camera_source.py, wiskey_camera.camera_access):
//   - "Akuvox lobby" (no host, the bridge reads its camera's source): `ready` - the still is shown, never the "no host" sentence;
//   - "Akuvox gate" (no host, the bridge is older than 0.3.1): `bridge_too_old` - a clear sentence that names the update;
//   - "Akuvox side" (no host, nobody who may read the camera's source has opened it): `needs_admin` - says what an administrator does;
//   - "Hikvision door" (a host): `ready`, as before; "Hikvision back" (no host, no bridge): the old `no_host` sentence, unchanged.
// Desktop, tablet and phone; a card in words keeps the height of a card with a picture. Evidence shots:
// docs/design/evidence/AKUVOX-MEDIA-2700/.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-akuvox-media-2700.spec.ts --workers=2

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'AKUVOX-MEDIA-2700');
const SCREEN = 'wiskey-overview';

// a synthetic still (the browser renders it by its content type; the URL keeps its .jpg name)
const STILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#3c4a5c"/><rect x="230" y="60" width="180" height="260" rx="8" fill="#5d6f86"/><circle cx="380" cy="190" r="9" fill="#c9d3e0"/><rect x="0" y="300" width="640" height="60" fill="#2b3644"/></svg>`;

type Access = 'ready' | 'no_media' | 'no_host' | 'no_credentials' | 'bridge_too_old' | 'needs_admin';
const STATIONS: Array<{ id: string; name: string; access: Access }> = [
  { id: 'ak-lobby', name: 'לובי Akuvox', access: 'ready' },
  { id: 'ak-gate', name: 'שער Akuvox', access: 'bridge_too_old' },
  { id: 'ak-side', name: 'כניסה צדדית Akuvox', access: 'needs_admin' },
  { id: 'hk-door', name: 'דלת Hikvision', access: 'ready' },
  { id: 'hk-back', name: 'אחורית Hikvision', access: 'no_host' },
];

async function overviewRoute(page: Page) {
  const r = WIRE.stations as Record<string, any>;
  const base = r.stations[0] as Record<string, any>;
  const stations = STATIONS.map((s) => ({
    id: s.id, name: s.name, online: true, call_state: 'idle', sync_state: 'synced', lock_enabled: false, lock_count: 0, locks: [],
    has_camera: true, camera_entity: `camera.${s.id.replace('-', '_')}_snapshot`, last_error: null, last_seen: base.last_seen, zone: base.zone,
  }));
  await page.route('**/api/v1/intercom/overview', (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        state: 'ready', configured: true, fresh: true, fetched_at: r.fetched_at, last_error: null, server_time_ms: NOW.getTime(),
        camera_access: Object.fromEntries(STATIONS.map((s) => [s.id, s.access])),
        door_access: Object.fromEntries(STATIONS.map((s) => [s.id, false])),
        overview: { version: '4.37.0', api_version: 1, default_zone: r.default_zone, stations },
      }),
    }),
  );
  await page.route('**/api/v1/intercom/stations/*/camera-snapshot.jpg**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Cache-Control': 'private, max-age=60' }, body: STILL_SVG }),
  );
}

async function shot(page: Page, info: TestInfo, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`) });
}

test.describe('the entry center: a station camera through its Home Assistant camera', () => {
  test.beforeEach(() => {
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  });

  test('ready from the camera, an old bridge and a missing administrator said in words, no "no host" for those', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await installAccessMock(page);
    await overviewRoute(page);
    await page.clock.setFixedTime(NOW);
    await page.goto('about:blank');
    await page.goto(url('/wiskey/overview'));
    const still = (id: string) => page.locator(`${SCREEN} [data-wiskey-camera="${id}"]`);
    await expect(still('ak-lobby')).toBeVisible({ timeout: 30_000 });

    // the Akuvox station without a host: its camera's still, not the "no host" sentence
    await expect(still('ak-lobby')).toHaveAttribute('data-camera-state', 'image');
    await expect.poll(() => still('ak-lobby').locator('img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    await expect(still('ak-lobby')).not.toContainText('WisKey לא מסר');
    await expect(still('hk-door')).toHaveAttribute('data-camera-state', 'image');

    // a bridge too old: the update is named
    await expect(still('ak-gate')).toHaveAttribute('data-camera-state', 'bridge_too_old');
    await expect(still('ak-gate')).toContainText('רכיב החיבור ישן מדי להצגת מצלמת העמדה');
    await expect(still('ak-gate')).toContainText('0.3.1');
    await expect(still('ak-gate').locator('img')).toHaveCount(0);

    // nobody who may read the source opened it yet: what an administrator does
    await expect(still('ak-side')).toHaveAttribute('data-camera-state', 'needs_admin');
    await expect(still('ak-side')).toContainText('מנהל');
    await expect(still('ak-side').locator('img')).toHaveCount(0);

    // no host and no way through Home Assistant: the old sentence, unchanged
    await expect(still('hk-back')).toHaveAttribute('data-camera-state', 'no_host');
    await expect(still('hk-back')).toContainText('WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה');

    // no infrastructure branding on the control screen
    const text = await page.locator(SCREEN).evaluate((el) => (el.shadowRoot ?? el).textContent ?? '');
    expect(text).not.toMatch(/Home Assistant|\bHA\b|הום אסיסטנט/);

    // the new sentences live inside the card's existing still box: a card in words is exactly as tall as one with a picture (this row adds
    // no height to the entry center's grid, whose own paging is unchanged)
    const height = async (id: string) => (await still(id).boundingBox())!.height;
    const pictured = await height('ak-lobby');
    for (const id of ['ak-gate', 'ak-side', 'hk-back']) expect(Math.abs((await height(id)) - pictured), id).toBeLessThanOrEqual(1);
    await shot(page, info, 'entry-center');
    // the phone: the two sentences in full (the card's still area wraps them)
    if (info.project.name === 'mobile') {
      await still('ak-side').scrollIntoViewIfNeeded();
      await shot(page, info, 'entry-center-needs-admin');
    }
    expect(errors).toEqual([]);
  });

  test('English: the two new sentences are translated', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one viewport is enough for the words');
    await installAccessMock(page);
    await overviewRoute(page);
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    // the server's copy of the choice wins over the local mirror (i18n/ui-lang.ts): it says English too
    await page.route('**/api/v1/me/prefs**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }) }),
    );
    await page.clock.setFixedTime(NOW);
    await page.goto('about:blank');
    await page.goto(url('/wiskey/overview'));
    const still = (id: string) => page.locator(`${SCREEN} [data-wiskey-camera="${id}"]`);
    await expect(still('ak-gate')).toBeVisible({ timeout: 30_000 });
    await expect(still('ak-gate')).toContainText('too old');
    await expect(still('ak-side')).toContainText('administrator');
    await shot(page, info, 'entry-center-en');
  });
});

// The live video: an Akuvox station's drawer in "תחנות ודלתות" plays the station's stream (the server registers it from WisKey's published
// `media.rtsp` route, tests/test_akuvox_media_contract_2700.py) - the screen is maker-agnostic, so the mocked station media of
// tests/wiskey-station-media-mocks.ts (a drawn canvas over a fake peer connection) stands for it. Arx's own source has the main profile only.
test.describe('the station drawer: live video of an Akuvox station', () => {
  tallDesktop();
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('the card still and the live player in the drawer, main profile only, no platform name', async ({ page }, info) => {
    const mock = newMock();
    const lobby = mock.stations.find((x) => x.id === 'lobby')!;
    Object.assign(lobby, { name: 'לובי Akuvox', model: 'R20K', firmware: 'test-firmware' });
    await installStationsMock(page, mock);
    await installStationMediaMock(page, mock, newMediaMock({ mode: 'video', station: { lobby: 'main_only' } }));
    await openStations(page);
    const screen = 'wiskey-stations';
    await expect(page.locator(`${screen} [data-wk-stations][data-wk-state="ready"]`)).toBeVisible({ timeout: 30_000 });
    await page.locator(`${screen} [data-wk-grid] [data-wk-station="lobby"] button.open`).click();
    const drawer = page.locator(`${screen} sw-drawer[data-wk-drawer]`);
    await expect(drawer).toHaveAttribute('open', '');
    const player = drawer.locator('wk-station-live sw-live-player');
    await expect(player).toBeVisible();
    await expect.poll(() => player.evaluate((el) => (el as unknown as { status: string }).status), { timeout: 15_000 }).toBe('playing');
    await expect(drawer.locator('wk-station-live [data-wk-quality]')).toHaveCount(0);
    await expect(drawer).toContainText('לובי Akuvox');
    const text = (await drawer.innerText()) + (await drawer.locator('wk-station-live').evaluate((el) => el.shadowRoot?.textContent ?? ''));
    expect(text).not.toMatch(/home\s*assistant|go2rtc|rtsp|\bHA\b/i);
    fs.mkdirSync(EVIDENCE, { recursive: true });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.screenshot({ path: path.join(EVIDENCE, `station-drawer-video-${info.project.name}.png`), animations: 'disabled' });
  });
});
