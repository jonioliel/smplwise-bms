import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-STEPUP-NO-MFA-WARNING-2750 (docs/changes/TENANTS-STEPUP-NO-MFA-WARNING-2750.md), a mocked backend (page.route on api/v1).
// The residual risk R1 of TENANTS-COMMITTEE-STEPUP-2740: while step-up is on, an administrator or a management user with no step-up
// method is never asked. The server's health report then carries the orange check `step_up_methods` (the count; the names for a
// system administrator only - tests/test_stepup_no_mfa_warning_2750.py). Here:
// - the health page shows it as an orange "אזהרה" card with its text, and a key "להגדרות האבטחה" that opens Users & permissions ›
//   Two-step verification (`/system/access?tab=factor`), where step-up and the compliance live;
// - no top banner (the summary never carries the check);
// - without the check (step-up off) there is no card and no key;
// - the independent review, N4: the key only for a reader who can open Users & permissions › Two-step verification (shell/nav.ts
//   TAB_PERMISSIONS: rbac.assign, rbac.roles.manage or identity.directory.read; the tab: system.configure or rbac.assign). A holder of
//   system.configure alone reads the report (the count, no names) and gets no key to a page the navigation would refuse.
// What it does not prove: who is counted and who sees the names (the server tests).
//   npm run build && npx playwright test tests/evidence-stepup-no-mfa-warning-2750.spec.ts --workers=2

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/TENANTS-STEPUP-NO-MFA-WARNING-2750');
const PERMS = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'devices.read', 'alarm.view', 'events.read', 'system.configure', 'sources.configure', 'audit.read', 'rbac.assign', 'identity.directory.read'];
// review N4: system.configure without any permission that opens Users & permissions
const CONFIGURE_ONLY = ['video.live', 'map.read', 'entity.state.read', 'devices.read', 'events.read', 'system.configure'];
const COUNT = '3 מנהלים ומשתמשי הנהלה עדיין לא רשמו דרך אימות נוספת, ולכן הם לא נשאלים לאישור לפני שינויים רגישים. מפעילים אימות דו־שלבי ב״החשבון שלי״.';
const DETAIL = `${COUNT} בלי דרך אימות: דנה לוי, יואב כהן, אורי שמש`;

class Mock {
  withCheck = true;
  perms = PERMS;
  admin = true;

  report() {
    const check = (id: string, label: string, status: string, detail: string, meta: Record<string, unknown> = {}) => ({ id, label, status, level: status === 'warn' ? 'warning' : status, detail, meta, checked_at: '2026-12-19T10:00:00Z' });
    const checks = [check('db', 'מסד נתונים', 'ok', 'תקין'), check('storage', 'אחסון', 'ok', 'פנוי 40 GB')];
    // the names go to a system administrator only (the server's rule); the other reader of the report gets the count
    if (this.withCheck) checks.push(check('step_up_methods', 'אישור לפני שינויים רגישים', 'warn', this.admin ? DETAIL : COUNT, { missing: 3 }));
    const status = this.withCheck ? 'warn' : 'ok';
    return { status, level: status === 'warn' ? 'warning' : 'ok', version: 'test', uptime_s: 3600, checked_at: '2026-12-19T10:00:00Z', probe_ttl_s: 20, mode: 'full', checks };
  }

  async handle(route: Route) {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [this.admin
          ? { id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }
          : { id: 'b1', role_id: 'custom-configure-only', role_name: 'תצורה', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: this.perms, permissions_any: this.perms, has_access: true, permission_revision: 1, permissions_fingerprint: this.admin ? 'fp-admin' : 'fp-configure',
        permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'health.banner_warnings': 'true', 'security.step_up': 'on' }, can_edit: true, search_allowed: true });
    // the summary never carries the check (the server's rule): nothing for the banner, even with the warnings in the banner switched on
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-19T10:00:00Z', version: 'test', banner_warnings: true });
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

test.describe('TENANTS-STEPUP-NO-MFA-WARNING-2750 administrators without a step-up method', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('an orange card in the health with a key to the security settings, and no top banner', async ({ page }, info) => {
    await open(page, '/system/diagnostics?tab=health');
    const card = page.locator('system-diagnostics [data-health-card="step_up_methods"]');
    await expect(card).toBeVisible({ timeout: 20000 });
    await expect(card).toHaveClass(/warn/);
    await expect(card.locator('sw-badge')).toHaveAttribute('label', 'אזהרה');
    await expect(card).toContainText('3 מנהלים ומשתמשי הנהלה עדיין לא רשמו דרך אימות נוספת');
    await expect(card).toContainText('בלי דרך אימות: דנה לוי, יואב כהן, אורי שמש');
    const key = card.locator('[data-health-step-up-settings]');
    await expect(key).toHaveText('להגדרות האבטחה');
    await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
    await card.scrollIntoViewIfNeeded();
    await shot(page, `health-no-method-${info.project.name}`);
    await key.click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/system/access?tab=factor');
    await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
  });

  test('a reader who cannot open Users & permissions sees the count and no key', async ({ page }, info) => {
    mock.perms = CONFIGURE_ONLY;
    mock.admin = false;
    await open(page, '/system/diagnostics?tab=health');
    const card = page.locator('system-diagnostics [data-health-card="step_up_methods"]');
    await expect(card).toBeVisible({ timeout: 20000 });
    await expect(card).toHaveClass(/warn/);
    await expect(card).toContainText('3 מנהלים ומשתמשי הנהלה עדיין לא רשמו דרך אימות נוספת');
    await expect(card).not.toContainText('בלי דרך אימות');
    await expect(card.locator('[data-health-step-up-settings]')).toHaveCount(0);
    await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
    await card.scrollIntoViewIfNeeded();
    await shot(page, `health-no-method-count-only-${info.project.name}`);
  });

  test('without the check (step-up off) there is no card and no key', async ({ page }) => {
    mock.withCheck = false;
    await open(page, '/system/diagnostics?tab=health');
    await expect(page.locator('system-diagnostics [data-health-card="db"]')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('system-diagnostics [data-health-card="step_up_methods"]')).toHaveCount(0);
    await expect(page.locator('system-diagnostics [data-health-step-up-settings]')).toHaveCount(0);
  });
});
