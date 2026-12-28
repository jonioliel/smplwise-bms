import { test, expect } from '@playwright/test';
import { mount } from './helpers/form-page';
import { Server, WHY, choose, openScreen, refused } from './helpers/refused-list';

// SELECT-REFUSED-2850: a list that saves the moment something is chosen shows the value that is saved. When the server refuses, the list goes back
// to it. An option that a person chose by hand no longer follows the `selected` attribute, and after a refusal the saved value did not change, so a
// plain binding has nothing to write: `.selected=${live(...)}` compares with the page itself.
// The real screens, bundled with esbuild on a mocked page (helpers/form-page.ts); no server.
//   npx playwright test -c playwright.unit.config.ts tests/unit-select-refused-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1280, height: 900 } });

test.describe('the alarm', () => {
  const zone = (id: string, bypass: string | null) => ({
    entity_id: id, name: id, platform: 'x', device_class: null, kind: 'opening', state: 'off', available: true, open: false, fault: false, tamper: false, battery_low: false, battery_level: null, alarmed: false,
    bypassed: false, last_changed: null, area_id: null, area_name: null, ha_floor_name: null, zone_number: 1, aux: [], shared: false, panels: ['alarm_control_panel.a'],
    bypass: bypass ? { entity_id: bypass, domain: 'switch', name: bypass, state: 'off', strategy: 'override' } : null,
  });
  const panel = (id: string, zones: unknown[]) => ({
    entity_id: id, name: id, platform: 'x', integration: 'X', integration_note: '', config_entry_id: 'e1', device_id: null, state: 'disarmed', available: true, fresh: true, last_changed: null, changed_by: null,
    arm_modes: ['arm_away'], features_reported: true, code_format: 'number', code_arm_required: true, needs_code_arm: true, needs_code_disarm: true, area_name: null, open_sensors: [], bypassed_sensors: [], zones,
    unpaired_controls: [], ready: { ready: true, open: [], faults: [] }, panel_code: { set: false, set_at: null, set_by: null },
  });
  const config = () => ({
    panels: [panel('alarm_control_panel.a', [zone('binary_sensor.z1', 'switch.b1')]), panel('alarm_control_panel.b', [])], excluded: [],
    overrides: [{ zone_entity_id: 'binary_sensor.z1', panel_entity_id: 'alarm_control_panel.a', bypass_entity_id: 'switch.b1', excluded: 0, updated_at: '2026-01-01T00:00:00Z', updated_by: null }],
    candidates: { zones: [], controls: ['switch.b1', 'switch.b2'].map((id) => ({ entity_id: id, name: id, platform: 'x', domain: 'switch' })) }, integrations: {}, fallback_controls: [], not_alarm: [],
    settings: { remote_control: false, remote_disarm: false, remote_codeless: false, code_mode: 'personal_pin', pin_min_length: 4 } as Record<string, unknown>,
  });
  const SETTINGS = [['remote_control', 'false', 'true'], ['remote_disarm', 'false', 'true'], ['remote_codeless', 'false', 'true'], ['code_mode', 'personal_pin', 'panel_code']] as const;

  test('its settings and the pairing of a sensor', async ({ page }) => {
    const server = new Server((s) => (s.path === 'alarm/config' ? config() : undefined));
    await openScreen(page, 'screens/system-alarm', server);
    await mount(page, 'system-alarm-settings', { canEdit: true });
    for (const [key, saved, to] of SETTINGS) await refused(server, key, page.locator(`[data-alarm-setting="${key}"]`), saved, to);
    await refused(server, 'bypass', page.locator('[data-pair-select]'), 'switch.b1', 'switch.b2');
    await refused(server, 'panel', page.locator('[data-zone-panel]'), 'alarm_control_panel.a', 'alarm_control_panel.b');
    await expect(page.locator('system-alarm-settings [role="alert"]')).toContainText(WHY);
  });

  test('a setting that was saved stays on the screen, also when the reading after it fails', async ({ page }) => {
    const now = config();
    let reads = true;
    const server = new Server((s) => (s.path === 'alarm/config' && reads ? now : undefined), (s) => {
      for (const [k, v] of Object.entries(s.body ?? {})) now.settings[k.replace('alarm.', '')] = v === 'true' ? true : v === 'false' ? false : v;
      return {};
    });
    server.refuse = false;
    await openScreen(page, 'screens/system-alarm', server);
    await mount(page, 'system-alarm-settings', { canEdit: true });
    for (const [key, , to] of SETTINGS) {
      const list = page.locator(`[data-alarm-setting="${key}"]`);
      await choose(server, list, to, async () => {
        await expect.soft(list, `${key}, while it is saved`).toHaveValue(to, { timeout: 1000 });
        await expect.soft(list).toBeDisabled({ timeout: 1000 });
      });
      await expect(page.locator(`[data-alarm-setting="${key}"]`), key).toHaveValue(to);
    }
    reads = false;
    for (const [key, saved] of SETTINGS) {
      await choose(server, page.locator(`[data-alarm-setting="${key}"]`), saved);
      await expect.soft(page.locator(`[data-alarm-setting="${key}"]`), `${key}, not read again`).toHaveValue(saved, { timeout: 1000 });
    }
  });

  test('the policy of a user', async ({ page }) => {
    const now: Record<string, unknown> = { user_id: 'u2', arm_policy: 'code_required', disarm_policy: 'code_required', pin_set: true, pin_set_at: null, pin_set_by: null };
    const server = new Server((s) => (s.path === 'alarm/users/u2' ? now : undefined), (s) => Object.assign(now, s.body));
    await openScreen(page, 'screens/system-alarm', server);
    await mount(page, 'system-alarm-user', { canEdit: true, userId: 'u2' });
    const list = (key: string) => page.locator(`[data-alarm-policy="${key}"]`);
    for (const key of ['arm_policy', 'disarm_policy']) await refused(server, key, list(key), 'code_required', 'no_code');
    server.refuse = false;
    await choose(server, list('disarm_policy'), 'no_code');
    await expect(list('disarm_policy')).toHaveValue('no_code');
    await expect.soft(list('arm_policy')).toHaveValue('code_required', { timeout: 1000 });
  });

  test('the next user is shown with the policy of that user', async ({ page }) => {
    const policy = (id: string) => ({ user_id: id, arm_policy: 'code_required', disarm_policy: 'code_required', pin_set: false, pin_set_at: null, pin_set_by: null });
    const server = new Server((s) => (s.path.startsWith('alarm/users/') ? policy(s.path.split('/')[2]) : undefined));
    await openScreen(page, 'screens/system-alarm', server);
    await mount(page, 'system-alarm-user', { canEdit: true, userId: 'u2' });
    const list = (key: string) => page.locator(`[data-alarm-policy="${key}"]`);
    for (const key of ['arm_policy', 'disarm_policy']) await choose(server, list(key), 'no_code');
    // the refusal comes when the next user is on the screen already, and changes nothing there
    const own = async (when: string) => {
      for (const key of ['arm_policy', 'disarm_policy']) await expect.soft(list(key), `${key} of the next user, ${when}`).toHaveValue('code_required', { timeout: 1000 });
    };
    await choose(server, list('arm_policy'), 'no_code', async () => {
      await page.locator('system-alarm-user').evaluate((el: HTMLElement & { userId: string }) => (el.userId = 'u4'));
      await expect(page.locator('[data-alarm-user="u4"]')).toBeVisible();
      await own('before the answer');
    });
    await own('after the answer');
    await expect.soft(page.locator('system-alarm-user [role="alert"]')).toHaveCount(0, { timeout: 1000 });
    await page.locator('system-alarm-user').evaluate((el: HTMLElement & { userId: string }) => (el.userId = 'u3'));
    await expect(page.locator('[data-alarm-user="u3"]')).toBeVisible();
    await page.waitForLoadState('networkidle');
    for (const key of ['arm_policy', 'disarm_policy']) await expect.soft(list(key), `${key} of the next user`).toHaveValue('code_required', { timeout: 1000 });
    // another part of the next user's card, saved: only that part is sent
    await page.locator('[data-user-pin]').fill('4321');
    await page.locator('[data-user-pin-save]').click();
    await expect.poll(() => server.writes.at(-1)).toEqual({ method: 'PUT', path: 'alarm/users/u3/pin', body: { pin: '4321' } });
  });
});

