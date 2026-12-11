import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { url } from './access-control-mocks';
import { installExternalMock, XNOW } from './access-external-mocks';

// WISKEY-PKG-2590 against a mocked backend: Settings > Security > access-control, the "WisKey version" card
// (GET /wiskey/package, POST /wiskey/package/{upload,install,rollback,restart-done}, PUT /wiskey/package/site).
//   - installed version and whether its files match the package; available packages (channel, dates, acceptance, Hebrew changelog);
//   - install asks a confirmation; an older version needs the explicit approval box; a refused upload lists the verifier's findings;
//   - rollback, the restart notice (never a platform name on the face), the site type; a 403 hides the card.
// Desktop and phone (--project=desktop / --project=mobile). Needs the Vite dev server or a built preview (SW_BASE_URL). Runner only.
// WP_SHOTS=<dir> also writes the compare-page screenshots (light + dark) of the ready state.
const SCREEN = 'sw-app system-security-wiskey';
const CARD = `${SCREEN} system-security-wiskey-package`;
const SWITCH_KEYS = ['wiskey.acr5_access_state', 'wiskey.acr5_normalize_user', 'wiskey.acr5_presence', 'wiskey.acr5_feature_plans', 'wiskey.auto_install'];
const SHOTS = process.env.WP_SHOTS ?? '';

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const problem = (code: string, details: Record<string, unknown> = {}) => ({ code, user_message: '', retryable: false, correlation_id: 'mock', details });

const pkg = (version: string, channel: 'lab' | 'stable', o: Partial<Record<string, unknown>> = {}) => ({
  version, channel, built_at: '2026-12-08T10:00:00Z', accepted_at: '2026-12-08T11:30:00Z', source: 'upload', git_tag: `v${version}`,
  key_id: 'wiskey-2026-12', zip_sha256: 'a'.repeat(64), size: 4_400_000, files: 169, ha_min: '2026.11.0', arx_min: '2.59.0',
  bridge_min: '0.10.11', rollback_safe_to: '2.0.1-rc.10', migrations: 'none',
  changelog_he: 'תיקון הרשאות דלת לאורחים.\nשיפור זמני תגובה של התחנות.', changelog_en: 'Guest door permission fix.\nFaster station responses.',
  acceptance: { suite: 'wiskey-acceptance', passed: 412, failed: 0, not_run: 3 }, installed: false, refused: null as string | null, ...o,
});

/** WISKEY-FEED-2600: GET /wiskey/package/feed of a site where no updates source is set (the wire FeedView). */
const feedView = () => ({
  state: 'not_configured', url: null, license_set: false, license_unreadable: false, license_last4: null, channel: 'stable',
  channel_effective: 'stable', lab_site: false, interval_h: 12, auto_download: false, auto_install: false, running: false,
  last_check_at: null, last_ok_at: null, next_check_at: null, last_code: null, last_http_status: null, last_error: null, index: null,
  entries: [], limits: { interval_max_h: 168, interval_default_h: 12, max_zip_bytes: 40 * 1024 * 1024 },
  // WISKEY-ONECLICK-2630: the one-click line of the same site (no address yet)
  url_default: false,
  one_click: { state: 'needs_source', action: null, installed_version: null, target_version: null, restart_needed: false, problem_code: null },
});

interface Opts {
  get?: 'ok' | 'forbidden';
  restart?: boolean;
  installed?: string | null;
  upload?: 'ok' | 'refused';
}

