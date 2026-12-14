import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// RECORDER-DOWN-2641 (docs/changes/RECORDER-DOWN-2641.md), a mocked backend (page.route on api/v1). A site with three recorders, the
// first one completely down, the second one with a silent API whose own video plays, the third one healthy:
// - the top banner is red, names the recorder, and can be hidden;
// - the recorder card says "מנותק" / "לא עונה" in its row and the whole verdict, with the time it began, under it;
// - the minutes before a recorder counts as disconnected are an administrator setting.
// What it does not prove: the server's verdict (smplwise_vms/backend/tests/test_recorder_down_2641.py), a real recorder.
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-recorder-down-2641.spec.ts --workers=2
const EVIDENCE = process.env.RD2641_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/RECORDER-DOWN-2641');
const PERMS = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'devices.read', 'alarm.view', 'events.read', 'system.configure', 'sources.configure'];
const AT = '2026-12-14T12:30:00Z';
const DOWN = 'המקליט מנותק: אין ממנו וידאו חי, וייתכן שהוא לא מקליט. יש לבדוק באתר את החשמל ואת הרשת';
const SILENT = 'המקליט לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל. אם הוא מקליט יהיה אפשר לדעת רק כשיחזור לענות';
const ITEMS = [
  { id: 'nvr', status: 'error', level: 'error', recorder_id: 'nvr-1', recorder_name: 'מקליט ראשי', label: 'מקליט ראשי: המקליט מנותק — אין ממנו וידאו חי, וייתכן שהוא לא מקליט. יש לבדוק באתר את החשמל ואת הרשת' },
  { id: 'nvr_api_nvr-2', status: 'warn', level: 'warning', recorder_id: 'nvr-2', recorder_name: 'מקליט חניון', label: 'מקליט חניון: המקליט לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל; לא ידוע אם הוא מקליט' },
];
const part = (state = 'unknown') => ({ state });
const CARDS = [
  { id: 'nvr-1', name: 'מקליט ראשי', vendor: 'provision_isr', status: 'error', checked_at: AT, detail_supported: true, api: { state: 'error', latency_ms: null, error: 'source_unavailable', down: true, since: '2026-12-14T09:25:00Z', text: DOWN },
    disks: part(), recording: part(), channels: part(), clock: part(), certificate: null },
  { id: 'nvr-2', name: 'מקליט חניון', vendor: 'provision_isr', status: 'warn', checked_at: AT, detail_supported: true, api: { state: 'warn', latency_ms: null, error: 'source_timeout', degraded: true, since: '2026-12-14T12:10:00Z', text: SILENT },
    disks: part(), recording: part(), channels: part(), clock: part(), certificate: null },
  { id: 'nvr-3', name: 'מקליט לובי', vendor: 'provision_isr', status: 'ok', checked_at: AT, detail_supported: true, api: { state: 'ok', latency_ms: 120 },
    disks: { state: 'ok', items: [], free_pct: 40, full: false, fill_days: null, alarms: [] }, recording: { state: 'ok', recording: 8, watched: 8, stopped: [], exception: [] },
    channels: { state: 'ok', total: 8, connected: 8, disconnected: [] }, clock: { state: 'ok', drift_s: 0 }, certificate: null },
];
const VALUES: Record<string, unknown> = { interval_s: 60, latency_ms: 1500, recording_gap_min: 30, clock_drift_s: 60, disk_fill_days: 0, cert_days: 30, recover_s: 120, offline_after_min: 5, continuous_recorders: [], camera_recording: {} };
const RANGE = { default: 5, min: 2, max: 60 };

async function mock(page: Page, saved: Record<string, unknown>[]) {
  await page.route('**/api/v1/**', async (route: Route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return json({ channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true, bindings: [], permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, bootstrap_state: 'done', mode: 'full' });
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'time.zone': 'Asia/Jerusalem', 'ui.design': 'a' }, can_edit: true, warnings: [] });
    if (p === 'health/summary') return json({ status: 'error', level: 'error', items: ITEMS, checked_at: AT, version: 'test', banner_warnings: false });
    if (p.startsWith('health/report')) return json({ status: 'ok', level: 'ok', mode: 'full', version: 'test', uptime_s: 7200, checked_at: AT, probe_ttl_s: 20, checks: [{ id: 'db', label: 'מסד נתונים', status: 'ok', level: 'ok', detail: 'תקין', meta: {} }] });
    if (p === 'recorder-health') return json({ recorders: CARDS, interval_s: 60, can_manage: true });
    if (p === 'recorder-health/settings') {
      if (req.method() === 'PUT') saved.push(req.postDataJSON() as Record<string, unknown>);
      return json({ values: { ...VALUES, ...(saved.at(-1) ?? {}) }, ranges: Object.fromEntries(Object.keys(VALUES).map((k) => [k, RANGE])), cameras: [] });
    }
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

const SIZES = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'tablet', width: 1024, height: 768 }, { name: 'phone', width: 390, height: 844 }];

for (const size of SIZES) {
  test(`a disconnected recorder is said by name, in the banner and on its card: ${size.name}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'one project runs the three sizes');
    const saved: Record<string, unknown>[] = [];
    await page.setViewportSize({ width: size.width, height: size.height });
    await mock(page, saved);
    await page.goto('/?design=a#/system/diagnostics?tab=health');
    const banner = page.locator('sw-app [data-sys-banner]');
    await expect(banner).toHaveAttribute('data-tone', 'error', { timeout: 20_000 });
    await expect(banner).toContainText('מקליט ראשי');
    await expect(banner.locator('[data-sys-banner-hide]')).toBeVisible();
    const panel = page.locator('system-diagnostics recorder-health-panel');
    const down = panel.locator('[data-rh-card="nvr-1"]');
    await expect(down.locator('[data-rh-row="api"] .v')).toHaveText('מנותק');
    await expect(down.locator('[data-rh-verdict]')).toContainText(DOWN);
    await expect(down.locator('[data-rh-verdict]')).toContainText('מאז 14.12');
    await expect(down.locator('[data-rh-verdict]')).toContainText('11:25');
    const silent = panel.locator('[data-rh-card="nvr-2"]');
    await expect(silent.locator('[data-rh-row="api"] .v')).toHaveText('לא עונה');
    await expect(silent.locator('[data-rh-verdict]')).toContainText(SILENT);
    await expect(panel.locator('[data-rh-card="nvr-3"] [data-rh-verdict]')).toHaveCount(0);
    // the verdict is whole, not cut, and the page does not scroll sideways
    for (const card of [down, silent]) {
      expect(await card.locator('[data-rh-verdict]').evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await down.scrollIntoViewIfNeeded();
    fs.mkdirSync(EVIDENCE, { recursive: true });
    await page.screenshot({ path: path.join(EVIDENCE, `recorder-down-${size.name}.png`) });
    const field = panel.locator('[data-rh-field="offline_after_min"]');
    await expect(field).toHaveValue('5');
    await field.fill('10');
    await panel.locator('[data-rh-save]').click();
    await expect.poll(() => saved).toEqual([{ offline_after_min: 10 }]);
  });
}
