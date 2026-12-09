import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { heStationCapsText } from '../src/i18n/station-caps';
import { en as enStationCaps } from '../src/i18n/lang/en/i18n/station-caps';
import { SETTINGS_GROUPS, searchSettings, visibleGroups } from '../src/screens/system-index';

// STATION-CAPS-SETTING-2600: the system administrator's switch over `access.station_caps_only_when_read` (STATION-CAPS-FIX-2600) in
// Settings › בקרת כניסה › מתגי מסכי כניסה › "תצוגת מסך התחנות". The REAL card (system-access-display), bundled with esbuild and run on a
// mocked page (no backend, no dev server; invented users), as unit-fe5-2580-ui.spec.ts. Every request is answered here and recorded.
// The switch says the owner's sentence ("when the capabilities cannot be read, show only what was actually read"), so it is ON for the
// stored `off` and OFF for the stored `on` (the default). The bundle imports only modules that exist before the change, so the same spec
// run against the base fails test by test.
//   npx playwright test -c playwright.unit.config.ts tests/unit-station-caps-setting-2600.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const KEY = 'access.station_caps_only_when_read';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import * as S from '../api/session';",
        "import '../screens/system-access-display';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

const ADMIN = [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }];
const SITE_ADMIN = [{ ...ADMIN[0], role_id: 'site_admin', role_name: 'מנהל אתר' }];
const CONFIGURE = ['access.read', 'access.call', 'system.configure'];
const me = (bindings: unknown[], perms: string[]) => ({
  user: { id: 'u-test', username: 'test', display_name: 'בודק', source: 'ingress' }, channel: 'local', remote: null, active: true, bindings,
  permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp',
  permissions_changed: false, bootstrap_state: 'done', mode: 'full',
});

type Sent = { method: string; path: string; body: unknown };
interface Options {
  bindings?: unknown[];
  perms?: string[];
  stored?: 'on' | 'off';
  canEdit?: boolean;
  /** The PATCH answer: the default stores the asked value; a status refuses it. */
  refuse?: { status: number; code: string; message: string };
}

async function mount(page: Page, o: Options = {}): Promise<Sent[]> {
  const sent: Sent[] = [];
  const settings: Record<string, unknown> = { 'access.station_media': 'off', [KEY]: o.stored ?? 'on' };
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    const p = url.pathname.replace('/app/api/v1/', '');
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') return reply(200, me(o.bindings ?? ADMIN, o.perms ?? CONFIGURE));
    let body: unknown = null;
    try {
      body = req.postDataJSON();
    } catch {
      body = null;
    }
    sent.push({ method: req.method(), path: p, body });
    if (p === 'settings' && req.method() === 'GET') return reply(200, { settings, can_edit: o.canEdit ?? true });
    if (p === 'settings' && req.method() === 'PATCH') {
      if (o.refuse) return reply(o.refuse.status, { code: o.refuse.code, user_message: o.refuse.message, retryable: false, correlation_id: 'c', details: {} });
      Object.assign(settings, body as Record<string, unknown>);
      return reply(200, { settings, can_edit: true });
    }
    return reply(404, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async () => {
    await (window as unknown as { T: { S: { loadSession(): Promise<unknown> } } }).T.S.loadSession();
    const el = document.createElement('system-access-display');
    el.setAttribute('show', 'display');
    document.body.appendChild(el);
  });
  await expect(page.locator('system-access-display sw-card[data-access-display="ready"]')).toBeVisible();
  return sent;
}

const row = (page: Page) => page.locator('system-access-display [data-access-display-caps]');
const toggle = (page: Page) => row(page).locator('sw-toggle[data-set-station-caps]');
const patches = (sent: Sent[]) => sent.filter((s) => s.method === 'PATCH').map((s) => s.body);

test('a system administrator sees the switch, off by default, with the owner\'s words', async ({ page }) => {
  await mount(page);
  await expect(row(page)).toBeVisible();
  await expect(row(page)).toContainText(heStationCapsText.setting.label);
  await expect(row(page)).toContainText('כפתורי הדלת, הדיבור והווידאו נשארים כמו קודם');
  await expect(toggle(page)).not.toHaveAttribute('checked', '');
  await expect(toggle(page)).not.toHaveAttribute('disabled', '');
  await expect(toggle(page).locator('button[role="switch"]')).toHaveAttribute('aria-label', heStationCapsText.setting.label);
});