async function boot(page: Page, o: Opts = {}, scheme: 'light' | 'dark' = 'light') {
  await installExternalMock(page, {});
  await page.route('**/api/v1/wiskey/switches', (route) =>
    json(route, { switches: Object.fromEntries(SWITCH_KEYS.map((k) => [k, 'off'])), go_live_permitted: true, auto_install_permitted: false }));
  await page.route('**/api/v1/wiskey/managed**', (route) => json(route, problem('not_system_admin'), 403)); // keep the shot on this card
  const st = {
    installed: o.installed === undefined ? '2.0.1-rc.12' : o.installed,
    restart: o.restart ?? true,
    lab: false,
    backups: [{ version: '2.0.1-rc.10', at: '2026-12-08T11:40:00Z' }],
    last: null as null | Record<string, unknown>,
  };
  const sent: { method: string; path: string; body: unknown }[] = [];
  const view = () => {
    const rows = [pkg('2.0.1-rc.13', 'lab'), pkg('2.0.1-rc.12', 'stable'), pkg('2.0.1-rc.10', 'stable')];
    for (const r of rows) {
      r.installed = r.version === st.installed;
      r.refused = r.channel === 'lab' && !st.lab ? 'lab_package_at_customer_site' : st.installed && r.version < st.installed ? 'downgrade' : null;
    }
    return {
      lab_site: st.lab, ha_config: 'mapped',
      installed: st.installed
        ? { state: 'present', version: st.installed, integrity: 'match', changed: 0, from_package: true, installed_at: '2026-12-08T11:40:00Z', rollback_safe_to: '2.0.1-rc.10' }
        : { state: 'absent', version: null, integrity: 'not_installed', changed: 0, from_package: false, installed_at: null, rollback_safe_to: null },
      packages: rows, bundled: [], backups: st.backups, restart_needed: st.restart, restart_since: st.restart ? '2026-12-08T11:40:00Z' : null,
      // WISKEY-BUNDLE-2631: this version includes no WisKey package (the empty slot): the card shows nothing about it
      bundle: { state: 'none', file: null, version: null, channel: null, installed_version: null, codes: [], blocked: null, auto_install: false },
      busy: false, last_result: st.last, keys_pinned: 1,
      limits: { max_zip_bytes: 40 * 1024 * 1024, max_files: 5000, keep_packages: 3, keep_backups: 3 },
    };
  };
  await page.route('**/api/v1/wiskey/package**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\/wiskey\/package/, '') || '/';
    if (o.get === 'forbidden') return json(route, problem('not_system_admin'), 403);
    // WISKEY-FEED-2600: the updates source panel under the packages reads /feed; here no source is set
    if (p.startsWith('/feed')) return json(route, feedView());
    const ct = req.headers()['content-type'] ?? '';
    // no body sent (a GET, or a POST without arguments: the client sets no content type then) = null
    const body = req.method() === 'GET' || !req.postData() ? null : ct.includes('application/json') ? JSON.parse(req.postData() as string) : ct.split(';')[0];
    if (req.method() !== 'GET') sent.push({ method: req.method(), path: p, body });
    if (req.method() === 'GET') return json(route, view());
    if (p === '/upload') {
      if (o.upload === 'refused') {
        const findings = [{ level: 'error', code: 'signature_bad', detail: 'the signature does not match' },
          { level: 'error', code: 'hash_mismatch', detail: 'custom_components/hikvision_intercom/client/api.py' }];
        return json(route, problem('package_refused', { version: '2.0.1-rc.14', findings }), 422);
      }
      st.last = { action: 'upload', ok: true, code: 'stored', version: '2.0.1-rc.14', at: '2026-12-08T12:00:00Z', findings: [] };
      return json(route, view());
    }
    if (p === '/install') {
      const b = body as { version: string; allow_downgrade?: boolean };
      st.installed = b.version;
      st.restart = true;
      st.last = { action: 'install', ok: true, code: 'installed', version: b.version, at: '2026-12-08T12:00:00Z', findings: [] };
      return json(route, view());
    }
    if (p === '/rollback') {
      st.installed = st.backups[0].version;
      st.backups = [];
      st.restart = true;
      st.last = { action: 'rollback', ok: true, code: 'rolled_back', version: st.installed, at: '2026-12-08T12:00:00Z', findings: [] };
      return json(route, view());
    }
    if (p === '/restart-done') {
      st.restart = false;
      return json(route, view());
    }
    if (p === '/site') {
      st.lab = (body as { lab: boolean }).lab;
      return json(route, view());
    }
    return json(route, problem('validation'), 422);
  });
  await page.clock.setFixedTime(XNOW);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('about:blank');
  await page.goto(url('/system/security/wiskey', 'classic', scheme));
  return { sent, errors, st };
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

