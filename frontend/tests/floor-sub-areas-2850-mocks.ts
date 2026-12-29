import type { Page, Route } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';

// FLOOR-SUBAREAS-2850: one invented floor of eight rooms, divided or not, for the red specs of the first stage. Nothing reaches a server.
//
// What the specs hold the product to (the names of the approved mockup):
//   GET devices/tree            floor.sub_areas: [{ sub_area_id, name, area_ids }]; absent on a floor that is not divided
//   GET devices/areas/{id}      area.sub_area and floor_areas[].sub_area: { sub_area_id, name }; absent without one
//   a row of another list       sub_area: { sub_area_id, name } beside its room (meters, the wall's `rooms`, doors, waste); absent without one
//   GET sub-areas               { floors: [{ floor_id, name, rooms: [{ area_id, name }], sub_areas }], detached: [] }
//   PUT sub-areas/rooms         { sub_area_id | null, area_ids }: all of them or none
//   the home screen             [data-tree-sub=<id>], [data-tree-sub-fold=<id>], [data-tree-select=<id>], [data-tree-sub-none]; [data-card-sub=<id>]; [data-tile-sub=<id | none>]
//   the filter trees            a row `sub:...` ([data-place-row^="sub:"], its [data-place-fold] and [data-place-pick])
//   the settings                <sub-areas-editor>: [data-show], [data-q], [data-all], [data-room], [data-to=<id | none>], [data-undo]; phone: [data-move], [data-to-sheet]

export const NOW = '2026-12-28T10:00:00+02:00';
export const S1 = { sub_area_id: 's1', name: 'חדרים 12-13' };
export const S2 = { sub_area_id: 's2', name: 'חדרים 17-19' };
export const NO_SUB = 'בלי תת אזור';
/** In the home system's own mixed order; the last two are in no sub-area. */
export const ROOMS = [['r17', 'חדר 17', 's2'], ['r12', 'חדר 12', 's1'], ['r18', 'חדר 18', 's2'], ['office', 'מזכירות', null], ['r13', 'חדר 13', 's1'], ['r19', 'חדר 19', 's2'], ['balcony', 'מרפסת', null]] as const;
export const IDS: string[] = ROOMS.map(([id]) => id);
export const nameOf = (id: string): string => ROOMS.find(([x]) => x === id)![1];

/** The division the mocked server holds: room -> sub-area. The specs read it to see what was really saved. */
export type Division = Record<string, string | null>;
export const divided = (): Division => Object.fromEntries(ROOMS.map(([id, , s]) => [id, s]));
export const inside = (d: Division, sub: string | null): string[] => IDS.filter((id) => (d[id] ?? null) === sub).sort();
export const subOf = (d: Division | null, id: string) => { const s = [S1, S2].find((x) => x.sub_area_id === d?.[id]); return s ? { sub_area: s } : {}; };
const subsOf = (d: Division) => [S1, S2].map((s) => ({ ...s, area_ids: inside(d, s.sub_area_id) }));

export const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
export const refuse = (route: Route, status: number, code: string, user_message: string) => json(route, { code, user_message, retryable: false, correlation_id: 'mock', details: {} }, status);

const ZERO = { entities: 0, lights: 0, lights_on: 0, switches: 0, switches_on: 0, switch_entities: 0, switch_entities_on: 0, covers: 0, covers_open: 0, climate: 0, climate_active: 0, heating: 0, heating_active: 0, media: 0, media_on: 0, locks: 0, locks_locked: 0,
  alarm: null, sensors: 0, cameras: 0, other: 0 };