test('flipping it sends the PATCH of this key alone, at once; the switch follows the server', async ({ page }) => {
  const sent = await mount(page);
  await toggle(page).locator('button').click();
  await expect(toggle(page)).toHaveAttribute('checked', '');
  expect(patches(sent)).toEqual([{ [KEY]: 'off' }]);
  await expect(row(page).locator('[data-access-display-caps-saved]')).toBeVisible();
  // the card's own draft is untouched: its save button stays disabled
  await expect(page.locator('system-access-display [data-save-access-display]')).toHaveAttribute('disabled', '');
  await toggle(page).locator('button').click();
  await expect(toggle(page)).not.toHaveAttribute('checked', '');
  expect(patches(sent)).toEqual([{ [KEY]: 'off' }, { [KEY]: 'on' }]);
});

test('a stored "off" (strict) shows the switch on', async ({ page }) => {
  await mount(page, { stored: 'off' });
  await expect(toggle(page)).toHaveAttribute('checked', '');
});

test('a refusal keeps the switch where it was and says why', async ({ page }) => {
  const sent = await mount(page, { refuse: { status: 403, code: 'forbidden', message: 'רק מנהל מערכת משנה את אכיפת היכולות של עמדות הכניסה.' } });
  await toggle(page).locator('button').click();
  await expect(row(page).locator('[data-access-display-caps-error]')).toContainText(heStationCapsText.setting.failed);
  await expect(toggle(page)).not.toHaveAttribute('checked', '');
  expect(patches(sent)).toEqual([{ [KEY]: 'off' }]);
});

test('a holder of system.configure who is not a system administrator does not get the switch', async ({ page }) => {
  const sent = await mount(page, { bindings: SITE_ADMIN });
  await expect(page.locator('system-access-display [data-access-display-media]')).toBeVisible(); // the card's other rows are there
  await expect(row(page)).toHaveCount(0);
  expect(patches(sent)).toEqual([]);
});

test('a system administrator binding that is denied, or a reader without system.configure, does not get it either', async ({ page }) => {
  await mount(page, { bindings: [...ADMIN, { ...ADMIN[0], id: 'b2', effect: 'deny' }] });
  await expect(row(page)).toHaveCount(0);
  await page.goto('about:blank');
  await mount(page, { perms: ['access.read'], canEdit: false });
  await expect(row(page)).toHaveCount(0);
});

// SW_SHOTS_DIR=<dir> also writes the card with the new row (desktop + phone; off, and on after a flip)
for (const vp of [{ name: 'desktop', width: 1440, height: 1100 }, { name: 'phone', width: 390, height: 1400 }]) {
  test(`shots: the card with the switch, ${vp.name}`, async ({ page }) => {
    const dir = process.env.SW_SHOTS_DIR || '';
    test.skip(!dir, 'SW_SHOTS_DIR not set');
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await mount(page);
    const card = page.locator('system-access-display');
    await card.screenshot({ path: path.join(dir, `caps-setting-off-${vp.name}.png`), animations: 'disabled' });
    await toggle(page).locator('button').click();
    await expect(toggle(page)).toHaveAttribute('checked', '');
    await card.screenshot({ path: path.join(dir, `caps-setting-on-${vp.name}.png`), animations: 'disabled' });
  });
}

test('English: the switch has its own text in the English pack, without Hebrew letters', () => {
  const s = enStationCaps.setting;
  expect(Object.keys(s).sort()).toEqual(Object.keys(heStationCapsText.setting).sort());
  for (const v of Object.values(s)) expect(/[֐-׿]/.test(v)).toBe(false);
  expect(s.label).toBe('When a station’s capabilities cannot be read, show only what was actually read');
});

test('the settings search finds the switch\'s tab by Hebrew and English words', () => {
  const groups = visibleGroups(false);
  const target = '#/system/diagnostics?tab=access-control';
  expect(SETTINGS_GROUPS.flatMap((g) => g.entries).some((e) => e.href === target)).toBe(true);
  expect(searchSettings(groups, 'יכולות העמדה קריאה נכשלה').map((r) => r.entry.href)).toContain(target);
  expect(searchSettings(groups, 'station capabilities read failed').map((r) => r.entry.href)).toContain(target);
});
