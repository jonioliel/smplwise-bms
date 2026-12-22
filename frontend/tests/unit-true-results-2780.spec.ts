import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lobbyFeed } from './notice-tv-fixtures';
import { CID, installCostsTabMock } from './tickets-costs-tab-mocks';

// TRUE-RESULTS-2780: the rule of SCREEN-FIXES-2780 (a result is announced only with the state that proves it) on the other screens that
// change something and read again: remote access, the camera's name, the notice boards, the emergency opening, the home system's users,
// the scenarios, the automations, the service requests and their costs, and the home bridge. Three things for each of them:
//   - the second read is answered: the result is announced as before;
//   - it is not answered: "sent, but not confirmed" with a key that reads again and never sends again, and what was on screen stays;
//   - it answers the state of before: not announced either.
// The components as they are, on a mocked same-origin page (no backend, no device, no home system):
//   npx playwright test -c playwright.unit.config.ts tests/unit-true-results-2780.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://arx.test';
const HEADING = 'הפעולה נשלחה, אבל המצב לא אומת';
const UNREAD = 'הנתונים לא נטענו מחדש, ולכן ייתכן שמוצג כאן המצב שלפני הפעולה.';
const DIFFERS = 'השרת עדיין מציג את המצב הקודם.';
const NOW = '2026-12-22T08:00:00Z';