const SYNC = { connected: true, last_snapshot_at: NOW, last_event_at: NOW, last_registry_at: NOW, last_error: null, reconnects: 0, sequence: 10, entities: 20, started_at: NOW, ha_version: 'x' };
const LIT = ['r12', 'r17'];
const counts = (ids: readonly string[]) => ({ ...ZERO, entities: ids.length, lights: ids.length, lights_on: ids.filter((id) => LIT.includes(id)).length });
const area = (floor_id: string, id: string, name: string) => ({ area_id: id, name, icon: null, floor_id, counts: counts([id]), has_camera: false, can_bulk: true, climate: [], temperature: null, open_count: 0, map: null });
const floorOf = (floor_id: string, name: string, level: number, areas: ReturnType<typeof area>[], more: object = {}) => ({ floor_id, name, level, icon: null, areas, counts: counts(areas.map((a) => a.area_id)), climate: [], can_bulk: true, ...more });
/** Floor 1 is never divided: it stands beside the divided one. */
export const FLOOR1 = [['lobby', 'לובי'], ['store', 'מחסן']] as const;

export function tree(d: Division | null) {
  const floors = [floorOf('f1', 'קומה 1', 1, FLOOR1.map(([id, n]) => area('f1', id, n))), floorOf('f2', 'קומה 2', 2, ROOMS.map(([id, n]) => area('f2', id, n)), d ? { sub_areas: subsOf(d) } : {})];
  return { floors, unassigned: { area_id: 'unassigned', name: 'ללא שיוך', counts: ZERO }, building: counts([...FLOOR1.map(([id]) => id), ...IDS]), building_climate: [], scoped: false, can_bulk: true, sync: SYNC };
}

const light = (id: string) => ({ entity_id: `light.${id}`, name: `אור ${nameOf(id)}`, domain: 'light', device_class: null, state: LIT.includes(id) ? 'on' : 'off', available: true, fresh: true, active: LIT.includes(id), icon: null, last_changed: NOW, can_control: true,
  brightness_pct: null, bulk_protected: false, bulk_excluded: null });
function items(url: URL) {
  const rows = ROOMS.map(([id, name]) => ({ area_id: id, name, items: [{ ...light(id), area_id: id, area_name: name, floor_id: 'f2', floor_name: 'קומה 2' }] }));
  return { kind: 'lights', scope: url.searchParams.get('scope') ?? 'building', id: url.searchParams.get('id') ?? '*', name: 'קומה 2', floor_name: null, counts: { total: IDS.length, active: LIT.length, inactive: IDS.length - LIT.length, unavailable: 0 },
    floors: [{ floor_id: 'f2', name: 'קומה 2', level: 2, areas: rows }], truncated: false, scoped: false, can_bulk: true, can_mark_bulk_protected: false, sync: SYNC };
}
/** The server always answers every card, an empty one too. */
const CARDS = ['lighting', 'switches', 'climate', 'heating', 'covers', 'security', 'media', 'sensors'];
export function room(d: Division | null, id: string) {
  const lights = [light(id)];
  return { area: { area_id: id, name: nameOf(id), icon: null, floor_id: 'f2', floor_name: 'קומה 2', level: 2, map: null, ...subOf(d, id) },
    floor_areas: ROOMS.map(([x, name]) => ({ area_id: x, name, icon: null, counts: counts([x]), ...subOf(d, x) })), cards: Object.fromEntries(CARDS.map((c) => [c, { id: c, label: c === 'lighting' ? 'תאורה' : c, entities: c === 'lighting' ? lights : [], count: c === 'lighting' ? 1 : 0, active: 0 }])),
    counts: counts([id]), scoped: false, can_bulk: true, can_assign_area: false, sync: SYNC };
}

const MAPPING = {
  site: { id: 'site1', name: 'מתחם הגפן' }, state: null, revision: 0, settings: { floor_inherit: 'on', auto_insert: 'off', new_token: 'new_first' }, multi_building: false, can_toggle: true, building_reach: 'map_and_mapping', area_rule: 'map', area_rule_doors: 'area', can_set_reach: true, review_mode: 'required', can_set_review: true,
  filter_mode: 'on', can_set_filter: true, versions: [], seen: null, links: { floors: [], areas: [], buildings: [] },
  items: { floors: [{ id: 'f2', name: 'קומה 2', level: 2 }], areas: ROOMS.map(([id, name]) => ({ id, name, floor_id: 'f2', labels: [] })), labels: [], labels_synced_at: null },
};
const building = (n: number) => ({ id: `b${n}`, name: `בניין ${n}`, is_shared: false, floors: [{ id: `p${n}`, name: 'קומה 2', level: 2 }] });

