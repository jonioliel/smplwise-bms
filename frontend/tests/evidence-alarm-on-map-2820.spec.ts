import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { FLOOR, anchorRow, haEntity, installPerfMock } from './perf-3d-mocks';

// SCOPE-LISTS-2820: the alarm on the floor map. alarm.view shows the state and nothing to do with it; whoever may arm or disarm also gets the way
// to the alarm page; without a permission of the alarm the server sends no row of it, and the page has no word about it.
// Mocked backend (perf-3d-mocks.ts), invented names. SW_SHOTS=<folder> also writes the pictures.

const SHOTS = process.env.SW_SHOTS ?? '';
const PANEL = 'alarm_control_panel.test_house';
const BASE = ['map.read', 'events.read', 'cameras.read', 'entity.state.read', 'devices.read'];

async function open(page: Page, more: string[], withAlarm: boolean, lang = 'he', scheme = 'light') {
  await page.addInitScript((l) => {
    localStorage.setItem('sw.map.sidelist', '1');
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
  await installPerfMock(page, {
    settings: { 'ui.scheme': scheme, 'ui.lang': lang },
    map: (b) => {
      const row = anchorRow('an-alarm', 'L0', 0.3, 0.3, { entity: { ...haEntity(PANEL, 'armed_away'), name: 'אזעקת הבית', alarm_managed: true } as ReturnType<typeof haEntity> });
      if (withAlarm) (b.anchors as unknown[]).push({ ...row, label: null });
    },
  });
  await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang, 'ui.scheme': scheme }, stored: ['ui.lang', 'ui.scheme'] } }));
  await page.route('**/api/v1/me', async (r) => {
    const permissions = [...BASE, ...more];
    await r.fulfill({ json: { user: { id: 'u-perf', username: 'perf', display_name: 'בודק', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: permissions, permissions_any: permissions, has_access: true, permission_revision: 1 } });
  });
  await page.goto(`/?design=a#/explore/floors/${FLOOR}`);
  const map = page.locator('explore-floor-map');
  await expect(map.locator('[data-floorchip]')).toBeVisible({ timeout: 60_000 });
  return map;
}

async function card(page: Page, more: string[], lang = 'he', scheme = 'light') {
  const map = await open(page, more, true, lang, scheme);
  const row = map.locator(`[data-side-entity="${PANEL}"]`);
  if (!(await row.isVisible())) await map.locator('[data-sidelist-toggle]').click();
  await row.click();
  await expect(map.locator('[data-entity-card]')).toBeVisible({ timeout: 20_000 });
  return map.locator('[data-entity-card]');
}

for (const [lang, scheme] of [['he', 'light'], ['en', 'dark']] as const) {
  test(`alarm.view alone shows the state, without a way to the alarm, ${lang} ${scheme}`, async ({ page }, info) => {
    test.setTimeout(150_000);
    const c = await card(page, ['alarm.view'], lang, scheme);
    await expect(c.locator('.estate sw-badge')).toBeVisible();
    await expect(c.locator('[data-alarm-managed], [data-entity-actions]')).toHaveCount(0);
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(SHOTS, `alarm-on-map-${lang}-${scheme}-${info.project.name}.png`) });
    }
  });
}

test('whoever may disarm keeps the way to the alarm page', async ({ page }) => {
  test.setTimeout(150_000);
  const c = await card(page, ['alarm.view', 'alarm.disarm']);
  await expect(c.locator('[data-alarm-managed]')).toBeVisible();
  await c.locator('[data-alarm-managed] sw-button').click();
  await expect(page).toHaveURL(/#\/security\/alarm\?panel=/);
});

test('without a permission of the alarm the map has no word about it', async ({ page }) => {
  test.setTimeout(150_000);
  const map = await open(page, [], false);
  await expect(map.locator('[data-side-entity]').first()).toBeAttached({ timeout: 20_000 });
  await expect(map.locator('[data-side-entity^="alarm_control_panel."], [data-alarm-managed]')).toHaveCount(0);
  await expect(map.getByText('אזעקה')).toHaveCount(0);
});
