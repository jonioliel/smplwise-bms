import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// HEALTH-WARN-2620 (docs/changes/HEALTH-WARN-2620.md), a mocked backend (page.route on api/v1). Owner 10.12 on 2.61.0: a Provision-ISR
// recorder that sends its alarms by push, whose HTTP API did not answer (`source_unavailable`) and whose camera discovery failed, raised
// a permanent red top banner and two red health cards while live video and recordings worked. Here:
// - that case (summary items at level `warning`) raises NO top banner; the health page shows orange "אזהרה" cards and, under the alarm
//   channel, "איך מגדירים?" (the push setup steps);
// - the administrator's setting `health.banner_warnings` brings the warnings into the banner, in orange;
// - a blocking error (level `error`) keeps the red banner; "הסתר" hides it and stores {sig, at} in /me/prefs `health.banner_hidden`; a
//   reload keeps it hidden; another problem brings it back.
// What it does not prove: the server's levels (tests/test_health_warn_2620.py), a real recorder (the lab / NMC check).
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-health-warn-2620.spec.ts --workers=1

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/HEALTH-WARN-2620');
const PERMS = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'devices.read', 'alarm.view', 'events.read', 'system.configure', 'sources.configure', 'audit.read'];

type Item = { id: string; status: string; level: string; label: string };
const OWNER_CASE: Item[] = [
  { id: 'nvr_api', status: 'warn', level: 'warning', label: 'מקליט ראשי: המקליט לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל; לא ידוע אם הוא מקליט' },
  { id: 'discovery', status: 'warn', level: 'warning', label: 'גילוי המצלמות מה־NVR נכשל; משתמשים ברשימת המצלמות הקיימת' },
];
const BLOCKING: Item[] = [{ id: 'storage', status: 'error', level: 'error', label: 'האחסון לא זמין' }];

class Mock {
  items: Item[] = OWNER_CASE;
  bannerWarnings = false;
  hidden: unknown = null;
  puts: Record<string, unknown>[] = [];

  summary() {
    const worst = this.items.some((i) => i.level === 'error') ? 'error' : this.items.length ? 'warn' : 'ok';
    return { status: worst, level: worst === 'warn' ? 'warning' : worst, items: this.items, checked_at: '2026-12-10T10:00:00Z', version: 'test', banner_warnings: this.bannerWarnings };
  }

  report() {
    const check = (id: string, label: string, status: string, detail: string, meta: Record<string, unknown> = {}) => ({ id, label, status, level: status === 'warn' ? 'warning' : status, detail, meta, checked_at: '2026-12-10T10:00:00Z' });
    return {
      status: 'warn', level: 'warning', version: 'test', uptime_s: 3600, checked_at: '2026-12-10T10:00:00Z', probe_ttl_s: 30, mode: 'full',
      checks: [
        check('database', 'מסד נתונים', 'ok', 'תקין'),
        check('nvr', 'NVR (Provision-ISR)', 'warn', 'מקליט ראשי: המקליט לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל. אם הוא מקליט יהיה אפשר לדעת רק כשיחזור לענות (source_unavailable: GetDeviceInfo, ConnectTimeout).', { degraded: true, video: 'ok' }),
        check('events_ingest', 'NVR (alertStream)', 'warn', 'לא בשימוש – אירועים בדחיפה · לא הגיעו התראות בדחיפה', { events: 'push', push_help: true }),
        check('discovery', 'גילוי מצלמות', 'warn', 'גילוי המצלמות מה־NVR נכשל; משתמשים ברשימת המצלמות הקיימת', { degraded: true }),
      ],
    };
  }

