import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// MAIL-BY-PERSON-2800: critical notifications that no address of the outgoing mail may get are an orange card in system health with a key to
// the addresses, and never the top banner. A mocked backend; when the server sends the check is tests/test_notify_mail_people_2800.py.
const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/CR-018/s3');
const TEXT = '3 התראות קריטיות מהשבוע האחרון לא נשלחו במייל, כי הן לא פתוחות לאף אחת מהכתובות שהוגדרו. כדאי להוסיף כתובת של מנהל מערכת.';
const PERMS = ['video.live', 'map.read', 'entity.state.read', 'devices.read', 'events.read', 'system.configure', 'notifications.manage'];

async function open(page: Page, unsent: number): Promise<void> {
  const check = (id: string, label: string, status: string, detail: string) => ({ id, label, status, level: status === 'warn' ? 'warning' : status, detail, meta: {}, checked_at: '2026-12-23T10:00:00Z' });
  await page.route('**/api/v1/**', (route: Route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({ channel: 'local', remote: null, user: { id: 'u1', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'health.banner_warnings': 'true' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-23T10:00:00Z', version: 'test', banner_warnings: true });
    if (p === 'health/report') {
      const checks = [check('db', 'מסד נתונים', 'ok', 'תקין'), check('storage', 'אחסון', 'ok', 'פנוי 40 GB'), ...(unsent ? [check('critical_mail', 'התראות קריטיות במייל', 'warn', TEXT)] : [])];
      return json({ status: unsent ? 'warn' : 'ok', level: unsent ? 'warning' : 'ok', version: 'test', uptime_s: 3600, checked_at: '2026-12-23T10:00:00Z', probe_ttl_s: 20, mode: 'full', checks });
    }
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/system/diagnostics?tab=health');
  await expect(page.locator('system-diagnostics [data-health-card="db"]')).toBeVisible({ timeout: 20_000 });
}

test('an orange card with a key to the addresses, and no top banner', async ({ page }, info) => {
  await open(page, 3);
  const card = page.locator('system-diagnostics [data-health-card="critical_mail"]');
  await expect(card).toHaveClass(/warn/);
  await expect(card).toContainText(TEXT);
  await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
  await card.scrollIntoViewIfNeeded();
  if (process.env.SW_EVIDENCE === '1') await page.screenshot({ path: path.join(EVIDENCE, `health-critical-mail-${info.project.name}-light.png`) });
  await card.locator('[data-health-mail-settings]').click();
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('#/system/notifications?section=mail');
});

test('nothing to say: no card', async ({ page }) => {
  await open(page, 0);
  await expect(page.locator('system-diagnostics [data-health-card="critical_mail"]')).toHaveCount(0);
});
