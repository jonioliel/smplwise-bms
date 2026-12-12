import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { url } from './access-control-mocks';
import { installExternalMock, XNOW } from './access-external-mocks';

// WISKEY-BUNDLE-2631 against a mocked backend: Settings > Security > access-control, the "WisKey version" card with the WisKey package
// included in this Arx version (the view's `bundle`).
//   - WisKey absent or older: "WisKey <version> כלולה בגרסה" + "התקן", the same install dialog, POST /install with only the version;
//   - the same / an older included version: no install line, only the automatic switch;
//   - the automatic switch asks a confirmation and sends PUT /bundle {auto_install};
//   - a refused slot: a quiet foot-note with the finding codes, no button, no switch; an empty slot: nothing at all.
// Desktop and phone (--project=desktop / --project=mobile). Needs the Vite dev server or a built preview (SW_BASE_URL).
// WB_SHOTS=<dir> also writes screenshots of the card (light + dark).
const SCREEN = 'sw-app system-security-wiskey';
const CARD = `${SCREEN} system-security-wiskey-package`;
const SWITCH_KEYS = ['wiskey.acr5_access_state', 'wiskey.acr5_normalize_user', 'wiskey.acr5_presence', 'wiskey.acr5_feature_plans', 'wiskey.auto_install'];
const SHOTS = process.env.WB_SHOTS ?? '';

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const problem = (code: string, details: Record<string, unknown> = {}) => ({ code, user_message: '', retryable: false, correlation_id: 'mock', details });

const feedView = () => ({
  state: 'not_configured', url: null, license_set: false, license_unreadable: false, license_last4: null, channel: 'stable',
  channel_effective: 'stable', lab_site: false, interval_h: 12, auto_download: false, auto_install: false, running: false,
  last_check_at: null, last_ok_at: null, next_check_at: null, last_code: null, last_http_status: null, last_error: null, index: null,
  entries: [], limits: { interval_max_h: 168, interval_default_h: 12, max_zip_bytes: 40 * 1024 * 1024 }, url_default: false,
  one_click: { state: 'needs_source', action: null, installed_version: null, target_version: null, restart_needed: false, problem_code: null },
});

const cmp = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

interface Opts {
  installed?: string | null;
  included?: string | null;
  invalid?: string[];
  auto?: boolean;
}

