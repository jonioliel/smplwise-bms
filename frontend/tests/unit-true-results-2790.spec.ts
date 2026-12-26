import { test, expect as base, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installExternalMock } from './access-external-mocks';
import { FLOOR, VERSION, freshMock, mockSt7Backend, seedDoc } from './st7-ui-mocks';

// SMALL-FINDINGS-2790: the seven places TRUE-RESULTS-2780 left open (its section 7) announce a result only with the state that proves it:
// the recorder's connection form (removed, saved as a new recorder), the external access read-back, and the plan editor (a placed item, a
// published version, a saved library item, an imported library). For each of them:
//   - the second read is answered: the result is announced as before;
//   - it is not answered: "sent, but not confirmed" with a key that reads again and never sends again, and what was on screen stays;
//   - it answers the state of before: not announced either.
// And in remote access, the groups and the home system's users: the read after a refusal leaves the refusal's words on the screen.
// The components as they are, on a mocked same-origin page (no backend, no device, no home system):
//   npx playwright test -c playwright.unit.config.ts tests/unit-true-results-2790.spec.ts

const expect = base.configure({ timeout: 15_000 }); // the editor's first drawing is slow on a busy machine
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://arx.test';
const HEADING = 'הפעולה נשלחה, אבל המצב לא אומת';
const UNREAD = 'הנתונים לא נטענו מחדש, ולכן ייתכן שמוצג כאן המצב שלפני הפעולה.';
const DIFFERS = 'השרת עדיין מציג את המצב הקודם.';
const OFFLINE = 'אין חיבור לשרת';
const NOW = '2026-12-22T08:00:00Z';
const TYPED = 'canary-pass-2790';

