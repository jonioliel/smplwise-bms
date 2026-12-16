import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import path from 'node:path';

// Owner 2026-09-29 (overview tiles) against the devices fixture backend - the REAL backend with a fake Home Assistant
// side (tests/fixtures/devices_fake_ha.py; see its header for how to start it) - SW_LIVE=1 SW_DEVICES_FIXTURE=1:
// the panel lists what GET /devices/items says, a toggle goes through the real action route and the row follows the
// pushed state, a viewer gets no control, unlock needs its own confirmation (and door.unlock), the deep link, the
// ui.tile_layout setting from הגדרות, and the tree rows with long names. Every seeded id carries `cr007t_`.
// SW_SHOTS=<dir> saves screenshots there.
const SHOTS = process.env.SW_SHOTS ?? '';

const FLOORS = [
  { floor_id: 'cr007t_ground', name: 'קרקע', level: 0 },
  { floor_id: 'cr007t_upper', name: 'קומה 1', level: 1 },
];
const AREAS = [
  { area_id: 'cr007t_stairs', name: 'חדר מדרגות ראשי', floor_id: 'cr007t_ground' },
  { area_id: 'cr007t_service', name: 'מרחב שירות משותף ומחסן', floor_id: 'cr007t_ground' },
  { area_id: 'cr007t_office', name: 'משרד', floor_id: 'cr007t_upper' },
];
const ENTITIES = [
  { entity_id: 'switch.cr007t_pump', area_id: 'cr007t_service' },
  { entity_id: 'switch.cr007t_boiler', area_id: 'cr007t_service' },
  { entity_id: 'switch.cr007t_sign', area_id: 'cr007t_stairs' },
  { entity_id: 'light.cr007t_stairs', area_id: 'cr007t_stairs' },
  { entity_id: 'light.cr007t_office', area_id: 'cr007t_office' },
  { entity_id: 'light.cr007t_service', area_id: 'cr007t_service' },
  { entity_id: 'lock.cr007t_front', area_id: 'cr007t_stairs' },
  { entity_id: 'alarm_control_panel.cr007t_house', area_id: 'cr007t_stairs' },
];
const STATES = [
  { entity_id: 'switch.cr007t_pump', state: 'off', attributes: { friendly_name: 'משאבת מים' } },
  { entity_id: 'switch.cr007t_boiler', state: 'off', attributes: { friendly_name: 'דוד שמש' } },
  { entity_id: 'switch.cr007t_sign', state: 'on', attributes: { friendly_name: 'שלט מואר' } },
  { entity_id: 'light.cr007t_stairs', state: 'on', attributes: { friendly_name: 'תאורת מדרגות', brightness: 200, color_mode: 'brightness' } },
  { entity_id: 'light.cr007t_office', state: 'off', attributes: { friendly_name: 'תאורת משרד' } },
  { entity_id: 'light.cr007t_service', state: 'off', attributes: { friendly_name: 'תאורת מרחב שירות' } },
  { entity_id: 'lock.cr007t_front', state: 'locked', attributes: { friendly_name: 'דלת כניסה', device_class: 'lock' } },
  { entity_id: 'alarm_control_panel.cr007t_house', state: 'armed_away', attributes: { friendly_name: 'אזעקת הבניין' } },
];

