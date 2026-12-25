import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';

// EXPORTS-CUT-SILENT-2820: the file of the action log and the file of the water alerts had only the rows that the screen had read. The server writes
// them now, of the filter that is on the screen. The real screens on a mocked page (as unit-fe5-2580-ui.spec.ts); every name is invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-exports-whole-2820.spec.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const FILE = '\ufeffwhole file\r\n';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: `import '../design/boot'; import { loadSession } from '../api/session'; import { refreshWaterVisibility } from '../water/access';
        import '../screens/system-audit'; import '../screens/water/page-alerts';
        Object.assign(window, { T: { loadSession, refreshWaterVisibility } });`,
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    plugins: [{ name: 'lazy-parts', setup: (b) => { b.onResolve({ filter: /.*/ }, (a) => (a.kind === 'dynamic-import' ? { path: a.path, external: true } : undefined)); } }],
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

const PERMS = ['audit.read', 'system.configure', 'water.view', 'water.manage', 'water.ack'];
const ME = {
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
  modules: {},
};
const LOG_ROW = { id: 1, at: '2026-12-01T08:00:00Z', actor_user_id: 'u1', actor_username: 'דנה', action: 'auth.login', resource_type: null, resource_id: null, decision: 'allowed', reason: null, request_id: null, permission_revision: 1, scope_type: null, scope_id: null, role_id: null, binding_id: null, details: {} };
const ALERT = {
  id: 'e1', meter_id: 'm1', meter_name: 'מונה ראשי', meter_kind: 'main', area_name: null, floor_name: null, kind: 'burst', severity: 'alarm', opened_at: '2026-12-01T08:00:00Z', closed_at: null, close_reason: null, value: {},
  suppressed: null, ack_at: null, ack_by_display: null, notified: false, can_ack: false, snoozed_until: null, can_snooze: false,
};
const ANSWERS: Record<string, unknown> = {
  me: ME,
  audit: { rows: [LOG_ROW] },
  'infra/water/status': { enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: false, meters: 1, time_zone: 'Asia/Jerusalem' },
  'infra/water/events': { items: [ALERT], summary: { open: 1, acked: 0, last_7d: 1, open_leaks: 1, snoozed: 0, closed_7d: 0 }, next_cursor: 'older' },
};

/** Opens one screen; what was asked of the address is kept, and a file is refused while `refuse` says so. */
async function open(page: Page, tag: string, file: string) {
  const asked: URLSearchParams[] = [];
  const state = { refuse: '' };
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    const at = url.pathname.replace('/app/api/v1/', '');
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (at === file) {
      asked.push(url.searchParams);
      if (state.refuse) return json(429, { code: 'rate_limited', user_message: state.refuse, retryable: false, correlation_id: 'c', details: {} });
      return route.fulfill({ contentType: 'text/csv; charset=utf-8', headers: { 'Content-Disposition': 'attachment; filename="from-the-server.csv"' }, body: FILE });
    }
    return at in ANSWERS ? json(200, ANSWERS[at]) : json(404, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async (name) => {
    const t = (window as unknown as { T: Record<'loadSession' | 'refreshWaterVisibility', () => Promise<unknown>> }).T;
    await t.loadSession();
    await t.refreshWaterVisibility();
    document.body.append(document.createElement(name));
  }, tag);
  return { asked, state };
}

async function saved(page: Page, key: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(key).click()]);
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
}

test('the file of the action log is of the filter on the screen, from the server', async ({ page }) => {
  const { asked, state } = await open(page, 'system-audit', 'audit/export.csv');
  const key = 'system-audit [data-audit-csv]';
  await page.locator('system-audit [data-audit-channel-filter]').selectOption('remote');
  await page.locator('system-audit input[type="search"]').fill('דנה');
  await page.locator('system-audit input[type="search"]').blur();
  await expect(page.locator(key)).toBeEnabled();
  expect(await saved(page, key)).toEqual({ name: 'from-the-server.csv', text: FILE });
  expect(Object.fromEntries(asked[0])).toEqual({ prefix: '', actor: 'דנה', channel: 'remote' });
  state.refuse = 'נסו שוב בעוד רגע';
  await page.locator(key).click();
  await expect(page.locator('system-audit [data-audit-csv-error]')).toContainText(state.refuse);
});

test('the file of the water alerts is of the filter on the screen, from the server', async ({ page }) => {
  const { asked, state } = await open(page, 'water-alerts-page', 'infra/water/events.csv');
  const key = 'water-alerts-page [data-csv]';
  expect(await saved(page, key)).toEqual({ name: 'from-the-server.csv', text: FILE });
  await page.locator('water-alerts-page [data-alert-filter] [data-f="all"]').click();
  await expect(page.locator(key)).toBeEnabled();
  await saved(page, key);
  expect(asked.map((q) => Object.fromEntries(q))).toEqual([{ state: 'open', lang: 'he' }, { state: 'all', lang: 'he' }]);
  state.refuse = 'נסו שוב בעוד רגע';
  await page.locator(key).click();
  await expect(page.locator('water-alerts-page [role="alert"]')).toContainText(state.refuse);
});