  async handle(route: Route) {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp-admin',
        permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    const prefs = () => json({ prefs: { 'health.banner_hidden': this.hidden }, stored: this.hidden ? ['health.banner_hidden'] : [], updated_at: null });
    if (p === 'me/prefs' && req.method() === 'GET') return prefs();
    if (p === 'me/prefs' && req.method() === 'PUT') {
      const body = req.postDataJSON() as Record<string, unknown>;
      this.puts.push(body);
      if ('health.banner_hidden' in body) this.hidden = body['health.banner_hidden'];
      return prefs();
    }
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'health.banner_warnings': String(this.bannerWarnings) }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json(this.summary());
    if (p === 'health/report') return json(this.report());
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page, hash: string) {
  await page.goto('about:blank');
  await page.goto(`/?design=a#${hash}`);
  await page.waitForSelector('sw-app');
  await page.waitForTimeout(500);
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

test.describe('HEALTH-WARN-2620 non-blocking recorder problems', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('a push-only Provision recorder whose API and discovery fail: no top banner, orange health cards, the push setup key', async ({ page }, info) => {
    await open(page, '/devices/building');
    const dot = page.locator('sw-app [data-sys-pill]');
    await expect(dot).toHaveAttribute('data-status', 'warn');
    await page.waitForTimeout(500);
    await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
    await shot(page, `no-banner-${info.project.name}`);

    await open(page, '/system/diagnostics?tab=health');
    const nvr = page.locator('system-diagnostics [data-health-card="nvr"]');
    await expect(nvr).toBeVisible({ timeout: 20000 });
    await expect(nvr).toHaveClass(/warn/);
    await expect(nvr.locator('sw-badge')).toHaveAttribute('label', 'אזהרה');
    await expect(nvr).toContainText('הווידאו החי שלו נבדק ופועל'); // RECORDER-DOWN-2641: what was checked, no promise about recordings
    const ingest = page.locator('system-diagnostics [data-health-card="events_ingest"]');
    await expect(ingest).toHaveClass(/warn/);
    await expect(ingest).toContainText('לא בשימוש – אירועים בדחיפה');
    await expect(ingest.locator('[data-health-push-help]')).toHaveText('איך מגדירים?');
    // the orange of the card is the shared warning ("stale") tone, not the danger red
    const tone = await nvr.evaluate((el) => getComputedStyle(el).borderColor);
    const red = await page.locator('system-diagnostics [data-health-card="database"]').evaluate((el) => getComputedStyle(el).borderColor);
    expect(tone).not.toBe(red);
    await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
    await nvr.scrollIntoViewIfNeeded();
    await shot(page, `health-orange-${info.project.name}`);
  });

  test('the administrator setting brings the warnings into the banner, in orange', async ({ page }, info) => {
    mock.bannerWarnings = true;
    await open(page, '/devices/building');
    const banner = page.locator('sw-app [data-sys-banner]');
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute('data-tone', 'warning');
    await expect(banner).toHaveAttribute('role', 'status');
    await expect(banner).toContainText('המקליט לא עונה לשאילתות');
    await shot(page, `banner-warning-setting-${info.project.name}`);
  });

  test('a blocking error keeps the red banner; "הסתר" hides it for this user until the problems change', async ({ page }, info) => {
    mock.items = BLOCKING;
    await open(page, '/devices/building');
    const banner = page.locator('sw-app [data-sys-banner]');
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute('data-tone', 'error');
    await expect(banner).toHaveAttribute('role', 'alert');
    await expect(banner.locator('a')).toHaveCount(1);
    const hide = banner.locator('[data-sys-banner-hide]');
    await expect(hide).toHaveText('הסתר');
    const hb = (await hide.boundingBox())!;
    const bb = (await banner.boundingBox())!;
    expect(hb.y).toBeGreaterThanOrEqual(bb.y - 1);
    expect(hb.y + hb.height).toBeLessThanOrEqual(bb.y + bb.height + 1);
    await shot(page, `banner-error-${info.project.name}`);
    await hide.click();
    await expect(banner).toHaveCount(0);
    await expect.poll(() => mock.puts.length).toBe(1);
    const stored = mock.puts[0]['health.banner_hidden'] as { sig: string; at: string };
    expect(stored.sig).toBe('storage:error');
    expect(Number.isFinite(Date.parse(stored.at))).toBe(true);
    // the floating corner returns to the top edge once the banner is gone
    await expect.poll(() => page.locator('sw-app').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--sw-banner-h'))).toBe('');
    // a reload keeps it hidden (read from /me/prefs)
    await open(page, '/devices/building');
    await page.waitForTimeout(500);
    await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
    // another problem is a new state: the banner is back
    mock.items = [...BLOCKING, { id: 'db', status: 'error', level: 'error', label: 'מסד הנתונים לא זמין' }];
    await open(page, '/devices/building');
    await expect(page.locator('sw-app [data-sys-banner]')).toBeVisible();
    await expect(page.locator('sw-app [data-sys-banner]')).toContainText('מסד הנתונים לא זמין');
  });
});
