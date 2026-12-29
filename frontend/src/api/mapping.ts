/**
 * MAPPING-ASSIST-2330: the mapping assistant's routes (backend routers/home_mapping.py) and the static demo's in-memory stand-in (`?mb=1`).
 * Every route needs site.content.configure on the site; the multi-building switch needs it on every site. Nothing reaches the home system.
 */
import { get, post, put } from './client';
import { isApi } from './session';
import { productSettings } from './prefs';
import { emptyState, MAPPING_SETTINGS_DEFAULT, settingsOf, stateOf } from './mapping-engine-entry';
import type { CurrentLinks, HaLabel, MapItem, MappingSettings, MappingState, OurFloor, Plan } from './mapping-engine';
import { tr } from '../i18n/msg/api-home';
import type * as Wire from './generated/wire-home-mapping';

/* The wire shapes are the backend's response models (smplwise_vms/backend/smplwise/wire/home_mapping.py, generated into
 * ./generated/wire-home-mapping.ts): a field the server renames or drops is a compile error here (code review 07:F8 step 2). Narrowed:
 * a version's `kind` (the apply kinds + restore), the stored assistant state (`unknown`, read through mapping-engine.stateOf), the seen
 * item keys; optional for the demo store and older servers: the reach fields and the label registry. */
export interface MappingVersion extends Omit<Wire.HomeMappingVersion, 'kind'> {
  kind: 'apply' | 'confirm' | 'auto' | 'restore';
}
type MappingBuilding = Wire.HomeMappingBuilding;
export interface MappingRead extends Pick<Wire.HomeMappingRead, 'site' | 'revision' | 'multi_building' | 'can_toggle'>, Partial<Pick<Wire.HomeMappingRead, 'can_set_reach' | 'review_mode' | 'can_set_review' | 'filter_mode' | 'can_set_filter'>> {
  state: unknown;
  settings: MappingSettings;
  /** Round 14 (owner 02.11): "הרשאת בניין לפי" - what a building-scoped role binding reaches while the multi-building switch is on;
   * only an administrator of roles (`can_set_reach`: rbac.roles.manage across the installation) changes it. */
  building_reach?: BuildingReach;
  /** AREA-RULE-2830: what decides about a device marked on an allowed floor while its area belongs to a denied place; changed by the same administrators. */
  area_rule?: AreaRule;
  /** AREA-RULE-DOORS-2830: the same about opening a door or a lock. */
  area_rule_doors?: AreaRule;
  versions: MappingVersion[];
  seen: string[] | null;
  items: {
    floors: Wire.HomeMappingPlatformFloor[];
    /** `labels`: the area's label NAMES (HA-LABELS-SYNC-2351, synced read-only from the home system). */
    areas: (Omit<Wire.HomeMappingPlatformArea, 'labels'> & Partial<Pick<Wire.HomeMappingPlatformArea, 'labels'>>)[];
    /** HA-LABELS-SYNC-2351: the home system's label registry (absent on a server before 2.35.1). */
    labels?: HaLabel[];
    /** When the label registry was last listed; null = never (an old core, or not synced yet). */
    labels_synced_at?: string | null;
  };
  buildings: MappingBuilding[];
  links: Required<CurrentLinks>;
}
/** What the screens work with: the raw answer plus the engine's shapes. */
export interface MappingData extends MappingRead {
  parsed: MappingState;
  mapItems: MapItem[];
  ourFloors: OurFloor[];
  /** The label registry, or null when it was never listed (then "בתווית" cannot be judged on this site). */
  haLabels: HaLabel[] | null;
}

export function toData(r: MappingRead): MappingData {
  const mapItems: MapItem[] = [
    ...r.items.floors.map((f) => ({ id: f.id, kind: 'floor' as const, name: f.name, level: f.level })),
    ...r.items.areas.map((a) => ({ id: a.id, kind: 'area' as const, name: a.name, floorId: a.floor_id, labels: a.labels ?? [] })),
  ];
  const ourFloors = r.buildings.flatMap((b) => b.floors.map((f) => ({ id: f.id, building_id: b.id, name: f.name, level: f.level })));
  const haLabels = r.items.labels && r.items.labels_synced_at ? r.items.labels : null;
  return { ...r, settings: settingsOf(r.settings), parsed: r.state ? stateOf(r.state) : emptyState(), mapItems, ourFloors, haLabels };
}