test.use({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
test.describe.configure({ mode: 'parallel', timeout: 150_000 });

// The plan editor is a bundle of its own: with it every other screen here would wait for the drawing library to be built.
const SCREENS = {
  editor: ['screens/explore-plan-editor'],
  rest: ['components/nvr-connection-form', 'screens/access-external', 'screens/system-access', 'screens/system-ha-users'],
};
const bundled: Partial<Record<keyof typeof SCREENS, Promise<string>>> = {};
const bundle = (of: keyof typeof SCREENS) => (bundled[of] ??= build({
  stdin: {
    contents: `import './design/boot';
import { loadSession } from './api/session';
${SCREENS[of].map((f) => `import './${f}';`).join('\n')}
const said = [];
for (const name of ['nvr-connection-removed', 'nvr-connection-saved']) window.addEventListener(name, () => said.push(name));
Object.assign(window, { T: { loadSession, said } });
`, resolveDir: path.join(HERE, '../src'), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
  define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  loader: { '.css': 'text', '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  external: ['./lang/*'], logLevel: 'silent',
}).then((o) => o.outputFiles[0].text));

type Reads = 'ok' | 'down' | 'old';
interface Server {
  on: boolean;
  reads: Reads;
  writes: string[];
  readCount: number;
  /** every request that changes something, in order ("METHOD path") */
  sent: string[];
}

interface Case {
  name: string;
  tag: string;
  props?: Record<string, unknown>;
  /** the read whose failure is the case (under api/v1/), and its answer before and after the action */
  read: string;
  answer: (on: boolean) => unknown;
  others?: Record<string, unknown>;
  mocks?: (page: Page) => Promise<unknown>;
  write: string;
  written?: unknown;
  ready: string;
  press: (page: Page) => Promise<void>;
  done: string;
  words: string;
  /** still on screen when the second read failed */
  stays: string;
  /** the read shows whether the action took hold */
  proves: boolean;
}

const PERMS = ['identity.directory.read', 'access.manage', 'system.configure', 'users.ha_manage', 'cameras.manage', 'devices.read', 'devices.control'];
const ME = {
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
  modules: {},
};
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refusal = (user_message: string, status = 409) => json({ code: 'conflict', user_message, retryable: false, correlation_id: 'c', details: {} }, status);
const apiPath = (route: Route) => new URL(route.request().url()).pathname.replace(/^\/(api\/v1\/)?/, '');

// ---- the recorder's connection (invented addresses only: the documentation range)
const field = (key: string, label: string, kind: string) => ({ key, label, kind, required: true, secret: kind === 'password' });
const VENDORS = { vendors: [
  { id: 'hikvision', label: 'Hikvision', status: 'available', default_ports: { http_port: 80, rtsp_port: 554 }, fields: [field('host', 'כתובת', 'host'), field('http_port', 'פורט HTTP', 'port'), field('rtsp_port', 'פורט RTSP', 'port'),
    field('username', 'שם משתמש', 'text'), field('password', 'סיסמה', 'password')] },
  { id: 'none', label: 'ללא NVR', status: 'available', default_ports: {}, fields: [] },
] };
const connection = (over: Record<string, unknown> = {}) => ({ vendor: 'hikvision', host: '192.0.2.10', http_port: 80, rtsp_port: 554, username: 'viewer', user: 'viewer', extra: {}, has_password: true, state: 'ok', source: 'ui', revision: 4,
  updated_at: NOW, updated_by: 'u-admin', pending_restart: false, legacy_options_differ: false, in_addon: false, restart: 'manual', cameras: 0, vendor_locked: false, ...over });
const removed = connection({ vendor: 'none', host: null, http_port: null, rtsp_port: null, username: null, user: null, has_password: false, revision: 5 });
const NVR_OTHERS = { 'nvr/vendors': VENDORS };
const typeRemoval = async (page: Page) => {
  await page.locator('nvr-connection-form [data-conn-remove]').first().click();
  await page.locator('[data-conn-remove-word]').fill('הסר');
  await page.locator('[data-conn-remove-confirm]').click();
};

// ---- the plan editor
const planVersion = (status: 'draft' | 'published') => ({ id: VERSION, floor_id: FLOOR, asset_id: 'a1', page: 1, rotation: 0, crop: null, width_px: 1200, height_px: 800, scale_m_per_px: 0.01, status, revision: 1, notes: '',
  image_url: `plan-versions/${VERSION}/image`, published_at: status === 'draft' ? null : NOW, archived_at: null, render_mode: 'source', stylized_url: null, created_at: NOW, updated_at: NOW });
const ARCHIVED = { ...planVersion('published'), id: 'pv-old', status: 'archived', archived_at: NOW };
const RESTORED = { ...planVersion('published'), id: 'pv-back' };
const floorMap = (over: Record<string, unknown> = {}) => ({
  floor: { id: FLOOR, building_id: 'b1', name: 'קומת קרקע', level: 0, sort_order: 0, ha_area_id: null, has_plan: true, published_version_id: VERSION, plan_width_px: 1200, plan_height_px: 800, draft_version_id: null, anchor_count: 0, camera_count: 0 },
  building: { id: 'b1', site_id: 's1', name: 'בניין א', sort_order: 0, updated_at: '' }, site: { id: 's1', name: 'אתר הדגמה', address: '', timezone: 'Asia/Jerusalem', sort_order: 0, updated_at: '' },
  plan: planVersion('published'), geometry: { id: 'g1', doc_hash: 'h3', status: 'draft', revision: 3, published_at: null }, catalog_revision: 'st7-test', levels: seedDoc().levels, circuit_states: {}, floor_images: null, anchors: [], zones: [],
  needs_alignment: false, permissions: { edit: true, publish: true, import: true, structure: true }, cameras: [], ...over,
});
const anchor = (id: string, name: string, x: number, revision = 1) => ({ id, floor_id: FLOOR, plan_version_id: VERSION, resource_type: 'ha_entity', resource_id: `light.${id}`, position: { x, y: 0.4 }, rotation_degrees: 0,
  field_of_view_degrees: null, coverage_radius: null, coverage_polygon: null, layer_id: 'lights', label: name, label_pos: null, level_id: null, mount_height_m: null, tilt_deg: null, revision, effective_from: NOW, effective_to: null, updated_at: NOW,
  camera: null, entity: null });
const CATALOG = JSON.parse(fs.readFileSync(path.join(HERE, '../../smplwise_vms/backend/smplwise/catalog/objects.json'), 'utf8')) as { items: { id: string }[] };
const LOBBY_SOFA = { ...CATALOG.items.find((i) => i.id === 'sofa.3')!, id: 'custom.lobby', custom: true, based_on: 'sofa.3', names: { he: 'ספה של הלובי', en: 'Lobby sofa' } };
const library = (more: boolean) => ({ ...CATALOG, revision: more ? 'st7-more' : 'st7-test', items: more ? [...CATALOG.items, LOBBY_SOFA] : CATALOG.items });
const EDITOR = { tag: 'explore-plan-editor', props: { floorId: FLOOR }, mocks: (page: Page) => mockSt7Backend(page, freshMock()), ready: 'sw-plan-canvas', done: 'explore-plan-editor .bar span', stays: '.mapwrap' };
type Editor = Record<string, (...a: unknown[]) => unknown> & { placing: unknown; anchors: { id: string }[]; dirty: Set<string>; library: unknown; studio: { doc: unknown }; customDialog: Record<string, unknown>; tool: string; selectedId: string | null };
const editor = <A,>(page: Page, run: (e: Editor, a: A) => void, a?: A) => page.locator('explore-plan-editor').evaluate((el, [src, arg]) => {
  (new Function(`return (${src as string})`)() as (e: unknown, a: unknown) => void)(el, arg);
}, [run.toString(), a] as const);

const CASES: Case[] = [
  {
    name: 'a recorder: removed', tag: 'nvr-connection-form', read: 'nvr/connection', answer: (on) => (on ? removed : connection()), others: NVR_OTHERS, write: 'DELETE nvr/connection',
    written: { removed: true, restart_required: true, revision: 5, cameras_disabled: 0 }, ready: '[data-conn-summary]', press: typeRemoval,
    done: 'nvr-connection-form [data-conn-msg]', words: 'ה־NVR הוסר', stays: '[data-conn-summary]', proves: true,
  },
  {
    name: 'a recorder: saved as a new one', tag: 'nvr-connection-form', read: 'nvr/connection', answer: () => connection({ vendor: null, host: null, http_port: null, rtsp_port: null, username: null, has_password: false, state: 'not_chosen' }),
    others: NVR_OTHERS, write: 'PUT nvr/connection', written: { ...connection(), saved: true, restart_required: true, restarting: false, device: null, untested: false, recorder_id: 'nvr-2', new_recorder: true }, ready: '[data-nvr-connection-form]',
    press: async (page) => {
      await page.locator('nvr-connection-form').evaluate((el, password) => {
        const f = el as unknown as { chooseVendor(id: string): void; setDraft(d: unknown): void };
        f.chooseVendor('hikvision');
        f.setDraft({ host: '192.0.2.20', username: 'viewer', password });
      }, TYPED);
      await page.locator('[data-conn-save]').click();
    },
    done: 'nvr-connection-form [data-conn-msg]', words: 'נשמר כ־NVR חדש', stays: '[data-nvr-connection-form]', proves: false,
  },
  {
    ...EDITOR, name: 'the plan editor: an item placed', read: `floors/${FLOOR}/map`, answer: (on) => floorMap({ anchors: on ? [anchor('lamp', 'מנורת הסלון', 0.4)] : [] }), write: `POST floors/${FLOOR}/anchors`, written: anchor('lamp', 'מנורת הסלון', 0.4),
    press: (page) => editor(page, (e) => {
      e.placing = { kind: 'entity', entity: { entity_id: 'light.lamp', name: 'מנורת הסלון', domain: 'light' } };
      void e.place(0.4, 0.4);
    }),
    words: 'מנורת הסלון הוצב · גרור לדיוק, קבע כיוון בידיות', proves: true,
  },
  {
    ...EDITOR, name: 'the plan editor: a version published', read: `floors/${FLOOR}/map`, answer: (on) => floorMap({ plan: planVersion(on ? 'published' : 'draft') }), write: `POST plan-versions/${VERSION}/publish`, written: planVersion('published'),
    others: { [`plan-versions/${VERSION}/diff`]: { from: null, to: planVersion('draft'), geometry: { same: false, changes: [] }, anchors: { total: 0, carried: 0, needs_alignment: 0, items: [] } } },
    press: async (page) => {
      await editor(page, (e, v) => void e.openDiff('publish', v), planVersion('draft'));
      await page.locator('[data-diff-confirm]').click();
    },
    words: 'הגרסה פורסמה; הצופים רואים אותה עכשיו', proves: true,
  },
  {
    // the server restores an archived version as a new one: the floor shows a version it did not show before
    ...EDITOR, name: 'the plan editor: a version restored', read: `floors/${FLOOR}/map`, answer: (on) => floorMap(on ? { plan: RESTORED } : {}), write: `POST plan-versions/${ARCHIVED.id}/rollback`, written: RESTORED,
    others: {
      [`plan-versions/${ARCHIVED.id}/diff`]: { from: planVersion('published'), to: ARCHIVED, geometry: { same: false, changes: [] }, anchors: { total: 0, carried: 0, needs_alignment: 0, items: [] } },
      [`plan-versions/${RESTORED.id}/geometry`]: { geometry: { id: 'g2', plan_version_id: RESTORED.id, floor_id: FLOOR, status: 'draft', revision: 1, doc_hash: 'h1', created_at: NOW, updated_at: NOW, published_at: null, published_by: null }, doc: seedDoc(), issues: [], published_hash: 'h1', copy_candidates: [] },
    },
    press: async (page) => {
      await editor(page, (e, v) => void e.openDiff('rollback', v), ARCHIVED);
      await page.locator('[data-diff-confirm]').click();
    },
    words: 'הגרסה שוחזרה ופורסמה מחדש; העוגנים נשמרו', proves: true,
  },
  {
    ...EDITOR, name: 'the plan editor: a library item saved', read: 'catalog/objects', answer: library, write: 'POST catalog/objects', written: LOBBY_SOFA,
    press: (page) => editor(page, (e) => {
      e.openCustom('ob-sofa');
      e.customDialog = { ...e.customDialog, nameHe: 'ספה של הלובי' };
      void e.createCustom();
    }),
    words: 'הפריט "ספה של הלובי" נוסף לספרייה', proves: true,
  },
  {
    ...EDITOR, name: 'the plan editor: a library imported', read: 'catalog/objects', answer: library, write: 'POST catalog/import', written: { imported: 3, replaced: 2, revision: 'st7-more' },
    press: (page) => editor(page, (e) => void e.importLibrary(new File([JSON.stringify({ format: 'smplwise-catalog-1', items: [{}] })], 'library.json'))),
    words: '3 יובאו, 2 הוחלפו', proves: false,
  },
];

async function page0(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, (route) => {
    const p = apiPath(route);
    if (p === '') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    if (p === 'me') return route.fulfill(json(ME));
    return route.fulfill(json({ code: 'not_found', user_message: 'not found', retryable: false, correlation_id: 'c', details: {} }, 404));
  });
  return errors;
}

async function start(page: Page, of: keyof typeof SCREENS = 'rest'): Promise<void> {
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: await bundle(of), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async () => { await (window as unknown as { T: { loadSession(): Promise<unknown> } }).T.loadSession(); });
}

const mount = (page: Page, tag: string, props: Record<string, unknown> = {}) => page.evaluate(([t, p]) => {
  document.body.appendChild(Object.assign(document.createElement(t as string), p));
}, [tag, props] as const);

async function open(page: Page, c: Case): Promise<Server> {
  const server: Server = { on: false, reads: 'ok', writes: [], readCount: 0, sent: [] };
  const errors = await page0(page);
  await c.mocks?.(page);
  await page.route(`${ORIGIN}/api/v1/**`, (route) => {
    const req = route.request();
    const at = apiPath(route);
    const call = `${req.method()} ${at}`;
    if (req.method() !== 'GET') server.sent.push(call);
    if (call === c.write) {
      server.writes.push(req.postData() ?? '');
      server.on = true;
      return route.fulfill(json(c.written ?? {}));
    }
    if (req.method() === 'GET' && at === c.read) {
      server.readCount += 1;
      if (server.reads === 'down') return route.abort('internetdisconnected');
      return route.fulfill(json(c.answer(server.reads === 'old' ? false : server.on)));
    }
    if (req.method() === 'GET' && c.others && at in c.others) return route.fulfill(json(c.others[at]));
    return route.fallback();
  });
  await start(page, c.tag === 'explore-plan-editor' ? 'editor' : 'rest');
  await mount(page, c.tag, c.props);
  await expect(page.locator(`${c.tag} ${c.ready}`).first()).toBeVisible();
  if (c.tag === 'explore-plan-editor') {
    await expect.poll(() => page.locator(c.tag).evaluate((el) => !!(el as unknown as Editor).library && !!(el as unknown as Editor).studio.doc)).toBe(true);
    // a message of four seconds may come and go between two looks of a busy machine: here it stays until the next one
    await editor(page, (e) => Object.assign(e, { flash: (m: string) => (e.toaster as unknown as { show(t: string, o: { ms: number }): void }).show(m, { ms: 0 }) }));
  }
  await expect.poll(() => server.readCount).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  return server;
}

const row = (page: Page) => page.locator('[data-unverified]');
const again = (page: Page) => row(page).locator('sw-button');
const handed = (page: Page) => page.evaluate(() => (window as unknown as { T: { said: string[] } }).T.said.slice());
const announced = (page: Page, c: Case) => page.locator(c.done).evaluateAll((els, w) => els.filter((e) => e.textContent!.trim() === w).length, c.words);
const expectAnnounced = (page: Page, c: Case) => expect.poll(() => announced(page, c), { message: `announced: ${c.words}` }).toBeGreaterThan(0);
const alerts = (page: Page, c: Case) => page.locator(`${c.tag} [role="alert"], ${c.tag} sw-state-panel[state="error"], ${c.tag} .err`);

for (const c of CASES) {
  test(`${c.name}: with the second read answered, the result is announced as before`, async ({ page }) => {
    const server = await open(page, c);
    await c.press(page);
    await expectAnnounced(page, c);
    await expect(row(page)).toHaveCount(0);
    expect(server.writes).toHaveLength(1);
  });

  test(`${c.name}: the second read is not answered - sent and not confirmed, what was on screen stays, and the key reads again without sending again`, async ({ page }) => {
    const server = await open(page, c);
    const before = await alerts(page, c).count();
    server.reads = 'down';
    await c.press(page);
    await expect.poll(() => server.writes.length).toBe(1);
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    expect(await announced(page, c), 'not announced beside the old state').toBe(0);
    expect(await handed(page), 'nor handed on').toEqual([]);
    await expect(row(page).locator('p')).toHaveText(`${OFFLINE}. ${UNREAD}`);
    await expect(row(page)).toBeInViewport();
    await expect(page.locator(`${c.tag} ${c.stays}`).first(), 'what was on screen stays').toBeVisible();
    await expect(alerts(page, c), 'one message, not two').toHaveCount(before);
    if (process.env.SW_SHOTS) await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${c.name.replace(/[^a-z]+/g, '-')}.png`) }); // a look at every screen by hand
    const reads = server.readCount;
    await again(page).click();
    await expect.poll(() => server.readCount).toBeGreaterThan(reads);
    await expect(again(page)).toHaveText('נסה שוב');
    expect(await announced(page, c)).toBe(0);
    server.reads = 'ok';
    await again(page).click();
    await expectAnnounced(page, c);
    await expect(row(page)).toHaveCount(0);
    expect(server.writes, 'the action was sent once').toHaveLength(1);
  });

  if (c.proves) {
    test(`${c.name}: the server still answers the old state - not announced`, async ({ page }) => {
      const server = await open(page, c);
      server.reads = 'old';
      await c.press(page);
      await expect.poll(() => server.writes.length).toBe(1);
      await expect(row(page).locator('p')).toHaveText(DIFFERS);
      expect(await announced(page, c), 'not announced beside the old state').toBe(0);
      const reads = server.readCount;
      server.reads = 'ok';
      await again(page).click();
      await expect.poll(() => server.readCount, { message: 'the key asks the server, not a copy kept here' }).toBeGreaterThan(reads);
      await expectAnnounced(page, c);
      await expect(row(page)).toHaveCount(0);
      expect(server.writes).toHaveLength(1);
    });
  }
}

// ------------------------------------------------------------------------------------------------ what the table does not say

const caseOf = (name: string) => CASES.find((c) => c.name === name)!;

test('a further recorder: after its removal the server no longer knows it, and that answer is the proof', async ({ page }) => {
  const c: Case = { ...caseOf('a recorder: removed'), props: { recorderId: 'nvr-2' }, read: 'recorders/nvr-2/connection', write: 'DELETE recorders/nvr-2' };
  const server = await open(page, c);
  await page.route(`${ORIGIN}/api/v1/recorders/nvr-2/connection`, (route) => (server.on ? route.fulfill(refusal('ה־NVR לא נמצא.', 404)) : route.fallback()));
  await c.press(page);
  await expectAnnounced(page, c);
  await expect(page.locator('nvr-connection-form sw-state-panel'), 'no "details did not load" beside it').toHaveCount(0);
  expect(await handed(page)).toEqual(['nvr-connection-removed']);
});

test('a recorder saved as a new one: what was typed is gone at once, so nothing of it can be sent again', async ({ page }) => {
  const c = caseOf('a recorder: saved as a new one');
  const server = await open(page, c);
  server.reads = 'down';
  await c.press(page);
  await expect(row(page)).toBeVisible();
  expect(await page.locator('nvr-connection-form').evaluate((el) => (el as unknown as { draft: { password: string; host: string } }).draft)).toMatchObject({ password: '', host: '' });
  await expect(page.locator('[data-conn-save]')).toHaveAttribute('disabled', '');
  server.reads = 'ok';
  await again(page).click();
  await expectAnnounced(page, c);
  expect(await handed(page)).toEqual(['nvr-connection-saved']);
});

test('the connection form: "load again" that is not answered says so, and the form stays', async ({ page }) => {
  const c = caseOf('a recorder: removed');
  const server = await open(page, c);
  await page.locator('nvr-connection-form').evaluate((el) => void Object.assign(el, { stale: true }));
  server.reads = 'down';
  await page.locator('[data-conn-reload]').click();
  await expect(page.locator('[data-conn-msg]')).toContainText(OFFLINE);
  await expect(page.locator('[data-conn-summary]')).toBeVisible();
  await expect(page.locator('[data-conn-reload]')).toBeVisible();
});

test('the plan editor: a pin moved while the state is not confirmed is saved before the floor is read again', async ({ page }) => {
  const c = caseOf('the plan editor: an item placed');
  const door = anchor('door', 'דלת הכניסה', 0.2);
  const server = await open(page, { ...c, answer: (on) => floorMap({ anchors: on ? [door, anchor('lamp', 'מנורת הסלון', 0.4)] : [door] }) });
  await page.route(`${ORIGIN}/api/v1/map-anchors/door`, (route) => {
    server.sent.push('saved');
    Object.assign(door, { position: { x: 0.7, y: 0.4 }, revision: 2 });
    return route.fulfill(json(door));
  });
  server.reads = 'down';
  await c.press(page);
  await expect(row(page)).toBeVisible();
  await editor(page, (e) => void e.apply('door', { position: { x: 0.7, y: 0.4 } }));
  server.reads = 'ok';
  await again(page).click();
  await expect(row(page)).toHaveCount(0);
  expect(server.sent.filter((x) => x === 'saved'), 'the move was saved').toHaveLength(1);
  expect(await page.locator('explore-plan-editor').evaluate((el) => (el as unknown as { anchors: { id: string; position: { x: number } }[] }).anchors.find((a) => a.id === 'door')!.position.x)).toBe(0.7);
});

// ---- external access: "read back now"
const GRANT = 'g10'.padEnd(32, '0'); // its state is not known
async function openGrant(page: Page, reads: { list: boolean; one: boolean }) {
  await page0(page);
  await installExternalMock(page, { readNow: 'settled' });
  let asked = false;
  await page.route('**/api/v1/access-grants/**', (route) => {
    if (route.request().method() === 'POST') asked = true;
    return asked && route.request().method() === 'GET' && apiPath(route) === `access-grants/${GRANT}` && !reads.one ? route.abort('internetdisconnected') : route.fallback();
  });
  await page.route((url) => url.pathname.endsWith('/api/v1/access-grants'), (route) => (asked && !reads.list ? route.abort('internetdisconnected') : route.fallback()));
  await start(page);
  await mount(page, 'access-external-screen');
  await expect(page.locator('access-external-screen .kpis').first()).toBeVisible();
  await page.locator('access-external-screen').evaluate((el, id) => void (el as unknown as { openDrawer(id: string): Promise<void> }).openDrawer(id), GRANT);
  await page.locator('access-external-screen [data-action="read"]').first().click();
}
const result = (page: Page) => page.locator('[data-readback-result]');

test('external access, "read now": a state that was not read is a failed read, never "still not known"', async ({ page }) => {
  await openGrant(page, { list: false, one: false });
  await expect(result(page)).toHaveAttribute('data-readback-result', 'error');
  await expect(result(page)).toContainText(OFFLINE);
});

test('external access, "read now": the list was not read but the grant was - its own state is said', async ({ page }) => {
  await openGrant(page, { list: false, one: true });
  await expect(page.locator('access-external-screen')).toContainText('נקרא חזרה');
  await expect(result(page)).toHaveCount(0);
});

test('external access, "read now": with both read, the new state is said as before', async ({ page }) => {
  await openGrant(page, { list: true, one: true });
  await expect(page.locator('access-external-screen')).toContainText('נקרא חזרה');
  await expect(result(page)).toHaveCount(0);
});

// ------------------------------------------------------------------------------------------------ a refusal keeps its words

const WORDS = 'השינוי לא בוצע: מישהו אחר עדכן בינתיים.';
const person = { id: 'u-dan', name: 'דן כהן', username: 'dan', is_admin: false, active: true, source: 'both', sync_status: 'verified', synced_at: NOW, first_seen_at: NOW, last_seen_at: NOW, groups: [], bindings: [], is_self: false,
  remote_access: false, remote_access_basis: null, remote_admin_default: false, remote_last_sign_in: null, remote_sessions: 0 };
const GROUP = { id: 'g1', name: 'צוות ערב', members: [], member_count: 0, bindings: [], revision: 1, updated_at: NOW };
const ACCESS = { 'identity/users': { users: [person], can_assign: true, delegated: false, remote_policy: 'flag', directory: { paired: true, users: 1, last_directory_at: NOW }, revision: 1, assign_scopes: [] },
  'access/roles': { roles: [], labels: {} }, 'access/groups': { groups: [GROUP], can_manage: true, delegated: false }, sites: { sites: [], can_create_site: false } };
const homeUser = (state: string) => ({ ha_user_id: 'h1', username: 'dana', display_name: 'דנה לוי', role_id: 'viewer', role_name: 'צופה', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', state, repair: null, person: true,
  created_at: NOW, created_by_name: 'מנהל', is_self: false });
const homeUsers = (state: string) => ({ 'ha-users': { users: [homeUser(state)], can_manage: true, actor_ha_admin: true, transport: 'supervisor', access: { state: 'ok', checked_at: NOW }, roles: [{ id: 'viewer', name: 'צופה' }],
  scopes: [{ type: 'installation', id: '*', name: 'כל ההתקנה' }], password: { min_length: 10, max_length: 128 }, limit: 50 } });

interface Refused { name: string; tag: string; reads: Record<string, unknown>; read: string; write: string; ready: string; press: (page: Page) => Promise<void> }
const REFUSED: Refused[] = [
  {
    name: 'remote access', tag: 'system-access', reads: ACCESS, read: 'identity/users', write: 'PUT access/users/u-dan/remote-access', ready: 'sw-table',
    press: async (page) => {
      await page.locator('system-access').evaluate((el) => void Object.assign(el, { selected: 'u-dan' }));
      await page.locator('sw-toggle[data-remote-access-toggle]').click();
    },
  },
  {
    name: 'a group\'s members', tag: 'system-access', reads: ACCESS, read: 'identity/users', write: 'PUT access/groups/g1/members', ready: 'sw-table',
    press: async (page) => {
      await page.locator('system-access').evaluate((el, g) => {
        const s = el as unknown as { tab: string; toggleMember(g: unknown, id: string, on: boolean): void; saveMembers(g: unknown): Promise<void> };
        s.tab = 'groups';
        s.toggleMember(g, 'u-dan', true);
        void s.saveMembers(g);
      }, GROUP);
      await page.locator('[data-group-impact-confirm]').click();
    },
  },
  {
    name: 'a home system user: deactivate', tag: 'sw-ha-users', reads: homeUsers('active'), read: 'ha-users', write: 'POST ha-users/h1/deactivate', ready: '[data-deactivate]',
    press: async (page) => {
      await page.locator('[data-deactivate]').click();
      await page.locator('[data-confirm-go]').click();
    },
  },
  {
    name: 'a home system user: delete', tag: 'sw-ha-users', reads: homeUsers('inactive'), read: 'ha-users', write: 'POST ha-users/h1/delete', ready: '[data-remove]',
    press: async (page) => {
      await page.locator('[data-remove]').click();
      await page.locator('[data-remove-typed]').fill('dana');
      await page.locator('[data-remove-go]').click();
    },
  },
];

for (const r of REFUSED) {
  for (const second of ['answered', 'not answered'] as const) {
    test(`${r.name}: refused - the reason stays on the screen after the read that follows it (${second})`, async ({ page }) => {
      await page0(page);
      let refused = false;
      let readAfter = 0;
      await page.route(`${ORIGIN}/api/v1/**`, (route) => {
        const at = apiPath(route);
        const call = `${route.request().method()} ${at}`;
        if (call === r.write) {
          refused = true;
          return route.fulfill(refusal(WORDS));
        }
        if (call === 'POST access/groups/g1/impact') return route.fulfill(json({ revision: 1, users: [], scopes: [], labels: {} }));
        if (route.request().method() === 'GET' && at in r.reads) {
          if (refused && at === r.read) {
            readAfter += 1;
            if (second === 'not answered') return route.abort('internetdisconnected');
          }
          return route.fulfill(json(r.reads[at]));
        }
        return route.fallback();
      });
      await start(page);
      await mount(page, r.tag);
      await expect(page.locator(`${r.tag} ${r.ready}`).first()).toBeVisible();
      await r.press(page);
      await expect.poll(() => readAfter, { message: 'the screen reads again after the refusal' }).toBeGreaterThan(0);
      await expect.poll(() => page.locator(r.tag).evaluate((el) => (el as unknown as { busy: boolean }).busy)).toBe(false);
      await expect(page.locator(`${r.tag} .msg.err`).filter({ hasText: WORDS })).toBeVisible();
    });
  }
}

// ---- SMALL-FINDINGS-2800: in the plan editor too, what happened stays on the screen after the read that follows it
const ZONE = { id: 'z1', floor_id: FLOOR, plan_version_id: VERSION, name: 'לובי', polygon: [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.1 }, { x: 0.3, y: 0.3 }], color: '#3366cc', searchable: true, revision: 1, kind: 'room', source: 'manual', updated_at: NOW };
const stale = json({ code: 'stale_revision', user_message: 'השתנה בינתיים', retryable: false, correlation_id: 'c', details: {} }, 409);
const LEFT_OUT = [
  {
    // another editor moved the door first: his place is the one on the map
    name: 'a pin another editor changed', write: `PATCH map-anchors/door`, answered: stale, after: { anchors: [{ ...anchor('door', 'דלת הכניסה', 0.9), revision: 2 }] },
    press: (page: Page) => editor(page, (e) => {
      e.apply('door', { position: { x: 0.7, y: 0.4 } });
      void e.save();
    }),
    words: 'חלק מהפריטים השתנו בינתיים על ידי עורך אחר; המפה נטענה מחדש בלי לדרוס את השינוי שלו.',
  },
  {
    name: 'an area another editor changed', write: 'PATCH zones/z1', answered: stale, after: { zones: [{ ...ZONE, name: 'לובי ראשי', revision: 2 }] },
    press: (page: Page) => editor(page, (e) => void e.patchZone((e.zones as unknown as unknown[])[0], { name: 'כניסה' })),
    words: 'האזור השתנה בינתיים על ידי עורך אחר; נטען מחדש בלי לדרוס.',
  },
  {
    name: 'items that cannot be aligned by themselves', write: `POST floors/${FLOOR}/anchors/realign`, answered: json({ mode: 'crop', version_id: VERSION, moved: 0, skipped: 2, needs_alignment: true }), after: { needs_alignment: true },
    press: (page: Page) => editor(page, (e) => void e.realign('crop')),
    words: '2 פריטים לא ניתנים ליישור אוטומטי (שרטוט אחר) — בדוק ידנית ולחץ "אשר מיקומים".',
  },
];

for (const c of LEFT_OUT) {
  for (const second of ['answered', 'not answered'] as const) {
    test(`the plan editor: ${c.name} - said, and still said after the floor was read again (${second})`, async ({ page }) => {
      const before = { anchors: [anchor('door', 'דלת הכניסה', 0.2)], zones: [ZONE] };
      const server = await open(page, { ...caseOf('the plan editor: an item placed'), write: c.write, answer: (on) => floorMap({ ...before, ...(on ? c.after : {}) }) });
      await page.route(`${ORIGIN}/api/v1/${c.write.split(' ')[1]}`, (route) => {
        server.on = true;
        server.reads = second === 'answered' ? 'ok' : 'down';
        return route.fulfill(c.answered);
      });
      const reads = server.readCount;
      await c.press(page);
      await expect.poll(() => server.readCount, { message: 'the floor is read again' }).toBeGreaterThan(reads);
      await expect.poll(() => page.locator('explore-plan-editor').evaluate((el) => { const e = el as unknown as { busy: boolean; zoneBusy: boolean }; return e.busy || e.zoneBusy; })).toBe(false);
      // a floor that was not read is not said to be read: then the reason of the read is what stands there
      await expect(page.locator('explore-plan-editor .bar .err')).toHaveText(second === 'answered' ? c.words : new RegExp(OFFLINE));
      expect(await page.locator('explore-plan-editor').evaluate((el) => (el as unknown as { dirty: Set<string> }).dirty.size), 'a pin that was not saved is dropped only when the map of the other editor is on the screen').toBe(second === 'answered' || !c.write.includes('map-anchors') ? 0 : 1);
    });
  }
}