async function boot(page: Page, o: Opts = {}, scheme: 'light' | 'dark' = 'light') {
  await installExternalMock(page, {});
  await page.route('**/api/v1/wiskey/switches', (route) =>
    json(route, { switches: Object.fromEntries(SWITCH_KEYS.map((k) => [k, 'off'])), go_live_permitted: true, auto_install_permitted: false }));
  await page.route('**/api/v1/wiskey/managed**', (route) => json(route, problem('not_system_admin'), 403));
  const st = {
    installed: o.installed === undefined ? null : o.installed,
    included: o.included === undefined ? '2.1.0' : o.included,
    invalid: o.invalid ?? [],
    auto: o.auto ?? false,
    restart: false,
    last: null as null | Record<string, unknown>,
  };
  const sent: { method: string; path: string; body: unknown }[] = [];
  const bundle = () => {
    if (!st.included) return { state: 'none', file: null, version: null, channel: null, installed_version: st.installed, codes: [], blocked: null, auto_install: st.auto };
    const file = `wiskey-ha-${st.included}.zip`;
    if (st.invalid.length) return { state: 'invalid', file, version: null, channel: null, installed_version: st.installed, codes: st.invalid, blocked: null, auto_install: st.auto };
    const c = st.installed ? cmp(st.included, st.installed) : 1;
    const state = c > 0 ? 'included_newer' : c === 0 ? 'included_same' : 'included_older';
    return { state, file, version: st.included, channel: 'stable', installed_version: st.installed, codes: [], blocked: null, auto_install: st.auto };
  };
  const view = () => {
    const b = bundle();
    const rows = b.version ? [{
      version: b.version, channel: 'stable', built_at: '2026-12-10T10:00:00Z', accepted_at: null, source: 'bundled', git_tag: `v${b.version}`,
      key_id: 'wiskey-2026-12', zip_sha256: 'a'.repeat(64), size: 4_400_000, files: 169, ha_min: '2026.11.0', arx_min: '2.63.0',
      bridge_min: '0.10.11', rollback_safe_to: null, migrations: 'none', changelog_he: '', changelog_en: '',
      acceptance: { suite: 'wiskey-acceptance', passed: 412, failed: 0, not_run: 3 },
      installed: b.state === 'included_same', refused: b.state === 'included_older' ? 'downgrade' : null,
    }] : [];
    return {
      lab_site: false, ha_config: 'mapped',
      installed: st.installed
        ? { state: 'present', version: st.installed, integrity: 'match', changed: 0, from_package: true, installed_at: '2026-12-08T11:40:00Z', rollback_safe_to: null }
        : { state: 'absent', version: null, integrity: 'not_installed', changed: 0, from_package: false, installed_at: null, rollback_safe_to: null },
      packages: rows, bundled: st.included ? [{ file: `wiskey-ha-${st.included}.zip`, ok: !st.invalid.length, codes: st.invalid }] : [],
      bundle: b, backups: [], restart_needed: st.restart, restart_since: st.restart ? '2026-12-11T12:00:00Z' : null,
      busy: false, last_result: st.last, keys_pinned: 1,
      limits: { max_zip_bytes: 40 * 1024 * 1024, max_files: 5000, keep_packages: 3, keep_backups: 3 },
    };
  };
  await page.route('**/api/v1/wiskey/package**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\/wiskey\/package/, '') || '/';
    if (p.startsWith('/feed')) return json(route, feedView());
    const body = req.method() === 'GET' || !req.postData() ? null : JSON.parse(req.postData() as string);
    if (req.method() !== 'GET') sent.push({ method: req.method(), path: p, body });
    if (req.method() === 'GET') return json(route, view());
    if (p === '/install') {
      st.installed = (body as { version: string }).version;
      st.restart = true;
      st.last = { action: 'install', ok: true, code: 'installed', version: st.installed, at: '2026-12-11T12:00:00Z', findings: [] };
      return json(route, view());
    }
    if (p === '/bundle') {
      st.auto = (body as { auto_install: boolean }).auto_install;
      return json(route, view());
    }
    return json(route, problem('validation'), 422);
  });
  await page.clock.setFixedTime(XNOW);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('about:blank');
  await page.goto(url('/system/security/wiskey', 'classic', scheme));
  await expect(page.locator(`${CARD} [data-wp-card]`)).toBeVisible({ timeout: 30_000 });
  return { sent, errors, st };
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

test('WisKey absent: the included version is offered and installs through the same dialog and route', async ({ page }) => {
  const { sent, errors } = await boot(page);
  const c = page.locator(CARD);
  const line = c.locator('[data-wp-bundle="included_newer"]');
  await expect(line).toContainText('WisKey 2.1.0 כלולה בגרסה');
  await expect(line.locator('[data-wp-bundle-install]')).toHaveText('התקן');
  await expect(line.locator('[data-wp-bundle-auto] [role="switch"]')).toHaveAttribute('aria-checked', 'false');
  await line.locator('[data-wp-bundle-install]').click();
  const dlg = c.locator('sw-dialog[data-wp-dialog="install"]');
  await expect(dlg.locator('[data-wp-confirm]')).toBeVisible(); // the dialog host itself has no box of its own
  await expect(dlg.locator('[data-wp-older-ack]')).toHaveCount(0);
  await dlg.locator('[data-wp-confirm]').click();
  await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/install', body: { version: '2.1.0' } }]);
  await expect(c.locator('[data-wp-notice]')).toHaveText('הגרסה הותקנה');
  await expect(c.locator('[data-wp-restart]')).toBeVisible();
  await expect(c.locator('[data-wp-bundle-install]')).toHaveCount(0); // now the same version: no install line
  await expect(c.locator('[data-wp-bundle="included_same"] [data-wp-bundle-auto]')).toBeVisible();
  const face = (await c.locator('[data-wp-card]').innerText()).toLowerCase();
  expect(face).not.toMatch(/home assistant|supervisor|hikvision_intercom|custom_components/);
  await noOverflow(page);
  expect(errors).toEqual([]);
  if (SHOTS) await shot(page, 'installed');
});