// ------------------------------------------------------------------------------------------------------------------------------- demo
// The static demo keeps one site in memory so the whole flow (apply, versions, rollback, the switch) can be walked without a server.

interface DemoStore {
  read: MappingRead;
  versions: { v: MappingVersion; state: unknown; links: Required<CurrentLinks>; items: string[] }[];
}
let demo: DemoStore | null = null;

/** CR-MOCKS-LAZY-2436 (review 07:F2): the demo site (./mapping-demo.ts) is fetched on the first demo call - with a backend never. */
async function demoStore(): Promise<DemoStore> {
  if (demo) return demo;
  const m = await import('./mapping-demo');
  return (demo ??= demoBuild(m.demoMapping));
}

function demoBuild(demoMapping: typeof import('./mapping-demo').demoMapping): DemoStore {
  const d = demoMapping();
  const p = new URLSearchParams(location.search);
  const read: MappingRead = {
    // i18n-keep: demo data: invented names, as the api demo stores
    site: { id: 'site1', name: 'מתחם הגפן' },
    state: null,
    revision: 0,
    settings: { ...MAPPING_SETTINGS_DEFAULT },
    multi_building: !!p.get('mb') && p.get('mb') !== 'off',
    can_toggle: true,
    building_reach: 'map_and_mapping',
    area_rule: 'map',
    area_rule_doors: 'area',
    can_set_reach: true,
    review_mode: 'required',
    can_set_review: true,
    filter_mode: 'on',
    can_set_filter: true,
    versions: [],
    seen: null,
    items: {
      floors: d.items.filter((x) => x.kind === 'floor').map((x) => ({ id: x.id, name: x.name, level: x.level ?? null })),
      areas: d.items.filter((x) => x.kind === 'area').map((x) => ({ id: x.id, name: x.name, floor_id: x.floorId ?? null, labels: x.labels ?? [] })),
      labels: demoLabels(d.items),
      labels_synced_at: '2026-10-31T17:00:00Z',
    },
    buildings: d.buildings.map((b) => ({ id: b.id, name: b.name, is_shared: !!b.shared, floors: d.floors.filter((f) => f.building_id === b.id).map((f) => ({ id: f.id, name: f.name, level: f.level })) })),
    links: { floors: [], areas: [], buildings: [] },
  };
  const s: DemoStore = { read, versions: [] };
  // `?mbmap=applied`: a site mapped once already, with two names new since (the health card)
  if (p.get('mbmap') === 'applied') demoSeedApplied(s);
  return s;
}

/** The demo's label registry, as the sync would mirror it: every label its areas carry, with the count. */
function demoLabels(items: MapItem[]): HaLabel[] {
  const n = new Map<string, number>();
  for (const it of items) for (const l of new Set(it.labels ?? [])) n.set(l, (n.get(l) ?? 0) + 1);
  return [...n].map(([name, areas], i) => ({ id: `demo_label_${i + 1}`, name, color: null, icon: null, areas }));
}