test.use({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
test.describe.configure({ mode: 'parallel' });

let bundled: Promise<string> | null = null;
const bundle = () => (bundled ??= build({
  stdin: {
    contents: `import './design/boot';
import { loadSession, session } from './api/session';
import { ApiError } from './api/client';
import { automationsMock } from './api/automations-mock';
import './screens/system-access';
import './screens/system-devices';
import './screens/system-notices';
import './screens/system-emergency-open';
import './screens/system-ha-users';
import './screens/scenarios-panel';
import './screens/devices-automations';
import './screens/system-diagnostics';
import './tickets/ticket-detail';
import './tickets/costs-tab';
// the announcements a component hands to its screen
const said = [];
for (const name of ['result', 'ticket-changed']) window.addEventListener(name, (e) => said.push(name === 'result' ? e.detail.text : name));
Object.assign(window, { T: { loadSession, session, ApiError, store: automationsMock, said } });
`, resolveDir: path.join(HERE, '../src'), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
  define: { 'import.meta.env.BASE_URL': '"/arx/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  loader: { '.css': 'text', '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  external: ['./lang/*'], logLevel: 'silent',
}).then((o) => o.outputFiles[0].text));

type Reads = 'ok' | 'down' | 'old';
interface Server {
  on: boolean;
  reads: Reads;
  writes: string[];
  readCount: number;
}

interface Case {
  name: string;
  tag: string;
  props?: Record<string, unknown>;
  start?: boolean;
  /** how often `read` is asked before the action, the mock's own reading included (2 when not said) */
  opens?: number;
  /** the read whose failure is the case (under api/v1/), and its answer for a state; without an answer the mock of `mocks` gives it */
  read: string;
  answer?: (on: boolean) => unknown;
  /** other answers: "path" for a GET, "METHOD path" for the rest */
  others?: Record<string, unknown>;
  mocks?: (page: Page) => Promise<unknown>;
  write: string;
  written?: unknown;
  /** what the component needs before the action (a user selected, a drawer open) */
  ready: string;
  press: (page: Page) => Promise<void>;
  /** where the result is announced ('' = handed to the screen as a `result` event), and its words */
  done: string;
  words: string;
  /** still on screen when the second read failed */
  stays: string;
  /** the read shows whether the action took hold */
  proves: boolean;
}

const PERMS = ['identity.directory.read', 'access.manage', 'system.configure', 'users.ha_manage', 'cameras.manage', 'devices.read', 'devices.control', 'automation.manage', 'scene.manage', 'script.run',
  'notices.view', 'notices.manage', 'notices.boards', 'notices.push', 'scenarios.manage'];
const ME = {
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
  modules: { tickets: true, notices: true },
};

const person = (remote: boolean) => ({ id: 'u-dan', name: 'דן כהן', username: 'dan', is_admin: false, active: true, source: 'both', sync_status: 'verified', synced_at: NOW, first_seen_at: NOW,
  last_seen_at: NOW, groups: [], bindings: [], is_self: false, remote_access: remote, remote_access_basis: remote ? 'flag' : null, remote_admin_default: false, remote_last_sign_in: null, remote_sessions: 0 });
const directory = (remote: boolean) => ({ users: [person(remote)], can_assign: true, delegated: false, remote_policy: 'flag', directory: { paired: true, users: 1, last_directory_at: NOW }, revision: 1, assign_scopes: [] });
const ACCESS_OTHERS = { 'access/roles': { roles: [] }, 'access/groups': { groups: [], can_manage: true, delegated: false }, sites: { sites: [], can_create_site: false } };

const camera = (alias: string | null) => ({ id: 'cam-1', recorder_id: 'r1', channel: 1, name: alias ?? 'Camera 01', name_source: 'Camera 01', alias, enabled: true, sort_order: 1, main_track: 101, sub_track: 102,
  status: 'online', last_seen_at: NOW, encoding: null, grid_col_span: 1, wall_hidden: false });
const cameras = (on: boolean) => ({ cameras: [camera(on ? 'כניסה ראשית' : null)], recorder: { id: 'r1', name: 'מקליט', status: 'online', last_seen_at: NOW, model: null }, can_sync: true });

const CAN = { view: true, manage: true, manage_all: true, push: true, boards: true, configure: true };
const settings = (enabled: boolean) => ({ settings: { enabled, default_days: 7, default_severity: 'info', push_default: 'by_severity', reads_names: true, retention_days: 365, boards_remote: true, boards_max: 10, weather_entity: '',
  weather_fallback: false, news_custom: true, building_name: '', boards_origin: '', news_sources: [] }, can: CAN, weather_entities: [], company_logo: false, listener: true, building_fallback: '' });
const board = (over: Record<string, unknown> = {}) => ({ id: 'b1', name: 'לוח הלובי', slug: 'lobby', enabled: true, display: lobbyFeed().board.display, has_token: true, has_stored_link: true, token_rotated_at: NOW, last_seen_at: NOW,
  item_count: 0, created_at: NOW, updated_at: NOW, ...over });
const boards = (over?: Record<string, unknown>) => ({ boards: [board(over)], full: true, max: 10, remote: true });
const NOTICE_OTHERS = { 'notices/settings': settings(true), 'notices/boards/b1': { board: board(), notices: [] }, 'notices/boards': boards(), notices: { notices: [], can: CAN, now: NOW, defaults: {} },
  'notices/audience/options': { floors: [], groups: [], roles: [] }, 'notices/news-sources': { sources: [] }, 'notices/promo-slides/all': { slides: [] }, 'notices/boards/b1/slides': { slides: [] } };

const GRANT = 'doors.emergency.grant.default_hours';
const emergency = (on: boolean) => ({ settings: { [GRANT]: on ? 6 : 4, 'doors.emergency.grant.max_hours': 48, 'doors.emergency.grant.by_security_manager': 'on', 'doors.emergency.retry_open.by_holders': 'off' } });

const homeUser = (state: string) => ({ ha_user_id: 'h1', username: 'dana', display_name: 'דנה לוי', role_id: 'viewer', role_name: 'צופה', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', state, repair: null,
  person: true, created_at: NOW, created_by_name: 'מנהל', is_self: false });
const homeUsers = (users: unknown[]) => ({ users, can_manage: true, actor_ha_admin: true, transport: 'supervisor', access: { state: 'ok', checked_at: NOW }, roles: [{ id: 'viewer', name: 'צופה' }],
  scopes: [{ type: 'installation', id: '*', name: 'כל ההתקנה' }], password: { min_length: 10, max_length: 128 }, limit: 50 });

const LIMITS = { depth: 4, leaves: 20, actions: 3 };
const LEAF = { signal: 'doors.open', cmp: 'is_true' };
const DEFINITION = { when: { op: 'and', items: [LEAF] }, actions: [{ type: 'set_flag', flag: 'flag_1', value: true }], options: {} };
const scenario = (enabled: boolean) => ({ id: 's1', name: 'דלת פתוחה', description: '', enabled, version: 3, tested_version: 3, state: enabled ? 'ok' : 'off', state_reason: null, state_reason_text: '', last_eval_at: null, last_result: null,
  last_fire_at: null, fires_today: 0, tickets_today: 0, owner: { id: 'u-admin', name: 'מנהל' }, service_identity: '', action_types: ['set_flag'], modules: ['doors'], warnings: [], redacted_leaves: [], definition: DEFINITION });
const SCEN_OTHERS = { 'scenarios/signals': { signals: [{ id: 'doors.open', module: 'doors', module_label: 'דלתות', kind: 'bool', label: 'דלת פתוחה', label_en: 'Door open', unit: '', max_age_s: 60, subject: 'none', range: null,
    default_margin: 0, default_debounce_s: 0, subjects: [] }], limits: LIMITS, actions: ['notify', 'set_flag'], tickets_on: false,
    option_defaults: { cooldown_s: 60, clear_after_s: 0, for_s: 0, on_unknown: 'hold', unknown_grace_s: 60 }, option_ranges: {} }, 'scenarios/s1': scenario(false),
  'scenarios/choices': { users: [], roles: [], departments: [] } };
const SCEN_STATUS = { enabled: true, kill_switch: false, can: { view: true, manage: true, admin: true }, can_use: true, actions: { notify: true, create_service_request: false, set_flag: true }, tickets_on: false };

const bridge = (on: boolean) => ({ configured: true, sync: { connected: true, ha_version: '2026.12', entities: 10, last_event_at: NOW, last_registry_at: NOW, last_snapshot_at: NOW, last_error: null },
  bridge: { paired: false, paired_at: null, directory_users: 0, last_directory_at: null, last_call_at: null, integration_version: null },
  integration: integration(on) });
const integration = (on: boolean) => ({ state: on ? 'installed_pending' : 'not_installed', source_version: '1.0', installed_version: on ? '1.0' : null, active_version: null, installed_at: on ? NOW : null, config_dir: null, last_error: null,
  discovery_posted_at: null, addon_url: '', up_to_date: on });

const set = (page: Page, tag: string, props: Record<string, unknown>) => page.locator(tag).evaluate((el, p) => void Object.assign(el, p), props);

const CASES: Case[] = [
  {
    name: 'remote access: turned on', tag: 'system-access', read: 'identity/users', answer: directory, others: ACCESS_OTHERS, write: 'PUT access/users/u-dan/remote-access', written: { sessions_ended: 0 },
    ready: '[data-user-drawer] [data-remote-access-toggle]', press: async (page) => page.locator('sw-toggle[data-remote-access-toggle]').click(),
    done: 'system-access .msg.ok', words: 'הגישה מרחוק הופעלה', stays: '[data-user-drawer] [data-remote-access-toggle]', proves: true,
  },
  {
    name: 'remote access: turned off', tag: 'system-access', start: true, read: 'identity/users', answer: directory, others: ACCESS_OTHERS, write: 'PUT access/users/u-dan/remote-access', written: { sessions_ended: 2 },
    ready: '[data-user-drawer] [data-remote-access-toggle]', press: async (page) => page.locator('sw-toggle[data-remote-access-toggle]').click(),
    done: 'system-access .msg.ok', words: 'הגישה מרחוק כובתה · 2 כניסות נסגרו', stays: '[data-user-drawer] [data-remote-access-toggle]', proves: true,
  },
  {
    name: 'a camera\'s name: saved', tag: 'system-devices', read: 'cameras', answer: cameras, write: 'PATCH cameras/cam-1',
    ready: 'sw-drawer input', press: async (page) => {
      await page.locator('system-devices sw-drawer input').fill('כניסה ראשית');
      await page.locator('system-devices sw-drawer sw-button[icon="check"]').click();
    },
    done: 'system-devices .ok', words: 'הכינוי נשמר (השם במקליט לא השתנה)', stays: 'sw-drawer input', proves: true,
  },
  {
    name: 'a notice board: activated', tag: 'system-notices', read: 'notices/boards', answer: (on) => boards({ enabled: on }), others: NOTICE_OTHERS, write: 'PATCH notices/boards/b1', written: { board: board() },
    ready: 'tr[data-board] [data-activate]', press: async (page) => page.locator('system-notices tr[data-board] [data-activate]').click(),
    done: 'system-notices .toast', words: 'נשמר', stays: 'tr[data-board]', proves: true,
  },
  {
    name: 'a notice board: its name saved on its page', tag: 'system-notices', props: { boardId: 'b1' }, read: 'notices/boards', answer: (on) => boards(on ? { name: 'לוח הכניסה' } : {}), others: NOTICE_OTHERS,
    write: 'PATCH notices/boards/b1', written: { board: board({ name: 'לוח הכניסה' }) }, ready: '#bg-name',
    press: async (page) => {
      await page.locator('system-notices #bg-name').fill('לוח הכניסה');
      await page.locator('system-notices .hd sw-button[variant="primary"]').first().click();
    },
    done: 'system-notices .toast', words: 'נשמר', stays: '#bg-name', proves: true,
  },
  {
    name: 'the notice boards module: turned on', tag: 'system-notices', read: 'notices/boards', answer: () => boards(), others: { ...NOTICE_OTHERS, 'notices/settings': settings(false) }, opens: 1, write: 'PATCH notices/settings', written: { settings: settings(true).settings },
    ready: '[data-module-switch]', press: async (page) => page.locator('system-notices [data-module-switch]').click(),
    done: 'system-notices .toast', words: 'נשמר', stays: '[data-module-switch]', proves: false,
  },
  {
    name: 'the emergency opening: a setting saved', tag: 'sw-emergency-open-settings', read: 'doors/emergency/settings', answer: emergency, write: 'PUT doors/emergency/settings', written: { settings: emergency(true).settings, changed: [GRANT] },
    ready: '[data-eo-save]', press: async (page) => {
      await page.locator(`[data-eo-setting="${GRANT}"]`).fill('6');
      await page.locator('[data-eo-save]').click();
    },
    done: 'sw-emergency-open-settings .bar span', words: 'נשמר', stays: '[data-emergency-open-settings]', proves: true,
  },
  {
    name: 'a home system user: deactivated', tag: 'sw-ha-users', read: 'ha-users', answer: (on) => homeUsers([homeUser(on ? 'inactive' : 'active')]), write: 'POST ha-users/h1/deactivate', written: { user: homeUser('inactive') },
    ready: '[data-deactivate]', press: async (page) => {
      await page.locator('[data-deactivate]').click();
      await page.locator('[data-confirm-go]').click();
    },
    done: 'sw-ha-users .msg.ok', words: 'המשתמש הושבת.', stays: '[data-ha-user="dana"]', proves: true,
  },
  {
    name: 'a home system user: deleted', tag: 'sw-ha-users', read: 'ha-users', answer: (on) => homeUsers(on ? [] : [homeUser('inactive')]), write: 'POST ha-users/h1/delete', written: { deleted: 'h1', already_gone: false },
    ready: '[data-remove]', press: async (page) => {
      await page.locator('[data-remove]').click();
      await page.locator('[data-remove-typed]').fill('dana');
      await page.locator('[data-remove-go]').click();
    },
    done: 'sw-ha-users .msg.ok', words: 'המשתמש נמחק.', stays: '[data-ha-user="dana"]', proves: true,
  },
  {
    name: 'a scenario: enabled', tag: 'scenarios-panel', props: { status: SCEN_STATUS, scenarioId: 's1' }, read: 'scenarios', answer: (on) => ({ scenarios: [scenario(on)], can_manage: true }), others: SCEN_OTHERS,
    write: 'POST scenarios/s1/enable', written: { ...scenario(true), version: 4 }, ready: '[data-scen-toggle]', press: async (page) => page.locator('[data-scen-toggle]').click(),
    done: '', words: 'התרחיש הופעל', stays: '[data-scenario="s1"]', proves: true,
  },
  {
    name: 'a service request: its owner changed', tag: 'ticket-detail', props: { ticketId: CID, open: true }, mocks: (page) => installCostsTabMock(page), read: `tickets/${CID}`, write: `PUT tickets/${CID}/owner`,
    ready: '[data-ticket-detail]', press: async (page) => {
      await page.locator('ticket-detail').evaluate((el) => (el as unknown as { openDialog(d: unknown): void }).openDialog({ kind: 'owner' }));
      await page.locator('[data-dialog="owner"] [data-owner-choice]:not([data-owner-choice="u-dana"]):not([data-owner-choice="none"])').first().click();
      await page.locator('[data-dialog="owner"] [data-dialog-ok]').click();
    },
    done: 'ticket-detail [data-flash="ok"]', words: 'האחראי בארגון עודכן', stays: '[data-ticket-detail]', proves: true,
  },
  {
    name: 'a service request: the payment demand rule', tag: 'ticket-costs-tab', props: { ticket: { id: CID, number: 1044, title: 'דליפת מים', status: 'in_progress', revision: 5, cost: { status: 'not_required', can_view: true, can_decide: true, can_set_requirement: true } } }, mocks: (page) => installCostsTabMock(page),
    read: `tickets/${CID}/costs`, write: `POST tickets/${CID}/costs/requirement`, ready: '[data-costs-tab]',
    press: async (page) => page.locator('ticket-costs-tab').evaluate((el) => {
      const c = el as unknown as { data: { external_assignments: unknown[] }; setClaimMode(a: unknown, m: string): Promise<void> };
      void c.setClaimMode(c.data.external_assignments[0], 'off');
    }),
    done: 'ticket-costs-tab [data-costs-flash]', words: 'נשמר', stays: '[data-costs-tab]', proves: true,
  },
  {
    name: 'the home bridge: installed', tag: 'system-diagnostics', read: 'ha/status', answer: bridge, others: { 'ha/bridge/pairing': { addon_url: '', pairing_code: null, announce_path: null }, settings: { settings: {}, can_edit: true } },
    write: 'POST ha/bridge/install', written: integration(true), ready: '.sections sw-card',
    press: async (page) => page.locator('system-diagnostics').evaluate((el) => void (el as unknown as { installBridgeNow(): Promise<void> }).installBridgeNow()),
    done: 'system-diagnostics .msg.ok', words: 'האינטגרציה הועתקה ל־Home Assistant; הפעל מחדש את Home Assistant ואשר את הגשר שהתגלה.', stays: '.sections sw-card', proves: true,
  },
];

const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const apiPath = (route: Route) => new URL(route.request().url()).pathname.replace(/^\/arx\/(api\/v1\/)?/, '');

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

async function start(page: Page): Promise<void> {
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
}

async function open(page: Page, c: Case): Promise<Server> {
  const server: Server = { on: c.start ?? false, reads: 'ok', writes: [], readCount: 0 };
  const errors = await page0(page);
  await c.mocks?.(page);
  let before = '';
  await page.route(`${ORIGIN}/arx/api/v1/**`, (route) => {
    const req = route.request();
    const at = apiPath(route);
    const call = `${req.method()} ${at}`;
    if (call === c.write) {
      server.writes.push(req.postData() ?? '');
      server.on = !server.on;
      return c.answer ? route.fulfill(json(c.written ?? {})) : route.fallback();
    }
    if (req.method() === 'GET' && at === c.read) {
      server.readCount += 1;
      if (server.reads === 'down') return route.abort('internetdisconnected');
      if (server.reads === 'old') return route.fulfill({ status: 200, contentType: 'application/json', body: before });
      return c.answer ? route.fulfill(json(c.answer(server.on))) : route.fallback();
    }
    if (req.method() === 'GET' && c.others && at in c.others) return route.fulfill(json(c.others[at]));
    return route.fallback();
  });
  await start(page);
  await page.evaluate(async () => { await (window as unknown as { T: { loadSession(): Promise<unknown> } }).T.loadSession(); });
  before = await page.evaluate(async (p) => (await fetch(`api/v1/${p}`)).text(), c.read);
  await page.evaluate(([tag, props]) => {
    document.body.appendChild(Object.assign(document.createElement(tag as string), props));
  }, [c.tag, c.props ?? {}] as const);
  if (c.tag === 'system-diagnostics') { // its tab reads when it is chosen
    await page.locator(c.tag).evaluate((el) => {
      const d = el as unknown as { tab: string; canEdit: boolean; loadHa(): Promise<unknown> };
      d.tab = 'ha';
      d.canEdit = true;
      void d.loadHa();
    });
  }
  await expect.poll(() => server.readCount).toBeGreaterThanOrEqual(c.opens ?? 2);
  if (c.tag === 'system-access') {
    await expect(page.locator('system-access sw-table')).toBeVisible();
    await set(page, c.tag, { selected: 'u-dan' });
    await expect(page.locator('system-access [data-alarm-user-policy] .err')).toHaveText('not found'); // the alarm has no answer here, and says so
  }
  if (c.tag === 'system-devices') {
    await expect(page.locator('system-devices sw-table')).toBeVisible();
    await set(page, c.tag, { selected: 'cam-1' });
  }
  await expect(page.locator(`${c.tag} ${c.ready.split(', ')[0]}`).first()).toBeVisible();
  expect(errors).toEqual([]);
  return server;
}

const row = (page: Page) => page.locator('[data-unverified]');
const again = (page: Page) => row(page).locator('sw-button');
const handed = (page: Page) => page.evaluate(() => (window as unknown as { T: { said: string[] } }).T.said.slice());
/** How often the result's words were announced: on the screen, or handed to it. */
const announced = async (page: Page, c: Case): Promise<number> => {
  if (!c.done) return (await handed(page)).filter((x) => x === c.words).length;
  const at = page.locator(c.done);
  return await at.getByText(c.words, { exact: true }).count() + await at.evaluateAll((els, w) => els.filter((e) => e.textContent!.trim() === w).length, c.words);
};
const expectAnnounced = (page: Page, c: Case) => expect.poll(() => announced(page, c), { message: `announced: ${c.words}` }).toBeGreaterThan(0);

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
    const alerts = page.locator(`${c.tag} [role="alert"], ${c.tag} sw-state-panel[state="error"], ${c.tag} .err`);
    const before = await alerts.count(); // a part of the screen that has no answer here says so from the start
    server.reads = 'down';
    await c.press(page);
    await expect.poll(() => server.writes.length).toBe(1);
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    expect(await announced(page, c), 'not announced beside the old state').toBe(0);
    await expect(row(page).locator('p')).toHaveText(`אין חיבור לשרת. ${UNREAD}`);
    await expect(row(page)).toBeInViewport();
    await expect(page.locator(c.stays.split(', ').map((s) => `${c.tag} ${s}`).join(', ')).first(), 'what was on screen stays').toBeVisible();
    await expect(alerts, 'one message, not two').toHaveCount(before);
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
    expect(server.writes).toHaveLength(1);
  });

  if (c.proves) {
    test(`${c.name}: the server still answers the old state - not announced`, async ({ page }) => {
      const server = await open(page, c);
      server.reads = 'old';
      await c.press(page);
      await expect.poll(() => server.writes.length).toBe(1);
      await expect(row(page).locator('p')).toHaveText(DIFFERS);
      expect(await announced(page, c), 'not announced beside the old state').toBe(0);
      server.reads = 'ok';
      await again(page).click();
      await expectAnnounced(page, c);
      await expect(row(page)).toHaveCount(0);
      expect(server.writes).toHaveLength(1);
    });
  }
}

// ------------------------------------------------------------------------------------------------ what the table does not say

const caseOf = (name: string) => CASES.find((c) => c.name === name)!;

test('the notice boards: a list that was never read is an error with a key, never "no boards yet"', async ({ page }) => {
  const c = { ...caseOf('a notice board: activated'), ready: '[data-boards-card]' };
  await page0(page);
  let answers = false;
  await page.route(`${ORIGIN}/arx/api/v1/**`, (route) => {
    const at = apiPath(route);
    if (at === 'notices/boards') return answers ? route.fulfill(json(boards())) : route.abort('internetdisconnected');
    return at in c.others! ? route.fulfill(json(c.others![at])) : route.fallback();
  });
  await start(page);
  await page.evaluate(async () => {
    await (window as unknown as { T: { loadSession(): Promise<unknown> } }).T.loadSession();
    document.body.appendChild(document.createElement('system-notices'));
  });
  const card = page.locator('system-notices [data-boards-card]');
  await expect(card.locator('sw-state-panel[state="error"]')).toBeVisible();
  await expect(card.locator('sw-state-panel[state="empty"]')).toHaveCount(0);
  answers = true;
  await card.locator('sw-state-panel[state="error"] sw-button').click();
  await expect(card.locator('sw-state-panel')).toHaveCount(0);
  await expect(card.locator('tr[data-board]').first()).toBeVisible();
});

test('a published notice: the lists that were not read again say so, and the key reads them', async ({ page }) => {
  const c = { ...caseOf('a notice board: activated'), ready: '[data-boards-card]' };
  const server = await open(page, { ...c, answer: () => boards() });
  server.reads = 'down';
  await page.locator('system-notices').evaluate((el) => void (el as unknown as { composed(e: unknown): Promise<void> }).composed(new CustomEvent('notice-saved', { detail: { message: 'ההודעה פורסמה' } })));
  await expect(row(page).locator('h4')).toHaveText(HEADING);
  await expect(page.locator('system-notices .toast')).toHaveCount(0);
  await expect(page.locator('system-notices').locator('tr[data-board]').first()).toBeVisible();
  server.reads = 'ok';
  await again(page).click();
  await expect(page.locator('system-notices .toast')).toHaveText('ההודעה פורסמה');
  await expect(row(page)).toHaveCount(0);
});

test('the emergency opening: what is typed while the state is not confirmed stays when it is read', async ({ page }) => {
  const c = caseOf('the emergency opening: a setting saved');
  const server = await open(page, c);
  server.reads = 'down';
  await c.press(page);
  await expect(row(page)).toBeVisible();
  await page.locator('[data-eo-setting="doors.emergency.grant.max_hours"]').fill('72');
  server.reads = 'ok';
  await again(page).click();
  await expect(row(page)).toHaveCount(0);
  await expect(page.locator('[data-eo-setting="doors.emergency.grant.max_hours"]')).toHaveValue('72');
  await expect(page.locator(`[data-eo-setting="${GRANT}"]`)).toHaveValue('6');
});

test('the emergency opening: a card that was never read stays absent', async ({ page }) => {
  await page0(page);
  await start(page);
  await page.evaluate(async () => {
    await (window as unknown as { T: { loadSession(): Promise<unknown> } }).T.loadSession();
    document.body.appendChild(document.createElement('sw-emergency-open-settings'));
  });
  await page.waitForResponse(/doors\/emergency\/settings/).catch(() => undefined);
  await expect(page.locator('[data-emergency-open-settings]')).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
});

test('a service request: a result that waits is never announced on the next request', async ({ page }) => {
  const c = caseOf('a service request: its owner changed');
  const server = await open(page, c);
  server.reads = 'down';
  await c.press(page);
  await expect(row(page)).toBeVisible();
  server.reads = 'ok';
  await set(page, 'ticket-detail', { ticketId: '0000000000000a01' });
  await expect(page.locator('ticket-detail [data-ticket-detail]')).toHaveAttribute('data-ticket-detail', '0000000000000a01');
  await expect(row(page)).toHaveCount(0);
  await expect(page.locator('ticket-detail [data-flash]')).toHaveCount(0);
});

test('a scenario that was saved while its page could not be read again is saved, once: the next save updates it', async ({ page }) => {
  await page0(page);
  const writes: string[] = [];
  let down = false;
  await page.route(`${ORIGIN}/arx/api/v1/**`, (route) => {
    const m = route.request().method();
    const at = apiPath(route);
    if (m !== 'GET') {
      writes.push(`${m} ${at}`);
      down = true;
      return route.fulfill(json({ ...scenario(false), id: 's9', definition: DEFINITION, version: writes.length }));
    }
    if (down && (at === 'scenarios' || at === 'scenarios/s9')) return route.abort('internetdisconnected');
    if (at === 'scenarios') return route.fulfill(json({ scenarios: [scenario(false)], can_manage: true }));
    return at in SCEN_OTHERS ? route.fulfill(json((SCEN_OTHERS as Record<string, unknown>)[at])) : route.fallback();
  });
  await start(page);
  await page.evaluate(async (props) => {
    await (window as unknown as { T: { loadSession(): Promise<unknown> } }).T.loadSession();
    document.body.appendChild(Object.assign(document.createElement('scenarios-panel'), props));
  }, { status: SCEN_STATUS, scenarioId: 'new' });
  await expect(page.locator('[data-scen-editor]')).toBeVisible();
  await expect(page.locator('[data-scenario="s1"]')).toHaveCount(1);
  await page.locator('[data-scen-name]').fill('דלת פתוחה');
  await set(page, 'scenarios-panel', { draft: DEFINITION });
  await page.locator('[data-scen-save]').click();
  await expect(row(page)).toBeVisible();
  await expect(page.locator('[data-scenario="s1"]'), 'the list stays').toHaveCount(1);
  await page.locator('[data-scen-save]').click();
  await expect.poll(() => writes).toEqual(['POST scenarios', 'PUT scenarios/s9']);
});

// ------------------------------------------------------------------------------------------------ the automations (the demo store of the screen is its server here)

test.describe('the automations', () => {
  interface Store { list(q?: unknown): Promise<{ items: { id: string; kind: string; name: string }[] }>; get(k: string, id: string): Promise<unknown>; remove(k: string, id: string, b: unknown): Promise<{ trash_id: string }> }
  type Win = { T: { store(): Store; reads: string; asked: number; ApiError: new (s: number, b: unknown) => Error; said: string[] } };

  /** The screen on the demo store; `reads` decides how its list (and an item's own read) answers. */
  async function mount(page: Page): Promise<void> {
    const errors = await page0(page);
    await page.route(`${ORIGIN}/arx/api/v1/**`, (route) => route.abort());
    await start(page);
    await page.evaluate(async () => {
      const { T } = window as unknown as Win;
      const store = T.store();
      const list = store.list.bind(store);
      const get = store.get.bind(store);
      T.reads = 'ok';
      T.asked = 0;
      const gone = () => new T.ApiError(503, { code: 'unavailable', user_message: 'השירות לא זמין', retryable: true, correlation_id: 'c', details: {} });
      store.list = async (q) => { T.asked += 1; if (T.reads === 'down') throw gone(); return list(q); };
      store.get = async (k, id) => { if (T.reads === 'down') throw gone(); return get(k, id); };
      document.body.style.margin = '0';
      const el = document.createElement('devices-automations');
      el.style.blockSize = '100vh';
      document.body.appendChild(el);
    });
    await expect(page.locator('devices-automations').locator('automation-row, automation-card').first()).toBeVisible();
    expect(errors).toEqual([]);
  }
  const reads = (page: Page, to: string) => page.evaluate((r) => void ((window as unknown as Win).T.reads = r), to);
  const note = (page: Page) => page.locator('devices-automations [data-auto-note]');
  const call = (page: Page, method: string, ...args: unknown[]) => page.locator('devices-automations').evaluate((el, [m, a]) => void (el as unknown as Record<string, (...x: unknown[]) => unknown>)[m as string](...(a as unknown[])), [method, args] as const);
  const items = (page: Page) => page.locator('devices-automations').evaluate((el) => (el as unknown as { items: { id: string; name: string; kind: string }[] }).items.map((x) => ({ id: x.id, name: x.name, kind: x.kind })));
  const removeFirst = (page: Page) => page.evaluate(async () => {
    const store = (window as unknown as Win).T.store();
    const it = (await store.list({ limit: 500 })).items.find((x) => x.kind === 'automation' && /^\d+$/.test(x.id))!;
    const detail = (await store.get(it.kind, it.id)) as { revision: string };
    const r = await store.remove(it.kind, it.id, { base_revision: detail.revision, confirm: true, client_request_id: 'r1' });
    return { trash_id: r.trash_id, name: it.name, id: it.id, kind: it.kind };
  });

  test('deleted: announced when the list no longer has it; a list that was not read says so and keeps its rows', async ({ page }) => {
    await mount(page);
    const had = await items(page);
    const gone = await removeFirst(page);
    await reads(page, 'down');
    await call(page, 'onDeleted', { detail: gone });
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    await expect(row(page)).toBeInViewport();
    await expect(note(page)).toHaveCount(0);
    expect(await items(page)).toHaveLength(had.length);
    await reads(page, 'ok');
    await again(page).click();
    await expect(note(page)).toContainText(`"${gone.name}" נמחק`);
    await expect(row(page)).toHaveCount(0);
    expect((await items(page)).some((x) => x.id === gone.id)).toBe(false);
  });

  test('restored after a delete: announced with the list that has it, sent once', async ({ page }) => {
    await mount(page);
    const gone = await removeFirst(page);
    await call(page, 'onDeleted', { detail: gone });
    await expect(note(page)).toContainText('נמחק');
    await page.evaluate(() => {
      const w = window as unknown as Win & { restores: number };
      const store = w.T.store() as unknown as { restoreTrash(...a: unknown[]): Promise<unknown> };
      const restore = store.restoreTrash.bind(store);
      w.restores = 0;
      store.restoreTrash = (...a) => { w.restores += 1; return restore(...a); };
    });
    await reads(page, 'down');
    await call(page, 'undoDelete', gone.trash_id, gone.name);
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    await expect(note(page)).not.toContainText('שוחזר');
    await reads(page, 'ok');
    await again(page).click();
    await expect(note(page)).toContainText(`"${gone.name}" שוחזר`);
    expect(await page.evaluate(() => (window as unknown as { restores: number }).restores)).toBe(1);
  });

  test('a change made in the drawer: a list that was not read again says so', async ({ page }) => {
    await mount(page);
    await reads(page, 'down');
    await call(page, 'onChanged');
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    await reads(page, 'ok');
    await again(page).click();
    await expect(row(page)).toHaveCount(0);
  });

  test('"turn on now" in the drawer: announced when the automation reads as on; the drawer keeps what it shows', async ({ page }) => {
    await mount(page);
    const copy = await page.evaluate(async () => {
      const store = (window as unknown as Win).T.store() as unknown as Store & { copy(k: string, id: string, b: unknown): Promise<{ item: { id: string; name: string } }> };
      const it = (await store.list({ limit: 500 })).items.find((x) => x.id === '1727700000002')!;
      const r = await store.copy('automation', it.id, { name: 'עותק לבדיקה', client_request_id: 'c1' });
      const d = document.createElement('automation-drawer') as HTMLElement;
      Object.assign(d, { kind: 'automation', itemId: r.item.id, open: true, enableOffer: r.item });
      document.body.replaceChildren(d);
      return r.item;
    });
    const drawer = page.locator('automation-drawer');
    await expect(drawer.locator('[data-drawer-enable-now]')).toBeVisible();
    await reads(page, 'down');
    await drawer.locator('[data-drawer-enable-now]').click();
    await expect(row(page).locator('h4')).toHaveText(HEADING);
    await expect(row(page)).toBeInViewport();
    await expect(drawer.locator('[data-drawer-state="error"]')).toHaveCount(0);
    expect((await handed(page)).filter((x) => x.includes('הופעל'))).toEqual([]);
    await reads(page, 'ok');
    await again(page).click();
    await expect.poll(async () => (await handed(page)).filter((x) => x === `"${copy.name}" הופעל`).length).toBe(1);
    await expect(row(page)).toHaveCount(0);
  });
});
