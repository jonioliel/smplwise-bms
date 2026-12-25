import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';

// OFFBOX-OWN-COPIES-2820: the target's card says how many copies are left for a person and why, the list of copies names the ones of another
// installation, and the key that was not exported is an orange card in system health that leads to its export - never the top banner. A mocked
// backend with invented targets; the rules themselves are tests/test_offbox_own_copies_2820.py.
const PERMS = ['video.live', 'map.read', 'entity.state.read', 'events.read', 'system.configure', 'backup.manage'];
const DETAIL = 'המפתח שמור רק במחשב הזה. אם הדיסק יתקלקל, לא יהיה אפשר לפתוח את עותקי הגיבוי החיצוניים. יש לייצא את המפתח ולשמור אותו במקום אחר.';
const KEY = '3f2a9c1d7b6e5a40';
const MINE = 'auto-daily-20261220-030000-arx5b1c9e07ad42.zip.swxb';
const THEIRS = 'auto-daily-20261219-030000-arx88f0a2c61b9d.zip.swxb';

async function shot(page: Page, name: string) {
  if (process.env.SW_SHOTS) await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${name}-${test.info().project.name}.png`) });
}

async function open(page: Page, tab: 'backup' | 'health', opts: { copies?: [name: string, owner: string][]; plan?: Record<string, number>; exported?: boolean; dark?: boolean; en?: boolean } = {}) {
  const run = { id: 1, action: 'push', trigger: 'daily', started_at: '2026-12-20T03:00:00Z', finished_at: '2026-12-20T03:00:09Z', ok: true, error: null, object: MINE, key_id: KEY,
    sealed_bytes: 1048576, verified: true, deleted_count: 0, detail: { plan: { keep: 3, delete: 0, unmanaged: 0, ...opts.plan } } };
  const target = { id: 't1', name: 'NAS', kind: 'gdrive', enabled: false, config: { client_id: 'x', folder_name: 'Copies' }, secrets: { client_secret: true, refresh_token: true },
    retention: { keep_last: 3, keep_daily: 7, keep_weekly: 4, keep_monthly: 6 }, revision: 1, updated_at: '2026-12-19T10:00:00Z', last: { push: run, test: null, drill: null },
    gdrive: { connected: true, pending: false, connected_at: '2026-12-19T10:00:00Z' } };
  // the replaced key was exported; the one in use is `exported`
  const keys = [{ id: KEY, created_at: '2026-12-01T00:00:00Z', source: 'rotated', exported: !!opts.exported, exported_at: null, active: true },
    { id: '0011223344556677', created_at: '2026-10-01T00:00:00Z', source: 'generated', exported: true, exported_at: '2026-10-02T00:00:00Z', active: false }];
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: opts.dark ? 'dark' : 'light' });
  if (opts.en) await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await page.route('**/api/v1/**', (route: Route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const check = (id: string, label: string, status: string, detail: string) => ({ id, label, status, level: status === 'warn' ? 'warning' : status, detail, meta: {}, checked_at: '2026-12-20T10:00:00Z' });
    if (p === 'me') {
      return json({ channel: 'local', remote: null, user: { id: 'u1', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' });
    }
    if (p === 'me/prefs') return json(opts.en ? { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null } : { prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'health.banner_warnings': 'true' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-20T10:00:00Z', version: 'test', banner_warnings: true });
    if (p === 'health/report') {
      const checks = [check('db', 'מסד נתונים', 'ok', 'תקין'), ...(opts.exported ? [] : [check('offbox_key', 'מפתח ההצפנה של הגיבוי החיצוני', 'warn', DETAIL)])];
      return json({ status: 'warn', level: 'warning', version: 'test', uptime_s: 3600, checked_at: '2026-12-20T10:00:00Z', probe_ttl_s: 20, mode: 'full', checks });
    }
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    if (p === 'backups') return json({ backups: [], policy: {}, bytes: 0, schema_version: 1 });
    if (p === 'backups/offbox') return json({ targets: [target], running: false, transports: { s3: true, sftp: true, local: true, gdrive: true }, key: { active: KEY, keys } });
    if (p === 'backups/offbox/targets/t1/copies') {
      const copy = (name: string, stamp: string, owner: string) => ({ name, bytes: 1048576, stamp, owner });
      return json({ target_id: 't1', copies: opts.copies ? opts.copies.map(([name, owner]) => copy(name, '2026-12-20T03:00:00Z', owner)) : [copy(MINE, '2026-12-20T03:00:00Z', 'this'), copy(THEIRS, '2026-12-19T03:00:00Z', 'other'), copy('manual-20261201-030000.zip.swxb', '2026-12-01T03:00:00Z', 'unknown')] });
    }
    if (p === 'backups/drill') return json({ running: false, history: [], schedule: { monthly: false, next_due_at: null, due_now: false }, last: null, last_offbox: null });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto(`/?design=a#/system/diagnostics?tab=${tab}`);
  if (tab === 'health') await expect(page.locator('system-diagnostics [data-health-card="db"]')).toBeVisible({ timeout: 20_000 });
  else await expect(page.locator('sw-offbox-backup [data-offbox-target="t1"]')).toBeVisible({ timeout: 20_000 });
}

