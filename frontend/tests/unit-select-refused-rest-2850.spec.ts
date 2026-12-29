import { test, expect, type Page } from '@playwright/test';
import { mount } from './helpers/form-page';
import { Server, WHY, choose, openScreen, refused } from './helpers/refused-list';
import { DEPTS, adminDept } from './tickets-mocks';

// SELECT-REFUSED-2850: the other screens whose lists save the moment something is chosen. The reason is in unit-select-refused-2850.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-select-refused-rest-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1280, height: 900 } });

/** The answers by path; anything else is not found. */
const reads = (by: Record<string, unknown>) => new Server((s) => by[s.path]);
const set = (page: Page, tag: string, props: Record<string, unknown>) => page.evaluate(([t, p]) => {
  const el = document.querySelector(t as string) as HTMLElement;
  for (const [k, v] of Object.entries(p as Record<string, unknown>)) (el as unknown as Record<string, unknown>)[k] = Array.isArray(v) ? new Set(v) : v;
}, [tag, props] as const);

test('the place of a door station', async ({ page }) => {
  const server = reads({
    'intercom/door-map': {
      state: 'ready', has_copy: true, locks: [], sites: [{ id: 's1', name: 's1' }], buildings: [{ id: 'b1', site_id: 's1', name: 'b1' }],
      stations: [{ id: 'st1', name: 'gate', same_name: false, online: true, relays: [], placement: { site_id: null, building_id: 'b1' } }],
    },
    'doors/settings': { editor_block: 'blocked', editor_allowed_available: false, lock_jobs: [], conversion: 'off' },
  });
  await openScreen(page, 'screens/system-doors', server);
  await mount(page, 'sw-door-setup', {});
  await refused(server, 'placement', page.locator('[data-door-placement="gate"] select'), 'building:b1', 'site:s1');
});

test('the group of a climate device', async ({ page }) => {
  const server = reads({ 'devices/climate-kinds': { climate: [{ entity_id: 'climate.c1', name: 'c1', area_id: null, area_name: null, kind: 'ac', auto: 'ac', set: null }] } });
  await openScreen(page, 'screens/devices-climate-kind-admin', server);
  await mount(page, 'devices-climate-kind-admin', {});
  await refused(server, 'climate', page.locator('[data-climate-kind="climate.c1"]'), 'auto', 'heating');
});

test('the type of a device', async ({ page }) => {
  const server = reads({
    'devices/device-types': {
      devices: ['d1', 'd2'].map((name) => ({
        entity_id: `switch.${name}`, name, domain: 'switch', device_class: null, area_id: null, area_name: null, floor_id: null, floor_name: null, state: 'off', available: true, kind: 'switch', auto: 'switch', set: null,
        options: ['switch', 'light'], set_by: null, set_at: null, bulk_on_allowed: false,
      })),
    },
  });
  await openScreen(page, 'screens/devices-type-admin', server);
  await mount(page, 'devices-type-admin', {});
  await refused(server, 'type', page.locator('table [data-type-select="switch.d1"]'), 'auto', 'light');
  // the table is drawn for other devices while the save is on its way: the row that takes the place shows its own value
  await choose(server, page.locator('table [data-type-select="switch.d1"]'), 'light', async () => {
    await page.locator('[data-type-search]').fill('d2');
    await expect(page.locator('table [data-type-select]')).toHaveCount(1);
    await expect.soft(page.locator('table [data-type-select="switch.d2"]')).toHaveValue('auto', { timeout: 1000 });
    await page.locator('[data-type-search]').fill('');
  });
  for (const d of ['d1', 'd2']) await expect.soft(page.locator(`table [data-type-select="switch.${d}"]`)).toHaveValue('auto', { timeout: 1000 });
});

test('the area of a room on the plan', async ({ page }) => {
  const server = reads({
    'plan/area-links': {
      rows: [{
        zone_id: 'z1', zone_name: 'room', kind: 'room', revision: 1, floor_id: 'f1', floor_name: 'f1', floor_level: 0, building_name: 'b', area_id: 'a1', area_name: 'a1', dangling: false, suggestion: null, status: 'linked',
      }],
      areas: ['a1', 'a2'].map((id) => ({ area_id: id, name: id, floor_name: null })), counts: { linked: 1, suggested: 0, none: 0, dangling: 0 },
    },
  });
  await openScreen(page, 'screens/plan-area-links-admin', server);
  await mount(page, 'plan-area-links-admin', {});
  await refused(server, 'area', page.locator('[data-area-link-select]'), 'a1', 'a2');
});

test('the room of a presence sensor, in the table and in its window', async ({ page }) => {
  const server = reads({
    'presence/building/sensors': {
      sensors: [{ entity_id: 'binary_sensor.p1', name: 'p1', area_id: 'a1', area_name: 'a1', device_class: 'motion', tagged: true, state: 'off', placed: true }], rooms: ['a1', 'a2'].map((id) => ({ area_id: id, name: id })),
      settings: { enabled: true },
    },
    'presence/building/history': { rows: 0, oldest: null, retention_days: 30, enabled: true },
  });
  await openScreen(page, 'screens/system-building-presence', server);
  await mount(page, 'system-building-presence', { editable: true });
  await refused(server, 'room, in the table', page.locator('[data-building-room="row"]'), 'a1', 'a2');
  await page.locator('[data-building-more]').click();
  await refused(server, 'room, in the window', page.locator('[data-building-room="editor"]'), 'a1', 'a2');
});