test('installed version, integrity, packages and the restart notice in plain language', async ({ page }) => {
  const { sent, errors } = await boot(page);
  const c = page.locator(CARD);
  await expect(c.locator('[data-wp-card]')).toBeVisible({ timeout: 30_000 });
  await expect(c.locator('[data-wp-installed-version]')).toHaveText('2.0.1-rc.12');
  await expect(c.locator('[data-wp-integrity="match"]')).toHaveText('תואם לחבילה');
  await expect(c.locator('[data-wp-site="customer"]')).toHaveText('אתר לקוח');
  await expect(c.locator('[data-wp-restart]')).toBeVisible();
  await expect(c.locator('[data-wp-package]')).toHaveCount(3);
  await expect(c.locator('[data-wp-package="2.0.1-rc.12"]')).toHaveAttribute('data-offer', 'installed');
  await expect(c.locator('[data-wp-package="2.0.1-rc.13"]')).toHaveAttribute('data-offer', 'refused');
  await expect(c.locator('[data-wp-package="2.0.1-rc.10"]')).toHaveAttribute('data-offer', 'downgrade');
  await expect(c.locator('[data-wp-rollback]')).toBeVisible();
  await expect(c.locator('[data-wp-no-key]')).toHaveCount(0);
  await expect(c.locator('[data-wp-bundle], [data-wp-bundle-refused]')).toHaveCount(0); // WISKEY-BUNDLE-2631: no included package, no line
  const face = (await c.locator('[data-wp-card]').innerText()).toLowerCase();
  expect(face).not.toMatch(/home assistant|supervisor|hikvision_intercom|custom_components/);
  await expect(page.locator(`${SCREEN} [data-wiskey-switch]`)).toHaveCount(5); // the switches card above is unchanged
  expect(sent).toEqual([]);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('install asks a confirmation and sends only the version', async ({ page }) => {
  const { sent, st } = await boot(page, { installed: null, restart: false });
  st.lab = true;
  await page.reload();
  const c = page.locator(CARD);
  await c.locator('[data-wp-package="2.0.1-rc.13"] [data-wp-install]').click();
  const dlg = c.locator('sw-dialog[data-wp-dialog="install"]');
  await expect(dlg.locator('[data-wp-older-ack]')).toHaveCount(0);
  await dlg.locator('[data-wp-confirm]').click();
  await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/install', body: { version: '2.0.1-rc.13' } }]);
  await expect(c.locator('[data-wp-notice]')).toHaveText('הגרסה הותקנה');
  await expect(c.locator('[data-wp-restart]')).toBeVisible();
});

test('an older version needs the explicit approval box', async ({ page }) => {
  const { sent } = await boot(page);
  const c = page.locator(CARD);
  await c.locator('[data-wp-package="2.0.1-rc.10"] [data-wp-install-older]').click();
  const dlg = c.locator('sw-dialog[data-wp-dialog="install"]');
  await expect(dlg.locator('[data-wp-confirm]')).toHaveAttribute('disabled', '');
  // the approval is the shared switch (sw-toggle), not a hand-made check box
  await dlg.locator('[data-wp-older-ack] [role="switch"]').click();
  await expect(dlg.locator('[data-wp-older-ack] [role="switch"]')).toHaveAttribute('aria-checked', 'true');
  await dlg.locator('[data-wp-confirm]').click();
  await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/install', body: { version: '2.0.1-rc.10', allow_downgrade: true } }]);
});

test('a refused upload lists the findings by their codes', async ({ page }) => {
  const { sent } = await boot(page, { upload: 'refused' });
  const c = page.locator(CARD);
  await c.locator('[data-wp-file]').setInputFiles({ name: 'wiskey-ha-2.0.1-rc.14.zip', mimeType: 'application/zip', buffer: Buffer.from('PK') });
  await expect.poll(() => sent.map((s) => [s.method, s.path])).toEqual([['POST', '/upload']]);
  await expect(c.locator('[data-wp-error]')).toContainText('החבילה נדחתה');
  await expect(c.locator('[data-wp-finding="signature_bad"]')).toContainText('החתימה אינה תקינה');
  await expect(c.locator('[data-wp-finding="hash_mismatch"]')).toBeVisible();
  if (SHOTS) await shot(page, 'refused', 'light');
});

test('rollback, the restart acknowledgement and the site type', async ({ page }) => {
  const { sent } = await boot(page);
  const c = page.locator(CARD);
  await c.locator('[data-wp-rollback]').click();
  await c.locator('sw-dialog[data-wp-dialog="rollback"] [data-wp-confirm]').click();
  await expect(c.locator('[data-wp-installed-version]')).toHaveText('2.0.1-rc.10');
  await expect(c.locator('[data-wp-rollback]')).toHaveCount(0);
  await c.locator('[data-wp-restart-done]').click();
  await c.locator('sw-dialog[data-wp-dialog="restart"] [data-wp-confirm]').click();
  await expect(c.locator('[data-wp-restart]')).toHaveCount(0);
  await c.locator('[data-wp-site-change]').click();
  await c.locator('sw-dialog[data-wp-dialog="site"] [data-wp-confirm]').click();
  await expect(c.locator('[data-wp-site="lab"]')).toHaveText('מעבדה');
  expect(sent).toEqual([{ method: 'POST', path: '/rollback', body: null }, { method: 'POST', path: '/restart-done', body: null },
    { method: 'PUT', path: '/site', body: { lab: true } }]);
});

test('a non-administrator does not see the card', async ({ page }) => {
  await boot(page, { get: 'forbidden' });
  await expect(page.locator(`${SCREEN} [data-wiskey-switches]`)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(`${CARD} [data-wp-card]`)).toHaveCount(0);
});

async function shot(page: Page, name: string, scheme: 'light' | 'dark') {
  const vp = (page.viewportSize()?.width ?? 1440) < 768 ? 'phone' : 'desktop';
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(600);
  await page.locator(CARD).screenshot({ path: path.join(SHOTS, `after-${name}-${vp}-${scheme}.png`) });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`compare shots (${scheme})`, async ({ page }) => {
    test.skip(!SHOTS, 'WP_SHOTS not set');
    await boot(page, {}, scheme);
    await expect(page.locator(`${CARD} [data-wp-card]`)).toBeVisible({ timeout: 30_000 });
    await shot(page, 'ready', scheme);
    const vp = (page.viewportSize()?.width ?? 1440) < 768 ? 'phone' : 'desktop';
    await page.screenshot({ path: path.join(SHOTS, `after-page-${vp}-${scheme}.png`), fullPage: true });
  });
  // "Before": the same screen without the card (the routes answer 403, the card stays out) - the screen as it was before this change.
  test(`compare shots, before (${scheme})`, async ({ page }) => {
    test.skip(!SHOTS, 'WP_SHOTS not set');
    await boot(page, { get: 'forbidden' }, scheme);
    await expect(page.locator(`${SCREEN} [data-wiskey-switches]`)).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(`${CARD} [data-wp-card]`)).toHaveCount(0);
    await page.waitForTimeout(600);
    const vp = (page.viewportSize()?.width ?? 1440) < 768 ? 'phone' : 'desktop';
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `before-page-${vp}-${scheme}.png`), fullPage: true });
  });
}