test('an older WisKey installed: the newer included version is offered with the installed one beside it', async ({ page }) => {
  await boot(page, { installed: '2.0.9' });
  const line = page.locator(`${CARD} [data-wp-bundle="included_newer"]`);
  await expect(line).toContainText('WisKey 2.1.0 כלולה בגרסה');
  await expect(line).toContainText('מותקן כעת: 2.0.9');
  if (SHOTS) await shot(page, 'offer');
});

test('the same or an older included version: no install line, only the switch', async ({ page }) => {
  await boot(page, { installed: '2.2.0' });
  const c = page.locator(CARD);
  await expect(c.locator('[data-wp-bundle="included_older"]')).toBeVisible();
  await expect(c.locator('[data-wp-bundle-install]')).toHaveCount(0);
  await expect(c.locator('[data-wp-bundle-auto]')).toBeVisible();
});

test('the automatic switch asks first and sends only the switch', async ({ page }) => {
  const { sent } = await boot(page, { installed: '2.0.9' });
  const c = page.locator(CARD);
  await c.locator('[data-wp-bundle-auto] [role="switch"]').click();
  const dlg = c.locator('sw-dialog[data-wp-dialog="bundleAuto"]');
  await expect(dlg.locator('[data-wp-confirm]')).toBeVisible(); // the dialog host itself has no box of its own
  await expect(c.locator('[data-wp-bundle-auto] [role="switch"]')).toHaveAttribute('aria-checked', 'false'); // not before the answer
  await dlg.locator('[data-wp-cancel]').click();
  expect(sent).toEqual([]);
  await c.locator('[data-wp-bundle-auto] [role="switch"]').click();
  await c.locator('sw-dialog[data-wp-dialog="bundleAuto"] [data-wp-confirm]').click();
  await expect.poll(() => sent).toEqual([{ method: 'PUT', path: '/bundle', body: { auto_install: true } }]);
  await expect(c.locator('[data-wp-bundle-auto] [role="switch"]')).toHaveAttribute('aria-checked', 'true');
});

test('a refused included package: a quiet foot-note with the reasons, no button, no switch', async ({ page }) => {
  await boot(page, { invalid: ['bundle_checksum_mismatch'] });
  const c = page.locator(CARD);
  const note = c.locator('[data-wp-bundle-refused]');
  await expect(note).toContainText('חבילת WisKey הכלולה בגרסה נדחתה בבדיקה ולא תותקן');
  await expect(note.locator('[data-wp-finding="bundle_checksum_mismatch"]')).toContainText('סיכום הביקורת אינו תואם לחבילה');
  await expect(c.locator('[data-wp-bundle], [data-wp-bundle-install], [data-wp-bundle-auto]')).toHaveCount(0);
  if (SHOTS) await shot(page, 'refused');
});

test('this version includes no WisKey package: nothing about it on the card', async ({ page }) => {
  const { sent } = await boot(page, { included: null, installed: '2.0.9' });
  const c = page.locator(CARD);
  await expect(c.locator('[data-wp-installed-version]')).toHaveText('2.0.9');
  await expect(c.locator('[data-wp-bundle], [data-wp-bundle-refused], [data-wp-bundle-install], [data-wp-bundle-auto]')).toHaveCount(0);
  expect(sent).toEqual([]);
});

async function shot(page: Page, name: string) {
  const vp = (page.viewportSize()?.width ?? 1440) < 768 ? 'phone' : 'desktop';
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(600);
  await page.locator(CARD).screenshot({ path: path.join(SHOTS, `bundle-${name}-${vp}.png`) });
}
