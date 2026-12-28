import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ROLE-LISTS-2850: a list whose options change while the form is open shows the value of the form, and that value is what is sent.
// An option somebody picked by hand no longer follows its `selected` attribute, and the options are drawn again by their position.
// One real component at a time, bundled with esbuild, on a mocked page (no backend, no dev server; nothing is saved anywhere).
//   npx playwright test -c playwright.unit.config.ts tests/unit-role-lists-2850.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 } });

const bundles = new Map<string, string>();
async function bundle(imports: string): Promise<string> {
  if (!bundles.has(imports))
    bundles.set(imports, (await build({
      stdin: { contents: `import '../design/boot';\nimport { session } from '../api/session';\n${imports}\nsession.mode = 'api';`, resolveDir: path.join(HERE, '../src/shell'), loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'), logLevel: 'error',
      loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
      define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    })).outputFiles[0]!.text);
  return bundles.get(imports)!;
}
type Reply = { status?: number; body: unknown };
async function open(page: Page, imports: string, api: (method: string, p: string, body: unknown) => Reply | undefined) {
  const js = await bundle(imports);
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, (r) => {
    const req = r.request();
    const p = new URL(req.url()).pathname;
    if (p === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"></head><body></body></html>' });
    const a = api(req.method(), p.replace('/api/v1/', ''), req.postDataJSON());
    return r.fulfill({ status: a ? a.status ?? 200 : 404, contentType: 'application/json', body: JSON.stringify(a?.body ?? { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) });
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: js, type: 'module' });
}

const put = (page: Page, tag: string, props: Record<string, unknown>) => page.evaluate(async ([t, p]) => {
  await customElements.whenDefined(t);
  const el = document.querySelector(t) ?? document.createElement(t);
  Object.assign(el, p);
  if (!el.isConnected) document.body.append(el);
}, [tag, props] as const);

const NO = { status: 422, body: { code: 'x', user_message: 'x', retryable: false, correlation_id: 'c', details: {} } };
const SCOPES = [['installation', '*'], ['site', 's'], ['building', 'a'], ['floor', 'a1'], ['building', 'b'], ['building', 'c']].map(([type, id]) => ({ type, id, name: `${type} ${id}` }));
const ROLES = [{ id: 'viewer', name: 'viewer', permissions: ['map.read'], sensitive_included: [], sensitive_missing: [], system_role: false, building_least: false },
  { id: 'desk', name: 'desk', permissions: ['customers.manage'], sensitive_included: [], sensitive_missing: [], system_role: false, building_least: true }];
const placeOf = (body: unknown): string => { const b = body as { scope_type: string; scope_id: string }; return `${b.scope_type}:${b.scope_id}`; };

interface Form { name: string; imports: string; read: string; answer: unknown; start: (page: Page) => Promise<void>; place: string; role: string; save: string }
const localUsers = (users: unknown[]) => ({ enabled: true, can_manage: true, can_switch: true, channel: 'local', users, public_url: null });
const FORMS: Form[] = [
  {
    name: 'system-access', imports: "import '../screens/system-access';", read: 'identity/users', place: '[data-wizard-scope]', role: '[data-wizard-role]', save: '[data-wizard-save]',
    answer: { users: [{ id: 'u1', name: 'Noa', username: 'noa', is_admin: false, active: true, source: 'both', sync_status: 'verified', synced_at: null, first_seen_at: null, last_seen_at: null, groups: [], bindings: [], is_self: false,
      remote_access: false, remote_access_basis: null, remote_admin_default: false, remote_last_sign_in: null, remote_sessions: 0 }], can_assign: true, delegated: false, directory: { paired: true }, assign_scopes: SCOPES, remote_policy: 'flag' },
    start: async (page) => {
      await put(page, 'system-access', {});
      await expect(page.locator('system-access sw-table')).toBeVisible();
      await put(page, 'system-access', { selected: 'u1' });
      await page.locator('[data-assign]').click();
    },
  },
  {
    name: 'system-local-users, new', imports: "import '../screens/system-local-users';", read: 'identity/local-users', answer: localUsers([]), place: '[data-local-scope]', role: '[data-local-role]', save: '[data-local-create-save]',
    start: async (page) => {
      await put(page, 'system-local-users', { roles: ROLES, scopes: SCOPES, creating: true, pwMode: 'link' });
      await page.locator('[data-local-username]').fill('noa');
      await page.locator('[data-local-display]').fill('Noa');
    },
  },
  {
    name: 'system-local-users, change', imports: "import '../screens/system-local-users';", read: 'identity/local-users', place: '[data-local-edit-scope]', role: '[data-local-edit-role]', save: 'label:has([data-local-edit-scope]) ~ .actions sw-button[variant="primary"]',
    answer: localUsers([{ passkeys: 0, passkey_first: false, passkey_only: false, id: 'u1', username: 'noa', display_name: 'Noa', email: null, notes: null, status: 'active', active: true, created_at: '2026-12-01T00:00:00Z', created_by: null,
      last_sign_in_at: null, last_sign_in_from: null, role_id: 'viewer', role_name: 'viewer', scope_type: 'installation', scope_id: '*', scope_name: 'all', binding_id: 'b', admin: false, second_factor: false, reset_mode: 'manager_only',
      must_change_password: false, self_service_blocked: null, sessions: 0, ha_user_id: null }]),
    start: (page) => put(page, 'system-local-users', { roles: ROLES, scopes: SCOPES, selected: 'u1', roleEdit: { role_id: 'viewer', scope: 'installation:*' } }),
  },
  {
    name: 'sw-ha-users', imports: "import '../screens/system-ha-users';", read: 'ha-users', place: '[data-f-scope]', role: '[data-f-role]', save: '[data-f-submit]',
    answer: { users: [], can_manage: true, actor_ha_admin: true, transport: 'supervisor', access: { state: 'ok', checked_at: null }, roles: ROLES, scopes: SCOPES, password: { min_length: 10, max_length: 128 }, limit: 50 },
    start: async (page) => {
      await put(page, 'sw-ha-users', { createOpen: true });
      await page.locator('[data-f-name]').fill('Noa');
      await page.locator('[data-f-username]').fill('noa');
      for (const f of ['[data-f-password]', '[data-f-password2]']) await page.locator(f).fill('Rk7#vNq2-Lp9zW');
    },
  },
];

async function begin(page: Page, f: Form): Promise<string[]> {
  const sent: string[] = [];
  await open(page, f.imports, (method, p, body) => {
    if (method !== 'GET') { sent.push(placeOf(body)); return NO; }
    if (p === f.read) return { body: f.answer };
    return p === 'access/roles' ? { body: { roles: ROLES, labels: {} } } : p === 'access/groups' ? { body: { groups: [], can_manage: true, delegated: false } } : p === 'sites' ? { body: { sites: [], can_create_site: false } } : undefined;
  });
  await f.start(page);
  await page.locator(f.role).selectOption('viewer');
  return sent;
}

for (const f of FORMS) {
  for (const picks of [['building:b'], ['floor:a1', 'building:b']])
    test(`${f.name}, ${picks.length === 1 ? 'one pick' : 'two picks'}: the list shows the value of the form`, async ({ page }) => {
      const sent = await begin(page, f);
      const place = page.locator(f.place);
      for (const x of picks) await place.selectOption(x);
      await page.locator(f.role).selectOption('desk');
      await expect(place.locator('option')).toHaveCount(5);
      const shown = await place.inputValue();
      await page.locator(f.save).click();
      await expect.poll(() => sent.length).toBe(1);
      expect({ shown, sent: sent[0] }).toEqual({ shown: 'building:b', sent: 'building:b' });
    });

  test(`${f.name}: a value that is no longer offered is empty in the list, and waits for a pick`, async ({ page }) => {
    const sent = await begin(page, f);
    const place = page.locator(f.place);
    for (const x of ['site:s', 'building:b', 'floor:a1']) await place.selectOption(x);
    await page.locator(f.role).selectOption('desk');
    await expect(place.locator('option')).toHaveCount(6); // the five, and the line that asks for a pick
    await expect(place.locator('option:checked')).toHaveAttribute('value', '');
    await place.selectOption('building:c');
    await expect(place.locator('option')).toHaveCount(5);
    await expect(place).toHaveValue('building:c');
    await page.locator(f.save).click();
    await expect.poll(() => sent).toEqual(['building:c']);
  });
}

test('shift-event-dialog: the list shows the value of the form', async ({ page }) => {
  const sent: unknown[] = [];
  await open(page, "import '../shift/event-dialog';", (method, p, body) => {
    if (method === 'POST' && p === 'shift/events') { sent.push((body as { handler_user_id: unknown }).handler_user_id); return { status: 422, body: { code: 'x', user_message: 'x', retryable: false, correlation_id: 'c', details: {} } }; }
    return p === 'shift/places' ? { body: { places: [] } } : undefined;
  });
  const team = (id: string) => ({ team: { id, name: `team ${id}`, kinds: [], manage: false }, also: [], next: null, backup: null, can_record: true,
    slot: { team_id: id, day: '2026-12-28', part: 'a', part_name: 'a', start: '00:00', end: '23:59', from: '2026-12-28T00:00:00Z', to: '2026-12-28T23:59:00Z', state: 'now', need: 1, need_changed: false, have: 12, missing: 0, version: 'v',
      people: Array.from({ length: 12 }, (_, n) => ({ user_id: `${id}${n}`, name: `${id} person ${n}`, me: false, active: true, via: 'rotation', rest_hours: null, rest_short: false })) } });
  await put(page, 'shift-event-dialog', { now: { zone: 'Asia/Jerusalem', at: '2026-12-28T10:00:00Z', teams: [team('a'), team('b')], mine: null, events: { open: 0, can_record: true, items: [] } }, event: null, open: true });
  const who = page.locator('[data-handler]');
  await page.locator('[data-what]').fill('a leak');
  await who.selectOption('a3');
  await page.locator('[data-team]').selectOption('b');
  await expect(who.locator('option').nth(4)).toHaveText('b person 3');
  const shown = await who.inputValue();
  await page.locator('[data-save]').click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0] ?? '', 'saved, and shown').toBe(shown);
});