test.describe('overview tiles against the devices fixture backend', () => {
  test.skip(process.env.SW_LIVE !== '1' || process.env.SW_DEVICES_FIXTURE !== '1', 'needs tests/fixtures/devices_fake_ha.py (SW_LIVE=1 SW_DEVICES_FIXTURE=1)');

  async function seed(request: APIRequestContext) {
    expect((await request.post('/api/v1/ha/dev/registry', { data: { entities: ENTITIES, devices: [], areas: AREAS, floors: FLOORS } })).status()).toBe(200);
    expect((await request.post('/api/v1/ha/dev/states', { data: { states: STATES } })).status()).toBe(200);
  }

  async function open(page: Page, hash: string) {
    await page.addInitScript(() => {
      try {
        localStorage.setItem('sw.devices.layout', 'cards');
      } catch {
        /* storage unavailable */
      }
    });
    await page.goto('about:blank');
    await page.goto(`/?design=a#${hash}`);
    await page.waitForSelector('sw-app');
    await page.waitForTimeout(1200);
  }

  async function bindUser(request: APIRequestContext, username: string, roleId: string): Promise<string> {
    const me = await (await request.get('/api/v1/me', { headers: { 'X-SW-Dev-User': username } })).json();
    const r = await request.post('/api/v1/access/bindings', { data: { subject_kind: 'user', subject_id: me.user.id, role_id: roleId, scope_type: 'installation', scope_id: '*' } });
    expect(r.status()).toBeLessThan(300);
    return ((await r.json()) as { id: string }).id;
  }

  test('the switches tile opens the panel with exactly what the server lists; a toggle is sent through the action route and the row follows the pushed state', async ({ page, request }, testInfo) => {
    await seed(request);
    const items = await (await request.get('/api/v1/devices/items?kind=switches')).json();
    const want = (items.floors as { areas: { items: { entity_id: string }[] }[] }[]).flatMap((f) => f.areas.flatMap((a) => a.items.map((r) => r.entity_id)));
    await open(page, '/devices/building');
    const b = page.locator('devices-building');
    const tile = b.locator('sw-kpi[data-tile-kind="switches"]');
    await expect(tile).toHaveAttribute('data-value', `${items.counts.active}/${items.counts.total}`, { timeout: 30000 });
    await tile.locator('button.hit').click();
    const panel = b.locator('devices-tiles-panel');
    const rows = panel.locator('.row[data-entity]');
    await expect(rows).toHaveCount(want.length, { timeout: 15000 });
    expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-entity')))).toEqual(want);
    // TEXTS-FLAKES-2660: a count of one is written in the form of one ("1 פעיל")
    await expect(panel.locator('sw-drawer')).toHaveAttribute('subheading', new RegExp(`${items.counts.total} מתגים · ‎?${items.counts.active} ${items.counts.active === 1 ? 'פעיל' : 'פעילים'}`));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `panel-fixture-${testInfo.project.name}.png`) });
    // the pump: off -> the toggle -> the real route (202) -> the fake device reports on -> confirmed, row active
    const pump = panel.locator('.row[data-entity="switch.cr007t_pump"]');
    await expect(pump).toHaveAttribute('data-state', 'inactive');
    const posted: number[] = [];
    page.on('response', (res) => {
      if (/\/api\/v1\/ha\/entities\/switch\.cr007t_pump\/actions$/.test(res.url())) posted.push(res.status());
    });
    await pump.locator('sw-toggle[data-control="power"]').click();
    await expect(pump.locator('[data-cmd-status="confirmed"]')).toBeVisible({ timeout: 8000 });
    await expect(pump).toHaveAttribute('data-state', 'active', { timeout: 5000 });
    expect(posted).toEqual([202]);
    // the header and the tile behind follow the same push
    await expect(panel.locator('sw-drawer')).toHaveAttribute('subheading', new RegExp(`‎?${items.counts.active + 1} פעילים`), { timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(tile).toHaveAttribute('data-value', `${items.counts.active + 1}/${items.counts.total}`, { timeout: 5000 });
    await seed(request);
  });

  test('a viewer sees the same rows read-only, each saying why; no bulk action', async ({ browser, request }, testInfo) => {
    await seed(request);
    const user = `cr007tviewer${testInfo.project.name}`;
    const binding = await bindUser(request, user, 'viewer');
    try {
      const ctx = await browser.newContext({ extraHTTPHeaders: { 'X-SW-Dev-User': user } });
      const p = await ctx.newPage();
      await open(p, '/devices/building?domain=lights');
      const panel = p.locator('devices-building devices-tiles-panel');
      await expect(panel.locator('.row[data-entity="light.cr007t_stairs"]')).toBeVisible({ timeout: 30000 });
      await expect(panel.locator('.row sw-toggle, .row sw-button, .row input[type="range"], .row select')).toHaveCount(0);
      await expect(panel.locator('[data-panel-bulk]')).toHaveCount(0);
      const ro = panel.locator('.row[data-entity="light.cr007t_stairs"] button[data-readonly]');
      await expect(ro).toHaveAttribute('title', 'אין לך הרשאת שליטה בהתקן הזה');
      await ro.click();
      await expect(panel.locator('.row[data-entity="light.cr007t_stairs"] [data-readonly-why]')).toBeVisible();
      await ctx.close();
    } finally {
      await request.delete(`/api/v1/access/bindings/${binding}`).catch(() => {});
    }
  });

  test('locks: unlock is offered only with door.unlock and never sends before its own confirmation; lock is one tap', async ({ browser, page, request }, testInfo) => {
    await seed(request);
    // the administrator (ha.entity.control, no door.unlock): can lock, the unlock says it needs its own permission
    await open(page, '/devices/building?domain=locks');
    const adminRow = page.locator('devices-building devices-tiles-panel .row[data-entity="lock.cr007t_front"]');
    await expect(adminRow.locator('[data-control="unlock-denied"]')).toBeVisible({ timeout: 30000 });
    await expect(adminRow.locator('sw-button[data-control="unlock"]')).toHaveCount(0);
    // a role that holds door.unlock
    const role = await request.post('/api/v1/access/roles', { data: { name: `פתיחת דלתות ${testInfo.project.name} ${Date.now()}`, permissions: ['devices.read'], sensitive: ['ha.entity.control', 'door.unlock'] } });
    expect(role.status(), await role.text()).toBeLessThan(300);
    const roleId = ((await role.json()) as { id: string }).id;
    const user = `cr007tdoor${testInfo.project.name}`;
    const binding = await bindUser(request, user, roleId);
    try {
      const ctx = await browser.newContext({ extraHTTPHeaders: { 'X-SW-Dev-User': user } });
      const p = await ctx.newPage();
      const sent: Record<string, unknown>[] = [];
      p.on('request', (r) => {
        if (r.method() === 'POST' && /\/ha\/entities\/lock\.cr007t_front\/actions$/.test(r.url())) sent.push(r.postDataJSON() as Record<string, unknown>);
      });
      await open(p, '/devices/building?domain=locks');
      const panel = p.locator('devices-building devices-tiles-panel');
      const row = panel.locator('.row[data-entity="lock.cr007t_front"]');
      await row.locator('sw-button[data-control="unlock"]').click({ timeout: 30000 });
      const dlg = panel.locator('sw-dialog[data-unlock-dialog="open"]');
      await expect(dlg.locator('sw-button[data-unlock-confirm]')).toBeVisible(); // the host itself has no box (a fixed backdrop inside)
      await expect(dlg).toContainText('דלת כניסה');
      await p.waitForTimeout(500);
      expect(sent).toEqual([]); // nothing before the confirmation
      await dlg.locator('sw-button[data-unlock-cancel]').click();
      await expect(panel.locator('sw-dialog[data-unlock-dialog="open"]')).toHaveCount(0);
      expect(sent).toEqual([]);
      await row.locator('sw-button[data-control="unlock"]').click();
      await panel.locator('sw-dialog[data-unlock-dialog="open"] sw-button[data-unlock-confirm]').click();
      await expect(row.locator('[data-cmd-status="confirmed"]')).toBeVisible({ timeout: 8000 });
      expect(sent.map((s) => [s.allowed_action_id, s.confirmation_grant])).toEqual([['lock.unlock', 'confirmed']]);
      await expect(row.locator('[data-row-state]')).toHaveText('לא נעול', { timeout: 5000 });
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `panel-locks-${testInfo.project.name}.png`) });
      // lock again: one tap
      await row.locator('sw-button[data-control="lock"]').click();
      await expect(row.locator('[data-row-state]')).toHaveText('נעול', { timeout: 8000 });
      expect(sent.map((s) => s.allowed_action_id)).toEqual(['lock.unlock', 'lock.lock']);
      await ctx.close();
    } finally {
      await request.delete(`/api/v1/access/bindings/${binding}`).catch(() => {});
      await seed(request);
    }
  });

  test('deep link to a floor with a filter; the alarm panel is listed with its state and a way to the alarm screen', async ({ page, request }) => {
    await seed(request);
    await open(page, '/devices/building?domain=switches&floor=cr007t_ground&filter=inactive');
    const panel = page.locator('devices-building devices-tiles-panel');
    await expect(panel.locator('sw-drawer')).toHaveAttribute('heading', 'מתגים בקומה קרקע', { timeout: 30000 });
    await expect(panel.locator('.row[data-entity]')).toHaveCount(2);
    await expect(panel.locator('.row[data-entity="switch.cr007t_sign"]')).toHaveCount(0);
    await page.evaluate(() => (location.hash = '#/devices/building?domain=alarm'));
    await expect(panel.locator('.row[data-entity="alarm_control_panel.cr007t_house"] [data-row-state]')).toHaveText('דרוכה (חוץ)', { timeout: 10000 });
    await expect(panel.locator('.row[data-entity="alarm_control_panel.cr007t_house"] sw-button')).toHaveCount(0);
    await expect(panel.locator('a[data-alarm-link]')).toHaveAttribute('href', '#/security/alarm');
  });

  test('הגדרות › עיצוב הממשק › פריסת אריחים switches the tiles for everyone (installation setting), with a live preview', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'one run is enough: the setting is per installation');
    await seed(request);
    try {
      await open(page, '/system/diagnostics');
      const row = page.locator('system-diagnostics select[data-set-tile-layout]');
      await expect(row).toBeVisible({ timeout: 30000 });
      await row.selectOption('compact');
      await expect(page.locator('system-diagnostics [data-tile-preview]')).toHaveAttribute('data-tile-preview', 'compact');
      if (SHOTS) await page.locator('system-diagnostics [data-tile-layout-row]').screenshot({ path: path.join(SHOTS, 'settings-tile-layout.png') });
      const saved = page.waitForResponse((r) => r.url().includes('/api/v1/settings') && r.request().method() === 'PATCH');
      await page.locator('system-diagnostics sw-button', { hasText: 'שמור עיצוב' }).click();
      expect((await saved).status()).toBe(200);
      expect((await (await request.get('/api/v1/settings')).json()).settings['ui.tile_layout']).toBe('compact');
      await open(page, '/devices/building');
      const b = page.locator('devices-building');
      await expect(b).toHaveAttribute('data-tile-layout', 'compact', { timeout: 30000 });
      const h = await b.locator('sw-kpi').first().evaluate((e) => e.getBoundingClientRect().height);
      expect(h).toBeLessThanOrEqual(80);
      await open(page, '/live');
      await expect(page.locator('live-overview')).toHaveAttribute('data-tile-layout', 'compact');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'live-compact-desktop.png') });
    } finally {
      await request.patch('/api/v1/settings', { data: { 'ui.tile_layout': 'auto' } });
    }
  });

  test('the tree: long area names are not cut while the row has room; count and "⋯" columns line up (bulk holder)', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the tree panel is a desktop view');
    await seed(request);
    await page.setViewportSize({ width: 2000, height: 990 });
    await open(page, '/devices/building');
    const tree = page.locator('devices-building nav.tree');
    await expect(tree.locator('[data-area-row="cr007t_service"]')).toBeVisible({ timeout: 30000 });
    for (const id of ['cr007t_stairs', 'cr007t_service']) {
      const cut = await tree.locator(`[data-area-row="${id}"] .nm`).evaluate((e) => e.scrollWidth > e.clientWidth + 1);
      expect(cut, id).toBe(false);
    }
    // the hover "כבה אזור" takes no room in the row
    await expect(tree.locator('.tree-area .quick').first()).toHaveCSS('position', 'absolute');
    const ends = await tree.locator('.tree-row .lit').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(ends).size, JSON.stringify(ends)).toBe(1);
    if (SHOTS) await tree.screenshot({ path: path.join(SHOTS, 'tree-after-2000x990-fixture.png') });
  });

  // ---------------------------------------------------------------- owner answers 2026-09-29: the master control

  test('lights: the smart master button shows the group state, asks the question, acts on what is shown (scope + filter + search) through the bulk flow', async ({ page, request }, testInfo) => {
    test.setTimeout(90_000);
    await seed(request);
    const previews: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/v1/devices/actions/preview')) previews.push(decodeURIComponent(r.url()));
    });
    // this spec's own ground floor: a building-wide count would include other specs' devices on a shared backend
    await open(page, '/devices/building?domain=lights&floor=cr007t_ground');
    const panel = page.locator('devices-building devices-tiles-panel');
    const master = panel.locator('button[data-panel-master="lights"]');
    // one of two on: filled, a count badge, the words only in the label / tooltip
    await expect(master).toHaveAttribute('data-state', 'mixed', { timeout: 30000 });
    await expect(master.locator('[data-master-badge]')).toHaveText(/1/);
    await expect(master).toHaveAttribute('aria-label', /כבה את כל התאורה/);
    await expect(master).toHaveAttribute('title', 'כבה את כל התאורה');
    const box = await master.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await master.click();
    const dlg = panel.locator('devices-bulk-dialog');
    await expect(dlg.locator('[data-bulk-question]')).toHaveText('לכבות גוף תאורה אחד?', { timeout: 10000 });
    expect(previews.at(-1)).toContain('kind=lights_off');
    expect(previews.at(-1)).toContain('scope=floor');
    expect(previews.at(-1)).not.toContain('only=');
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `master-confirm-${testInfo.project.name}.png`) });
    await dlg.locator('sw-button[data-bulk-confirm]').click();
    await expect(dlg.locator('[data-bulk-result="ok"]')).toBeVisible({ timeout: 20000 });
    await dlg.locator('sw-button[data-bulk-cancel]').click();
    await expect(panel).toHaveAttribute('open', ''); // the confirmation closed, the panel stays
    await expect(master).toHaveAttribute('data-state', 'off', { timeout: 10000 });
    await expect(master).toHaveAttribute('aria-label', 'הדלק את כל התאורה');
    // all off now: the button asks to turn both on; narrowed by the search, only the service light
    await master.click();
    await expect(dlg.locator('[data-bulk-question]')).toHaveText(/^להדליק ‎?2 גופי תאורה\?$/, { timeout: 10000 });
    await dlg.locator('sw-button[data-bulk-cancel]').click();
    await panel.locator('input[data-panel-search]').fill('שירות');
    await master.click();
    await expect(dlg.locator('[data-bulk-question]')).toHaveText('להדליק גוף תאורה אחד?', { timeout: 10000 });
    expect(previews.at(-1)).toContain('only=light.cr007t_service');
    await dlg.locator('sw-button[data-bulk-confirm]').click();
    await expect(dlg.locator('[data-bulk-result="ok"]')).toBeVisible({ timeout: 20000 });
    const e = await (await request.get('/api/v1/ha/entities/light.cr007t_service')).json();
    expect(e.state).toBe('on');
    expect((await (await request.get('/api/v1/ha/entities/light.cr007t_stairs')).json()).state).toBe('off');
    await seed(request);
  });

  test('switches: the master is enabled by default; when every shown switch is protected it is disabled and says why only in its tooltip (CR-019)', async ({ page, request }) => {
    await seed(request);
    // owner decision 2026-10-02: only an administrator's protection excludes a switch (the classifier merely suggests); protect all three, then nothing is left
    for (const id of ['switch.cr007t_pump', 'switch.cr007t_boiler', 'switch.cr007t_sign']) expect((await request.put(`/api/v1/devices/entities/${id}/bulk-protected`, { data: { protected: true } })).status()).toBe(200);
    await open(page, '/devices/building?domain=switches&floor=cr007t_ground');
    const panel = page.locator('devices-building devices-tiles-panel');
    const master = panel.locator('button[data-panel-master="switches"]');
    await expect(master).toBeDisabled({ timeout: 30000 });
    await expect(master).toHaveAttribute('title', /כל המתגים כאן מוגנים מפעולה קבוצתית/);
    // nothing about eligibility on the screen itself
    await expect(panel.locator('[data-bulk-included], [data-bulk-protected-settings]')).toHaveCount(0);
    await expect(panel.locator('.row[data-entity]').first()).not.toContainText('קבוצתי');
    expect((await request.put('/api/v1/devices/entities/switch.cr007t_sign/bulk-protected', { data: { protected: false } })).status()).toBe(200);
    await page.reload();
    await expect(master).toBeEnabled({ timeout: 30000 });
    await expect(master).toHaveAttribute('data-state', 'on'); // the one unprotected switch is on (the others are not counted)
    await master.click();
    const dlg = panel.locator('devices-bulk-dialog');
    await expect(dlg.locator('[data-bulk-question]')).toHaveText('לכבות מתג אחד?', { timeout: 10000 });
    await expect(dlg.locator('details[data-bulk-details]')).not.toHaveAttribute('open', ''); // the rest under "פרטים"
    await dlg.locator('sw-button[data-bulk-cancel]').click();
    for (const id of ['switch.cr007t_pump', 'switch.cr007t_boiler']) await request.put(`/api/v1/devices/entities/${id}/bulk-protected`, { data: { protected: false } });
  });

  test('re-review M2 / M3: a running lock-all cannot be closed away; the alarm link lands on the alarm route (a tile click, not a deep link)', async ({ page, request }) => {
    await seed(request);
    // home redesign (0.1.148): while the home screen's alarm card is on, the alarm status is that read-only card and NOT also a
    // summary tile; the tile (and its panel with the alarm link) is what the screen shows when the card is off
    const cfg = (await (await request.get('/api/v1/settings')).json()).settings['home.widgets'];
    cfg.alarm.on = false;
    expect((await request.patch('/api/v1/settings', { data: { 'home.widgets': cfg } })).status()).toBe(200);
    await open(page, '/devices/building');
    await page.locator('devices-building sw-kpi[data-tile-kind="alarm"] button.hit').click({ timeout: 30000 });
    const panel = page.locator('devices-building devices-tiles-panel');
    await panel.locator('a[data-alarm-link]').click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/security/alarm');
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => location.hash)).toBe('#/security/alarm'); // no queued Back reopening the panel
    await expect(page.locator('sw-app security-alarm')).toHaveCount(1);
    await expect(panel).toHaveCount(0);
    // M2: the dialog's `locked` - a running lock-all ignores ✕ / Escape / the backdrop
    await page.goto('about:blank');
    await request.post('/api/v1/ha/dev/states', { data: { states: [{ entity_id: 'lock.cr007t_front', state: 'unlocked', attributes: { friendly_name: 'דלת כניסה', device_class: 'lock' } }] } });
    await open(page, '/devices/building?domain=locks');
    await panel.locator('button[data-panel-master="locks"]').click({ timeout: 30000 });
    await panel.locator('sw-dialog[data-lock-all-dialog="confirm"] sw-button[data-lock-all-confirm]').click();
    await page.keyboard.press('Escape');
    await expect(panel.locator('sw-dialog[data-lock-all-dialog]')).toHaveAttribute('open', '');
    await expect(panel.locator('sw-dialog[data-lock-all-dialog="done"]')).toHaveCount(1, { timeout: 15000 });
    await panel.locator('sw-button[data-lock-all-close]').click();
    await expect(panel.locator('sw-dialog[data-lock-all-dialog="closed"]')).toHaveCount(1);
    await request.patch('/api/v1/settings', { data: { 'home.widgets': {} } }); // back to the default widgets (the alarm card on)
    await seed(request);
  });

  test('locks: a lock-all icon (never unlock-all) - one confirmation, then each lock locked one at a time with its own result', async ({ page, request }) => {
    await seed(request);
    await request.post('/api/v1/ha/dev/states', { data: { states: [{ entity_id: 'lock.cr007t_front', state: 'unlocked', attributes: { friendly_name: 'דלת כניסה', device_class: 'lock' } }] } });
    const sent: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/ha\/entities\/lock\.[^/]+\/actions$/.test(r.url())) sent.push((r.postDataJSON() as { allowed_action_id: string }).allowed_action_id);
    });
    await open(page, '/devices/building?domain=locks');
    const panel = page.locator('devices-building devices-tiles-panel');
    const all = panel.locator('button[data-panel-master="locks"]');
    await expect(all).toBeEnabled({ timeout: 30000 });
    await expect(all).toHaveAttribute('title', 'נעל את כל המנעולים');
    await expect(panel.locator('[data-master*="unlock"]')).toHaveCount(0);
    await all.click();
    const dlg = panel.locator('sw-dialog[data-lock-all-dialog="confirm"]');
    await expect(dlg.locator('[data-lock-all-question]')).toHaveText('לנעול מנעול אחד?');
    expect(sent).toEqual([]);
    await dlg.locator('sw-button[data-lock-all-confirm]').click();
    await expect(panel.locator('sw-dialog[data-lock-all-dialog="done"] [data-lock-all-question]')).toHaveText('ננעלו 1 מתוך 1', { timeout: 15000 });
    expect(sent).toEqual(['lock.lock']);
    await expect(panel.locator('[data-lock-all-item="lock.cr007t_front"]')).toHaveAttribute('data-outcome', 'confirmed');
    await panel.locator('sw-button[data-lock-all-close]').click();
    await expect(panel.locator('.row[data-entity="lock.cr007t_front"] [data-row-state]')).toHaveText('נעול', { timeout: 10000 });
    await expect(all).toBeDisabled(); // everything is locked now
  });

  test('review B1: Escape, ✕ and the backdrop of a nested confirmation close only that confirmation - the panel stays open and focus returns', async ({ page, request }) => {
    await seed(request);
    await request.post('/api/v1/ha/dev/states', { data: { states: [{ entity_id: 'lock.cr007t_front', state: 'unlocked', attributes: { friendly_name: 'דלת כניסה', device_class: 'lock' } }] } });
    await open(page, '/devices/building?domain=lights');
    const panel = page.locator('devices-building devices-tiles-panel');
    const master = panel.locator('button[data-panel-master="lights"]');
    const question = panel.locator('devices-bulk-dialog [data-bulk-question]');
    const focusedMaster = () => page.evaluate(() => {
      let a: Element | null = document.activeElement;
      while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
      return a?.getAttribute('data-panel-master') ?? a?.tagName ?? null;
    });
    // Escape
    await master.click();
    await expect(question).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await expect(question).toHaveCount(0);
    await expect(panel).toHaveAttribute('open', '');
    await expect.poll(focusedMaster).toBe('lights');
    // ✕
    await master.click();
    await expect(question).toBeVisible({ timeout: 10000 });
    await panel.locator('devices-bulk-dialog sw-dialog sw-button[label="סגור"]').click();
    await expect(question).toHaveCount(0);
    await expect(panel).toHaveAttribute('open', '');
    // the confirmation's own backdrop
    await master.click();
    await expect(question).toBeVisible({ timeout: 10000 });
    await page.mouse.click(4, 4);
    await expect(question).toHaveCount(0);
    await expect(panel).toHaveAttribute('open', '');
    // the lock-all confirmation, the same
    await page.evaluate(() => (location.hash = '#/devices/building?domain=locks'));
    const all = panel.locator('button[data-panel-master="locks"]');
    await all.click({ timeout: 15000 });
    await expect(panel.locator('sw-dialog[data-lock-all-dialog="confirm"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(panel.locator('sw-dialog[data-lock-all-dialog="confirm"]')).toHaveCount(0);
    await expect(panel).toHaveAttribute('open', '');
    // and the panel's own Escape still closes it
    await page.keyboard.press('Escape');
    await expect(panel).not.toHaveAttribute('open', '');
    await seed(request);
  });

  test('review M4: a push about a listed row patches it in place (no refetch); an entity the panel does not list refetches', async ({ page, request }) => {
    await seed(request);
    await open(page, '/devices/building?domain=switches&floor=cr007t_ground');
    const panel = page.locator('devices-building devices-tiles-panel');
    const pump = panel.locator('.row[data-entity="switch.cr007t_pump"]');
    await expect(pump).toHaveAttribute('data-state', 'inactive', { timeout: 30000 });
    await page.waitForTimeout(1500);
    const fetched: number[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/v1/devices/items')) fetched.push(Date.now());
    });
    await request.post('/api/v1/ha/dev/states', { data: { states: [{ entity_id: 'switch.cr007t_pump', state: 'on', attributes: { friendly_name: 'משאבת מים' } }] } });
    await expect(pump).toHaveAttribute('data-state', 'active', { timeout: 5000 });
    await expect(panel.locator('.seg button[data-filter="active"]')).toContainText('2');
    await page.waitForTimeout(1500);
    expect(fetched).toEqual([]);
    // a switch the panel has never listed: refetched (it may have entered the scope)
    const fresh = `switch.cr007t_new_${Date.now()}`;
    await request.post('/api/v1/ha/dev/states', { data: { states: [{ entity_id: fresh, state: 'off', attributes: { friendly_name: 'מתג חדש' } }] } });
    await expect.poll(() => fetched.length, { timeout: 5000 }).toBeGreaterThan(0);
    // leave nothing behind: disabled in the registry, it stays out of every other spec's unassigned bucket
    await request.post('/api/v1/ha/dev/registry', { data: { entities: [...ENTITIES, { entity_id: fresh, area_id: null, disabled_by: 'user' }], devices: [], areas: AREAS, floors: FLOORS } });
    await seed(request);
  });

  test('review M5: the preview shows the installation value; a local override is named next to it and can be cleared', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the settings screen');
    await page.addInitScript(() => localStorage.setItem('sw.tiles.override', 'cards'));
    await open(page, '/system/diagnostics');
    const sel = page.locator('system-diagnostics select[data-set-tile-layout]');
    await expect(sel).toBeVisible({ timeout: 30000 });
    const note = page.locator('system-diagnostics [data-tile-override-note]');
    await expect(note).toContainText('כרטיסים');
    await sel.selectOption('compact');
    await expect(page.locator('system-diagnostics [data-tile-preview]')).toHaveAttribute('data-tile-preview', 'compact'); // not the override's cards
    await page.evaluate(() => localStorage.removeItem('sw.tiles.override')); // the init script would set it again on a reload only
    await page.evaluate(() => localStorage.setItem('sw.tiles.override', 'cards'));
    await page.locator('system-diagnostics sw-button[data-tile-override-clear]').click();
    await expect(note).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('sw.tiles.override'))).toBeNull();
  });

  test('review G: a site as large as the owner\'s (4 floors, 10 areas, 224 devices, 74 unassigned) - one scroll container, scrolling only as far as the content, at 2000x990 and 1366x768', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'desktop sizes');
    test.setTimeout(120_000);
    const floors = [0, 1, 2, 3].map((i) => ({ floor_id: `cr007g_f${i}`, name: i ? `קומה ${i}` : 'קרקע', level: i }));
    const names = ['לובי כניסה ראשי', 'חדר מדרגות ראשי', 'מרחב שירות משותף ומחסן', 'משרד הנהלה', 'חדר ישיבות גדול', 'מטבחון', 'מסדרון מזרחי', 'חדר שרתים', 'חדר אורחים', 'מרפסת'];
    const areas = names.map((name, i) => ({ area_id: `cr007g_a${i}`, name, floor_id: `cr007g_f${i % 4}` }));
    const entities: { entity_id: string; area_id: string | null }[] = [];
    const states: { entity_id: string; state: string; attributes: Record<string, unknown> }[] = [];
    const add = (id: string, area: string | null, state: string, name: string) => {
      entities.push({ entity_id: id, area_id: area });
      states.push({ entity_id: id, state, attributes: { friendly_name: name } });
    };
    for (let i = 0; i < 150; i++) {
      const a = areas[i % areas.length].area_id;
      const d = ['light', 'switch', 'sensor', 'cover', 'lock'][i % 5];
      add(`${d}.cr007g_${i}`, a, d === 'sensor' ? '21' : d === 'cover' ? 'closed' : d === 'lock' ? 'locked' : i % 3 ? 'off' : 'on', `${d} ${i}`);
    }
    for (let i = 0; i < 74; i++) add(`${i % 2 ? 'switch' : 'sensor'}.cr007g_u${i}`, null, i % 2 ? 'off' : '20', `ללא אזור ${i}`);
    // exactly the owner-sized site: whatever other specs left in this backend's catalogue is disabled for this test (a
    // later seed of theirs names and re-enables their own entities)
    const known = ((await (await request.get('/api/v1/ha/entities?limit=2000')).json()).entities as { entity_id: string }[]).map((e) => e.entity_id).filter((id) => !id.includes('cr007g_'));
    const others = known.slice(0, 500 - entities.length).map((entity_id) => ({ entity_id, area_id: null, disabled_by: 'user' }));
    expect((await request.post('/api/v1/ha/dev/registry', { data: { entities: [...entities, ...others], devices: [], areas, floors } })).status()).toBe(200);
    expect((await request.post('/api/v1/ha/dev/states', { data: { states: states.slice(0, 50) } })).status()).toBe(200);
    for (let i = 50; i < states.length; i += 50) await request.post('/api/v1/ha/dev/states', { data: { states: states.slice(i, i + 50) } });
    for (const [w, h] of [[2000, 990], [1366, 768]]) {
      for (const layout of ['cards', 'tiles']) {
        await page.setViewportSize({ width: w, height: h });
        await page.addInitScript((l) => localStorage.setItem('sw.devices.layout', l), layout);
        await page.goto('about:blank');
        await page.goto('/?design=a&debug=overflow#/devices/building');
        await expect(page.locator('devices-building sw-kpi').first()).toBeVisible({ timeout: 30000 });
        await page.waitForTimeout(1200);
        const r = await page.evaluate(() => (window as unknown as { __arxOverflow: (n?: number) => { main: { scrollHeight: number; clientHeight: number; scrolls: boolean }; page: { scrollHeight: number; clientHeight: number }; scrollers: { path: string }[] } }).__arxOverflow(5));
        const where = `${w}x${h} ${layout}`;
        expect(r.page.scrollHeight, where).toBeLessThanOrEqual(r.page.clientHeight);
        // exactly one scroll container - the app's main - and only when the content is taller. GATE-REDS-2660: HOME-295 (26.10, after this
        // test) made the floor tree the one panel that may scroll inside itself on a wide screen - the screen caps it to the height left
        // under the summary (devices-building.ts: its max-block-size) so a long tree never makes the page scroll (evidence-home-screen.spec.ts
        // asserts the same). Owner's site at 2000x990, cards: the tree's 624 px in a 549 px panel. Allowed only as that capped panel, ending
        // inside the viewport.
        const leaves = r.scrollers.map((s) => s.path.split(' > ').pop() ?? '');
        expect(leaves.filter((l) => !l.startsWith('nav.tree')), `${where} ${JSON.stringify(r.scrollers)}`).toEqual(r.main.scrolls ? ['main'] : []);
        if (leaves.some((l) => l.startsWith('nav.tree'))) {
          const tree = await page.evaluate(() => {
            const el = document.querySelector('sw-app')!.shadowRoot!.querySelector('devices-building')!.shadowRoot!.querySelector<HTMLElement>('.split > nav.tree')!;
            return { capped: el.style.maxBlockSize !== '', bottom: el.getBoundingClientRect().bottom, vh: window.innerHeight };
          });
          expect(tree.capped, `${where}: the tree scrolls only as the capped panel`).toBe(true);
          expect(tree.bottom, `${where}: the capped tree ends inside the viewport`).toBeLessThanOrEqual(tree.vh);
        }
        const contentBottom = await page.evaluate(() => {
          const main = document.querySelector('sw-app')!.shadowRoot!.querySelector('main') as HTMLElement;
          const pageEl = main.querySelector('.screen > *')!.shadowRoot?.querySelector('sw-page') ?? main.querySelector('.screen > *')!;
          const mTop = main.getBoundingClientRect().top - main.scrollTop;
          const body = (pageEl as HTMLElement).shadowRoot!.querySelector('.body')!;
          return { body: Math.round(body.getBoundingClientRect().bottom - mTop), page: Math.round(pageEl.getBoundingClientRect().bottom - mTop) };
        });
        // the scroll area ends where the page ends, and the page ends 24 px (its padding) under its last content
        expect(Math.abs(r.main.scrollHeight - Math.max(r.main.clientHeight, contentBottom.page)), where).toBeLessThanOrEqual(2);
        if (r.main.scrolls) expect(contentBottom.page - contentBottom.body, where).toBeLessThanOrEqual(26);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `big-site-${w}x${h}-${layout}.png`) });
      }
    }
    // the registry is rewritten by the next seed, but these entities' states stay in the catalogue (unassigned):
    // make them unavailable so they never count as on / off in the other tests' building-wide panels
    const gone = states.map((s) => ({ entity_id: s.entity_id, state: 'unavailable', attributes: s.attributes }));
    for (let i = 0; i < gone.length; i += 50) await request.post('/api/v1/ha/dev/states', { data: { states: gone.slice(i, i + 50) } });
    // and disabled in the registry: an entity a later registry listing no longer names keeps its flags, so these stay out
    // of every tree / count of the other specs (the unassigned bucket above all)
    await request.post('/api/v1/ha/dev/registry', { data: { entities: entities.map((e) => ({ ...e, disabled_by: 'user' })), devices: [], areas, floors } });
    await seed(request);
  });

  // GATE-REDS-2660: CR-019 S3 (2.0, 02.10) replaced "פעולה קבוצתית" (devices-bulk-safe-admin, POST /devices/bulk-safe) with "מתגים
  // מוגנים" (devices-protected-switches, POST /devices/bulk-protected); the old screen and route are gone and this test, written for
  // them, failed on every run since. Its old address still opens the card that replaced it. The same steps on the new card, against the
  // REAL route of the fixture backend (evidence-protected-switches.spec.ts covers the card's every state against an in-spec fake).
  test('הגדרות › חשמל › מתגים מוגנים (the old "פעולה קבוצתית" address): search, select all filtered, protect, remove - one call each, counts, on the real route', async ({ page, request }, testInfo) => {
    await seed(request);
    const ids = ['switch.cr007t_pump', 'switch.cr007t_boiler', 'switch.cr007t_sign'];
    const unprotectAll = async () => expect((await request.post('/api/v1/devices/bulk-protected', { data: { entity_ids: ids, action: 'unprotect' } })).status()).toBe(200);
    const protectedNow = async () => ((await (await request.get('/api/v1/devices/bulk-protected')).json()).switches as { entity_id: string; protected: boolean }[])
      .filter((m) => ids.includes(m.entity_id) && m.protected).map((m) => m.entity_id).sort();
    await unprotectAll();
    expect(await protectedNow()).toEqual([]);
    const posts: unknown[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().endsWith('/api/v1/devices/bulk-protected')) posts.push(r.postDataJSON());
    });
    try {
      await open(page, '/system/diagnostics?tab=devices&section=bulk-safe');
      const admin = page.locator('system-diagnostics devices-protected-switches');
      await admin.locator('input[data-protected-search]').fill('cr007t_', { timeout: 30000 });
      await expect(admin.locator('[data-protected-counts]')).toContainText(/^‎?3 מתוך/);
      await admin.locator('sw-button[data-protected-all]').click();
      await expect(admin.locator('[data-protected-selected]')).toContainText(/נבחרו ‎?3 מתוך/);
      await admin.locator('sw-button[data-protected-do-protect]').click();
      const dlg = admin.locator('sw-dialog[data-protected-dialog="protect"]');
      await expect(dlg.locator('[data-protected-question]')).toHaveText(/להגן על ‎?3 מתגים\?/);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `protected-switches-admin-${testInfo.project.name}.png`) });
      await dlg.locator('sw-button[data-protected-confirm]').click();
      await expect(admin.locator('[data-protected-result]')).toContainText('הוגנו', { timeout: 10000 });
      expect(posts).toEqual([{ entity_ids: expect.arrayContaining(ids), action: 'protect' }]);
      expect(await protectedNow()).toEqual([...ids].sort());
      await admin.locator('select[data-protected-status]').selectOption('protected');
      await expect(admin.locator('[data-protected-counts]')).toContainText(/^‎?3 מתוך/);
      // remove from two: the selection cleared, then the two rows chosen one by one
      await admin.locator('sw-button[data-protected-clear]').click();
      await expect(admin.locator('[data-protected-selected]')).toContainText(/נבחרו ‎?0 מתוך/);
      for (const id of ['switch.cr007t_pump', 'switch.cr007t_boiler']) {
        const box = admin.locator(`input[data-protected-row="${id}"]:visible`); // the table on a wide screen, the cards on a phone
        await box.click();
        await expect(box).toBeChecked();
      }
      await expect(admin.locator('[data-protected-selected]')).toContainText(/נבחרו ‎?2 מתוך/);
      await admin.locator('sw-button[data-protected-do-unprotect]').click();
      const off = admin.locator('sw-dialog[data-protected-dialog="unprotect"]');
      await expect(off.locator('[data-protected-question]')).toHaveText(/^‎?2 מתגים ייכללו/);
      await expect(off).toContainText('מתג יכול להיות דוד, משאבה או שער');
      await off.locator('sw-button[data-protected-confirm]').click();
      await expect.poll(() => posts.length).toBe(2);
      expect(posts[1]).toEqual({ entity_ids: expect.arrayContaining(['switch.cr007t_pump', 'switch.cr007t_boiler']), action: 'unprotect' });
      expect((posts[1] as { entity_ids: string[] }).entity_ids).toHaveLength(2);
      await expect.poll(protectedNow).toEqual(['switch.cr007t_sign']);
    } finally {
      await unprotectAll();
    }
  });
});
