import type { Page, Request } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { areaDetail } from '../bubble-mocks';
import { mapBundle } from '../k88-mocks';

/** The screens of the full interface that act on a door, the alarm, an emergency, a scene or a device - the real components, one at a time, on a mocked page. */
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const ORIGIN = 'http://arx.test';
const SCREENS = ['screens/wiskey-stations', 'screens/wiskey-overview', 'screens/devices-tiles-panel', 'screens/explore-floor-map', 'screens/security-alarm', 'screens/devices-announce',
  'screens/scenes-panel', 'screens/scripts-panel', 'screens/area-quick-sheet', 'components/sw-incoming-call', 'components/device-activity', 'door-windows/emergency'];

let files: Map<string, string> | null = null;
/** In parts, because modules that wait for one another do not start inside one file. */
async function bundle(): Promise<Map<string, string>> {
  files ??= new Map((await build({
    stdin: {
      contents: ["import './design/boot';", "import * as S from './api/session';", "import { DEMO_ALARM } from './fixtures/alarm-demo';", ...SCREENS.map((s) => `import './${s}';`),
        'Object.assign(window, { T: { S, DEMO_ALARM } });'].join('\n'),
      resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts',
    },
    bundle: true, splitting: true, outdir: SRC, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
    entryNames: 'app', loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles.map((f) => [path.basename(f.path), f.text]));
  return files;
}

const PERMS = ['devices.read', 'devices.control', 'devices.control_bulk', 'door.unlock', 'map.read', 'alarm.view', 'alarm.arm', 'alarm.disarm', 'alarm.bypass', 'media.announce', 'scene.manage', 'script.run',
  'automation.manage', 'access.read', 'access.stations.read', 'access.call', 'access.doors.open', 'access.emergency.lock', 'access.emergency.open'];
const ME = {
  user: { id: 'u-1', username: 'user1', display_name: 'משתמש 1', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'operator', role_name: 'מפעיל', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};
const AT = '2026-10-12T08:14:07Z';
const SYNC = { connected: true, last_snapshot_at: AT, last_event_at: AT, last_registry_at: AT, last_error: null, reconnects: 0, sequence: 10, entities: 4, started_at: AT, ha_version: null };
const HEAD = { state: 'ready', configured: true, fresh: true, fetched_at: AT, last_error: null, server_time_ms: Date.parse(AT) };
const ZONE = { key: 'Asia/Jerusalem', source: 'fixture' };
const LOCKS = [{ physical_index: 1, name: 'שער' }];
const OVERVIEW = { ...HEAD, camera_access: {}, door_access: { gate: true }, overview: { version: '4.2.0', api_version: 1, default_zone: null, stations: [
  { id: 'gate', name: 'שער ראשי', model: 'DS-K1T', online: true, call_state: 'idle', sync_state: 'synced', lock_enabled: true, lock_count: 1, locks: LOCKS, has_camera: false, camera_entity: null, last_error: null, last_seen: AT, zone: null }] } };
const CALL = { call_id: 'c1', station_id: 'gate', station_name: 'שער ראשי', state: 'ringing', rang_at: '2026-10-12T08:13:55.000Z', answered_at: null, answered_by_me: false, elapsed_s: 12, online: true, has_camera: false,
  still: false, can_open_door: true, locks: LOCKS };
const FORM = {
  enabled: true, translate_enabled: true, translate_targets: ['en'], areas: [{ area_id: 'a1', name: 'לובי', floor_name: 'קרקע' }], max_text: 200, languages: ['he'], default_language: 'he', emergency_languages: ['he'], quiet_mode: 'suppress',
  templates: [{ id: 'r1', kind: 'routine', name: { he: 'שלום' }, text: { he: 'שלום לכולם' } }, { id: 't1', kind: 'emergency', name: { he: 'פינוי' }, text: { he: 'נא לצאת' } }, { id: 't2', kind: 'emergency', name: { he: 'אש' }, text: { he: 'אש בבניין' } }],
};
const PANEL = 'alarm_control_panel.demo_house';

/** One row of the devices list. */
export const deviceRow = (entity_id: string, name: string, state: string, extra: Record<string, unknown> = {}) => ({
  entity_id, name, domain: entity_id.split('.')[0], device_class: null, state, available: true, fresh: true, active: state === 'on' || state === 'locked', icon: null, last_changed: AT, can_control: true,
  area_id: 'a1', area_name: 'לובי', floor_id: 'g', floor_name: 'קרקע', ...extra,
});
/** A scene or a script of the automations lists. */
export const runItem = (kind: 'scene' | 'script', extra: Record<string, unknown> = {}) => ({
  kind, id: 'x1', config_id: 'x1', entity_id: `${kind}.x1`, name: 'ערב', description: '', icon: null, source: 'ui', state: kind === 'scene' ? 'scene' : 'off', sentence: '', floors: [], areas: [], targets: [], sensitive: false,
  sensitive_classes: [], locked_count: 0, unknown_effects: false, mode: null, extras: [], labels: [], category: null, last_run: null, runs_7d: null, created_via: 'arx', owner: null, updated_at: null, revision: 'r1', pinned: false,
  favourite: false, hidden: false, can: { edit: false, code_view: false, toggle: false, run: true, delete: false, copy: false }, read_only: null, warnings: [], ...extra,
});
const INCIDENT = (kind: string) => ({ id: 'inc-1', kind, kind_label: 'נעילת כל הדלתות', drill: true, state: 'in_effect', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', requested_at: AT, released_at: null, reason: '',
  counts: { total: 1, ok: 1, failed: 0, unknown: 0 }, first_sent_ms: 40, last_sent_ms: 40, superseded_by: null, can_release: true, doors: [{ door: 'd:1', label: 'לובי', phase: 'apply', state: 'acknowledged', attempts: 1, code: null }] });
export const INCIDENT_LOCK = INCIDENT('lock_secure');
const SCOPE = [{ scope_type: 'installation', scope_id: '*', name: 'כל ההתקנה', doors: 4 }];
export const EMERGENCY = { enabled: true, open_enabled: true, hold_ms: 1500, can: { lock: true, open: true }, active: null, drill: null, scopes: { lock_secure: SCOPE, open: SCOPE }, recent: [] };

/** What one physical request asked for; null for any other request. */
function asked(p: string, b: Record<string, unknown>): string | null {
  const m = /^ha\/entities\/([^/]+)\/actions$|^alarm\/(?:panels|zones)\/[^/]+\/(actions|bypass)$|^automations\/(scene|script)\/[^/]+\/(?:apply|run)$|^intercom\/stations\/[^/]+\/(release)$|^doors\/emergency\/(incidents)$|^doors\/emergency\/incidents\/[^/]+\/(release)$|^announcements(?:\/(emergency))?$/.exec(p);
  if (!m) return null;
  if (m[1]) return `${decodeURIComponent(m[1])} ${String(b.allowed_action_id)}`;
  if (m[2]) return m[2] === 'bypass' ? `bypass ${String(b.bypassed)}` : String(b.action);
  if (m[3]) return m[3];
  if (m[4]) return 'open door';
  if (m[5]) return 'start emergency';
  if (m[6]) return 'end emergency';
  return m[7] ? `emergency ${String(b.template_id ?? 'free')}` : 'announcement';
}
const DONE: [RegExp, unknown, number][] = [
  [/^ha\/entities\//, { id: 'x1', status: 'confirmed', confirmation: 'state', error: null, requested_at: AT, confirmed_at: AT }, 202],
  [/^alarm\//, { id: 'x1', entity_id: PANEL, action_id: 'arm', status: 'confirmed', error: null, expected_state: null, note: null }, 202],
  [/^automations\//, { run_id: null, op_id: 'op1', note: 'הבקשה נשלחה.' }, 202],
  [/^intercom\//, { ...HEAD, release: { accepted: true }, note: 'x', command_id: 'c1' }, 200],
  [/^doors\//, { incident: INCIDENT_LOCK }, 201],
  [/^announcements/, { id: 'n1', status: 'sent', targets: 1, screens: 0 }, 200],
];

export type Sent = { what: string; rid: string }[];
/** How a physical request is answered: at once, held until `go`, never, lost on the way, or an error of the server (`held`: that too only at `go`). */
export type How = 'now' | 'held' | 'never' | 'lost' | { status: number; code: string; held?: boolean };
export interface World { sent: Sent; go: () => void; how: (h: How) => void }
export interface Mount { tag: string; props?: Record<string, unknown>; panel?: Record<string, unknown>; rows?: { kind: string; items: unknown[] }; /** more fields of the lock on the floor map */ mapLock?: Record<string, unknown> }

/** The page with one screen on it, its clock standing still. `panels`: more alarm panels, each like `panel` but for what it names. */
export async function openScreen(page: Page, m: Mount & { panels?: Record<string, unknown>[] }, first: string, how: How = 'now', state: 'visible' | 'attached' = 'visible'): Promise<World> {
  const parts = await bundle();
  const sent: Sent = [];
  let mode = how;
  let go = () => undefined as void;
  const gate = new Promise<void>((res) => { go = () => res(); });
  let alarm: unknown = {};
  await page.clock.install({ time: new Date(AT) });
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req: Request = route.request();
    const url = new URL(req.url());
    const p = decodeURI(url.pathname).replace(/^\/app\/(api\/v1\/)?/, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => undefined);
    const no = (status: number, code: string) => json({ code, user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, status);
    if (!p) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><script type="module" src="app.js"></script></head><body></body></html>' });
    if (parts.has(p)) return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: parts.get(p)! });
    if (req.method() === 'POST') {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      const what = asked(p, body);
      if (what) {
        sent.push({ what, rid: String(body.client_request_id ?? '') });
        const mine = mode;
        if (mine === 'never') return; // no answer comes, and the connection stays open
        if (mine === 'lost') return route.abort('connectionreset');
        if (mine === 'held' || (typeof mine === 'object' && mine.held)) await gate;
        if (typeof mine === 'object') return no(mine.status, mine.code);
        const [, done, status] = DONE.find(([re]) => re.test(p))!;
        return json(done, status);
      }
      if (p === 'doors/emergency/prepare') return json({ confirm_token: 'tok_SAMPLE_not_a_secret', expires_at: new Date(Date.parse(AT) + 600_000).toISOString(), doors: 4, kind: body.kind, action: body.action, drill: !!body.drill, scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה' });
    }
    if (p === 'me') return json(ME);
    if (p === 'settings') return json({ settings: { 'time.zone': 'Asia/Jerusalem' }, can_edit: false, nvr_channels: [], warnings: [] });
    if (p === 'alarm/panels') return json(alarm);
    if (p === 'announcements/areas') return json(FORM);
    if (p === 'intercom/overview') return json(OVERVIEW);
    if (p === 'intercom/calls/active') return json({ enabled: true, mode: 'everyone', sound: 'off', sound_reason: null, feed: 'ready', server_time_ms: Date.parse(AT), calls: [CALL] });
    if (p === 'access-control/stations') return json({ ...HEAD, default_zone: null, stations: [{ id: 'gate', name: 'שער ראשי', online: true, call_state: 'idle', sync_state: 'synced', lock_enabled: true, locks: LOCKS, has_camera: false, camera_entity: null, last_seen: AT, zone: ZONE, technical: null, errors: null }] });
    if (p === 'devices/items') return json({ kind: m.rows?.kind, scope: 'building', id: '*', name: 'המבנה', floor_name: null, counts: { total: 1, active: 0, unavailable: 0 }, truncated: false, scoped: false, can_bulk: false, sync: SYNC,
      floors: [{ floor_id: 'g', name: 'קרקע', level: 0, areas: [{ area_id: 'a1', name: 'לובי', items: m.rows?.items ?? [] }] }] });
    if (p === 'devices/entities') return json({ entities: m.rows?.items ?? [] });
    if (p === 'automations') return json({ items: [runItem('scene')], total: 1, counts: {} });
    if (p === 'devices/areas/a1') return json({ ...areaDetail(), cards: [] });
    if (p === 'sites') { const b = mapBundle(); return json({ sites: [b.site], can_create_site: false }); }
    if (p === 'floors/f-plan/map') return json(floorWithLock(m.mapLock));
    if (/\/image\.png$/.test(p)) return route.fulfill({ contentType: 'image/png', body: PNG });
    if (/^doors\/emergency\/incidents\//.test(p)) return json({ incident: INCIDENT_LOCK });
    return no(404, 'not_found');
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'T' in window, undefined, { timeout: 45_000 });
  const demo = await page.evaluate(async () => {
    const { S, DEMO_ALARM } = (window as unknown as { T: { S: { loadSession(): Promise<unknown> }; DEMO_ALARM: { panels: Record<string, unknown>[] } } }).T;
    await S.loadSession();
    return JSON.parse(JSON.stringify(DEMO_ALARM)) as { panels: Record<string, unknown>[] };
  });
  const panel = { ...demo.panels[0], state: 'disarmed', available: true, can: { arm: true, disarm: true, bypass: true }, code: { arm: 'none', disarm: 'none', bypass: 'none' }, ...m.panel };
  alarm = { ...demo, sync: { connected: true }, panels: [panel, ...(m.panels ?? []).map((x) => ({ ...panel, ...x }))] };
  await page.evaluate(([tag, props]) => document.body.append(Object.assign(document.createElement(tag as string), props)), [m.tag, m.props ?? {}] as const);
  await page.locator(first).first().waitFor({ state, timeout: 30_000 });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10_000);
  return { sent, go: () => go(), how: (h) => { mode = h; } };
}

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DwHwyBFIjN8B/EBgA5UQjPY8YfnQAAAABJRU5ErkJggg==', 'base64');
/** The floor of k88-mocks with a lock on it instead of the light. */
function floorWithLock(more: Record<string, unknown> = {}) {
  const b = mapBundle();
  const action = (id: string, label: string, sensitive: boolean) => ({ id, label, sensitive, risk: sensitive ? 'sensitive' : 'routine', risk_label: 'רגישה', arguments: [], argument_specs: [], grant: null, granted: true, reason: null });
  return { ...b, anchors: b.anchors.map((a) => ({ ...a, resource_id: 'lock.front', label: 'דלת כניסה', entity: { ...a.entity, entity_id: 'lock.front', domain: 'lock', name: 'דלת כניסה', state: 'locked',
    actions: [action('lock.lock', 'נעילה', false), action('lock.unlock', 'פתיחה', true)], ...more } })) };
}