export const PERMS = ['devices.read', 'devices.control', 'devices.control_bulk', 'map.read', 'site.content.configure', 'system.configure', 'system.diagnostics.read', 'insights.read', 'reports.building', 'video.live', 'events.read', 'energy.view', 'water.view'];
export interface World {
  /** null: the floor is not divided. */
  division: Division | null;
  /** What the settings screen sent, in order. */
  moves: { sub_area_id: string | null; area_ids: string[] }[];
  /** The next move is refused, and nothing of it is kept. */
  refuseNext: boolean;
  /** How many buildings the site has: the settings screen is drawn in another form for one. */
  buildings: number;
}
/** Extra answers of a case, asked first: true = answered. */
export type Extra = (path: string, route: Route, url: URL) => Promise<unknown> | null;

export async function install(page: Page, over: Partial<World> = {}, extra: Extra = () => null): Promise<World> {
  const w: World = { division: divided(), moves: [], refuseNext: false, buildings: 1, ...over };
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const more = extra(p, route, url);
    if (more) return more;
    if (p === 'me') return json(route, { user: { id: 'u', username: 'dana', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'time.zone': 'Asia/Jerusalem' }, can_edit: false });
    if (p.startsWith('notifications')) return json(route, { unread: 0, items: [] });
    if (p === 'health/summary') return json(route, { status: 'ok', items: [], checked_at: NOW, version: 'test' });
    if (p === 'devices/tree') return json(route, tree(w.division));
    if (p === 'devices/items') return json(route, items(url));
    const one = /^devices\/areas\/([^/]+)$/.exec(p);
    if (one && IDS.includes(one[1]!)) return json(route, room(w.division, one[1]!));
    if (p === 'sites') return json(route, { sites: [{ id: 'site1', name: 'מתחם הגפן', buildings: Array.from({ length: w.buildings }, (_, i) => building(i + 1)) }], can_create_site: true });
    if (p === 'sites/site1/mapping') return json(route, { ...MAPPING, buildings: Array.from({ length: w.buildings }, (_, i) => building(i + 1)) });
    if (p === 'sub-areas' && req.method() === 'GET') return json(route, { floors: [{ floor_id: 'f1', name: 'קומה 1', rooms: FLOOR1.map(([area_id, name]) => ({ area_id, name })), sub_areas: [] }, { floor_id: 'f2', name: 'קומה 2', rooms: ROOMS.map(([area_id, name]) => ({ area_id, name })), sub_areas: w.division ? subsOf(w.division) : [] }], detached: [] });
    if (p === 'sub-areas/rooms' && req.method() === 'PUT') {
      const b = req.postDataJSON() as World['moves'][number];
      w.moves.push(b);
      if (w.refuseNext) { w.refuseNext = false; return refuse(route, 409, 'room_on_another_floor', 'אחד החדרים כבר לא בקומה הזאת. שום חדר לא הועבר.'); }
      w.division = { ...(w.division ?? {}), ...Object.fromEntries(b.area_ids.map((id) => [id, b.sub_area_id])) };
      return json(route, { moved: b.area_ids.length });
    }
    return refuse(route, 404, 'not_found', 'לא נמצא');
  });
  return w;
}

/** What today's screens draw once their data is in: a case that fails after it fails on what is missing, not on the start of the application. */
const READY = 'devices-building [data-devices-tree]:visible, devices-building [data-phone-tree]:visible, devices-area-nav [data-crumb="area"]:visible, system-mapping [data-mapping-switch]:visible';

/** The whole application on the mocked page, ready. The mocks are installed after it, so they answer first. */
export async function open(page: Page, hash: string, over: Partial<World> = {}, extra?: Extra): Promise<World> {
  await serveApp(page, NOW);
  const w = await install(page, over, extra);
  await page.goto(`${ORIGIN}/?design=a&skin=classic&scheme=light#${hash}`);
  await page.locator(READY).first().waitFor({ timeout: 60_000 });
  return w;
}

export const PC = { viewport: { width: 1440, height: 900 } };
export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