test.describe('the users of Arx', () => {
  const user = (id: string) => ({
    id, username: id, display_name: id, active: true, status: 'active', admin: false, role_id: 'viewer', role_name: 'viewer', scope_type: 'installation', scope_id: '*', scope_name: 'all', reset_mode: 'manager_only', sessions: 0,
    last_sign_in_at: null, second_factor: false, passkeys: 0, ha_user_id: null, whatsapp: null, email: '', notes: '',
  });

  test('how a password is reset, and the same for the next user', async ({ page }) => {
    const server = new Server((s) => (s.path === 'identity/local-users'
      ? { enabled: true, can_manage: true, can_switch: true, channel: 'local', users: ['a1', 'a2'].map(user), public_url: null, whatsapp_ready: false, password_min: 12 } : undefined));
    await openScreen(page, 'screens/system-local-users', server);
    await mount(page, 'system-local-users', { roles: [], scopes: [] });
    const pick = (id: string) => page.locator('system-local-users sw-table').evaluate((el, to) => el.dispatchEvent(new CustomEvent('row-select', { detail: { id: to }, bubbles: true, composed: true })), id);
    await pick('a1');
    const list = page.locator('[data-local-user] select').first();
    await refused(server, 'reset', list, 'manager_only', 'self_service', 'saved');
    await pick('a2');
    await expect(page.locator('[data-local-user="a2"]')).toBeVisible();
    await expect.soft(list, 'reset of the next user').toHaveValue('manager_only', { timeout: 1000 });
    // the refusal comes when another user is on the screen already
    await choose(server, list, 'self_service', async () => {
      await pick('a1');
      await expect(page.locator('[data-local-user="a1"]')).toBeVisible();
      await expect.soft(list, 'before the answer').toHaveValue('manager_only', { timeout: 1000 });
    });
    await expect.soft(list, 'after the answer').toHaveValue('manager_only', { timeout: 1000 });
    await pick('a2');
    // another part of the next user, saved: only that part is sent
    await page.locator('[data-local-pw-set]').click();
    for (const field of ['data-local-pw', 'data-local-pw-again']) await page.locator(`[${field}="user"]`).fill('only-a-test-value');
    await page.locator('[data-local-pw-save]').click();
    await expect.poll(() => server.writes.at(-1)?.path).toBe('identity/local-users/a2/password');
    expect(Object.keys(server.writes.at(-1)?.body ?? {}).sort()).toEqual(['must_change', 'password']);
  });
});
