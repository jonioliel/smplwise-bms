import { test, expect } from '@playwright/test';
import { installAccessMock, NOW, url, WIRE } from './access-control-mocks';

// @unit-page-spec
// ACCESS-CENTER-UNAVAILABLE-2710: the backend answers camera_access `unavailable` for a station whose contract row has no media route
// (AKUVOX-MEDIA-NOMEDIA-2700); the typed value `IntercomCameraAccess` now includes it. The entry center shows it in words, never a broken
// image, and does not crash. Mocked backend, synthetic data only.
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-access-center-unavailable-2710.spec.ts

const SCREEN = 'wiskey-overview';

test('the entry center shows camera_access "unavailable" with its label and no image', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installAccessMock(page);
  const r = WIRE.stations as Record<string, any>;
  const base = r.stations[0] as Record<string, any>;
  const stations = ['no-route', 'with-route'].map((id) => ({
    id, name: id, online: true, call_state: 'idle', sync_state: 'synced', lock_enabled: false, lock_count: 0, locks: [],
    has_camera: true, camera_entity: `camera.${id.replace('-', '_')}`, last_error: null, last_seen: base.last_seen, zone: base.zone,
  }));
  await page.route('**/api/v1/intercom/overview', (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        state: 'ready', configured: true, fresh: true, fetched_at: r.fetched_at, last_error: null, server_time_ms: NOW.getTime(),
        camera_access: { 'no-route': 'unavailable', 'with-route': 'no_host' },
        door_access: { 'no-route': false, 'with-route': false },
        overview: { version: '4.37.0', api_version: 1, default_zone: r.default_zone, stations },
      }),
    }),
  );
  await page.clock.setFixedTime(NOW);
  await page.goto('about:blank');
  await page.goto(url('/wiskey/overview'));
  const still = (id: string) => page.locator(`${SCREEN} [data-wiskey-camera="${id}"]`);
  await expect(still('no-route')).toBeVisible({ timeout: 30_000 });
  await expect(still('no-route')).toHaveAttribute('data-camera-state', 'unavailable');
  await expect(still('no-route')).toContainText('אין תמונה מהמצלמה כרגע');
  await expect(still('no-route').locator('img')).toHaveCount(0);
  // the other values keep their own words
  await expect(still('with-route')).toHaveAttribute('data-camera-state', 'no_host');
  expect(errors).toEqual([]);
});