const device = (key: string, kind: string, extra: Record<string, unknown> = {}) => ({
  key, name: key, kind, kind_source: 'auto', approved: true, public: false, profile: 'generic', profile_source: 'manual', confidence: 'exact', anchor_entity_id: `media_player.${key}`, floor_name: 'f1', area_name: 'a1', area_id: 'a1',
  audio_link_key: null, audio_default: 'screen', volume_max: null, model_keys: [], also_turns_on: [], endpoints: [], ...extra,
});
const MEDIA = {
  'multimedia/admin/devices': { devices: [device('tv', 'screen'), device('amp', 'receiver'), device('box', 'speaker', { area_id: null, area_name: null, floor_name: null })], suggestions: [] },
  'multimedia/status': { enabled: true, bridge: null }, 'multimedia/remote-default': { sections: [], more: [] }, settings: { settings: {} },
  'devices/tree': { floors: [{ floor_id: 'f1', name: 'f1', areas: [{ area_id: 'a1', name: 'a1' }] }] },
};

test('a screen of the multimedia', async ({ page }) => {
  const server = reads(MEDIA);
  await openScreen(page, 'screens/system-multimedia', server);
  await mount(page, 'system-multimedia', {});
  await set(page, 'system-multimedia', { editing: ['tv'] });
  const form = page.locator('[data-mm-form="tv"]');
  await refused(server, 'kind', form.locator('[data-mm-kind]'), 'screen', 'speaker');
  await refused(server, 'profile', form.locator('[data-mm-profile]'), 'generic', 'lg_webos');
  await refused(server, 'amplifier', form.locator('[data-mm-link]'), '', 'amp');
  await expect.soft(page.locator('system-multimedia').getByText(WHY)).toBeVisible({ timeout: 1000 });
});

test('a player of the multimedia', async ({ page }) => {
  const server = reads(MEDIA);
  await openScreen(page, 'screens/system-multimedia-players', server);
  await mount(page, 'system-multimedia-players', {});
  await set(page, 'system-multimedia-players', { editing: ['box'] });
  const form = page.locator('[data-mm-form="box"]');
  await refused(server, 'kind', form.locator('[data-mm-kind]'), 'speaker', 'player');
  await refused(server, 'amplifier', form.locator('[data-mm-link]'), '', 'amp');
  await refused(server, 'room', form.locator('[data-mm-area]'), '', 'a1');
  await expect.soft(page.locator('system-multimedia-players').getByText(WHY)).toBeVisible({ timeout: 1000 });
});

test('the casting to screens', async ({ page }) => {
  const server = reads({
    'multimedia/cast/config': {
      config: { enabled: true, origin: null, origin_verified_at: null, max_sessions: 2, minutes: 10, allow_main: false, power_off_after: false, blocked_display: 'hide', max_extensions: 2, test_seconds: 60 },
      relay: { option: true, listening: true, container_port: 1, error: null }, bridge: { paired: true, version: '1', required: '1', ready: true }, ready: true, reason: null,
    },
    'multimedia/cast/screens': {
      screens: [{
        key: 'tv', name: 'tv', kind: 'screen', approved: true, public: false, floor_name: null, area_name: null, detected: null, effective: { method: 'none', confidence: 'exact', reason: '' }, target_entity_id: null,
        settings: { allow: true, method: 'auto', minutes: null, permanent: false, allow_main: null }, casting_session_id: null,
      }],
    },
    'multimedia/cast/sessions': { sessions: [] },
  });
  await openScreen(page, 'screens/system-cast', server);
  await page.evaluate(() => { // this screen works in the local network only, which is the root of the address
    document.head.append(Object.assign(document.createElement('base'), { href: '/app/' }));
    history.replaceState(null, '', '/');
  });
  await mount(page, 'system-cast', {});
  await refused(server, 'method', page.locator('[data-cast-method]'), 'auto', 'none', 'chosen, open');
  await refused(server, 'main', page.locator('[data-cast-screen-main]'), '', 'yes', 'chosen, open');
  await refused(server, 'screen minutes', page.locator('[data-cast-screen-minutes]'), '', '10', 'chosen, open');
  await refused(server, 'minutes', page.locator('[data-cast-minutes]'), '10', '30', 'chosen, open');
});

test('the settings of the requests: the hour of the summary, the location of a department, the weight of a priority', async ({ page }) => {
  const server = reads({
    'tickets/admin/locations': {
      locations: ['l1', 'l2'].map((id) => ({ id, name: id, address: '', lat: null, lng: null, active: true, nav_url: '', plan_zone_id: null, references: 0, revision: 1, updated_at: '2026-01-01T00:00:00Z', is_default: id === 'l1' })),
      default_id: 'l1', department_defaults: { d1: 'l1' }, max: 20,
    },
    'tickets/admin/departments': { departments: [{ id: 'd1', name: 'd1', active: true }] },
  });
  await openScreen(page, ['overview-settings', 'settings-locations', 'settings-dept'].map((f) => `tickets/${f}`), server);
  await mount(page, 'ticket-overview-settings', { doc: { revision: 1, ui: { dash_digest_hour: 7 } } });
  await refused(server, 'hour', page.locator('[data-digest-hour]'), '7', '9');
  await mount(page, 'tickets-locations-settings', {});
  await refused(server, 'location', page.locator('tickets-locations-settings select'), 'l1', 'l2');
  const dept = adminDept(DEPTS[0], 0);
  await mount(page, 'tickets-dept-editor', { dept });
  const { key, severity } = dept.priorities[0];
  await refused(server, 'weight', page.locator(`[data-prio-severity="${key}"]`), severity, ['info', 'alert', 'critical'].find((s) => s !== severity) ?? '');
});