test('the copies that are left for a person are counted, each kind in its own sentence', async ({ page }) => {
  await open(page, 'backup', { plan: { unmarked: 1, others: 12 } });
  const card = page.locator('[data-offbox-target="t1"]');
  await expect(card.locator('[data-offbox-left="unknown"]')).toContainText('עותק ישן אחד ביעד לא נמחק אוטומטית');
  await expect(card.locator('[data-offbox-left="other"]')).toContainText('12 עותקים ביעד הגיעו מהתקנה אחרת');
  await expect(card.locator('[data-offbox-left="as-of"]')).toHaveText('המספרים נכונים להעלאה האחרונה.');
  await card.scrollIntoViewIfNeeded();
  await shot(page, 'left-light');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('the same in English, in the dark', async ({ page }) => {
  await open(page, 'backup', { plan: { unmarked: 4, others: 1 }, dark: true, en: true });
  const card = page.locator('[data-offbox-target="t1"]');
  await expect(card.locator('[data-offbox-left="unknown"]')).toContainText('4 older copies at the target are not deleted automatically');
  await expect(card.locator('[data-offbox-left="other"]')).toContainText('One copy at the target came from another installation');
  await card.scrollIntoViewIfNeeded();
  await shot(page, 'left-en-dark');
});

test('nothing left behind: no sentence', async ({ page }) => {
  await open(page, 'backup', { plan: { unmarked: 0, others: 0 }, dark: true });
  await expect(page.locator('[data-offbox-left]')).toHaveCount(0);
  await page.locator('[data-offbox-target="t1"]').scrollIntoViewIfNeeded();
  await shot(page, 'none-dark');
});

test('the list of copies names the one of another installation', async ({ page }) => {
  await open(page, 'backup');
  await page.locator('[data-offbox-target="t1"] [data-offbox-restore-open]').click();
  await expect(page.locator(`[data-offbox-copy="${THEIRS}"]`)).toContainText('מהתקנה אחרת');
  await expect(page.locator(`[data-offbox-copy="${MINE}"]`)).not.toContainText('מהתקנה אחרת');
  await shot(page, 'copies-light');
});

test('a copy of another installation that is the newest is not the one chosen in advance', async ({ page }) => {
  await open(page, 'backup', { copies: [[THEIRS, 'other'], [MINE, 'this']] });
  await page.locator('[data-offbox-target="t1"] [data-offbox-restore-open]').click();
  await expect(page.locator(`[data-offbox-copy="${MINE}"] input`)).toBeChecked();
  await expect(page.locator(`[data-offbox-copy="${THEIRS}"] input`)).not.toBeChecked();
  await expect(page.locator(`[data-offbox-copy="${THEIRS}"]`)).toContainText('החדש ביותר');
});

test('a replaced key that was exported does not stand for the one in use', async ({ page }) => {
  await open(page, 'backup');
  await expect(page.locator('[data-offbox-gdrive-keyfirst]')).toBeVisible();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await open(page, 'backup', { exported: true });
  await page.reload();
  await expect(page.locator('[data-offbox-target="t1"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-offbox-gdrive-keyfirst]')).toHaveCount(0);
});

test('the key that was not exported: an orange card that leads to the export, and no top banner', async ({ page }) => {
  await open(page, 'health');
  const card = page.locator('system-diagnostics [data-health-card="offbox_key"]');
  await expect(card).toHaveClass(/warn/);
  await expect(card).toContainText(DETAIL);
  await expect(page.locator('sw-app [data-sys-banner]')).toHaveCount(0);
  await card.scrollIntoViewIfNeeded();
  await shot(page, 'health-light');
  await card.locator('[data-health-offbox-key]').click();
  await expect(page.locator('sw-offbox-backup [data-offbox-export]')).toBeVisible({ timeout: 20_000 });
});