/** The evidence's "after apply" state: version 1 saw every name but two. */
function demoSeedApplied(s: DemoStore) {
  const all = [...s.read.items.floors.map((f) => `f:${f.id}`), ...s.read.items.areas.map((a) => `a:${a.id}`)];
  const fresh = new Set(['a:ha112', 'a:ha139', 'a:ha140']);
  const seen = all.filter((k) => !fresh.has(k));
  // i18n-keep: demo data: invented names, as the api demo stores
  const v: MappingVersion = { number: 1, kind: 'apply', restored_from: null, created_at: '2026-10-31T17:40:00Z', by: 'דנה', summary: { floor_rows: 24, manual: 7 }, note: '', current: true };
  s.versions.push({ v, state: { ...emptyState(), tokens: { מ: { t: 'b', id: 'bS' } } }, links: s.read.links, items: seen });
  s.read.state = s.versions[0].state;
  s.read.seen = seen;
  s.read.versions = [v];
  s.read.revision = 1;
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// ------------------------------------------------------------------------------------------------------------------------------- routes

export async function loadMapping(siteId: string): Promise<MappingData> {
  if (!isApi()) return toData(clone((await demoStore()).read));
  return toData(await get<MappingRead>(`sites/${encodeURIComponent(siteId)}/mapping`));
}

export async function saveState(siteId: string, state: MappingState, revision: number): Promise<Wire.HomeMappingRevision> {
  if (!isApi()) {
    const s = await demoStore();
    s.read.state = clone(state);
    s.read.revision += 1;
    return { revision: s.read.revision };
  }
  return put<Wire.HomeMappingRevision>(`sites/${encodeURIComponent(siteId)}/mapping/state`, { state, revision });
}

export async function saveSettings(siteId: string, change: Partial<MappingSettings>): Promise<{ settings: MappingSettings }> {
  if (!isApi()) {
    const s = await demoStore();
    s.read.settings = { ...s.read.settings, ...change };
    return { settings: s.read.settings };
  }
  return put<Wire.HomeMappingSettingsAnswer>(`sites/${encodeURIComponent(siteId)}/mapping/settings`, change); // the generated settings type must stay assignable to the engine's MappingSettings
}

/** Round 14 (owner 02.11): map placement only, or map placement + the home's area mapping (the default). */
export type BuildingReach = Wire.HomeMappingReach['mode'];
export const BUILDING_REACH_CHOICES: readonly BuildingReach[] = ['map_and_mapping', 'map'];
export const BUILDING_REACH_TEXT: Record<BuildingReach, string> = { map_and_mapping: tr('מפה + מיפוי אזורים'), map: tr('מיקום במפה') };

export type AreaRule = Wire.HomeMappingAreaRule['mode'];
export const AREA_RULES: readonly AreaRule[] = ['map', 'area'];

export async function setAreaRule(mode: AreaRule): Promise<Wire.HomeMappingAreaRule> {
  if (!isApi()) {
    (await demoStore()).read.area_rule = mode;
    return { mode };
  }
  return put<Wire.HomeMappingAreaRule>('home/area-rule', { mode });
}

export async function setAreaRuleDoors(mode: AreaRule): Promise<Wire.HomeMappingAreaRuleDoors> {
  if (!isApi()) {
    (await demoStore()).read.area_rule_doors = mode;
    return { mode };
  }
  return put<Wire.HomeMappingAreaRuleDoors>('home/area-rule-doors', { mode });
}

export async function setBuildingReach(mode: BuildingReach): Promise<Wire.HomeMappingReach> {
  if (!isApi()) {
    (await demoStore()).read.building_reach = mode;
    return { mode };
  }
  return put<Wire.HomeMappingReach>('home/building-reach', { mode });
}

/** MULTI-BUILDING-SAFETY-2500 (owner 22.11, Q63): turning it on carries the digest of the check the person went through (api/mb-safety.ts
 * loadCheck); the server refuses without it unless the check is skipped by `home.multi_building.review`. */
export async function setMultiBuilding(enabled: boolean, checkDigest?: string): Promise<Wire.HomeMappingMulti> {
  if (!isApi()) {
    (await demoStore()).read.multi_building = enabled;
    window.dispatchEvent(new CustomEvent('sw-multi-building', { detail: { enabled } }));
    return { enabled };
  }
  const r = await put<Wire.HomeMappingMulti>('home/multi-building', checkDigest ? { enabled, check_digest: checkDigest } : { enabled });
  window.dispatchEvent(new CustomEvent('sw-multi-building', { detail: r }));
  return r;
}

/** The demo answers the version and what was created; the server also sends the counts and the rows now (`counts`, `links`). */
export type ApplyResult = Pick<Wire.HomeMappingApply, 'version' | 'revision' | 'created'>;
export async function applyMapping(siteId: string, body: { state: MappingState; revision?: number; plan: Plan; kind?: 'apply' | 'confirm' | 'auto'; note?: string; summary?: Record<string, unknown> }): Promise<ApplyResult> {
  if (!isApi()) return demoApply(await demoStore(), body);
  return post<ApplyResult>(`sites/${encodeURIComponent(siteId)}/mapping/apply`, body);
}

export async function restoreVersion(siteId: string, n: number): Promise<Pick<Wire.HomeMappingRestore, 'version'>> {
  if (!isApi()) {
    const s = await demoStore();
    const v = s.versions.find((x) => x.v.number === n);
    if (!v) throw new Error('not found');
    return demoRecord(s, 'restore', v.state, v.links, v.items, { restored_from: n }, n);
  }
  return post<Wire.HomeMappingRestore>(`sites/${encodeURIComponent(siteId)}/mapping/versions/${n}/restore`);
}

function demoRecord(s: DemoStore, kind: MappingVersion['kind'], state: unknown, links: Required<CurrentLinks>, items: string[], summary: Record<string, unknown>, from: number | null = null) {
  for (const x of s.versions) x.v.current = false;
  const number = s.versions.length + 1;
  // i18n-keep: demo data: invented names, as the api demo stores
  const v: MappingVersion = { number, kind, restored_from: from, created_at: new Date().toISOString(), by: 'הדגמה', summary, note: '', current: true };
  s.versions.unshift({ v, state: clone(state), links: clone(links), items });
  s.read.versions = s.versions.map((x) => x.v);
  s.read.state = clone(state);
  s.read.links = clone(links);
  s.read.seen = items;
  s.read.revision += 1;
  return { version: number, revision: s.read.revision };
}

function demoApply(s: DemoStore, body: { state: MappingState; plan: Plan; kind?: 'apply' | 'confirm' | 'auto'; summary?: Record<string, unknown> }): ApplyResult {
  const bref = new Map<string, string>();
  const created: ApplyResult['created'] = { buildings: [], floors: [] };
  for (const nb of body.plan.new_buildings) {
    const id = `demo_b_${s.read.buildings.length + 1}`;
    s.read.buildings.push({ id, name: nb.name, is_shared: false, floors: [] });
    bref.set(`new:${nb.key}`, id);
    created.buildings.push({ id, name: nb.name });
  }
  const fref = new Map<string, string>();
  for (const nf of body.plan.new_floors) {
    const b = bref.get(nf.building) ?? nf.building;
    const id = `demo_f_${Math.random().toString(36).slice(2, 8)}`;
    s.read.buildings.find((x) => x.id === b)?.floors.push({ id, name: nf.name, level: nf.level });
    fref.set(`new:${nf.key}`, id);
    created.floors.push({ id, name: nf.name, building_id: b });
  }
  const links = clone(s.read.links);
  const fr = (r: string) => fref.get(r) ?? r;
  for (const f of body.plan.floors) {
    links.floors = links.floors.filter((x) => x.ha_floor_id !== f.ha_floor_id);
    if (f.floor) links.floors.push({ ha_floor_id: f.ha_floor_id, floor_id: fr(f.floor) });
  }
  for (const a of body.plan.areas) {
    if (a.floor === 'auto') links.areas = links.areas.filter((x) => x.area_id !== a.area_id);
    else if (a.floor !== 'keep') {
      links.areas = links.areas.filter((x) => x.area_id !== a.area_id);
      links.areas.push({ area_id: a.area_id, floor_id: a.floor === null ? null : fr(a.floor) });
    }
    links.buildings = links.buildings.filter((x) => x.area_id !== a.area_id);
    if (a.building) links.buildings.push({ area_id: a.area_id, building_id: bref.get(a.building) ?? a.building });
  }
  const items = body.kind && body.kind !== 'apply' ? [...new Set([...(s.read.seen ?? []), ...body.plan.items])] : body.plan.items;
  const r = demoRecord(s, body.kind ?? 'apply', body.state, links, items, { ...(body.summary ?? {}), floor_rows: body.plan.floors.length });
  return { ...r, created };
}

/** The multi-building view of the home screen (owner 31.10: OFF by default). The static demo: on with `?mb=1` / `?mb=alarm`, off with `?mb=off`. */
export async function multiBuildingOn(): Promise<boolean> {
  if (!isApi()) {
    const mb = new URLSearchParams(location.search).get('mb');
    return demo ? demo.read.multi_building : !!mb && mb !== 'off';
  }
  try {
    return ((await productSettings()) as unknown as Record<string, unknown>)['home.multi_building'] === 'on';
  } catch {
    return false;
  }
}

